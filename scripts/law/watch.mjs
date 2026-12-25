// Weekly: is the law this site quotes still the law? Rebuilds from the official database and compares.
// Fails when a quoted section or an act's edition changed. Only warns when the database could not be reached.
//   node scripts/law/watch.mjs <empty-directory>
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function changes(before, after) {
  const acts = Object.keys({ ...before.acts, ...after.acts }).filter((id) => before.acts[id]?.edition !== after.acts[id]?.edition)
  const sections = Object.keys({ ...before.sections, ...after.sections }).filter((id) => before.sections[id]?.text !== after.sections[id]?.text)
  return { acts, sections }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const here = (name) => fileURLToPath(new URL(name, import.meta.url))
  const file = here('../../server/ask/laws.json')
  const saved = readFileSync(file, 'utf8')
  try {
    execFileSync('node', [here('fetch.mjs'), process.argv[2]], { stdio: 'inherit' })
  } catch {
    console.warn('::warning::The official law database could not be read from here. Run this from another network.')
    process.exit(0)
  }
  try {
    execFileSync('node', [here('build.mjs'), process.argv[2]], { stdio: 'inherit' })
    const { acts, sections } = changes(JSON.parse(saved), JSON.parse(readFileSync(file, 'utf8')))
    if (acts.length || sections.length) {
      console.error(`The law changed. Re-check the answers. Acts: ${acts.join(', ') || 'none'}. Sections: ${sections.join(', ') || 'none'}`)
      process.exitCode = 1
    } else console.log('Every quoted section still matches the official text.')
  } finally { writeFileSync(file, saved) }
}
