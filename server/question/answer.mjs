import { readFileSync } from 'node:fs'
import { evidence } from './evidence.mjs'
import { questionResponse } from './request.mjs'

const known = new Set(Object.values(evidence).map(source => source.id))

// Two different failures must never wear one face. An unusable hold file is an
// editorial outage: the desk cannot know which passages are withdrawn, so it
// must not answer at all. A reviewed packet that fails its own validator is a
// defect in the corpus, and it has to stay visible as one — reported as an
// outage it would read as infrastructure, and the scoring harness would count
// it as a missing answer rather than a wrong one.
export function answerQuestion(question, { holdFile, select, readFile = readFileSync } = {}) {
  let holds = new Set()
  if (holdFile) {
    let ids
    try {
      ids = JSON.parse(readFile(holdFile, 'utf8'))
    } catch {
      return questionResponse({ error: 'ตอนนี้ระบบตอบคำถามไม่พร้อมใช้งาน' }, 503)
    }
    if (!Array.isArray(ids) || ids.some(id => !known.has(id))) {
      return questionResponse({ error: 'ตอนนี้ระบบตอบคำถามไม่พร้อมใช้งาน' }, 503)
    }
    holds = new Set(ids)
  }
  try {
    return questionResponse(select(question, undefined, holds))
  } catch (error) {
    console.error('Reviewed question result failed validation', error)
    return questionResponse({ error: 'คำตอบที่ตรวจทานแล้วไม่ผ่านการตรวจสอบ' }, 500)
  }
}
