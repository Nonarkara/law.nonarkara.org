import assert from 'node:assert/strict'
import test from 'node:test'
import { observe } from '../../scripts/rights/check-sources.mjs'

const source = { kind: 'service' }
const day = n => `2026-12-${String(n).padStart(2, '0')}T12:00:00Z`
const ok = (n, digest) => ({ observedAt: day(n), status: 200, digest })
const missed = n => ({ observedAt: day(n), status: 503 })

test('recovery clears an isolated reachability warning while a confirmed hold remains', () => {
  const firstMiss = observe({}, missed(1), source)
  const recovered = observe(firstMiss, ok(2, 'v1'), source)
  assert.equal(recovered.reason, null)
  assert.equal(recovered.held, false)
  const held = observe(firstMiss, missed(2), source)
  assert.equal(observe(held, ok(3, 'v1'), source).held, true)
})

test('one missed check cannot erase an outstanding service change', () => {
  const initial = observe({}, ok(1, 'v1'), source)
  const changed = observe(initial, ok(2, 'v2'), source)
  const recovered = observe(observe(changed, missed(3), source), ok(4, 'v2'), source)
  assert.equal(recovered.reason, 'source-changed')
  assert.equal(recovered.held, false)
})

test('a second future amendment cannot postpone an outstanding earlier review date', () => {
  const first = observe({}, { ...ok(1, 'v1'), effectiveFrom: '2026-12-10' }, { kind: 'law' })
  const next = observe(first, { ...ok(2, 'v2'), effectiveFrom: '2026-12-20' }, { kind: 'law' })
  assert.equal(next.effectiveFrom, '2026-12-10')
})
