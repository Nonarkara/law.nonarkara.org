// Observe only destinations selected in the public directory; never submit case data.
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { evidence } from '../server/question/evidence.mjs'
import { bangkokDate } from '../site/question-result.js'

export function destinations(html) {
  const urls = new Set()
  for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
    if (!/\sdata-(?:official|source-secondary)(?=[\s=>])/i.test(tag)) continue
    const href = tag.match(/\shref\s*=\s*(["'])(.*?)\1/i)?.[2]
    if (!href) throw Error('Missing directory link destination')
    urls.add(href)
  }
  if (!urls.size) throw Error('Expected official links in directory')
  return [...urls]
}
const allowed = url => url.protocol === 'https:' && !url.username && !url.password && !url.port
  && (url.hostname.endsWith('.go.th') || ['www.bot.or.th', 'www.nhrc.or.th'].includes(url.hostname))

// A server that refuses us is not a source that changed. A WAF block, a rate
// limit or a server error means this run could not look, and the passage may be
// exactly where it was — so the run says so instead of raising an editorial
// task nobody can act on. Only a response that says the resource moved or is
// gone is editorial: a redirect on a cited source, a 404, a 410.
// This was not a theoretical distinction. The weekly check ran red for five
// weeks on a wage source that a real network reads as passage-found, because
// the runner's address is refused by the agency's WAF.
export const refused = status => status === 401 || status === 403 || status === 429 || status >= 500

async function probe(start, request) {
  const signal = AbortSignal.timeout(18000)
  const path = []
  try {
    let url = new URL(start)
    for (let hop = 0; hop < 5; hop++) {
      if (!allowed(url) || url.hostname !== new URL(start).hostname) {
        return { start, path, destination: url.hostname, status: 'unexpected-destination' }
      }
      path.push(url.hostname)
      const response = await request(url, { redirect: 'manual', signal,
        headers: { 'User-Agent': 'NonarkaraLawDirectory/1.0 (public source availability)' } })
      await response.body?.cancel()
      if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.has('location')) {
        url = new URL(response.headers.get('location'), url)
        continue
      }
      return { start, path, http: response.status, final: url.origin + url.pathname,
        status: response.ok ? 'reachable' : refused(response.status) ? 'unconfirmed' : 'needs-review',
        ...(!response.ok && refused(response.status) ? { reason: 'destination-refused' } : {}) }
    }
    return { start, path, status: 'redirect-limit' }
  } catch (error) {
    return { start, path, status: 'unconfirmed', reason: error.cause?.code ?? error.name }
  }
}
const transient = new Set(['TimeoutError', 'UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN'])

export async function observe(start, request = fetch, pause = delay) {
  const first = await probe(start, request)
  if (!transient.has(first.reason)) return first
  await pause(1000)
  return { ...await probe(start, request), firstAttempt: first }
}

// Host changes, source edits and review expiry create an editorial task.
export async function observePassage(source, request = fetch, today = bangkokDate()) {
  const entry = { id: source.id, start: source.url, expires: source.expires }
  if (today >= source.expires) return { ...entry, status: 'review-expired' }
  try {
    const response = await request(source.url, { redirect: 'manual', signal: AbortSignal.timeout(18000) })
    if (!response.ok) {
      await response.body?.cancel()
      if (refused(response.status)) return { ...entry, status: 'unconfirmed', reason: 'source-refused', http: response.status }
      return { ...entry, status: 'needs-review', http: response.status }
    }
    const reader = response.body?.getReader()
    if (!reader) return { ...entry, status: 'unconfirmed' }
    const bytes = []
    let size = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 2_000_000) {
        await reader.cancel()
        return { ...entry, status: 'unconfirmed', reason: 'source-size' }
      }
      bytes.push(Buffer.from(value))
    }
    const sourceBytes = Buffer.concat(bytes)
    if (/Incapsula incident ID|cf-challenge|Access Denied/i.test(sourceBytes.toString('latin1')) &&
        sourceBytes.length < 16_000) {
      return { ...entry, status: 'unconfirmed', reason: 'source-access-interstitial' }
    }
    const charset = response.headers.get('content-type')?.match(/charset=([\w-]+)/i)?.[1]
      ?? sourceBytes.toString('latin1').match(/charset=["']?([\w-]+)/i)?.[1]
      ?? 'utf-8'
    const toText = value => value.replace(/<[^>]*>|&nbsp;|\s+/gi, '')
    const html = new TextDecoder(charset === 'tis-620' ? 'windows-874' : charset).decode(sourceBytes)
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    return { ...entry, status: toText(html).includes(toText(source.excerpt)) ? 'passage-found' : 'passage-changed' }
  } catch (error) {
    return { ...entry, status: 'unconfirmed', reason: error.cause?.code ?? error.name }
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8')
  const [results, passages] = await Promise.all([
    Promise.all(destinations(html).map(url => observe(url))),
    Promise.all(Object.values(evidence).map(source => observePassage(source))),
  ])
  const observedAt = new Date().toISOString()
  console.log(JSON.stringify({ observedAt, results, passages }, null, 2))
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map(r => {
      const detail = r.reason ?? r.http ?? r.status
      const first = r.firstAttempt ? ' (first attempt: ' + r.firstAttempt.reason + ')' : ''
      return '- ' + r.start + ' — ' + r.status + ' · ' + detail + first
    })
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      ['## Official directory check', observedAt, ...rows, '', '## Question desk passages',
        ...passages.map(source => `- ${source.id} · ${source.status} · ${source.start}`), '', 'Unconfirmed connections require a check from another network.', ''].join('\n'))
  }
}
