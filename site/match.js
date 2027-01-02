// Finds what the reader's question is about. It runs on the reader's own device: nothing is sent.
// A line of emergency words says what a matching question must contain. Spaces separate parts that must all be there,
// | separates words for the same thing, and a part that starts with - must not be there.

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

// Every run of two to six letters in a question. Together they carry the topic, however it is spelt.
export function pieces(question) {
  const text = `^${plain(question)}$`, found = new Set()
  for (let n = 2; n <= 6; n++) for (let i = 0; i + n <= text.length; i++) found.add(text.slice(i, i + n))
  return [...found]
}

/** The topics a question is most likely about, best first. Topic '' stands for everything the site does not answer. */
export function classify(question, model, limit = .1, sure = .5) {
  const K = model.topics.length
  model.index ??= new Map(model.words.split(' ').map((word, i) => [word, i]))
  model.sizes ??= model.rare.split(' ').map((r) => r / 10)
  const ids = pieces(question).filter((g) => model.index.has(g)).map((g) => model.index.get(g))
  if (!ids.length) return []
  const size = Math.hypot(...ids.map((i) => model.sizes[i]))
  const points = model.base.map((b, k) => Math.exp(b + ids.reduce((sum, i) => sum + (model.weights.charCodeAt(i * K + k) - 80) * model.step, 0) / size))
  const all = points.reduce((a, b) => a + b), share = points.map((p) => p / all)
  return share.map((p, k) => [model.topics[k], p]).filter(([topic, p]) => topic && p >= limit && p >= share[0] * sure).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([topic]) => topic)
}

