import { availableReferrals, escape, forRoute, groups, study } from './catalogue.mjs'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { atomicJson, contentDirectory, dependencyIds, hash, load, readJson, readerAssets, referralFor, reviewExpirations, thaiDate, today, validate } from './model.mjs'

const siteAssets = fileURLToPath(new URL('../../site/', import.meta.url))
const noLeak = '<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,noarchive">'
const editionMark = (edition, draft) => draft ? 'ฉบับทดลองอ่าน · เรื่องสมมติ' : `ฉบับ ${escape(edition.edition)}`
const asset = (name, alt = '', attr = '') => `<img src="${escape(name)}" width="508" height="508" alt="${escape(alt)}" ${attr}>`
const action = (summary, route) => `<aside class="action" id="act" aria-labelledby="action-heading">
  <h2 id="action-heading">ถ้ากำลังเจอเรื่องนี้</h2><p>${escape(summary)}</p>
  ${route ? `<p>${escape(route.scope)}</p><div class="action-links">
  ${route.phone ? `<a href="tel:${escape(route.phone)}">${escape(route.phoneLabel)}</a>` : ''}
  <a href="${escape(route.source.url)}" rel="noreferrer">${escape(route.label)}</a></div>
  <p>${escape(new URL(route.source.url).hostname)}</p>` : ''}
</aside>`

function page(title, content, { draft, css = true, kind = '' }) {
  return `<!doctype html>
<html lang="th">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${draft ? noLeak : '<meta name="referrer" content="no-referrer">'}
<title>${escape(title)}</title>${css ? '<link rel="stylesheet" href="reader.css">' : ''}</head>
<body class="${kind}">
${content}
</body>
</html>`
}

const header = `<header class="top"><div class="wrapper"><a class="brand" href="index.html" aria-label="Non-Laws · สิทธิในชีวิตจริง"><span class="brand-en">Non-Laws ·&nbsp;</span>สิทธิในชีวิตจริง</a>
<nav aria-label="ทางลัด"><a href="help.html">หาคนช่วย</a><a href="leave.html" data-exit>ออกจากหน้านี้</a></nav></div></header>`
const footer = `<footer class="footer"><div class="wrapper">
<a href="index.html">เลือกเรื่องอื่น</a><a href="study.html">แบบฝึกอ่านสิทธิ</a><a href="leave.html" data-exit>ออกจากหน้านี้</a>
<p>การออกจากหน้านี้อาจยังทิ้งร่องรอยบนอุปกรณ์</p></div></footer><script src="reader.js" defer></script>`

function practices(lesson, evidence) {
  return `<section id="practice" class="practice"><h2>${escape(lesson.propTitle)}</h2>${evidence}${lesson.practice.map((item) => `
    <h3>${escape(item.question)}</h3>${item.clue ? `<p class="changed-fact">${escape(item.clue)}</p>` : ''}<div class="choice-list">
    ${item.options.map(([choice, feedback], index) => `<details name="choice-${lesson.practice.indexOf(item)}">
    <summary>${escape(choice)}</summary><p class="feedback${index === item.correct ? ' correct' : ''}">${escape(feedback)}</p></details>`).join('\n')}
    </div>`).join('')}<p><a href="leave.html" data-exit>ออกจากหน้านี้</a></p></section>`
}

function sourceList(edition, lesson, route, draft, state) {
  const ids = [...(lesson.sources ?? []), ...lesson.claims.map((id) => edition.claims.find((claim) => claim.id === id).source)]
  if (route) ids.push(route.source.id)
  const sources = edition.sources.filter(({ id }) => ids.includes(id) && !state[id]?.held)
  if (!sources.length) return ''
  return `<details class="sources"><summary>ดูที่มาและวันที่ตรวจเอกสาร</summary><ul>${sources.map((source) =>
    `<li><a href="${escape(source.url)}" rel="noreferrer">${escape(source.title)}</a> · ${escape(source.anchor)}
    · ${escape(source.issuer)} · ${escape(thaiDate(source.checked))}${
      source.kind === 'historical' && draft ? ' · ฉบับย้อนหลังอยู่ระหว่างตรวจฉบับที่ใช้กับเหตุการณ์' : ''}</li>`).join('')}</ul></details>`
}

