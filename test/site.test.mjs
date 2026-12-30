import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { answersToApprove, lastStep, lessonsToApprove, pages } from '../deploy/pages.mjs'
import { dangers, places } from '../server/ask/places.mjs'
import { cardHtml, lastDay } from '../site/card.js'

const text = (files, name) => files.get(name).toString()
const everything = [...answersToApprove(), ...lessonsToApprove()]
const approve = (items) => Object.fromEntries(items.map(({ id, digest }) => [id, { digest }]))

test('nothing unapproved is public, and changing one word withdraws an approval', () => {
  const none = pages({ approved: {}, questions: false })
  assert.deepEqual([...none.keys()].filter((name) => /^(a|l|lessons)\//.test(name)), [])
  assert.match(text(none, 'index.html'), /<div class="offices" id="offices">/)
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
  assert.match(home(false), /data-questions="local"/)
  assert.match(text(pages({ approved: {}, questions: false }), 'index.html'), /data-questions="disabled"/)
  assert.match(text(pages({ approved: {}, questions: false }), 'styles.css'), /body\[data-questions="disabled"\] form \{ display: none; \}/)
})

test('the home headline promises what the page can do, in all three states', () => {
  const h1 = (files) => /<h1 id="question-title" data-rank="1">([^<]*)<\/h1>/.exec(text(files, 'index.html'))[1]
  assert.equal(h1(pages({ approved: approve(everything), questions: true })), 'เกิดอะไรขึ้น?')
  assert.equal(h1(pages({ approved: approve(everything), questions: false })), 'เกิดอะไรขึ้น?')
  assert.equal(h1(pages({ approved: {}, questions: false })), 'หาหน่วยงานที่ช่วยได้')
  // The engine closed and nothing approved is the state the public build is in
  // today. The headline asked the reader what happened and then gave them a
  // list of phone numbers, under a summary that repeated nothing.
  const bare = text(pages({ approved: {}, questions: false }), 'index.html')
  assert.doesNotMatch(bare, /<summary>หาหน่วยงานเอง<\/summary>/)
  assert.doesNotMatch(bare, /เกิดอะไรขึ้น/)
})

test('the last day never lands in the wrong month', () => {
  const day = (...args) => lastDay(...args).toISOString().slice(0, 10)
  assert.equal(day('2026-12-25', 3, 'เดือน'), '2027-03-25')
  assert.equal(day('2026-11-30', 3, 'เดือน'), '2027-02-28')
  assert.equal(day('2028-02-29', 1, 'ปี'), '2029-02-28')
  assert.equal(day('2026-12-25', 7, 'วัน'), '2027-01-01')
})

test('the date calculator says what it will tell you before a date is chosen', () => {
  const files = pages({ approved: approve(everything), questions: true })
  const withCount = [...files.keys()].filter((name) => name.startsWith('a/') && text(files, name).includes('class="count"'))
  assert.ok(withCount.length > 0, 'some answer has a deadline to count')
  for (const name of withCount) {
    // An empty output left the field reading as a form to fill in, with nothing
    // to say what filling it would give.
    assert.doesNotMatch(text(files, name), /<output><\/output>/, name)
    assert.match(text(files, name), /<output data-cue>เลือกวันที่เริ่มนับ เพื่อดูว่าต้องเสร็จก่อนวันไหน<\/output>/, name)
  }
})

test('the paper guard exempts exactly what the print stylesheet removes', () => {
  // The guard holds the answer's parts to the paper, except the ones print
  // removes on purpose. That exemption is written down three times — once in the
  // stylesheet, once in the paper guard, once in the rule scan — and they can
  // drift apart in the unsafe direction: a part print stops printing would keep
  // passing.
  const css = text(pages({ approved: {}, questions: false }), 'styles.css')
  const block = /@media print \{([\s\S]*?)\n\}/.exec(css)[1]
  const removed = [...block.matchAll(/([^{}]+)\{[^}]*display:\s*none/g)]
    .flatMap(([, selectors]) => selectors.split(',').map((s) => s.trim())).sort()
  const guard = readFileSync(new URL('../scripts/check-page.mjs', import.meta.url), 'utf8')
  const exempt = [.../const parts = \[([^\]]+)\]/.exec(guard)[1].matchAll(/'([^']+)'/g)].map(([, s]) => s.trim()).sort()
  assert.deepEqual(exempt, removed)
  const chrome = /const chromeParts = '([^']+)'/.exec(guard)[1].split(',').map((s) => s.trim()).sort()
  assert.deepEqual(chrome, removed)
})

