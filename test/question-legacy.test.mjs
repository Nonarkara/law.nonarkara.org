import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLegacyLookup } from '../server/question/legacy.mjs'
import { inReplay, loadLegacyRuntime } from '../server/question/legacy-runtime.mjs'

const directory = process.env.ASK_FIRST_LEGACY_DIR
const pinned = (name, run) => test(name, { skip: directory ? false : 'Pinned private snapshot unavailable' }, run)
const question = 'อ่านวันที่ในเอกสารทดลองอย่างไร'
const response = {
  grounded: true,
  citations: {
    statutes: [{ law_name: 'ข้อกำหนดห้องเรียนสมมติ', section: '12', text: 'ดูที่วันที่กำกับในบัตรแบบฝึก' }],
    deka: [{ case_id: '12/2561', principle: 'ข้อความจำลองสำหรับทดสอบลำดับเท่านั้น' }],
  },
}
const web = { results: [
  { url: 'https://example.invalid/', title: 'กระดานตัวอย่าง', content: 'ข้อความตัดออก' },
  { url: 'https://example.go.th/practice', title: 'หน้าตัวอย่าง', content: 'ข้อความในตัวอย่าง' },
] }

test('disabled replay and an already cancelled replay never load the snapshot', async () => {
  const lookup = createLegacyLookup({ directory: '/missing-snapshot' })
  assert.deepEqual(await lookup({ question }), [])
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(lookup({ question, signal: controller.signal }), { name: 'AbortError' })
})

pinned('replay preserves legacy source order, excerpt and citation position, filtering unapproved hosts', async () => {
  const fixtures = {
    iapp: ({ body }) => {
      assert.deepEqual(JSON.parse(body), {
        question, include_deka: true, statute_top_k: 8, deka_top_k: 4, max_tokens: 1400,
      })
      return response
    },
    web,
  }
  const actual = await createLegacyLookup({ directory, fixtures })({ question })
  assert.deepEqual(actual.map(({ kind }) => kind), ['statute', 'deka', 'web'])
  assert.equal(actual[0].section, '12')
  assert.equal(actual[1].excerpt, response.citations.deka[0].principle)
  assert.equal(actual[2].url, web.results[1].url)
  assert.ok(actual.every(({ id, checked }) => /^[a-f0-9]{64}$/.test(id) && checked === undefined))

  const { laws, search, research } = await loadLegacyRuntime(directory)
  const found = await inReplay(fixtures, () => search.nonSearch({
    question, forceThaiLegal: true, skipClassifier: true, keepText: true, legalWebOnly: true,
    loopMs: laws.LAWS_SEARCH_MS,
  }))
  const baseline = laws.buildLawsSources({ appendix: found.thaiLegal.appendix, web: found.sources })
  assert.deepEqual(actual.map(({ title, url, excerpt }) => ({ title, uri: url, text: excerpt })),
    baseline.map(({ title, uri, text }) => ({ title, uri, text })))
  assert.match(laws.lawsPack(baseline), /^\[1\] .*มาตรา 12/m)
  const citations = research.mapCitations('อธิบายประกอบ [1] [2] [99]', baseline.length)
  assert.equal(JSON.stringify(citations).includes('99'), false)
})

pinned('constitution selection retains the pinned exception and skips the web fixture', async () => {
  let calledWeb = false
  const fixtures = { web: () => { calledWeb = true; return web } }
  const lookup = createLegacyLookup({ directory, fixtures })
  const results = await lookup({ question: 'รัฐธรรมนูญ มาตรา ๓๖ มีข้อยกเว้นอะไร' })
  assert.equal(calledWeb, false)
  assert.equal(results[0].section, '36')
  assert.equal(results[0].kind, 'constitution')
  assert.match(results[0].excerpt, /หรือมีเหตุอย่างอื่นตามที่กฎหมายบัญญัติ/)
  const { laws, constitution } = await loadLegacyRuntime(directory)
  const sections = constitution.constitutionForLaws(undefined, 'มาตรา 36')
  const sources = laws.buildLawsSources({ sections })
  const checked = laws.finishLawsAnswer({
    answer: 'ตอบตัวอย่าง [1] [9]', confidence: 'high', sections, sources,
  })
  assert.match(checked.answer, /หรือมีเหตุอย่างอื่นตามที่กฎหมายบัญญัติ/)
  assert.doesNotMatch(checked.answer, /\[9\]/)
  assert.match(laws.translateUser({ answer: checked.answer, languageLabel: 'English',
    clauses: sections.flatMap(({ text }) => laws.exceptionClauses(text)),
  }), /หรือมีเหตุอย่างอื่นตามที่กฎหมายบัญญัติ/)
  assert.deepEqual(laws.lawsProviderIds(['groq', 'ollama', 'gemini']), ['groq', 'gemini'])
  assert.equal(laws.LAWS_SEARCH_MS, 45_000)
  assert.equal(laws.LAWS_WALL_MS, 120_000)
})

pinned('missing or cancelled fixtures cannot become candidate passages', async () => {
  const empty = createLegacyLookup({ directory, fixtures: {} })
  assert.deepEqual(await empty({ question }), [])
  const controller = new AbortController()
  const cancelled = createLegacyLookup({ directory, fixtures: {
    iapp: () => { controller.abort(); return response },
  } })
  await assert.rejects(cancelled({ question, signal: controller.signal }), { name: 'AbortError' })
})

pinned('a legacy candidate enables only an exact reviewed passage', async () => {
  const { answerQuestion } = await import('../server/question/answer.mjs')
  const { evidence, selectQuestion } = await import('../server/question/evidence.mjs')
  const source = evidence.wageService
  const q = 'มีช่องทางไหนยื่นคำร้องออนไลน์เรื่องค่าจ้าง'
  const run = async content => {
    const lookup = createLegacyLookup({ directory, fixtures: {
      iapp: { grounded: false }, web: { results: [{ url: source.url, title: source.title, content }] },
    } })
    return (await answerQuestion(q, { select: selectQuestion, lookup })).json()
  }
  assert.equal((await run(source.excerpt)).sources[0]?.id, source.id)
  assert.deepEqual((await run('ข้อความอื่นในเว็บเดียวกัน')).claims, [])
})
