import { bangkokDate, validAnswer } from '../../site/question-result.js'
import { editions, reviewedResult } from './catalogue.mjs'

export { evidence } from './catalogue.mjs'

const wageTopic = /(?:ค่าจ้าง|ค่าแรง|เงินเดือน|ค่าทำงาน|สลิป(?:เงิน|ค่าจ้าง|ค่าแรง)?|ค่าโอที)/u
const missingSlip = /(?:ไม่(?:มี|ได้(?:รับ)?|เจอ)|หาไม่เจอ|ร้านไม่(?:แจก|ให้|ออก))(?:(?:ใบ|เอกสาร)(?:แจ้ง|แสดง|รับ|การจ่าย)?(?:ยอด(?:เงิน)?|เงินเดือน|ค่าแรง|ค่าจ้าง)|(?:ใบ)?สลิ[ปพ]|ใบจ่าย(?:เงิน|ค่าจ้าง))|สลิ[ปพ](?:หาย|ยังไม่มา|ยังไม่มี|ไม่ได้รับ)/u
const unsafeContact = /(?:ไม่กล้า|ไม่ปลอดภัย|เสี่ยง|กลัว|ไม่สะดวก|ไม่อยาก(?:คุย|ถาม|เผชิญหน้า)|คุยเองไม่ได้).{0,40}(?:ถาม|คุย|แจ้ง|นายจ้าง|หัวหน้า|เจ้าของร้าน|โดนไล่|เอาคืน|ถูกขู่)|(?:ถาม|คุย).{0,24}(?:อาจ|กลัว|เสี่ยง).{0,16}(?:ถูกไล่|โดนไล่|เอาคืน|ไม่ปลอดภัย)/u
const employer = /(?:นายจ้าง|บริษัท|ที่ทำงาน|ร้านที่ทำงาน|ฝ่ายบุคคล)/u
const recordsTopic = /(?:ขอ(?:ดู|อ่าน)?ข้อมูลข่าวสาร|ขอ(?:ดู|อ่าน|สำเนา)?เอกสาร(?:จาก)?ราชการ|ขอข้อมูลจาก(?:หน่วยงานรัฐ|เทศบาล|อำเภอ)|ขอ(?:ดู|อ่าน|สำเนา)?เอกสารของหน่วยงาน|(?:ขอ|อยากได้|อยากดู).{0,26}(?:รายงาน|เอกสาร|ข้อมูล|บันทึก|สำเนา|ประกาศ).{0,28}(?:เทศบาล|อบต\.|หน่วยงานรัฐ|อำเภอ|สำนักงานเขต|องค์การบริหารส่วนตำบล))/u
const consumerTopic = /(?:ซื้อ(?:ของ|สินค้า|เสื้อ|โทรศัพท์|ผ่าน|ทางเน็ต|ออนไลน์|ในแอป|ในไลฟ์)|สั่ง(?:ของ|สินค้า|ออนไลน์|ทางเน็ต|เสื้อ|โทรศัพท์|ไปแล้ว|ซื้อ)|ของที่.{0,12}สั่ง|ซื้อ.{1,18}(?:ออนไลน์|ร้านไม่ส่ง)|ส่ง(?:มา|ของ)?ผิด|ซื้อ.{1,24}(?:จากร้าน|ทางเน็ต|ในแอป|เสียหาย|ตอนส่ง)|สั่ง.{1,28}(?:ทางเน็ต|ออนไลน์|ไม่ได้ของ|ได้ของเสียหาย)|ผู้ขาย|ค่าสินค้า|(?:กดสั่ง|คำสั่งซื้อ|เลขออเดอร์|ออเดอร์|ยอดสั่งซื้อ|ของมือสอง)|สินค้า|ร้านค้า|ร้านออนไลน์|ผู้บริโภค|พัสดุ|ของไม่(?:ส่ง|มา|ถึง|ตรง)|ไม่ส่งของ|ไม่ได้รับของ|ซื้อ.{1,22}(?:ไม่ส่ง|ส่งผิด|ไม่ได้รับ|ของไม่มา))/u
const otherTopic = /(?:หมายศาล|ตำรวจจับ|ทำร้าย|อาวุธ|โกง|มรดก|เช่าบ้าน|เลิกจ้าง|ค่าชดเชย|ภาษี)/u
const asksForRuling = /(?:กี่วัน|กี่ปี|กี่บาท|ต้องจ่าย|ต้องเปิดเผย|ผิดกฎหมาย|ฟ้อง|ข้อยกเว้น|ฉบับเก่า|ยกเลิก|ถูกไหม|ใช่ไหม|มาตรา(?:ที่)?(?:[๐-๙0-9]+|ไหน|ใด|อะไร)|บทบัญญัติ|ตามตัวบท|กฎหมายกำหนดให้|กฎหมายข้อ(?:ไหน|ใด|อะไร)|ตามกฎหมาย.{0,24}(?:ดอกเบี้ย|กี่|เท่าไ)|ดอกเบี้ย.{0,15}(?:ค้าง|เท่าไ|กี่|ตามกฎหมาย)|[เเ]รียกดอกเบี้ย|คิดดอกเบี้ย|ค่าชดใช้|ชด(?:ใช้|เชย).{0,18}(?:เท่าไ|จำนวน|เรียก|กี่)|ค่าเสียหาย|เป็นเงินเท่าไ|ขอคืนได้เท่าไ|มีสิทธิ(?:ได้|รับ)|(?:ได้|ต้องจ่าย|จ่ายเพิ่ม)เท่าไ(?:ร|หร่))/u
const remedyCalculation = /(?:คำนวณ|คำนวน|คิดเลข|ช่วยคิดยอด|คิดยอด|รวมยอด).{0,35}(?:เรียก|ชดเชย|ดอกเบี้ย|ต้องจ่าย|เงินเพิ่ม|ยอดที่(?:จะ|ควร)ได้)|(?:จะได้คืน|ขอเพิ่มได้|จะได้ชดเชย|ค้างคิดจาก).{0,22}(?:เท่าไร|เท่าไหร่|กี่|เป็นเงิน)|(?:ใครมีหน้าที่|มีอำนาจบังคับ|ชอบด้วยกฎหมาย|ทำแบบนี้ได้หรือไม่|มีสิทธิ์ไหม)|(?:อุทธรณ์|ยื่นฟ้อง|ขาดอายุความ).{0,44}(?:เมื่อไหร่|วันไหน|วันสุดท้าย|ทันไหม|นับจาก)/u
const asksWhere = /(?:ที่ไหน|หน่วยงาน(?:ไหน|ใด|อะไร)|ช่องทาง(?:ไหน|อะไร|ติดต่อ|ร้องเรียน)|ยื่น(?:ออนไลน์|เรื่อง|คำร้อง)|ร้องเรียน(?:ออนไลน์|อย่างไร|ยังไง|กับใคร)|ติดต่อกรม|(?:ถาม|บอก|ติดต่อ|คุยกับ|แจ้ง|ปรึกษา|หา|ร้องทุกข์กับ)ใคร|ใคร(?:รับเรื่อง|ช่วยได้|ดูแล)|มีช่องทาง|รับร้องเรียน|เว็บ(?:ไหน|อะไร)|ยื่นที่ใด|แจ้ง(?:กับ)?หน่วยงาน|ติดต่อ(?:ที่ใด|ตรงไหน)|ร้อง(?:เรียน|ทุกข์)ได้ที่|เว็บรับเรื่อง|หน่วยงานที่รับเรื่อง|กรมแรงงาน|(?:ขอ|อยากรู้)ช่องทาง)/u
const recordsProcess = /(?:เริ่ม|เขียน|ยังไง|อย่างไร|ระบุ|รายละเอียดอะไร|ข้อมูลอะไร|บอกอะไร|ใส่อะไร|ใช้คำว่าอะไร|ยื่นคำขอ|(?:บอก|ใส่|ใช้)ช่วงเวลา)/u
const paymentProblem = /(?:ยังค้าง|ติดค่า(?:แรง|จ้าง)|ค้าง(?:หนึ่ง|สอง|สาม|[0-9๐-๙])|ไม่หมด|ไม่เต็มงวด|ดูแปลก|ไม่ได้ยอดเดิม|จ่ายมาแค่|ได้นิดเดียว|น้อยลง|รับมาไม่เต็ม|ยอดขาด|ไม่ครบ|ไม่ตรง|ไม่เข้า(?:บัญชี|เลย|ไม่ได้|อยาก|ขอ|$)|ยังไม่(?:เข้า|ได้|จ่าย|โอน)|ไม่เต็ม(?:ตาม|ยอด|จำนวน)|หายไป|ไม่(?:ได้จ่าย|ได้รับ)|ขาด|เข้าไม่เท่าเดิม|ยอด.{0,5}ไม่เท่าเดิม|ได้น้อย|จ่ายน้อย|จ่ายช้า|จ่ายไม่|โอนน้อย|โอนช้า|โอนไม่|จ่ายต่ำ|ถูกหัก|หักเงิน|หักไป|ยอด.{0,10}(?:ต่าง|ลดลง|ไม่เท่ากัน)|ต่ำกว่า|น้อยกว่า|ค้าง(?:จ่าย|ค่า)|ค้างอยู่|ค้างมาหลาย|ค้างมาสอง|ตกหล่น|ยอด(?:ในสลิป)?ไม่เท่า)/u
// Two problems in one message are still two problems when the reader asks what
// to do first rather than where to go. Without this the desk abstained on the
// very questions it exists to disambiguate.
const asksToChoose = /(?:แจ้งเรื่องไหนก่อน|ทางเริ่ม|เริ่มทางไหน|เริ่มจาก|เริ่มที่|เริ่มกับ|เริ่มต้นจาก|ทำอะไรก่อน|เรื่องไหนก่อน|อันไหนก่อน|เรื่องใดก่อน|ควรเริ่ม|จะเริ่ม|ต้องเริ่ม)/u
// An existence question names the agency and the document but never uses a
// request verb, so the request-shaped topic pattern cannot see it.
const agencyDocument = /(?:เทศบาล|อบต\.|หน่วยงานรัฐ|อำเภอ|สำนักงานเขต|องค์การบริหารส่วนตำบล|หน่วยงาน).{0,30}(?:เอกสาร|รายงาน|ข้อมูล|บันทึก|สำเนา|ประกาศ)/u

