// Serves an exported directory the way the public host does, for looking, gating and screenshots.
// /api/question answers only when ANTHROPIC_API_KEY is set in your shell; it runs the Worker's own handler.
//
// Usage: node scripts/serve-public.mjs <dir> <port>
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { Readable } from 'node:stream'
import Anthropic from '@anthropic-ai/sdk'
import { BudgetCore } from '../server/ask/budget.mjs'
import { handleQuestion } from '../server/ask/handle.mjs'

const [dir, port] = process.argv.slice(2)
if (!dir || !port) {
  console.error('Usage: node scripts/serve-public.mjs <dir> <port>')
  process.exit(1)
}
const root = resolve(dir)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

const memory = new Map()
const budget = new BudgetCore({
  get: async (key) => memory.get(key),
  setAlarm: async () => {}, // the preview is restarted long before midnight
  put: async (key, value) => { for (const [k, v] of typeof key === 'string' ? [[key, value]] : Object.entries(key)) memory.set(k, v) },
  deleteAll: async () => memory.clear(),
})
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic({ maxRetries: 0 }) : undefined

createServer(async (request, response) => {
  if (request.url === '/api/question') {
    const origin = `http://${request.headers.host}`
    const reply = await handleQuestion(new Request(origin + request.url, { method: request.method, headers: request.headers, ...(request.method === 'POST' ? { body: Readable.toWeb(request), duplex: 'half' } : {}) }), origin,
      { client, budget, dailyDollars: 5, address: '127.0.0.1' })
    response.writeHead(reply.status, Object.fromEntries(reply.headers)).end(await reply.text())
    return
  }
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname)
  const file = normalize(join(root, path === '/' ? 'index.html' : extname(path) ? path : `${path}.html`))
  if (!file.startsWith(root)) {
    response.writeHead(403).end()
    return
  }
  try {
    const body = await readFile(file)
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
    response.end(body)
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
  }
}).listen(Number(port), '127.0.0.1', () => console.log('serving ' + root + ' on ' + port))
