// The owner's sign-off. An approval covers the exact words and law shown; change either and it lapses.
//   node deploy/approve.mjs                                  writes the reading page to .preview-site/approve.html
//   node deploy/approve.mjs --by "Name" all                  approves everything
//   node deploy/approve.mjs --by "Name" answers/fired-suddenly lessons/wages
//   node deploy/approve.mjs --withdraw answers/fired-suddenly
import { mkdirSync, writeFileSync } from 'node:fs'
import { cardHtml, lessonHtml } from '../site/card.js'
import { answersToApprove, approvals, first10, lessonsToApprove, pages } from './pages.mjs'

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

const state = ({ id, digest }) => (approved[id]?.digest === digest ? '✓ ' : approved[id] ? 'แก้หลังอนุมัติ ต้องดูใหม่ ' : '')
const row = (item, title, body) => `<details><summary>${state(item)}${title}</summary>${body}</details>`
const now = first10.map((slug) => answers.find((a) => a.slug === slug)), later = answers.filter((a) => !now.includes(a))
const main = `<main class="frame"><h1>อ่านก่อนเผยแพร่</h1><p>10 เรื่องแรก ตามที่ผู้อ่านจะเห็น เครื่องหมาย ✓ คือเรื่องที่คุณอนุมัติแล้ว เรื่องอื่นยังไม่มีใครเห็น</p>
<nav><ol>${now.map((a) => `<li><a href="#${a.slug}">${state(a)}${a.question}</a></li>`).join('')}</ol></nav>
${now.map((a, i) => `<section class="approve" id="${a.slug}"><p>${state(a)}เรื่องที่ ${i + 1} จาก ${now.length}</p>${cardHtml(a.question, a.card)}</section>`).join('')}
<h2>ไว้รอบหน้า</h2>${row({ id: '' }, `คำตอบอีก ${later.length} เรื่อง`, later.map((a) => row(a, `${a.question} → ${a.card.action}`, cardHtml(a.question, a.card))).join(''))}
${row({ id: '' }, `เรื่องสั้น ${lessons.length} เรื่อง`, lessons.map((l) => row(l, l.title, lessonHtml(l))).join(''))}</main>`
mkdirSync(new URL('../.preview-site/', import.meta.url), { recursive: true })
writeFileSync(new URL('../.preview-site/approve.html', import.meta.url), pages({ target: 'preview' }).get('404.html').toString().replace(/<main[\s\S]*<\/main>/, () => main))
console.log(`${all.filter((item) => state(item) === '✓ ').length} of ${all.length} approved. Read them at /approve on the preview.`)
