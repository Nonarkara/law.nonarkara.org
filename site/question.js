import { cardHtml, dangerHtml, placeHtml, wireDeadline, wireMessage } from './card.js'
import { classify, urgency } from './match.js'

wireDeadline(document)
wireMessage(document)

const $ = (id) => document.getElementById(id)
// Storage can be blocked or full. The answer and the exit must work without it.
const store = Object.fromEntries(['getItem', 'setItem', 'removeItem'].map((name) => [name, (...args) => { try { return sessionStorage[name](...args) } catch { return null } }]))
const form = $('question-form')

// The reader's own device looks first and sends nothing. Only the second button, when the AI is open, sends the question.
if (form && document.body.dataset.questions !== 'disabled') {
  const field = $('question'), status = $('question-status'), found = $('found'), alarm = $('alert'), send = $('send'), button = $('ask-ai')
  const result = $('result'), desk = $('desk'), again = $('again')
  const { answers, dangers } = JSON.parse($('answers').textContent)
  // Fetched with the page, never while asking. Without it the reader still gets the list.
  // Numbers found here stay, whatever the AI says later.
  let local = []
  const merge = (more = []) => [...local, ...more].filter(({ phone }, i, all) => all.findIndex((d) => d.phone === phone) === i)
  const learned = import('./topics.js').catch(() => ({}))
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const question = field.value.trim(), numbers = (examples) => { const all = urgency(question, examples).flatMap((kind) => dangers[kind]); local = all; alarm.innerHTML = dangerHtml(merge()); return all }
    numbers()
    found.replaceChildren()
    if (send) send.hidden = true
    if (question.length < 3) { status.textContent = 'พิมพ์สั้น ๆ ว่าเกิดอะไรขึ้น'; field.focus(); return }
    const { topics, emergencies } = await learned, danger = numbers(emergencies), despair = urgency(question, emergencies).includes('despair')
    // Someone in despair gets the helpline, not a guess about their legal problem.
    const close = (topics ? classify(question, topics, despair ? .5 : .1) : []).map((slug) => answers.find((a) => a.slug === slug)).filter(Boolean)
    status.innerHTML = close.length ? `เรื่องที่ใกล้ที่สุด ${close.length} เรื่อง` : 'ยังไม่แน่ใจว่าเป็นเรื่องไหน เลือกจากรายการข้างล่าง หรือ<a href="#offices">ดูหน่วยงานที่ช่วยได้</a>'
    if (!close.length && !send) for (const list of document.querySelectorAll('.ready details')) list.open = true
    found.replaceChildren(...close.map(({ slug, question }) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = `/a/${slug}`; a.textContent = question; li.append(a); return li }))
    if (send) send.hidden = despair || question !== field.value.trim()
    // The keyboard would cover the numbers and the choices.
    field.blur()
    ;(danger.length ? alarm : status).scrollIntoView({ block: 'nearest' })
  })
  field.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); form.requestSubmit() } })

  if (send) {
    const lessons = JSON.parse($('lessons')?.textContent ?? '{}')
    // A changed question has not been checked for danger or for a ready answer yet.
    field.addEventListener('input', () => { send.hidden = true })
    const show = ({ question, reply }) => {
      // The desk and its emergency line are hidden now, so the answer carries them.
      result.innerHTML = (reply.danger.length ? '' : document.querySelector('.urgent').outerHTML) + cardHtml(question, reply, reply.why.map((w) => lessons[w.section]).find(Boolean))
      desk.hidden = true
      result.hidden = again.hidden = false
      wireDeadline(result)
      scrollTo(0, 0)
      result.querySelector('h1').focus({ preventScroll: true })
    }
    // The answer took half a minute, so Back and Forward keep it. It lives in this tab only, and the quick exit deletes it.
    const kept = () => { try { return JSON.parse(store.getItem('answers')) ?? {} } catch { return {} } }
    const restore = () => {
      const answer = kept()[history.state?.answer]
      if (answer) return show(answer)
      desk.hidden = false
      result.hidden = again.hidden = true
      result.replaceChildren()
    }
    addEventListener('popstate', restore)
    restore()
    // "/" is this same address, so following the link would bring the answer straight back.
    addEventListener('click', (event) => {
      if (result.hidden || !event.target.closest('a[href="/"]')) return
      event.preventDefault()
      history.pushState(null, '')
      form.reset()
      for (const el of [found, status, alarm]) el.replaceChildren()
      send.hidden = true
      restore()
      field.focus()
    })

    button.addEventListener('click', async () => {
      if (button.getAttribute('aria-disabled')) return
      const question = field.value.trim()
      if (question.length < 8) { status.textContent = 'เล่าอีกนิด อย่างน้อยหนึ่งประโยคสั้น ๆ'; field.focus(); return }
      if (/@|(?:[0-9๐-๙][ .-]*){10,}/u.test(question)) { status.textContent = 'ลบเลขประจำตัว เบอร์โทร หรืออีเมลก่อนส่ง'; field.focus(); return }
      button.setAttribute('aria-disabled', 'true')
      field.readOnly = true
      status.textContent = 'กำลังหากฎหมายที่ตรงกับเรื่องของคุณ ใช้เวลาราวครึ่งนาที'
      let response, reply
      try {
        response = await fetch('/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, consent: true }), signal: AbortSignal.timeout(90_000) })
        reply = await response.json()
      } catch {
        reply = { error: response ? 'เว็บขัดข้อง คำถามยังอยู่ ลองส่งอีกครั้ง' : 'ส่งไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่ หรือเลือกเรื่องในหน้านี้' }
      }
      // They left while it was on its way.
      if (store.getItem('left')) return
      button.removeAttribute('aria-disabled')
      field.readOnly = false
      status.textContent = reply.error ?? ''
      if (reply.kind === 'answer') {
        reply.danger = merge(reply.danger)
        const answer = String(Date.now())
        store.setItem('answers', JSON.stringify({ ...kept(), [answer]: { question, reply } }))
        history.pushState({ answer }, '')
        return show({ question, reply })
      }
      if (reply.kind === 'more') status.textContent = `AI ขอถามเพิ่ม: ${reply.ask} พิมพ์ต่อท้ายคำถามเดิม กดถาม แล้วส่งให้ AI อีกครั้ง`
      if (reply.kind === 'help') { send.hidden = true; status.textContent = 'เรื่องกฎหมายรอได้ โทรคุยกับคนที่พร้อมฟังก่อน' }
      if (reply.kind === 'outside') status.innerHTML = `เว็บนี้ยังไม่มีกฎหมายที่ตอบเรื่องนี้ได้ ลองเล่าให้ละเอียดขึ้น หรือถาม${placeHtml(reply.place).replace(/^<p class="place">|<\/p>$/g, ' ')}`
      // Someone in danger sees the numbers first, with no keyboard over them.
      if (reply.danger?.length) { alarm.innerHTML = dangerHtml(merge(reply.danger)); field.blur(); desk.scrollIntoView() }
      else if (reply.kind) field.focus()
    })
  }
}

