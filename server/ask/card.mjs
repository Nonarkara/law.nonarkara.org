// Turns a draft into the card a reader sees. Anything the quoted law does not support is removed here,
// whoever wrote the draft: the model, a person, or an attacker's question.
import laws from './laws.json' with { type: 'json' }
import { places, dangers } from './places.mjs'
import { arabic, figures, supported } from './figures.mjs'

const complaint = { section: 'PC96', quote: 'ภายในสามเดือนนับแต่วันที่รู้เรื่องความผิดและรู้ตัวผู้กระทำความผิด', from: 'นับจากวันที่รู้เรื่องและรู้ว่าใครทำ' }
// Offences where the complaint must be filed within PC96's limit. Leaving it out is the mistake that costs a reader the case.
const compoundable = new Set(['PC284/1', 'PC322', 'PC326', 'PC328', 'PC341', 'PC342', 'PC350', 'PC352', 'PC358', 'PC362', 'PC364', 'CCA16'])
const companions = {
  LPA17: ['LPA17/1'], LPA118: ['LPA17/1', 'LPA119', 'LPA123'], LPA70: ['LPA9', 'LPA123'], LPA76: ['LPA77', 'LPA123'], LPA10: ['LPA9', 'LPA123'], LPA57: ['LPA32', 'LPA123'],
  CCC420: ['CCC448'], CCC472: ['CCC473', 'CCC474'], CCC1516: ['CCC1529'], CCC1523: ['CCC1529'], CCC1629: ['CCC1635', 'CCC1754'],
  PC341: ['PC348'], PC352: ['PC356'], PC358: ['PC361'], PC362: ['PC366'], PC364: ['PC366'], PC326: ['PC333'], PC328: ['PC326', 'PC333'],
  WCA13: ['WCA49'], SSA78: ['SSA56'], DSA33: ['DSA36'], DVA4: ['DVA5', 'DVA7'], TCD7: ['TCD8'], OIA11: ['OIA13'], OIA15: ['OIA18'], CVPC177: ['CVPC197'], CCC653: ['CCC193/30'], CCC465: ['CCC467'], CCC406: ['CCC419'], CCC1439: ['CCC1447/1', 'CCC1447/2'],
  RVA20: ['RVA25', 'RVA27'], RVA23: ['RVA25', 'RVA27'], DCA8: ['DCA23'], DCA9: ['DCA23'], DCA11: ['DCA23'], CVPC198: ['CVPC199_จัตวา'],
}

export const sectionIndex = Object.entries(laws.acts).map(([act, { name }]) => `${name}\n${
  Object.entries(laws.sections).filter(([, s]) => s.act === act).map(([id, s]) => `${id} ${s.topic}`).join('\n')}`).join('\n\n')

export function withCompanions(ids) {
  const known = [...new Set(ids)].filter((id) => Object.hasOwn(laws.sections, id)).slice(0, 8)
  const extra = known.flatMap((id) => [...(companions[id] ?? []), ...(compoundable.has(id) ? ['PC96'] : [])])
  return [...new Set([...known, ...extra])]
}

const label = (id) => `${laws.acts[laws.sections[id].act].short} มาตรา ${laws.sections[id].number}`
export const lawText = (ids) => ids.map((id) => `[${id}] ${label(id)}\n${laws.sections[id].text}`).join('\n\n')

const squash = (text) => arabic(text).replace(/\s+/gu, '')
const clean = (text, limit) => {
  const flat = typeof text === 'string' ? text.replace(/\s+/gu, ' ').trim() : ''
  return flat && flat.length <= limit && !/[<>]|https?:|www\.|@/iu.test(flat) ? flat : ''
}

/** Text survives only if its figures and any section it names are in the sections it rests on. */
function checked(text, ids, limit) {
  const flat = clean(text, limit)
  const numbers = new Set(ids.map((id) => laws.sections[id].number))
  let ok = Boolean(flat)
  const rest = arabic(flat).replace(/(?:มาตรา|ม\.)\s*(\d+(?:\/\d+)?)/gu, (_, n) => { if (!numbers.has(n)) ok = false; return ' ' })
  return ok && supported(rest, ids.map((id) => laws.sections[id].text).join('\n')) ? flat : ''
}

function deadline(draft, ids) {
  if (!draft || !ids.includes(draft.section)) return null
  const quote = clean(draft.quote, 400), from = clean(draft.from, 120)
  if (!from || figures(from).pairs.size || /\d/.test(arabic(from)) || squash(quote).length < 8 || !squash(laws.sections[draft.section].text).includes(squash(quote))) return null
  const spans = [...figures(quote).pairs].map((p) => p.split('|')).filter(([, u]) => ['ชั่วโมง', 'วัน', 'เดือน', 'ปี'].includes(u))
  if (spans.length !== 1) return null
  return { count: Number(spans[0][0]), unit: spans[0][1], from, section: draft.section, quote }
}

export function buildCard(draft, loaded) {
  const allowed = loaded.filter((id) => Object.hasOwn(laws.sections, id))
  const place = Object.hasOwn(places, draft.place) ? places[draft.place] : places.justice
  const why = (draft.why ?? []).filter((w) => allowed.includes(w.section)).map((w) => ({ text: checked(w.text, [w.section], 260), section: w.section })).filter((w) => w.text).slice(0, 3)
  const cited = [...new Set(why.map((w) => w.section))]
  const due = deadline(draft.deadline, allowed) ?? (cited.some((id) => compoundable.has(id)) ? deadline(complaint, ['PC96']) : null)
  if (due && !cited.includes(due.section)) cited.push(due.section)
  const list = (items, limit) => (items ?? []).map((item) => checked(item, allowed, limit)).filter(Boolean)
  return {
    kind: 'answer',
    danger: Object.hasOwn(dangers, draft.danger) ? dangers[draft.danger] : [],
    // A card with no law left under it still sends the reader somewhere, and says nothing more.
    action: (why.length && checked(draft.action, allowed, 90)) || `ติดต่อ${place.name}`,
    place,
    deadline: due,
    bring: list(draft.bring, 120).slice(0, 4),
    why,
    changes: list(draft.changes, 220).slice(0, 3),
    laws: cited.map((id) => {
      const { act, text } = laws.sections[id]
      return { id, label: label(id), act: laws.acts[act].name, text: text.replace(/^มาตรา\s*\S+\s*/u, ''), url: laws.acts[act].url, checked: laws.acts[act].checked }
    }),
  }
}
