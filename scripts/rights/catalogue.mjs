import { referralFor } from './model.mjs'

export const groups = [
  ['work', 'งานและค่าจ้าง'],
  ['money', 'เงิน หนี้ และการซื้อของ'],
  ['home', 'บ้านและที่ดิน'],
  ['public-service', 'หน่วยงานรัฐและกระบวนการยุติธรรม'],
  ['privacy', 'ความปลอดภัยและข้อมูลส่วนตัว'],
  ['basics', 'อ่านเอกสารและหาคนช่วย']
]

export const study = [
  ['อ่านเอกสารทีละชิ้น', 'หาเจ้าของเอกสารและวันที่ที่ระบุไว้ก่อนเปิดเฉลย'],
  ['เทียบที่มาของข้อมูล', 'บอกว่าแต่ละข้อความมาจากไหนและใช้ยืนยันอะไรได้'],
  ['หาคนที่ตอบคำถามได้', 'จดคำถามหนึ่งข้อและลองเลือกคนที่มีข้อมูลตอบได้'],
  ['ลองเปลี่ยนรายละเอียด', 'เปลี่ยนวันที่หรือคนส่งข้อความ แล้วลองตอบอีกครั้ง']
]

export function availableReferrals(edition, state, target, date) {
  return edition.referrals.flatMap(({ id }) => {
    const route = referralFor(edition, id, state, target, date)
    return route?.id === id ? [route] : []
  })
}

export const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

// These markers let the server remove navigation to a held page without
// rebuilding the rest of the catalogue or altering its release digest.
export const forRoute = (file, html) => `<!--rights:${file}-->${html}<!--/rights:${file}-->`
