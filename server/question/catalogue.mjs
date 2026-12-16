import { bangkokDate } from '../../site/question-result.js'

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

const recordsHelp = { href: evidence.records.url, label: 'อ่านแนวทางของสำนักงานคณะกรรมการข้อมูลข่าวสารของราชการ' }
const bankHelp = { href: '#bank-agency', label: 'หน้าช่วยเหลือและร้องเรียนของธนาคารแห่งประเทศไทย' }

const practiceWage = {
  prompt: 'ถ้ายอดในสลิปตรงกับเงินที่เข้า แต่มีรายการหักใหม่ คุณจะเริ่มเช็กอะไร?',
  choices: [
    { label: 'เทียบชื่อและยอดรายการหักกับเดือนก่อน', feedback: 'ใช่ วิธีนี้ช่วยระบุว่ารายการใดทำให้ยอดสุทธิลดลง แล้วจึงถามถึงเหตุผลของรายการนั้น' },
    { label: 'ดูยอดเงินเข้าอย่างเดียว', feedback: 'ยอดเงินเข้าช่วยบอกว่าได้รับเท่าไร แต่ยังระบุไม่ได้ว่ารายการใดในสลิปเปลี่ยนไป' },
  ],
}

const generic = {
  kind: 'abstain',
  summary: 'ยังไม่มีแหล่งข้อมูลพอสำหรับตอบเรื่องนี้',
  action: 'ตอนนี้ตอบได้สองเรื่อง คือค่าจ้างที่จ่ายไม่ครบ และการขอเอกสารราชการ ลองถามใหม่ทีละเรื่องโดยตัดข้อมูลส่วนตัวออก หรือเลือกหน่วยงานจากรายการด้านล่าง',
  claims: [], sources: [],
}

const next = (summary, action, help) => ({ kind: 'next', summary, action, claims: [], sources: [], ...(help ? { help } : {}) })
const clarify = (summary, action, followup, help) => ({
  kind: 'clarify', summary, action, followup, claims: [], sources: [], ...(help ? { help } : {}),
})

const chooseWage = (wageId, secondId, secondLabel) =>
  clarify('อยากเริ่มจากเรื่องไหนก่อน?', 'เลือกเรื่องที่จะเช็กก่อน', [
    { id: wageId, label: 'เรื่องค่าจ้าง' },
    { id: secondId, label: secondLabel },
  ])

const chooseTopic = (first, second) => clarify('อยากเริ่มจากเรื่องไหนก่อน?', 'เลือกเรื่องที่จะเช็กก่อน', [
  { id: first, label: { bank: 'เรื่องค่าธรรมเนียมธนาคาร', records: 'เรื่องเอกสารราชการ' }[first] },
  { id: second, label: { bank: 'เรื่องค่าธรรมเนียมธนาคาร', consumer: 'เรื่องสินค้าที่สั่ง' }[second] },
])

