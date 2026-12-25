// Compare the bytes served by the public origin with what this checkout would publish.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { answersToApprove, pages } from './pages.mjs'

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
const files = pages()
const held = answersToApprove().filter(({ slug }) => !files.has(`a/${slug}.html`)).map(({ slug }) => `a/${slug}`)
const served = [...files.keys()].filter((name) => !['_headers', '404.html'].includes(name))
for (const [path, filename, status] of [
  ...served.map((name) => [name === 'index.html' ? '' : name.replace(/\.html$/, ''), name, 200]),
  // Anything not approved, and anything never meant to be public, is a plain 404.
  ...[...held, 'data/active.json', '.git/config', 'content/approvals.json'].map((path) => [path, '404.html', 404]),
]) {
  const { response, bytes } = await fetchPublic(new URL(path, host))
  assert.equal(response.status, status, path)
  const digest = hash(new Uint8Array(bytes))
  assert.equal(digest, hash(files.get(filename)), path + ' content')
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
