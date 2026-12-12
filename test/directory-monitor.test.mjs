import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { destinations, observe } from '../deploy/watch-directory.mjs'

const start = 'https://agency.go.th/'
test('monitor covers the primary directory and the Royal Gazette fallback', async () => {
  const links = destinations(await readFile(new URL('../site/index.html', import.meta.url), 'utf8'))
  assert.ok(links.includes('https://ratchakitcha.soc.go.th/search-result/'))
  assert.equal(links.length, 8)
})

test('a recovered timeout retains both observations', async () => {
  let attempts = 0
  const result = await observe(start, async () => {
    if (!attempts++) throw new Error('timeout', { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })
    return new Response('ok')
  }, async () => {})
  assert.equal(result.status, 'reachable')
  assert.equal(result.firstAttempt.reason, 'UND_ERR_CONNECT_TIMEOUT')
  assert.equal(attempts, 2)
})

test('a certificate failure or changed host stays visible without retry', async () => {
  const noRetry = () => assert.fail('unexpected retry')
  const result = await observe(start, async () => { throw new Error('TLS', { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } }) }, noRetry)
  assert.equal(result.status, 'unconfirmed')
  const redirect = await observe(start, async url => {
    assert.equal(url.href, start)
    return new Response(null, { status: 302, headers: { location: 'https://other.go.th' } })
  }, noRetry)
  assert.equal(redirect.status, 'unexpected-destination')
})

test('changed or expired answer passages enter review without renewing the approval date', async () => {
  const { observePassage } = await import('../deploy/watch-directory.mjs')
  const { evidence } = await import('../server/question/evidence.mjs')
  const source = evidence.wageService
  const request = content => async () => new Response(content, { headers: { 'content-type': 'text/html; charset=utf-8' } })
  assert.equal((await observePassage(source, request('<p>' + source.excerpt + '</p>'), '2027-01-10')).status, 'passage-found')
  assert.equal((await observePassage(source, request('updated'), '2027-01-10')).status, 'passage-changed')
  assert.equal((await observePassage(source, request(source.excerpt), '2027-01-11')).status, 'review-expired')
  const redirected = await observePassage(source, async () => Response.redirect('https://example.org'), '2027-01-10')
  assert.equal(redirected.status, 'needs-review')
})

test('an agency access challenge does not masquerade as edited source text', async () => {
  const { observePassage } = await import('../deploy/watch-directory.mjs')
  const { evidence } = await import('../server/question/evidence.mjs')
  const observe = await observePassage(evidence.records,
    async () => new Response('Request unsuccessful. Incapsula incident ID: fixture'), '2026-12-12')
  assert.equal(observe.status, 'unconfirmed')
  assert.equal(observe.reason, 'source-access-interstitial')
})