export const editions = {
  wage: {
    kind: 'answer',
    summary: 'เริ่มที่ e-Service ของกรมสวัสดิการและคุ้มครองแรงงานได้',
    action: 'เปิดหน้าบริการของกรมจากลิงก์หน่วยงานด้านล่าง แล้วมองหาเมนูคำร้องเกี่ยวกับสิทธิได้รับเงิน',
    claims: [{ id: 'wage-portal', text: 'กรมมีช่องทางยื่นคำร้องออนไลน์เกี่ยวกับสิทธิได้รับเงินตามกฎหมายคุ้มครองแรงงาน', sourceIds: [evidence.wageService.id] }],
    sources: [evidence.wageService],
    limits: 'การมีช่องทางรับคำร้องยังไม่บอกว่าคุณมีสิทธิได้รับเงินเท่าใด',
    help: wageHelp,
    practice: practiceWage,
  },
  records: {
    kind: 'answer',
    summary: 'เริ่มจากระบุเอกสารที่ต้องการให้ค้นเจอ',
    action: 'ลองระบุชื่อเรื่องหรือประเภทเอกสาร ช่วงเวลา และหน่วยงานที่น่าจะถือเอกสาร',
    claims: [{ id: 'records-intake', text: 'แนวทางของ สขร. อธิบายการขอข้อมูลที่หน่วยงานมีอยู่แล้วและพร้อมให้ได้', sourceIds: [evidence.records.id] }],
    sources: [evidence.records],
    limits: 'ต้องดูประเภทข้อมูลและข้อยกเว้นก่อนสรุปว่าเอกสารฉบับนั้นเปิดเผยได้หรือไม่',
    help: recordsHelp,
    practice: {
      prompt: 'ถ้าเปลี่ยนจากขอรายงานที่มีอยู่เป็นขอให้หน่วยงานจัดทำรายงานใหม่ ควรเช็กอะไรเพิ่ม?',
      choices: [
        { label: 'เช็กว่ามีเอกสารหรือข้อมูลเดิมอยู่แล้วหรือไม่', feedback: 'ใช่ คำขอข้อมูลที่มีอยู่แล้วต่างจากการขอให้หน่วยงานจัดทำข้อมูลขึ้นใหม่' },
        { label: 'เช็กเพียงปีที่ต้องการ', feedback: 'ปีช่วยจำกัดขอบเขต แต่ยังต้องแยกเอกสารที่มีอยู่จากงานที่ขอให้ทำเพิ่ม' },
      ],
    },
  },
  generic,
  consumer: { ...generic, action: 'เปิดช่องทางร้องทุกข์เกี่ยวกับสินค้าของ สคบ.', help: consumerHelp },
  bank: { ...generic, action: 'เปิดช่องทางสอบถามค่าธรรมเนียมและร้องเรียนบริการทางการเงิน', help: bankHelp },
  wageShop: chooseWage('wage', 'consumer', 'เรื่องสินค้าที่สั่ง'),
  wageRecords: chooseWage('wage', 'records', 'เรื่องเอกสารราชการ'),
  wageBank: chooseWage('wage', 'bank', 'เรื่องค่าธรรมเนียมธนาคาร'),
  checkPayShop: chooseWage('prepPay', 'consumer', 'เรื่องสินค้าที่สั่ง'),
  checkPayRecords: chooseWage('prepPay', 'records', 'เรื่องเอกสารราชการ'),
  checkPayBank: chooseWage('prepPay', 'bank', 'เรื่องค่าธรรมเนียมธนาคาร'),
  independentPayShop: chooseWage('payIndependently', 'consumer', 'เรื่องสินค้าที่สั่ง'),
  independentPayRecords: chooseWage('payIndependently', 'records', 'เรื่องเอกสารราชการ'),
  independentPayBank: chooseWage('payIndependently', 'bank', 'เรื่องค่าธรรมเนียมธนาคาร'),
  bankShop: chooseTopic('bank', 'consumer'),
  recordsBank: chooseTopic('records', 'bank'),
  recordsShop: chooseTopic('records', 'consumer'),
  recordsExist: clarify('เอกสารนี้มีอยู่แล้ว หรืออยากให้หน่วยงานจัดทำขึ้นใหม่?', 'เลือกกรณีที่ตรงกับสิ่งที่ต้องการ', [
    { id: 'records', label: 'มีเอกสารอยู่แล้ว' },
    { id: 'findRecords', label: 'ยังไม่แน่ใจหรืออยากให้ทำใหม่' },
  ]),
  payRelation: clarify('เงินที่ค้างเป็นค่าจ้างจากนายจ้างหรือเป็นเงินตามข้อตกลงเรื่องอื่น?', 'บอกแค่ประเภทของเงินก็พอ', [
    { id: 'wage', label: 'ค่าจ้างจากนายจ้าง' },
    { id: 'otherDebt', label: 'เงินตามข้อตกลงเรื่องอื่น' },
  ]),
  comparePay: clarify('ยอดในสลิปตรงกับยอดที่เข้าบัญชีไหม?', 'เทียบยอดสุทธิในสลิปกับเงินที่เข้าบัญชีรอบเดียวกัน', [
    { id: 'payMatches', label: 'ยอดตรงกัน' },
    { id: 'payDiffers', label: 'ยอดไม่ตรงกัน' },
    { id: 'payIndependently', label: 'ไม่มีสลิปหรือไม่สะดวกถามที่ทำงาน' },
  ], wageHelp),
  payIndependently: next('เริ่มจากข้อมูลที่คุณมีและดูได้เอง', 'ถ้าดูได้อย่างปลอดภัย จดวันนัดจ่ายกับวันที่และยอดเงินที่เห็นในรายการโอนรอบนั้นไว้กับตัว ช่องไหนยังไม่รู้ให้เว้นไว้ ถ้าดูไม่ได้หรือได้เงินสด ใช้ช่องทางของกรมด้านล่างถามว่าควรเตรียมข้อมูลอะไร โดยเริ่มได้จากเรื่องที่คุณจำได้', wageHelp),
  prepPay: next('เทียบยอดสุทธิในสลิปกับเงินที่โอน', 'เปิดสลิปกับรายการโอนในรอบจ่ายเดียวกัน จดสองยอดไว้กับตัว ถ้ายอดตรงให้ดูรายการที่หักเพิ่ม ถ้ายอดต่างให้ถามฝ่ายที่จ่ายเงินว่ารายการโอนใดตรงกับสลิป', wageHelp),
  payMatches: next('เช็กรายการที่เปลี่ยนในสลิป', 'เทียบรายการรับและรายการหักในสลิปกับเดือนก่อน จดรายการที่เปลี่ยนไว้เพื่อถามฝ่ายที่ออกสลิป', wageHelp),
  payDiffers: next('เช็กยอดโอนในรอบจ่ายเดียวกัน', 'เทียบวันที่และยอดโอน แล้วถามฝ่ายที่จ่ายเงินว่ารายการโอนใดตรงกับสลิปนี้', wageHelp),
  findRecords: next('ถามว่ามีเอกสารเดิมหรือไม่', 'แจ้งเรื่องและช่วงเวลาที่สนใจ แล้วถามหน่วยงานว่ามีเอกสารหรือข้อมูลเดิมที่ตรงกับเรื่องนี้ไหม'),
  otherDebt: next('เช็กว่าหลักฐานระบุข้อตกลงอะไร', 'เก็บข้อความหรือเอกสารที่บอกยอดและวันนัดจ่ายไว้กับตัว แล้วเลือกช่องทางช่วยเหลือตามประเภทข้อตกลง'),
}

export function matchReviewedPassage(source, candidates) {
  return candidates.some(candidate => candidate.url === source.url && candidate.excerpt?.trim() === source.excerpt)
}

export function reviewedResult(id, date = bangkokDate(), holds = new Set(), candidates) {
  const entry = editions[id]
  const available = entry.sources.every(source => source.checked <= date && date < source.expires &&
    !holds.has(source.id) && (!candidates || matchReviewedPassage(source, candidates)))
  const edition = available ? id : 'generic'
  return structuredClone({ edition, ...editions[edition] })
}
