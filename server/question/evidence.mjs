// Editorial preview. This catalogue contains public agency guidance and authored study prompts.
import { bangkokDate, validAnswer } from '../../site/question-result.js'

const checked = '2026-12-10'
const expires = '2027-01-11'
export const evidence = {
  wageService: {
    id: 'opdc-wages-service', kind: 'คำอธิบายบริการ', checked, expires,
    title: 'สำนักงานคณะกรรมการพัฒนาระบบราชการ · e-Service กรมสวัสดิการและคุ้มครองแรงงาน',
    url: 'https://www.opdc.go.th/vdo-channel/e-service_labor/',
    excerpt: 'ยื่นคำร้องออนไลน์ เกี่ยวกับสิทธิได้รับเงินตามกฎหมายคุ้มครองแรงงาน',
  },
  records: {
    id: 'oic-records-guidance', kind: 'คำอธิบายของหน่วยงาน', section: 'มาตรา 11', checked, expires,
    title: 'สำนักงานคณะกรรมการข้อมูลข่าวสารของราชการ · แนวทางการเปิดเผยข้อมูลข่าวสาร',
    url: 'https://www.oic.go.th/content/cmt_gov.html',
    excerpt: 'เป็นข้อมูลข่าวสารที่มีอยู่แล้ว ในสภาพที่พร้อมจะให้ได้',
  },
}

const wageHelp = { href: '#wage-agency', label: 'บริการออนไลน์ของกรมสวัสดิการและคุ้มครองแรงงาน' }

const consumerHelp = { href: '#consumer-agency', label: 'ระบบร้องทุกข์ผู้บริโภคของ สคบ.' }

const wageFollowup = [
  { label: 'ยอดตรงกัน', feedback: 'เทียบรายการรับและรายการหักในสลิปกับเดือนก่อน จดรายการที่เปลี่ยนไว้เพื่อถามฝ่ายที่ออกสลิป' },
  { label: 'ยอดไม่ตรงกัน', feedback: 'เทียบวันที่และยอดที่โอนในรอบจ่ายเดียวกัน แล้วถามฝ่ายที่จ่ายเงินว่ารายการโอนใดตรงกับสลิปนี้' },
]

const practiceWage = {
  prompt: 'ถ้ายอดในสลิปตรงกับเงินที่เข้า แต่มีรายการหักใหม่ คุณจะเริ่มเช็กอะไร?',
  choices: [
    { label: 'เทียบชื่อและยอดรายการหักกับเดือนก่อน', feedback: 'ใช่ วิธีนี้ช่วยระบุว่ารายการใดทำให้ยอดสุทธิลดลง แล้วจึงถามถึงเหตุผลของรายการนั้น' },
    { label: 'ดูยอดเงินเข้าอย่างเดียว', feedback: 'ยอดเงินเข้าช่วยบอกว่าได้รับเท่าไร แต่ยังระบุไม่ได้ว่ารายการใดในสลิปเปลี่ยนไป' },
  ],
}

// Route to a reviewed entry. A match chooses the entry, never writes a legal claim.
const wageTopic = /(?:ค่าจ้าง|ค่าแรง|เงินเดือน|สลิป(?:เงิน|ค่าจ้าง|ค่าแรง)|(?:นายจ้าง|บริษัท|ที่ทำงาน).{0,18}(?:โอน|จ่าย)(?:เงิน)?(?:มา)?(?:ไม่ครบ|ขาด|น้อย))/u
const recordsTopic = /(?:ขอข้อมูลข่าวสาร|ขอ(?:สำเนา)?เอกสาร(?:จาก)?ราชการ|ขอข้อมูลจากหน่วยงานรัฐ|ขอ(?:สำเนา)?(?:รายงาน|เอกสาร|ข้อมูล).{0,18}(?:เทศบาล|อบต\.|หน่วยงานรัฐ))/u
const consumerTopic = /(?:ซื้อ(?:ของ|สินค้า)|สั่ง(?:ของ|สินค้า)|ร้านค้า|ผู้บริโภค|พัสดุ)/u
const otherTopic = /(?:หมายศาล|ตำรวจจับ|ทำร้าย|อาวุธ|โกง|มรดก|เช่าบ้าน|เลิกจ้าง|ค่าชดเชย|ภาษี)/u
const asksForRuling = /(?:กี่วัน|กี่ปี|กี่บาท|ต้องจ่าย|ต้องเปิดเผย|ผิดกฎหมาย|ฟ้อง|ข้อยกเว้น|ฉบับเก่า|ยกเลิก|ถูกไหม|ใช่ไหม|มาตรา[๐-๙0-9]+|มีสิทธิ(?:ได้|รับ)|(?:ได้|ต้องจ่าย|จ่ายเพิ่ม)เท่าไ[หร]ร่?)/u
const asksWhere = /(?:ที่ไหน|หน่วยงานไหน|หน่วยงานใด|ช่องทางไหน|ยื่นออนไลน์|ยื่นคำร้อง(?:ออนไลน์|ที่ไหน)|ร้องเรียน(?:ออนไลน์|อย่างไร|ยังไง)|ติดต่อกรม|ถามใคร|บอกใคร|ติดต่อใคร|คุยกับใคร|แจ้งใคร|ปรึกษาใคร|ช่องทาง(?:ติดต่อ|ร้องเรียน)|หน่วยงานอะไร|ร้องเรียนกับใคร)/u
const recordsProcess = /(?:เริ่ม|เขียนคำขอ|ยังไง|อย่างไร|ระบุ|เขียนว่าอะไร|รายละเอียดอะไร|ข้อมูลอะไร|บอกอะไร|ใส่อะไร)/u
const wageMismatch = /(?:เข้าไม่ครบ|ไม่ตรงกัน|ยอดไม่ตรง|ได้น้อย|เช็ก|ขาดไป|โอนมาไม่ครบ|จ่ายมาไม่ครบ|โอนขาด|ได้เงินไม่ครบ)/u

