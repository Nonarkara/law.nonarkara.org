const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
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
  if (!answer || !['answer', 'clarify', 'abstain', 'next'].includes(answer.kind) ||
      !nonempty(answer.summary) || !nonempty(answer.action) ||
      !Array.isArray(answer.claims) || !Array.isArray(answer.sources)) return false
  if (answer.practice && (!nonempty(answer.practice.prompt) || !validChoices(answer.practice.choices))) return false
  if (answer.kind === 'clarify') {
    const choices = answer.followup
    if (!Array.isArray(choices) || choices.length < 2 || choices.length > 3 ||
        !choices.every(choice => nonempty(choice?.id) && nonempty(choice?.label)) ||
        new Set(choices.map(choice => choice.id)).size !== choices.length ||
        new Set(choices.map(choice => choice.label)).size !== choices.length) return false
  } else if (answer.followup) return false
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


// Review seals cover the entire authored result, including choices, destinations
// and the dates. Keep only digests in the public browser bundle.
const reviewedDigests = new Map([
  ['wage', '5dd8b925cd1ac77d13d7338ea607ea84f44ed228375f73c6aa68ccb6db3510a0'],
  ['records', '99bc96c60031f41490cf27ef9d8c2d8a6d782ae69b0b7933ba511f82bbadc725'],
  ['generic', '6f1539f5d2baf6d4ad51c0052d36f9a285921a71d50b0d0734c1fbaea377b894'],
  ['consumer', 'dce0acc36044d7fbec513a45b63cae0f8ecf06b2ea48ef529f42801ba81e2c1f'],
  ['bank', '9c63353d3d5ebec8378dc223871f74686f7070212192ab642bf64b859450246b'],
  ['wageShop', '1d85802b79ca78c5ea8806f0e2d5501e294faeb676e717954010d21b9672695d'],
  ['wageRecords', '8532ba2025c9105dce734d20aa59983d9e276ac516dad951502f991911e954fe'],
  ['wageBank', 'f36b22698cbbd1944588ca627cb7c45b9f147d1df0b3772c1368e834574efa1e'],
  ['checkPayShop', '8962b3a64095f21687cf992cc3bedc6825773219416b5a8e8059fe4cd6ca4215'],
  ['checkPayRecords', '4f5d4e83f769f65d72456705e59352f73270a07d8cdcd2e8f61a1f6ed285d433'],
  ['checkPayBank', '57dd01258ae09a1cbe4d6c0622e90c68ea5713232e57f5d8b025dc3bb248fd5b'],
  ['independentPayShop', 'e7eeea6d6333da5e41ee482c3d84cfae246040b1302a54e1b6d709aea86ac061'],
  ['independentPayRecords', 'e6ea54dcb81d218dace0d118b99737b9bc4697346f5c9f9d978b45be4c3966bc'],
  ['independentPayBank', '9f0fd60accd0647113a6303ea289ab2f9d4f46323381ee8d44971aebf33c79ac'],
  ['bankShop', 'd4a1a1b6d68deaee03908c0c6f21d23850c9497c714af45c25a8378a8cf6f162'],
  ['recordsBank', '2fbcbc58540be9d5ceafaec473d01a8f725b4f001c1091c51fdef88f5016eb4b'],
  ['recordsShop', 'a68a3e333d22674664993ecfd80464bf18bf4b771339238efa28ba92bda7de7d'],
  ['recordsExist', '5738e882f8561ebc7f1b45c725b06a31e9abc11e43b476e6a00e40c2d5e64ef1'],
  ['payRelation', '9f5155a3b91d9a62aada68a1a7fcff8db3b725b0590c20e6db4cd7e340b42fb6'],
  ['comparePay', '965eca85d039b92adb22eb575700404f67677939490647f62278bf9fe89b61e7'],
  ['payIndependently', '4a550f36dc2ef7592f60de749635349a51d0631ab1dc2bee9321547e99c18b00'],
  ['prepPay', '129c1d1fe589b1ee3275125a260d957e4b58943b11ef2d6ba06067a7660afd68'],
  ['payMatches', '4f0e3e7c9b56e512c343a1299a23e16d62d6101e77d4c655bb9c3d2d192f0762'],
  ['payDiffers', '11268c08d1ccb4d4389b205988273b27221e13f18e87cec233f925c877ef17cd'],
  ['findRecords', '5970edf829963521756cd6f5a928e847bf2baefe79af087a33ba908648319f9c'],
  ['otherDebt', '944509adbebe49e9822de6b4e8f552524a71f0e9f4c15b1dcf2e064263e313c8'],
])

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
  }
  return JSON.stringify(value)
}

export async function editionDigest(packet) {
  const bytes = new TextEncoder().encode(canonical(packet))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifiedAnswer(answer, today = bangkokDate()) {
  if (!validAnswer(answer, today) || !reviewedDigests.has(answer.edition)) return false
  return reviewedDigests.get(answer.edition) === await editionDigest(answer)
}
