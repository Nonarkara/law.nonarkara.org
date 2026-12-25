import { cardHtml, dangerHtml, wireDeadline } from './card.js'

wireDeadline(document)

const $ = (id) => document.getElementById(id)
const form = $('question-form')
if (form && document.body.dataset.questions === 'enabled') {
  const status = $('question-status'), button = $('ask'), result = $('result'), field = $('question')
  const lessons = JSON.parse($('lessons')?.textContent ?? '{}')

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const question = field.value.trim()
    button.disabled = true
    status.textContent = 'กำลังหากฎหมายที่ตรงกับเรื่องของคุณ ใช้เวลาราวครึ่งนาที'
    let reply
    try {
      const response = await fetch('/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, consent: true }), signal: AbortSignal.timeout(90_000) })
      reply = await response.json()
    } catch {
      reply = { error: 'ส่งคำถามไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่ หรือเลือกเรื่องด้านล่าง' }
    }
    button.disabled = false
    status.textContent = reply.error ?? ''
    if (reply.kind === 'answer') {
      result.innerHTML = cardHtml(question, reply, reply.why.map((w) => lessons[w.section]).find(Boolean))
      $('desk').hidden = true
      result.hidden = $('again').hidden = false
      wireDeadline(result)
      scrollTo(0, 0)
      result.querySelector('h1').focus({ preventScroll: true })
    } else if (reply.kind) {
      result.hidden = !reply.danger.length
      result.innerHTML = dangerHtml(reply.danger)
      status.textContent = reply.kind === 'more'
        ? `ขอถามเพิ่ม: ${reply.ask} พิมพ์ต่อท้ายคำถามเดิมแล้วกดถามอีกครั้ง`
        : `ยังไม่มีกฎหมายในเว็บนี้ที่ตอบเรื่องนี้ได้ ลองถามใหม่ให้ละเอียดขึ้น หรือโทรถาม${reply.place.name} ${reply.place.phone ?? ''}`
      field.focus()
    }
  })
}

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
