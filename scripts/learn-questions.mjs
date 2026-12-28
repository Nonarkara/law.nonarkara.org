// Learns from example questions which answer a question is about, and whether someone is in danger. Writes site/topics.js.
//   node scripts/learn-questions.mjs                       after changing content/questions/*.json
//   node scripts/learn-questions.mjs --exam file.json      scores unseen questions [{ q, slug, urgent }], writes nothing
// Plain softmax regression on short runs of letters, so slang and typing mistakes need no word list.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { classify, pieces, plain, urgency } from '../site/match.js'
import { drafts } from '../content/answers/drafts.mjs'

const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const at = (name) => new URL(`../content/questions/${name}`, import.meta.url)

export function learn(examples, { keep = 12000, rounds = 12 } = {}) {
  const topics = ['', ...new Set(examples.map(([, topic]) => topic).filter(Boolean))], K = topics.length
  const cut = examples.map(([q]) => pieces(q)), seen = new Map()
  for (const list of cut) for (const g of list) seen.set(g, (seen.get(g) ?? 0) + 1)
  const train = (words) => {
    const index = new Map(words.map((g, i) => [g, i])), rare = words.map((g) => Math.log(examples.length / seen.get(g)))
    const X = cut.map((list) => {
      const ids = list.filter((g) => index.has(g)).map((g) => index.get(g)), size = Math.hypot(...ids.map((i) => rare[i])) || 1
      return [ids, ids.map((i) => rare[i] / size)]
    })
    const Y = examples.map(([, topic]) => topics.indexOf(topic ?? '')), W = new Float32Array(words.length * K), B = new Float32Array(K), z = new Float64Array(K)
    // The same order every time, so the same examples always give the same file.
    let seed = 1; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const order = X.map((_, i) => i)
    for (let round = 0; round < rounds; round++) {
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
      const rate = 2 / (1 + round * .15)
      for (const n of order) {
        const [ids, values] = X[n]
        z.set(B); ids.forEach((id, j) => { for (let k = 0; k < K; k++) z[k] += W[id * K + k] * values[j] })
        const top = Math.max(...z); let sum = 0
        for (let k = 0; k < K; k++) sum += z[k] = Math.exp(z[k] - top)
        for (let k = 0; k < K; k++) {
          const miss = z[k] / sum - (k === Y[n])
          if (Math.abs(miss) < 1e-4) continue
          B[k] -= rate * .1 * miss
          ids.forEach((id, j) => { const w = id * K + k; W[w] -= rate * (miss * values[j] + 2e-5 * W[w]) })
        }
      }
    }
    return { W, B, rare }
  }
  // Learn once on everything, keep the pieces that decide most, and learn again on those alone.
  const all = [...seen].filter(([, n]) => n > 2).map(([g]) => g), first = train(all)
  const force = all.map((g, i) => [g, first.rare[i] * Math.hypot(...first.W.subarray(i * K, i * K + K))])
  const words = force.sort((a, b) => b[1] - a[1]).slice(0, keep).map(([g]) => g).sort(), { W, B, rare } = train(words)
  // Each weight becomes one printable character: 45 levels either side of zero.
  const step = Math.max(...words.map((_, i) => rare[i] * Math.max(...W.subarray(i * K, i * K + K).map(Math.abs)))) / 45
  const code = (value) => String.fromCharCode(Math.round(value / step) + 80)
  return { topics, step: +step.toFixed(5), base: [...B].map((b) => +b.toFixed(3)), rare: rare.map((r) => Math.round(r * 10)).join(' '), words: words.join(' '), weights: words.map((_, i) => [...W.subarray(i * K, i * K + K)].map((w) => code(w * rare[i])).join('')).join('') }
}

export function grade(model, exam, limit) {
  const out = { right: 0, asked: 0, wrong: 0, outside: 0, shown: 0, misses: [] }
  for (const { q, slug } of exam) {
    const found = classify(q, model, limit)
    if (slug) { out.asked++; out.shown += found.length; if (found.includes(slug)) out.right++; else out.misses.push([slug, q, found]) }
    else { out.outside++; if (found.length) { out.wrong++; out.misses.push(['', q, found]) } }
  }
  return out
}

/** Changes when the examples do, so a test can tell that site/topics.js is out of date. */
export const stamp = () => createHash('sha256').update(['topics.json', 'emergencies.json'].map((name) => readFileSync(at(name))).join() + drafts.map((d) => d.question)).digest('hex').slice(0, 16)

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const exam = process.argv[2] === '--exam' && read(process.argv[3])
  const skip = new Set((exam || []).map(({ q }) => plain(q)))
  const fresh = (name) => read(at(name)).filter(([q]) => !skip.has(plain(q)))
  const examples = [...fresh('topics.json'), ...drafts.map((d) => [d.question, d.slug])], alarms = fresh('emergencies.json')
  const model = learn(examples), emergencies = learn(alarms, { keep: 5000 })
  const text = `// Written by scripts/learn-questions.mjs from content/questions. Do not edit.\nexport const examples = '${stamp()}'\nexport const topics = ${JSON.stringify(model)}\nexport const emergencies = ${JSON.stringify(emergencies)}\n`
  console.log(`${examples.length} + ${alarms.length} examples, ${Math.round(text.length / 1024)} KB, ${Math.round(gzipSync(text).length / 1024)} KB sent`)
  if (exam) {
    for (const kind of ['words alone', 'words and examples']) {
      const heard = exam.map(({ q, urgent }) => [urgent, urgency(q, kind === 'words alone' ? null : emergencies), q])
      const missed = heard.filter(([urgent, kinds]) => urgent && !kinds.includes(urgent)), calm = heard.filter(([urgent]) => !urgent)
      console.log(`emergencies, ${kind}: missed ${missed.length}/${exam.length - calm.length} (no number at all ${missed.filter(([, kinds]) => !kinds.length).length}), extra number on ${calm.filter(([, kinds]) => kinds.length).length}/${calm.length} calm questions`)
      if (process.env.SHOW) console.log(missed.map(([urgent, , q]) => `  ${urgent} | ${q}`).join('\n'))
    }
    for (const limit of [.05, .1, .15, .2]) { const g = grade(model, exam, limit); console.log(`limit ${limit}: right ${g.right}/${g.asked}, outside wrongly matched ${g.wrong}/${g.outside}, choices shown ${(g.shown / g.asked).toFixed(2)}`); if (process.env.SHOW && limit === .1) console.log(g.misses.map((m) => '  ' + m.join(' | ')).join('\n')) }
  } else writeFileSync(new URL('../site/topics.js', import.meta.url), text)
}
