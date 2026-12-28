// The only offices an answer may name. A phone number is here only if the office's own site printed it
// when checked on 2026-12-25 (1546 and 191 were already published on this site or are the national number).
export const places = {
  police: { name: 'สถานีตำรวจในท้องที่ที่เกิดเหตุ' },
  cyberpolice: { name: 'สถานีตำรวจใกล้ตัว หรือแจ้งความออนไลน์', url: 'https://www.thaipoliceonline.go.th/' },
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

// Shown above everything else, before any law.
export const dangers = {
  violence: [{ phone: '191', text: 'กำลังถูกทำร้ายหรือถูกขู่ โทรหาตำรวจ' }, { phone: '1300', text: 'ต้องการที่ปลอดภัยหรือคนช่วย' }],
  scam: [{ phone: '1441', text: 'เพิ่งโอนเงินให้มิจฉาชีพ โทรให้ระงับเงิน' }],
  // Printed on 1323alltime.camri.go.th, linked from the Department of Mental Health's own site, checked 2026-12-29.
  despair: [{ phone: '1323', text: 'ไม่ไหวแล้ว หรือไม่อยากมีชีวิตอยู่ โทรคุยกับสายด่วนสุขภาพจิต' }],
  injury: [{ phone: '1669', text: 'มีคนเจ็บ โทรเรียกรถพยาบาล' }],
}
