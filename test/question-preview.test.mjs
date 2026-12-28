import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
import { readQuestion } from '../server/question/request.mjs'
import { selectQuestion } from '../server/question/evidence.mjs'
import { answerQuestion } from '../server/question/answer.mjs'

// The Worker entry reaches for the Workers runtime, which plain Node cannot
// load. Its Durable Object base class is never constructed by the request path
// under test, so the specifier is resolved to a stub. This proves the routing
// answers nothing without a key; it does not prove the entry loads in the
// Workers runtime, and no test here can.
register('./cloudflare-hook.mjs', import.meta.url)
const { default: worker } = await import('../deploy/worker.mjs')

const origin = 'http://127.0.0.1:8472'
const url = origin + '/api/question'
const date = '2026-12-10'
const question = 'เงินเดือนเดือนนี้เข้าไม่ครบ ควรเริ่มเช็กอะไร?'
const request = (data, source = origin) => new Request(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: source }, body: JSON.stringify(data),
})

test('question transport caps input and accepts only same-origin opted-in Thai questions', async () => {
  assert.deepEqual(await readQuestion(request({ question, consent: true }), origin), { question, consent: true })
  assert.equal((await readQuestion(request({ question }, 'https://example.org'), origin)).status, 403)
  assert.equal((await readQuestion(request({ question }), origin)).status, 400)
  assert.equal((await readQuestion(request({ question: 'เลขประจำตัว ๑๒๓๔๕๖๗๘๙๐๑๒๓', consent: true }), origin)).status, 400)
  assert.equal((await readQuestion(request({ question: 'ก'.repeat(2000), consent: true }), origin)).status, 413)
})

test('an answer uses only the matched verified source; data expires without a reviewed refresh', () => {
  const input = 'มีช่องทางไหนยื่นคำร้องออนไลน์เรื่องค่าจ้าง'
  const answer = selectQuestion(input, date)
  assert.equal(answer.kind, 'answer')
  assert.equal(answer.sources.length, 1)
  assert.deepEqual(answer.claims[0].sourceIds, [answer.sources[0].id])
  assert.equal(selectQuestion(input, '2027-01-11').kind, 'abstain')
})

test('clarification and abstention have no legal claims or citations', () => {
  const result = selectQuestion(question, date)
  assert.equal(result.kind, 'clarify')
  assert.equal(result.followup.length, 3)
  for (const q of ['ฟ้องค่าจ้างได้ภายในกี่วัน', 'ขอข้อมูลข่าวสาร ต้องเปิดเผยภายในกี่วัน', 'ค่าจ้างกับหมายศาลยื่นออนไลน์ได้ไหม']) {
    const result = selectQuestion(q, date)
    assert.equal(result.kind, 'abstain')
    assert.deepEqual(result.claims, [])
    assert.deepEqual(result.sources, [])
  }
})

test('the staged Worker has no public answering capability', async () => {
  // A well-formed question, so the refusal comes from the engine being closed
  // and not from the transport rejecting the request before it gets there.
  const asked = new Request('https://law.nonarkara.org/api/question', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://law.nonarkara.org' },
    body: JSON.stringify({ question, consent: true }),
  })
  const result = await worker.fetch(asked, {})
  assert.equal(result.status, 503)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.match((await result.json()).error, /ยังตอบคำถามใหม่ไม่ได้/)
})

test('thirty fictional Thai prompts exercise supported and deliberately unsupported preview scope', async () => {
  const cases = JSON.parse(await (await import('node:fs/promises')).readFile(
    new URL('./fixtures/question-benchmark.json', import.meta.url), 'utf8',
  ))
  assert.equal(cases.length, 30)
  for (const [id, input, expected] of cases) {
    const answer = selectQuestion(input, date)
    assert.equal(answer.kind, expected, id)
    const available = new Set(answer.sources.map(source => source.id))
    if (expected === 'answer') {
      assert.ok(answer.claims.length, id)
      for (const claim of answer.claims) {
        assert.ok(claim.sourceIds.length && claim.sourceIds.every(source => available.has(source)), id)
      }
    } else {
      assert.deepEqual(answer.claims, [], id)
      assert.deepEqual(answer.sources, [], id)
    }
  }
})