function lessonPage(edition, lesson, route, state, draft, textOnly) {
  const title = `<div class="opening-copy"><p class="edition">${editionMark(edition, draft)}</p>
    <h1 id="title">${escape(lesson.title)}</h1><p class="lede">${escape(lesson.prompt)}</p>
    <nav aria-label="ในตอนนี้"><a href="#act">เริ่มตรงไหน</a><a href="#practice">ลองเลือก</a></nav></div>`
  const opening = `<header class="opening">${!textOnly && lesson.art
    ? `<figure>${asset(lesson.art)}<figcaption>${escape(lesson.alt)}</figcaption></figure>` : ''}${title}</header>`
  const evidence = `<dl class="prop">${lesson.props.map(([label, text]) =>
    `<div><dt>${escape(label)}</dt><dd>${escape(text)}</dd></div>`).join('')}</dl>`
  const scene = lesson.panels.map(([speaker, line], index) => {
    const picture = textOnly ? null : (lesson.extraArt ?? [])[(index - 2) / 2]
    return `${picture ? `<figure class="supplement">${asset(picture, '', 'loading="lazy"')}</figure>` : ''}
    <p class="dialogue"><strong>${escape(speaker)}</strong> ${escape(line)}</p>`
  }).join('')
  const viewLink = textOnly ? 'กลับฉบับภาพ' : 'อ่านเป็นข้อความหรือพิมพ์'
  return page(lesson.discreet ? 'หน้าอ่าน' : lesson.title, `${header}<main class="wrapper">
    ${lesson.discreet ? action(lesson.shortcut, route) : ''}${opening}<div class="read">${lesson.discreet ? '' : action(lesson.shortcut, route)}
    <section aria-labelledby="scene"><h2 id="scene">ก่อนตัดสินใจ</h2>${scene}</section>
    ${practices(lesson, evidence)}</div>
    ${sourceList(edition, lesson, route, draft, state)}
    <p><a href="${escape(lesson.id)}${textOnly ? '' : '-text'}.html">${viewLink}</a></p>
  </main>${footer}`, { draft })
}

function indexPage(edition, lessons, draft) {
  const sections = groups.flatMap(([id, name]) => {
    const entries = lessons.filter((lesson) => lesson.group === id)
    return entries.length ? [{ id, name, entries }] : []
  })
  const rows = ({ id, name, entries }) => `<section id="topic-${id}" class="topic" data-story-group>
    <h2>${name}</h2><ul class="situations">${entries.map((lesson) => {
      const file = `${lesson.id}.html`
      return forRoute(file, `<li data-story="${escape((lesson.aliases ?? []).join(' '))}">
        <a href="${file}"><strong>${escape(lesson.title)}</strong>
        <small>${escape(lesson.description)}</small><span class="arrow" aria-hidden="true">→</span></a></li>`)
    }).join('')}</ul></section>`
  return page('สิทธิในชีวิตจริง', `${header}<main class="wrapper">
    <header class="intro"><p class="edition">${editionMark(edition, draft)}</p><h1>ตอนนี้เกิดอะไรขึ้น</h1>
    <search hidden><label for="find-story">ค้นเรื่องที่กำลังเจอ</label>
    <input id="find-story" type="search" autocomplete="off" placeholder="เช่น วันที่ เอกสาร เวลานัด">
    <p id="search-result" role="status"></p></search></header>
    <nav class="topic-index" data-group-index aria-label="เลือกตามเรื่อง">
    ${sections.map(({ id, name }) => `<a href="#topic-${id}">${name}</a>`).join('')}</nav>
    <div class="topics">${sections.map(rows).join('')}</div>
  </main>${footer}`, { draft, kind: 'index' })
}

function helpPage(referrals, draft) {
  return page('หาคนช่วย', `${header}<main class="wrapper"><header class="intro"><h1>หาคนช่วย</h1>
    <p class="lede">เลือกจากเรื่องที่ต้องการให้ช่วย แล้วเปิดช่องทางของหน่วยงานโดยตรง</p></header>
    <ul class="help-list">${referrals.map((route) => {
      return forRoute(`help-${route.id}.html`, `<li><h2><a href="help-${route.id}.html">${escape(route.label)}</a></h2>
      <p>${escape(route.scope)}</p></li>`)
    }).join('')}</ul></main>${footer}`, { draft })
}

