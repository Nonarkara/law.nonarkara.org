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
const wageTopic = /(?:ค่าจ้าง|ค่าแรง|เงินเดือน|สลิป(?:เงิน|ค่าจ้าง|ค่าแรง)?|ค่าโอที)/u
const employer = /(?:นายจ้าง|บริษัท|ที่ทำงาน|ร้านที่ทำงาน|ฝ่ายบุคคล)/u
const recordsTopic = /(?:ขอ(?:ดู|อ่าน)?ข้อมูลข่าวสาร|ขอ(?:ดู|อ่าน|สำเนา)?เอกสาร(?:จาก)?ราชการ|ขอข้อมูลจากหน่วยงานรัฐ|(?:ขอ|อยากได้|อยากดู).{0,26}(?:รายงาน|เอกสาร|ข้อมูล|บันทึก|สำเนา|ประกาศ).{0,28}(?:เทศบาล|อบต\.|หน่วยงานรัฐ|อำเภอ|สำนักงานเขต|องค์การบริหารส่วนตำบล))/u
const consumerTopic = /(?:ซื้อ(?:ของ|สินค้า|เสื้อ|โทรศัพท์)|สั่ง(?:ของ|สินค้า|ออนไลน์|เสื้อ|โทรศัพท์)|สินค้า|ร้านค้า|ร้านออนไลน์|ผู้บริโภค|พัสดุ|ของไม่(?:ส่ง|มา|ถึง|ตรง)|ไม่ส่งของ|ไม่ได้รับของ|ขอคืนเงิน)/u
const otherTopic = /(?:หมายศาล|ตำรวจจับ|ทำร้าย|อาวุธ|โกง|มรดก|เช่าบ้าน|เลิกจ้าง|ค่าชดเชย|ภาษี)/u
const asksForRuling = /(?:กี่วัน|กี่ปี|กี่บาท|ต้องจ่าย|ต้องเปิดเผย|ผิดกฎหมาย|ฟ้อง|ข้อยกเว้น|ฉบับเก่า|ยกเลิก|ถูกไหม|ใช่ไหม|มาตรา[๐-๙0-9]+|มีสิทธิ(?:ได้|รับ)|(?:ได้|ต้องจ่าย|จ่ายเพิ่ม)เท่าไ(?:ร|หร่))/u
const asksWhere = /(?:ที่ไหน|หน่วยงาน(?:ไหน|ใด|อะไร)|ช่องทาง(?:ไหน|อะไร|ติดต่อ|ร้องเรียน)|ยื่น(?:ออนไลน์|เรื่อง|คำร้อง)|ร้องเรียน(?:ออนไลน์|อย่างไร|ยังไง|กับใคร)|ติดต่อกรม|(?:ถาม|บอก|ติดต่อ|คุยกับ|แจ้ง|ปรึกษา|หา|ร้องทุกข์กับ)ใคร|ใคร(?:รับเรื่อง|ช่วยได้|ดูแล)|มีช่องทาง|รับร้องเรียน|เว็บ(?:ไหน|อะไร)|ยื่นที่ใด|แจ้ง(?:กับ)?หน่วยงาน|ติดต่อ(?:ที่ใด|ตรงไหน)|ร้อง(?:เรียน|ทุกข์)ได้ที่)/u
const recordsProcess = /(?:เริ่ม|เขียน|ยังไง|อย่างไร|ระบุ|รายละเอียดอะไร|ข้อมูลอะไร|บอกอะไร|ใส่อะไร|ใช้คำว่าอะไร|ยื่นคำขอ)/u
const paymentProblem = /(?:ไม่ครบ|ไม่ตรง|ไม่เข้า(?:บัญชี|เลย|$)|ยังไม่(?:เข้า|ได้|จ่าย|โอน)|ไม่(?:ได้จ่าย|ได้รับ)|ขาด|ได้น้อย|จ่ายน้อย|จ่ายช้า|จ่ายไม่|โอนน้อย|โอนช้า|โอนไม่|จ่ายต่ำ|ถูกหัก|หักเงิน|หักไป|ยอด.{0,10}(?:ต่าง|ลดลง|ไม่เท่ากัน)|ต่ำกว่า|น้อยกว่า|ค้าง(?:จ่าย|ค่า)|ค้างอยู่|ค้างมาหลาย|ค้างมาสอง|ตกหล่น|ยอด(?:ในสลิป)?ไม่เท่า)/u

