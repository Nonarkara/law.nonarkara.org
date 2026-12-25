// Every file the site may serve, by path. `public` holds back whatever the owner has not approved.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { readyAnswers } from '../server/ask/ready.mjs'
import { cardHtml } from '../site/card.js'

const at = (path) => new URL(`../${path}`, import.meta.url)
const read = (path) => readFileSync(at(path), 'utf8')
const assets = ['styles.css', 'plex-thai.woff2', 'plex-thai-700.woff2', 'OFL.txt', 'question.js', 'card.js', 'dr-non-listens.webp', 'dr-non-explains.webp', 'favicon.svg', '404.html']
const examples = ['fired-suddenly', 'dorm-deposit', 'scam-transfer']
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// The exact words approved. Change one word, or the law under it, and the approval no longer matches.
export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const approvals = () => (existsSync(at('content/approvals.json')) ? JSON.parse(read('content/approvals.json')) : {})
const seal = ({ question, card }) => digest({ question, card: { ...card, laws: card.laws.map(({ checked, ...law }) => law) } })
export const answersToApprove = () => readyAnswers().map((answer) => ({ ...answer, id: `answers/${answer.slug}`, digest: seal(answer) }))

export function pages({ target = 'public', questions = Number(/^DAILY_DOLLARS = "([\d.]+)"/m.exec(read('wrangler.toml'))?.[1]) > 0 } = {}) {
  const approved = approvals()
  const answers = answersToApprove().filter((a) => target === 'preview' || approved[a.id]?.digest === a.digest)
  const home = read('site/index.html')
  const list = (some) => `<ul>${some.map((a) => `<li><a href="/a/${a.slug}">${esc(a.question)}</a></li>`).join('')}</ul>`
  const first = examples.map((slug) => answers.find((a) => a.slug === slug)).filter(Boolean)
  const rest = answers.filter((a) => !first.includes(a))
  const ready = !answers.length ? '' : questions
    ? `<nav class="ready" aria-label="คำตอบที่มีอยู่แล้ว">${list(first)}${rest.length ? `<details><summary>ดูอีก ${rest.length} เรื่องที่คนเจอบ่อย</summary>${list(rest)}</details>` : ''}</nav>`
    : `<nav class="ready" data-rank="2" aria-label="คำตอบที่มีอยู่แล้ว"><h2>เลือกเรื่องที่ใกล้กับคุณที่สุด</h2>${list([...first, ...rest])}</nav>`
  const out = new Map(assets.map((name) => [name, readFileSync(at(`site/${name}`))]))
  out.set('_headers', readFileSync(at('deploy/headers')))
  out.set('index.html', home.replace('<!-- ready-answers -->', () => ready).replace('data-questions="disabled"', `data-questions="${questions ? 'enabled' : 'disabled'}"`)
    .replace(answers.length ? '\0' : '<details class="offices">', '<details class="offices" open>'))
  for (const a of answers) {
    const title = esc(a.question)
    out.set(`a/${a.slug}.html`, home
      .replace(/<main class="frame">[\s\S]*<\/main>/, () => `<main class="frame">\n${cardHtml(a.question, a.card)}\n<p class="more"><button type="button" id="share" hidden>ส่งให้เพื่อน</button><a href="/">ดูเรื่องอื่น</a></p>\n</main>`)
      .replace(/<title>[^<]*<\/title>/, () => `<title>${title} · สิทธิในชีวิตจริง</title>\n  <meta property="og:title" content="${title}">\n  <meta property="og:description" content="${esc(a.card.action)}">`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, start) => `${start}${esc(a.card.action)}`))
  }
  return out
}
