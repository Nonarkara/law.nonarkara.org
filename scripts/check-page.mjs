// The boarding-pass law, measured on the rendered page (adapted from axiom/.qa/hierarchy-check.mjs).
// First screen: every ranked answer is visible, sizes follow rank, nothing unranked is louder.
// Whole page: no sideways scroll, at most three text sizes, every control at least 44px tall, one Dr Non per screen.
// Paint: the page is paper, the fields are white, one yellow surface marks where to act, nothing else is painted —
//        through any channel, at any depth, behind any disclosure, in any state the reader can put an element in.
// Faces: every glyph the reader sees comes from the shipped subset, never a platform fallback.
// Paper: printed, the page loses its chrome and its calculator and keeps everything else it showed — including the
//        text it writes for itself — with every disclosure it still carries printed open.
// Rules: every declaration in every sheet the page can reach is read as written, so a paint or a hiding mechanism
//        written for a width, a scheme, a state or a box no view samples is caught anyway. The cost is that a rule
//        is judged before it is rendered: a colour outside the six, a face other than the shipped one, an opacity
//        under a half, a clip, a delayed transition or a scale that is not a press is a defect whether or not the
//        sampled views happen to match it.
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

// `fold` opens every disclosure and measures the paint alone; `interactive` is
// set when the runner has also forced hover, focus and active on every element;
// `generated` adds the rarer generated boxes, which cost a style resolve each
// and so are measured once per route rather than in every pass. The reader sees
// the folds shut, but they are one tap away, and a red panel behind a summary is
// still a red panel.
const measure = ({ wantRanks = false, fold = false, interactive = false, generated = false, onPaper = false } = {}) => {
  const out = [], vh = innerHeight
  if (fold) for (const d of document.querySelectorAll('details')) d.open = true
  // An element that renders at zero size still paints: a shadow ring or an
  // absolutely positioned pseudo-element can cover half the page from nothing.
  const rendered = (el) => el.checkVisibility({ visibilityProperty: true })
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && rendered(el) }
  // A transform enlarges text without touching its computed font-size, so the
  // size the reader sees is the computed size times every scale from here up.
  // It is not read while the interactive states are forced: the house's own
  // `button:active{transform:scale(.97)}` is a finger on a button, not a type
  // scale, and the passes that open the folds without forcing states still see
  // a transform hidden behind a disclosure.
  const scaleCache = new Map()
  const scaleOf = (el) => {
    if (interactive) return 1
    if (scaleCache.has(el)) return scaleCache.get(el)
    let k = 1
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const t = getComputedStyle(p).transform
      if (!t || t === 'none') continue
      const m = t.match(/matrix\(([^)]+)\)/)
      if (!m) continue
      const [a, b, c, d] = m[1].split(',').map(Number)
      k *= Math.max(Math.hypot(a, b), Math.hypot(c, d))
    }
    scaleCache.set(el, k)
    return k
  }
  const words = (root) => { const found = []; const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const p = walk.currentNode.parentElement; if (walk.currentNode.textContent.trim() && !p.closest('script,style,option') && visible(p)) found.push([p, parseFloat(getComputedStyle(p).fontSize) * scaleOf(p), walk.currentNode.textContent.trim().slice(0, 30)]) } return found }
  // Everything the reader can be inside, including open shadow roots and an
  // embedded document: a query on the page alone cannot see a panel somebody
  // attached to a host element, nor a page somebody put in a frame.
  const every = []
  const collect = (root) => {
    for (const el of root.querySelectorAll('*')) {
      every.push(el)
      if (el.shadowRoot) collect(el.shadowRoot)
      if (el.tagName === 'IFRAME') { let inside; try { inside = el.contentDocument } catch { inside = null } if (inside) collect(inside) }
    }
  }
  collect(document)
  // Which elements actually carry text. The writing channels are only read where
  // there is text to write in — a checkbox inherits a colour it never paints.
  const hasText = new Set()
  for (const root of [document, ...every.map((el) => el.shadowRoot).filter(Boolean)]) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      if (!walk.currentNode.textContent.trim()) continue
      for (let p = walk.currentNode.parentElement; p; p = p.parentElement) hasText.add(p)
    }
  }
  // Paper is the page, white is the fields a reader types into, yellow is the
  // one action surface, the rules are ink and the quiet text is soft. Nothing
  // else may be painted, at any depth, through any channel, in any state the
  // reader can put an element in. `mark` is a highlight inside a quotation, not
  // a surface. With every interactive state forced, the answer rows that turn
  // yellow under the pointer are the house's own hover and are allowed.
  //
  // The first version read only background-color on visible elements. A gradient
  // wash, a glow, a pseudo-element band, a white panel, an outline, a text
  // shadow, a filter, a border image, a red word, a list-marker image, a
  // scrollbar and paint behind a closed disclosure all sailed through it.
  const paper = 'rgb(255, 253, 244)', field = 'rgb(255, 255, 255)', signal = 'rgb(244, 236, 54)', ink = 'rgb(16, 32, 64)', soft = 'rgb(70, 83, 110)', rule = 'rgb(101, 112, 132)'
  const clear = 'rgba(0, 0, 0, 0)'
  const writing = [ink, soft]
  const lines = [ink, rule]
  const lawful = (el, colour) => colour === clear
    || (colour === paper && el.matches('html, body, header'))
    || (colour === field && el.matches('textarea, input'))
    || (colour === signal && (el.matches('.do, .next, button, mark') || (interactive && el.matches('.ready a, .stories a'))))
  const nameOf = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '')
  const channels = (el, s, name, writes = true) => {
    const background = s.backgroundColor
    // Yellow on the wrong thing is the most likely way this law is broken, so it
    // gets its own sentence rather than a colour the reader has to decode.
    if (background === signal && !lawful(el, background)) out.push(`yellow on something that is not the action: ${name}`)
    else if (!lawful(el, background)) out.push(`${name} is painted ${background}`)
    if (s.backgroundImage !== 'none') out.push(`${name} carries a background image or gradient`)
    if (s.boxShadow !== 'none') out.push(`${name} casts a shadow`)
    if (s.textShadow !== 'none') out.push(`${name} casts a text shadow`)
    if (s.filter !== 'none') out.push(`${name} is filtered`)
    if (s.backdropFilter && s.backdropFilter !== 'none') out.push(`${name} blurs what is behind it`)
    if (s.borderImageSource && s.borderImageSource !== 'none') out.push(`${name} paints its border with an image`)
    if (s.clipPath && s.clipPath !== 'none') out.push(`${name} is clipped`)
    if (s.zoom && s.zoom !== '1') out.push(`${name} is zoomed to ${s.zoom}`)
    if (s.maskImage && s.maskImage !== 'none') out.push(`${name} is masked`)
    if (s.webkitMaskImage && s.webkitMaskImage !== 'none') out.push(`${name} is masked`)
    if (s.listStyleImage && s.listStyleImage !== 'none') out.push(`${name} draws a list marker image`)
    if (s.columnRuleStyle !== 'none' && s.columnRuleWidth !== '0px' && s.columnRuleColor !== clear && !lines.includes(s.columnRuleColor)) out.push(`${name} has a column rule in ${s.columnRuleColor}`)
    if (s.scrollbarColor && s.scrollbarColor !== 'auto') out.push(`${name} paints its scrollbar in ${s.scrollbarColor}`)
    if (s.outlineStyle !== 'none' && s.outlineWidth !== '0px' && s.outlineColor !== clear && !lines.includes(s.outlineColor)) out.push(`${name} has an outline in ${s.outlineColor}`)
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      if (s[`border${side}Width`] !== '0px' && s[`border${side}Color`] !== clear && !lines.includes(s[`border${side}Color`])) out.push(`${name} has a ${side.toLowerCase()} border in ${s[`border${side}Color`]}`)
    }
    // Ink and soft are the only two colours the house writes in. A third colour,
    // or a stroke, a fill or an underline that ignores the text it sits on, is
    // paint the reader sees just as clearly as a background. These are read only
    // where there is text to write in: a native checkbox inherits a colour it
    // never paints, and reading it there rejects a control that is on the law.
    if (writes) {
      if (!writing.includes(s.color)) out.push(`${name} writes in ${s.color}`)
      if (!writing.includes(s.textDecorationColor)) out.push(`${name} underlines in ${s.textDecorationColor}`)
      if (s.webkitTextFillColor && !writing.includes(s.webkitTextFillColor)) out.push(`${name} fills its text in ${s.webkitTextFillColor}`)
      if (s.webkitTextStrokeWidth && s.webkitTextStrokeWidth !== '0px') out.push(`${name} strokes its text`)
      if (s.webkitTextEmphasisColor && !writing.includes(s.webkitTextEmphasisColor)) out.push(`${name} emphasises text in ${s.webkitTextEmphasisColor}`)
    }
    // A caret belongs to a control the reader types into. A checkbox has none,
    // and reading one there rejects a control that is on the law.
    const types = 'input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel],input[type=password],input[type=number],input[type=date],input[type=time],input[type=datetime-local],input[type=month],input[type=week]'
    if (el?.matches?.(`textarea,[contenteditable],${types}`) && s.caretColor && s.caretColor !== 'auto' && !writing.includes(s.caretColor)) out.push(`${name} paints its caret in ${s.caretColor}`)
    if (s.accentColor && s.accentColor !== 'auto' && !writing.includes(s.accentColor)) out.push(`${name} paints its control in ${s.accentColor}`)
    // The house does not animate, and a paint that starts after the reader has
    // been reading for a minute is paint the gate would never see at time zero.
    if (s.animationName && s.animationName !== 'none') out.push(`${name} animates ${s.animationName}`)
  }
  const painted = []
  // The generated boxes carry the same law as the element that owns them, and
  // the ones a writer reaches for are not only ::before and ::after. Each entry
  // says whether it is resolved in every pass or only in the `generated` pass,
  // when it applies, and whether it carries text of its own.
  const blockish = /^(block|flow-root|list-item|table-cell|table-caption)/
  const pseudos = [
    ['::before', true, null, true],
    ['::after', true, null, true],
    ['::details-content', true, (el) => el.tagName === 'DETAILS', false],
    ['::marker', false, (el, s) => s.display === 'list-item', true],
    ['::placeholder', false, (el) => el.matches('[placeholder]'), true],
    // ::first-line belongs to the block that owns the line, not to the element
    // that holds the text node, so it is asked of every block that has text
    // anywhere inside it.
    ['::first-line', false, (el, s) => hasText.has(el) && blockish.test(s.display), true],
    ['::first-letter', false, (el, s) => hasText.has(el) && blockish.test(s.display), true],
    ['::selection', false, (el) => hasText.has(el), true],
  ]
  for (const el of every) {
    if (!rendered(el)) continue
    const name = nameOf(el), s = getComputedStyle(el)
    channels(el, s, name, hasText.has(el))
    for (const [pseudo, always, applies, writes] of pseudos) {
      if (!always && !generated) continue
      if (applies && !applies(el, s)) continue
      const p = getComputedStyle(el, pseudo)
      if ((pseudo === '::before' || pseudo === '::after') && (p.content === 'none' || p.content === 'normal')) continue
      if (p.content && p.content.includes('url(')) out.push(`${name}${pseudo} draws an image`)
      channels(el, p, `${name}${pseudo}`, writes)
    }
    // A drawing is a drawing whether it is an <img> or a shape someone inlined.
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') {
      if (!['none', ink, soft, rule, paper, field, signal].includes(s.fill)) out.push(`${name} is filled ${s.fill}`)
      if (!['none', ink, soft, rule, paper, field, signal].includes(s.stroke)) out.push(`${name} is stroked ${s.stroke}`)
    }
    // A canvas is paint no stylesheet can hold: the pixels are drawn, not declared.
    if (el.tagName === 'CANVAS' && visible(el)) out.push(`${name} paints pixels no rule can hold`)
    if (s.backgroundColor === signal && el.matches('.do, .next, button')) painted.push(name)
  }
  // Chrome reports a visited link with its unvisited style, and a backdrop is
  // neither an element nor ::before or ::after, so neither can be measured on
  // the page. Both are read from the rule that wrote them by the scan below.
  const neutral = ['', 'none', 'transparent', 'rgba(0, 0, 0, 0)', 'initial', 'unset', 'revert', 'auto', '0', '0px', 'inherit', 'currentcolor', 'currentColor']
  // A rule can sit inside an at-rule, inside a shadow root, in a sheet the page
  // adopted at runtime, behind an `@import`, or in a document the page embedded
  // — and a scan that only reads the top level of document.styleSheets misses
  // all five.
  const sheets = [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]
  for (const el of every) {
    if (el.tagName === 'STYLE' && el.sheet) sheets.push(el.sheet)
    if (el.shadowRoot?.adoptedStyleSheets) sheets.push(...el.shadowRoot.adoptedStyleSheets)
    if (el.tagName === 'IFRAME') {
      let inside
      try { inside = el.contentDocument } catch { inside = null }
      if (inside) sheets.push(...inside.styleSheets, ...(inside.adoptedStyleSheets ?? []))
    }
  }
  // Every rendered pass above samples one width, in one state, with one scheme.
  // A rule written for the next width, the next scheme, the next state, or a box
  // the reader only meets after a click paints just as loudly — and listing that
  // space has no end: audit 4 found 21 such rules, audit 5 found 25 more, each
  // one the next width or state out. The rules themselves are a finite list, so
  // every declaration in every sheet the page can reach is read as written and
  // held to the same law. Inline styles are not read: they cannot sit behind a
  // media query or a state, so the rendered passes already see all of them.
  const chromeParts = 'header, form, .more, #again, .count:not(.due), .count label, .jump, details.offices, .fill'
  const colourProps = new Set(['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color', 'text-decoration-color', 'caret-color', 'accent-color', 'column-rule-color', 'fill', 'stroke', 'text-emphasis-color', '-webkit-text-fill-color'])
  // A colour in a rule is held to the same law as a colour on the page: ink and
  // soft are the only two the house writes in, ink and rule the only two it
  // draws lines in, white is a field the reader types into, paper is the page,
  // and yellow is the one surface that marks where to act. Being in the palette
  // is not the same as being lawful — yellow on a visited link is still yellow
  // on something that is not the action — so the law is asked of the property
  // and, where it depends on the element, of the rule's own subject. A state is
  // stripped before the subject is resolved, because a rule written for a state
  // names an element no query returns; a pointer or focus state is the house's
  // own affordance — the answer rows turn yellow under the finger — so yellow is
  // allowed there.
  const probe = document.createElement('span')
  const asColour = (value) => { probe.style.color = ''; probe.style.color = value; return probe.style.color || null }
  const pointerState = /:(hover|active|focus|focus-visible|focus-within)\b/
  const actionSelector = /\.(do|next)\b|(^|[\s,])button\b|\bmark\b/
  const subjectOf = (selector) => {
    if (/:root\b/.test(selector)) return document.documentElement
    const bare = selector.replace(/::?[\w-]+(\([^)]*\))?/g, ' ').replace(/\s+/g, ' ').trim()
    if (!bare) return null
    try { return document.querySelector(bare) } catch { return null }
  }
  const ruleColour = (prop, value, selector) => {
    const c = asColour(value)
    if (!c || neutral.includes(c)) return null
    if (prop === 'color' || prop === 'text-decoration-color' || prop === '-webkit-text-fill-color' || prop === 'caret-color' || prop === 'accent-color' || prop === 'text-emphasis-color') {
      return writing.includes(c) ? null : `${selector} writes ${prop} in ${c}`
    }
    if (prop === 'background-color') {
      if (c === signal) return actionSelector.test(selector) || pointerState.test(selector) ? null : `yellow on something that is not the action: ${selector}`
      if (c === field) { const el = subjectOf(selector); return !el || el.matches?.('textarea, input') ? null : `${selector} writes ${prop} in ${c}` }
      if (c === paper) { const el = subjectOf(selector); return !el || el.matches?.('html, body, header') ? null : `${selector} writes ${prop} in ${c}` }
      return `${selector} writes ${prop} in ${c}`
    }
    if (prop === 'fill' || prop === 'stroke') return [ink, soft, rule, paper, field, signal].includes(c) ? null : `${selector} writes ${prop} in ${c}`
    return lines.includes(c) ? null : `${selector} writes ${prop} in ${c}`
  }
  const keyword = /^(inherit|initial|unset|revert|revert-layer)$/i
  // A value written behind `var()` is still a value. The custom properties the
  // page declares are gathered first, so `--fade:0.05` read through `opacity:
  // var(--fade)` is the same fade the reader would see.
  const custom = new Map()
  const resolve = (value) => value.replace(/var\(\s*(--[\w-]+)\s*(?:,([^)]*))?\)/g, (all, name, fallback) => custom.get(name) ?? (fallback?.trim() ?? ''))
  const scaleIn = (value) => {
    const m = value.match(/^matrix\(([^)]+)\)/)
    if (m) { const [a, b, c, d] = m[1].split(',').map(Number); return Math.max(Math.hypot(a, b), Math.hypot(c, d)) }
    const s = value.match(/^scale\(([^)]+)\)/)
    if (s) return Math.max(...s[1].split(',').map(Number))
    const x = value.match(/^scale[XY]\(([^)]+)\)/)
    if (x) return Number(x[1])
    return null
  }
  // Print may take away the chrome it takes away on purpose and nothing else. A
  // rule that removes a part print has already removed changes nothing, so it is
  // read against the page rather than in the abstract.
  const printRemoves = (selector) => {
    for (const one of selector.split(',')) {
      const part = one.trim()
      if (!part) continue
      let el
      try { el = document.querySelector(part) } catch { continue }
      if (el && !el.closest(chromeParts)) out.push(`print removes ${part}, which is not chrome`)
    }
  }
  const readRule = (selector, style, inPrint) => {
    for (let i = 0; i < style.length; i++) {
      const prop = style[i], value = resolve(style.getPropertyValue(prop).trim())
      if (!value || keyword.test(value)) continue
      if (colourProps.has(prop)) {
        for (const part of selector.split(',')) {
          const bad = ruleColour(prop, value, part.trim())
          if (bad) { out.push(bad); break }
        }
        continue
      }
      switch (prop) {
        case 'background-image': case 'border-image-source': case 'list-style-image': case 'mask-image': case '-webkit-mask-image':
          if (value !== 'none') out.push(`${selector} paints ${prop}`); break
        case 'box-shadow': case 'text-shadow': case 'filter': case 'backdrop-filter':
          if (value !== 'none') out.push(`${selector} casts ${prop}`); break
        case 'scrollbar-color': if (value !== 'auto') out.push(`${selector} paints its scrollbar`); break
        case 'opacity': if (parseFloat(value) < 0.5) out.push(`${selector} fades to ${value}`); break
        case 'content-visibility': if (value === 'hidden') out.push(`${selector} does not render its content`); break
        case 'clip-path': if (value !== 'none') out.push(`${selector} clips itself`); break
        case 'contain': if (/paint|strict|content/.test(value)) out.push(`${selector} contains its own paint`); break
        // A press is the house's own `button:active{transform:scale(.97)}`; a
        // scale that enlarges or collapses the page is a different thing.
        case 'transform': { const k = scaleIn(value); if (k !== null && (k < 0.9 || k > 1.1)) out.push(`${selector} scales to ${k}`); break }
        case 'text-indent': if (parseFloat(value) < 0) out.push(`${selector} pushes its text off the sheet`); break
        case 'content': if (value.includes('url(')) out.push(`${selector} draws an image as its content`); break
        case 'transition-delay': if (parseFloat(value) > 0) out.push(`${selector} delays a transition by ${value}`); break
        case 'animation-name': if (value !== 'none') out.push(`${selector} animates ${value}`); break
        case 'font-family': { const first = value.split(',')[0].trim().replace(/^["']|["']$/g, ''); if (first !== 'IBM Plex Sans Thai') out.push(`${selector} sets the face to ${first}`); break }
        case 'forced-color-adjust': if (value === 'none') out.push(`${selector} opts out of forced colours`); break
        case 'visibility':
          if (value !== 'hidden' && value !== 'collapse') break
          if (inPrint) printRemoves(selector); else out.push(`${selector} hides itself with visibility`)
          break
        case 'display':
          if (!inPrint || value !== 'none') break
          printRemoves(selector)
          break
      }
    }
  }
  const seen = new Set()
  const visit = (rules, inPrint = false) => {
    for (const rule of rules) {
      const selector = rule.selectorText
      if (selector && rule.style) readRule(selector, rule.style, inPrint)
      if (rule.styleSheet?.cssRules) visit(rule.styleSheet.cssRules, inPrint)
      else if (rule.cssRules) visit(rule.cssRules, inPrint || /print/i.test(rule.conditionText ?? rule.media?.mediaText ?? ''))
    }
  }
  const gatherCustom = (rules) => {
    for (const rule of rules) {
      if (rule.style) for (let i = 0; i < rule.style.length; i++) { const p = rule.style[i]; if (p.startsWith('--')) custom.set(p, rule.style.getPropertyValue(p).trim()) }
      if (rule.styleSheet?.cssRules) gatherCustom(rule.styleSheet.cssRules)
      else if (rule.cssRules) gatherCustom(rule.cssRules)
    }
  }
  const walkSheets = (fn) => {
    for (const sheet of sheets) {
      if (seen.has(sheet)) continue
      seen.add(sheet)
      let rules
      try { rules = sheet.cssRules } catch { continue }
      fn(rules)
    }
  }
  walkSheets(gatherCustom)
  seen.clear()
  walkSheets((rules) => visit(rules))
  for (const dialog of document.querySelectorAll('dialog[open]')) {
    const backdrop = getComputedStyle(dialog, '::backdrop')
    if (backdrop && backdrop.backgroundColor !== clear) channels(dialog, backdrop, `${nameOf(dialog)}::backdrop`)
  }
  // The thing to do has to be the yellow surface, and there is only one of it —
  // on screen. Print takes the yellow away on purpose, so the paper is not held
  // to it, but it is still held to every other paint law.
  if (!onPaper) for (const el of [...document.querySelectorAll('.do, .next')].filter(visible)) {
    if (getComputedStyle(el).backgroundColor !== signal) out.push(`${nameOf(el)} is the action but is not the yellow surface`)
  }
  const actions = painted
  if (actions.length > 1) out.push(`${actions.length} yellow action surfaces: ${actions.join(', ')}`)
  // A line the reader cannot see is a line that is not there: a box that clips
  // its own text away has passed every size rule and still says nothing.
  const clippedBy = (el) => {
    const r = el.getBoundingClientRect()
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const box = p.getBoundingClientRect()
      if (r.right <= box.left || r.bottom <= box.top || r.left >= box.right || r.top >= box.bottom) return nameOf(p)
    }
    return null
  }
  const allWords = () => [document.body, ...every.map((el) => el.shadowRoot).filter(Boolean)].flatMap((root) => words(root))
  for (const [el, , text] of allWords()) {
    const by = clippedBy(el)
    if (by) out.push(`"${text}" is clipped away by ${by}`)
    // …and a box that hides its own overflow has clipped its own text, which no
    // ancestor walk can see because the clipper is the element itself.
    const s = getComputedStyle(el)
    if ((s.overflowY !== 'visible' || s.overflowX !== 'visible') && el.scrollHeight > el.clientHeight + 1) out.push(`"${text}" is clipped by its own box`)
  }
  if (fold) {
    // A fourth size hidden behind a summary is still a fourth size.
    const open = new Set(allWords().map(([, size]) => size))
    if (open.size > 3) out.push(`${open.size} text sizes once the folds are open: ${[...open]}`)
    return { out, screens: 0 }
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push(`scrolls sideways by ${document.documentElement.scrollWidth - innerWidth}px`)
  const sizes = new Set(allWords().map(([, size]) => size))
  if (sizes.size > 3) out.push(`${sizes.size} text sizes: ${[...sizes]}`)
  for (const el of every.filter((el) => el.matches('a,button,summary,input,textarea,select'))) if (visible(el) && !el.matches('.offices > p a, details p a') && el.getBoundingClientRect().height < 43.5) out.push(`control ${Math.round(el.getBoundingClientRect().height)}px tall: ${el.textContent.trim().slice(0, 24)}`)
  const heads = every.filter((el) => el.matches('img, canvas') && visible(el)).map((el) => el.getBoundingClientRect().top)
  if (heads.some((a, i) => heads.some((b, j) => j > i && Math.abs(a - b) < vh))) out.push('two drawings on one screen')
  const scopes = [...document.querySelectorAll('[data-hierarchy]')].filter(visible)
  if (!scopes.length) out.push('no ranking written down')
  for (const scope of scopes) {
    const ranked = [...scope.querySelectorAll('[data-rank]')].filter(visible).map((el) => ({ rank: +el.dataset.rank, size: Math.max(0, ...words(el).map(([, s]) => s)), box: el.getBoundingClientRect(), text: el.textContent.trim().slice(0, 24) })).sort((a, b) => a.rank - b.rank)
    if (ranked[0]?.rank !== 1) out.push('no rank 1')
    for (const r of ranked) if (wantRanks && r.rank < 3 && (r.box.top < 0 || (r.rank === 1 ? r.box.bottom : r.box.top + 32) > vh)) out.push(`rank ${r.rank} is below the first screen: ${r.text}`)
    ranked.forEach((r, i) => { if (i && r.rank > ranked[i - 1].rank && r.size > ranked[i - 1].size) out.push(`rank ${r.rank} (${r.size}px) is larger than rank ${ranked[i - 1].rank} (${ranked[i - 1].size}px)`) })
  }
  // Nothing unranked may be louder than an answer, anywhere on the page — a
  // footer the reader never scrolls to is still a footer that shouts.
  const answers = scopes.flatMap((scope) => [...scope.querySelectorAll('[data-rank]')].filter(visible).map((el) => Math.max(0, ...words(el).map(([, s]) => s))))
  if (answers.length) {
    const floor = Math.min(...answers)
    for (const [el, size, text] of allWords()) if (!el.closest('[data-rank]') && size > floor) out.push(`unranked "${text}" at ${size}px is louder than an answer (${floor}px)`)
  }
  return { out, screens: +(document.documentElement.scrollHeight / vh).toFixed(1) }
}

// What the screen shows, gathered while the page is still on screen: the paper
// has to keep every line of it that print does not remove on purpose.
const keepForPaper = () => {
  const rendered = (el) => el.checkVisibility({ visibilityProperty: true })
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && rendered(el) }
  // Text the reader sees is text the paper has to keep — including text inside
  // an open shadow root, which a walk of the page's own body cannot reach.
  const roots = [document]
  const gather = (root) => { for (const el of root.querySelectorAll('*')) if (el.shadowRoot) { roots.push(el.shadowRoot); gather(el.shadowRoot) } }
  gather(document)
  const keep = []
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const owner = walk.currentNode.parentElement
      if (walk.currentNode.textContent.trim() && !owner.closest('script,style,option') && visible(owner) && !keep.includes(owner)) keep.push(owner)
    }
    for (const img of root.querySelectorAll('img')) if (visible(img) && !keep.includes(img)) keep.push(img)
    // A button written as an input carries its label in a value, which is text the
    // tree walker cannot see and the paper would lose without saying anything.
    for (const input of root.querySelectorAll('input[value], textarea')) if (visible(input) && !keep.includes(input)) keep.push(input)
  }
  // Generated text is text the tree walker cannot see: an instruction written
  // into a ::after — or into a list marker — and dropped in print has removed a
  // line from the page the reader carries, and nothing above would have said so.
  const generated = []
  for (const root of roots) {
    for (const el of root.querySelectorAll('*')) {
      if (!visible(el)) continue
      for (const pseudo of ['::before', '::after', '::marker']) {
        const content = getComputedStyle(el, pseudo).content
        if (!content || content === 'none' || content === 'normal' || content.includes('url(')) continue
        const bare = content.replace(/^["']|["']$/g, '').trim()
        if (bare) generated.push([el, pseudo, bare.slice(0, 30)])
      }
    }
  }
  window.__paperGenerated = generated
  window.__paperKeep = keep
}

// The paper has to stand on its own: no header, no form, no share button, no
// calculator, and no disclosure that prints shut — a reader who carries the page
// to an office must not be carrying a promise with its conditions shut. A
// disclosure the print stylesheet removes altogether is absent by design, not
// folded, so only the ones still on the paper are held to it.
const measurePaper = () => {
  const out = []
  const nameOf = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '')
  // Present is not the same as visible: a line can sit on the paper and still be
  // unreadable because an ancestor faded it out, because a box clipped it away,
  // or because it was pushed off the edge of the sheet.
  const hidden = (el) => {
    if (!el || el.getClientRects().length === 0 || !el.checkVisibility({ visibilityProperty: true })) return 'is not on the paper'
    // What has to reach the reader is the text, not the box: a paragraph can sit
    // on the sheet while a negative text-indent pushes every glyph off it, and a
    // box clipped to a couple of pixels still has a client rect and still passes
    // checkVisibility. So the text's own box is measured where there is text.
    const sheet = document.documentElement.getBoundingClientRect()
    let box = el.getBoundingClientRect()
    if (el.textContent?.trim()) {
      const range = document.createRange()
      range.selectNodeContents(el)
      const text = range.getBoundingClientRect()
      if (text.width || text.height) box = text
    }
    if (box.width < 4 || box.height < 4) return 'is collapsed to nothing'
    if (box.right <= sheet.left || box.bottom <= sheet.top || box.left >= sheet.right || box.top >= sheet.bottom) return 'is off the edge of the sheet'
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const s = getComputedStyle(p)
      // A third of the ink is not a line anybody can read on paper.
      if (parseFloat(s.opacity) < 0.5) return `is faded out by ${nameOf(p)}`
      if (s.clipPath && s.clipPath !== 'none') return `is clipped away by ${nameOf(p)}`
      if (s.contentVisibility === 'hidden') return `is not rendered by ${nameOf(p)}`
    }
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p)
      // `contain: paint` clips to the padding box while overflow stays visible,
      // so an overflow-only walk never sees it.
      const clips = s.overflowX !== 'visible' || s.overflowY !== 'visible' || /paint|strict|content/.test(s.contain || '')
      if (!clips) continue
      const area = p.getBoundingClientRect()
      if (box.right <= area.left || box.bottom <= area.top || box.left >= area.right || box.top >= area.bottom) return `is clipped away by ${nameOf(p)}`
    }
    return null
  }
  const shown = (el) => !hidden(el)
  // What the print stylesheet removes altogether is absent by design: the chrome,
  // the calculator, and the agency list that is a fallback under the question.
  // Only the page's own copy of each part is removed on purpose — a second
  // header, a second share row, a second form somebody wrapped content in is
  // content, and print would take it away.
  const parts = ['header', 'form', '.more', '#again', '.count:not(.due)', '.count label', '.jump', 'details.offices', '.fill']
  const gone = (el) => {
    const box = el?.closest(parts.join(','))
    if (!box) return false
    const matched = parts.filter((selector) => box.matches(selector))
    return matched.length > 0 && matched.every((selector) => box === document.querySelector(selector))
  }
  for (const [name, selector] of [['the header', 'header'], ['the question form', '#question-form'], ['the share row', '.more'], ['the date calculator', '.count'], ['the folded agency list', 'details.offices'], ['the message form', '.fill']]) {
    if (shown(document.querySelector(selector))) out.push(`${name} is on the paper`)
  }
  // Measured as geometry, not as a guess about which text counts as prose: an
  // earlier version asked whether the folded text sat outside a link, and a
  // qualification written as a link — or as a bare text node under the summary —
  // slipped through it. A disclosure that prints open is taller than its summary
  // and shows everything inside it; one whose content is hidden keeps a pixel or
  // two of box and shows nothing.
  const shut = [...document.querySelectorAll('details:not([open]):not(.law)')].filter(shown).filter((d) => {
    const summary = d.querySelector('summary')
    const gap = summary ? d.getBoundingClientRect().bottom - summary.getBoundingClientRect().bottom : 0
    const inside = [...d.querySelectorAll('*')].filter((el) => !el.closest('summary'))
    return gap < 4 || inside.some((el) => hidden(el))
  })
  if (shut.length) out.push(`${shut.length} disclosure(s) print folded away: ${shut.map((d) => d.querySelector('summary')?.textContent.trim().slice(0, 24)).join(' | ')}`)
  // …and the parts a reader carries the page for have to be on it. A print rule
  // that quietly dropped the office, the phone number, the deadline or the list
  // of what to bring would have passed the checks above, and the reader would
  // arrive at the office with a page that no longer says where, when or with what.
  for (const selector of ['.asked', '.do', '.place', '.when', '.bring', '.why', '.danger', '.next', '.opening', '.message']) {
    for (const el of document.querySelectorAll(selector)) if (!gone(el) && !shown(el)) out.push(`${selector} ${hidden(el)}: ${el.textContent.trim().slice(0, 24)}`)
  }
  for (const el of document.querySelectorAll('a[href^="tel"]')) if (!gone(el) && !shown(el)) out.push(`the phone number ${el.textContent.trim()} ${hidden(el)}`)
  // The general form of the same law, and the one that cannot be outgrown: a
  // named list of parts only knows about the parts somebody thought to name.
  // Whatever the screen showed has to reach the paper unless print removed it
  // on purpose — which catches a summary dropped from a disclosure, an agency
  // list dropped from the directory, and anything added later.
  const writing = ['rgb(16, 32, 64)', 'rgb(70, 83, 110)']
  const lost = (window.__paperKeep ?? []).filter((el) => !gone(el) && !shown(el))
  if (lost.length) out.push(`${lost.length} line(s) the screen shows and the paper drops: ${lost.slice(0, 6).map((el) => el.textContent.trim().slice(0, 24)).join(' | ')}`)
  // The same law for the text the page writes for itself.
  for (const [el, pseudo, text] of (window.__paperGenerated ?? [])) {
    if (gone(el)) continue
    const now = getComputedStyle(el, pseudo).content
    const bare = !now || now === 'none' || now === 'normal' ? '' : now.replace(/^["']|["']$/g, '').trim()
    const why = hidden(el)
    if (bare !== text) out.push(`the screen shows and the paper drops generated text: "${text}"`)
    else if (why) out.push(`generated "${text}" ${why}`)
  }
  // A line that reaches the paper in paper-coloured ink, or at no size at all, is
  // on the sheet and still unreadable.
  for (const el of (window.__paperKeep ?? []).filter(shown)) {
    const s = getComputedStyle(el)
    if (!writing.includes(s.color)) out.push(`the paper writes "${el.textContent.trim().slice(0, 24)}" in ${s.color}`)
    if (parseFloat(s.fontSize) === 0) out.push(`the paper sets "${el.textContent.trim().slice(0, 24)}" at no size`)
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push('the paper scrolls sideways')
  const answer = document.querySelector('.answer [data-rank="1"], .story [data-rank="1"]')
  if (answer && !shown(answer)) out.push('the answer is not on the paper')
  return out
}

// Four viewports carry the layout law, one carries the phone's touch media
// queries, and the rest stand in for the widths and heights a rule can be
// written for and nobody thought to open: the 1024 the design law names, the
// 1100 band either side of it, 1500, and the width an A4 sheet actually prints
// at. A paint hidden behind a media query is still paint.
const views = [['phone', 390, 844, 1], ['desk', 1440, 900, 1], ['small', 320, 568, 1], ['big-text', 390, 844, 2], ['touch', 390, 844, 1, true], ['band', 1100, 800, 1], ['msh', 1024, 768, 1], ['wide', 1500, 1000, 1], ['a4', 794, 1123, 1]]
const paperAt = new Set(['phone', 'desk', 'wide', 'a4'])
const wideEnough = new Set(['phone', 'desk', 'wide'])
const jobs = routes.flatMap((route) => views.map((view) => [route, ...view]))
const failures = [], tall = [], faces = new Map()
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let job; (job = jobs.shift());) {
    const [route, name, width, height, scale, touch] = job
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: Boolean(touch) })
    const page = await context.newPage()
    page.on('pageerror', (e) => failures.push(`${route} ${name}: script error ${e.message}`))
    await page.goto(base + route, { waitUntil: 'load' })
    if (scale !== 1) await page.addStyleTag({ content: `:root{font-size:${scale * 100}% !important}` })
    if (inject) await page.addStyleTag({ content: inject })
    // A transition is measured at its end state. Reading a colour halfway
    // through a legal fade rejects a page that is on the law, and a fade that
    // ends on an unlawful colour is still caught.
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' })
    await page.evaluate(() => document.fonts.ready)
    const { out, screens } = await page.evaluate(measure, { wantRanks: name === 'phone' || name === 'desk' })
    failures.push(...new Set(out.map((line) => `${route} ${name}: ${line}`)))
    if (name === 'phone') tall.push([screens, route])
    if (shots) await page.screenshot({ path: `${shots}/${name}${route === '/' ? '-home' : route.replaceAll('/', '-')}.png`, fullPage: true })

    // The rarer generated boxes cost a style resolve per element, so they are
    // measured in their own pass — in light, at the two widths a rule is most
    // likely to be written for.
    if (name === 'phone' || name === 'desk') {
      failures.push(...(await page.evaluate(measure, { generated: true })).out.map((line) => `${route} ${name} generated: ${line}`))
    }

    // The paper is measured at four widths, because a print rule can be written
    // for one width only — and the width that matters most is the one an A4
    // sheet actually comes out at.
    if (paperAt.has(name)) {
      await page.evaluate(keepForPaper)
      await page.emulateMedia({ media: 'print' })
      failures.push(...(await page.evaluate(measurePaper)).map((line) => `${route} ${name} paper: ${line}`))
      failures.push(...(await page.evaluate(measure, { fold: true, onPaper: true, generated: true })).out.map((line) => `${route} ${name} paper: ${line}`))
      await page.emulateMedia({ media: 'screen' })
    }

    // The deep pass: every disclosure open and every interactive state forced,
    // at every viewport. A reader sees the folds shut, but they are one tap
    // away; they see nothing until they point at it, but they will point at it;
    // and a rule written for wide screens still paints on wide screens. A
    // popover is opened the same way a reader opens it.
    await page.evaluate(() => {
      for (const d of document.querySelectorAll('details')) d.open = true
      for (const p of document.querySelectorAll('[popover]')) { try { p.showPopover() } catch { /* already open, or not connected */ } }
    })
    const deep = await page.context().newCDPSession(page)
    await deep.send('DOM.enable')
    await deep.send('CSS.enable')
    const { root: deepRoot } = await deep.send('DOM.getDocument', { depth: 0 })
    const { nodeIds: everyNode } = await deep.send('DOM.querySelectorAll', { nodeId: deepRoot.nodeId, selector: '*' })
    // A browser that cannot force these states cannot measure the paint in them,
    // so losing that ability is reported rather than quietly dropped.
    // A reader ticks a box and the page changes colour behind it, so `:checked`
    // is forced with the rest. It is a state the reader can put an element in,
    // and a rule written for it paints exactly as loudly as a hover rule.
    let forced = ['hover', 'active', 'focus', 'focus-visible', 'focus-within', 'target', 'checked']
    try {
      for (const nodeId of everyNode) await deep.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: forced })
    } catch (error) {
      failures.push(`${route} ${name} deep: the interactive states could not be forced — ${String(error.message).slice(0, 80)}`)
      forced = []
    }
    failures.push(...(await page.evaluate(measure, { fold: true, interactive: forced.length > 0 })).out.map((line) => `${route} ${name} deep: ${line}`))
    if (forced.length) for (const nodeId of everyNode) await deep.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
    await deep.detach()

    // The page opts out of dark mode, so a rule that paints for it is a rule
    // nobody asked for; reduced motion is the same kind of quiet promise. Both
    // are emulated at the wide viewports too, because a rule can be written for
    // a scheme *and* a width and only the combination is ever true.
    if (wideEnough.has(name)) {
      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
      failures.push(...(await page.evaluate(measure, { fold: true, generated: true })).out.map((line) => `${route} dark: ${line}`))
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })

      // A missing glyph silently falls back to a platform face, which is how an
      // earlier subset ended up rendering every digit and arrow in Thonburi.
      // The reader sees the disclosures closed, but the text inside them is
      // still text, so they are opened before the faces are read. Every node is
      // asked, so generated content on an element nobody listed is asked too —
      // and a font switch written for a wide screen is asked at a wide screen.
      await page.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; return document.fonts.ready })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('DOM.enable')
      await cdp.send('CSS.enable')
      const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
      const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '*' })
      const used = new Map()
      for (const nodeId of nodeIds) {
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
        for (const font of fonts) {
          const key = font.familyName + (font.isCustomFont ? '' : ' (platform fallback)')
          used.set(key, (used.get(key) ?? 0) + font.glyphCount)
        }
      }
      for (const [family, count] of used) faces.set(family, (faces.get(family) ?? 0) + count)
      const fallen = [...used].filter(([family]) => !family.startsWith('IBM Plex Sans Thai'))
      if (fallen.length) failures.push(`${route} faces: a glyph fell back to a platform face — ${JSON.stringify([...used])}`)
    }
    await context.close()
  }
}))
await browser.close()
console.log(`${routes.length} pages × ${views.length} views. Tallest on a phone: ${tall.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([s, r]) => `${r} ${s} screens`).join(', ')}`)
console.log(`Rendered faces: ${JSON.stringify([...faces])}`)
// The same sentence found at three viewports is one defect, not three.
const distinct = [...new Set(failures)]
if (distinct.length) { console.log(`FAIL ${distinct.length}\n  ${distinct.slice(0, 60).join('\n  ')}`); process.exit(1) }
console.log('PASS')
