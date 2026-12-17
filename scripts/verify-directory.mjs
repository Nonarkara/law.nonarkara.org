import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [origin, moduleFile, browserPath] = process.argv.slice(2)
if (!origin || !moduleFile || !browserPath) {
  throw Error('Usage: node scripts/verify-directory.mjs <origin> <Playwright entry file> <Chrome executable>')
}
const home = new URL('/', origin)
assert.ok(home.protocol === 'https:' || (
  home.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(home.hostname)
), 'Supply a live HTTPS origin or a local HTTP preview')

const { chromium } = await import(pathToFileURL(resolve(moduleFile)).href)
const browser = await chromium.launch({ executablePath: browserPath })
try {
  const page = await browser.newPage({ javaScriptEnabled: false })
  page.setDefaultTimeout(8_000)

  const chrome = await page.context().newCDPSession(page)
  const setTextSize = size => chrome.send('Page.setFontSizes', { fontSizes: { standard: size } })
  const outside = []
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== home.origin) {
      outside.push(url.href)
      await route.fulfill({ contentType: 'text/plain', body: 'External destination verified' })
    } else {
      await route.continue()
    }
  })

  async function loadDirectory() {
    const response = await page.goto(home.href)
    assert.equal(response.status(), 200, 'Directory response')
    assert.equal(page.url(), home.href, 'Unexpected redirect')
    await page.evaluate(() => document.fonts.ready)
    assert.deepEqual(outside, [], 'An external resource was requested before a reader action')
  }

  for (const [width, height] of [[320, 844], [390, 844], [768, 1024], [783, 900], [784, 900], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    for (const large of [false, true]) {
      await setTextSize(large ? 32 : 16)
      await loadDirectory()
      const layout = await page.evaluate(async () => {
        const links = [...document.querySelectorAll('[data-official]')].map(link => link.getBoundingClientRect())
        const overflow = () => document.documentElement.scrollWidth > innerWidth
        const closedOverflow = overflow()
        // Every disclosure is opened before the tap targets are read: a link
        // inside a closed disclosure is still a link a reader will tap, and the
        // previous gate only ever saw the seven agency links.
        const disclosures = [...document.querySelectorAll('details')]
        for (const disclosure of disclosures) disclosure.open = true
        const openOverflow = overflow()
        const allLinks = [...document.querySelectorAll('a[href]')]
          .map(link => link.getBoundingClientRect())
          .filter(box => box.width > 0 && box.height > 0)
          .map(box => ({ height: box.height, width: box.width }))
        for (const disclosure of disclosures) disclosure.open = false
        // Every rendered pose on the page, not just the listening one. "A pose
        // for every state" is the design's central claim, so a build with
        // three broken images must not pass. The answer pose sits in a hidden
        // section until an answer arrives, so it is not counted here.
        const poses = [...document.querySelectorAll('.speaker-pose')]
          .filter(pose => pose.getBoundingClientRect().width > 0)
          .map(pose => ({
            src: pose.getAttribute('src'),
            loaded: pose.naturalWidth > 0,
            width: pose.getBoundingClientRect().width,
          }))
        // The system, measured rather than described: a floor rule that spans
        // the frame, a figure whose own ink reaches that floor, words that
        // start at the top of the band with no box at any depth, and a record
        // that starts at the frame's own left edge.
        const frame = document.querySelector('main.frame').getBoundingClientRect()

        // The art is read back from a canvas, because a box that happens to
        // sit on the floor says nothing about the drawing inside it: a re-cut
        // figure can float above the rule and every box measurement still
        // reads 0.00.
        const inkOf = async (img, visibleHeight) => {
          if (!img.naturalWidth) return null
          try { await img.decode() } catch { /* already decoded */ }
          const w = Math.max(1, Math.round(img.getBoundingClientRect().width))
          const h = Math.max(1, Math.round(img.naturalHeight * w / img.naturalWidth))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(img, 0, 0, w, h)
          const data = ctx.getImageData(0, 0, w, h).data
          const visible = Math.min(h, Math.round(visibleHeight))
          let lowest = -1
          for (let y = 0; y < visible; y++) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 128) { lowest = y; break }
            }
          }
          // The head is the widest contiguous run of ink in the top band — a run,
          // not the band's horizontal extent. The extent of that band is the
          // span of a raised arm or a pointing hand, which is a different
          // quantity in every pose: normalising it made the arms agree and left
          // the heads 24 % apart, and the gate could then no longer see a
          // head-scale break at all. Measured on the whole drawing, not the
          // visible band, so the gate and the art pipeline read the same rows.
          let head = 0
          for (let y = 0; y < Math.round(h * 0.45); y++) {
            let run = 0
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 128) {
                run += 1
                if (run > head) head = run
              } else {
                run = 0
              }
            }
          }
          const colours = new Set()
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 255) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`)
          }
          return { gap: visible - 1 - lowest, head, colours: [...colours].sort() }
        }

        const speakers = []
        for (const speaker of [...document.querySelectorAll('.speaker')]
          .filter(node => node.getBoundingClientRect().width > 0)) {
          const figure = speaker.querySelector('.speaker-figure')
          const pose = speaker.querySelector('.speaker-pose')
          const words = speaker.querySelector('.speaker-words')
          const body = speaker.parentElement.querySelector(':scope > .speaker-body')
          const box = node => node.getBoundingClientRect()
          const floorTop = box(speaker).bottom - parseFloat(getComputedStyle(speaker).borderBlockEndWidth)
          const art = await inkOf(pose, box(figure).height)

          // No box at any depth inside the words: the owner rejected the frame
          // the words never fill, and it can come back one level down.
          const boxed = []
          for (const node of [words, ...words.querySelectorAll('*')]) {
            const style = getComputedStyle(node)
            const name = node.tagName.toLowerCase()
            if (['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']
              .some(side => parseFloat(style[side]) > 0)) boxed.push(name + ': border')
            if (style.backgroundColor !== 'rgba(0, 0, 0, 0)') boxed.push(name + ': background')
            for (const pseudo of ['::before', '::after']) {
              // A pseudo-element is a box only if it paints one. A transparent
              // tone layer behind the title is not the frame the owner rejected.
              const pstyle = getComputedStyle(node, pseudo)
              if (pstyle.content === 'none') continue
              if (['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']
                .some(side => parseFloat(pstyle[side]) > 0)) boxed.push(name + pseudo + ': border')
              if (pstyle.backgroundColor !== 'rgba(0, 0, 0, 0)') boxed.push(name + pseudo + ': background')
            }
          }

          const grounds = []
          for (const node of [figure, ...figure.querySelectorAll('*')]) {
            if (getComputedStyle(node).backgroundColor !== 'rgba(0, 0, 0, 0)') {
              grounds.push(node.tagName.toLowerCase() + ': ' + getComputedStyle(node).backgroundColor)
            }
          }

          speakers.push({
            name: speaker.parentElement.className || speaker.parentElement.id,
            floorWidth: parseFloat(getComputedStyle(speaker).borderBlockEndWidth),
            figureOnFloor: +(floorTop - box(figure).bottom).toFixed(1),
            wordsOnFloor: +(floorTop - box(words).bottom).toFixed(1),
            gap: +(box(words).left - box(figure).right).toFixed(1),
            // A pose for every speaking block: the design's central claim, so a
            // block whose drawing is missing or hidden has to fail here rather
            // than in a count that a fifth lawful block would also break.
            poseLoaded: !!pose && pose.naturalWidth > 0 && box(pose).width > 0,
            // The public origin sends style-src 'self', so a ratio set as a
            // style attribute is blocked there and the figure silently stops
            // being cut — while still standing on the rule and still keeping
            // its proportions, so no other measurement can see it.
            figureRatio: getComputedStyle(figure).aspectRatio,
            // A drawing that is cut by the floor keeps its own proportions; a
            // drawing that is squashed into the box does not.
            drawingKeepsProportions: Math.abs(box(pose).height - box(pose).width * pose.naturalHeight / pose.naturalWidth) < 1,
            inkGap: art ? art.gap : null,
            headWidth: art ? art.head : null,
            poseWidth: box(pose).width,
            opaqueColours: art ? art.colours : null,
            boxed,
            grounds,
            recordAtFrame: body ? Math.round(box(body).left) === Math.round(frame.left) : null,
            floorAtFrame: Math.round(box(speaker).left) === Math.round(frame.left)
              && Math.round(box(speaker).right) === Math.round(frame.right),
          })
        }
        // The page's vocabulary is flat: no radius, shadow, gradient, filter or
        // idle animation anywhere, including on pseudo-elements. A colour-only
        // transition is lawful — the law bans transition-all, hover-scale and
        // idle animation, not every transition — so transitions are collected
        // and judged below instead of failing the page here.
        const decorated = []
        const transitions = []
        for (const node of document.querySelectorAll('*')) {
          for (const pseudo of [null, '::before', '::after']) {
            const style = getComputedStyle(node, pseudo)
            if (pseudo && style.content === 'none') continue
            const hits = []
            // The one named art layer: the halftone tone behind the hero
            // title. Everything else stays flat.
            const isTone = pseudo === '::before' && node.matches('.speaker--hero .speaker-words')
            if (parseFloat(style.borderTopLeftRadius) > 0) hits.push('radius')
            if (style.boxShadow !== 'none') hits.push('shadow')
            if (style.backgroundImage !== 'none' && !isTone) hits.push('background-image')
            if (style.filter !== 'none') hits.push('filter')
            if (style.animationName !== 'none') hits.push('animation')
            if (hits.length) decorated.push(`${node.tagName.toLowerCase()}${pseudo ?? ''}: ${hits.join(', ')}`)
            if (style.transitionDuration !== '0s') {
              transitions.push({
                name: `${node.tagName.toLowerCase()}${pseudo ?? ''}`,
                property: style.transitionProperty,
                duration: style.transitionDuration,
              })
            }
          }
        }
        // Every painted surface on the page, named. "One yellow surface marks
        // where to act" is only true if nothing else may be painted: a ground
        // behind the record is the same second-paper failure the figure had,
        // one element over, and nothing used to stop it.
        const painted = []
        for (const node of document.querySelectorAll('*')) {
          const colour = getComputedStyle(node).backgroundColor
          if (colour === 'rgba(0, 0, 0, 0)') continue
          painted.push({
            name: node.tagName.toLowerCase() + (node.id ? '#' + node.id : '')
              + (typeof node.className === 'string' && node.className.trim()
                ? '.' + node.className.trim().split(/\s+/).join('.') : ''),
            colour,
            isRoot: node === document.documentElement || node === document.body,
            isAction: node.matches('.ask-button, .answer-action, .worked-choices'),
            isControl: node.matches('textarea, input, select, button'),
          })
        }
        const reducedMotion = [...document.styleSheets].some(sheet => {
          try {
            return [...sheet.cssRules].some(rule =>
              (rule.media?.mediaText ?? rule.conditionText ?? '').includes('prefers-reduced-motion'))
          } catch {
            return false
          }
        })
        return {
          rootSize: getComputedStyle(document.documentElement).fontSize,
          frameWidth: frame.width,
          overflow: closedOverflow || openOverflow,
          // The directory's scan target has to outrank the link it belongs to,
          // or every row is one weight and the eye has nothing to land on.
          topicSize: parseFloat(getComputedStyle(document.querySelector('.sources h3')).fontSize),
          linkSize: parseFloat(getComputedStyle(document.querySelector('.sources a')).fontSize),
          // The whole reading order, measured. Four headings at one size is the
          // failure this page shipped with, so the order is asserted, not
          // assumed.
          nameSize: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),
          promiseSize: parseFloat(getComputedStyle(document.querySelector('.speaker--hero h2')).fontSize),
          // The first non-hero speaker in document order is #result-title, inside
          // the hidden result section. Measure a heading that is actually on screen.
          sectionSize: parseFloat(getComputedStyle(
            [...document.querySelectorAll('.speaker:not(.speaker--hero) h2')]
              .find(node => node.getClientRects().length > 0)).fontSize),
          topicWeight: getComputedStyle(document.querySelector('.sources h3')).fontWeight,
          linkWeight: getComputedStyle(document.querySelector('.sources a')).fontWeight,
          // The census has to see invisible paint too, or a yellow surface moved
          // onto a hidden control counts as an action the reader can never see.
          paintedVisible: [...document.querySelectorAll('*')].filter(node =>
            node.getClientRects().length > 0 && getComputedStyle(node).backgroundColor !== 'rgba(0, 0, 0, 0)'
            && node.matches('.ask-button, .answer-action, .worked-choices'))
            .map(node => node.className),
          nameBottom: document.querySelector('h1').getBoundingClientRect().bottom,
          openingBottom: document.querySelector('.speaker--hero').getBoundingClientRect().bottom,
          agencyBottom: document.querySelector('#agency-link').getBoundingClientRect().bottom,
          // A control the reader can write into, on a build that cannot send
          // what they wrote, is a dead control. The desk keeps its two working
          // links either way.
          questionsEnabled: document.body.dataset.questions === 'enabled',
          // The origin bans inline styles, so any style attribute in the shipped
          // markup is a declaration that will never apply in production.
          inlineStyles: document.querySelectorAll('[style]').length,
          deadControls: [...document.querySelectorAll('textarea, #ask')]
            .filter(node => node.getClientRects().length > 0).length,
          deskLinks: [...document.querySelectorAll('a[href="#worked-example"], #agency-link')]
            .filter(node => node.getClientRects().length > 0).length,
          pose: { loaded: document.querySelector('.listener').naturalWidth > 0, width: document.querySelector('.listener').getBoundingClientRect().width },
          poses,
          speakers,
          decorated,
          transitions,
          painted,
          reducedMotion,
          allLinks,
          exitHeight: document.querySelector('.exit').getBoundingClientRect().height,
          links: links.map(({ top, bottom, height, left }) => ({ top, bottom, height, left })),
        }
      })
      const size = `${width}×${height}${large ? ' at 200% text' : ''}`
      assert.equal(layout.rootSize, large ? '32px' : '16px', size)
      assert.equal(layout.overflow, false, `${size}: horizontal overflow`)
      assert.equal(layout.inlineStyles, 0,
        `${size}: ${layout.inlineStyles} style attribute(s) in the markup — the live origin blocks them`)
      assert.equal(layout.deskLinks, 2, `${size}: the desk lost one of its two working links`)
      // A control the reader can write into, on a build that cannot send what
      // they wrote, is a dead control. This pass runs with JavaScript disabled,
      // where the question-enabled desk degrades to exactly the static page, so
      // the assertion holds on both builds.
      assert.equal(layout.deadControls, 0,
        `${size}: ${layout.deadControls} control(s) a reader can write into on a build that cannot send them`)
      assert.ok(layout.exitHeight >= 44, `${size}: exit target below 44px`)
      assert.ok(layout.links.length >= 7 && layout.links.every(link => link.height >= 44), `${size}: source link targets`)
      const shortLinks = layout.allLinks.filter(link => link.height < 44)
      assert.deepEqual(shortLinks, [], `${size}: ${shortLinks.length} link target(s) below 44px`)
      assert.equal(layout.pose.loaded, true, `${size}: listening portrait failed to load`)
      const broken = layout.poses.filter(pose => !pose.loaded).map(pose => pose.src)
      assert.deepEqual(broken, [], `${size}: a pose failed to load: ${broken.join(', ')}`)
      assert.ok(layout.poses.length >= 4, `${size}: expected a pose on every speaking section, found ${layout.poses.length}`)
      // The opening carries the first weight, at every width and text size. At
      // 390 with 200% text the hero was 97.5px against three 104px figures
      // below it, and the share window below could not see the inversion.
      const below = layout.poses.filter(pose => !pose.src.endsWith('dr-non-listens.webp'))
      assert.ok(below.length >= 3, `${size}: expected figures below the opening, found ${below.length}`)
      const widest = below.reduce((most, pose) => Math.max(most, pose.width), 0)
      assert.ok(layout.pose.width > widest,
        `${size}: the opening figure (${layout.pose.width}px) is not the largest — a figure below it is ${widest}px`)
      // The public page has four speaking sections and four drawings, so no
      // drawing may appear twice there. The desk has a fifth slot — the answer
      // pose, which has to match the state it is answering in — so one repeat
      // is structural there and is not asserted.
      if (!layout.questionsEnabled) {
        const sources = layout.poses.map(pose => pose.src)
        assert.equal(new Set(sources).size, sources.length,
          `${size}: the same drawing appears twice on the public page: ${sources.join(', ')}`)
      }
      if (!large) {
        // There is no submit button to measure here. This gate runs with script
        // disabled, where the ask button is hidden on both builds, so the
        // assertion was either vacuous (a hidden rect is 0, and 0 <= height) or,
        // once it demanded a real rect, simply wrong: it failed the desk, whose
        // button is legitimately hidden until script runs. The question gate
        // measures the desk with script running and asserts there that the
        // field, the consent box and the submit button all fit on the first
        // screen, at both widths.
        assert.ok(layout.agencyBottom > 0 && layout.agencyBottom <= height,
          `${size}: the agency shortcut is not on the first screen`)
        // The style contract: in a scene with commissioned art the first weight
        // is the person. A figure that is a seventh of the frame beside a
        // headline twice its height is an avatar, not a person — and one that
        // takes more than three fifths of it crushes the words beside it.
        // Asserted at the authored text size only: the figure is deliberately
        // fixed in pixels so that enlarging the type makes the words grow and
        // the figure yield.
        const heroShare = layout.pose.width / layout.frameWidth
        assert.ok(heroShare >= 0.25 && heroShare <= 0.6,
          `${size}: the opening figure is ${Math.round(heroShare * 100)}% of the frame — outside 25–60%`)
      }
      if (!large && width >= 784) {
        const starts = layout.links.map(link => link.left)
        assert.ok(Math.max(...starts) - Math.min(...starts) <= 2,
          `${size}: directory links are on different columns: ${starts.join(', ')}`)
      }
      // Five levels cannot hold a 1.5x floor on a 366px phone, so the topic and
      // its link are one level and the topic outranks it by weight instead.
      assert.ok(Number(layout.topicWeight) > Number(layout.linkWeight),
        `${size}: the directory topic (weight ${layout.topicWeight}) does not outrank its link (weight ${layout.linkWeight})`)
      assert.equal(layout.topicSize, layout.linkSize,
        `${size}: the topic (${layout.topicSize}px) and its link (${layout.linkSize}px) are meant to be one level`)
      // name > promise > section > row, each a full 1.5x step, at every width
      // and every text size. An assertion of mere order passed a build
      // collapsed to 1.01x, so the ratio is asserted. An exemption for
      // enlarged text was tried and removed: it let the hero's promise fall
      // to 42px under a 48px section heading, which is the inversion the
      // floor exists to prevent.
      const order = [['name', layout.nameSize], ['promise', layout.promiseSize], ['section', layout.sectionSize], ['row', layout.linkSize]]
      for (let i = 1; i < order.length; i++) {
        const ratio = order[i - 1][1] / order[i][1]
        assert.ok(ratio >= 1.5,
          `${size}: the ${order[i - 1][0]} (${order[i - 1][1]}px) is only ${ratio.toFixed(3)}x the ${order[i][0]} (${order[i][1]}px) — the floor is 1.5x`)
      }
      // The opening may be tall at enlarged text — that is the cost of a real
      // ladder — but the reader must always be able to see what page they are
      // on without scrolling, and the opening must never become a wall.
      assert.ok(layout.nameBottom <= height,
        `${size}: the page name ends at ${Math.round(layout.nameBottom)}px, below the first screen`)
      assert.ok(layout.openingBottom <= height * 2,
        `${size}: the opening runs to ${Math.round(layout.openingBottom)}px, more than two screens`)
      // The system is the design, so it is asserted at every width and text
      // size rather than described in a comment.
      assert.ok(layout.speakers.length >= 4, `${size}: expected at least four speaking blocks, found ${layout.speakers.length}`)
      for (const speaker of layout.speakers) {
        const where = `${size} ${speaker.name}`
        assert.ok(speaker.floorWidth >= 1 && speaker.floorWidth <= 5, `${where}: the floor rule is ${speaker.floorWidth}px`)
        assert.equal(speaker.figureOnFloor, 0, `${where}: the figure does not stand on the floor`)
        assert.equal(speaker.poseLoaded, true, `${where}: the speaking block has no loaded pose`)
        assert.notEqual(speaker.figureRatio, 'auto',
          `${where}: the figure is not cut by the floor — its aspect-ratio never applied`)
        assert.equal(speaker.wordsOnFloor, 0, `${where}: the words do not stand on the floor the figure stands on`)
        assert.ok(speaker.gap >= 12 && speaker.gap <= 32, `${where}: the words are ${speaker.gap}px from the figure`)
        assert.equal(speaker.drawingKeepsProportions, true, `${where}: the drawing is squashed into its box`)
        assert.ok(speaker.inkGap !== null && speaker.inkGap <= 2,
          `${where}: the figure's ink ends ${speaker.inkGap}px above the floor — it is floating`)
        assert.deepEqual(speaker.opaqueColours, ['16,32,64'],
          `${where}: the figure is not the page's ink: ${speaker.opaqueColours?.join(' | ')}`)
        assert.deepEqual(speaker.boxed, [], `${where}: the words are in a box — ${speaker.boxed.join(', ')}`)
        assert.deepEqual(speaker.grounds, [], `${where}: something is painted behind the figure — ${speaker.grounds.join(', ')}`)
        assert.equal(speaker.floorAtFrame, true, `${where}: the floor does not span the frame`)
        assert.equal(speaker.recordAtFrame, true, `${where}: the record is not on the frame's left edge`)
      }
      // Head scale is asserted on the assets at their own size, further down.
      // It is deliberately not asserted here: at a 104px column the drawing is
      // downsampled three times over, a thin stroke lands either side of the
      // ink threshold, and a two-pixel error reads as an 11% spread. A check
      // that noisy is not evidence — the rendered guarantees are that the
      // figure keeps its proportions, is cut by its ratio, and reaches the
      // floor.
      assert.deepEqual(layout.decorated, [], `${size}: the page is decorated: ${layout.decorated.join('; ')}`)
      // A transition is lawful when it changes a colour and the page can be read
      // with motion off. Anything that sweeps every property, or that moves
      // geometry, is the hover-scale the law bans.
      const properties = transition => transition.property.split(',').map(part => part.trim())
      const sweeping = layout.transitions.filter(transition => properties(transition).includes('all'))
      assert.deepEqual(sweeping, [], `${size}: transition-all is banned: ${sweeping.map(t => t.name).join(', ')}`)
      const geometry = ['transform', 'translate', 'scale', 'width', 'height', 'margin', 'padding',
        'top', 'left', 'right', 'bottom', 'inset', 'block-size', 'inline-size',
        'max-block-size', 'min-block-size', 'max-inline-size', 'min-inline-size']
      const moving = layout.transitions.filter(transition => properties(transition).some(p => geometry.includes(p)))
      assert.deepEqual(moving, [], `${size}: a transition moves geometry: ${moving.map(t => `${t.name} ${t.property}`).join(', ')}`)
      if (layout.transitions.length) {
        assert.equal(layout.reducedMotion, true,
          `${size}: the page transitions but has no prefers-reduced-motion guard`)
      }
      // Paper is the page and the fields a reader types into; yellow is the one
      // action surface. Anything else painted is a second ground.
      const paper = 'rgb(255, 253, 244)'
      const signal = 'rgb(244, 236, 54)'
      const stray = layout.painted.filter(surface =>
        !(surface.isRoot && surface.colour === paper)
        && !(surface.isControl && surface.colour === paper)
        && !(surface.isAction && surface.colour === signal))
      assert.deepEqual(stray, [], `${size}: a surface is painted that is neither the page nor its action: ${stray.map(s => `${s.name} ${s.colour}`).join(', ')}`)
      // One yellow surface marks where to act, and it has to be one the reader
      // can actually see. Counting painted-but-hidden surfaces let a build that
      // marks nothing pass, so visibility and identity are both asserted.
      const expected = layout.questionsEnabled ? [] : ['worked-choices']
      assert.deepEqual(layout.paintedVisible, expected,
        `${size}: the visible action surface(s) are ${JSON.stringify(layout.paintedVisible)}, expected ${JSON.stringify(expected)}`)
      const actions = layout.painted.filter(surface => surface.isAction && surface.colour === signal)
      assert.equal(actions.length, layout.questionsEnabled ? 0 : 1,
        `${size}: ${actions.length} yellow action surface(s) on the page`)
      console.log(`${size}: first source ends at ${Math.round(layout.links[0].bottom)}px`)
    }
  }

  await setTextSize(16)
  await page.setViewportSize({ width: 390, height: 844 })
  await loadDirectory()
  const portraitFits = () => page.evaluate(() => {
    const portrait = document.querySelector('.listener')
    const { width, height } = portrait.getBoundingClientRect()
    const frame = document.querySelector('main.frame').getBoundingClientRect().width
    const share = width / frame
    return portrait.naturalWidth > 0 && share >= 0.25 && share <= 0.6 && height > 0
  })
  assert.equal(await portraitFits(), true)
  await page.evaluate(() => { document.querySelector('.listener').hidden = true })
  assert.equal(await portraitFits(), false, 'A missing portrait must fail the opening geometry check')
  await page.evaluate(() => {
    const portrait = document.querySelector('.listener')
    portrait.hidden = false
    portrait.style.inlineSize = '508px'
  })
  assert.equal(await portraitFits(), false, 'An oversized portrait must fail the opening geometry check')
  await page.evaluate(() => { document.querySelector('.listener').removeAttribute('style') })

  // Every pose asset the page can show, not only the ones the opening renders:
  // the abstention pose appears only after a question, so a head-scale check
  // that reads the opening alone can never see the biggest head on the page.
  const questionScript = await (await page.request.get(new URL('/question.js', home).href)).text()
  const named = [...questionScript.matchAll(/\/dr-non-[a-z]+\.webp/g)].map(match => match[0])
  const inDom = await page.evaluate(() =>
    [...document.querySelectorAll('.speaker-pose')].map(node => node.getAttribute('src')))
  const assetSrcs = [...new Set([...named, ...inDom])].sort()
  assert.ok(assetSrcs.length >= 4, `expected the four pose assets, found ${assetSrcs.join(', ')}`)
  const assets = await page.evaluate(async (srcs) => {
    const out = []
    for (const src of srcs) {
      const img = new Image()
      img.src = src
      await img.decode()
      const w = img.naturalWidth
      const h = img.naturalHeight
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, w, h).data
      let head = 0
      for (let y = 0; y < Math.round(h * 0.45); y++) {
        let run = 0
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 128) {
            run += 1
            if (run > head) head = run
          } else {
            run = 0
          }
        }
      }
      const colours = new Set()
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 255) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`)
      }
      out.push({ src, head, headShare: head / w, colours: [...colours].sort() })
    }
    return out
  }, assetSrcs)
  const shares = assets.map(asset => asset.headShare)
  const assetSpread = Math.max(...shares) / Math.min(...shares)
  assert.ok(assetSpread <= 1.05,
    `the four drawings are ${Math.round((assetSpread - 1) * 100)}% apart in head size: `
    + assets.map(asset => `${asset.src} ${asset.head}`).join(', '))
  for (const asset of assets) {
    assert.deepEqual(asset.colours, ['16,32,64'],
      `${asset.src} is not the page's ink: ${asset.colours.join(' | ')}`)
  }

  // The all-poses assertion has to be able to fail too, or it is decoration.
  const renderedPoses = () => page.evaluate(() =>
    [...document.querySelectorAll('.speaker-pose')]
      .filter(pose => pose.getBoundingClientRect().width > 0)
      .filter(pose => pose.naturalWidth > 0)
      .map(pose => pose.getAttribute('src')))
  const openingPoses = (await renderedPoses()).length
  assert.ok(openingPoses >= 4, `expected a pose on every speaking block, found ${openingPoses}`)
  await page.evaluate(() => { document.querySelector('.directory .speaker-pose').hidden = true })
  assert.equal((await renderedPoses()).length, openingPoses - 1, 'A hidden non-listening pose must fail the pose check')
  await page.evaluate(() => { document.querySelector('.directory .speaker-pose').hidden = false })
  assert.equal((await renderedPoses()).length, openingPoses)

  const firstSource = await page.evaluate(() => document.querySelector('[data-official]').href)
  const keyboardControls = () => page.evaluate(() => {
    return [...document.querySelectorAll('a[href], summary, textarea, button, input')]
      .filter(node => !node.disabled && !node.closest('[hidden]'))
      // A control the build hides is not in the tab order, so it must not be in
      // the list the walk expects to reach.
      .filter(node => node.getClientRects().length > 0)
      .filter(node => node.matches('summary') || !node.closest('details:not([open])')).map(node => ({
        label: node.id || node.textContent.trim(),
        disclosure: node.matches('.source-fallback summary, .practice summary'),
      }))
  })
  async function tabTo(label) {
    await page.keyboard.press('Tab')
    assert.deepEqual(await page.evaluate(() => ({
      label: document.activeElement.id || document.activeElement.textContent.trim(),
      visible: document.activeElement.matches(':focus-visible'),
    })), { label, visible: true }, 'Unexpected or invisible keyboard focus')
  }

  const closedControls = await keyboardControls()
  let disclosureCount = 0
  for (const { label, disclosure } of closedControls) {
    await tabTo(label)
    if (!disclosure) continue
    const isFallback = disclosureCount++ === 0
    const selector = isFallback ? '.source-fallback' : '.practice details'
    assert.equal(await page.evaluate(selector => document.querySelector(selector).open, selector), false)
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(selector => document.querySelector(selector).open, selector), true)
    if (isFallback) {
      const links = await page.evaluate(() => [...document.querySelectorAll('.source-fallback a')].map(a => a.textContent.trim()))
      assert.equal(links.length, 3)
      for (const link of links) await tabTo(link)
      for (const link of links) await page.keyboard.press('Shift+Tab')
    }
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(selector => document.querySelector(selector).open, selector), false)
    if (!isFallback) break
  }
  assert.equal(disclosureCount, 2, 'Expected fallback and source-reading disclosures')

  await loadDirectory()
  for (const label of await page.evaluate(() => [...document.querySelectorAll('.page-header .exit, #question, a[href="#worked-example"], #agency-link')]
    .filter(el => el.getClientRects().length > 0)
    .map(el => el.id || el.textContent.trim()))) {
    await tabTo(label)
  }
  await Promise.all([page.waitForURL(new URL('#sources', home).href), page.keyboard.press('Enter')])
  await page.keyboard.press('Tab')
  await Promise.all([page.waitForURL(firstSource), page.keyboard.press('Enter')])
  assert.deepEqual(outside, [firstSource], 'Keyboard navigation reached the wrong destination')

  // Every glyph the reader sees must come from the shipped subset. A missing
  // glyph silently falls back to a platform face, which is how the previous
  // subset ended up rendering every digit, Latin word and arrow in Thonburi.
  //
  // The reader sees disclosures closed, but the text inside them is still
  // text: with every disclosure shut this read covers 2191 glyphs in 66
  // nodes, and 2843 in 77 once they are open. So open them first, or a
  // fallback in the fallback contacts or the practice answer ships unseen.
  await page.goto(home.href)
  await page.evaluate(() => {
    for (const disclosure of document.querySelectorAll('details')) disclosure.open = true
    return document.fonts.ready
  })
  await chrome.send('DOM.enable')
  await chrome.send('CSS.enable')
  const { root } = await chrome.send('DOM.getDocument', { depth: -1 })
  const { nodeIds } = await chrome.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector: 'h1, h2, h3, p, a, strong, summary, button, textarea, span, li, time, blockquote',
  })
  const used = new Map()
  for (const nodeId of nodeIds) {
    const { fonts } = await chrome.send('CSS.getPlatformFontsForNode', { nodeId })
    for (const font of fonts) {
      const key = font.familyName + (font.isCustomFont ? '' : ' (platform fallback)')
      used.set(key, (used.get(key) ?? 0) + font.glyphCount)
    }
  }
  const fallbacks = [...used].filter(([name]) => !name.startsWith('IBM Plex Sans Thai'))
  assert.deepEqual(fallbacks, [], 'A glyph fell back to a platform face: ' + JSON.stringify([...used]))
  console.log('Rendered faces:', JSON.stringify([...used]))

  console.log('Keyboard focus, source-link navigation, fallback, native exercise and absence of third-party loads verified with JavaScript disabled.')
} finally {
  await browser.close()
}
