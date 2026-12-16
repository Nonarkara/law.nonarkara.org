import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import express from 'express'
import { build } from '../../scripts/rights/build.mjs'
import { checkSources, observe } from '../../scripts/rights/check-sources.mjs'
import { assetsDigest, hashArt, atomicJson, load, readJson, readerAssets, referralFor, reviewDigest, thaiDate, validate } from '../../scripts/rights/model.mjs'
import { createRightsReader } from '../../server/rights.js'

const date = '2026-12-05'
const demo = (reviewFile) => load(reviewFile, { directory: readerAssets })
const setup = (t) => {
  const path = mkdtempSync(join(tmpdir(), 'rights-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  return path
}

test('review dates, source anchor, B.E. date, keys and draft gate', async () => {
  const edition = await demo()
  assert.equal(thaiDate(date), '5 ธันวาคม 2569')
  assert.deepEqual(validate(edition, { date }), [])
  assert.ok(validate(edition, { target: 'public', date }).includes('Unresolved legal version demo-date'))
  edition.sources[0].anchor = ''
  edition.sources[1].reuse = undefined
  edition.sources[2].checked = '2026-02-30'
  edition.referrals[0].fallback = 'demo-register-route'
  edition.lessons[0].id = edition.lessons[1].id
  edition.lessons[0].referral = 'nonexistent'
  edition.lessons[0].practice[0].correct = 10
  const actual = validate(edition, { date }).join('\n')
  for (const item of ['Duplicate', 'Invalid source demo-record', 'Invalid source demo-desk',
    'Invalid source demo-register', 'cycle', 'Unknown referral', 'Invalid answer key']) assert.match(actual, new RegExp(item))
})

test('source check deduplicates repeated outages, locks parallel writes and selects a scoped fallback', async (t) => {
  const dir = setup(t)
  const edition = await demo()
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/agency-503.json', import.meta.url)))
  const fakeAgency = express()
  fakeAgency.get('/', (_req, res) => res.sendStatus(503))
  const http = fakeAgency.listen(0, '127.0.0.1')
  t.after(() => http.close())
  await once(http, 'listening')
  const record = { ...edition.sources.find((s) => s.id === 'demo-register'),
    url: `http://127.0.0.1:${http.address().port}/` }
  const runs = await Promise.allSettled([
    checkSources({ ...edition, sources: [record] }, dir),
    checkSources(edition, dir, fixture)
  ])
  assert.equal(runs[0].status, 'fulfilled')
  assert.equal(runs[1].reason.code, 'EEXIST')
  const fixtureDir = setup(t)
  await checkSources(edition, fixtureDir, fixture)
  const queue = await checkSources(edition, fixtureDir, fixture)
  assert.equal(queue.length, 1)
  assert.deepEqual(queue[0].affected, ['demo-receipt'])
  const state = readJson(join(fixtureDir, 'source-state.json'))
  assert.equal(state['demo-register'].failures, 2)
  assert.equal(referralFor(edition, 'demo-register-route', state, 'preview').id, 'general-help')
  assert.equal(referralFor(edition, 'demo-register-route', state, 'public'), undefined)
})

test('a new digest and bad redirect hold independently of HTTP success', () => {
  const source = { kind: 'historical' }
  const original = observe({}, { status: 200, digest: 'original', observedAt: '2026-12-05T00:00:00Z' }, source)
  const change = { status: 200, digest: 'new', observedAt: '2026-12-05T00:01:00Z' }
  assert.equal(observe(original, change, source).held, true)
  assert.equal(observe(original, { ...change, effectiveFrom: '2027-01-01' }, source).reason, 'future-amendment')
  assert.equal(observe(original, { ...change, status: 302, badRedirect: true }, source).held, true)
})

test('preview is separate from public, with withdrawal surviving an old pointer restore', async (t) => {
  const directory = setup(t)
  const bundle = await build({ directory, edition: await demo() })
  const reader = createRightsReader(directory, 'preview')
  const publicReader = createRightsReader(directory, 'public')
  assert.equal(publicReader.enabled(), false)
  const app = express()
  app.use('/rights', reader.serve)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/rights/`
  const request = (file, init) => fetch(base + file, init)
  const response = await request('demo-receipt.html')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.match(response.headers.get('x-robots-tag'), /noindex/)
  assert.match(await response.text(), /วันที่ในใบรับของ/)
  assert.equal((await request('demo-receipt.html', { method: 'POST' })).status, 405)
  assert.equal((await request('pilot.json')).status, 404)
  assert.equal((await request(`${bundle.split('/').at(-1)}/demo-receipt.html`)).status, 404)
  const pointer = readJson(join(directory, 'active.json'))
  atomicJson(directory, 'withdrawals.json', { 'demo-date': '2026-12-05' })
  for (const file of ['demo-receipt.html', 'demo-receipt-text.html']) {
    const held = await request(file)
    assert.equal(held.status, 410)
    assert.doesNotMatch(await held.text(), /เทียบเอกสารสองฉบับ/)
  }
  assert.equal((await request('demo-meeting.html')).status, 200)
  const contents = await (await request('index.html')).text()
  assert.doesNotMatch(contents, /href="demo-receipt.html"/)
  assert.match(contents, /href="demo-meeting.html"/)
  const course = await (await request('study.html')).text()
  assert.doesNotMatch(course, /href="demo-receipt.html#practice"/)
  assert.match(course, /href="demo-meeting.html#practice"/)
  atomicJson(directory, 'withdrawals.json', {
    'demo-date': '2026-12-05', 'demo-desk': '2026-12-05'
  })
  assert.equal((await request('help-general-help.html')).status, 410)
  const help = await (await request('help.html')).text()
  assert.doesNotMatch(help, /href="help-general-help.html"/)
  assert.match(help, /href="help-demo-register-route.html"/)
  atomicJson(directory, 'active.json', pointer)
  assert.equal((await request('demo-receipt.html')).status, 410)
  pointer.routes['demo-meeting.html'].expires = '2000-01-01'
  atomicJson(directory, 'active.json', pointer)
  assert.equal((await request('demo-meeting.html')).status, 410)
  atomicJson(directory, 'withdrawals.json', [])
  assert.equal((await request('demo-receipt.html')).status, 404)
  writeFileSync(join(directory, 'withdrawals.json'), '{invalid')
  assert.equal((await request('demo-meeting.html')).status, 404)
})

test('review ledger enables one checked edition and invalidates changed text', async (t) => {
  const dir = setup(t)
  const edition = await demo()
  await assert.rejects(build({ directory: dir, target: 'public', edition }), /Draft lesson/)
  const lesson = edition.lessons.find((entry) => entry.id === 'demo-meeting')
  assert.equal(assetsDigest(lesson, hashArt), null)
  const artHash = (name) => hashArt(name, dir)
  lesson.status = 'approved'
  lesson.art = 'fixture.webp'
  mkdirSync(join(dir, 'art'))
  writeFileSync(join(dir, 'art', lesson.art), Buffer.from('asset fixture bytes'))
  const digest = reviewDigest(edition, lesson)
  const fixtureArtDigest = assetsDigest(lesson, artHash)
  const ledger = {
    ready: ['demo-meeting'],
    approvals: ['thai-editor', 'thai-legal', 'field-lead', 'visual-auditor', 'art-owner'].map((role) =>
      ({ lesson: 'demo-meeting', reviewer: 'TEST fixture', role, digest, artDigest: fixtureArtDigest, approvedOn: date, expires: '2070-01-01' }))
  }
  ledger.approvals.push({ ...ledger.approvals[0], expires: date })
  atomicJson(dir, 'reviews.json', ledger)
  const approved = await demo(join(dir, 'reviews.json'))
  approved.lessons.find(({ id }) => id === lesson.id).art = lesson.art
  const options = { directory: dir, target: 'public', only: ['demo-meeting'], edition: approved, input: dir }
  const out = await build(options)
  atomicJson(dir, 'source-state.json', {})
  atomicJson(dir, 'withdrawals.json', {})
  const reader = createRightsReader(dir)
  const app = express()
  app.use('/rights', reader.serve)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const request = (name) => fetch(`http://127.0.0.1:${server.address().port}/rights/${name}`)
  assert.equal(reader.hasEligibleLessons(), true)
  assert.equal((await request('demo-meeting.html')).status, 200)
  assert.equal((await request('fixture.webp')).status, 200)
  const study = await (await request('study.html')).text()
  assert.match(study, /demo-meeting\.html#practice/)
  assert.doesNotMatch(study, /<ul><\/ul>/)
  for (const name of ['source-state.json', 'withdrawals.json']) {
    const other = name === 'source-state.json' ? 'withdrawals.json' : 'source-state.json'
    atomicJson(dir, other, {})
    for (const corrupt of [null, '{', '[]', '{"demo-meeting":null}']) {
      if (corrupt === null) rmSync(join(dir, name), { force: true })
      else writeFileSync(join(dir, name), corrupt)
      assert.equal(reader.hasEligibleLessons(), false, name)
      for (const route of ['demo-meeting.html', 'demo-meeting-text.html', 'fixture.webp', 'study.html']) {
        assert.equal((await request(route)).status, 404, name + ' ' + route)
      }
    }
    atomicJson(dir, name, {})
  }
  atomicJson(dir, 'withdrawals.json', { 'demo-meeting': true })
  assert.equal((await request('demo-meeting-text.html')).status, 410)
  const withdrawnStudy = await (await request('study.html')).text()
  assert.doesNotMatch(withdrawnStudy, /#practice/)
  assert.match(withdrawnStudy, /ยังไม่มีบทฝึก/)
  atomicJson(dir, 'withdrawals.json', {})
  const publicPointer = readJson(join(dir, 'active.json'))
  publicPointer.routes['demo-meeting.html'].expires = '2000-01-01'
  publicPointer.routes['demo-meeting-text.html'].expires = '2000-01-01'
  atomicJson(dir, 'active.json', publicPointer)
  assert.equal(reader.hasEligibleLessons(), false)
  assert.equal((await request('fixture.webp')).status, 410)
  writeFileSync(join(dir, 'art', lesson.art), 'changed fixture bytes')
  await assert.rejects(build(options), /approval for demo-meeting/)
  writeFileSync(join(dir, 'art', lesson.art), Buffer.from('asset fixture bytes'))
  assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /demo-meeting.html/)
  assert.doesNotMatch(readFileSync(join(out, 'index.html'), 'utf8'), /demo-receipt.html/)
  const changed = approved.lessons.find((entry) => entry.id === 'demo-meeting')
  changed.panels[0][1] += ' Diffedemo-meeting.'
  await assert.rejects(build(options), /approval for demo-meeting/)
})

test('an explicit lesson source stays required across a rebuild and rollback', async (t) => {
  const directory = setup(t)
  const edition = await demo()
  const lesson = edition.lessons.find(({ id }) => id === 'demo-meeting')
  lesson.sources = ['demo-record']
  await build({ directory, edition })
  const previous = readJson(join(directory, 'active.json'))
  assert.ok(previous.routes['demo-meeting.html'].dependencies.includes('demo-record'))
  const state = { 'demo-record': { held: true } }
  atomicJson(directory, 'source-state.json', state)
  const next = await build({ directory, edition, state })
  assert.doesNotMatch(readFileSync(join(next, 'index.html'), 'utf8'), /demo-meeting.html/)
  atomicJson(directory, 'active.json', previous)

  const app = express()
  app.use('/rights', createRightsReader(directory, 'preview').serve)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  for (const suffix of ['', '-text']) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/rights/demo-meeting${suffix}.html`)
    assert.equal(response.status, 410)
  }
})

test('public help follows the approval that covers its exact referral', async (t) => {
  const directory = setup(t)
  const edition = await demo()
  const lesson = edition.lessons.find(({ id }) => id === 'demo-meeting')
  lesson.status = 'approved'
  lesson.referral = 'demo-register-route'
  const referral = edition.referrals.find(({ id }) => id === lesson.referral)
  delete referral.fallback
  for (const entry of edition.referrals) {
    entry.availability = 'verified'
    entry.verifiedUntil = '2070-01-01'
  }
  edition.reviews = ['thai-editor', 'thai-legal', 'field-lead', 'visual-auditor'].map((role) =>
    ({ lesson: lesson.id, role, reviewer: 'Fixture', digest: reviewDigest(edition, lesson),
      approvedOn: date, expires: '2070-01-01' }))
  await build({ directory, target: 'public', only: [lesson.id], edition })
  atomicJson(directory, 'source-state.json', {})
  atomicJson(directory, 'withdrawals.json', {})
  const app = express()
  app.use('/rights', createRightsReader(directory).serve)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const request = (file) => fetch(`http://127.0.0.1:${server.address().port}/rights/${file}`)
  assert.equal((await request('help-general-help.html')).status, 404)
  const name = `help-${referral.id}.html`
  assert.equal((await request(name)).status, 200)
  const pointer = readJson(join(directory, 'active.json'))
  pointer.routes[`${lesson.id}.html`].expires = '2000-01-01'
  pointer.routes[`${lesson.id}-text.html`].expires = '2000-01-01'
  atomicJson(directory, 'active.json', pointer)
  assert.equal((await request(name)).status, 410)
  assert.ok(!(await (await request('help.html')).text()).includes(name))
  delete pointer.routes[name].owners
  atomicJson(directory, 'active.json', pointer)
  assert.equal((await request(name)).status, 410)
  pointer.routes[`${lesson.id}.html`].expires = '2070-01-01'
  pointer.routes[`${lesson.id}-text.html`].expires = '2070-01-01'
  atomicJson(directory, 'active.json', pointer)
  assert.equal((await request(name)).status, 200)
  atomicJson(directory, 'withdrawals.json', { [lesson.id]: true })
  assert.equal((await request(name)).status, 410)
})

test('versioned artwork keeps the reviewed bytes after the editorial copy changes', async (t) => {
  const directory = setup(t)
  const edition = await demo()
  const lesson = edition.lessons[0]
  lesson.art = 'print.webp'
  mkdirSync(join(directory, 'art'))
  const working = join(directory, 'art', 'working.webp')
  writeFileSync(working, 'first fixture')
  symlinkSync(working, join(directory, 'art', lesson.art))
  const out = await build({ directory, edition, input: directory })
  writeFileSync(working, 'second fixture')
  assert.equal(readFileSync(join(out, lesson.art), 'utf8'), 'first fixture')
})

test('generated lesson routes preserve the exit, directory and text editions', async () => {
  const edition = await demo()
  for (const id of ['leave', 'index', 'help-general-help', 'demo-meeting-text']) {
    edition.lessons[0].id = id
    assert.ok(validate(edition).includes('Duplicate reader route'), id)
  }
})

test('rebuilding an altered stored version preserves the current active pointer', async (t) => {
  const directory = setup(t)
  const edition = await demo()
  const first = await build({ directory, edition })
  const lesson = edition.lessons[0]
  const original = lesson.title
  lesson.title += ' (fixture)'
  await build({ directory, edition })
  const current = readJson(join(directory, 'active.json'))
  writeFileSync(join(first, 'study.html'), 'modified fixture')
  lesson.title = original
  await assert.rejects(build({ directory, edition }), /Stored release differs/)
  assert.deepEqual(readJson(join(directory, 'active.json')), current)
})

test('the reader serves its exit when the trusted checkout has a hidden parent', async (t) => {
  const directory = join(setup(t), '.checkout', 'public')
  await build({ directory, edition: await demo() })
  const app = express()
  app.use('/rights', createRightsReader(directory, 'preview').serve)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const result = await fetch(`http://127.0.0.1:${server.address().port}/rights/leave.html`)
  assert.equal(result.status, 200)
  assert.match(await result.text(), /หน้าว่าง/)
})
