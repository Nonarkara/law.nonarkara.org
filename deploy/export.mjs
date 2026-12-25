// Writes exactly the files in deploy/pages.mjs to .public-site, or with --preview everything, approved or not, to .preview-site.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pages } from './pages.mjs'

const preview = process.argv.includes('--preview')
const output = fileURLToPath(new URL(preview ? '../.preview-site' : '../.public-site', import.meta.url))
const files = pages(preview ? { target: 'preview', questions: true } : {})
rmSync(output, { recursive: true, force: true })
for (const [name, body] of files) {
  mkdirSync(dirname(join(output, name)), { recursive: true })
  writeFileSync(join(output, name), body)
}
console.log(`${files.size} files, ${[...files.keys()].filter((name) => name.startsWith('a/')).length} answers → ${output}`)
