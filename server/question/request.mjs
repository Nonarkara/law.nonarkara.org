const bodyLimit = 4096
const tooLarge = 'คำถามยาวเกินไป ลองถามทีละเรื่อง'
export const questionResponse = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' },
})

export async function readQuestion(request, origin) {
  if (request.method !== 'POST') return questionResponse({ error: 'ใช้ปุ่มถามเพื่อส่งคำถาม' }, 405)
  if (request.headers.get('origin') !== origin) return questionResponse({ error: 'เปิดหน้าคำถามอีกครั้งแล้วลองใหม่' }, 403)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return questionResponse({ error: 'รูปแบบคำถามไม่ถูกต้อง' }, 415)
  }
  if (Number(request.headers.get('content-length')) > bodyLimit) return questionResponse({ error: tooLarge }, 413)
  const stream = request.body?.getReader()
  if (!stream) return questionResponse({ error: 'กรุณาพิมพ์คำถาม' }, 400)
  const chunks = []
  let size = 0
  const slow = setTimeout(() => void stream.cancel().catch(() => {}), 10_000)
  try {
    for (;;) {
      const { value, done } = await stream.read()
      if (done) break
      size += value.byteLength
      if (size > bodyLimit) {
        void stream.cancel().catch(() => {})
        return questionResponse({ error: tooLarge }, 413)
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    const question = typeof data?.question === 'string' ? data.question.trim() : ''
    if (question.length > 1000) return questionResponse({ error: tooLarge }, 413)
    if (question.length < 8 || data?.consent !== true || !/[ก-๙]/u.test(question)) {
      return questionResponse({ error: 'เล่าเรื่องเป็นภาษาไทยอีกนิด อย่างน้อยหนึ่งประโยคสั้น ๆ' }, 400)
    }
    // A lightweight input guard, alongside the visible request to omit identifiers.
    // Dates are fine; nine digits in a row, however they are spaced, are a phone or an ID.
    const digits = question.replace(/\p{Cf}/gu, '').replace(/[0-9๐-๙]{1,2}[./-][0-9๐-๙]{1,2}[./-][0-9๐-๙]{2,4}/gu, ' วันที่ ')
    if (/@[\w.-]+\.[a-z]{2,}|(?:[0-9๐-๙][ .-]*){9,}/iu.test(digits)) {
      return questionResponse({ error: 'ลบเลขประจำตัว เบอร์โทร หรืออีเมลก่อนส่ง' }, 400)
    }
    return { question, consent: true }
  } catch {
    return questionResponse({ error: 'อ่านคำถามไม่ได้ ลองส่งใหม่' }, 400)
  } finally { clearTimeout(slow) }
}
