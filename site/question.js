import { verifiedAnswer } from './question-result.js'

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
const resultSummary = document.querySelector('#result-summary')
const resultAsked = document.querySelector('#result-asked')
const resultPose = document.querySelector('#result-pose')
const resultFigure = document.querySelector('#result-speaker .speaker-figure')
const resultLink = document.querySelector('#result-link')
const studyLinks = document.querySelectorAll('[data-lesson]')
const copy = document.querySelector('#copy-answer')
const copyStatus = document.querySelector('#copy-status')
const available = document.body.dataset.questions === 'enabled'
const example = 'เงินเดือนเดือนนี้เข้าไม่ครบ ควรเริ่มเช็กอะไร?'

// The pose is part of the answer, not decoration: each state has its own
// gesture, so the reader can tell what the system is doing before reading a
// word of it. Explains when it has evidence, questions when it needs more,
// pauses when it will not guess.
const poses = {
  answer: { name: 'explains', src: '/dr-non-explains.webp', alt: 'ดร.นนชี้นิ้ว กำลังอธิบาย', width: 320, height: 289, ratio: '320 / 246' },
  clarify: { name: 'questions', src: '/dr-non-questions.webp', alt: 'ดร.นนครุ่นคิด มือเท้าคาง', width: 320, height: 324, ratio: '320 / 321' },
  abstain: { name: 'pauses', src: '/dr-non-pauses.webp', alt: 'ดร.นนยกมือห้าม สงบ', width: 320, height: 313, ratio: '320 / 311' },
}

let pending
let followupThread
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
  const checked = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'Asia/Bangkok' })
    .format(new Date(source.checked + 'T00:00:00+07:00'))
  const meta = [source.kind, source.section, 'ตรวจสอบ ' + checked].filter(Boolean)
  if (meta.length) disclosure.append(text('p', meta.join(' · '), 'source-note'))
  return disclosure
}

function clearResult() {
  delete document.body.dataset.result
  result.hidden = true
  resultLink.hidden = true
  for (const link of studyLinks) link.hidden = true
  resultTitle.textContent = 'คำตอบ'
  resultSummary.replaceChildren()
  resultSummary.hidden = true
  resultAsked.replaceChildren()
  resultAsked.hidden = true
  content.replaceChildren()
  followupThread = undefined
  copyText = ''
  copyStatus.textContent = ''
}

