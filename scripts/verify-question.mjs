import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [origin, moduleFile, browserPath] = process.argv.slice(2)
if (!origin || !moduleFile || !browserPath || !/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(origin)) {
  throw Error('Supply a loopback preview origin, Playwright entry file and Chrome executable.')
}
const home = new URL('/', origin)
const { chromium } = await import(pathToFileURL(resolve(moduleFile)).href)
const browser = await chromium.launch({ executablePath: browserPath })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const urls = []
  page.on('request', request => urls.push(request.url()))
  await page.goto(home.href)
  assert.equal(await page.locator('body').getAttribute('data-questions'), 'enabled')
  const field = page.getByRole('textbox', { name: 'อยากถามเรื่องอะไร?' })
  const submit = page.getByRole('button', { name: 'ถาม', exact: true })
  const consent = page.getByRole('checkbox')
  const title = page.locator('#result-title')
  const result = page.locator('#question-result')
  async function ask(question) {
    await field.fill(question)
    await consent.check()
    const response = page.waitForResponse(url => url.url().endsWith('/api/question'))
    await submit.click()
    const reply = await response
    assert.equal(reply.status(), 200)
    assert.equal(reply.headers()['cache-control'], 'no-store')
    await result.waitFor({ state: 'visible' })
  }

  const supplied = 'สมมติว่าร้านจ่ายเงินเดือนไม่ครบ ควรเริ่มสอบถามหน่วยงานไหน'
  await ask(supplied)
  assert.equal(await title.innerText(), 'คำตอบจากแหล่งอ้างอิง')
  const citation = result.locator('.answer-claim details')
  await citation.locator('summary').click()
  assert.match(await citation.locator('blockquote').innerText(), /ยื่นคำร้องออนไลน์/)
  assert.match(await citation.getByRole('link').getAttribute('href'), /^https:\/\/www\.opdc\.go\.th\//)
  await result.locator('a[href="#wage-agency"]').click()
  assert.equal(new URL(page.url()).hash, '#wage-agency')
  await result.getByText('เทียบชื่อและยอดรายการหักกับเดือนก่อน', { exact: true }).click()
  assert.equal(await result.getByText('ใช่ วิธีนี้ช่วยระบุ', { exact: false }).isVisible(), true)
  await result.getByRole('button', { name: 'ถามเรื่องใหม่' }).click()
  assert.equal(await field.inputValue(), '')
  assert.equal(await consent.isChecked(), false)

  await ask('เงินเดือนเดือนนี้เข้าไม่ครบ ควรเริ่มเช็กอะไร?')
  assert.equal(await title.innerText(), 'ขอรายละเอียดเพิ่ม')
  assert.equal(await result.locator('blockquote').count(), 0)
  await ask('จะเริ่มเขียนคำขอข้อมูลข่าวสารยังไง')
  assert.equal(await title.innerText(), 'คำตอบจากแหล่งอ้างอิง')
  await result.locator('.answer-claim summary').click()
  assert.match(await result.locator('blockquote').innerText(), /ข้อมูลข่าวสารที่มีอยู่แล้ว/)
  await ask('รหัสทดสอบ ลองถามว่าฟ้องค่าจ้างได้ภายในกี่วัน')
  assert.equal(await title.innerText(), 'หลักฐานยังไม่พอที่จะตอบ')
  assert.equal(await result.locator('.answer-claim').count(), 0)
  assert.ok(urls.every(url => new URL(url).origin === home.origin))
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, ''])
  await page.reload()
  assert.equal(await field.inputValue(), '')
  assert.equal(await result.isVisible(), false)
  console.log('Actual preview passed evidence, agency jump, practice, clarification, abstention and session reset.')
} finally {
  await browser.close()
}
