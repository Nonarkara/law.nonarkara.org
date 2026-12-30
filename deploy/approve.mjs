// The owner's sign-off. An approval covers the exact words and law shown; change either and it lapses.
//   node deploy/approve.mjs                                  writes the reading page to .preview-site/approve.html
//   node deploy/approve.mjs --by "Name" all                  approves everything
//   node deploy/approve.mjs --by "Name" answers/fired-suddenly lessons/wages
//   node deploy/approve.mjs --withdraw answers/fired-suddenly
import { mkdirSync, writeFileSync } from 'node:fs'
import { cardHtml, lessonHtml } from '../site/card.js'
import { answersToApprove, approvals, lastStep, lessonsToApprove, pages } from './pages.mjs'

const [flag, ...args] = process.argv.slice(2)
const file = new URL('../content/approvals.json', import.meta.url)
const answers = answersToApprove(), lessons = lessonsToApprove(), all = [...answers, ...lessons]
const approved = approvals()
const find = (ids) => ids.map((id) => all.find((item) => item.id === id) ?? (() => { throw Error(`No such page: ${id}`) })())

if (flag === '--by') {
  const [by, ...ids] = args
  if (!by || by.includes('/') || !ids.length) throw Error('Usage: --by "Name" all | <id> …')
  for (const { id, digest } of ids[0] === 'all' ? all : find(ids)) approved[id] = { digest, by, on: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) }
} else if (flag === '--withdraw') {
  for (const { id } of find(args)) delete approved[id]
} else if (flag) throw Error(`Unknown option ${flag}`)
if (flag) writeFileSync(file, JSON.stringify(approved, null, 1) + '\n')

// A group heading has nothing to approve, so it never carries a mark.
const state = ({ id, digest }) => (!digest ? '' : approved[id]?.digest === digest ? '✓ ' : approved[id] ? 'แก้หลังอนุมัติ ต้องดูใหม่ ' : '')
const row = (item, title, body) => `<details><summary>${state(item)}${title}</summary>${body}</details>`
// What still waits for a decision is shown in full; what is already approved is folded below it.
const shown = (a) => (a.card ? cardHtml(a.question, a.card).replace('href="#message"', `href="#message-${a.slug}"`).replace('id="message"', `id="message-${a.slug}"`).replace('<details><summary>อะไรทำให้คำตอบเปลี่ยน', '<details open><summary>อะไรทำให้คำตอบเปลี่ยน')
  : lessonHtml(a, lastStep(a, answers)).replaceAll('<details>', '<details open>'))
const name = (a) => a.question ?? a.title
const now = all.filter((a) => state(a) !== '✓ '), done = all.filter((a) => !now.includes(a))
const main = `<main class="frame review"><h1>อ่านก่อนเผยแพร่</h1>${now.length ? `<p>${now.length} เรื่องที่รอคุณอนุมัติ ตามที่ผู้อ่านจะเห็น ตอนนี้ยังไม่มีใครเห็น</p>
<p>อ่านจบแล้วตอบในแชตว่า “อนุมัติทั้ง ${now.length} เรื่อง” หรือบอกเลขเรื่องที่อยากแก้ และแก้เป็นอะไร</p>` : '<p>คุณอนุมัติครบทุกเรื่องแล้ว</p>'}
<nav id="list"><ol>${now.map((a) => `<li><a href="#${a.slug}">${state(a)}${name(a)}</a></li>`).join('')}</ol></nav>
${now.map((a, i) => `<section class="approve" id="${a.slug}"><p>${state(a)}เรื่องที่ ${i + 1} จาก ${now.length}</p>${shown(a)}<p><a href="#list">กลับไปรายการ</a></p></section>`).join('')}
<h2>อนุมัติแล้ว ${done.length} เรื่อง</h2>${done.map((a) => row(a, name(a), a.card ? cardHtml(a.question, a.card) : lessonHtml(a, lastStep(a, answers)))).join('')}</main>`
mkdirSync(new URL('../.preview-site/', import.meta.url), { recursive: true })
writeFileSync(new URL('../.preview-site/approve.html', import.meta.url), pages({ target: 'preview' }).get('404.html').toString()
  .replace(/<title>[^<]*/, '<title>อ่านก่อนเผยแพร่').replace(/data-questions="\w+"/, 'data-questions="disabled"')
  .replace('</head>', (end) => `<script type="module" src="/question.js"></script>\n${end}`).replace(/<main[\s\S]*<\/main>/, () => main))
console.log(`${all.filter((item) => state(item) === '✓ ').length} of ${all.length} approved. Read them at /approve on the preview.`)