// Leaving replaces this page, so Back does not bring it up again. The link still works without this script.
// After the quick exit, Back must not bring back what was read or typed. It holds until the reader starts again.
addEventListener('pageshow', ({ persisted }) => {
  if (!store.getItem('left')) return
  const back = persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
  if (location.pathname !== '/') { if (back) location.replace('/'); else store.removeItem('left'); return }
  form?.reset()
  for (const id of ['found', 'question-status', 'alert', 'result']) $(id)?.replaceChildren()
  if ($('send')) { $('send').hidden = $('result').hidden = $('again').hidden = true; $('desk').hidden = false }
})
addEventListener('click', ({ target }) => { if (target.closest('a:not(.exit), button')) store.removeItem('left') })

document.querySelector('.exit').addEventListener('click', (event) => {
  event.preventDefault()
  history.replaceState(null, '')
  store.removeItem('answers')
  store.setItem('left', '1')
  location.replace(event.currentTarget.href)
})

const share = $('share')
if (share) {
  share.hidden = false
  share.addEventListener('click', async () => {
    const link = { title: document.title, url: location.href }
    try {
      if (navigator.share) await navigator.share(link)
      else { await navigator.clipboard.writeText(link.url); share.textContent = 'คัดลอกลิงก์แล้ว' }
    } catch { /* the reader closed the share sheet */ }
  })
}