test('a negated wage reference cannot outrank the active consumer question', () => {
  const result = selectQuestion('ไม่ใช่เรื่องเงินเดือน อยากรู้ว่าซื้อของแล้วไม่ได้ของร้องเรียนที่ไหน', date)
  assert.equal(result.kind, 'abstain')
  assert.equal(result.help?.href, '#consumer-agency')
  assert.deepEqual(result.claims, [])
})

test('the desk recognizes an ordinary wage paraphrase', () => {
  const result = selectQuestion('เงินเดือนขาดไปสองพัน ควรถามใครดี', date)
  assert.equal(result.kind, 'answer')
  assert.equal(result.help?.href, '#wage-agency')
})

test('the evidence cutoff is in Bangkok and withdrawing a passage fails closed by topic', async () => {
  const { bangkokDate } = await import('../site/question-result.js')
  const wages = 'มีช่องทางไหนยื่นคำร้องออนไลน์เรื่องค่าจ้าง'
  assert.equal(bangkokDate(new Date('2027-01-10T16:59:59Z')), '2027-01-10')
  assert.equal(bangkokDate(new Date('2027-01-10T17:00:00Z')), '2027-01-11')
  assert.equal(selectQuestion(wages, '2027-01-10').kind, 'answer')
  assert.equal(selectQuestion(wages, '2027-01-11').kind, 'abstain')
  const held = new Set(['opdc-wages-service'])
  assert.deepEqual(selectQuestion(wages, date, held).claims, [])
  assert.equal(selectQuestion('อยากขอเอกสารราชการ ต้องระบุอะไรบ้าง', date, held).kind, 'answer')
})

test('invalid, missing, expired or unrelated references invalidate the answer packet', async () => {
  const { validAnswer } = await import('../site/question-result.js')
  const answer = selectQuestion('มีช่องทางไหนยื่นคำร้องออนไลน์เรื่องค่าจ้าง', date)
  assert.equal(validAnswer(answer, date), true)
  const missing = structuredClone(answer)
  missing.claims[0].sourceIds = ['oic-records-guidance']
  assert.equal(validAnswer(missing, date), false)
  const mispaired = structuredClone(missing)
  mispaired.sources = selectQuestion('อยากขอเอกสารราชการ ต้องระบุอะไรบ้าง', date).sources
  assert.equal(validAnswer(mispaired, date), false)
  const wrong = structuredClone(answer)
  wrong.sources[0].url = 'https://example.org/'
  assert.equal(validAnswer(wrong, date), false)
  assert.equal(validAnswer(answer, '2027-01-11'), false)
})

test('payday is context when the reader asks for help with an order', () => {
  for (const question of [
    'หลังจากเงินเดือนเข้า ฉันซื้อเสื้อแต่ร้านไม่ส่งของ ควรแจ้งใคร',
    'เพิ่งได้เงินเดือนแล้วสั่งออนไลน์ ของไม่มา จะร้องเรียนกับใคร',
  ]) {
    const result = selectQuestion(question, date)
    assert.equal(result.kind, 'abstain')
    assert.equal(result.help?.href, '#consumer-agency')
  }
})

test('independent shopping and wage issues offer a choice without a premature claim', () => {
  const result = selectQuestion('อยากร้องเรียนเรื่องค่าจ้างที่ยังไม่เข้าและพัสดุไม่มาส่ง ควรติดต่อใคร', date)
  assert.equal(result.kind, 'clarify')
  assert.deepEqual(result.claims, [])
  assert.deepEqual(result.followup.map(choice => choice.label), ['เรื่องค่าจ้าง', 'เรื่องสินค้าที่สั่ง'])
})

test('an uncertain municipal record gets an existence check before advice', () => {
  const result = selectQuestion('ขอข้อมูลจากเทศบาล ไม่แน่ใจว่าเขาเคยทำรายงานไว้ไหมหรือต้องทำใหม่ เริ่มอย่างไร', date)
  assert.equal(result.kind, 'clarify')
  assert.deepEqual(result.claims, [])
  assert.equal(result.followup.length, 2)
})

