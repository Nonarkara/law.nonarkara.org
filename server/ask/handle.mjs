import { questionResponse, readQuestion } from '../question/request.mjs'
import { visitor } from './budget.mjs'
import { answer } from './engine.mjs'

const say = (error, status) => questionResponse({ error }, status)

/** Every failure ends in a sentence and leaves the page's ready answers and offices in place. */
export async function handleQuestion(request, origin, { client, budget, dailyDollars, address, timeout = 75_000 }) {
  const read = await readQuestion(request, origin)
  if (read instanceof Response) return read
  if (!client || !(dailyDollars > 0) || !budget) return say('ตอนนี้ยังตอบคำถามใหม่ไม่ได้ ดูคำตอบที่มีอยู่แล้วด้านล่างได้เลย', 503)
  const ticket = await budget.reserve(visitor(address), dailyDollars)
  if (ticket === 'closed') return say('วันนี้ตอบครบจำนวนแล้ว ถามใหม่ได้พรุ่งนี้ หรือดูคำตอบที่มีอยู่แล้วด้านล่าง', 503)
  if (ticket === 'slow') return say('ถามถี่เกินไป รอสักครู่แล้วลองใหม่', 429)
  let dollars = 0, complete = false
  try {
    const result = await answer(client, read.question, { signal: AbortSignal.timeout(timeout), spend: (d) => { dollars += d } })
    complete = true
    return questionResponse(result)
  } catch (error) {
    console.error('question failed', error?.name, error?.status ?? error?.message?.slice(0, 60)) // never the question itself
    return say('ตอบไม่สำเร็จ ลองถามอีกครั้ง หรือดูคำตอบที่มีอยู่แล้วด้านล่าง', 502)
  } finally {
    // An interrupted call may still be billed, so its held amount stays spent.
    if (complete) await budget.settle(ticket, dollars)
  }
}
