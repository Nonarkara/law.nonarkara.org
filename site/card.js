// The one place an answer becomes HTML: the build uses it for the ready pages, the browser for live answers.
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// Thai has no spaces between words, so a big line may only break where the writer left a space.
const phrases = (text) => text.split(' ').map((part) => `<span>${esc(part)}</span>`).join(' ')
const items = (list) => `<ul>${list.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`
const tel = (phone) => `<a class="tel" href="tel:${phone.replace(/\D.*กด.*/u, '').replace(/\D/g, '')}">โทร ${esc(phone)}</a>`
const site = (url) => { const { protocol, href } = new URL(url); return protocol === 'https:' ? esc(href) : '#' }
// Until a date is chosen the calculator said nothing, so the field read as a
// form to fill in rather than as a way to find the last day. The cue sits where
// the answer will appear, and says what the answer will be.
const cue = 'เลือกวันที่เริ่มนับ เพื่อดูว่าต้องเสร็จก่อนวันไหน'

// {…} in a message is a blank. The page shows its name until the reader fills it in; what they type stays on this page.
const blanks = /\{([^{}]+)\}/gu
function messageHtml({ to, say, lines }) {
  const names = [...new Set(lines.flatMap((line) => [...line.matchAll(blanks)].map(([, name]) => name)))]
  const text = lines.map((line) => `<p>${esc(line).replace(blanks, (_, name) => `<span class="blank" data-name="${name}">${name}</span>`)}</p>`).join('')
  // Someone calling the bank has no time for a form: they read it out and fill it in by voice.
  const fill = say ? (names.length ? '<p>ช่องที่ขีดเส้นใต้คือข้อมูลที่ควรเตรียมไว้ก่อนพูด</p>' : '') : `<div class="fill"><p>เติมช่องที่ขีดเส้นใต้ สิ่งที่พิมพ์อยู่ในเครื่องนี้เท่านั้น</p>${names.map((name) => `<label>${esc(name)} <input type="${name.startsWith('วันที่') ? 'date' : 'text'}"${/^(?:ยอด|ค่าจ้าง)/u.test(name) ? ' inputmode="decimal"' : ''} autocomplete="off" data-fill="${esc(name)}"></label>`).join('')}<p><button type="button" data-copy>คัดลอกข้อความ</button><button type="button" data-send hidden>ส่งต่อ</button></p><p role="status"></p></div>`
  return `<section class="message" id="message"><h2>${esc(to)}</h2><div class="sheet">${text}</div>${fill}</section>`
}

