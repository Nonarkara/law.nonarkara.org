import { questionResponse, readQuestion } from '../question/request.mjs'
import { visitor } from './budget.mjs'
import { answer, EngineError } from './engine.mjs'
import { dangers } from './places.mjs'

const say = (error, status, danger) => questionResponse({ error, ...(danger?.length ? { danger } : {}) }, status)
const closed = 'ตอนนี้ยังตอบคำถามใหม่ไม่ได้ ลองเลือกเรื่องหรือหน่วยงานในหน้านี้'

/** Every failure ends in a sentence and leaves the page's ready answers and offices in place. */
export async function handleQuestion(request, origin, { client, budget, dailyDollars, address, timeout = 75_000 }) {
  const read = await readQuestion(request, origin)
  if (read instanceof Response) return read
  if (!client || !(dailyDollars > 0) || !budget) return say(closed, 503)
  let ticket
  try { ticket = await budget.reserve(visitor(address), dailyDollars) } catch (error) {
    console.error('counter failed', error?.name)
    return say(closed, 503)
  }
  if (ticket === 'closed') return say('วันนี้ตอบครบจำนวนแล้ว ถามใหม่ได้พรุ่งนี้ หรือเลือกเรื่องหรือหน่วยงานในหน้านี้', 503)
  if (ticket === 'slow') return say('ถามถี่เกินไป รอสักครู่แล้วลองใหม่', 429)
  let dollars = 0, billed = false
  try {
    const result = await answer(client, read.question, { signal: AbortSignal.timeout(timeout), spend: (d) => { dollars += d } })
    billed = true
    return questionResponse(result)
  } catch (error) {
    console.error('question failed', error?.name, error?.status ?? error?.message?.slice(0, 60)) // never the question itself
    // The bill is known when the model replied, and nothing is owed when the service refused the call. A 5xx may have run, so its hold stays.
    billed = error instanceof EngineError || (error?.status >= 400 && error.status < 500)
    // Someone in danger must get the numbers even when nothing else worked. Unknown danger shows all of them.
    return say('ตอบไม่สำเร็จ ลองถามอีกครั้ง หรือเลือกเรื่องหรือหน่วยงานในหน้านี้', 502, error.danger ?? Object.values(dangers).flat())
  } finally {
    // An interrupted call may still be billed, so its held amount stays spent.
    if (billed) await budget.settle(ticket, dollars).catch((error) => console.error('counter failed', error?.name))
  }
}