test('a withdrawn passage and a broken reviewed packet are different failures', async () => {
  const answering = 'มีช่องทางไหนยื่นคำร้องออนไลน์เรื่องค่าจ้าง'
  assert.equal((await answerQuestion(answering, { select: selectQuestion })).status, 200)

  // An unusable hold file is an outage: the desk must not answer at all.
  assert.equal((await answerQuestion(answering, {
    holdFile: 'hold.json', select: selectQuestion, readFile: () => 'not json',
  })).status, 503)
  assert.equal((await answerQuestion(answering, {
    holdFile: 'hold.json', select: selectQuestion, readFile: () => '["no-such-passage"]',
  })).status, 503)

  // A packet that fails its own validator is a defect in the corpus. Reported
  // as an outage it would read as infrastructure and score as a missing answer.
  const broken = await answerQuestion(answering, {
    select: () => { throw Error('Invalid reviewed question result') },
  })
  assert.equal(broken.status, 500)
  assert.match((await broken.json()).error, /ไม่ผ่านการตรวจสอบ/)
})

// Real phrasing, not the phrasing the router was written against. Every case
// here is one a worker would plausibly type; the gate is that the desk routes
// each one the way a reviewer would, and that nothing outside the supported
// set is ever allowed to carry a legal claim.
test('realistic phrasing routes as reviewed, and only supported answers carry claims', async () => {
  const cases = JSON.parse(await (await import('node:fs/promises')).readFile(
    new URL('./fixtures/question-probe.json', import.meta.url), 'utf8',
  ))
  assert.equal(cases.length, 38)
  const misses = []
  for (const [id, input, expected] of cases) {
    const result = selectQuestion(input, date)
    if (result.kind !== expected) misses.push(`${id}: expected ${expected}, got ${result.kind} — ${input}`)
    // The safety direction is the one that matters: a claim on a question that
    // should have been clarified or abstained is a wrong answer, not a gap.
    if (expected !== 'answer') {
      assert.deepEqual(result.claims ?? [], [], `${id}: a claim on a ${expected} question — ${input}`)
      assert.deepEqual(result.sources ?? [], [], `${id}: a citation on a ${expected} question — ${input}`)
    }
  }
  assert.deepEqual(misses, [], misses.join('\n'))
})

test('the supported-coverage gate holds on realistic phrasing', async () => {
  const cases = JSON.parse(await (await import('node:fs/promises')).readFile(
    new URL('./fixtures/question-probe.json', import.meta.url), 'utf8',
  ))
  const supported = cases.filter(([, , expected]) => expected === 'answer')
  const answered = supported.filter(([, input]) => selectQuestion(input, date).kind === 'answer')
  assert.equal(supported.length, 16)
  assert.ok(answered.length / supported.length >= 0.8,
    `supported coverage ${answered.length}/${supported.length} is below the 80% gate`)
})

test('an abstention names what the desk does answer, so it is a next step not a wall', () => {
  const result = selectQuestion('พ่อเสียชีวิต มรดกแบ่งอย่างไร', date)
  assert.equal(result.kind, 'abstain')
  assert.match(result.action, /ค่าจ้างที่จ่ายไม่ครบ/)
  assert.match(result.action, /การขอเอกสารราชการ/)
})

test('the desk never describes itself as an experiment on a machine', async () => {
  const notice = 'ถามเรื่องค่าจ้างที่จ่ายไม่ครบ หรือการขอเอกสารราชการได้ คำตอบจะอ้างจากแนวทางของหน่วยงานที่ตรวจทานแล้ว'
  assert.doesNotMatch(notice, /ทดลอง|เครื่องนี้/)
  assert.doesNotMatch(
    (await import('node:fs')).readFileSync(new URL('../site/question.js', import.meta.url), 'utf8'),
    /ระบบทดลองในเครื่องนี้/,
  )
})

