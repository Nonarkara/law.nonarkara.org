import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [origin, moduleFile, browserPath, configuredNames, artLesson] = process.argv.slice(2)
if (!origin || !moduleFile || !browserPath) {
  throw Error('Supply the preview origin, Playwright entry file and Chrome executable.')
}
const { chromium } = await import(pathToFileURL(resolve(moduleFile)).href)
const browser = await chromium.launch({ executablePath: browserPath })
const base = new URL('/rights/', origin)
try {
  for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    for (const name of (configuredNames ?? 'demo-receipt,demo-meeting').split(',')) {
      await page.goto(new URL(`${name}.html`, base).href)
      await page.evaluate(() => document.fonts.ready)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} overflow`)
      const jump = page.getByRole('link', { name: 'ลองเลือก', exact: true })
      assert.ok((await jump.boundingBox()).y < height, `${name} concealed practice jump`)
      if (width === 390 && name === artLesson) {
        const contactBottom = () => page.locator('#act a').evaluate((node) => node.getBoundingClientRect().bottom)
        assert.ok(await contactBottom() < height, 'Help below the opening')
        await page.locator('.opening img').evaluate((img) => { img.style.height = '508px' })
        assert.ok(await contactBottom() > height, 'Restored faulty image height must fail the phone budget')
        await page.locator('.opening img').evaluate((img) => { img.style.height = '' })
      }
      await jump.click()
      const choice = await page.locator('#practice summary').first().boundingBox()
      const clue = await page.locator('#practice .prop').boundingBox()
      assert.ok(clue.y >= 0 && choice.y + choice.height < height, `${name} separates clue and choice`)
      const firstChoices = page.locator('#practice .choice-list').first().locator('summary')
      await firstChoices.nth(0).click()
      assert.ok(await firstChoices.nth(0).locator('..').locator('.feedback').isVisible(), `${name} answer feedback missing`)
      await firstChoices.nth(1).click()
      assert.equal(await firstChoices.nth(0).locator('..').getAttribute('open'), null, `${name} first choice stayed open`)
      await page.locator('#practice .choice-list').nth(1).locator('summary').first().click()
      const textVersion = page.getByRole('link', { name: 'อ่านเป็นข้อความหรือพิมพ์' })
      await textVersion.click()
      assert.ok(page.url().endsWith(`${name}-text.html`))
      assert.equal(await page.locator('main img').count(), 0)
      const help = page.getByRole('link', { name: 'หาคนช่วย' })
      await help.click()
      assert.ok(page.url().endsWith('help.html'))
      await page.getByRole('link', { name: 'ออกจากหน้านี้' }).first().click()
      assert.ok(page.url().endsWith('leave.html'))
    }
    await page.close()
  }
  console.log('Clue, changed choice, text edition, help and exit verified in Chrome.' + (artLesson ? ' Oversized-art regression reproduced.' : ''))
} finally {
  await browser.close()
}
