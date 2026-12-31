// The only offices an answer may name. A phone number is here only if the office's own site printed it
// when checked on 2026-12-25 (1546 and 191 were already published on this site or are the national number).
export const places = {
  police: { name: 'สถานีตำรวจในท้องที่ที่เกิดเหตุ' },
  cyberpolice: { name: 'สถานีตำรวจใกล้ตัว หรือแจ้งความออนไลน์', url: 'https://www.thaipoliceonline.go.th/' },
  hospital: { name: 'โรงพยาบาลที่ใกล้ที่สุด', phone: '1669' },
  bank: { name: 'ธนาคารของคุณ หรือศูนย์ AOC', phone: '1441', url: 'https://www.aoc1441.com/' },
  labour: { name: 'พนักงานตรวจแรงงาน กรมสวัสดิการและคุ้มครองแรงงาน', phone: '1546', url: 'https://eservice.labour.go.th/eservice/' },
  labourcourt: { name: 'ศาลแรงงาน', url: 'https://www.coj.go.th/' },
  sso: { name: 'สำนักงานประกันสังคม', phone: '1506', url: 'https://www.sso.go.th/' },
  consumer: { name: 'สคบ.', phone: '1166', url: 'https://complaint.ocpb.go.th/' },
  court: { name: 'ศาลในพื้นที่', url: 'https://www.coj.go.th/' },
  familycourt: { name: 'ศาลเยาวชนและครอบครัว', url: 'https://www.coj.go.th/' },
  district: { name: 'ที่ว่าการอำเภอ หรือสำนักงานเขต', url: 'https://www.dopa.go.th/' },
  debt: { name: 'ที่ว่าการอำเภอ หรือสถานีตำรวจ' },
  local: { name: 'เทศบาล อบต. หรือสำนักงานเขต' },
  land: { name: 'สำนักงานที่ดิน', url: 'https://www.dol.go.th/' },
  roadvictim: { name: 'บริษัทกลางคุ้มครองผู้ประสบภัยจากรถ', phone: '1791', url: 'https://www.rvp.co.th/' },
  insurance: { name: 'สำนักงาน คปภ. ที่กำกับบริษัทประกัน', url: 'https://www.oic.or.th/' },
  information: { name: 'สำนักงานคณะกรรมการข้อมูลข่าวสารของราชการ', url: 'https://www.oic.go.th/' },
  privacy: { name: 'สำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล', phone: '02 111 8800', url: 'https://www.pdpc.or.th/' },
  social: { name: 'ศูนย์ช่วยเหลือสังคม', phone: '1300', url: 'https://1300thailand.m-society.go.th/' },
  lawyer: { name: 'สภาทนายความ', phone: '1167', url: 'https://www.lawyerscouncil.or.th/' },
  justice: { name: 'สำนักงานยุติธรรมจังหวัด', phone: '1111 กด 77', url: 'https://www.moj.go.th/' },
}

// A live answer is put together from the lines below. The AI picks them by id and words none of them.
// [the largest line on the page, the offices it may point to: any if empty, the first if the AI picks another]
export const actions = {
  write: ['ทวงเป็นข้อความ แล้วเก็บหลักฐานไว้'],
  talk: ['คุยตกลงกันก่อน แล้วเขียนเป็นหนังสือ'],
  evidence: ['เก็บหลักฐานไว้ก่อน แล้วขอคำแนะนำ'],
  complain: ['รวมหลักฐาน แล้วยื่นเรื่องร้องเรียน'],
  report: ['เก็บหลักฐาน แล้วไปแจ้งความ', 'police', 'cyberpolice'],
  claim: ['เตรียมเอกสาร แล้วไปยื่นเรื่อง'],
  lawyer: ['รวมเอกสาร แล้วปรึกษาทนาย', 'lawyer', 'justice'],
  court: ['ไปศาลตามวันนัดในหมาย และหาทนายทันที', 'justice', 'lawyer'],
  nosign: ['อย่าเพิ่งเซ็นอะไร ขอคำแนะนำก่อน'],
  rights: ['ขอพบทนาย และยังไม่ต้องให้การ', 'lawyer'],
  check: ['เช็กหนังสือทวงกับสัญญาก่อน'],
  bank: ['โทรหาธนาคารเดี๋ยวนี้ ขอให้ระงับเงิน', 'bank'],
  safe: ['อยู่ในที่ปลอดภัยก่อน แล้วโทรแจ้งตำรวจ', 'police'],
  medic: ['โทรเรียกรถพยาบาลเดี๋ยวนี้', 'hospital'],
  ask: ['ถามเจ้าหน้าที่ก่อนตัดสินใจ'],
}
// In danger, only these first steps are offered, and the first replaces any other.
export const steps = { injury: ['medic'], violence: ['safe'], scam: ['bank', 'report'] }

