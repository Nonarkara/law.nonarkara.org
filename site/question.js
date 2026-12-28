import { cardHtml, dangerHtml, placeHtml, wireDeadline } from './card.js'

wireDeadline(document)

const $ = (id) => document.getElementById(id)
const form = $('question-form')
if (form && document.body.dataset.questions === 'enabled') {
  const status = $('question-status'), button = $('ask'), result = $('result'), field = $('question')
  const lessons = JSON.parse($('lessons')?.textContent ?? '{}')

  const alarm = $('alert'), desk = $('desk'), again = $('again'), title = document.title
  const show = ({ question, reply }) => {
    result.innerHTML = cardHtml(question, reply, reply.why.map((w) => lessons[w.section]).find(Boolean))
    desk.hidden = true
    result.hidden = again.hidden = false
    document.title = `${reply.action} · ${title}`
    wireDeadline(result)
    scrollTo(0, 0)
    result.querySelector('h1').focus({ preventScroll: true })
  }
  // The answer took half a minute, so Back and Forward keep it. It lives in this tab's history only, never in the address.
  const restore = () => {
    if (history.state?.reply) return show(history.state)
    desk.hidden = false
    result.hidden = again.hidden = true
    document.title = title
  }
  addEventListener('popstate', restore)
  if (history.state?.reply) restore()

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.getAttribute('aria-disabled')) return
    const question = field.value.trim()
    if (question.length < 8) { status.textContent = 'เล่าอีกนิด อย่างน้อยหนึ่งประโยคสั้น ๆ'; field.focus(); return }
    button.setAttribute('aria-disabled', 'true')
    alarm.innerHTML = ''
    status.textContent = 'กำลังหากฎหมายที่ตรงกับเรื่องของคุณ ใช้เวลาราวครึ่งนาที'
    let response, reply
    try {
      response = await fetch('/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, consent: true }), signal: AbortSignal.timeout(90_000) })
      reply = await response.json()
    } catch {
      reply = { error: response ? 'เว็บขัดข้อง คำถามยังอยู่ ลองกดถามอีกครั้ง' : 'ส่งไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่ หรือเลือกเรื่องในหน้านี้' }
    }
    button.removeAttribute('aria-disabled')
    status.textContent = reply.error ?? ''
    if (reply.kind === 'answer') {
      history.pushState({ question, reply }, '')
      return show({ question, reply })
    }
    if (reply.kind === 'more') status.textContent = `ขอถามเพิ่ม: ${reply.ask} พิมพ์ต่อท้ายคำถามเดิมแล้วกดถามอีกครั้ง`
    if (reply.kind === 'outside') status.innerHTML = `เว็บนี้ยังไม่มีกฎหมายที่ตอบเรื่องนี้ได้ ลองเล่าให้ละเอียดขึ้น หรือถาม${placeHtml(reply.place).replace(/^<p class="place">|<\/p>$/g, ' ')}`
    // Someone in danger sees the numbers first, with no keyboard over them.
    if (reply.danger?.length) { alarm.innerHTML = dangerHtml(reply.danger); field.blur(); desk.scrollIntoView() }
    else if (reply.kind) field.focus()
  })
}

// Leaving replaces this page, so Back does not bring it up again. The link still works without this script.
document.querySelector('.exit').addEventListener('click', (event) => {
  event.preventDefault()
  history.replaceState(null, '')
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