function activeQuestion(question) {
  return question.normalize('NFKC').replace(/ํา/gu, 'ำ').replace(/\s+/g, '')
    .replace(/(?:ไม่ใช่(?:คำถาม|ประเด็น)?(?:เรื่อง)?|ไม่ได้ถาม(?:เรื่อง)?|ไม่ได้จะร้อง(?:เรียน)?(?:เรื่อง)?|ไม่ได้มีปัญหา(?:เรื่อง)?|ไม่เกี่ยวกับ(?:เรื่อง)?|ไม่เกี่ยวกับ(?:ปัญหา)?(?:เรื่อง)?|ไม่ได้เกี่ยวกับ(?:เรื่อง)?)(?:ค่าแรง|ค่าจ้าง|เงินเดือน|การขอข้อมูลข่าวสาร|ขอข้อมูลข่าวสาร|ขอเอกสารราชการ)/gu, '')
    .replace(/(?:มั้ย|มั๊ย)/gu, 'ไหม')
    .replace(/(?:พอ|หลังจาก|เพิ่ง|วัน)(?:ได้เงินเดือน|เงินเดือนเข้า|เงินเดือนออก)(?=.{0,24}(?:สั่ง|ซื้อ))/gu, '')
}

const slipTransferMismatch = /สลิป.{0,34}(?:ยอด|เงิน).{0,10}(?:โอน|เข้า).{0,12}(?:ขาด|ไม่ตรง|ต่างกัน)/u

