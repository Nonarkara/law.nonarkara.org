import { closeSync, mkdirSync, openSync, readFileSync, unlinkSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { atomicJson, dependencyIds, hash, load, readJson, validDate } from './model.mjs'

export function observe(previous = {}, result, source) {
  const time = result.observedAt
  if (previous.checkedAt && time <= previous.checkedAt) return previous
  // A failed connection is transient. Editorial findings persist until reviewed.
  const pending = previous.held || previous.reason !== 'source-unreachable' ? previous.reason : null
  if (result.status !== 200 || !result.digest || result.badRedirect) {
    const failures = (previous.failures ?? 0) + 1
    const held = !!previous.held || !!result.badRedirect || failures >= 2
    const reason = result.badRedirect ? 'destination-changed' : pending ?? 'source-unreachable'
    return { ...previous, checkedAt: time, status: result.status, problem: result.problem ?? null, failures, held, reason }
  }
  const revision = previous.digest && previous.digest !== result.digest
  const future = validDate(result.effectiveFrom) && result.effectiveFrom > time.slice(0, 10)
  let effectiveFrom = previous.effectiveFrom ?? null
  if (future && (!effectiveFrom || result.effectiveFrom < effectiveFrom)) effectiveFrom = result.effectiveFrom
  let reason = pending ?? null
  if (!previous.held) {
    if (revision) reason = 'source-changed'
    if (effectiveFrom) reason = 'future-amendment'
  }
  return {
    ...previous, checkedAt: time, status: result.status, problem: null, failures: 0, digest: result.digest,
    held: !!previous.held || !!revision && !future && source.kind !== 'service',
    reason, effectiveFrom
  }
}

async function probe(source) {
  const observedAt = new Date().toISOString()
  try {
    const response = await fetch(source.url, { redirect: 'manual', signal: AbortSignal.timeout(10000) })
    if (response.status !== 200) {
      await response.body?.cancel()
      return { status: response.status, badRedirect: response.status >= 300 && response.status < 400, observedAt }
    }
    const reader = response.body.getReader()
    const chunks = []
    let length = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 8 * 1024 * 1024) {
        await reader.cancel()
        return { status: 413, observedAt }
      }
      chunks.push(value)
    }
    return { status: 200, observedAt, digest: hash(Buffer.concat(chunks)) }
  } catch (error) {
    const problem = error.cause?.code ?? error.name
    return { status: 0, observedAt, problem }
  }
}

export function reviewQueue(edition, state) {
  return edition.sources.flatMap((source) => {
    const event = state[source.id]
    if (!event?.reason) return []
    return [{
      source: source.id,
      issue: event.reason,
      status: event.status ?? null,
      problem: event.problem ?? null,
      held: !!event.held,
      effectiveFrom: event.effectiveFrom ?? null,
      affected: edition.lessons.filter((lesson) => dependencyIds(edition, lesson).includes(source.id)).map(({ id }) => id)
    }]
  })
}

export async function checkSources(edition, directory, fixture) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const lock = join(directory, '.source-check.lock')
  const handle = openSync(lock, 'wx', 0o600)
  try {
    const state = readJson(join(directory, 'source-state.json'), {})
    for (let offset = 0; offset < edition.sources.length; offset += 4) {
      const sources = edition.sources.slice(offset, offset + 4)
      const results = await Promise.all(sources.map(async (source) =>
        fixture ? fixture[source.id] ?? [] : [await probe(source)]))
      for (const [index, source] of sources.entries()) {
        for (const result of results[index]) state[source.id] = observe(state[source.id], result, source)
      }
    }
    atomicJson(directory, 'source-state.json', state)
    return reviewQueue(edition, state)
  } finally {
    closeSync(handle)
    unlinkSync(lock)
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const fixtureIndex = process.argv.indexOf('--fixture')
  const reviewIndex = process.argv.indexOf('--review-file')
  const outputIndex = process.argv.indexOf('--out')
  const fixture = fixtureIndex === -1 ? undefined : JSON.parse(readFileSync(process.argv[fixtureIndex + 1], 'utf8'))
  const directory = resolve(outputIndex === -1 ? 'data/rights-preview' : process.argv[outputIndex + 1])
  const queue = await checkSources(await load(reviewIndex === -1 ? undefined : process.argv[reviewIndex + 1]), directory, fixture)
  if (!process.argv.includes('--quiet')) console.log(JSON.stringify(queue, null, 2))
}