/** A story page: read it, look at the two papers, try the questions, then go to the real answer. */
export function lessonHtml(lesson, next) {
  return `<article class="story" data-hierarchy>
${dangerHtml(lesson.danger)}
<div class="opening${lesson.art ? '' : ' plain'}"><div><h1 data-rank="1">${phrases(lesson.title)}</h1><p data-rank="2">${esc(lesson.prompt)}</p></div>${lesson.art ? `<img src="/lessons/${esc(lesson.art)}" width="508" height="508" alt="${esc(lesson.alt)}">` : ''}
<dl class="talk">${lesson.panels.map(([who, line]) => `<div><dt>${esc(who)}</dt><dd>${esc(line)}</dd></div>`).join('')}</dl></div>
<section><h2>${esc(lesson.propTitle)}</h2><dl class="papers">${lesson.props.map(([name, text]) => `<div><dt>${esc(name)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl></section>
${lesson.practice.map((task) => `<section class="try"><h2>${esc(task.question)}</h2>${task.options.map(([option, reply], i) => `<details><summary>${esc(option)}</summary><p><strong>${i === task.correct ? 'ใช่' : 'ยังไม่ใช่'}</strong> ${esc(reply)}</p></details>`).join('')}</section>`).join('')}
<section class="next"><h2>ถ้าเรื่องนี้เกิดกับคุณ</h2><p>${esc(lesson.shortcut)}</p>${next ?? ''}</section>
</article>`
}

export const dangerHtml = (danger) => (danger?.length ? `<div class="danger">${danger.map(({ phone, text }) => `<p>${esc(text)} ${tel(phone)}</p>`).join('')}</div>` : '')
// On the question page whatever is typed: no list of words can recognise every emergency.
export const urgentHtml = (dangers) => `<p class="urgent">${[['ถูกทำร้าย', dangers.violence[0]], ['เจ็บหนัก', dangers.injury[0]], ['โดนหลอกโอน', dangers.scam[0]], ['เครียดมาก', dangers.despair[0]]].map(([when, { phone }]) => `<span>${when} ${tel(phone)}</span>`).join('')}</p>`
export const placeHtml = (place, lead = '') => `<p class="place"><span>${lead}${place.url ? `<a href="${site(place.url)}" rel="noreferrer">${esc(place.name)}</a>` : `<strong>${esc(place.name)}</strong>`}</span>${place.phone ? tel(place.phone) : ''}</p>`
const noLimitAi = 'AI ไม่พบกำหนดเวลา แต่เรื่องนี้อาจมี ถามเจ้าหน้าที่โดยเร็ว'
export const noLimit = 'ไม่พบกำหนดเวลาในกฎหมายที่ใช้ตอบ แต่อย่าทิ้งไว้นาน และถามเจ้าหน้าที่อีกครั้ง'

function lawHtml(law, quote) {
  const text = esc(law.text), marked = quote && text.includes(esc(quote)) ? text.replace(esc(quote), (hit) => `<mark>${hit}</mark>`) : text
  const day = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(law.checked))
  return `<h3>${esc(law.label)}</h3><p>${esc(law.act)}</p><blockquote>${marked.split('\n').map((line) => `<p>${line}</p>`).join('')}</blockquote><p><a href="${site(law.url)}" rel="noreferrer">ดูฉบับทางการ</a> ตรวจเมื่อ ${day}</p>`
}

// `ai` marks a live answer: it says who wrote it, and Dr Non is not drawn saying words nobody has checked.
export function cardHtml(question, card, lesson) {
  const { deadline: due } = card
  return `<article class="answer" data-hierarchy>
${dangerHtml(card.danger?.filter(({ phone }) => phone !== card.place.phone))}
<p class="asked">${esc(question)}</p>
${card.ai ? '<p class="by-ai">AI เขียนคำตอบนี้จากกฎหมายที่แสดงข้างล่าง ยังไม่มีคนตรวจ อ่านกฎหมายหรือถามเจ้าหน้าที่ก่อนทำตาม</p>\n' : ''}<div class="do"><h1 data-rank="1" tabindex="-1">${phrases(card.action)}</h1>${placeHtml(card.place, card.ifNot ? 'ถ้าไม่สำเร็จ ไปที่ ' : '')}${card.message ? `<p class="jump"><a href="#message">${card.message.say ? (card.message.to.startsWith('โทรถาม') ? esc(card.message.to.split(' ')[0]) : card.message.to.includes('โทร') ? 'ดูคำพูดตอนโทร' : 'ดูคำที่พูดได้เลย') : 'ดูข้อความพร้อมใช้'} ↓</a></p>` : ''}</div>
<div class="facts">
<section class="when">${due
    ? `<h2>ภายในเมื่อไร</h2><p class="limit" data-rank="2">${esc(card.within ?? '')}ภายใน ${due.count}&nbsp;${esc(due.unit)}</p><p data-rank="3">${esc(due.from)}</p>${due.unit === 'ชั่วโมง' ? '' : `<p class="count" data-count="${due.count}" data-unit="${esc(due.unit)}" hidden><label>วันที่เริ่มนับ <input type="date"></label><output data-cue>${cue}</output></p>`}`
    : `<h2>ทำเมื่อไร</h2><p data-rank="2">${esc(card.when || (card.ai ? noLimitAi : noLimit))}</p>`}${card.police ? `<p>${esc(card.police.from)} มีเวลา ${card.police.count} ${esc(card.police.unit)}</p>` : ''}</section>
${card.bring.length ? `<section class="bring"><h2>${card.note ? 'จดไว้' : 'เอาไปด้วย'}</h2><div data-rank="3">${items(card.bring)}</div></section>` : ''}
</div>
${card.message ? messageHtml(card.message) : ''}
${card.why.length ? `<section class="why">${card.ai ? `<h2>เพราะอะไร</h2><p>${esc(card.why[0].text)}</p>` : `<div class="speaks"><img src="/dr-non-explains.webp" width="320" height="289" alt="ดร.นนชี้นิ้ว กำลังอธิบาย"><div><h2>เพราะอะไร</h2><p>${esc(card.why[0].text)}</p></div></div>`}${card.why.slice(1).map((w) => `<p>${esc(w.text)}</p>`).join('')}</section>` : ''}
${lesson ? `<p class="lesson"><a href="${esc(lesson.href)}">อ่านเรื่องสั้น: ${esc(lesson.title)}</a></p>` : ''}
${card.changes.length ? `<details><summary>อะไรทำให้คำตอบเปลี่ยน</summary>${items(card.changes)}</details>` : ''}
${card.laws.length ? `<details class="law"><summary>อ่านกฎหมายที่ใช้ตอบ (${card.laws.length})</summary>${card.laws.map((law) => lawHtml(law, due?.section === law.id && due.quote)).join('')}</details>` : ''}
</article>`
}

/** The last day the law allows: the first day is not counted, and a missing day (31 → 30) becomes the month's last. */
export function lastDay(from, count, unit) {
  const [y, m, d] = from.split('-').map(Number)
  if (unit === 'วัน') return new Date(Date.UTC(y, m - 1, d + count))
  const months = m - 1 + (unit === 'ปี' ? 12 * count : count)
  return new Date(Math.min(Date.UTC(y, months, d), Date.UTC(y, months + 1, 0)))
}

export function wireDeadline(root) {
  root.querySelectorAll('.count').forEach(wireCount)
}

function wireCount(row) {
  const input = row.querySelector('input'), output = row.querySelector('output')
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
  input.max = today
  row.hidden = false
  // The cue comes back whenever there is no date to count from, so the field
  // never returns to saying nothing.
  const say = (text, isCue) => { output.textContent = text; output.toggleAttribute('data-cue', isCue); row.classList.toggle('due', !isCue) }
  input.addEventListener('input', () => {
    if (!input.value) return say(cue, true)
    if (input.value > today) return say('เลือกวันที่ผ่านมาแล้ว หรือวันนี้', true)
    const last = lastDay(input.value, Number(row.dataset.count), row.dataset.unit)
    const day = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'UTC' }).format(last)
    // "Before" the last day, not "on" it: offices close and some limits count the first day.
    const left = (last - Date.parse(today)) / 864e5
    say(left > 1 ? `ทำให้เสร็จก่อน ${day}` : left >= 0 ? 'วันนี้อาจเป็นวันสุดท้าย ทำเดี๋ยวนี้' : 'อาจเลยกำหนดแล้ว ยังไม่ต้องถอดใจ ถามเจ้าหน้าที่หรือทนายว่ายังทำอะไรได้', false)
  })
}

export function wireMessage(root) {
  for (const box of root.querySelectorAll('.message:has(.fill)')) {
    const spans = [...box.querySelectorAll('.blank')], status = box.querySelector('[role="status"]')
    const say = (value, input) => (input.type === 'date' ? new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value))
      : input.inputMode === 'decimal' && /^\d+(\.\d+)?$/.test(value) ? Number(value).toLocaleString('en') : value)
    box.addEventListener('input', ({ target }) => {
      const value = target.value.trim()
      status.textContent = ''
      for (const span of spans) if (span.dataset.name === target.dataset.fill) {
        span.textContent = value ? say(value, target) : span.dataset.name
        span.toggleAttribute('data-full', Boolean(value))
      }
    })
    // An unfilled blank leaves as dots, never as its own name inside a sentence.
    const words = () => [...box.querySelectorAll('.sheet p')].map((p) => [...p.childNodes].map((n) => (n.nodeType === 1 && !n.hasAttribute('data-full') ? '........' : n.textContent)).join('')).join('\n')
    const empty = () => { const n = new Set(spans.filter((s) => !s.hasAttribute('data-full')).map((s) => s.dataset.name)).size; return n ? ` ยังเหลือ ${n} ช่องที่ต้องเติม` : '' }
    box.querySelector('[data-copy]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(words()); status.textContent = `คัดลอกแล้ว${empty()}` }
      catch { getSelection().selectAllChildren(box.querySelector('.sheet')); status.textContent = 'คัดลอกเองไม่ได้ เลือกข้อความไว้ให้แล้ว กดคัดลอกจากเมนูของเครื่อง' }
    })
    const send = box.querySelector('[data-send]')
    send.hidden = !navigator.share
    send.addEventListener('click', () => navigator.share({ text: words() }).catch(() => {}))
  }
}
