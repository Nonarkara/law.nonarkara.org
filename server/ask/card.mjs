// Turns a draft into the card a reader sees. Anything the quoted law does not support is removed here,
// whoever wrote the draft: the model, a person, or an attacker's question.
import acts from './laws.json' with { type: 'json' }
import notices from './notices.json' with { type: 'json' }
import { limits } from './limits.mjs'
import { actions, dangers, papers, places, steps } from './places.mjs'
import { arabic, figures, supported } from './figures.mjs'

// Notices are copied by hand from the Royal Gazette: the Council of State database that laws.json is built from does not hold them.
const laws = { acts: { ...acts.acts, ...notices.acts }, sections: { ...acts.sections, ...notices.sections } }

// Offences where the complaint must be filed within PC96's limit. Leaving it out is the mistake that costs a reader the case.
const compoundable = new Set(['PC278', 'PC284/1', 'PC309', 'PC322', 'PC326', 'PC328', 'PC341', 'PC342', 'PC350', 'PC352', 'PC358', 'PC362', 'PC364', 'CCA16'])
const companions = {
  LPA17: ['LPA17/1'], LPA118: ['LPA17/1', 'LPA119', 'LPA123'], LPA70: ['LPA9', 'LPA123'], LPA76: ['LPA77', 'LPA123'], LPA10: ['LPA9', 'LPA123'], LPA57: ['LPA32', 'LPA123'],
  CCC420: ['CCC448'], CCC472: ['CCC473', 'CCC474'], CCC1516: ['CCC1529'], CCC1523: ['CCC1529'], CCC1382: ['CCC1299', 'CCC1300'], CCC1629: ['CCC1630', 'CCC1633', 'CCC1635', 'CCC1625', 'CCC1533', 'CCC1748', 'CCC1754'], CCC1635: ['CCC1625', 'CCC1533', 'CCC1754'], CCC1748: ['CCC1754', 'CCC1300'], CCC1713: ['CCC1754'],
  CCC503: ['CCC504'], CCC587: ['CCC601'], CCC616: ['CCC623', 'CCC624'], CCC624: ['CCC616', 'CCC623'], CCC772: ['CCC623', 'CCC665', 'CCC671'], CCC640: ['CCC420', 'CCC643', 'CCC644', 'CCC649'], CCC643: ['CCC420', 'CCC644', 'CCC649'], CCC644: ['CCC420', 'CCC643', 'CCC649'], CCC665: ['CCC671'], CCC674: ['CCC675', 'CCC676', 'CCC678'], CCC675: ['CCC676', 'CCC678'], CCC1476: ['CCC1480'], CCC1646: ['CCC1653', 'CCC1654', 'CCC1704', 'CCC1705', 'CCC1708', 'CCC1709', 'CCC1710', 'CCC1754'], CCC1654: ['CCC1704', 'CCC1710', 'CCC1754'], CCC1708: ['CCC1704', 'CCC1710', 'CCC1754'], CCC1709: ['CCC1704', 'CCC1710', 'CCC1754'], CCC1704: ['CCC1654', 'CCC1710', 'CCC1754'], CCC1630: ['CCC1629', 'CCC1754'], CCC1633: ['CCC1629', 'CCC1630', 'CCC1754'], CCC1653: ['CCC1654', 'CCC1704', 'CCC1705', 'CCC1710'], CCC1656: ['CCC1654', 'CCC1704', 'CCC1705', 'CCC1710'], CCC1657: ['CCC1704', 'CCC1710'],
  PC341: ['PC348'], PC352: ['PC356'], PC358: ['PC59', 'PC361'], PC362: ['PC366'], PC364: ['PC366'], PC326: ['PC333'], PC328: ['PC326', 'PC333'],
  WCA13: ['WCA49'], SSA78: ['SSA56'], DSA33: ['DSA36'], DVA4: ['DVA5', 'DVA7'], TCD7: ['TCD8'], OIA11: ['OIA13'], OIA15: ['OIA18'], CVPC177: ['CVPC197'], CCC653: ['CCC193/30'], CCC465: ['CCC467'], CCC406: ['CCC419'], CCC1439: ['CCC1447/1', 'CCC1447/2'], CCC1437: ['CCC1439', 'CCC1447/1', 'CCC1447/2'], CCC1440: ['CCC1447/1'],
  RVA20: ['RVA25', 'RVA27'], RVA23: ['RVA25', 'RVA27'], DCA8: ['DCA3', 'DCA23'], DCA9: ['DCA3', 'DCA23'], DCA11: ['DCA3', 'DCA23'], CVPC198: ['CVPC199_จัตวา'],
}