function reportsWageProblem(query) {
  // Keep a payday mentioned in passing out of a complaint about a purchase.
  if (slipTransferMismatch.test(query)) return true
  return query.split(/(?:แต่|ส่วนอีกเรื่อง|อีกเรื่องคือ|แล้วก็|สั่งซื้อ|ซื้อของ|สั่งของ|ซื้อเสื้อ|ร้านส่ง)/u).some(part => {
    const topic = wageTopic.test(part) || (employer.test(part) && /(?:จ่าย|โอน|หัก)/u.test(part))
    return topic && paymentProblem.test(part)
  })
}


const bankTopic = /(?:ธนาคาร|บัตรเครดิต|บัตรเดบิต|สินเชื่อ|แอปแบงก์|สถาบันการเงิน|ตู้เอทีเอ็ม)/u
const bankIssue = /(?:ค่าธรรมเนียม|ค่าฟี|ค่ารักษาบัญชี|ค่ารายปี|ค่าบริการ|หักเงิน|หักยอด|รายการหัก|รายการบัตร|ดอกเบี้ย|ชาร์จเงิน|ตัดเงิน|ตัดบัญชี|โดนตัดยอด)/u
const consumerIssue = /(?:ของเสียหาย|เสียหาย|คนละรุ่น|ไม่ยอมส่ง|ไม่จัดส่ง|ไม่ได้รับ|ไม่ได้ของ|ไม่ส่ง|ไม่มา|ยังไม่ถึง|ยังไม่ได้|ไม่มีของมาส่ง|ยังไม่มีของ|ของเสีย|ของชำรุด|ส่ง(?:มา|ของ)?ผิด|มาไม่ตรง|ไม่ตรง|ส่งของคนละ|ของคนละ|กล่องเปล่า|ไม่ตามที่(?:ตกลง|สั่ง)|คืนเงิน|ร้องเรียน|ร้องทุกข์)/u
const recordObject = /(?:รายงาน|เอกสาร|ข้อมูล|บันทึก|สำเนา|ประกาศ|รายงานการประชุม)/u
const custodian = /(?:เทศบาล|อบต\.|หน่วยงานรัฐ|อำเภอ|สำนักงานเขต|องค์การบริหารส่วนตำบล|หน่วยงานราชการ|อบจ\.)/u

