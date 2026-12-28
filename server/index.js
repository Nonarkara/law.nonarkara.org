import express from 'express'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRightsReader } from './rights.js'

const host = process.env.HOST ?? '127.0.0.1'

const site = fileURLToPath(new URL('../site/', import.meta.url))
const reader = createRightsReader(resolve(process.env.RIGHTS_PUBLIC_DIR ?? 'data/rights-public'))
const app = express()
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
app.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store').type('html').send(readFileSync(new URL('../site/index.html', import.meta.url), 'utf8'))
})
app.get('/index.html', (_req, res) => res.redirect(308, '/'))
app.get(/^\/rights$/, (_req, res) => res.redirect(308, '/rights/'))
app.use('/rights', reader.serve)
app.use(express.static(site, { index: false }))
app.use((_req, res) => {
  res.status(404).sendFile('404.html', { root: site })
})

const port = Number(process.env.PORT ?? 8469)
app.listen(port, host, function () {
  console.log(`Public reader listening on port ${this.address().port}`)
})