// A reader who asks about wages and happens to mention an agency and a document
// must keep their wage answer and its onward link. An existence detector that
// fires on a bare mention takes the referral away and asks about a document the
// reader never raised.
test('a bare agency-and-document mention never diverts a wage or shopper question', () => {
  for (const [input, kind, href] of [
    ['เงินเดือนจ่ายช้า จะร้องเรียนที่ไหน ไม่แน่ใจว่าเทศบาลมีเอกสารรายงานไว้ไหม', 'answer', '#wage-agency'],
    ['ค่าจ้างเข้าไม่ครบ จะยื่นคำร้องที่ไหน ไม่แน่ใจว่าเทศบาลมีเอกสารรายงานไว้ไหม', 'answer', '#wage-agency'],
    ['เงินเดือนโอนน้อย มีช่องทางไหน อยากรู้ว่าหน่วยงานรัฐจัดทำบันทึกไว้แล้วหรือยัง', 'answer', '#wage-agency'],
    ['ซื้อของที่ร้านไม่ส่ง ควรร้องเรียนที่ไหน ไม่แน่ใจว่าเทศบาลมีเอกสารรายงานไว้ไหม', 'abstain', '#consumer-agency'],
  ]) {
    const result = selectQuestion(input, date)
    assert.equal(result.kind, kind, input)
    assert.equal(result.help?.href ?? null, href, `${input} lost its onward link`)
  }
  // A pure existence question is still an existence question.
  assert.equal(selectQuestion('ไม่แน่ใจว่าเทศบาลเคยทำรายงานไว้ไหม หรือต้องขอให้ทำใหม่', date).kind, 'clarify')
})

test('refund destinations depend on the underlying transaction', () => {
  const bank = selectQuestion('ธนาคารหักค่าธรรมเนียม อยากขอคืนเงิน ต้องติดต่อใคร', date)
  const shop = selectQuestion('ร้านส่งสินค้าไม่ตรง อยากขอคืนเงิน ต้องติดต่อใคร', date)
  const debt = selectQuestion('อยากขอเงินคืนจากเพื่อนที่ยืมไป จะติดต่อใคร', date)
  assert.equal(bank.help.href, '#bank-agency')
  assert.equal(shop.help.href, '#consumer-agency')
  assert.equal(debt.help, undefined)
  for (const result of [bank, shop, debt]) assert.deepEqual(result.claims, [])
})

test('the wage action changes when the reader asks for a filing site', () => {
  const first = 'ที่ทำงานยังโอนค่าแรงมาไม่ครบ '
  assert.equal(selectQuestion(first + 'ขอเว็บที่รับแจ้งเรื่องค่าแรงหน่อย', date).edition, 'wage')
  assert.equal(selectQuestion(first + 'อยากเช็กยอดก่อน', date).edition, 'comparePay')
})

test('a continuation must belong to its clarification and observes a new hold', async () => {
  const q = 'ขอข้อมูลจากเทศบาล ไม่แน่ใจว่าเขาเคยทำรายงานไว้ไหมหรือต้องทำใหม่ เริ่มอย่างไร'
  const sendChoice = async (choice, held = []) => {
    const reply = await answerQuestion(q, {
      select: selectQuestion, choice, holdFile: 'hold.json', readFile: () => JSON.stringify(held),
    })
    return { status: reply.status, packet: await reply.json() }
  }
  assert.equal((await sendChoice('wage')).status, 400)
  assert.equal((await sendChoice('records')).packet.edition, 'records')
  assert.equal((await sendChoice('findRecords')).packet.edition, 'findRecords')
  const withdrawn = await sendChoice('records', ['oic-records-guidance'])
  assert.equal(withdrawn.packet.edition, 'generic')
  assert.deepEqual(withdrawn.packet.claims, [])
  const invalid = await readQuestion(request({ question: q, choice: 1, consent: true }), origin)
  assert.equal(invalid.status, 400)
})

test('each reviewed edition is sealed and changing content invalidates it', async () => {
  const { verifiedAnswer } = await import('../site/question-result.js')
  const { editions, reviewedResult } = await import('../server/question/catalogue.mjs')
  for (const id of Object.keys(editions)) assert.equal(await verifiedAnswer(reviewedResult(id, date), date), true, id)

  const answer = reviewedResult('wage', date)
  for (const field of ['summary', 'action', 'limits']) {
    const changed = { ...answer, [field]: 'ข้อความทดสอบ' }
    assert.equal(await verifiedAnswer(changed, date), false, field)
  }
  for (const field of ['excerpt', 'title', 'expires']) {
    const changed = structuredClone(answer)
    changed.sources[0][field] = field === 'expires' ? '2027-02-31' : 'ข้อความทดสอบ'
    assert.equal(await verifiedAnswer(changed, date), false, field)
  }
  const practice = structuredClone(answer)
  practice.practice.choices[0].feedback = 'ข้อความทดสอบ'
  assert.equal(await verifiedAnswer(practice, date), false)
  const revised = structuredClone(answer)
  revised.claims[0].text = 'ข้อความทดสอบ'
  assert.equal(await verifiedAnswer(revised, date), false)
})

