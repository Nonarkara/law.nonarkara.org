import { createHash } from 'node:crypto'
import { inReplay, loadLegacyRuntime } from './legacy-runtime.mjs'

export function createLegacyLookup({ directory = process.env.ASK_FIRST_LEGACY_DIR, fixtures } = {}) {
  return async function lookup({ question, signal }) {
    signal?.throwIfAborted()
    if (!directory || !fixtures || !question?.trim()) return []
    const { constitution, laws, search } = await loadLegacyRuntime(directory)
    signal?.throwIfAborted()
    const sections = constitution.constitutionForLaws(undefined, question)
    const retrievalQuestion = sections.length
      ? `${question}\nรัฐธรรมนูญแห่งราชอาณาจักรไทย มาตรา ${sections.map(({ section }) => section).join(' ')}`
      : question
    const found = await inReplay(fixtures, () => search.nonSearch({
      question: retrievalQuestion,
      forceThaiLegal: true,
      skipClassifier: true,
      skipWeb: sections.length > 0,
      legalWebOnly: true,
      keepText: true,
      loopMs: laws.LAWS_SEARCH_MS,
      signal,
    }))
    signal?.throwIfAborted()
    const sources = laws.buildLawsSources({
      sections,
      appendix: constitution.withConstitution(found.thaiLegal?.appendix, sections),
      web: found.sources,
    })
    return sources.flatMap(({ title, uri, text, kind }) => {
      let url
      try { url = new URL(uri) } catch { return [] }
      if (url.protocol !== 'https:' || url.username || url.password) return []
      const section = /มาตรา ([0-9๐-๙]+(?:\/[0-9๐-๙]+)?)$/.exec(title)?.[1]
      const id = createHash('sha256').update(uri).digest('hex')
      return [{ id, title, excerpt: text, url: uri, kind, ...(section ? { section } : {}) }]
    })
  }
}
