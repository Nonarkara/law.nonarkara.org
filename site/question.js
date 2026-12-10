const form = document.querySelector('#question-form')
const question = document.querySelector('#question')
const consent = document.querySelector('#consent')
const fill = document.querySelector('#fill-example')
const submit = document.querySelector('#ask')
const cancel = document.querySelector('#cancel-question')
const status = document.querySelector('#question-status')
const result = document.querySelector('#question-result')
const content = document.querySelector('#result-content')
const resultTitle = document.querySelector('#result-title')
const resultLink = document.querySelector('#result-link')
const copy = document.querySelector('#copy-answer')
const copyStatus = document.querySelector('#copy-status')
const available = document.body.dataset.questions === 'enabled'
const example = 'เงินเดือนเดือนนี้เข้าไม่ครบ ควรเริ่มเช็กอะไร?'
let pending
let copyText = ''

function text(tag, value, className) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.textContent = value
  return node
}

function block(label, value, className) {
  const paragraph = text('p', '', className)
  paragraph.append(text('strong', label, 'label'), ' ', value)
  return paragraph
}

function sourceLink(source) {
  let url
  try {
    url = new URL(source.url)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null
  const link = text('a', source.title)
  link.href = url.href
  return link
}

function evidence(source) {
  const disclosure = document.createElement('details')
  disclosure.append(text('summary', 'อ่านแหล่งอ้างอิง'))
  disclosure.append(text('blockquote', source.excerpt))
  const link = sourceLink(source)
  if (link) {
    const credit = text('p', '')
    credit.append(link)
    disclosure.append(credit)
  }
  const meta = [source.kind, source.section, source.checked && ('ตรวจสอบ ' + source.checked)].filter(Boolean)
  if (meta.length) disclosure.append(text('p', meta.join(' · '), 'source-note'))
  return disclosure
}

function clearResult() {
  result.hidden = true
  resultLink.hidden = true
  resultTitle.textContent = 'คำตอบ'
  content.replaceChildren()
  copyText = ''
  copyStatus.textContent = ''
}

function showAnswer(answer, asked) {
  const heading = {
    answer: 'คำตอบจากแหล่งอ้างอิง',
    clarify: 'ขอรายละเอียดเพิ่ม',
    abstain: 'หลักฐานยังไม่พอที่จะตอบ',
  }[answer.kind]
  if (typeof heading !== 'string' || typeof answer.summary !== 'string' || !Array.isArray(answer.claims) || !Array.isArray(answer.sources)) {
    throw Error('Unexpected answer shape')
  }

  resultTitle.textContent = heading
  const paragraphs = [block('คุณถาม', asked, 'answer-asked'), text('p', answer.summary, 'answer-summary')]
  if (answer.action) {
    const action = text('div', '', 'answer-action')
    action.append(text('strong', 'ทำอะไรได้ตอนนี้', 'label'), text('p', answer.action))
    paragraphs.push(action)
  }
  const cited = new Map()
  const sources = new Map(answer.sources.map(source => [source.id, source]))
  for (const claim of answer.claims) {
    const section = document.createElement('div')
    section.className = 'answer-claim'
    section.append(text('p', claim.text))
    for (const id of claim.sourceIds) {
      const source = sources.get(id)
      if (!source) continue
      cited.set(id, source)
      section.append(evidence(source))
    }
    paragraphs.push(section)
  }
  if (answer.limits) paragraphs.push(block('สิ่งที่ยังบอกไม่ได้', answer.limits, 'answer-limits'))
  const referral = answer.help
  const helpId = typeof referral?.href === 'string' && /^#[a-z][a-z0-9-]*$/.test(referral.href)
    ? referral.href.slice(1)
    : ''
  if (helpId && document.getElementById(helpId)?.matches('.directory li, .directory #sources') && typeof referral.label === 'string') {
    const help = text('a', referral.label)
    help.href = '#' + helpId
    const paragraph = text('p', '', 'answer-help')
    paragraph.append(text('strong', 'ถามหน่วยงาน', 'label'), ' ', help)
    paragraphs.push(paragraph)
  } else if (answer.kind !== 'answer') {
    const help = text('a', 'หาหน่วยงานที่ช่วยได้')
    help.href = '#sources'
    paragraphs.push(help)
  }
  if (answer.practice?.choices?.length) {
    const practice = text('div', '', 'answer-practice')
    practice.append(block('ลองคิดต่อ', answer.practice.prompt))
    for (const choice of answer.practice.choices) {
      const disclosure = document.createElement('details')
      disclosure.name = 'answer-practice'
      disclosure.append(text('summary', choice.label), text('p', choice.feedback))
      practice.append(disclosure)
    }
    paragraphs.push(practice)
  }
  content.replaceChildren(...paragraphs)
  copyText = [heading, 'คุณถาม ' + asked, answer.summary, answer.action,
    ...answer.claims.map(claim => claim.text),
    ...Array.from(cited.values(), source => [source.title, source.section, source.excerpt, sourceLink(source)?.href].filter(Boolean).join('\n')),
    answer.limits].filter(Boolean).join('\n\n')
  result.hidden = false
  resultLink.hidden = false
}

function stop(message) {
  if (pending) pending.abort()
  pending = undefined
  cancel.hidden = true
  submit.disabled = !available
  status.textContent = message
}

fill.hidden = false
fill.addEventListener('click', () => {
  stop('')
  clearResult()
  submit.textContent = 'ถาม'
  question.value = example
  question.focus()
})

if (available) {
  document.querySelector('#question-notice').textContent = 'โหมดทดลอง ระบบจะรับข้อความเพื่อค้นแหล่งอ้างอิงและจัดทำคำตอบ'
  document.querySelector('#consent-label').hidden = false
  submit.disabled = false
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  const asked = question.value.trim()
  if (!available || pending || !consent.checked) return
  if (asked.length < 8 || !/[ก-๙]/u.test(asked)) {
    status.textContent = 'พิมพ์คำถามเป็นภาษาไทยอย่างน้อย 8 ตัวอักษร'
    question.focus()
    return
  }

  clearResult()
  const request = new AbortController()
  pending = request
  submit.disabled = true
  submit.textContent = 'ถาม'
  cancel.hidden = false
  status.textContent = 'รับคำถามแล้ว กำลังค้นแหล่งอ้างอิง'
  const update = setTimeout(() => {
    if (pending === request) status.textContent = 'ยังค้นแหล่งอ้างอิงอยู่ คุณหยุดรอแล้วดูตัวอย่างหรือไปยังช่องทางราชการได้'
  }, 3000)
  try {
    const response = await fetch('/api/question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: asked, consent: true }),
      cache: 'no-store',
      credentials: 'same-origin',
      signal: request.signal,
    })
    if (!response.ok) {
      if (pending === request) retry(response.status)
      return
    }
    const answer = await response.json()
    if (pending !== request) return
    showAnswer(answer, asked)
    status.textContent = 'อ่านผลการค้นได้แล้ว'
  } catch {
    if (pending === request) retry()
  } finally {
    clearTimeout(update)
    if (pending === request) {
      pending = undefined
      submit.disabled = false
      cancel.hidden = true
    }
  }
})

