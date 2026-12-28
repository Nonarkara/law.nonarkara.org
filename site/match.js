// Finds the published answers closest to what the reader typed. It runs on the reader's own device: nothing is sent.
// An answer's `ask` lines say what a matching question must contain. Spaces separate parts that must all be there,
// | separates words for the same thing, and a part that starts with - must not be there.

// Tone marks, spaces and doubled letters are where Thai typing goes wrong, so they do not count.
export const plain = (text) => text.toLowerCase().replaceAll('ํา', 'ำ').replaceAll('เเ', 'แ').replace(/[\u0E47-\u0E4E\s\p{P}\p{Cf}]/gu, '').replace(/(.)\1+/gu, '$1')

// Long words may have one wrong, missing or extra letter.
function has(text, word) {
  if (text.includes(word)) return true
  if (word.length < 8) return false
  let row = Array.from({ length: word.length + 1 }, (_, i) => i)
  for (const letter of text) {
    const next = [0]
    for (let i = 1; i <= word.length; i++) next[i] = Math.min(row[i - 1] + (word[i - 1] !== letter), row[i] + 1, next[i - 1] + 1)
    if (next[word.length] <= 1) return true
    row = next
  }
  return false
}

function score(text, line) {
  let total = 0
  for (const part of line.split(' ')) {
    const not = part.startsWith('-')
    const hits = part.slice(not).split('|').map(plain).filter((word) => has(text, word))
    if (not ? hits.length : !hits.length) return 0
    if (!not) total += Math.max(...hits.map((word) => word.length))
  }
  return total
}

export function match(question, answers) {
  const text = plain(question)
  const found = answers.map((answer) => ({ answer, score: Math.max(0, ...(answer.ask ?? []).map((line) => score(text, line))) })).sort((a, b) => b.score - a.score)
  // A match on far fewer letters than the best one is a coincidence, not a choice.
  return found.filter((one) => one.score && one.score >= found[0].score / 2).slice(0, 3).map(({ answer }) => answer)
}

// Emergency numbers come before any answer. Showing them once too often is the safe mistake.
const urgent = [
  ['violence', ['ทำร้าย|ทุบตี|ตบตี|โดนตี|ถูกตี|จะตี|ตีเรา|ตีฉัน|ตีหนู|ตีแม่|ตีลูก|โดนตบ|ถูกตบ|ตบหน้า|โดนต่อย|ต่อยหน้า|โดนเตะ|กระทืบ|โดนซ้อม|ถูกซ้อม|ซ้อมเมีย|บีบคอ|ลงไม้ลงมือ|ใช้กำลัง|จะฆ่า|ขู่ฆ่า|ข่มขืน|ลวนลาม|ถูกขัง|ขังไว้|ขังฉัน|อาวุธ|ปืน|มีด', 'ขู่ -ขู่ฟ้อง|ขู่จะฟ้อง|ขู่ว่าจะฟ้อง']],
  ['despair', ['อยากตาย|ฆ่าตัวตาย|ไม่อยากอยู่แล้ว|ไม่อยากมีชีวิต|คิดสั้น|จบชีวิต']],
  ['injury', ['บาดเจ็บ|เลือดออก|เลือดไหล|หมดสติ|หายใจไม่ออก|รถชน|ถูกชน|โดนชน']],
  ['scam', ['หลอก|โกง|มิจฉาชีพ|คอลเซ็นเตอร์|สแกม โอน|กดลิงก์|กดลิ้ง', 'ดูดเงิน|เงินหายจากบัญชี|เงินในบัญชีหาย']],
]
export const urgency = (question) => urgent.filter(([, lines]) => lines.some((line) => score(plain(question), line))).map(([kind]) => kind)
