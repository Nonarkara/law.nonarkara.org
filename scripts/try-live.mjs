// Asks the real AI the questions in a file and writes what a reader would see, for a person to judge.
// It costs money and stops before the limit given. The key comes from ANTHROPIC_API_KEY in your shell.
//
// Usage: node scripts/try-live.mjs <questions.json> <most dollars> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import { worstCase } from '../server/ask/budget.mjs'
import { answer, EngineError } from '../server/ask/engine.mjs'

const [file, most, out] = process.argv.slice(2)
if (!out || !(Number(most) > 0)) {
  console.error('Usage: node scripts/try-live.mjs <questions.json> <most dollars> <out.json>')
  process.exit(1)
}
const claude = new Anthropic({ maxRetries: 0 }), results = []
// Each raw reply is kept too, so a judge can see which reasons were dropped.
let raw
const client = { messages: { create: async (...args) => { const reply = await claude.messages.create(...args); raw.push(reply.content.findLast((block) => block.type === 'text')?.text ?? reply.stop_reason); return reply } } }
let total = 0
for (const { q, ...about } of JSON.parse(readFileSync(file, 'utf8'))) {
  if (total + worstCase > Number(most)) { console.log('stopped before the limit'); break }
  const start = Date.now()
  let dollars = 0, reply
  raw = []
  try { reply = await answer(client, q, { signal: AbortSignal.timeout(75_000), spend: (d) => { dollars += d } }) } catch (error) {
    if (error.status === 401 || error.status === 403) { console.error(`the key was refused (${error.status}); nothing was asked`); process.exit(1) }
    reply = { failed: `${error.name} ${error.status ?? error.message}`.slice(0, 120) }
    // An interrupted call has an unknown bill, so it counts as the most it can be.
    if (!(error instanceof EngineError || (error.status >= 400 && error.status < 500))) dollars = worstCase
  }
  total += dollars
  results.push({ q, ...about, seconds: Math.round((Date.now() - start) / 1000), dollars, reply, raw })
  writeFileSync(out, JSON.stringify(results, null, 1))
  console.log(`$${dollars.toFixed(3)} ${results.at(-1).seconds}s ${reply.kind ?? reply.failed} ${reply.action ?? reply.ask ?? ''} ${[reply.deadline, reply.police].filter(Boolean).map((d) => `${d.count} ${d.unit}`)} | ${q.slice(0, 50)}`)
}
console.log(`${results.length} questions, $${total.toFixed(2)}`)
