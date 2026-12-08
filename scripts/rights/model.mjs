import { createHash } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const readerAssets = fileURLToPath(new URL('../../content/rights', import.meta.url))
export const contentDirectory = () => resolve(process.env.RIGHTS_CONTENT_DIR ?? readerAssets)
const validArtName = (name) => typeof name === 'string' && /^[a-z0-9-]+\.webp$/.test(name)
export function hashArt(name, directory = contentDirectory()) {
  if (!validArtName(name)) throw Error('Invalid artwork name')
  return hash(readFileSync(join(directory, 'art', name)))
}

export async function load(reviewFile, { directory = contentDirectory() } = {}) {
  let content
  if (directory === readerAssets) {
    content = readJson(join(readerAssets, 'demo.json'))
  } else {
    const pilot = readJson(join(directory, 'pilot.json'))
    const library = await import(pathToFileURL(join(directory, 'library.mjs')).href)
    content = {
      ...pilot,
      edition: library.edition ?? 'library',
      sources: [...pilot.sources, ...library.sources],
      referrals: [...pilot.referrals, ...library.referrals],
      lessons: [...pilot.lessons.map((entry) => {
        const [group, aliases] = library.pilotTopics[entry.id]
        return { ...entry, group, aliases }
      }), ...library.lessons]
    }
  }
  const reviewed = reviewFile ? readJson(reviewFile) : {}
  return {
    ...content,
    sources: [...content.sources, ...(reviewed.sources ?? [])],
    claims: content.claims.map((entry) => ({ ...entry, ...reviewed.claims?.[entry.id], id: entry.id })),
    referrals: content.referrals.map((entry) => ({ ...entry, ...reviewed.referrals?.[entry.id], id: entry.id })),
    reviews: reviewed.approvals ?? content.reviews,
    lessons: content.lessons.map((entry) => reviewed.ready?.includes(entry.id) ? { ...entry, status: 'approved' } : entry)
  }
}
export const hash = (value) => createHash('sha256').update(value).digest('hex')
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format()
export const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
export const thaiDate = (date) => new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
  dateStyle: 'long', timeZone: 'Asia/Bangkok'
}).format(new Date(date))

export function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT' && fallback !== undefined) return fallback
    throw err
  }
}

export function atomicJson(directory, name, value) {
  const temporary = join(directory, `.${name}-${process.pid}`)
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 })
  renameSync(temporary, join(directory, name))
}

export function dependencyIds(edition, lesson) {
  const ids = new Set([lesson.id, ...lesson.claims, ...(lesson.sources ?? [])])
  for (const asset of [lesson.art, ...(lesson.extraArt ?? [])].filter(Boolean)) ids.add(asset)
  for (const id of lesson.claims) ids.add(edition.claims.find((claim) => claim.id === id)?.source)
  let referral = lesson.referral
  while (referral && !ids.has(referral)) {
    const record = edition.referrals.find((item) => item.id === referral)
    ids.add(referral)
    ids.add(record?.source)
    referral = record?.fallback
  }
  return [...ids].filter(Boolean)
}

export function assetsDigest(lesson, artHash) {
  const assets = [lesson.art, ...(lesson.extraArt ?? [])].filter(Boolean)
  return assets.length ? hash(assets.map(artHash).join(':')) : null
}

export function reviewDigest(edition, lesson) {
  const ids = dependencyIds(edition, lesson)
  const records = [lesson, ...[edition.sources, edition.claims, edition.referrals]
    .flat().filter((record) => ids.includes(record.id))]
  return hash(JSON.stringify(records))
}

export function reviewExpirations(edition, lesson, date, artHash) {
  const digest = reviewDigest(edition, lesson)
  const art = assetsDigest(lesson, artHash)
  const roles = ['thai-editor', 'thai-legal', 'field-lead', 'visual-auditor', ...(art ? ['art-owner'] : [])]
  const expirations = Object.fromEntries(roles.map((role) => [role, null]))
  for (const approval of edition.reviews) {
    if (!Object.hasOwn(expirations, approval.role) || approval.lesson !== lesson.id || !approval.reviewer?.trim()
      || approval.digest !== digest || (art && approval.artDigest !== art)
      || !validDate(approval.approvedOn) || approval.approvedOn > date
      || !validDate(approval.expires) || approval.expires <= date) continue
    if (!expirations[approval.role] || approval.expires > expirations[approval.role]) {
      expirations[approval.role] = approval.expires
    }
  }
  return expirations
}

