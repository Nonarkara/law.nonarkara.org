// Builds the ready answers with the live engine's checker, and refuses any the checker would have had to correct.
import { drafts } from '../../content/answers/drafts.mjs'
import { buildCard, withCompanions } from './card.mjs'

export function readyAnswers() {
  return drafts.map(({ slug, question, lesson, ask, law, d, danger = 'none', ...rest }) => {
    const draft = { ...rest, danger, law, deadline: d && { section: d[0], from: d[1] } }
    const ids = withCompanions(law)
    const card = buildCard(draft, ids, true)
    const lost = [
      ...law.filter((id) => !ids.includes(id)).map((id) => `unknown section ${id}`),
      ...(card.action !== draft.action ? [`action: ${draft.action}`] : []),
      ...(d && (card.deadline?.section !== d[0] || card.deadline.from !== d[1]) ? [`deadline: ${d[0]}`] : []),
      ...(!d && card.deadline ? [`the law adds a time limit this draft leaves out: ${card.deadline.section}`] : []),
      ...(draft.when && card.when !== draft.when ? [`when: ${draft.when}`] : []),
      ...(!d && !draft.when ? ['says nothing about time'] : []),
      ...draft.bring.filter((x) => !card.bring.includes(x)).map((x) => `bring: ${x}`),
      ...draft.why.filter((x) => !card.why.some((y) => y.text === x.text)).map((x) => `why: ${x.text}`),
      ...draft.changes.filter((x) => !card.changes.includes(x)).map((x) => `changes: ${x}`),
      ...(draft.message && card.message.to !== draft.message.to ? [`message to: ${draft.message.to}`] : []),
      ...(draft.message?.lines ?? []).filter((x) => !card.message.lines.includes(x)).map((x) => `message: ${x}`),
    ]
    if (lost.length) throw Error(`${slug}\n  ${lost.join('\n  ')}`)
    return { slug, question, lesson, ask, card }
  })
}