test('the box on the reader\'s device says where the question goes, and knows only approved answers', () => {
  const [one, two] = answersToApprove()
  const home = text(pages({ approved: approve([one]), questions: false }), 'index.html')
  assert.match(home, /คำถามไม่ถูกส่งออกจากเครื่องนี้/)
  assert.doesNotMatch(home, /Anthropic|ต่างประเทศ/)
  assert.ok(home.includes(one.slug) && !home.includes(two.slug) && !home.includes(two.question))
  const ai = text(pages({ approved: approve([one]), questions: true }), 'index.html')
  // Open or closed, the first button only looks on the device. Sending is its own button, with its own sentence.
  assert.match(ai, /ยังไม่ส่งไปไหน/)
  assert.match(ai, /คำถามจะถูกส่งไปต่างประเทศ[^<]*<\/p>\s*<button type="button" id="ask-ai">/)
  assert.match(ai, /Anthropic/)
  assert.ok(ai.includes(`"slug":"${one.slug}"`) && !ai.includes(two.slug))
  assert.doesNotMatch(home, /id="send"|<!-- /)
})

test('every answer but one carries a message; a shared phone gets none for violence at home', () => {
  const files = pages({ approved: approve(everything), questions: false })
  assert.deepEqual(answersToApprove().map(({ slug }) => slug).filter((slug) => !text(files, `a/${slug}.html`).includes('class="message"')), ['domestic-violence'])
})

test('the emergency numbers are on the question page before anything is typed', () => {
  for (const approved of [{}, approve(everything)]) for (const n of ['191', '1669', '1441', '1323']) assert.ok(text(pages({ approved, questions: false }), 'index.html').includes(`href="tel:${n}"`), n)
})

test('a story gives no number that its answer or the checked phone list does not hold, and links to an answer that exists', () => {
  const answers = answersToApprove(), phones = JSON.stringify([places, dangers])
  for (const story of lessonsToApprove()) {
    const linked = answers.filter((a) => a.slug === story.next || a.lesson === story.slug)
    if (story.next && !story.next.startsWith('place:')) assert.ok(answers.some((a) => a.slug === story.next), story.id)
    if (story.next?.startsWith('place:')) assert.ok(places[story.next.slice(6)], story.id)
    if (linked.length) assert.match(lastStep(story, answers) ?? '', /href="\/a\//, story.id)
    const known = new Set((phones + JSON.stringify(linked.map((a) => a.card))).match(/\d+/g))
    const advice = [story.shortcut, ...story.panels.filter(([who]) => who === 'ดร.นน').map(([, line]) => line), ...story.practice.flatMap((task) => [task.options[task.correct][0], ...task.options.map(([, reply]) => reply)])].join(' ')
    for (const number of advice.match(/\d+/g) ?? []) assert.ok(known.has(number), `${story.id}: ${number}`)
    for (const [who, line] of story.panels) if (who !== 'ดร.นน') assert.doesNotMatch(line, /ผม|ครับ/, story.id)
  }
  for (const a of answers) if (a.lesson) assert.ok(lessonsToApprove().some((s) => s.id === `lessons/${a.lesson}`), a.lesson)
})

test('a live answer says AI wrote it and never puts its words in Dr Non\'s mouth; an approved one does neither', () => {
  const [{ question, card }] = answersToApprove()
  const live = cardHtml(question, { ...card, ai: true }), ready = cardHtml(question, card)
  assert.match(live, /AI เขียนคำตอบนี้[^<]*ยังไม่มีคนตรวจ/)
  assert.doesNotMatch(live, /dr-non/)
  assert.ok(live.includes(card.why[0].text.slice(0, 10)))
  assert.doesNotMatch(ready, /AI เขียน/)
  assert.match(ready, /dr-non-explains/)
})
