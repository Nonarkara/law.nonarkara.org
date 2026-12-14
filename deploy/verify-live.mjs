// Compare the bytes served by the public origin with this checkout.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const host = 'https://law.nonarkara.org/'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
async function fetchPublic(url) {
  try {
    const response = await fetch(url, {
      redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'Cache-Control': 'no-cache' },
    })
    return { response, bytes: await response.arrayBuffer() }
  } catch (error) {
    throw Error(`Could not verify ${url}: ${error.message}`, { cause: error })
  }
}
for (const [path, filename, status] of [
  ['', 'index.html', 200], ['styles.css', 'styles.css', 200], ['plex-thai.woff2', 'plex-thai.woff2', 200],
  ['plex-thai-700.woff2', 'plex-thai-700.woff2', 200], ['favicon.svg', 'favicon.svg', 200],
  ['OFL.txt', 'OFL.txt', 200], ['question.js', 'question.js', 200], ['question-result.js', 'question-result.js', 200],
  // The four drawings are part of the page, not decoration around it: a
  // deployment that reached the shell but not the art would look correct to a
  // probe that only compared the shell.
  ['dr-non-listens.webp', 'dr-non-listens.webp', 200],
  ['dr-non-questions.webp', 'dr-non-questions.webp', 200],
  ['dr-non-explains.webp', 'dr-non-explains.webp', 200],
  ['dr-non-pauses.webp', 'dr-non-pauses.webp', 200],
  ['rights/not-released.html', '404.html', 404],
  ['data/active.json', '404.html', 404], ['.git/config', '404.html', 404],
]) {
  const { response, bytes } = await fetchPublic(new URL(path, host))
  assert.equal(response.status, status, path)
  const digest = hash(new Uint8Array(bytes))
  assert.equal(digest, hash(await readFile(new URL('../site/' + filename, import.meta.url))), path + ' content')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.match(response.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)
  assert.equal(response.headers.get('set-cookie'), null)
  console.log(status, '/' + path, digest.slice(0, 16))
}
const { response: redirect } = await fetchPublic(host.replace('https:', 'http:'))
assert.equal(redirect.status, 308, 'HTTP must upgrade to HTTPS')
assert.equal(redirect.headers.get('location'), host)
console.log('308', 'HTTP to HTTPS')
