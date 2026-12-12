import express from 'express'
import { Readable } from 'node:stream'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRightsReader } from './rights.js'
import { evidence, selectQuestion } from './question/evidence.mjs'
import { questionResponse, readQuestion } from './question/request.mjs'

const preview = process.env.ASK_FIRST_PREVIEW === '1'
const host = process.env.HOST ?? '127.0.0.1'
if (preview && host !== '127.0.0.1') throw Error('The question preview binds to loopback only')

const site = fileURLToPath(new URL('../site/', import.meta.url))
const reader = createRightsReader(resolve(process.env.RIGHTS_PUBLIC_DIR ?? 'data/rights-public'))
const app = express()
const holdFile = process.env.ASK_FIRST_HOLD_FILE
const publicHeaders = Object.fromEntries(readFileSync(new URL('../deploy/headers', import.meta.url), 'utf8')
  .split('\n').filter(line => line.startsWith('  ')).map(line => {
    const separator = line.indexOf(':')
    return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()]
  }))
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set(publicHeaders)
  next()
})
if (preview) {
  app.use((_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, noarchive')
    res.set('Cache-Control', 'no-store')
    next()
  })
}
app.all('/api/question', async (req, res) => {
  let result = questionResponse({ error: 'ขณะนี้เปิดให้ดูตัวอย่างคำตอบ' }, 503)
  if (preview && req.method !== 'POST') {
    result = questionResponse({ error: 'ใช้ปุ่มถามเพื่อส่งคำถาม' }, 405)
  }
  if (preview && req.method === 'POST') {
    const origin = `http://127.0.0.1:${req.socket.localPort}`
    const request = new Request(origin + '/api/question', {
      method: req.method, headers: req.headers,
      body: Readable.toWeb(req), duplex: 'half',
    })
    const input = await readQuestion(request, origin)
    if (input instanceof Response) {
      result = input
    } else {
      try {
        const ids = holdFile ? JSON.parse(readFileSync(holdFile, 'utf8')) : []
        const known = new Set(Object.values(evidence).map(source => source.id))
        if (!Array.isArray(ids) || ids.some(id => !known.has(id))) throw Error('Invalid question hold list')
        result = questionResponse(selectQuestion(input.question, undefined, new Set(ids)))
      } catch {
        result = questionResponse({ error: 'ตอนนี้ระบบตอบคำถามไม่พร้อมใช้งาน' }, 503)
      }
    }
  }
  res.set(Object.fromEntries(result.headers)).status(result.status).send(await result.text())
})

app.get('/', (_req, res) => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8')
  const guide = reader.hasEligibleLessons() ? '<a href="/rights/">อ่านบทเรียนที่ตรวจแล้ว</a>' : ''
  const entry = preview ? html.replace('data-questions="disabled"', 'data-questions="enabled"') : html
  res.set('Cache-Control', 'no-store').type('html').send(entry.replace('<!-- approved-lessons -->', guide))
})
app.get('/index.html', (_req, res) => res.redirect(308, '/'))
app.get(/^\/rights$/, (_req, res) => res.redirect(308, '/rights/'))
app.use('/rights', reader.serve)
app.use(express.static(site, { index: false }))

const port = Number(process.env.PORT ?? 8469)
app.listen(port, host, function () {
  console.log(`Public reader listening on port ${this.address().port}`)
})