function activeQuestion(question) {
  return question.normalize('NFKC')
    .replace(/(?:ไม่ใช่(?:คำถาม|ประเด็น)?(?:เรื่อง)?|ไม่ได้ถาม(?:เรื่อง)?)(?:ค่าแรง|ค่าจ้าง|เงินเดือน|การขอข้อมูลข่าวสาร|ขอข้อมูลข่าวสาร|ขอเอกสารราชการ)/gu, ' ')
    .replace(/\s+/g, '')
}

function lookup(question, date, holds) {
  const query = activeQuestion(question)
  const wage = wageTopic.test(query)
  const records = recordsTopic.test(query)
  const shopper = consumerTopic.test(query)
  const mixed = [wage, records, shopper, otherTopic.test(query)].filter(Boolean).length > 1
  const canOffer = source => source.checked <= date && date < source.expires && !holds.has(source.id)
  if (!mixed && !asksForRuling.test(query) && wage && asksWhere.test(query) && canOffer(evidence.wageService)) {
    return {
      kind: 'answer',
      summary: 'เริ่มที่ e-Service ของกรมสวัสดิการและคุ้มครองแรงงานได้',
      action: 'เปิดหน้าบริการของกรมจากลิงก์หน่วยงานด้านล่าง แล้วมองหาเมนูคำร้องเกี่ยวกับสิทธิได้รับเงิน',
      claims: [{ text: 'กรมมีช่องทางยื่นคำร้องออนไลน์เกี่ยวกับสิทธิได้รับเงินตามกฎหมายคุ้มครองแรงงาน', sourceIds: [evidence.wageService.id] }],
      sources: [evidence.wageService],
      limits: 'การมีช่องทางรับคำร้องยังไม่บอกว่าคุณมีสิทธิได้รับเงินเท่าใด',
      help: wageHelp,
      practice: practiceWage,
    }
  }
  if (!mixed && !asksForRuling.test(query) && records && recordsProcess.test(query) && canOffer(evidence.records)) {
    return {
      kind: 'answer',
      summary: 'เริ่มจากระบุเอกสารที่ต้องการให้ค้นเจอ',
      action: 'ลองระบุชื่อเรื่องหรือประเภทเอกสาร ช่วงเวลา และหน่วยงานที่น่าจะถือเอกสาร',
      claims: [{ text: 'แนวทางของ สขร. อธิบายการขอข้อมูลที่หน่วยงานมีอยู่แล้วและพร้อมให้ได้', sourceIds: [evidence.records.id] }],
      sources: [evidence.records],
      limits: 'ต้องดูประเภทข้อมูลและข้อยกเว้นก่อนสรุปว่าเอกสารฉบับนั้นเปิดเผยได้หรือไม่',
      practice: {
        prompt: 'ถ้าเปลี่ยนจากขอรายงานที่มีอยู่เป็นขอให้หน่วยงานจัดทำรายงานใหม่ ควรเช็กอะไรเพิ่ม?',
        choices: [
          { label: 'เช็กว่ามีเอกสารหรือข้อมูลเดิมอยู่แล้วหรือไม่', feedback: 'ใช่ คำขอข้อมูลที่มีอยู่แล้วต่างจากการขอให้หน่วยงานจัดทำข้อมูลขึ้นใหม่' },
          { label: 'เช็กเพียงปีที่ต้องการ', feedback: 'ปีช่วยจำกัดขอบเขต แต่ยังต้องแยกเอกสารที่มีอยู่จากงานที่ขอให้ทำเพิ่ม' },
        ],
      },
    }
  }
  if (!mixed && !asksForRuling.test(query) && wage && wageMismatch.test(query) && !asksWhere.test(query)) {
    return {
      kind: 'clarify',
      summary: 'ยอดในสลิปตรงกับยอดที่เข้าบัญชีไหม?',
      action: 'เทียบยอดสุทธิในสลิปกับเงินที่เข้าบัญชี หากยอดตรงกันให้ดูว่ารายการหักหรือยอดก่อนหักเปลี่ยนจากเดือนก่อนอย่างไร',
      claims: [], sources: [],
      limits: 'ยังสรุปไม่ได้ว่าการจ่ายครั้งนี้ผิดกฎหมายหรือไม่ คุณเช็กสองยอดนี้เองได้โดยไม่ต้องส่งสลิป',
      help: wageHelp,
      followup: wageFollowup,
    }
  }
  return {
    kind: 'abstain', summary: 'ยังไม่มีแหล่งข้อมูลพอสำหรับตอบเรื่องนี้',
    action: !mixed && shopper
      ? 'ถ้าต้องการหาช่องทางเกี่ยวกับการซื้อสินค้า ให้ดูรายการของ สคบ. ด้านล่าง'
      : 'เลือกหน่วยงานจากรายการด้านล่าง หรือถามใหม่ทีละเรื่องโดยตัดข้อมูลส่วนตัวออก',
    claims: [], sources: [],
    ...(!mixed && shopper ? { help: consumerHelp } : {}),
  }
}

export function selectQuestion(question, date = bangkokDate(), holds = new Set()) {
  const result = lookup(question, date, holds)
  if (!validAnswer(result, date)) throw Error('Invalid reviewed question result')
  return result
}