export function validate(edition, { target = 'preview', date = today(), artHash = () => null } = {}) {
  const issues = []
  const require = (condition, issue) => { if (!condition) issues.push(issue) }
  const { sources, claims, referrals, lessons } = edition
  const ids = [...sources, ...claims, ...referrals, ...lessons].map(({ id }) => id)
  const sourceIds = new Set(sources.map(({ id }) => id))
  require(new Set(ids).size === ids.length && ids.every((id) => typeof id === 'string' && /^[a-z0-9-]+$/.test(id)), 'Duplicate or invalid ID')
  const pages = ['index', 'study', 'help', 'leave', ...referrals.map(({ id }) => `help-${id}`),
    ...lessons.flatMap(({ id }) => [id, `${id}-text`])]
  require(new Set(pages).size === pages.length, 'Duplicate reader route')
  require(['preview', 'public'].includes(target), 'Unknown target')
  require(typeof edition.edition === 'string' && /^[a-z0-9-]+$/.test(edition.edition), 'Invalid edition ID')
  for (const source of sources) {
    let url
    try { url = new URL(source.url) } catch {}
    require(url?.protocol === 'https:' && !url.username && !url.password && source.anchor && source.issuer
      && source.reuse === 'link' && validDate(source.checked) && source.checked <= date, `Invalid source ${source.id}`)
  }
  for (const claim of claims) {
    require(sourceIds.has(claim.source) && claim.scope, `Invalid claim ${claim.id}`)
    if (claim.status === 'approved' || target === 'public') {
      const source = sources.find((record) => record.id === claim.source)
      require(claim.status === 'approved' && source?.kind !== 'historical'
        && validDate(claim.effectiveFrom) && claim.effectiveFrom <= date
        && (claim.effectiveTo === null || validDate(claim.effectiveTo) && date < claim.effectiveTo),
      `Unresolved legal version ${claim.id}`)
    }
  }
  for (const referral of referrals) {
    require(!referral.phone || /^\+?\d{3,15}$/.test(referral.phone) && referral.phoneLabel, `Invalid phone ${referral.id}`)
    require(sourceIds.has(referral.source) && referral.scope, `Invalid referral ${referral.id}`)
    const visited = new Set()
    let current = referral
    while (current) {
      if (visited.has(current.id)) {
        issues.push(`Referral cycle ${referral.id}`)
        break
      }
      visited.add(current.id)
      if (!current.fallback) break
      current = referrals.find(({ id }) => id === current.fallback)
      require(current, `Unknown fallback for ${referral.id}`)
    }
  }
  for (const lesson of lessons) {
    require((lesson.sources ?? []).every((id) => sourceIds.has(id)), `Unknown lesson source ${lesson.id}`)
    require(!lesson.referral || referrals.some(({ id }) => id === lesson.referral), `Unknown referral ${lesson.id}`)
    require(lesson.claims.every((id) => claims.some((record) => record.id === id)), `Unknown claim ${lesson.id}`)
    const validArt = (!lesson.art || validArtName(lesson.art)) && (lesson.extraArt ?? []).every(validArtName)
    require(validArt, `Invalid image ${lesson.id}`)
    require(lesson.practice.every(({ options, correct }) => Number.isInteger(correct) && options[correct]),
      `Invalid answer key ${lesson.id}`)
    if (target !== 'public' || !validArt) continue
    require(lesson.status === 'approved', `Draft lesson ${lesson.id}`)
    for (const [role, expires] of Object.entries(reviewExpirations(edition, lesson, date, artHash))) {
      require(expires, `Missing current ${role} approval for ${lesson.id}`)
    }
  }
  return issues
}

export function referralFor(edition, id, state, target, date = today()) {
  const referral = edition.referrals.find((item) => item.id === id)
  if (!referral) return undefined
  const source = edition.sources.find((item) => item.id === referral.source)
  const current = referral.availability === 'verified' && validDate(referral.verifiedUntil) && date < referral.verifiedUntil
  const preview = target === 'preview' && referral.availability === 'listed'
  if (!state[id]?.held && !state[source.id]?.held && (current || preview)) return { ...referral, source }
  return referralFor(edition, referral.fallback, state, target, date)
}
