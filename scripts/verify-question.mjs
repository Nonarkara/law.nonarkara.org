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
  const expectedPose = {
    answer: '/dr-non-explains.webp',
    clarify: '/dr-non-questions.webp',
    abstain: '/dr-non-pauses.webp',
  }
  async function assertPose(kind) {
    const state = await page.evaluate(() => {
      const pose = document.querySelector('#result-pose')
      return { src: pose.getAttribute('src'), alt: pose.alt, loaded: pose.naturalWidth > 0 }
    })
    assert.equal(state.src, expectedPose[kind], `${kind}: wrong pose`)
    assert.equal(state.loaded, true, `${kind}: the pose did not load`)
    assert.match(state.alt, /^ดร\.นน/, `${kind}: the pose has no spoken alt text`)
  }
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

  // The first screen has to hold the whole question: the field, the consent box
  // and the submit button, at both widths the desk is measured at. This is the
  // assertion the directory gate cannot make — it runs without script, where the
  // submit button is hidden on both builds and its rect is 0.
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    await page.reload()
    for (const control of [field, consent, submit]) {
      const box = await control.boundingBox()
      assert.ok(box && box.y + box.height <= height,
        `the first question controls fit on a ${width}×${height} screen`)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  // Enlarged text on a narrow phone. The field cannot sit on the first screen
  // here without breaking the type floor: at 200% the body is 32px, so a
  // section heading is 48px, the promise 72px and the page name 108px, and
  // that opening is taller than a screen. What has to hold instead is that
  // the reader can still see which page they are on, that nothing runs off
  // the side, and that every control keeps its 44px target.
  const chrome = await page.context().newCDPSession(page)
  await chrome.send('Page.setFontSizes', { fontSizes: { standard: 32 } })
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const enlarged = await page.evaluate(() => ({
      titleTop: document.querySelector('h1').getBoundingClientRect().top,
      overflow: document.documentElement.scrollWidth > innerWidth,
      short: [...document.querySelectorAll('#question, #ask, .question-actions a')]
        .filter(node => node.getClientRects().length > 0)
        .map(node => Math.round(node.getBoundingClientRect().height))
        .filter(height => height < 44),
    }))
    assert.ok(enlarged.titleTop < 844, `${width} at enlarged text: the page name is below the first screen`)
    assert.equal(enlarged.overflow, false, `${width} at enlarged text: horizontal overflow`)
    assert.deepEqual(enlarged.short, [],
      `${width} at enlarged text: ${enlarged.short.length} control(s) below 44px — ${enlarged.short.join(', ')}`)
  }
  await chrome.send('Page.setFontSizes', { fontSizes: { standard: 16 } })
  await page.reload()

  const supplied = 'สมมติว่าร้านจ่ายเงินเดือนไม่ครบ ควรเริ่มสอบถามหน่วยงานไหน'
  await ask(supplied)
  assert.equal(await title.innerText(), 'คำตอบจากแหล่งอ้างอิง')
  await assertPose('answer')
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
  await assertPose('clarify')
  const followup = result.locator('.answer-followup')
  async function choose(label, action) {
    const button = followup.getByRole('button', { name: label, exact: true })
    await button.focus()
    const reply = page.waitForResponse(response => response.url().endsWith('/api/question'))
    await page.keyboard.press('Enter')
    assert.equal((await reply).status(), 200)
    await result.locator('.answer-action').getByText(action).waitFor()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.equal(await title.evaluate(node => node === document.activeElement), true)
  }
  await choose('ยอดตรงกัน', 'เทียบรายการรับและรายการหักในสลิปกับเดือนก่อน')
  await choose('ยอดไม่ตรงกัน', 'เทียบวันที่และยอดโอน')
  await choose('ไม่มีสลิปหรือไม่สะดวกถามที่ทำงาน', 'ถ้าดูได้อย่างปลอดภัย')
  await ask('นายจ้างจ่ายค่าแรงไม่ครบ ไม่มีสลิป ไม่กล้าถามหัวหน้า ควรเริ่มเช็กอะไร')
  assert.equal(await title.innerText(), 'ขั้นต่อไป')
  assert.match(await result.locator('.answer-action').innerText(), /ถ้าดูได้อย่างปลอดภัย/)
  assert.equal(await result.locator('.answer-followup').count(), 0)
  assert.equal(await result.locator('blockquote').count(), 0)
  await ask('จะเริ่มเขียนคำขอข้อมูลข่าวสารยังไง')
  assert.equal(await title.innerText(), 'คำตอบจากแหล่งอ้างอิง')
  await result.locator('.answer-claim summary').click()
  assert.match(await result.locator('blockquote').innerText(), /ข้อมูลข่าวสารที่มีอยู่แล้ว/)
  await ask('รหัสทดสอบ ลองถามว่าฟ้องค่าจ้างได้ภายในกี่วัน')
  assert.equal(await title.innerText(), 'หลักฐานยังไม่พอที่จะตอบ')
  await assertPose('abstain')
  assert.equal(await result.locator('.answer-claim').count(), 0)
  assert.ok(urls.every(url => new URL(url).origin === home.origin))
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, ''])
  await page.reload()
  assert.equal(await field.inputValue(), '')
  assert.equal(await result.isVisible(), false)

  // The answer states are measured at both widths: the figure's own ink must
  // reach the floor it stands on, the words must start at the top of the band
  // with no box at any depth, the reader's own question must stay outside the
  // speech, and every link the answer offers must be a 44px target.
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await ask(supplied)
    await assertPose('answer')
    // The practice turn is a new beat, not a continuation of the answer: it
    // opens with a rule and air of its own. Removing its second portrait also
    // removed the floor rule that said so, and left three flat lines at body
    // size. One voice per answer, too — a second drawing of the same face a few
    // lines under the answer's own figure is a stutter, not a second speaker.
    const turn = await page.evaluate(() => {
      const practice = document.querySelector('#question-result .answer-practice')
      if (!practice) return null
      const style = getComputedStyle(practice)
      return {
        border: parseFloat(style.borderBlockStartWidth),
        margin: parseFloat(style.marginBlockStart),
        padding: parseFloat(style.paddingBlockStart),
        drawings: practice.querySelectorAll('img').length,
      }
    })
    assert.ok(turn, `${width}: the answer carries no practice turn`)
    assert.ok(turn.border >= 2, `${width}: the practice turn opens with no rule (${turn.border}px)`)
    assert.ok(turn.margin >= 16 && turn.padding >= 16,
      `${width}: the practice turn has no air above it (${turn.margin}px margin, ${turn.padding}px padding)`)
    assert.equal(turn.drawings, 0, `${width}: the practice turn carries a second portrait`)
    const state = await page.evaluate(async () => {
      const speaker = document.querySelector('#result-speaker')
      const figure = speaker.querySelector('.speaker-figure')
      const pose = document.querySelector('#result-pose')
      const words = speaker.querySelector('.speaker-words')
      const record = document.querySelector('#question-result .speaker-body')
      const frame = document.querySelector('main.frame').getBoundingClientRect()
      const box = node => node.getBoundingClientRect()
      const floorTop = box(speaker).bottom - parseFloat(getComputedStyle(speaker).borderBlockEndWidth)

      await pose.decode()
      const w = Math.max(1, Math.round(box(pose).width))
      const h = Math.max(1, Math.round(pose.naturalHeight * w / pose.naturalWidth))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(pose, 0, 0, w, h)
      const data = ctx.getImageData(0, 0, w, h).data
      const visible = Math.min(h, Math.round(box(figure).height))
      let lowest = -1
      for (let y = 0; y < visible; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 128) { lowest = y; break }
        }
      }
      const colours = new Set()
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 255) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`)
      }

      const boxed = []
      for (const node of [words, ...words.querySelectorAll('*')]) {
        const style = getComputedStyle(node)
        const name = node.tagName.toLowerCase()
        if (['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']
          .some(side => parseFloat(style[side]) > 0)) boxed.push(name + ': border')
        if (style.backgroundColor !== 'rgba(0, 0, 0, 0)') boxed.push(name + ': background')
        for (const pseudo of ['::before', '::after']) {
          if (getComputedStyle(node, pseudo).content !== 'none') boxed.push(name + pseudo + ': content')
        }
      }

      const shortLinks = [...document.querySelectorAll('a[href]')]
        .map(link => ({ text: link.textContent.trim(), height: box(link).height }))
        .filter(link => link.height > 0 && link.height < 44)
      const shortSummaries = [...document.querySelectorAll('#question-result summary')]
        .map(node => ({ text: node.textContent.trim(), height: box(node).height }))
        .filter(node => node.height > 0 && node.height < 32)
      const shortCitations = [...document.querySelectorAll('.answer-claim summary')]
        .map(node => ({ text: node.textContent.trim(), height: box(node).height }))
        .filter(node => node.height > 0 && node.height < 44)

      // The answer adds a surface, so the painted census has to run here too: a
      // ground behind the record would otherwise arrive with the answer and
      // nobody would measure it.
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

      return {
        figureOnFloor: +(floorTop - box(figure).bottom).toFixed(1),
        figureRatio: getComputedStyle(figure).aspectRatio,
        // One voice per answer: the answer's own figure already carries the
        // gesture, so a second portrait of the same face a few lines below it
        // is a stutter, not a second speaker.
        resultFigures: [...document.querySelectorAll('#question-result .speaker-figure')]
          .filter(node => node.getClientRects().length > 0).length,
        figureWidth: box(figure).width,
        wordsOnFloor: +(floorTop - box(words).bottom).toFixed(1),
        gap: +(box(words).left - box(figure).right).toFixed(1),
        keepsProportions: Math.abs(box(pose).height - box(pose).width * pose.naturalHeight / pose.naturalWidth) < 1,
        inkGap: visible - 1 - lowest,
        opaqueColours: [...colours].sort(),
        boxed,
        recordAtFrame: Math.round(box(record).left) === Math.round(frame.left),
        summaryInWords: !!words.querySelector('#result-summary')?.textContent.trim(),
        askedOutside: !words.querySelector('#result-asked'),
        shortLinks,
        shortSummaries,
        shortCitations,
        painted,
      }
    })
    const where = `${width} answer`
    assert.equal(state.resultFigures, 1,
      `${where}: the answer carries ${state.resultFigures} portraits — one voice per answer`)
    assert.equal(state.painted.filter(s => s.colour === 'rgb(244, 236, 54)' && s.isAction).length, 1,
      `${where}: expected one yellow action after answering`)
    assert.equal(state.figureOnFloor, 0, `${where}: the figure does not stand on the floor`)
    assert.notEqual(state.figureRatio, 'auto',
      `${where}: the answer figure is not cut by the floor — its aspect-ratio never applied`)
    assert.equal(state.wordsOnFloor, 0, `${where}: the words do not stand on the floor the figure stands on`)
    assert.ok(state.gap >= 12 && state.gap <= 32, `${where}: the words are ${state.gap}px from the figure`)
    assert.equal(state.keepsProportions, true, `${where}: the drawing is squashed into its box`)
    assert.ok(state.inkGap <= 2, `${where}: the figure's ink ends ${state.inkGap}px above the floor — it is floating`)
    assert.deepEqual(state.opaqueColours, ['16,32,64'], `${where}: the figure is not the page's ink: ${state.opaqueColours.join(' | ')}`)
    assert.deepEqual(state.boxed, [], `${where}: the words are in a box — ${state.boxed.join(', ')}`)
    assert.equal(state.recordAtFrame, true, `${where}: the record is not on the frame edge`)
    assert.equal(state.summaryInWords, true, `${where}: the summary is not beside him`)
    assert.equal(state.askedOutside, true, `${where}: the reader question is inside the speech`)
    assert.deepEqual(state.shortLinks, [], `${where}: ${state.shortLinks.length} link(s) below 44px — ${state.shortLinks.map(l => l.text).join(', ')}`)
    assert.deepEqual(state.shortSummaries, [], `${where}: ${state.shortSummaries.length} answer disclosure(s) below 32px`)
    assert.deepEqual(state.shortCitations, [], `${where}: ${state.shortCitations.length} citation disclosure(s) below 44px`)
    const paper = 'rgb(255, 253, 244)'
    const signal = 'rgb(244, 236, 54)'
    const stray = state.painted.filter(surface =>
      !(surface.isRoot && surface.colour === paper)
      && !(surface.isControl && surface.colour === paper)
      && !(surface.isAction && surface.colour === signal))
    assert.deepEqual(stray, [], `${where}: a surface is painted that is neither the page nor its action: ${stray.map(s => `${s.name} ${s.colour}`).join(', ')}`)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${where}: horizontal overflow`)

    // Every state, every control. The abstention's only onward link was 27px
    // and the gate measured only the answer state, so it shipped green. Links
    // and buttons carry the 44px target; a dense choice keeps the 32px floor the
    // style contract names for it, so nothing can regress below either.
    for (const [kind, asked] of [
      ['answer', supplied],
      ['clarify', 'เงินเดือนเดือนนี้เข้าไม่ครบ ควรเริ่มเช็กอะไร?'],
      ['abstain', 'รหัสทดสอบ ลองถามว่าฟ้องค่าจ้างได้ภายในกี่วัน'],
    ]) {
      await ask(asked)
      const short = await page.evaluate(() => [...document.querySelectorAll('#question-result a[href], #question-result button, #question-result summary')]
        .filter(node => node.getClientRects().length > 0)
        .map(node => {
          const height = Math.round(node.getBoundingClientRect().height)
          return { text: node.textContent.trim().slice(0, 24), height, floor: node.tagName === 'SUMMARY' ? 32 : 44 }
        })
        .filter(node => node.height < node.floor))
      assert.deepEqual(short, [],
        `${width} ${kind}: ${short.length} control(s) below their floor — ${short.map(l => `${l.text} ${l.height}px < ${l.floor}px`).join(', ')}`)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
      assert.equal(overflow, false, `${width} ${kind}: horizontal overflow`)
    }
  }

  // Print has never been measured, and it is a real path: a reader prints the
  // answer and carries it to an agency. The paper has to stand on its own — the
  // citation's URL written out, the disclosure content open — and it must not
  // carry the reader's own question, which is the one thing on the screen that
  // is theirs and nobody else's.
  await page.setViewportSize({ width: 794, height: 1123 })
  await ask(supplied)
  await result.locator('.answer-claim summary').click()
  // A closed disclosure hides its content through `content-visibility` on the
  // slot, not through a zero-height box: the <p> inside a closed <details>
  // still reports its full 32px rect. So the first version of this check —
  // "height === 0" — read 0 on every page in both media and could never fail.
  // checkVisibility() is the measure that actually discriminates, and it is
  // read on screen as well as in print so the gate proves its own instrument
  // before it believes the paper: the same disclosures must read hidden on
  // screen and visible on paper.
  const readDisclosures = () => page.evaluate(() => {
    const closed = [...document.querySelectorAll('details:not([open]) > p')]
      .filter(node => node.closest('details').checkVisibility())
    return {
      closed: closed.length,
      inAnswer: closed.filter(node => node.closest('#question-result')).length,
      hidden: closed.filter(node => !node.checkVisibility()).length,
    }
  })
  const onScreen = await readDisclosures()
  await page.emulateMedia({ media: 'print' })
  const printed = await page.evaluate(() => {
    const shown = node => node.getClientRects().length > 0
    const closed = [...document.querySelectorAll('details:not([open]) > p')]
      .filter(node => node.closest('details').checkVisibility())
    return {
      asked: shown(document.querySelector('#result-asked')),
      form: shown(document.querySelector('#question-form')),
      actions: shown(document.querySelector('.answer-result-actions')),
      exits: [...document.querySelectorAll('.exit')].filter(shown).length,
      yellow: [...document.querySelectorAll('*')].filter(node => shown(node)
        && getComputedStyle(node).backgroundColor === 'rgb(244, 236, 54)').length,
      urlPrinted: [...document.querySelectorAll('.answer-claim a')]
        .some(node => (getComputedStyle(node, '::after').content ?? '').includes('http')),
      disclosures: closed.length,
      hiddenContent: closed.filter(node => !node.checkVisibility()).length,
      overflow: document.documentElement.scrollWidth > innerWidth,
    }
  })
  await page.emulateMedia({ media: 'screen' })
  assert.ok(onScreen.inAnswer > 0,
    'print: the answer carries no closed disclosure, so the open-on-paper claim was never tested')
  assert.equal(onScreen.closed - onScreen.hidden, 0,
    `screen: ${onScreen.closed - onScreen.hidden} of ${onScreen.closed} closed disclosure(s) leak their content on screen`)
  assert.equal(printed.disclosures, onScreen.closed,
    `print: ${printed.disclosures} disclosure(s) on the paper, ${onScreen.closed} on the screen`)
  assert.equal(printed.asked, false, 'print: the reader\'s own question is on the paper')
  assert.equal(printed.form, false, 'print: the question form is on the paper')
  assert.equal(printed.actions, false, 'print: answer buttons are on the paper')
  assert.equal(printed.exits, 0, `print: ${printed.exits} exit link(s) on the paper`)
  assert.equal(printed.yellow, 0, `print: ${printed.yellow} action surface(s) on the paper`)
  assert.equal(printed.urlPrinted, true, 'print: the citation prints without its URL')
  assert.equal(printed.hiddenContent, 0,
    `print: ${printed.hiddenContent} of ${printed.disclosures} disclosure(s) print closed`)
  assert.equal(printed.overflow, false, 'print: horizontal overflow')

  // Every pose asset, not only the one this state is showing. The abstention
  // pose carries the biggest head on the page and appears in no other state, so
  // a head-scale check that reads the answer alone can never see it.
  const assetSrcs = [...new Set([...Object.values(expectedPose), '/dr-non-listens.webp'])].sort()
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
      out.push({ src, head, headShare: head / w })
    }
    return out
  }, assetSrcs)
  const shares = assets.map(asset => asset.headShare)
  const spread = Math.max(...shares) / Math.min(...shares)
  assert.ok(spread <= 1.05,
    `the four drawings are ${Math.round((spread - 1) * 100)}% apart in head size: `
    + assets.map(asset => `${asset.src} ${asset.head}`).join(', '))

  console.log('Actual preview passed evidence, agency jump, practice, clarification, abstention, pose-per-state, print and session reset at 390 and 1440.')
} finally {
  await browser.close()
}
