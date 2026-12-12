const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const nonempty = value => typeof value === 'string' && value.trim().length > 0
const paths = new Map([
  ['opdc-wages-service', 'https://www.opdc.go.th/vdo-channel/e-service_labor/'],
  ['oic-records-guidance', 'https://www.oic.go.th/content/cmt_gov.html'],
])

const claimSources = new Map([
  ['wage-portal', 'opdc-wages-service'],
  ['records-intake', 'oic-records-guidance'],
])

export function bangkokDate(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

function validChoices(choices) {
  if (!Array.isArray(choices) || choices.length !== 2) return false
  if (!choices.every(choice => nonempty(choice?.label) && nonempty(choice?.feedback))) return false
  return choices[0].label !== choices[1].label && choices[0].feedback !== choices[1].feedback
}

export function validAnswer(answer, today = bangkokDate()) {
  if (!answer || !['answer', 'clarify', 'abstain'].includes(answer.kind) ||
      !nonempty(answer.summary) || !nonempty(answer.action) ||
      !Array.isArray(answer.claims) || !Array.isArray(answer.sources)) return false
  if (answer.practice && (!nonempty(answer.practice.prompt) || !validChoices(answer.practice.choices))) return false
  if (answer.followup && (answer.kind !== 'clarify' || !validChoices(answer.followup))) return false
  if (answer.kind !== 'answer') return !answer.claims.length && !answer.sources.length
  if (!answer.claims.length || !answer.sources.length || !nonempty(answer.limits)) return false

  const ids = new Set()
  for (const source of answer.sources) {
    if (!source || !paths.has(source.id) || paths.get(source.id) !== source.url || ids.has(source.id) ||
        !nonempty(source.title) || !nonempty(source.kind) || !nonempty(source.excerpt) ||
        !validDate(source.checked) || !validDate(source.expires) ||
        source.checked > today || today >= source.expires) return false
    ids.add(source.id)
  }
  const used = new Set()
  for (const claim of answer.claims) {
    const source = claimSources.get(claim?.id)
    if (!source || !nonempty(claim.text) || !Array.isArray(claim.sourceIds) ||
        claim.sourceIds.length !== 1 || claim.sourceIds[0] !== source || !ids.has(source)) return false
    used.add(source)
  }
  return used.size === ids.size
}