function activeQuestion(question) {
  return question.normalize('NFKC').replace(/ํา/gu, 'ำ').replace(/\s+/g, '')
    .replace(/(?:ไม่ใช่(?:คำถาม|ประเด็น)?(?:เรื่อง)?|ไม่ได้ถาม(?:เรื่อง)?|ไม่เกี่ยวกับ(?:เรื่อง)?)(?:ค่าแรง|ค่าจ้าง|เงินเดือน|การขอข้อมูลข่าวสาร|ขอข้อมูลข่าวสาร|ขอเอกสารราชการ)/gu, '')
    .replace(/(?:พอ|หลังจาก|เพิ่ง|วัน)(?:ได้เงินเดือน|เงินเดือนเข้า|เงินเดือนออก)(?=.{0,24}(?:สั่ง|ซื้อ))/gu, '')
}

function reportsWageProblem(query) {
  // Keep a payday mentioned in passing out of a complaint about a purchase.
  return query.split(/(?:แต่|ส่วนอีกเรื่อง|อีกเรื่องคือ|แล้วก็)/u).some(part => {
    const topic = wageTopic.test(part) || (employer.test(part) && /(?:จ่าย|โอน|หัก)/u.test(part))
    return topic && paymentProblem.test(part)
  })
}

function lookup(question, date, holds) {
  const query = activeQuestion(question)
  const payProblem = reportsWageProblem(query)
  const wage = payProblem || (wageTopic.test(query) && /(?:ยื่น(?:ออนไลน์|คำร้อง)|ร้องเรียนเรื่อง|คำร้องเรื่อง|แจ้งเรื่อง)/u.test(query))
  const records = recordsTopic.test(query)
  const shopper = consumerTopic.test(query)
  const other = otherTopic.test(query)
  const wageContext = wage || (records && wageTopic.test(query))
  const mixed = [wageContext, records, shopper, other].filter(Boolean).length > 1
  if (!other && !shopper && wage && records && asksWhere.test(query) && recordsProcess.test(query) &&
      /(?:อีกเรื่อง|คนละเรื่อง|เรื่องแรก|แล้วอีก|แล้วก็)/u.test(query) && !asksForRuling.test(query)) {
    return {
      kind: 'clarify',
      summary: 'อยากเริ่มจากเรื่องไหนก่อน?',
      action: 'เลือกเรื่องที่ต้องการเช็กก่อน',
      claims: [], sources: [],
      followup: [
        { label: 'เรื่องค่าจ้าง', feedback: 'เริ่มจากเทียบยอดสุทธิในสลิปกับยอดโอน หรือพิมพ์ถามหาช่องทางเกี่ยวกับค่าจ้างเพียงเรื่องเดียว' },
        { label: 'เรื่องเอกสารราชการ', feedback: 'จดชื่อเอกสาร ช่วงเวลา และหน่วยงานที่น่าจะมีเอกสาร แล้วพิมพ์ถามเรื่องนี้แยกอีกครั้ง' },
      ],
    }
  }
  const canOffer = source => source.checked <= date && date < source.expires && !holds.has(source.id)
  if (!mixed && !asksForRuling.test(query) && wage && asksWhere.test(query) && canOffer(evidence.wageService)) {
    return {
      kind: 'answer',
      summary: 'เริ่มที่ e-Service ของกรมสวัสดิการและคุ้มครองแรงงานได้',
      action: 'เปิดหน้าบริการของกรมจากลิงก์หน่วยงานด้านล่าง แล้วมองหาเมนูคำร้องเกี่ยวกับสิทธิได้รับเงิน',
      claims: [{ id: 'wage-portal', text: 'กรมมีช่องทางยื่นคำร้องออนไลน์เกี่ยวกับสิทธิได้รับเงินตามกฎหมายคุ้มครองแรงงาน', sourceIds: [evidence.wageService.id] }],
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
      claims: [{ id: 'records-intake', text: 'แนวทางของ สขร. อธิบายการขอข้อมูลที่หน่วยงานมีอยู่แล้วและพร้อมให้ได้', sourceIds: [evidence.records.id] }],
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
  if (!mixed && !asksForRuling.test(query) && payProblem && !asksWhere.test(query)) {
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
