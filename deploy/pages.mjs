// Every file the site may serve, by path. `public` holds back whatever the owner has not approved.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { readyAnswers } from '../server/ask/ready.mjs'
import { dangers, places } from '../server/ask/places.mjs'
import { cardHtml, lessonHtml, placeHtml, urgentHtml } from '../site/card.js'

const at = (path) => new URL(`../${path}`, import.meta.url)
const read = (path) => readFileSync(at(path), 'utf8')
const assets = ['styles.css', 'plex-thai.woff2', 'plex-thai-700.woff2', 'OFL.txt', 'question.js', 'card.js', 'match.js', 'topics.js', 'dr-non-listens.webp', 'dr-non-explains.webp', 'favicon.svg', '404.html']
// The ten most common, in the order the home page and the owner's reading page show them.
export const first10 = ['salary-short', 'fired-suddenly', 'dorm-deposit', 'scam-transfer', 'online-not-delivered', 'friend-loan-chat', 'debt-harassment', 'facebook-defamation', 'work-deposit', 'domestic-violence']
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// The exact words approved. Change one word, or the law under it, and the approval no longer matches.
export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const approvals = () => (existsSync(at('content/approvals.json')) ? JSON.parse(read('content/approvals.json')) : {})
const seal = ({ question, card }) => digest({ question, card: { ...card, laws: card.laws.map(({ checked, ...law }) => law) } })
export const answersToApprove = () => readyAnswers().map((answer) => ({ ...answer, id: `answers/${answer.slug}`, digest: seal(answer) }))

const lessons = JSON.parse(read('content/lessons/lessons.json'))
export const lessonsToApprove = () => lessons.map((lesson) => ({ ...lesson, danger: lesson.danger?.flatMap((kind) => dangers[kind]) })).map((lesson) => ({ ...lesson, slug: lesson.id, id: `lessons/${lesson.id}`,
  digest: digest([lesson, lesson.art && createHash('sha256').update(readFileSync(at(`content/lessons/${lesson.art}`))).digest('hex')]) }))

/** A story ends at the office that helps, or at the answer it belongs to. */
export function lastStep(story, answers) {
  if (story.next?.startsWith('place:')) return placeHtml(places[story.next.slice(6)])
  const answer = answers.find((a) => (story.next ? a.slug === story.next : a.lesson === story.slug))
  return answer && `<p><a href="/a/${answer.slug}">ดูคำตอบ: ${esc(answer.question)}</a></p>`
}