export const sectionIndex = Object.entries(laws.acts).map(([act, { name }]) => `${name}\n${
  Object.entries(laws.sections).filter(([, s]) => s.act === act).map(([id, s]) => `${id} ${s.topic}`).join('\n')}`).join('\n\n')

export function withCompanions(ids) {
  const known = [...new Set(ids)].filter((id) => Object.hasOwn(laws.sections, id)).slice(0, 8)
  const extra = known.flatMap((id) => [...(companions[id] ?? []), ...(compoundable.has(id) ? ['PC96'] : [])])
  return [...new Set([...known, ...extra])]
}

const label = (id) => `${laws.acts[laws.sections[id].act].short} ${laws.acts[laws.sections[id].act].unit ?? 'มาตรา'} ${laws.sections[id].number}`
export const lawText = (ids) => ids.map((id) => `[${id}] ${label(id)}\n${laws.sections[id].text}`).join('\n\n')

const offices = [...Object.values(places).map((p) => p.name), 'สำนักงานใหญ่'].join(' ')
// "สำนักงานด้วย" is the word office and the word too, not an office called ด้วย.
const isKnown = (name, law) => (offices + law).includes(name.replace(/(?:ได้|ด้วย|ก่อน|แล้ว|ทัน|กำหนด).*$/u, ''))
const clean = (text, limit) => {
  const flat = typeof text === 'string' ? text.replace(/\p{Cf}/gu, '').replace(/\s+/gu, ' ').trim() : ''
  // No links, contacts or fees: the page has its own checked ones, and these are what a scammer would plant.
  return flat && flat.length <= limit && !/[<>@]|:\/\/|[a-z0-9-]\.[a-z]{2,}|แอด\s*(?:ไลน์|line)|ไอดีไลน์|ค่าธรรมเนียม|โทร[^ก-๙]*[\d๐-๙]/iu.test(flat) ? flat : ''
}

const lawOf = (ids) => ids.map((id) => laws.sections[id].text).join('\n')
/** Text survives only if its figures, any section it names and any office it names are in the law or on our list. */
function checkedText(text, ids, limit) {
  const flat = clean(text, limit)
  const numbers = new Set(ids.map((id) => laws.sections[id].number))
  let ok = Boolean(flat)
  const rest = arabic(flat).replace(/(?:มาตรา|ม\.)\s*(\d+(?:\/\d+)?)/gu, (_, n) => { if (!numbers.has(n)) ok = false; return ' ' })
  const law = lawOf(ids)
  for (const [name] of flat.matchAll(/(?:ศูนย์|สำนักงาน|มูลนิธิ|สมาคม|กระทรวง)[ก-๙]{0,6}/gu)) if (!isKnown(name, law)) ok = false
  return ok && supported(rest, law) ? flat : ''
}

// The "why" lines are the only words the AI writes. They hold no figure at all: a true number beside the wrong case is still wrong,
// and the reader sees the numbers in the quoted law. Nor may they name a contact, a payment to someone or a loose deadline.
// ponytail: a word list leaks. The second reading in engine.mjs is what checks the meaning.
// NFKC turns look-alike letters (ｅｖｉｌ) into plain ones, but splits ำ, which is put back.
const loose = /[a-z]|[ก-๙]{2,}\.[ก-๙]{2,}|(?:^|\s)[ก-ฮเ-ไ](?:\s[ก-ฮเ-ไ]){2}|(?<!ออน)ไลน์|เพจ|เว็บ|ดอท|ลิงก์|ลิ้งก์|คิวอาร์|สายด่วน|เบอร์|ทัก(?!ท้วง|ษะ)|แอด|เฟซ|เทเลแกรม|(?:โอน|ส่ง|วาง)เงิน.*(?:ก่อน|เจ้าหน้าที่|ตำรวจ|ทนาย)|(?:จ่าย|ชำระ)(?:เงิน)?ให้.*(?:เจ้าหน้าที่|ตำรวจ|ทนาย)|(?<!สัญญา(?:จ้าง|เช่า)?(?:ที่)?)ไม่มี(?:กำหนด|อายุความ|เวลาจำกัด)|ไม่จำกัดเวลา|ไม่หมดอายุ|(?:เมื่อไร|เมื่อไหร่|แค่ไหน)ก็ได้|ไม่ต้องรีบ|ไม่เป็นไร|(?:ชนะ|ผิด)แน่|ไม่เสียสิทธิ|ไม่ต้องไปศาล|คุณ(?:จะ|ต้อง)?ชนะ|พรุ่งนี้|มะรืน|สิ้น(?:เดือน|ปี)|(?:วัน|เดือน|ปี|สัปดาห์|อาทิตย์)(?:นี้|หน้า)|ภายใน(?!เมื่อไร|เมื่อไหร่|เวลา|กำหนด|ครอบครัว|บ้าน)|กองปราบ|ชมรม|(?:บริษัท|สำนัก|สำนักงาน)(?:ทนาย|กฎหมาย)|ศาล(?:ปกครอง|ทหาร|รัฐธรรมนูญ|ล้มละลาย|ภาษี|ทรัพย์สิน)/iu
const named = /(?:กรม(?!ธรรม์)|คณะกรรมการ|สถาบัน|องค์การ|สภา(?!พ))[ก-๙]{0,6}/gu
export function plainWords(text, law = '') {
  const flat = String(text ?? '').normalize('NFKC').replace(/\u0e4d\u0e32/gu, 'ำ').replace(/\p{Cf}/gu, '')
  return !/\p{N}/u.test(flat) && !figures(flat).values.size && !loose.test(flat) && [...String(text).matchAll(named)].every(([name]) => isKnown(name, law))
}