function showAnswer(answer, asked, chosen) {
  const heading = {
    answer: 'คำตอบจากแหล่งอ้างอิง',
    next: 'ขั้นต่อไป',
    clarify: 'ขอรายละเอียดเพิ่ม',
    abstain: 'หลักฐานยังไม่พอที่จะตอบ',
  }[answer.kind]
  const figure = poses[answer.kind === 'next' ? 'answer' : answer.kind]

  resultTitle.textContent = heading
  resultPose.src = figure.src
  resultPose.alt = figure.alt
  resultPose.width = figure.width
  resultPose.height = figure.height
  resultFigure.dataset.pose = figure.name
  // The summary is what he says, so it belongs beside him; the reader's own
  // question stays outside the speech, in the record.
  resultSummary.textContent = answer.summary
  resultSummary.hidden = false
  resultAsked.replaceChildren(text('strong', 'คุณถาม', 'label'), ' ', asked)
  resultAsked.hidden = false

  const action = text('div', '', 'answer-action')
  action.append(text('strong', 'ทำอะไรได้ตอนนี้', 'label'), text('p', answer.action))
  const paragraphs = [action]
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
  const listed = helpId && document.getElementById(helpId)?.matches('.directory li, .directory #sources')
  const citedDestination = answer.sources.some(source => source.url === referral?.href)
  let copyReferral
  if ((listed || citedDestination) && typeof referral.label === 'string') {
    const help = text('a', referral.label)
    help.href = referral.href
    const paragraph = text('p', '', 'answer-help')
    paragraph.append(text('strong', 'ถามหน่วยงาน', 'label'), ' ', help)
    action.append(paragraph)
    const official = listed ? document.getElementById(helpId)?.querySelector('a[data-official]')?.href : help.href
    if (official) copyReferral = referral.label + ' · ' + official
  } else if (answer.kind !== 'answer') {
    const help = text('a', 'หาหน่วยงานที่ช่วยได้')
    help.href = '#sources'
    action.append(help)
  }
  if (answer.followup) followupThread = { asked, choices: answer.followup }
  if (followupThread) {
    const choices = text('div', '', 'answer-followup')
    if (chosen) choices.setAttribute('aria-label', 'เปลี่ยนตัวเลือก')
    const response = text('p', '')
    response.setAttribute('role', 'status')
    response.id = 'continuation-status'
    for (const choice of followupThread.choices) {
      const button = text('button', choice.label, 'text-button')
      button.type = 'button'
      button.setAttribute('aria-pressed', String(choice.id === chosen))
      button.addEventListener('click', () => {
        if (!followupThread || pending || !consent.checked) return
        void askQuestion(followupThread.asked, choice.id)
      })
      choices.append(button)
    }
    choices.append(response)
    if (chosen) action.append(choices)
    else action.insertBefore(choices, action.children[2] ?? null)
  }
  if (answer.practice?.choices?.length) {
    // One voice per answer. The answer's own figure already carries the
    // gesture, so a second portrait of the same face a few lines below it is a
    // stutter, not a second speaker. The turn keeps its label and its choices.
    const practice = text('div', '', 'answer-practice')
    practice.append(block('ลองคิดต่อ', answer.practice.prompt, 'answer-practice-prompt'))
    for (const choice of answer.practice.choices) {
      const disclosure = document.createElement('details')
      disclosure.name = 'answer-practice'
      disclosure.append(text('summary', choice.label), text('p', choice.feedback))
      practice.append(disclosure)
    }
    paragraphs.push(practice)
  }
  content.replaceChildren(...paragraphs)
  const lesson = answer.sources.some(source => source.id === 'oic-records-guidance') ? 'public-record'
    : answer.kind !== 'abstain' && answer.help?.href === '#wage-agency' ? 'wages'
    : undefined
  for (const link of studyLinks) link.hidden = link.dataset.lesson !== lesson
  copyText = [heading, answer.summary, answer.action,
    ...answer.claims.map(claim => [claim.text, ...claim.sourceIds.map(id => {
      const source = cited.get(id)
      return [source.kind, source.title, source.section, source.excerpt, source.url, 'ตรวจสอบ ' + source.checked].filter(Boolean).join(' · ')
    })].join('\n')),
    answer.limits, copyReferral].filter(Boolean).join('\n\n')
  document.body.dataset.result = answer.kind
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

// Only where a question can actually be sent. On the public build this button
// would fill a field that cannot be submitted, which is a dead control.
if (available) fill.hidden = false
fill.addEventListener('click', () => {
  stop('')
  clearResult()
  submit.textContent = 'ถาม'
  question.value = example
  question.focus()
})

if (available) {
  // A reader arriving at a working desk must not be told it is an experiment
  // on someone's machine. Say what the desk answers and where the answer comes
  // from, which is what the reviewed corpus actually supports.
  document.querySelector('#question-title').textContent = 'อยากถามเรื่องอะไร?'
  document.querySelector('#question-notice').textContent = 'ถามเรื่องค่าจ้างที่จ่ายไม่ครบ หรือการขอเอกสารราชการได้ คำตอบจะอ้างจากแนวทางของหน่วยงานที่ตรวจทานแล้ว'
  form.hidden = false
  submit.hidden = false
  document.querySelector('#consent-label').hidden = false
  submit.disabled = false
}

form.addEventListener('submit', event => {
  event.preventDefault()
  const asked = question.value.trim()
  if (!available || pending || !consent.checked) return
  if (asked.length < 8 || !/[ก-๙]/u.test(asked)) {
    status.textContent = 'พิมพ์คำถามเป็นภาษาไทยอย่างน้อย 8 ตัวอักษร'
    question.focus()
    return
  }

  clearResult()
  void askQuestion(asked)
})

async function askQuestion(asked, choice) {
  const progress = choice ? document.querySelector('#continuation-status') : status
  const request = new AbortController()
  pending = request
  submit.disabled = true
  submit.textContent = 'ถาม'
  cancel.hidden = !!choice
  progress.textContent = choice ? 'กำลังเปิดขั้นต่อไป' : 'รับคำถามแล้ว กำลังค้นแหล่งอ้างอิง'
  const deadline = setTimeout(() => {
    if (pending !== request) return
    stop('')
    retry(504, progress)
  }, 8000)
  const update = setTimeout(() => {
    if (pending === request) progress.textContent = 'ยังค้นแหล่งอ้างอิงอยู่ คุณหยุดรอแล้วดูตัวอย่างหรือไปยังช่องทางราชการได้'
  }, 3000)
  try {
    const response = await fetch('/api/question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: asked, consent: true, ...(choice ? { choice } : {}) }),
      cache: 'no-store',
      credentials: 'same-origin',
      signal: request.signal,
    })
    if (!response.ok) {
      if (pending === request) retry(response.status, progress)
      return
    }
    const answer = await response.json()
    const approved = await verifiedAnswer(answer)
    if (pending !== request) return
    if (!approved) throw Error('Unexpected or unreviewed answer')
    showAnswer(answer, asked, choice)
    status.textContent = 'อ่านคำตอบได้แล้ว'
    resultTitle.focus({ preventScroll: true })
    result.scrollIntoView({ block: 'start' })
  } catch {
    if (pending === request) retry(undefined, progress)
  } finally {
    clearTimeout(update)
    clearTimeout(deadline)
    if (pending === request) {
      pending = undefined
      submit.disabled = false
      cancel.hidden = true
    }
  }
}

function retry(code, progress) {
  const messages = {
    400: 'ตรวจคำถามและการยินยอมก่อนส่งอีกครั้ง',
    413: 'คำถามยาวเกินไป ลองย่อให้เหลือไม่เกิน 1,000 ตัวอักษร',
    429: 'ส่งคำถามได้จำกัดในช่วงนี้ ลองใหม่ในภายหลัง',
    503: 'ตอนนี้ระบบตอบคำถามไม่พร้อมใช้งาน',
    504: 'ระบบใช้เวลานานเกินไป ข้อความของคุณยังอยู่ในช่องคำถาม',
  }
  if (progress !== status) {
    progress.textContent = 'เปิดขั้นต่อไปไม่ได้ ลองเลือกอีกครั้ง'
    return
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
window.addEventListener('pageshow', event => { if (event.persisted) resetQuestion() })
for (const exit of document.querySelectorAll('a.exit')) exit.addEventListener('click', resetQuestion)
document.querySelector('#new-question').addEventListener('click', () => {
  resetQuestion()
  question.focus()
})