function coursePage(lessons, draft) {
  const links = lessons.map(({ id, title, description }) =>
    forRoute(`${id}.html`, `<li><a href="${id}.html#practice">${escape(title)}</a><p>${escape(description)}</p></li>`))
  return page('แบบฝึกอ่านสิทธิ', `${header}<main class="wrapper">
    <header class="intro"><h1>แบบฝึกอ่านสิทธิ</h1><p>เลือกเรื่องหนึ่ง ลองตอบก่อนเปิดเฉลย แล้วดูว่าอะไรทำให้คำตอบเปลี่ยน</p></header>
    <ul class="study-lessons">${links.join('')}</ul>
    <details class="study-method"><summary>วิธีฝึกกับเพื่อน</summary>
    <ol class="study-list">${study.map(([title, task]) => `<li><strong>${title}</strong> ${task}</li>`).join('')}</ol></details>
</main>${footer}`, { draft })
}

export async function build({ directory, target = 'preview', state = {}, edition, only, input = contentDirectory() }) {
  edition ??= await load(undefined, { directory: input })
  if (only) {
    const lessons = only.map((id) => {
      const lesson = edition.lessons.find((entry) => entry.id === id)
      if (!lesson) throw Error(`Unknown lesson ${id}`)
      return lesson
    })
    const ids = new Set(lessons.flatMap((lesson) => dependencyIds(edition, lesson)))
    const help = target === 'preview' && lessons.length ? edition.referrals.find((r) => r.id === 'general-help') : null
    const referrals = edition.referrals.filter((entry) => ids.has(entry.id) || entry === help)
    edition = {
      ...edition, lessons, referrals,
      reviews: edition.reviews.filter((entry) => only.includes(entry.lesson)),
      claims: edition.claims.filter((entry) => ids.has(entry.id)),
      sources: edition.sources.filter((entry) => ids.has(entry.id) || entry.id === help?.source)
    }
  }
  const artBytes = new Map()
  function readArt(name) {
    if (!artBytes.has(name)) artBytes.set(name, readFileSync(join(input, 'art', name)))
    return artBytes.get(name)
  }
  const artHash = (name) => hash(readArt(name))
  const date = today()
  const issues = validate(edition, { target, date, artHash })
  if (issues.length) throw Error(issues.join('\n'))
  const draft = target === 'preview'
  const lessons = edition.lessons.filter((lesson) =>
    !state[lesson.id]?.held && !(lesson.sources ?? []).some((id) => state[id]?.held) &&
    !lesson.claims.some((id) => state[id]?.held || state[edition.claims.find((c) => c.id === id)?.source]?.held))
  const output = {}
  const resources = new Set(['reader.css', 'reader.js', 'plex-thai.woff2', 'plex-thai-700.woff2', 'OFL.txt'])
  const routes = {}
  const mediaOwners = new Map()
  const always = { dependencies: [], expires: null }
  output['index.html'] = indexPage(edition, lessons, draft)
  routes['index.html'] = { ...always, navigation: true }
  output['study.html'] = coursePage(lessons, draft)
  routes['study.html'] = { ...always, navigation: true }
  const referralOwners = new Map()
  if (!draft) {
    for (const lesson of lessons) {
      const reviewed = new Set(dependencyIds(edition, lesson))
      for (const { id } of edition.referrals.filter(({ id }) => reviewed.has(id))) {
        if (!referralOwners.has(id)) referralOwners.set(id, [])
        referralOwners.get(id).push(`${lesson.id}.html`)
      }
    }
  }
  const directoryEntries = availableReferrals(edition, state, target, date)
    .filter(({ id }) => draft || referralOwners.has(id))
    .sort((a, b) => Number(Boolean(b.priority)) - Number(Boolean(a.priority)))
  output['help.html'] = helpPage(directoryEntries, draft)
  routes['help.html'] = { ...always, navigation: true }
  for (const entry of directoryEntries) {
    const name = `help-${entry.id}.html`
    const source = entry.source
    output[name] = page(entry.label, `${header}<main class="wrapper"><header class="intro">
      <h1>${escape(entry.label)}</h1></header>
      ${action(entry.scope, { ...entry, scope: source.issuer })}
      <p class="study-link">ตรวจเอกสาร ${escape(thaiDate(source.checked))} · ${escape(source.anchor)}</p>
      <p><a href="help.html">ดูช่องทางอื่น</a></p></main>${footer}`, { draft })
    routes[name] = { dependencies: [entry.id, source.id], expires: entry.verifiedUntil ?? null, title: entry.label }
    if (!draft) routes[name].owners = referralOwners.get(entry.id)
  }
  output['leave.html'] = page('หน้าว่าง', '<main><p>หน้าว่าง</p></main>', { draft: true, css: false })
  routes['leave.html'] = always
  for (const lesson of lessons) {
    const route = referralFor(edition, lesson.referral, state, target, date)
    if (!draft && lesson.referral && !route) throw Error(`No verified referral for ${lesson.id}`)
    const explicit = [...lesson.claims.map((id) => edition.claims.find((claim) => claim.id === id).source),
      ...(lesson.sources ?? [])]
    const deps = [lesson.id, ...lesson.claims, ...explicit, ...[lesson.art, ...(lesson.extraArt ?? [])].filter(Boolean)]
    if (route) deps.push(route.id, route.source.id)
    const expiryDates = draft
      ? edition.reviews.filter((entry) => entry.lesson === lesson.id).map((entry) => entry.expires)
      : Object.values(reviewExpirations(edition, lesson, date, artHash))
    for (const claim of edition.claims.filter((item) => lesson.claims.includes(item.id))) {
      if (claim.effectiveTo) expiryDates.push(claim.effectiveTo)
    }
    if (route?.verifiedUntil) expiryDates.push(route.verifiedUntil)
    for (const name of [lesson.art, ...(lesson.extraArt ?? [])].filter(Boolean)) {
      resources.add(name)
      const owners = mediaOwners.get(name) ?? []
      owners.push(`${lesson.id}.html`)
      mediaOwners.set(name, owners)
    }
    for (const textOnly of [false, true]) {
      const file = `${lesson.id}${textOnly ? '-text' : ''}.html`
      output[file] = lessonPage(edition, lesson, route, state, draft, textOnly)
      routes[file] = { title: lesson.title, dependencies: deps, expires: expiryDates.sort()[0] ?? null }
    }
  }
  for (const resource of resources) routes[resource] = resource.endsWith('.webp')
    ? { dependencies: [resource], expires: null, owners: mediaOwners.get(resource) }
    : always
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const stage = mkdtempSync(join(directory, '.release-'))
  try {
    const digests = []
    for (const [name, data] of Object.entries(output)) writeFileSync(join(stage, name), data)
    for (const resource of resources) {
      const origin = resource.endsWith('.woff2') ? siteAssets : readerAssets
      const bytes = resource.endsWith('.webp') ? readArt(resource) : readFileSync(join(origin, resource))
      writeFileSync(join(stage, resource), bytes)
      digests.push(hash(bytes))
    }
    const version = `${edition.edition}-${hash(JSON.stringify([output, routes, digests])).slice(0, 16)}`
    const bundle = join(directory, version)
    try { renameSync(stage, bundle) } catch (err) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(err.code)) throw err
      for (const name of Object.keys(routes)) {
        const existing = join(bundle, name)
        if (!lstatSync(existing, { throwIfNoEntry: false })?.isFile() ||
          !readFileSync(existing).equals(readFileSync(join(stage, name)))) {
          throw Error(`Stored release differs from the reviewed build: ${name}`)
        }
      }
    }
    atomicJson(directory, 'active.json', { version, routes, target, builtOn: date })
    return bundle
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const arg = (key) => process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : undefined
  const target = arg('--target') ?? 'preview'
  const directory = resolve(arg('--out') ?? `data/rights-${target}`)
  const reviewFile = arg('--review-file')
  if (process.argv.includes('--review-file') && !reviewFile) throw Error('Missing review file')
  if (process.argv.includes('--lesson') && !arg('--lesson')) throw Error('Missing lesson ID')
  const only = arg('--lesson')?.split(',') ?? (target === 'public' ? [] : undefined)
  const edition = await load(reviewFile)
  const state = readJson(join(directory, 'source-state.json'), {})
  const withdrawals = readJson(join(directory, 'withdrawals.json'), {})
  for (const [id, entry] of Object.entries(withdrawals)) {
    if (entry) state[id] = { ...state[id], held: true }
  }
  console.log(await build({ directory, target, state, edition, only }))
}