/** The period and the quote come from the hand-checked table. Only a person's draft may reword the starting day. */
export function deadline(id, from) {
  const [quote, start] = limits[id]
  const [[count, unit]] = [...figures(quote).pairs].map((p) => p.split('|'))
  return { count: Number(count), unit, from: from ?? start, section: id, quote }
}

// A message goes out in the reader's name, so it takes no gender, makes no threat and accuses nobody of a crime.
const voice = /ผม|ดิฉัน|ครับ|ค่ะ|นะคะ/u
const threat = /โกง|หลอกลวง|ยักยอก|ลักทรัพย์|คุก|ฟ้อง|คดี|แจ้งความ|ตำรวจ|ผิดกฎหมาย|ความผิด/u
const blank = /\{([^{}]+)\}/gu

/** `own` is true for the drafts a person writes and approves: their wording of the clock, timing and labels is kept. */
export function buildCard(draft, loaded, own = false) {
  const allowed = loaded.filter((id) => Object.hasOwn(laws.sections, id))
  const checked = (text, ids, limit) => { const flat = checkedText(text, ids, limit); return own || plainWords(flat, lawOf(ids)) ? flat : '' }
  // In danger, the first step is one of the safe ones, whatever was picked. Each step then goes only to an office that does it.
  const step = own || !Object.hasOwn(actions, draft.action) ? null : steps[draft.danger]?.includes(draft.action) === false ? steps[draft.danger][0] : draft.action
  const [words, ...theirs] = actions[step] ?? []
  const chosen = theirs.length && !theirs.includes(draft.place) ? theirs[0] : draft.place
  const place = Object.hasOwn(places, chosen) ? places[chosen] : places.justice
  const why = (draft.why ?? []).filter((w) => allowed.includes(w.section)).map((w) => ({ text: checked(w.text, [w.section], 260), section: w.section })).filter((w) => w.text).slice(0, 4)
  // `quoted` is every section the AI gave a reason from. If a reason is dropped, the reader can still open its law.
  const quoted = own ? [] : (draft.quoted ?? (draft.why ?? []).map((w) => w.section)).filter((id) => allowed.includes(id))
  const cited = [...new Set([...why.map((w) => w.section), ...quoted])]
  const pick = draft.deadline
  // With no reason left under it, the period may not fit this reader, and says so. The general ten years is then left out: it could only make them wait.
  const sure = own || why.length > 0
  let due = pick && (sure || pick.section !== 'CCC193/30') && allowed.includes(pick.section) && Object.hasOwn(limits, pick.section) ? deadline(pick.section, own ? pick.from : sure ? undefined : `ถ้ากฎหมายข้อนี้ตรงกับเรื่องของคุณ ${limits[pick.section][1]}`) : null
  // The police have their own, shorter clock. It is always shown, beside a longer one if there is one.
  // For the AI it rests on every law it was given, so a dropped reason cannot take the clock away with it.
  // It is left out only for someone who may commit the offence, not suffer it: the clock is not theirs.
  const crime = draft.victim !== false && (own ? cited : allowed).some((id) => compoundable.has(id)) && due?.section !== 'PC96' ? deadline('PC96', `ถ้าจะแจ้งความ ${limits.PC96[1]}`) : null
  // An estate has one year, whether or not the AI noticed it.
  if (!own && !due && allowed.includes('CCC1754')) due = deadline('CCC1754')
  // It is the main limit only if a reason is about the offence. Otherwise it is the small second line.
  // That line also tells someone late for the seven-day return that a year to sue remains.
  const beside = { DSA33: ['CCC504', 'ถ้าเลยเวลานี้แล้ว ยังฟ้องเรื่องของไม่ตรงตามที่บอกได้'], CCC623: ['CCC624', 'ถ้าจะฟ้องขนส่ง'], 'CCC193/30': ['CCC601', 'ถ้าจะฟ้องเรื่องงานที่ส่งแล้วชำรุด'] }[!own && due?.section]
  const second = beside && allowed.includes(beside[0]) ? deadline(beside[0], `${beside[1]} ${limits[beside[0]][1]}`) : null
  const lead = crime && !due && (own || quoted.some((id) => compoundable.has(id)))
  const police = lead ? null : crime ?? second
  if (lead) due = crime
  for (const limit of [due, police]) if (limit && !cited.includes(limit.section)) cited.push(limit.section)
  // A line that rests on a loaded section brings that section onto the page, so its figure can be read there.
  const show = (text) => {
    if (text && !checked(text, cited, 400)) {
      const id = allowed.find((id) => !cited.includes(id) && checked(text, [...cited, id], 400))
      if (!id) return ''
      cited.push(id)
    }
    return text
  }
  // Every figure in a message is in the law or is a blank. A blank's name is plain words, never a figure.
  const line = (text, free) => {
    const names = [...text.matchAll(blank)].map(([, name]) => name), bare = text.replace(blank, ' … ')
    if (/[{}]/u.test(bare) || voice.test(text) || (!free && threat.test(text)) || names.some((name) => !clean(name, 40) || figures(name).values.size)) return ''
    return show(checked(bare, allowed, 300)) && text
  }
  const sent = own && draft.message
  const message = sent && { to: checked(sent.to, allowed, 60), say: Boolean(sent.say), lines: sent.lines.map((text) => line(text, sent.say || sent.office)).filter(Boolean) }
  const list = (items, limit) => (items ?? []).map((item) => show(checked(item, allowed, limit))).filter(Boolean)
  // The largest line on the page carries no figure at all.
  // A person chose these sections for a reason, so the reader can open every one of them.
  if (own) for (const id of draft.law ?? []) if (allowed.includes(id) && !cited.includes(id)) cited.push(id)
  // In danger, under arrest or with a court paper, the written first step stands even if every reason fell.
  const action = own ? why.length && !figures(draft.action).pairs.size && show(checked(draft.action, allowed, 90)) : (why.length || steps[draft.danger] || ['court', 'rights'].includes(step)) && words
  return {
    kind: 'answer',
    danger: Object.hasOwn(dangers, draft.danger) ? dangers[draft.danger] : [],
    // A card with no law left under it still sends the reader somewhere, and says nothing more.
    action: action || `ติดต่อ${place.name}`,
    place,
    deadline: due,
    police,
    ...(own ? { when: checked(draft.when, allowed, 90), ifNot: Boolean(draft.ifNot), note: Boolean(draft.note), ...(draft.within ? { within: checked(draft.within, allowed, 30) } : {}), ...(message ? { message } : {}) } : { ...(step === 'rights' ? { when: 'ขอทันที ก่อนตอบคำถามเรื่องคดี' } : {}), ifNot: Boolean(words && why.length) && ['write', 'talk'].includes(step) }),
    // Someone in danger or under arrest is not sent to look for papers.
    bring: own ? list(draft.bring, 120).slice(0, 4) : (['violence', 'injury'].includes(draft.danger) || step === 'rights' ? [] : [...new Set(draft.bring)]).filter((id) => Object.hasOwn(papers, id)).map((id) => papers[id]).slice(0, 4),
    why,
    changes: own ? list(draft.changes, 220).slice(0, 4) : [],
    laws: cited.map((id) => {
      const { act, text } = laws.sections[id]
      return { id, label: label(id), act: laws.acts[act].name, text: text.replace(/^(?:มาตรา|ข้อ)\s*\S+\s*/u, ''), url: laws.acts[act].url, checked: laws.acts[act].checked }
    }),
  }
}
