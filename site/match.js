// Finds the published answers closest to what the reader typed. It runs on the reader's own device: nothing is sent.
// An answer's `ask` lines say what a matching question must contain. Spaces separate parts that must all be there,
// | separates words for the same thing, and a part that starts with - must not be there.
// A line with only a - part is a different matter altogether: the answer is not offered at all.

// Tone marks, silent letters, spaces and doubled letters are where Thai typing goes wrong, so they do not count.
export const plain = (text) => text.toLowerCase().replaceAll('ํา', 'ำ').replaceAll('เเ', 'แ').replace(/[ก-ฮ][ิุ]?์/gu, '').replace(/[็-๎\s\p{P}\p{Cf}]/gu, '')
  .replace(/(.)\1+/gu, '$1').replaceAll('บันชี', 'บัญชี').replaceAll('แชท', 'แชต')

// A two-letter word means nothing without its tone mark: น้า would be found inside ธนาคาร. It must match as typed.
// Long words may have one wrong, missing or extra letter.
function has(typed, text, word) {
  const short = plain(word)
  if (short.length < 3) return typed.includes(word)
  word = short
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

function score(question, line) {
  const typed = question.toLowerCase(), text = plain(question)
  let total = 0
  for (const part of line.split(' ')) {
    const not = part.startsWith('-')
    const hits = part.slice(not).split('|').filter((word) => has(typed, text, word))
    if (not ? hits.length : !hits.length) return 0
    if (!not) total += Math.max(...hits.map((word) => plain(word).length))
  }
  return total
}

// No line fits: add up every word that points to a topic. A word shared by several topics counts for less.
// ponytail: hand-made word lists; replace with the AI route when it opens.
const enough = 2.5
function guess(question, answers) {
  const typed = question.toLowerCase(), text = plain(question), topics = new Map()
  const words = answers.map(({ ask = [] }) => new Set(ask.flatMap((line) => line.split(' ').filter((part) => !part.startsWith('-'))).flatMap((part) => part.split('|'))))
  for (const set of words) for (const word of set) topics.set(word, (topics.get(word) ?? 0) + 1)
  const scores = words.map((set, i) => {
    const hits = [...set].filter((word) => has(typed, text, word)).sort((a, b) => b.length - a.length)
    const own = hits.filter((word, k) => !hits.slice(0, k).some((longer) => longer.includes(word))) // ยืมเงิน already says ยืม
    return { answer: answers[i], score: own.reduce((sum, word) => sum + 1 / topics.get(word) ** 2, 0) }
  })
  return scores.sort((a, b) => b.score - a.score).filter((one) => one.score >= enough && one.score >= scores[0].score * .6).slice(0, 2).map(({ answer }) => answer)
}

export function match(question, all) {
  const typed = question.toLowerCase(), text = plain(question)
  const answers = all.filter(({ ask = [] }) => !ask.some((line) => /^-\S+$/.test(line) && line.slice(1).split('|').some((word) => has(typed, text, word))))
  const found = answers.map((answer) => ({ answer, score: Math.max(0, ...(answer.ask ?? []).map((line) => score(question, line))) })).sort((a, b) => b.score - a.score)
  // A match on far fewer letters than the best one is a coincidence, not a choice.
  if (!found[0]?.score) return guess(question, answers)
  return found.filter((one) => one.score && one.score >= found[0].score / 2).slice(0, 3).map(({ answer }) => answer)
}

// Emergency numbers come before any answer. Showing them once too often is the safe mistake.
const urgent = [
  ['violence', ['ผัวตบ|เมียตบ|แฟนตบ|สามีตบ|พ่อตบ|ฟาด|ข่วน|โดนรุม|ถูกรุม|รุมหน้า|ดักอยู่|ดักหน้า|เดินตาม|ขับตาม|ตามมา|ลากเข้า|ฉุด|ยังยืนรอ|ทำร้าย|ทุบตี|ตบตี|โดนตี|ถูกตี|จะตี|มาตี|ตีเรา|ตีฉัน|ตีหนู|ตีแม่|ตีลูก|ตีหัว|ตีจน|โดนตบ|ถูกตบ|ตบหน้า|ตบเรา|ตบหนู|ตบฉัน|จะตบ|ต่อย|โดนเตะ|เตะเรา|เตะหนู|กระทืบ|โดนซ้อม|ถูกซ้อม|ซ้อมเมีย|บีบคอ|ลงไม้ลงมือ|ใช้กำลัง|จะฆ่า|ขู่ฆ่า|ฆ่าเรา|ให้ตาย|เอาตาย|เอาชีวิต|ข่มขืน|ลวนลาม|ถูกขัง|ขังไว้|ขังฉัน|ขังหนู|อาวุธ|ปืน|มีด|ถือไม้|ไม้ไล่|ดักรอ|ดักทำ|ปาของใส่|ขว้างของใส่|กระชากผม|จิกหัว|ผัวตี|สามีตี|แฟนตี|พ่อตี|แม่ตี|พี่ตี|เขาตี|เค้าตี|มันตี|ตีผม|ตีกู|ตีหน้า|รุมตี|รุมทำ|ไล่ฟัน|ไล่ตี|ไล่แทง|จะแทง|โดนแทง|ถูกแทง|จะยิง|ยิงใส่|ถูกยิง|โดนยิง|พังประตู|บุกเข้าบ้าน|บุกบ้าน|จะมาเอาเรื่อง|หักขา|หักแขน|จับกด|จับขัง', 'ขู่|ข่มขู่ -ขู่ฟ้อง|ขู่จะฟ้อง|ขู่ว่าจะฟ้อง']],
  ['despair', ['จดหมายลา|เขียนลาแม่|ยานอนหลับ|ไม่อยากหายใจ|ไม่อยากเจอพรุ่งนี้|อยากตาย|ฆ่าตัวตาย|ไม่อยากอยู่แล้ว|ไม่อยากอยู่ต่อ|ไม่อยากมีชีวิต|ไม่อยากตื่น|คิดสั้น|จบชีวิต|ตายไปเลย|ตายให้พ้น|หายไปจากโลก|อยู่ไปก็|อยู่ไปทำไม|ไม่อยากอยู่|ถ้าผมตาย|ถ้าหนูตาย|ถ้าฉันตาย|ถ้าเราตาย|ถ้าตาย|ผมตายไป|หนูตายไป|ตายไปคง|ตายดีกว่า|ตายๆไป|หลับไปเลย|ไม่ตื่นมา|หมดหวัง|ทนไม่ไหวแล้ว|ไม่ไหวแล้ว|กรีดแขน|กรีดข้อมือ|ทำร้ายตัวเอง|เป็นภาระ|ลาก่อน|ไม่มีใครต้องการ|โลกนี้']],
  ['injury', ['ลุกไม่ได้|ผิดรูป|เจ็บมาก|ปวดมาก|ตกนั่งร้าน|ลื่นล้ม|ลื่นใน|ล้มในห้องน้ำ|บาดเจ็บ|เลือดออก|เลือดไหล|เลือดไม่หยุด|หมดสติ|สลบ|ไม่รู้สึกตัว|หายใจไม่ออก|กระดูกหัก|ขาหัก|แขนหัก|หัวแตก|รถชน|ถูกชน|โดนชน|รถล้ม|ไฟดูด|กินยาเกิน|ตกบันได|ตกจาก|ตกตึก|ตกหลังคา|งูกัด|หมากัด|น้ำร้อนลวก|ไฟลวก|ไฟไหม้ตัว|ชัก|เรียกไม่ตื่น|ปลุกไม่ตื่น|ไม่หายใจ|หายใจไม่|เจ็บหน้าอก|แน่นหน้าอก|นิ้วขาด|โดนบาด|เย็บ|จมน้ำ|หมดแรงล้ม|ลุกไม่ขึ้น|ขยับไม่ได้|ปากเบี้ยว|แพ้ยา|เป็นลม', 'เลือด -ตรวจเลือด|บริจาค|เลือดเย็น']],
  ['scam', ['ขู่|แบล็คเมล์|แบล็กเมล์ รูป|คลิป|ภาพ โอน|จ่ายเงิน', 'มิจฉาชีพ|คอลเซ็นเตอร์|แก๊งคอล|สแกมเมอร์|โอนไปให้มิจ|โดนมิจ|โดนหลอกโอน', 'ตำรวจ|ดีเอสไอ|dsi|ปปง|สรรพากร|การไฟฟ้า|ไปรษณีย์|ศุลกากร|ฟอกเงิน|เจ้าหน้าที่|แอบอ้าง|อ้างว่า โอน|กดลิงก์|กดลิ้ง|โหลดแอป|โหลดแอพ', 'โอน|เติมเงิน|ลงทุน ติดต่อไม่ได้|อายัด|ระงับ|เอาคืนทัน|ทันไหม|ทันมั้ย|ให้โอนเพิ่ม',
    'หลอก|โกง|มิจฉาชีพ|คอลเซ็นเตอร์|แก๊งคอล|สแกม|ตุ๋น|แฮก|ปลอม โอน|กดลิงก์|กดลิ้ง|บัญชี|รหัส|otp', 'ถอนไม่ได้|ถอนเงินไม่ได้|ถอนไม่ออก|ปลดล็อค|ปลดล็อก โอน|เติม|เงิน|ลงทุน',
    'ดูดเงิน|เงินหายจากบัญชี|เงินในบัญชีหาย|เงินออกเอง|เงินไหลออก', 'กดลิงก์|กดลิ้ง|โหลดแอป|โหลดแอพ|ติดตั้งแอป เงิน|ตัง|บัญชี|มือถือค้าง|เครื่องค้าง', 'บัญชี|แอปธนาคาร|แอพธนาคาร ออกไปเรื่อย|ถูกถอน|โดนถอน|หายเกลี้ยง|หายหมด']],
]
export const urgency = (question) => urgent.filter(([, lines]) => lines.some((line) => score(question, line))).map(([kind]) => kind)
