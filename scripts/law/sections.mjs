// The database appends transitional sections of every amending act after the act itself, reusing the same
// numbers. Only the longest ascending run is the act; reading by label alone returns the wrong section.
export function mainSections(lawSections) {
  let best = [], run = [], previous = 0
  for (const section of [...lawSections].sort((a, b) => a.sectionSeq - b.sectionSeq)) {
    const match = /^มาตรา\s*(\d+)/u.exec(section.sectionLabel ?? '')
    if (!match) continue
    if (+match[1] < previous) run = []
    previous = +match[1]
    run.push(section)
    if (run.length > best.length) best = run
  }
  const sections = new Map()
  for (const { sectionLabel, sectionContent } of best) {
    const number = sectionLabel.replace(/^มาตรา\s*/u, '').trim()
    if (sections.has(number)) throw Error(`Repeated section ${number}`)
    sections.set(number, plainText(sectionContent))
  }
  return sections
}

const entities = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', shy: '', hellip: '…' }
export function plainText(html) {
  const text = html.replace(/<br\s*\/?>|<\/(?:p|div|li|tr)>/giu, '\n').replace(/<[^>]*>/gu, '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/giu, (all, dec, hex, name) => {
      if (dec || hex) return String.fromCodePoint(parseInt(dec ?? hex, dec ? 10 : 16))
      if (!(name in entities)) throw Error(`Unknown entity ${all}`)
      return entities[name]
    })
  return text.split('\n').map((line) => line.replace(/[\s\u00a0\u200b]+/gu, ' ').trim()).filter(Boolean).join('\n')
}
