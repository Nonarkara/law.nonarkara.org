// Serve the exported public directory so the build that cannot ask can be
// inspected, gated and screenshotted. The geometry workflow and every local
// measurement of the disabled build run through this one file, so a gate can
// never be pointed at a different server than the one it was written against.
//
// Usage: node scripts/serve-public.mjs <dir> <port>
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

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

createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname)
  const file = normalize(join(root, path === '/' ? 'index.html' : path))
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