// Emergency numbers come before any answer. Showing them once too often is the safe mistake.
// ดหมายลา and ตกหลังค are cut to seven letters so they match exactly: with one letter wrong, จดหมายลา (a last letter) is จดหมายมา (a letter came).
const urgent = [
  ['violence', ['ยิงกัน|เสียงปืน|กระสุน|ปีนเข้าบ้าน|งัดบ้าน|พังประตู|ล้อมบ้าน|ล้อมร้าน|จะเอาตัวลูก', 'ผัวตบ|เมียตบ|แฟนตบ|สามีตบ|พ่อตบ|ฟาด|ข่วน|โดนรุม|ถูกรุม|รุมหน้า|ดักอยู่|ดักหน้า|เดินตาม|ขับตาม|ตามมา|ลากเข้า|ฉุด|ยังยืนรอ|ทำร้าย|ทุบตี|ตบตี|โดนตี|ถูกตี|จะตี|มาตี|ตีเรา|ตีฉัน|ตีหนู|ตีแม่|ตีลูก|ตีหัว|ตีจน|โดนตบ|ถูกตบ|ตบหน้า|ตบเรา|ตบหนู|ตบฉัน|จะตบ|ต่อย|โดนเตะ|เตะเรา|เตะหนู|กระทืบ|โดนซ้อม|ถูกซ้อม|ซ้อมเมีย|บีบคอ|ลงไม้ลงมือ|ใช้กำลัง|จะฆ่า|ขู่ฆ่า|ฆ่าเรา|ให้ตาย|เอาตาย|เอาชีวิต|ข่มขืน|ลวนลาม|ถูกขัง|ขังไว้|ขังฉัน|ขังหนู|อาวุธ|ปืน|มีด|ถือไม้|ไม้ไล่|ดักรอ|ดักทำ|ปาของใส่|ขว้างของใส่|กระชากผม|จิกหัว|ผัวตี|สามีตี|แฟนตี|พ่อตี|แม่ตี|พี่ตี|เขาตี|เค้าตี|มันตี|ตีผม|ตีกู|ตีหน้า|รุมตี|รุมทำ|ไล่ฟัน|ไล่ตี|ไล่แทง|จะแทง|โดนแทง|ถูกแทง|จะยิง|ยิงใส่|ถูกยิง|โดนยิง|พังประตู|บุกเข้าบ้าน|บุกบ้าน|จะมาเอาเรื่อง|หักขา|หักแขน|จับกด|จับขัง', 'ขู่|ข่มขู่ -ขู่ฟ้อง|ขู่จะฟ้อง|ขู่ว่าจะฟ้อง']],
  ['despair', ['ดหมายลา|เขียนลาแม่|ยานอนหลับ|ไม่อยากหายใจ|ไม่อยากเจอพรุ่งนี้|อยากตาย|ฆ่าตัวตาย|ไม่อยากอยู่แล้ว|ไม่อยากอยู่ต่อ|ไม่อยากมีชีวิต|ไม่อยากตื่น|คิดสั้น|จบชีวิต|ตายไปเลย|ตายให้พ้น|หายไปจากโลก|อยู่ไปก็|อยู่ไปทำไม|ไม่อยากอยู่|ถ้าผมตาย|ถ้าหนูตาย|ถ้าฉันตาย|ถ้าเราตาย|ถ้าตาย|ผมตายไป|หนูตายไป|ตายไปคง|ตายดีกว่า|ตายๆไป|หลับไปเลย|ไม่ตื่นมา|หมดหวัง|ทนไม่ไหวแล้ว|ไม่ไหวแล้ว|กรีดแขน|กรีดข้อมือ|ทำร้ายตัวเอง|เป็นภาระ|ลาก่อน|ไม่มีใครต้องการ|โลกนี้']],
  ['injury', ['ลุกไม่ได้|ผิดรูป|เจ็บมาก|ปวดมาก|ตกนั่งร้าน|ลื่นล้ม|ลื่นใน|ล้มในห้องน้ำ|บาดเจ็บ|เลือดออก|เลือดไหล|เลือดไม่หยุด|หมดสติ|สลบ|ไม่รู้สึกตัว|หายใจไม่ออก|กระดูกหัก|ขาหัก|แขนหัก|หัวแตก|รถชน|ถูกชน|โดนชน|รถล้ม|ไฟดูด|กินยาเกิน|ตกบันได|ตกจาก|ตกตึก|ตกหลังค|งูกัด|หมากัด|น้ำร้อนลวก|ไฟลวก|ไฟไหม้ตัว|ชัก|เรียกไม่ตื่น|ปลุกไม่ตื่น|ไม่หายใจ|หายใจไม่|เจ็บหน้าอก|แน่นหน้าอก|นิ้วขาด|โดนบาด|เย็บ|จมน้ำ|หมดแรงล้ม|ลุกไม่ขึ้น|ขยับไม่ได้|ปากเบี้ยว|แพ้ยา|เป็นลม', 'เลือด -ตรวจเลือด|บริจาค|เลือดเย็น']],
  ['scam', ['ขู่|แบล็คเมล์|แบล็กเมล์ รูป|คลิป|ภาพ โอน|จ่ายเงิน', 'มิจฉาชีพ|คอลเซ็นเตอร์|แก๊งคอล|สแกมเมอร์|โอนไปให้มิจ|โดนมิจ|โดนหลอกโอน', 'ตำรวจ|ดีเอสไอ|dsi|ปปง|สรรพากร|การไฟฟ้า|ไปรษณีย์|ศุลกากร|ฟอกเงิน|เจ้าหน้าที่|แอบอ้าง|อ้างว่า โอน|กดลิงก์|กดลิ้ง|โหลดแอป|โหลดแอพ', 'โอน|เติมเงิน|ลงทุน ติดต่อไม่ได้|อายัด|ระงับ|เอาคืนทัน|ทันไหม|ทันมั้ย|ให้โอนเพิ่ม',
    'หลอก|โกง|มิจฉาชีพ|คอลเซ็นเตอร์|แก๊งคอล|สแกม|ตุ๋น|แฮก|ปลอม โอน|กดลิงก์|กดลิ้ง|บัญชี|รหัส|otp', 'ถอนไม่ได้|ถอนเงินไม่ได้|ถอนไม่ออก|ปลดล็อค|ปลดล็อก โอน|เติม|เงิน|ลงทุน',
    'ดูดเงิน|เงินหายจากบัญชี|เงินในบัญชีหาย|เงินออกเอง|เงินไหลออก', 'กดลิงก์|กดลิ้ง|โหลดแอป|โหลดแอพ|ติดตั้งแอป เงิน|ตัง|บัญชี|มือถือค้าง|เครื่องค้าง', 'บัญชี|แอปธนาคาร|แอพธนาคาร ออกไปเรื่อย|ถูกถอน|โดนถอน|หายเกลี้ยง|หายหมด']],
]
/** The kinds of danger in a question: from the words above, and from examples once that file has arrived. */
export function urgency(question, examples) {
  const kinds = new Set(urgent.filter(([, lines]) => lines.some((line) => score(question, line))).map(([kind]) => kind))
  if (examples) for (const kind of classify(question, examples, .1, 0)) kinds.add(kind)
  return [...kinds]
}
