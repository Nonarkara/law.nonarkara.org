// Every number the law states, whether written ๓, 3 or สาม, as "3|เดือน". Nothing else may be shown as a figure.
const words = { หนึ่ง: 1, เอ็ด: 1, สอง: 2, ยี่: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9 }
const powers = { สิบ: 10, ร้อย: 100, พัน: 1e3, หมื่น: 1e4, แสน: 1e5 }
const word = `(?:${[...Object.keys(words), ...Object.keys(powers), 'ล้าน'].join('|')})`
const units = { วัน: 'วัน', เดือน: 'เดือน', ปี: 'ปี', ขวบ: 'ปี', ชั่วโมง: 'ชั่วโมง', 'ชม.': 'ชั่วโมง', นาที: 'นาที', สัปดาห์: 'สัปดาห์', อาทิตย์: 'สัปดาห์', บาท: 'บาท', นาฬิกา: 'นาฬิกา', 'น.': 'นาฬิกา', เท่า: 'เท่า', ครั้ง: 'ครั้ง', คน: 'คน', '%': '%', เปอร์เซ็นต์: '%' }
const unit = `(?:${Object.keys(units).map((u) => u.replace('.', '\\.')).join('|')})`

export const arabic = (text) => String(text).replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d))

export function thaiNumber(text) {
  let total = 0, group = 0, digit = 0
  for (const [w] of text.matchAll(new RegExp(word, 'gu'))) {
    if (w === 'ล้าน') { total = (total + group + digit || 1) * 1e6; group = digit = 0 }
    else if (powers[w]) { group += (digit || 1) * powers[w]; digit = 0 }
    else digit = words[w]
  }
  return total + group + digit
}

/** Returns the figures with a unit ("3|เดือน") and every bare value (3). */
export function figures(input) {
  let text = arabic(input).replace(/(\d),(?=\d{3})/g, '$1').replace(/ห้าม/gu, ' ')
  const pairs = new Set(), values = new Set()
  const add = (value, name) => { values.add(value); if (name) pairs.add(`${value}|${units[name]}`) }
  const number = (raw) => (/\d/.test(raw) ? parseFloat(raw) : thaiNumber(raw))
  text = text.replace(new RegExp(`ร้อยละ\\s*(\\d+(?:\\.\\d+)?|${word}+)`, 'gu'), (_, n) => { add(number(n), '%'); return ' ' })
  for (const [, half, name] of text.matchAll(new RegExp(`(ครึ่ง)\\s*(${unit})`, 'gu'))) if (half) add(0.5, name)
  for (const [, name] of text.matchAll(new RegExp(`(วัน|เดือน|ปี)หนึ่ง(?!${word})`, 'gu'))) add(1, name)
  for (const [, n, name] of text.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?|${word}+)\\s*(${unit})?`, 'gu'))) add(number(n), name)
  return { pairs, values }
}

/** True when every figure in `text` is stated by `law`. Spelled-out numbers count only with a unit: "ฝ่ายหนึ่ง" is not a figure. */
export function supported(text, law) {
  const said = figures(text), stated = figures(law)
  if ([...said.pairs].some((pair) => !stated.pairs.has(pair))) return false
  // Two number words together ("สิบแปด") are always a figure, with or without a unit.
  if ([...text.matchAll(new RegExp(`${word}{2,}`, 'gu'))].some(([n]) => !stated.values.has(thaiNumber(n)))) return false
  return [...arabic(text).replace(/(\d),(?=\d{3})/g, '$1').matchAll(/\d+(?:\.\d+)?/g)].every(([n]) => stated.values.has(parseFloat(n)))
}
