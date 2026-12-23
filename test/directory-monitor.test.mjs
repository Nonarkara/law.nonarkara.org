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

// A server that refuses us is not a source that changed. The weekly check ran
// red for five weeks on a wage source a real network reads as passage-found,
// because the runner's address is refused by the agency's WAF.
test('a refusal is distinguished from a source that moved or is gone', async () => {
  const { observePassage, observe } = await import('../deploy/watch-directory.mjs')
  const { evidence } = await import('../server/question/evidence.mjs')
  const noRetry = () => assert.fail('unexpected retry')

  for (const status of [401, 403, 429, 500, 503]) {
    const passage = await observePassage(evidence.wageService,
      async () => new Response(null, { status }), '2027-01-10')
    assert.equal(passage.status, 'unconfirmed', `passage ${status}`)
    assert.equal(passage.reason, 'source-refused', `passage ${status}`)

    const destination = await observe(start, async () => new Response(null, { status }), noRetry)
    assert.equal(destination.status, 'unconfirmed', `destination ${status}`)
    assert.equal(destination.reason, 'destination-refused', `destination ${status}`)
  }

  // A source that moved or is gone is still an editorial task.
  for (const status of [404, 410]) {
    const passage = await observePassage(evidence.wageService,
      async () => new Response(null, { status }), '2027-01-10')
    assert.equal(passage.status, 'needs-review', `passage ${status}`)
  }
  const moved = await observe(start, async () => new Response(null, { status: 404 }), noRetry)
  assert.equal(moved.status, 'needs-review')
})

test('the weekly verdict fails on what an editor must act on, and warns on what it was refused', async () => {
  const { summarise, lines } = await import('../deploy/report-observations.mjs')

  const clean = summarise({
    results: [{ start: 'https://agency.go.th/', status: 'reachable', http: 200 }],
    passages: [{ id: 'wage', status: 'passage-found' }],
  })
  assert.equal(clean.failed, false)
  assert.deepEqual(lines(clean), [])

  // Refused from this network: a warning, not a failure — nobody can act on it.
  const refused = summarise({
    results: [{ start: 'https://agency.go.th/', status: 'unconfirmed', http: 403 }],
    passages: [{ id: 'wage', status: 'unconfirmed', reason: 'source-refused' }],
  })
  assert.equal(refused.failed, false)
  assert.equal(refused.unconfirmedPassages.length, 1)
  assert.equal(refused.unconfirmedDestinations.length, 1)
  assert.equal(lines(refused).every(line => line.level === 'warn'), true)

  // The verdict must still be able to fail.
  for (const status of ['passage-changed', 'review-expired', 'needs-review']) {
    const verdict = summarise({ results: [], passages: [{ id: 'wage', status }] })
    assert.equal(verdict.failed, true, status)
    assert.equal(verdict.needsEditor.length, 1, status)
  }
  for (const status of ['needs-review', 'unexpected-destination', 'redirect-limit']) {
    const verdict = summarise({ results: [{ start: 'https://agency.go.th/', status }], passages: [] })
    assert.equal(verdict.failed, true, status)
    assert.equal(verdict.brokenDestinations.length, 1, status)
  }
})