const issueBreak = /(?:แต่|ส่วนอีกเรื่อง|อีกเรื่อง(?:คือ)?|แล้วก็|อีกอย่าง|ขณะเดียวกัน|ด้วยและ|แถม|นอกจากนี้|ส่วนเรื่อง|อีกประเด็น|รวมทั้ง|กับอีกเรื่อง)/u
const bankCharge = /(?:ธนาคาร|แบงก์|บัตรเครดิต|บัตรเดบิต|ตู้เอทีเอ็ม).{0,14}(?:คิด|ตัด|หัก|ชาร์จ|เรียกเก็บ)|(?:ค่าธรรมเนียม|ค่าฟี|ค่ารักษาบัญชี|ค่ารายปี|ค่ากดเงินสด).{0,16}(?:ซ้ำ|บัตร|บัญชี|ธนาคาร)/u
const independentWageLoss = /(?:นายจ้าง|บริษัท|ที่ทำงาน|ฝ่ายบุคคล).{0,24}(?:ค้างจ่าย|ไม่จ่าย|ยังไม่โอน|จ่ายไม่ครบ|จ่ายน้อย|หักค่าแรง)|(?:ค่าจ้าง|ค่าแรง|เงินเดือน).{0,12}(?:ค้าง|ไม่เข้า|ยังไม่จ่าย|มาไม่ครบ|เข้าไม่ครบ|ได้ไม่ครบ|ขาดไป)/u

