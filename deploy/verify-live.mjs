// Compare the bytes served by the public origin with this checkout.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const host = 'https://law.nonarkara.org/'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const options = { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'Cache-Control': 'no-cache' } }
for (const [path, filename, status] of [
  ['', 'index.html', 200], ['styles.css', 'styles.css', 200], ['plex-thai.woff2', 'plex-thai.woff2', 200],
  ['plex-thai-700.woff2', 'plex-thai-700.woff2', 200], ['favicon.svg', 'favicon.svg', 200],
  ['OFL.txt', 'OFL.txt', 200], ['rights/not-released.html', '404.html', 404],
  ['data/active.json', '404.html', 404], ['.git/config', '404.html', 404],
]) {
  const response = await fetch(new URL(path, host), options)
  assert.equal(response.status, status, path)
  const digest = hash(new Uint8Array(await response.arrayBuffer()))
  assert.equal(digest, hash(await readFile(new URL('../site/' + filename, import.meta.url))), path + ' content')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.match(response.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)
  assert.equal(response.headers.get('set-cookie'), null)
  console.log(status, '/' + path, digest.slice(0, 16))
}
const redirect = await fetch(host.replace('https:', 'http:'), options)
assert.equal(redirect.status, 308, 'HTTP must upgrade to HTTPS')
assert.equal(redirect.headers.get('location'), host)
console.log('308', 'HTTP to HTTPS')
