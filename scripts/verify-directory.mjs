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

  // Load the real stylesheet and apply only the text-size change for the stress test.
  let enlarged = false
  const outside = []
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== home.origin) {
      outside.push(url.href)
      await route.fulfill({ contentType: 'text/plain', body: 'External destination verified' })
    } else if (enlarged && url.pathname === '/styles.css') {
      const response = await route.fetch()
      assert.ok(response.ok(), 'Could not load the directory stylesheet')
      await route.fulfill({ response, body: (await response.text()) + '\n:root { font-size: 200% !important; }' })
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

  for (const [width, height] of [[320, 844], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    for (const large of [false, true]) {
      enlarged = large
      await loadDirectory()
      const layout = await page.evaluate(() => {
        const links = [...document.querySelectorAll('[data-official]')].map(link => link.getBoundingClientRect())
        return {
          rootSize: getComputedStyle(document.documentElement).fontSize,
          overflow: document.documentElement.scrollWidth > innerWidth,
          exitHeight: document.querySelector('.exit').getBoundingClientRect().height,
          links: links.map(({ top, bottom, height }) => ({ top, bottom, height })),
        }
      })
      const size = `${width}×${height}${large ? ' at 200% text' : ''}`
      assert.equal(layout.rootSize, large ? '32px' : '16px', size)
      assert.equal(layout.overflow, false, `${size}: horizontal overflow`)
      assert.ok(layout.exitHeight >= 44, `${size}: exit target below 44px`)
      assert.ok(layout.links.length >= 3 && layout.links.every(link => link.height >= 32), `${size}: source link targets`)
      assert.ok(layout.links[0].top < height, `${size}: first source is below the first screen`)
      if (!large) {
        assert.ok(layout.links[0].bottom <= 345, `${size}: first source exceeds opening budget`)
        assert.ok(layout.links.at(-1).bottom <= height, `${size}: sources exceed first screen`)
      }
      console.log(`${size}: first source ends at ${Math.round(layout.links[0].bottom)}px`)
    }
  }

  enlarged = false
  await page.setViewportSize({ width: 390, height: 844 })
  await loadDirectory()
  const firstSource = await page.evaluate(() => document.querySelector('[data-official]').href)
  const keyboardOrder = await page.evaluate(() => {
    return [...document.querySelectorAll('a[href], summary')].map(node => ({
      label: node.textContent.trim(),
      isExercise: node.matches('.practice summary'),
    }))
  })
  assert.ok(keyboardOrder.some(link => link.isExercise), 'Source-reading exercise missing')
  for (const { label, isExercise } of keyboardOrder) {
    await page.keyboard.press('Tab')
    assert.deepEqual(await page.evaluate(() => ({
      label: document.activeElement.textContent.trim(),
      visible: document.activeElement.matches(':focus-visible'),
    })), { label, visible: true }, 'Unexpected or invisible keyboard focus')
    if (isExercise) {
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(() => document.querySelector('.practice details').open), true)
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(() => document.querySelector('.practice details').open), false)
      break
    }
  }

  await loadDirectory()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await Promise.all([page.waitForURL(firstSource), page.keyboard.press('Enter')])
  assert.deepEqual(outside, [firstSource], 'Keyboard navigation reached the wrong destination')
  console.log('Keyboard focus, source-link navigation, native exercise and absence of third-party loads verified with JavaScript disabled.')
} finally {
  await browser.close()
}
