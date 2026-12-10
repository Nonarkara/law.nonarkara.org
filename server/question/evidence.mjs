// Editorial preview. This catalogue contains public agency guidance and authored study prompts.
const checked = '2026-12-10'
export const evidence = {
  wageService: {
    id: 'opdc-wages-service', kind: 'คำอธิบายบริการ', checked,
    title: 'สำนักงานคณะกรรมการพัฒนาระบบราชการ · e-Service กรมสวัสดิการและคุ้มครองแรงงาน',
    url: 'https://www.opdc.go.th/vdo-channel/e-service_labor/',
    excerpt: 'ยื่นคำร้องออนไลน์ เกี่ยวกับสิทธิได้รับเงินตามกฎหมายคุ้มครองแรงงาน',
  },
  records: {
    id: 'oic-records-guidance', kind: 'คำอธิบายของหน่วยงาน', section: 'มาตรา 11', checked,
    title: 'สำนักงานคณะกรรมการข้อมูลข่าวสารของราชการ · แนวทางการเปิดเผยข้อมูลข่าวสาร',
    url: 'https://www.oic.go.th/content/cmt_gov.html',
    excerpt: 'เป็นข้อมูลข่าวสารที่มีอยู่แล้ว ในสภาพที่พร้อมจะให้ได้',
  },
}

const wageHelp = { href: '#wage-agency', label: 'บริการออนไลน์ของกรมสวัสดิการและคุ้มครองแรงงาน' }

const practiceWage = {
  prompt: 'ถ้ายอดในสลิปตรงกับเงินที่เข้า แต่มีรายการหักใหม่ คุณจะเริ่มเช็กอะไร?',
  choices: [
    { label: 'เทียบชื่อและยอดรายการหักกับเดือนก่อน', feedback: 'ใช่ วิธีนี้ช่วยระบุว่ารายการใดทำให้ยอดสุทธิลดลง แล้วจึงถามถึงเหตุผลของรายการนั้น' },
    { label: 'ดูยอดเงินเข้าอย่างเดียว', feedback: 'ยอดเงินเข้าช่วยบอกว่าได้รับเท่าไร แต่ยังระบุไม่ได้ว่ารายการใดในสลิปเปลี่ยนไป' },
  ],
}

export function selectQuestion(question, date = new Date().toISOString().slice(0, 10)) {
  const query = question.normalize('NFKC').replace(/\s+/g, '')
  const services = /(?:ที่ไหน|หน่วยงานไหน|หน่วยงานใด|ช่องทางไหน|ยื่นออนไลน์|ยื่นคำร้องออนไลน์|ร้องเรียนออนไลน์|ร้องเรียนอย่างไร|ติดต่อกรม)/u
  const wages = /(?:ค่าจ้าง|ค่าแรง|เงินเดือน|สลิปเงิน)/u
  const records = /(?:ขอข้อมูลข่าวสาร|ขอเอกสารราชการ)/u
  const process = /(?:เริ่ม|เขียนคำขอ|ยังไง|อย่างไร|ต้องระบุ)/u
  const mixed = [wages, records, /(?:หมายศาล|ตำรวจจับ|ทำร้าย|อาวุธ|โกง|มรดก|เช่าบ้าน|เลิกจ้าง|ภาษี)/u]
    .filter(topic => topic.test(query)).length > 1
  const asksForRuling = /(?:กี่วัน|กี่ปี|กี่บาท|ต้องจ่าย|ต้องเปิดเผย|ผิดกฎหมาย|ฟ้อง|ข้อยกเว้น|ฉบับเก่า|ยกเลิก|ถูกไหม|ใช่ไหม|มาตรา[๐-๙0-9]+)/u
  const canOffer = source => date >= source.checked && date <= '2027-01-10'
  if (!mixed && !asksForRuling.test(query) && wages.test(query) && services.test(query) && canOffer(evidence.wageService)) {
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
  if (!mixed && !asksForRuling.test(query) && records.test(query) && process.test(query) && canOffer(evidence.records)) {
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
  if (!mixed && !asksForRuling.test(query) && wages.test(query) && /(?:เข้าไม่ครบ|ไม่ตรงกัน|ยอดไม่ตรง|ได้น้อย|เช็ก)/u.test(query)) {
    return {
      kind: 'clarify',
      summary: 'ยอดในสลิปตรงกับยอดที่เข้าบัญชีไหม?',
      action: 'เทียบยอดสุทธิในสลิปกับเงินที่เข้าบัญชี หากยอดตรงกันให้ดูว่ารายการหักหรือยอดก่อนหักเปลี่ยนจากเดือนก่อนอย่างไร',
      claims: [], sources: [],
      limits: 'ยังสรุปไม่ได้ว่าการจ่ายครั้งนี้ผิดกฎหมายหรือไม่ คุณเช็กสองยอดนี้เองได้โดยไม่ต้องส่งสลิป',
      help: wageHelp,
      practice: practiceWage,
    }
  }
  return {
    kind: 'abstain', summary: 'ยังไม่มีแหล่งข้อมูลพอสำหรับตอบเรื่องนี้',
    action: 'เลือกหน่วยงานจากรายการด้านล่าง หรือถามใหม่โดยระบุเรื่องเดียวและตัดข้อมูลส่วนตัวออก',
    claims: [], sources: [],
  }
}
