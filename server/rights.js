import { readFileSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { readJson, today, validDate } from '../scripts/rights/model.mjs'

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const fileName = /^[a-z0-9-]+\.(html|webp|woff2|css|js|txt)$/i

const textEdition = (name, route) => name.endsWith('-text.html')
  && route.dependencies.includes(name.slice(0, -'-text.html'.length))

export function createRightsReader(directory, target = 'public') {
  function snapshot() {
    try {
      const active = readJson(join(directory, 'active.json'), null)
      if (active?.target !== target || typeof active.version !== 'string' || !/^[a-z0-9-]+$/.test(active.version)
        || !isRecord(active.routes)) return null
      for (const [name, route] of Object.entries(active.routes)) {
        if (!fileName.test(name) || !isRecord(route) || !Array.isArray(route.dependencies)
          || !route.dependencies.every((id) => typeof id === 'string')
          || (route.expires !== null && !validDate(route.expires))
          || (route.owners !== undefined && (!Array.isArray(route.owners)
            || !route.owners.every((owner) => typeof owner === 'string' && Object.hasOwn(active.routes, owner))))) return null
      }
      // An empty bootstrap and a private preview can run before the operator
      // initializes state. A populated public edition requires both ledgers.
      const needsState = target === 'public' && Object.entries(active.routes).some(([name, route]) => textEdition(name, route))
      const fallback = needsState ? undefined : {}
      const state = readJson(join(directory, 'source-state.json'), fallback)
      const withdrawals = readJson(join(directory, 'withdrawals.json'), fallback)
      if (!isRecord(state) || !isRecord(withdrawals)
        || !Object.values(state).every((entry) => isRecord(entry)
          && (!Object.hasOwn(entry, 'held') || typeof entry.held === 'boolean')
          && (entry.effectiveFrom == null || validDate(entry.effectiveFrom)))
        || !Object.values(withdrawals).every((entry) => typeof entry === 'boolean'
          || validDate(entry) || isRecord(entry))) return null
      return { active, state, withdrawals }
    } catch {
      return null
    }
  }

  const eligible = (route, state, withdrawals, date = today()) => !!route
    && (!route.expires || date < route.expires)
    && route.dependencies.every((id) => !state[id]?.held && !withdrawals[id]
      && (!state[id]?.effectiveFrom || date < state[id].effectiveFrom))

  function available(name, info, date) {
    const { active, state, withdrawals } = info
    const route = active.routes[name]
    if (!eligible(route, state, withdrawals, date)) return false
    let owners = route.owners
    // Earlier public manifests identify the selected referral in each lesson's dependencies.
    if (!owners && target === 'public' && name.startsWith('help-') && name.endsWith('.html')) {
      const referral = name.slice(5, -5)
      if (route.dependencies.includes(referral)) {
        owners = Object.keys(active.routes).filter((file) => textEdition(file, active.routes[file])
          && active.routes[file].dependencies.includes(referral))
      }
    }
    return !owners || owners.some((owner) => eligible(active.routes[owner], state, withdrawals, date))
  }

  function serve(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.sendStatus(405)
    res.set('Cache-Control', 'no-store')
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Referrer-Policy', 'no-referrer')
    res.set('Content-Security-Policy', "default-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    if (target === 'preview') res.set('X-Robots-Tag', 'noindex, noarchive')
    const file = req.path === '/' ? 'index.html' : req.path.slice(1)
    const info = snapshot()
    if (!info || !fileName.test(file)) return res.sendStatus(404)
    const { active } = info
    const date = today()
    const route = Object.hasOwn(active.routes, file) ? active.routes[file] : null
    if (!route) return res.sendStatus(404)
    if (!available(file, info, date)) {
      if (!file.endsWith('.html')) return res.sendStatus(410)
      const survivors = Object.entries(active.routes).filter(([name]) => name.endsWith('.html')
        && !['leave.html', 'index.html', 'study.html', 'help.html'].includes(name) && !name.startsWith('help-') && !name.endsWith('-text.html') && available(name, info, date))
      const options = survivors.map(([name, entry]) => `<li><a href="${name}">${escape(entry.title ?? name)}</a></li>`).join('')
      return res.status(410).type('html').send(`<!doctype html><html lang="th"><meta charset="utf-8">
<title>อยู่ระหว่างตรวจสอบ</title><link rel="stylesheet" href="reader.css"><main class="wrapper"><h1>อยู่ระหว่างตรวจสอบ</h1>
<p>กำลังตรวจข้อมูลฉบับนี้อีกครั้ง</p>${options ? `<h2>เรื่องที่ยังอ่านได้</h2><ul>${options}</ul>` : ''}<p><a href="leave.html">ออกจากหน้านี้</a></p></main></html>`)
    }
    const root = join(directory, active.version)
    const path = join(root, file)
    if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) return res.sendStatus(404)
    if (route.navigation) {
      let html = readFileSync(path, 'utf8').replace(/<!--rights:([a-z0-9-]+\.html)-->([\s\S]*?)<!--\/rights:\1-->/g,
        (_match, name, block) => available(name, info, date) ? block : '')
      if (file === 'index.html') {
        const empty = /<section id="(topic-[a-z0-9-]+)" class="topic" data-story-group>\s*<h2>[^<]+<\/h2><ul class="situations"><\/ul><\/section>/g
        const absent = new Set(Array.from(html.matchAll(empty), (match) => match[1]))
        html = html.replace(empty, '').replace(/<a href="#(topic-[a-z0-9-]+)">[^<]+<\/a>/g,
          (link, id) => absent.has(id) ? '' : link)
        if (!html.includes('data-story=')) {
          html = html.replace('<div class="topics"></div>', '<p>กำลังตรวจบทเรียนฉบับถัดไป <a href="help.html">ดูช่องทางช่วยเหลือ</a></p>')
        }
      }
      if (file === 'study.html') {
        const emptyStudy = '<p>ยังไม่มีบทฝึกให้เปิดตอนนี้ <a href="index.html">ดูบทเรียนล่าสุด</a></p>'
        html = html.replace(/<li><h2>[^<]+<\/h2><p>[^<]+<\/p>\s*<ul><\/ul><\/li>/g, '')
          .replace(/<ol class="study-list">\s*<\/ol>/g, emptyStudy)
          .replace(/<ul class="study-lessons">\s*<\/ul>/g, emptyStudy)
      }
      return res.type('html').send(html)
    }
    return res.sendFile(file, { root, cacheControl: false, lastModified: false, dotfiles: 'deny' })
  }
  function hasEligibleLessons() {
    const info = snapshot()
    if (!info) return false
    const date = today()
    return Object.entries(info.active.routes).some(([name, entry]) =>
      textEdition(name, entry) && available(name, info, date))
  }
  function hasLesson(id) {
    const info = snapshot()
    return !!info && available(id + '.html', info, today())
  }
  return { enabled: () => !!snapshot(), hasEligibleLessons, hasLesson, serve }
}

const escape = (s) => s.replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