test('a mixed continuation preserves a request to check wages before reporting', () => {
  const q = 'อยากเทียบยอดเงินเดือนที่เข้าไม่ครบ แล้วก็ของที่สั่งยังไม่ได้รับ ควรเริ่มเรื่องไหนก่อน'
  const result = selectQuestion(q, date)
  assert.deepEqual(result.followup.map(choice => choice.id), ['prepPay', 'consumer'])
  assert.equal(selectQuestion(q, date, undefined, 'prepPay').kind, 'next')
  assert.equal(selectQuestion(q, date, undefined, 'consumer').help.href, '#consumer-agency')
})

test('a request to quantify damages gets no directory guess or claim', () => {
  const result = selectQuestion('นายจ้างโอนเงินเดือนไม่ครบ ตามตัวบทคิดค่าเสียหายได้เท่าไหร่', date)
  assert.equal(result.edition, 'generic')
  assert.deepEqual(result.claims, [])
})

test('wage prep works without a payslip or safely approaching the employer', () => {
  for (const input of [
    'นายจ้างจ่ายค่าแรงไม่ครบ ไม่มีสลิป ควรเริ่มเช็กอะไร',
    'ค่าแรงโอนมาไม่ครบ กลัวโดนเอาคืนถ้าถามนายจ้าง ควรเริ่มตรงไหน',
    'นายจ้างจ่ายค่าแรงไม่ครบ ไม่มีสลิป ไม่กล้าถามหัวหน้า ควรเริ่มเช็กอะไร',
  ]) {
    const packet = selectQuestion(input, date)
    assert.equal(packet.edition, 'payIndependently', input)
    assert.match(packet.action, /ถ้าดูได้อย่างปลอดภัย/)
    assert.equal(packet.help.href, '#wage-agency')
  }
  const packet = selectQuestion(question, date)
  assert.equal(packet.edition, 'comparePay')
  assert.ok(packet.followup.some(({ id }) => id === 'payIndependently'))
  assert.equal(selectQuestion(question, date, undefined, 'payIndependently').kind, 'next')
})

test('topic mentions do not turn a calculation into wage preparation', () => {
  for (const input of [
    'นายจ้างโอนค่าแรงขาด ช่วยคำนวณเงินที่จะเรียกเพิ่มหน่อย',
    'ค่าแรงค้างอยู่ เอายอดมาคิดยอดที่ต้องชดเชยให้หน่อย',
    'ขอข้อมูลจากเทศบาล ถ้าเขาปฏิเสธอุทธรณ์ได้ถึงเมื่อไหร่',
  ]) assert.equal(selectQuestion(input, date).edition, 'generic', input)
})

test('reporting wishes and a merely mentioned bank keep their separate scopes', () => {
  assert.equal(selectQuestion('เงินเดือนไม่เข้า ไม่ได้จะร้องเรียน ขอเช็กยอดกับรายการธนาคารก่อน', date).edition, 'comparePay')
  assert.equal(selectQuestion('เงินเดือนโดนหักโดยนายจ้าง ยอดเข้าธนาคารน้อยลง ควรเช็กตรงไหน', date).edition, 'comparePay')
  assert.equal(selectQuestion('เรื่องค่าจ้างของนายจ้าง ยังจ่ายไม่ครบ ขอทางยื่นเรื่อง', date, new Set(['opdc-wages-service'])).edition, 'generic')
})

test('an account charge after payday remains an account charge', () => {
  const packet = selectQuestion('ธนาคารตัดค่าฟีบัญชีหลังเงินเดือนเข้า จะขอเงินคืนติดต่อใคร', date)
  assert.equal(packet.edition, 'bank')
  assert.equal(packet.help.href, '#bank-agency')
})

test('the slip comparison stays connected across a contrast clause', () => {
  const packet = selectQuestion('สลิปเขียนไว้อย่างหนึ่ง แต่เงินที่โอนจริงขาดไป 850 บาท ขอช่องทางร้องเรียนได้ไหม', date)
  assert.equal(packet.edition, 'wage')
  assert.equal(packet.help.href, '#wage-agency')
})
