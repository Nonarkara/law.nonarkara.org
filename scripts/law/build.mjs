// Pairs every topic in topics.txt with the exact current section text.
//   node scripts/law/build.mjs <cache-directory from fetch.mjs>
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { acts, actUrl } from './acts.mjs'
import { mainSections, plainText } from './sections.mjs'

const cache = process.argv[2]
const loaded = Object.fromEntries(Object.keys(acts).map((id) => {
  const file = join(cache, `${id}.json`)
  const { lawInfo, lawSections, timelines } = JSON.parse(readFileSync(file, 'utf8'))
  // stateId 01 is "still in force"; timeline type 4 is the latest consolidated edition.
  const latest = timelines.find((item) => item.timelineTypeId === '4')
  if (lawInfo.stateId !== '01') throw Error(`${id} is no longer in force`)
  if (latest.timelineLawCode.replace(/-\d+$/, '') !== lawInfo.lawCode) throw Error(`${id} has an unexpected edition`)
  return [id, { name: plainText(lawInfo.lawNameTh), edition: latest.timelineDateAd, checked: statSync(file).mtime.toISOString().slice(0, 10), sections: mainSections(lawSections) }]
}))
const sections = {}
for (const line of readFileSync(new URL('./topics.txt', import.meta.url), 'utf8').trim().split('\n')) {
  const [, id, act, raw, topic] = /^(([A-Z]+)(\S+)) (.+)$/u.exec(line)
  const number = raw.replace('_', ' ')
  const text = loaded[act].sections.get(number)
  if (!text || /^\S+\s*\S*\s*\(ยกเลิก\)$/u.test(text)) throw Error(`${id} has no text in force`)
  if (sections[id]) throw Error(`${id} is listed twice`)
  sections[id] = { act, number, topic, text }
}
writeFileSync(new URL('../../server/ask/laws.json', import.meta.url), JSON.stringify({
  source: 'สำนักงานคณะกรรมการกฤษฎีกา',
  acts: Object.fromEntries(Object.entries(loaded).map(([id, { name, edition, checked }]) => [id, { name, short: acts[id].short, edition, checked, url: actUrl(acts[id].doc) }])),
  sections,
}, null, 1) + '\n')
console.log(Object.keys(sections).length, 'sections')