export function pages({ target = 'public', approved = approvals(), questions = Number(/^DAILY_DOLLARS = "([\d.]+)"/m.exec(read('wrangler.toml'))?.[1]) > 0 } = {}) {
  const allowed = (item) => target === 'preview' || approved[item.id]?.digest === item.digest
  const answers = answersToApprove().filter(allowed)
  const stories = lessonsToApprove().filter(allowed)
  const story = (slug) => stories.filter((s) => s.slug === slug).map((s) => ({ href: `/l/${s.slug}`, title: s.title }))[0]
  const home = read('site/index.html')
  const list = (some) => `<ul>${some.map((a) => `<li><a href="/a/${a.slug}">${esc(a.question)}</a></li>`).join('')}</ul>`
  // The reader's own device finds the closest approved answer. 'enabled' adds a button that sends the question to the AI.
  const mode = questions ? 'enabled' : answers.length ? 'local' : 'disabled'
  const first = first10.map((slug) => answers.find((a) => a.slug === slug)).filter(Boolean)
  const rest = answers.filter((a) => !first.includes(a))
  const ready = !answers.length ? '' : `<nav class="ready" aria-label="คำตอบที่มีอยู่แล้ว"><h2>เรื่องที่คนเจอบ่อย</h2>${list(first)}${rest.length ? `<details><summary>ดูอีก ${rest.length} เรื่อง</summary>${list(rest)}</details>` : ''}</nav>`
  // The headline has to promise what this page can actually do. With the engine
  // closed and nothing approved, "What happened?" asked the reader for an answer
  // the page could not give, and handed them a list of phone numbers instead.
  const headline = mode === 'disabled' ? 'หาหน่วยงานที่ช่วยได้' : 'เกิดอะไรขึ้น?'
  const homeAbout = mode !== 'disabled' ? 'เล่าปัญหาที่เจอ แล้วดูว่าต้องทำอะไร ไปที่ไหน ภายในเมื่อไร พร้อมข้อความที่ส่งต่อได้และกฎหมายที่ใช้ตอบ'
    : 'หน่วยงานของรัฐที่รับเรื่องร้องเรียน และฐานค้นกฎหมายไทย'
  // When the agencies are the whole page they are not a folded section under a
  // headline about something else, and their summary would only repeat it.
  const offices = /<!-- offices -->([\s\S]*?)<!-- \/offices -->/.exec(home)[1]
  const bare = mode === 'disabled'
  const agency = bare
    ? offices.replace(/<details class="offices" id="offices">\s*<summary>[^<]*<\/summary>/, '<div class="offices" id="offices">').replace('</details>', '</div>')
    : answers.length ? offices : offices.replace('<details class="offices" id="offices">', '<details class="offices" id="offices" open>')
  const out = new Map(assets.map((name) => [name, readFileSync(at(`site/${name}`))]))
  out.set('_headers', readFileSync(at('deploy/headers')))
  const page = (title, about, main) => home
    .replace(/<main class="frame">[\s\S]*<\/main>/, () => `<main class="frame">\n${main}\n<p class="more"><button type="button" id="share" hidden>ส่งให้เพื่อน</button><a href="/">ดูเรื่องอื่น</a></p>\n</main>`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)} · สิทธิในชีวิตจริง</title>\n  <meta property="og:title" content="${esc(title)}">\n  <meta property="og:description" content="${esc(about)}">`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, start) => `${start}${esc(about)}`)
  // Live answers show the story of the ready answer that rests on the same section.
  const bySection = Object.fromEntries(answers.filter((a) => story(a.lesson)).map((a) => [a.card.why[0].section, story(a.lesson)]))
  out.set('index.html', home.replace(/<!-- offices -->[\s\S]*?<!-- \/offices -->/, () => agency)
    .replace('<!-- ready-answers -->', () => ready).replace('<!-- urgent -->', () => urgentHtml(dangers))
    .replace('<!-- lessons -->', () => (stories.length ? `<details class="stories"><summary>อ่านเรื่องสั้น ${stories.length} เรื่อง</summary><ul>${stories.map((s) => `<li><a href="/l/${s.slug}">${esc(s.title)}</a></li>`).join('')}</ul></details>${questions ? `<script type="application/json" id="lessons">${JSON.stringify(bySection).replaceAll('<', '\\u003c')}</script>` : ''}` : '')).replace('data-questions="disabled"', `data-questions="${mode}"`)
    .replace(/ *<!-- privacy -->[\s\S]*<!-- \/privacy -->\n/, (fold) => (questions ? fold : ''))
    .replace(/(<p id="question-note">)[^<]*/, (note, start) => (questions ? `${start}กดถามแล้วหาคำตอบในเครื่องนี้ก่อน ยังไม่ส่งไปไหน` : note))
    .replace(/ *<!-- send -->\n([\s\S]*) *<!-- \/send -->\n/, (_, box) => (questions ? box : ''))
    .replace('</main>', () => (mode !== 'disabled' ? `<script type="application/json" id="answers">${JSON.stringify({ answers: answers.map(({ slug, question }) => ({ slug, question })), dangers }).replaceAll('<', '\\u003c')}</script>\n  </main>` : '</main>'))
    .replace(/<h1 id="question-title" data-rank="1">[^<]*<\/h1>/, () => `<h1 id="question-title" data-rank="1">${headline}</h1>`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(headline)} · สิทธิในชีวิตจริง</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, start) => `${start}${esc(homeAbout)}`))
  for (const a of answers) out.set(`a/${a.slug}.html`, page(a.question, a.card.action, cardHtml(a.question, a.card, story(a.lesson))))
  for (const s of stories) {
    out.set(`l/${s.slug}.html`, page(s.title, s.prompt, lessonHtml(s, lastStep(s, answers))))
    if (s.art) out.set(`lessons/${s.art}`, readFileSync(at(`content/lessons/${s.art}`)))
  }
  return out
}
