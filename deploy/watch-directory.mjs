// Observe only destinations selected in the public directory; never submit case data.
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8')
const links = new Set([...html.matchAll(/<a\b[^>]*>/gi)]
  .map(([tag]) => /\bdata-official\b/i.test(tag) && tag.match(/\bhref="([^"]+)"/i)?.[1])
  .filter(Boolean))
if (!links.size) throw Error('Expected official links in directory')
const allowed = url => url.protocol === 'https:' && !url.username && !url.password && !url.port
  && (url.hostname.endsWith('.go.th') || ['www.bot.or.th', 'www.nhrc.or.th'].includes(url.hostname))

async function observe(start) {
  const signal = AbortSignal.timeout(18000)
  let url = new URL(start)
  const path = []
  try {
    for (let hop = 0; hop < 5; hop++) {
      if (!allowed(url) || url.hostname !== new URL(start).hostname) {
        return { start, path, destination: url.hostname, status: 'unexpected-destination' }
      }
      path.push(url.hostname)
      const response = await fetch(url, { redirect: 'manual', signal,
        headers: { 'User-Agent': 'NonarkaraLawDirectory/1.0 (public source availability)' } })
      await response.body?.cancel()
      if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.has('location')) {
        url = new URL(response.headers.get('location'), url)
        continue
      }
      return { start, path, http: response.status, final: url.origin + url.pathname,
        status: response.ok ? 'reachable' : 'needs-review' }
    }
    return { start, path, status: 'redirect-limit' }
  } catch (error) {
    return { start, path, status: 'unconfirmed', reason: error.cause?.code ?? error.name }
  }
}
const results = await Promise.all([...links].map(observe))
console.log(JSON.stringify({ observedAt: new Date().toISOString(), results }, null, 2))
