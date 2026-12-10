import assert from 'node:assert/strict'
import test from 'node:test'
import { readQuestion } from '../server/question/request.mjs'
import { selectQuestion } from '../server/question/evidence.mjs'
import worker from '../deploy/worker.mjs'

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
  assert.equal(result.practice.choices.length, 2)
  for (const q of ['ฟ้องค่าจ้างได้ภายในกี่วัน', 'ขอข้อมูลข่าวสาร ต้องเปิดเผยภายในกี่วัน', 'ค่าจ้างกับหมายศาลยื่นออนไลน์ได้ไหม']) {
    const result = selectQuestion(q, date)
    assert.equal(result.kind, 'abstain')
    assert.deepEqual(result.claims, [])
    assert.deepEqual(result.sources, [])
  }
})

test('the staged Worker has no public answering capability', async () => {
  const result = await worker.fetch(new Request('https://law.nonarkara.org/api/question', { method: 'POST' }), {})
  assert.equal(result.status, 503)
  assert.equal(result.headers.get('cache-control'), 'no-store')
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