export const papers = {
  id: 'บัตรประชาชน',
  contract: 'สัญญาหรือข้อตกลงที่เขียนไว้',
  chat: 'แชตหรือข้อความที่คุยกัน',
  photos: 'รูปหรือคลิปของเรื่องที่เกิด',
  receipts: 'ใบเสร็จหรือคำสั่งซื้อ',
  payment: 'สลิปโอนเงิน',
  salary: 'สลิปเงินเดือน',
  hours: 'บันทึกวันและเวลาทำงาน',
  letter: 'หนังสือหรือคำสั่งที่ได้รับ',
  summons: 'หมายศาลและสำเนาคำฟ้องทุกหน้า',
  dates: 'บันทึกว่าเกิดอะไร วันไหน เวลาไหน',
  witness: 'ชื่อคนที่เห็นเหตุการณ์',
  medical: 'ใบรับรองแพทย์และใบเสร็จค่ารักษา',
  threats: 'ข้อความที่ขู่',
  account: 'ชื่อบัญชีและลิงก์ของอีกฝ่าย',
  land: 'โฉนดหรือเอกสารที่ดิน',
  marriage: 'ทะเบียนสมรส',
  birth: 'สูติบัตรของลูก',
  death: 'ใบมรณบัตร',
  will: 'พินัยกรรม ถ้ามี',
  assets: 'รายการทรัพย์สินและหนี้',
  insurance: 'กรมธรรม์ประกันภัย',
  request: 'สำเนาคำขอที่เห็นวันที่ยื่น',
}

export const asks = {
  who: 'อีกฝ่ายเป็นใคร เช่น นายจ้าง เจ้าของห้อง ร้านค้า หรือคนในบ้าน',
  what: 'เขาทำหรือบอกอะไรกับคุณ',
  when: 'เรื่องนี้เกิดขึ้นเมื่อไร',
  paper: 'มีสัญญา หนังสือ หรือแชตเรื่องนี้ไหม',
  paid: 'จ่ายเงินหรือได้รับของไปแล้วหรือยัง',
  want: 'คุณอยากให้เรื่องนี้จบแบบไหน',
}

// Shown above everything else, before any law.
export const dangers = {
  violence: [{ phone: '191', text: 'กำลังถูกทำร้ายหรือถูกขู่ โทรหาตำรวจ' }, { phone: '1300', text: 'ต้องการที่ปลอดภัยหรือคนช่วย' }],
  scam: [{ phone: '1441', text: 'เพิ่งโอนเงินให้มิจฉาชีพ โทรให้ระงับเงิน' }],
  // Printed on 1323alltime.camri.go.th, linked from the Department of Mental Health's own site, checked 2026-12-29.
  despair: [{ phone: '1323', text: 'ไม่ไหวแล้ว หรือไม่อยากมีชีวิตอยู่ โทรคุยกับสายด่วนสุขภาพจิต' }],
  injury: [{ phone: '1669', text: 'มีคนเจ็บ โทรเรียกรถพยาบาล' }],
}
