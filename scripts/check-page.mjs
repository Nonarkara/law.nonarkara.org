// The boarding-pass law, measured on the rendered page (adapted from axiom/.qa/hierarchy-check.mjs).
// First screen: every ranked answer is visible, sizes follow rank, nothing unranked is louder.
// Whole page: no sideways scroll, at most three text sizes, every control at least 44px tall, one Dr Non per screen.
//
//   node scripts/check-page.mjs <playwright entry> <browser> <base> [--shots dir] [--inject css] [--routes /,/a/x]
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const [entry, executablePath, base, ...rest] = process.argv.slice(2)
const option = (name) => { const i = rest.indexOf(`--${name}`); return i < 0 ? undefined : rest[i + 1] }
const { chromium } = await import(pathToFileURL(entry))
const shots = option('shots'), inject = option('inject')
if (shots) mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ executablePath })
const routes = option('routes')?.split(',') ?? await (async () => {
  const page = await browser.newPage()
  await page.goto(base)
  const links = await page.$$eval('.ready a, .stories a', (all) => all.map((a) => a.getAttribute('href')))
  await page.close()
  return ['/', ...links]
})()

const measure = (wantRanks) => {
  const out = [], vh = innerHeight
  const visible = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && el.checkVisibility() }
  const words = (root) => { const found = []; const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const p = walk.currentNode.parentElement; if (walk.currentNode.textContent.trim() && !p.closest('script,style,option') && visible(p)) found.push([p, parseFloat(getComputedStyle(p).fontSize), walk.currentNode.textContent.trim().slice(0, 30)]) } return found }
  if (document.documentElement.scrollWidth > innerWidth) out.push(`scrolls sideways by ${document.documentElement.scrollWidth - innerWidth}px`)
  const sizes = new Set(words(document.body).map(([, size]) => size))
  if (sizes.size > 3) out.push(`${sizes.size} text sizes: ${[...sizes]}`)
  for (const el of document.querySelectorAll('a,button,summary,input,textarea')) if (visible(el) && !el.matches('.offices > p a, details p a') && el.getBoundingClientRect().height < 43.5) out.push(`control ${Math.round(el.getBoundingClientRect().height)}px tall: ${el.textContent.trim().slice(0, 24)}`)
  const heads = [...document.querySelectorAll('img')].filter(visible).map((el) => el.getBoundingClientRect().top)
  if (heads.some((a, i) => heads.some((b, j) => j > i && Math.abs(a - b) < vh))) out.push('two drawings on one screen')
  const scopes = [...document.querySelectorAll('[data-hierarchy]')].filter(visible)
  if (!scopes.length) out.push('no ranking written down')
  for (const scope of scopes) {
    const ranked = [...scope.querySelectorAll('[data-rank]')].filter(visible).map((el) => ({ rank: +el.dataset.rank, size: Math.max(0, ...words(el).map(([, s]) => s)), box: el.getBoundingClientRect(), text: el.textContent.trim().slice(0, 24) })).sort((a, b) => a.rank - b.rank)
    if (ranked[0]?.rank !== 1) out.push('no rank 1')
    for (const r of ranked) if (wantRanks && r.rank < 3 && (r.box.top < 0 || (r.rank === 1 ? r.box.bottom : r.box.top + 32) > vh)) out.push(`rank ${r.rank} is below the first screen: ${r.text}`)
    ranked.forEach((r, i) => { if (i && r.rank > ranked[i - 1].rank && r.size > ranked[i - 1].size) out.push(`rank ${r.rank} (${r.size}px) is larger than rank ${ranked[i - 1].rank} (${ranked[i - 1].size}px)`) })
    const answers = ranked.map((r) => r.size)
    for (const [el, size, text] of words(scope)) if (!el.closest('[data-rank]') && el.getBoundingClientRect().top < vh && size > Math.min(...answers)) out.push(`unranked "${text}" at ${size}px is louder than an answer (${Math.min(...answers)}px)`)
  }
  return { out, screens: +(document.documentElement.scrollHeight / vh).toFixed(1) }
}

const views = [['phone', 390, 844, 1], ['desk', 1440, 900, 1], ['small', 320, 568, 1], ['big-text', 390, 844, 2]]
const jobs = routes.flatMap((route) => views.map((view) => [route, ...view]))
const failures = [], tall = []
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let job; (job = jobs.shift());) {
    const [route, name, width, height, scale] = job
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', (e) => failures.push(`${route} ${name}: script error ${e.message}`))
    await page.goto(base + route, { waitUntil: 'load' })
    if (scale !== 1) await page.addStyleTag({ content: `:root{font-size:${scale * 100}% !important}` })
    if (inject) await page.addStyleTag({ content: inject })
    await page.evaluate(() => document.fonts.ready)
    const { out, screens } = await page.evaluate(measure, name === 'phone' || name === 'desk')
    failures.push(...new Set(out.map((line) => `${route} ${name}: ${line}`)))
    if (name === 'phone') tall.push([screens, route])
    if (shots) await page.screenshot({ path: `${shots}/${name}${route === '/' ? '-home' : route.replaceAll('/', '-')}.png`, fullPage: true })
    await page.close()
  }
}))
await browser.close()
console.log(`${routes.length} pages × ${views.length} views. Tallest on a phone: ${tall.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([s, r]) => `${r} ${s} screens`).join(', ')}`)
if (failures.length) { console.log(`FAIL ${failures.length}\n  ${failures.slice(0, 60).join('\n  ')}`); process.exit(1) }
console.log('PASS')
