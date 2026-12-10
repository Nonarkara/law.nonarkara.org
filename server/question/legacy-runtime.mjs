import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import * as nodeModule from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { hashes, revision } from './legacy-pin.mjs'

const replayScope = new AsyncLocalStorage()
const modules = new Map()
const offlineMocks = new Map([
  ['server/config.js', 'export const config = { iapp: { key: "fixture" }, ollama: { url: "https://embedding.invalid" } }'],
  ['server/non-search/classifier.js', 'export function classify() { throw new Error("Legacy classifier disabled") }'],
  ['server/non-search/corpus.js', 'export const corpusConfigured = () => false, searchCorpus = () => [], corpusSnippet = () => null'],
])
const transportPrelude = `import { replayFetch as fetch } from ${JSON.stringify(import.meta.url)}
const process = { env: { SEARXNG_URL: 'https://search.invalid' } }
const console = { warn() {} }
`

export async function replayFetch(address, init = {}) {
  init.signal?.throwIfAborted()
  const replay = replayScope.getStore()
  const target = new URL(address)
  const service = {
    'https://api.iapp.co.th/v3/store/data/thai-legal/ask': 'iapp',
    'https://search.invalid/search': 'web',
    'https://embedding.invalid/api/embed': 'embed',
  }[target.origin + target.pathname]
  if (!replay || !service) throw new Error('Legacy replay denied')
  const fixture = replay[service]
  const value = typeof fixture === 'function' ? await fixture({ address: target, ...init }) : fixture
  init.signal?.throwIfAborted()
  if (value instanceof Response) return value
  const empty = service === 'web' ? { results: [] } : service === 'embed' ? { embeddings: [] } : { grounded: false }
  return Response.json(value ?? empty)
}

export function inReplay(fixtures, run) {
  return replayScope.run(fixtures, run)
}

export function loadLegacyRuntime(directory) {
  const root = realpathSync(directory)
  if (!modules.has(root)) {
    const loading = importPinned(root)
    modules.set(root, loading)
    loading.catch(() => modules.delete(root))
  }
  return modules.get(root)
}

async function importPinned(root) {
  if (typeof nodeModule.registerHooks !== 'function') {
    throw new Error('Legacy fixture replay requires Node.js 22.15 or newer')
  }
  const pinned = new Map()
  for (const [path, expected] of Object.entries(hashes)) {
    const file = join(root, path)
    const bytes = readFileSync(file)
    if (createHash('sha256').update(bytes).digest('hex') !== expected) {
      throw new Error(`Legacy snapshot differs from ${revision} at ${path}`)
    }
    pinned.set(pathToFileURL(file).href, bytes.toString('utf8'))
  }
  const mocks = new Map(Array.from(offlineMocks, ([path, code]) =>
    [pathToFileURL(join(root, path)).href, 'data:text/javascript,' + encodeURIComponent(code)]))
  const preludeTargets = new Set(['thaiLegal.js', 'research.js'].map((name) =>
    pathToFileURL(join(root, 'server/ask', name)).href))
  const hooks = nodeModule.registerHooks({
    resolve(specifier, context, next) {
      if (!pinned.has(context.parentURL)) return next(specifier, context)
      if (specifier === import.meta.url || specifier === 'node:fs' || specifier === 'node:path' || specifier === 'node:url') {
        return next(specifier, context)
      }
      if (!specifier.startsWith('./') && !specifier.startsWith('../')) throw new Error('Unexpected legacy import')
      const path = pathToFileURL(join(dirname(fileURLToPath(context.parentURL)), specifier)).href
      if (pinned.has(path)) return { url: path, shortCircuit: true }
      if (mocks.has(path)) return { url: mocks.get(path), shortCircuit: true }
      throw new Error('Import falls outside pinned legacy modules')
    },
    load(url, context, next) {
      if (!pinned.has(url)) return next(url, context)
      const source = pinned.get(url)
      return { format: 'module', shortCircuit: true, source: preludeTargets.has(url) ? transportPrelude + source : source }
    },
  })
  try {
    const from = (path) => import(pathToFileURL(join(root, path)).href)
    const [constitution, laws, search, research] = await Promise.all([
      from('server/ask/constitution.js'), from('server/ask/laws.js'),
      from('server/non-search/index.js'), from('server/ask/research.js'),
    ])
    return { constitution, laws, search, research }
  } finally {
    hooks.deregister()
  }
}