function retry(code) {
  const messages = {
    400: 'ตรวจคำถามและการยินยอมก่อนส่งอีกครั้ง',
    413: 'คำถามยาวเกินไป ลองย่อให้เหลือไม่เกิน 1,000 ตัวอักษร',
    429: 'ส่งคำถามได้จำกัดในช่วงนี้ ลองใหม่ในภายหลัง',
    503: 'ตอนนี้ระบบตอบคำถามไม่พร้อมใช้งาน',
    504: 'ระบบใช้เวลานานเกินไป ข้อความของคุณยังอยู่ในช่องคำถาม',
  }
  clearResult()
  status.textContent = messages[code] ?? 'ส่งคำถามไม่สำเร็จ ข้อความของคุณยังอยู่ในช่องคำถาม'
  submit.textContent = 'ลองถามอีกครั้ง'
}

cancel.addEventListener('click', () => {
  stop('หยุดรอแล้ว ข้อความของคุณยังอยู่ในช่องคำถาม')
  submit.focus()
})
question.addEventListener('input', () => {
  const wasPending = !!pending
  clearResult()
  stop(wasPending ? 'หยุดรอคำถามเดิมแล้ว' : '')
  submit.textContent = 'ถาม'
})
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copyText)
    copyStatus.textContent = 'คัดลอกคำตอบแล้ว'
  } catch {
    copyStatus.textContent = 'คัดลอกอัตโนมัติไม่ได้ คุณยังเลือกข้อความเพื่อคัดลอกได้'
  }
})
function resetQuestion() {
  stop('')
  clearResult()
  form.reset()
  submit.textContent = 'ถาม'
}
window.addEventListener('pagehide', resetQuestion)
document.querySelector('#new-question').addEventListener('click', () => {
  resetQuestion()
  question.focus()
})
