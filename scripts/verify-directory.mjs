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
      const layout = await page.evaluate(() => {
        const links = [...document.querySelectorAll('[data-official]')].map(link => link.getBoundingClientRect())
        const fallback = document.querySelector('.source-fallback')
        const overflow = () => document.documentElement.scrollWidth > innerWidth
        const closedOverflow = overflow()
        fallback.open = true
        const openOverflow = overflow()
        fallback.open = false
        return {
          rootSize: getComputedStyle(document.documentElement).fontSize,
          overflow: closedOverflow || openOverflow,
          askBottom: document.querySelector('#ask').getBoundingClientRect().bottom,
          agencyBottom: document.querySelector('#agency-link').getBoundingClientRect().bottom,
          pose: { loaded: document.querySelector('.listener').naturalWidth > 0, width: document.querySelector('.listener').getBoundingClientRect().width },
          exitHeight: document.querySelector('.exit').getBoundingClientRect().height,
          links: links.map(({ top, bottom, height }) => ({ top, bottom, height })),
        }
      })
      const size = `${width}×${height}${large ? ' at 200% text' : ''}`
      assert.equal(layout.rootSize, large ? '32px' : '16px', size)
      assert.equal(layout.overflow, false, `${size}: horizontal overflow`)
      assert.ok(layout.exitHeight >= 44, `${size}: exit target below 44px`)
      assert.ok(layout.links.length >= 3 && layout.links.every(link => link.height >= 32), `${size}: source link targets`)
      assert.equal(layout.pose.loaded, true, `${size}: listening portrait failed to load`)
      if (!large) {
        assert.ok(layout.askBottom <= height, `${size}: submit is below the first screen`)
        assert.ok(layout.agencyBottom <= height, `${size}: agency shortcut is below the first screen`)
        assert.ok(layout.pose.width >= 76 && layout.pose.width <= (width < 784 ? 104 : 160), `${size}: listening portrait exceeds size budget`)
      }
      console.log(`${size}: first source ends at ${Math.round(layout.links[0].bottom)}px`)
    }
  }

  await setTextSize(16)
  await page.setViewportSize({ width: 390, height: 844 })
  await loadDirectory()
  const portraitFits = () => page.evaluate(() => {
    const portrait = document.querySelector('.listener')
    const { width, height } = portrait.getBoundingClientRect()
    return portrait.naturalWidth > 0 && width >= 76 && width <= 104 && height > 0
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

  const firstSource = await page.evaluate(() => document.querySelector('[data-official]').href)
  const keyboardControls = () => page.evaluate(() => {
    return [...document.querySelectorAll('a[href], summary, textarea, button, input')].filter(node => !node.disabled && !node.closest('[hidden]')).filter(node => node.matches('summary') || !node.closest('details:not([open])')).map(node => ({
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
  for (const label of await page.evaluate(() => [...document.querySelectorAll('.exit, #question, a[href="#worked-example"], #agency-link')].map(el => el.id || el.textContent.trim()))) {
    await tabTo(label)
  }
  await Promise.all([page.waitForURL(new URL('#sources', home).href), page.keyboard.press('Enter')])
  await page.keyboard.press('Tab')
  await Promise.all([page.waitForURL(firstSource), page.keyboard.press('Enter')])
  assert.deepEqual(outside, [firstSource], 'Keyboard navigation reached the wrong destination')

  // Every glyph the reader sees must come from the shipped subset. A missing
  // glyph silently falls back to a platform face, which is how the previous
  // subset ended up rendering every digit, Latin word and arrow in Thonburi.
  await page.goto(home.href)
  await page.evaluate(() => document.fonts.ready)
  await chrome.send('DOM.enable')
  await chrome.send('CSS.enable')
  const { root } = await chrome.send('DOM.getDocument', { depth: -1 })
  const { nodeIds } = await chrome.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector: 'h1, h2, h3, p, a, strong, summary, button, textarea, span, li, time',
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