function interpret(question) {
  const query = activeQuestion(question)
    .replace(/(?:ยัง)?ไม่ได้(?:กด)?(?:สั่ง|ซื้อ)[^?]{0,18}?(?=แต่)/gu, '')
    .replace(/(?:ไม่ได้ถาม|ไม่ขอถาม|ไม่อยากรู้)ว่า.{1,65}?(?:แค่|แต่|ขอเพียง)/gu, '')
  const clauses = query.split(issueBreak)
  // A slip and the transfer it describes can be compared across “แต่” even
  // when neither half alone states a wage discrepancy.
  const payProblem = (!bankCharge.test(query) && slipTransferMismatch.test(query)) ||
    clauses.some(clause => reportsWageProblem(clause) &&
      (!bankCharge.test(clause) || independentWageLoss.test(clause)))
  const wage = payProblem || clauses.some(clause => !bankCharge.test(clause) && wageTopic.test(clause) &&
    /(?:ยื่น(?:ออนไลน์|คำร้อง)|ร้องเรียนเรื่อง|คำร้องเรื่อง|แจ้งเรื่อง|ร้องทุกข์เรื่อง)/u.test(clause))
  const records = recordsTopic.test(query) || (recordObject.test(query) && custodian.test(query) &&
    /(?:ขอ(?:ดู|อ่าน|สำเนา|ข้อมูล|เอกสาร|รายงาน)|อยากอ่าน|อยากดู|อยากได้|อยากทราบ|จะดู|ดูได้ไหม|ตามหา|หาอ่าน|หาเอกสาร|ยื่นหนังสือ|ขอให้ค้น)/u.test(query))
  const bank = clauses.some(clause => bankTopic.test(clause) && bankIssue.test(clause) &&
    (!reportsWageProblem(clause) || bankCharge.test(clause)))
  const contactRequest = !/(?:ไม่ได้จะ|ยังไม่อยาก|ไม่ขอ)(?:ร้องเรียน|ยื่นเรื่อง|แจ้งเรื่อง)/u.test(query)
  // A refund names an action. It does not identify the underlying transaction.
  const shopper = consumerTopic.test(query) && consumerIssue.test(query) &&
    (!bank || /(?:สินค้า|ร้านค้า|ร้านไม่ส่ง|ร้านออนไลน์|พัสดุ|สั่งของ|สั่งไป|ของที่.{0,12}สั่ง|ไม่ได้รับของ)/u.test(query))
  const asksWhereToGo = asksWhere.test(query) ||
    /(?:ขอ|หา|มี|ส่ง|บอก).{0,8}(?:เว็บ|เวบ|ลิงก์|เบอร์|ช่องทาง).{0,15}(?:รับ|แจ้ง|ยื่น|ร้อง|ติดต่อ|กรม)|ติดต่อที่ไหน|(?:ขอ|บอก|หา|อยากได้|อยากทราบ|ช่วยแนะนำ).{0,12}(?:ชื่อที่รับเรื่อง|ชื่อหน่วยงาน|ชื่อกรม|รายชื่อหน่วยงาน|พิกัด|เพจ|ลิง[กค์์]+|เว็?[บป]|เบอร์(?:ที่|ติดต่อ|โทร)|ฝ่ายที่รับเรื่อง)|มี(?:หน้า|เว็บ|ลิงก์).{0,12}(?:ส่ง|ยื่น|แจ้ง)เรื่อง|เข้าเว็?[บป]อะไร|(?:หา|ขอ|รู้).{0,14}(?:คนช่วย|จุดติดต่อ|พิกัด|ที่รับเรื่อง)|(?:คุย|ติดต่อ|ยื่น|แจ้ง|สอบถาม|อ่าน).{0,14}(?:จากไหน|ทางไหน|ฝั่งไหน|ช่องไหน|ตรงไหน)|(?:สายด่วน|เบอร์กรม|เว็บกรม)/u.test(query)
  const checksExistence = /(?:ไม่แน่ใจ|ไม่รู้|สงสัย|อยากรู้|อยากทราบ|จะรู้ได้ยังไง).{0,35}(?:มี|เคยทำ|ทำไว้|จัดทำ).{0,42}(?:ทำ.{0,12}ใหม่|สรุป.{0,8}ใหม่|แล้วหรือ|ไว้ไหม|มีไหม|อยู่ไหม|อยู่หรือ)/u.test(query)
    || /(?:มี.{0,22}(?:อยู่แล้ว|เก็บไว้).{0,16}(?:ไหม|หรือ)|(?:จัดทำ|ทำ|สรุป|รวบรวม).{0,8}(?:ขึ้นใหม่|ให้ใหม่)|(?:ไม่รู้|ไม่แน่ใจ)ว่ามี.{1,16}เดิมไหม)/u.test(query)
  return {
    query, wage, payProblem, records, bank, shopper,
    wantsRuling: asksForRuling.test(query) || remedyCalculation.test(query),
    wantsDestination: asksWhereToGo && contactRequest,
    needsIndependentPayCheck: missingSlip.test(query) || unsafeContact.test(query),
    wantsPayCheck: clauses.some(clause => wageTopic.test(clause) &&
      /(?:เช็ก|เช็ค|ตรวจ|เทียบ|ดูยอด|ดูสลิป|ดูอะไร|ดูตรงไหน|ดูยังไง)/u.test(clause)),
    wantsFirstStep: asksToChoose.test(query) || /(?:เริ่ม|ก่อนดี)/u.test(query),
    wantsRecordDetails: recordsProcess.test(query) || /(?:ชื่อเรื่อง|ชื่อเอกสาร|หัวเรื่อง|ช่วงปี|ช่วงเวลา).{0,16}(?:ไว้|ด้วย|ค้น|พอ|ระบุ|ยื่น)|(?:บอก|ใส่|ลง)(?:หัวเรื่อง|ชื่อโครงการ|ชื่อเรื่อง|ช่วงปี)|ในการยื่นขอ/u.test(query),
    uncertainRecord: checksExistence && (records || agencyDocument.test(query)),
    unrelated: otherTopic.test(query),
  }
}

