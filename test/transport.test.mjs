import assert from 'node:assert/strict'
import test from 'node:test'
import worker from '../deploy/worker.mjs'

test('plaintext request redirects to the secure version before accessing assets', async () => {
  const res = await worker.fetch(new Request('http://law.nonarkara.org/styles.css?q=1'), {})
  assert.equal(res.status, 308)
  assert.equal(res.headers.get('location'), 'https://law.nonarkara.org/styles.css?q=1')
})

test('secure requests retain asset status and headers', async () => {
  const response = new Response('หาหน้านี้ไม่เจอ', { status: 404, headers: { 'Referrer-Policy': 'no-referrer' } })
  const req = new Request('https://law.nonarkara.org/missing')
  assert.equal(await worker.fetch(req, { ASSETS: { fetch: request => { assert.equal(request, req); return response } } }), response)
})
