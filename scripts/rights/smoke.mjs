import assert from 'node:assert/strict'

const index = process.argv.indexOf('--base')
if (index === -1 || !process.argv[index + 1]) throw Error('Supply --base with the preview origin.')
const origin = new URL(process.argv[index + 1]).origin
const preview = !process.argv.includes('--public')
async function check(file) {
  const response = await fetch(`${origin}/rights/${file}`)
  assert.equal(response.status, 200, file)
  assert.equal(response.headers.get('cache-control'), 'no-store', file)
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer', file)
  if (preview) assert.match(response.headers.get('x-robots-tag'), /noindex/, file)
  const html = await response.text()
  assert.match(html, /<html lang="th">/, file)
  return html
}
const [home, help] = await Promise.all(['index.html', 'help.html', 'study.html', 'leave.html'].map(check))
const lessons = Array.from(home.matchAll(/data-story="[^"]*">\s*<a href="([a-z0-9-]+)\.html"/g), (match) => match[1])
const destinations = Array.from(help.matchAll(/href="(help-[a-z0-9-]+\.html)"/g), (match) => match[1])
if (preview || process.argv.includes('--expect-lessons')) assert.ok(lessons.length > 0)
if (process.argv.includes('--empty')) {
  assert.equal(lessons.length, 0)
  assert.deepEqual(destinations, [])
  assert.equal((await fetch(`${origin}/rights/demo-receipt.html`)).status, 404)
  const entry = await fetch(`${origin}/`)
  assert.equal(entry.status, 200)
  const html = await entry.text()
  assert.match(html, /<html lang="th">/)
  assert.doesNotMatch(html, /href="\/rights\/"/)
}
const routes = [...lessons.flatMap((id) => [`${id}.html`, `${id}-text.html`]), ...destinations]
await Promise.all(routes.map(check))
for (const path of ['pilot.json', 'active.json', 'art/source.png']) {
  assert.equal((await fetch(`${origin}/rights/${path}`)).status, 404, path)
}
console.log(`${routes.length + 4} HTML routes and private-path controls verified at ${origin}`)
