// Every number the law states, whether written ๓, 3 or สาม, as "3|เดือน". Nothing else may be shown as a figure.
const words = { หนึ่ง: 1, เอ็ด: 1, สอง: 2, ยี่: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9 }
const powers = { สิบ: 10, ร้อย: 100, พัน: 1e3, หมื่น: 1e4, แสน: 1e5 }
const word = `(?:${[...Object.keys(words), ...Object.keys(powers), 'ล้าน'].join('|')})`
const units = { วัน: 'วัน', เดือน: 'เดือน', ปี: 'ปี', ขวบ: 'ปี', ชั่วโมง: 'ชั่วโมง', 'ชม.': 'ชั่วโมง', นาที: 'นาที', สัปดาห์: 'สัปดาห์', อาทิตย์: 'สัปดาห์', บาท: 'บาท', นาฬิกา: 'นาฬิกา', 'น.': 'นาฬิกา', เท่า: 'เท่า', ครั้ง: 'ครั้ง', คน: 'คน', '%': '%', เปอร์เซ็นต์: '%' }
const unit = `(?:${Object.keys(units).map((u) => u.replace('.', '\\.')).join('|')})`

export const arabic = (text) => String(text).replace(/\p{Cf}/gu, '').replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d))

export function thaiNumber(text) {
  let total = 0, group = 0, digit = 0
  for (const [w] of text.matchAll(new RegExp(word, 'gu'))) {
    if (w === 'ล้าน') { total = (total + group + digit || 1) * 1e6; group = digit = 0 }
    else if (powers[w]) { group += (digit || 1) * powers[w]; digit = 0 }
    else digit = words[w]
  }
  return total + group + digit
}

// Words that only contain the letters of a number (สามารถ is "can", not three).
const notNumbers = /โกหก|ห้าม(?!ี)|ห้าง|สามารถ|สามี|สามัญ|สามัคคี|เสี่ยง|เยี่ยม|ยี่ห้อ|สหกรณ์|สหกิจ|อุตสาหกรรม/gu

/** Returns the figures with a unit ("3|เดือน") and every bare value (3). */
export function figures(input) {
  let text = arabic(input).replace(/(\d),(?=\d{3})/g, '$1').replace(notNumbers, ' ')
  const pairs = new Set(), values = new Set()
  const add = (value, name) => { values.add(value); if (name) pairs.add(`${value}|${units[name]}`) }
  // "5 แสน" is 500,000, not 100,000; "เท่าครึ่ง" is 1.5 times, not one.
  text = text.replace(/(\d+(?:\.\d+)?)\s*((?:สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน)+)/gu, (_, n, p) => String(parseFloat(n) * thaiNumber(p)))
  const number = (raw) => (/\d/.test(raw) ? parseFloat(raw) : thaiNumber(raw))
  text = text.replace(new RegExp(`ร้อยละ\\s*(\\d+(?:\\.\\d+)?|${word}+)`, 'gu'), (_, n) => { add(number(n), '%'); return ' ' })
  text = text.replace(new RegExp(`(\\d+|${word}+)\\s*(${unit})ครึ่ง`, 'gu'), (_, n, name) => { add(number(n) + 0.5, name); return ' ' })
  for (const [, half, name] of text.matchAll(new RegExp(`(ครึ่ง)\\s*(${unit})`, 'gu'))) if (half) add(0.5, name)
  for (const [, name] of text.matchAll(new RegExp(`(วัน|เดือน|ปี)หนึ่ง(?!${word})`, 'gu'))) add(1, name)
  for (const [, n, name] of text.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?|${word}+)\\s*(${unit})?`, 'gu'))) add(number(n), name)
  return { pairs, values }
}

// A number written in a way this file cannot read is not a supported one.
const unread = new RegExp([
  '[^\\P{N}0-9๐-๙]', `${word}(?:กว่า|[^ก-๙\\w]{1,3})${unit}`, `(?:หนึ่ง)?ใน(?:สาม|สี่|ห้า)(?!${unit})`, 'ทศวรรษ|ไตรมาส|ครึ่งหนึ่ง|ครึ่งนึง',
  '(?:เป็น|หลัก|หลาย)(?:สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน)', `[a-z]+\\s*${unit}`, 'section|(?:day|week|month|year|hour|baht|percent)s?\\b',
  `(?:มาตรา|ม\\.?)\\s*(?:${word}|[0-9๐-๙])`, '[0-9๐-๙]\\s+[0-9๐-๙]', `${word}\\s+${word}`,
  // Digits read out one by one are a phone number: หนึ่งหกเจ็ดเก้า.
  '(?:หนึ่ง|สอง|สาม|สี่|ห้า(?![มง])|หก|เจ็ด|แปด|เก้า){3,}',
].join('|'), 'iu')
// Penalties are never a reader's figure, and neither are the law's own paragraph and section numbers.
const facts = (law) => arabic(law).replace(/^\d+\.\d+ /gmu, ' ').replace(new RegExp(`(?:จำคุก|ปรับ)(?:ไม่เกิน|ตั้งแต่|กว่า)?\\s*(?:${word}+|\\d+)\\s*${unit}(?:ถึง(?:${word}+|\\d+)${unit})?`, 'gu'), ' ').replace(/มาตรา\s*\d+(?:\/\d+)?|ข้อ\s*\d+|\(\d+(?:\/\d+|\s*ทวิ)?\s*\)/gu, ' ').replace(new RegExp(`วรรค${word}+`, 'gu'), ' ')

/** True when every figure in `text` is stated by `law`. Spelled-out numbers count only with a unit: "ฝ่ายหนึ่ง" is not a figure. */
export function supported(text, law) {
  // ความสามารถ is "ability", not ม. 3.
  if (unread.test(text.replace(notNumbers, ' '))) return false
  const said = figures(text), stated = figures(facts(law))
  if ([...said.pairs].some((pair) => !stated.pairs.has(pair))) return false
  // Two number words together ("สิบแปด") are always a figure, with or without a unit.
  if ([...text.matchAll(new RegExp(`${word}{2,}`, 'gu'))].some(([n]) => !stated.values.has(thaiNumber(n)))) return false
  return [...arabic(text).replace(/(\d),(?=\d{3})/g, '$1').matchAll(/\d+(?:\.\d+)?/g)].every(([n]) => stated.values.has(parseFloat(n)))
}
