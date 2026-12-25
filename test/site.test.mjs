import assert from 'node:assert/strict'
import test from 'node:test'
import { answersToApprove, lessonsToApprove, pages } from '../deploy/pages.mjs'
import { lastDay } from '../site/card.js'

const text = (files, name) => files.get(name).toString()
const everything = [...answersToApprove(), ...lessonsToApprove()]
const approve = (items) => Object.fromEntries(items.map(({ id, digest }) => [id, { digest }]))

test('nothing unapproved is public, and changing one word withdraws an approval', () => {
  const none = pages({ approved: {}, questions: false })
  assert.deepEqual([...none.keys()].filter((name) => /^(a|l|lessons)\//.test(name)), [])
  assert.match(text(none, 'index.html'), /<details class="offices" open>/)
  assert.doesNotMatch(text(none, 'index.html'), /href="\/(a|l)\//)

  const [answer] = answersToApprove()
  const one = pages({ approved: approve([answer]), questions: false })
  assert.ok(one.has(`a/${answer.slug}.html`))
  assert.equal([...one.keys()].filter((name) => name.startsWith('a/')).length, 1)
  assert.equal(pages({ approved: { [answer.id]: { digest: answer.digest.replace(/^./, (c) => (c === '0' ? '1' : '0')) } }, questions: false }).has(`a/${answer.slug}.html`), false)
})

test('every page keeps the quick exit, no referrer, and no code a strict browser policy would block', () => {
  const files = pages({ approved: approve(everything), questions: true })
  const html = [...files.keys()].filter((name) => name.endsWith('.html'))
  assert.equal(html.length, 2 + everything.length)
  for (const name of html) {
    const page = text(files, name)
    assert.match(page, /<html lang="th">/, name)
    assert.match(page, /<a class="exit" href="https:\/\/www\.google\.com\/" rel="noreferrer">/, name)
    assert.match(page, /<meta name="referrer" content="no-referrer">/, name)
    assert.doesNotMatch(page, /<iframe|\sstyle=|\son\w+=|<!-- (ready|lessons)|undefined|\[object/, name)
    assert.equal((page.match(/<h1/g) ?? []).length, 1, name)
    for (const [, path] of page.matchAll(/(?:href|src)="\/([^"#]+)"/g)) assert.ok(files.has(path) || files.has(`${path}.html`), `${name} links to /${path}`)
  }
})

test('the home page keeps the seven agencies and shows the box only when questions can be sent', () => {
  const home = (questions) => text(pages({ approved: approve(everything), questions }), 'index.html')
  assert.deepEqual([...home(true).matchAll(/<a data-official href="([^"]+)"/g)].map((match) => match[1]), [
    'https://oic.ombudsman.go.th/', 'https://eservice.labour.go.th/eservice/', 'https://www.nhrc.or.th/th/public-service',
    'https://complaint.ocpb.go.th/', 'https://www.bot.or.th/th/helps-complaints.html', 'https://jfo.moj.go.th/page/people.php',
    'https://www.ocs.go.th/searchlaw',
  ])
  assert.match(home(true), /data-questions="enabled"/)
  assert.match(home(false), /data-questions="disabled"/)
  assert.match(text(pages({ approved: {}, questions: false }), 'styles.css'), /body\[data-questions="disabled"\] form \{ display: none; \}/)
})

test('the last day never lands in the wrong month', () => {
  const day = (...args) => lastDay(...args).toISOString().slice(0, 10)
  assert.equal(day('2026-12-25', 3, 'เดือน'), '2027-03-25')
  assert.equal(day('2026-11-30', 3, 'เดือน'), '2027-02-28')
  assert.equal(day('2028-02-29', 1, 'ปี'), '2029-02-28')
  assert.equal(day('2026-12-25', 7, 'วัน'), '2027-01-01')
})
