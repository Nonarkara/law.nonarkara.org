import express from 'express'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRightsReader } from './rights.js'

const site = fileURLToPath(new URL('../site/', import.meta.url))
const reader = createRightsReader(resolve(process.env.RIGHTS_PUBLIC_DIR ?? 'data/rights-public'))
const app = express()
app.disable('x-powered-by')

app.get('/', (_req, res) => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8')
  const guide = reader.hasEligibleLessons() ? '<a href="/rights/">อ่านบทเรียนที่ตรวจแล้ว</a>' : ''
  res.set('Cache-Control', 'no-store').type('html').send(html.replace('<!-- approved-lessons -->', guide))
})
app.get('/index.html', (_req, res) => res.redirect(308, '/'))
app.get(/^\/rights$/, (_req, res) => res.redirect(308, '/rights/'))
app.use('/rights', reader.serve)
app.use(express.static(site, { index: false }))

const port = Number(process.env.PORT ?? 8469)
app.listen(port, process.env.HOST ?? '127.0.0.1', function () {
  console.log(`Public reader listening on port ${this.address().port}`)
})
