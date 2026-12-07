import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { readJson, today } from '../scripts/rights/model.mjs'

export function createRightsReader(directory, target = 'public') {
  function snapshot() {
    try {
      const active = readJson(join(directory, 'active.json'), null)
      if (active?.target !== target || !/^[a-z0-9-]+$/.test(active.version)) return null
      const state = readJson(join(directory, 'source-state.json'), {})
      const withdrawals = readJson(join(directory, 'withdrawals.json'), {})
      return { active, state, withdrawals }
    } catch {
      return null
    }
  }

  const eligible = (route, state, withdrawals, date = today()) => !!route
    && (!route.expires || date < route.expires)
    && route.dependencies.every((id) => !state[id]?.held && !withdrawals[id]
      && (!state[id]?.effectiveFrom || date < state[id].effectiveFrom))

  function serve(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.sendStatus(405)
    res.set('Cache-Control', 'no-store')
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Referrer-Policy', 'no-referrer')
    res.set('Content-Security-Policy', "default-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    if (target === 'preview') res.set('X-Robots-Tag', 'noindex, noarchive')
    const file = req.path === '/' ? 'index.html' : req.path.slice(1)
    const info = snapshot()
    if (!info || !/^[a-z0-9-]+\.(html|webp|woff2|css|js|txt)$/.test(file.toLowerCase())) return res.sendStatus(404)
    const { active, state, withdrawals } = info
    const route = Object.hasOwn(active.routes, file) ? active.routes[file] : null
    if (!route) return res.sendStatus(404)
    if (route.owners && !route.owners.some((name) => eligible(active.routes[name], state, withdrawals))) {
      return res.sendStatus(410)
    }
    if (!eligible(route, state, withdrawals)) {
      const date = today()
      const survivors = Object.entries(active.routes).filter(([name, entry]) => name.endsWith('.html')
        && !['leave.html', 'index.html', 'study.html', 'help.html'].includes(name) && !name.startsWith('help-') && !name.endsWith('-text.html') && eligible(entry, state, withdrawals, date))
      const options = survivors.map(([name, entry]) => `<li><a href="${name}">${escape(entry.title ?? name)}</a></li>`).join('')
      return res.status(410).type('html').send(`<!doctype html><html lang="th"><meta charset="utf-8">
<title>อยู่ระหว่างตรวจสอบ</title><link rel="stylesheet" href="reader.css"><main class="wrapper"><h1>อยู่ระหว่างตรวจสอบ</h1>
<p>กำลังตรวจข้อมูลฉบับนี้อีกครั้ง</p>${options ? `<h2>เรื่องที่ยังอ่านได้</h2><ul>${options}</ul>` : ''}<p><a href="leave.html">ออกจากหน้านี้</a></p></main></html>`)
    }
    const path = join(directory, active.version, file)
    if (!statSync(path, { throwIfNoEntry: false })?.isFile()) return res.sendStatus(404)
    if (route.navigation) {
      let html = readFileSync(path, 'utf8').replace(/<!--rights:([a-z0-9-]+\.html)-->([\s\S]*?)<!--\/rights:\1-->/g,
        (_match, name, block) => eligible(active.routes[name], state, withdrawals) ? block : '')
      if (file === 'index.html') {
        const empty = /<section id="(topic-[a-z0-9-]+)" class="topic" data-story-group>\s*<h2>[^<]+<\/h2><ul class="situations"><\/ul><\/section>/g
        const absent = new Set(Array.from(html.matchAll(empty), (match) => match[1]))
        html = html.replace(empty, '').replace(/<a href="#(topic-[a-z0-9-]+)">[^<]+<\/a>/g,
          (link, id) => absent.has(id) ? '' : link)
        if (!html.includes('data-story=')) {
          html = html.replace('<div class="topics"></div>', '<p>กำลังตรวจบทเรียนฉบับถัดไป <a href="help.html">ดูช่องทางช่วยเหลือ</a></p>')
        }
      }
      return res.type('html').send(html)
    }
    return res.sendFile(path, { cacheControl: false, lastModified: false, dotfiles: 'deny' })
  }
  function hasEligibleLessons() {
    const info = snapshot()
    if (!info) return false
    const { active, state, withdrawals } = info
    return Object.entries(active.routes).some(([name, entry]) =>
      name.endsWith('-text.html') && eligible(entry, state, withdrawals))
  }
  return { enabled: () => !!snapshot(), hasEligibleLessons, serve }
}

const escape = (s) => s.replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