function route(intent) {
  const { query, wage, payProblem, records, bank, shopper, wantsRuling, wantsDestination,
    wantsFirstStep, wantsRecordDetails, uncertainRecord, wantsPayCheck, needsIndependentPayCheck, unrelated } = intent
  if (wantsRuling || unrelated) return 'generic'

  const issues = [wage, records, bank, shopper].filter(Boolean).length
  if (issues === 2 && (wantsDestination || wantsFirstStep || wantsPayCheck || wantsRecordDetails)) {
    if (wage && needsIndependentPayCheck) {
      if (records) return 'independentPayRecords'
      if (bank) return 'independentPayBank'
      if (shopper) return 'independentPayShop'
    }
    if (wage && wantsPayCheck) {
      if (records) return 'checkPayRecords'
      if (bank) return 'checkPayBank'
      if (shopper) return 'checkPayShop'
    }
    if (wage && records) return 'wageRecords'
    if (wage && bank) return 'wageBank'
    if (wage && shopper) return 'wageShop'
    if (bank && shopper) return 'bankShop'
    if (records && bank) return 'recordsBank'
    if (records && shopper) return 'recordsShop'
  }
  if (issues > 1) return 'generic'

  if (bank) return 'bank'
  if (shopper) return 'consumer'
  if (wage && wantsDestination) return 'wage'
  if (payProblem) return needsIndependentPayCheck ? 'payIndependently' : 'comparePay'
  if (uncertainRecord) return 'recordsExist'
  if (records && (wantsRecordDetails || wantsDestination)) {
    return wageTopic.test(query) ? 'generic' : 'records'
  }
  if (wantsDestination &&
      /(?:ไม่ยอมจ่าย|ยังไม่จ่าย|ค้างเงิน|เงินที่คุยกันไว้|ผิดนัดจ่าย|เงินที่ตกลง|เงินที่นัดจ่าย)/u.test(query)) return 'payRelation'
  return 'generic'
}

export function selectQuestion(question, date = bangkokDate(), holds = new Set(), choice, candidates) {
  const first = route(interpret(question))
  if (choice && !editions[first].followup?.some(option => option.id === choice)) return null
  const packet = reviewedResult(choice ?? first, date, holds, candidates)
  if (!validAnswer(packet, date)) throw Error('Invalid reviewed question result')
  return packet
}
