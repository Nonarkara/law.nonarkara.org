// This is the complete set of files the public directory can serve.
import { copyFileSync, lstatSync, mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, '.public-site')
const files = ['index.html', '404.html', 'styles.css', 'plex-thai.woff2', 'plex-thai-700.woff2', 'OFL.txt', 'question.js', 'question-result.js', 'dr-non-listens.webp', 'dr-non-questions.webp', 'dr-non-explains.webp', 'dr-non-pauses.webp', 'favicon.svg']
mkdirSync(output, { recursive: true })
if (!lstatSync(output).isDirectory()) throw Error('Expected a regular export directory')
const sources = [...files.map(name => [name, join(root, 'site', name)]), ['_headers', join(root, 'deploy/headers')]]
const allowed = new Set(sources.map(([name]) => name))
for (const entry of readdirSync(output, { withFileTypes: true })) {
  if (!entry.isFile() || !allowed.has(entry.name)) throw Error('Unexpected file in export directory: ' + entry.name)
}
for (const [name, source] of sources) {
  if (!lstatSync(source).isFile()) throw Error('Expected a regular file: ' + name)
  copyFileSync(source, join(output, name))
}
console.log('Public directory export: ' + [...allowed].join(', '))
