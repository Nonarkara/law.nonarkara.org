// The weekly verdict, kept out of the workflow so it can be tested. It ran as
// an inline node -e for five weeks without one, and it counted a WAF refusal as
// an editorial failure — so the check was red for a source a real network reads
// as passage-found, and a red nobody could act on teaches people to ignore red.
//
// Fail on what an editor must act on: a cited passage that changed, a review
// that expired, a source or destination that moved or is gone. Warn on what
// only another network can settle: anything this run was refused.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const editorial = ['passage-changed', 'review-expired', 'needs-review']
const broken = ['needs-review', 'unexpected-destination', 'redirect-limit']

export function summarise({ results = [], passages = [] }) {
  const needsEditor = passages.filter(passage => editorial.includes(passage.status))
  const unconfirmedPassages = passages.filter(passage => passage.status === 'unconfirmed')
  const brokenDestinations = results.filter(result => broken.includes(result.status))
  const unconfirmedDestinations = results.filter(result => result.status === 'unconfirmed')
  return {
    needsEditor,
    unconfirmedPassages,
    brokenDestinations,
    unconfirmedDestinations,
    failed: needsEditor.length > 0 || brokenDestinations.length > 0,
  }
}

export function lines(summary) {
  const out = []
  if (summary.unconfirmedPassages.length) {
    out.push({ level: 'warn', text: 'Unconfirmed, check from another network: '
      + summary.unconfirmedPassages.map(p => `${p.id} (${p.reason ?? p.status})`).join(', ') })
  }
  if (summary.unconfirmedDestinations.length) {
    out.push({ level: 'warn', text: 'Refused from this network, check from another: '
      + summary.unconfirmedDestinations.map(r => `${r.start} (${r.http ?? r.reason ?? 'no response'})`).join(', ') })
  }
  if (summary.needsEditor.length) {
    out.push({ level: 'error', text: 'Needs an editor: '
      + summary.needsEditor.map(p => `${p.id} (${p.status})`).join(', ') })
  }
  if (summary.brokenDestinations.length) {
    out.push({ level: 'error', text: 'Broken destinations: '
      + summary.brokenDestinations.map(r => `${r.start} (${r.status})`).join(', ') })
  }
  return out
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2]
  if (!file) throw Error('Supply the observations JSON file.')
  const { results = [], passages = [] } = JSON.parse(await readFile(file, 'utf8'))
  console.table(passages)
  console.table(results.map(({ start, status, http }) => ({ start, status, http })))
  const summary = summarise({ results, passages })
  for (const line of lines(summary)) console[line.level](line.text)
  if (summary.failed) process.exitCode = 1
}
