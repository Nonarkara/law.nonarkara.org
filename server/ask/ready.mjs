// Builds the ready answers with the live engine's checker, and refuses any the checker would have had to correct.
import { drafts } from '../../content/answers/drafts.mjs'
import { buildCard, withCompanions } from './card.mjs'

export function readyAnswers() {
  return drafts.map(({ slug, question, lesson, law, d, danger = 'none', ...rest }) => {
    const draft = { ...rest, danger, deadline: d && { section: d[0], quote: d[1], from: d[2] } }
    const ids = withCompanions(law)
    const card = buildCard(draft, ids)
    const lost = [
      ...law.filter((id) => !ids.includes(id)).map((id) => `unknown section ${id}`),
      ...(card.action !== draft.action ? [`action: ${draft.action}`] : []),
      ...(d && (card.deadline?.section !== d[0] || card.deadline.from !== d[2]) ? [`deadline: ${d[1]}`] : []),
      ...(!d && card.deadline ? [`the law adds a time limit this draft leaves out: ${card.deadline.section}`] : []),
      ...draft.bring.filter((x) => !card.bring.includes(x)).map((x) => `bring: ${x}`),
      ...draft.why.filter((x) => !card.why.some((y) => y.text === x.text)).map((x) => `why: ${x.text}`),
      ...draft.changes.filter((x) => !card.changes.includes(x)).map((x) => `changes: ${x}`),
    ]
    if (lost.length) throw Error(`${slug}\n  ${lost.join('\n  ')}`)
    return { slug, question, lesson, card }
  })
}
