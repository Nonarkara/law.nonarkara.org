import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// Node has no cloudflare: modules, so the one base class the Worker needs is supplied here.
const stub = 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env } }'
registerHooks({ resolve: (name, context, next) => (name === 'cloudflare:workers' ? { url: stub, shortCircuit: true } : next(name, context)) })
const { default: worker } = await import('../deploy/worker.mjs')

test('plaintext request redirects to the secure version before accessing assets', async () => {
  const res = await worker.fetch(new Request('http://law.nonarkara.org/styles.css?q=1'), {})
  assert.equal(res.status, 308)
  assert.equal(res.headers.get('location'), 'https://law.nonarkara.org/styles.css?q=1')
})

test('secure requests retain asset status and headers', async () => {
  const response = new Response('หาหน้านี้ไม่เจอ', { status: 404, headers: { 'Referrer-Policy': 'no-referrer' } })
  const req = new Request('https://law.nonarkara.org/missing')
  assert.equal(await worker.fetch(req, { ASSETS: { fetch: (request) => { assert.equal(request, req); return response } } }), response)
})

test('without a key the Worker answers nothing and says where to go', async () => {
  const origin = 'https://law.nonarkara.org'
  const result = await worker.fetch(new Request(`${origin}/api/question`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ question: 'เงินเดือนเข้าไม่ครบ', consent: true }) }), {})
  assert.equal(result.status, 503)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.match((await result.json()).error, /[ก-๙]/)
})
