import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'

const directory = new URL('../site/', import.meta.url)
const home = await readFile(new URL('index.html', directory), 'utf8')
const unavailable = await readFile(new URL('404.html', directory), 'utf8')
const styles = await readFile(new URL('styles.css', directory), 'utf8')

test('public directory points readers directly to verified institutional tools', () => {
  assert.match(home, /<html lang="th">/)
  assert.deepEqual([...home.matchAll(/<a data-official href="([^"]+)"/g)].map(match => match[1]), [
    'https://oic.ombudsman.go.th/',
    'https://eservice.labour.go.th/eservice/',
    'https://www.nhrc.or.th/th/public-service',
    'https://complaint.ocpb.go.th/',
    'https://www.bot.or.th/th/helps-complaints.html',
    'https://jfo.moj.go.th/page/people.php',
    'https://www.ocs.go.th/searchlaw',
  ])
  assert.equal(home.split('<!-- approved-lessons -->').length, 2)
})

test('public pages retain referrer protection, exit and a native disclosure', () => {
  for (const page of [home, unavailable]) {
    assert.doesNotMatch(page, /<(?:iframe)\b/i)
    assert.match(page, /<a class="exit" href="https:\/\/www\.google\.com\/" rel="noreferrer">/)
    assert.match(page, /<meta name="referrer" content="no-referrer">/)
  }
  assert.match(home, /<details>[\s\S]*?<summary>[^<]+<\/summary>[\s\S]*?<\/details>/)
  assert.match(unavailable, /<a class="return" href="\/">/)
})

test('fallback channels stay in a closed disclosure after the primary links', () => {
  const fallback = home.match(/<details class="source-fallback">([\s\S]*?)<\/details>/)
  assert.ok(fallback)
  assert.ok(fallback.index > home.lastIndexOf('data-official'))
  assert.deepEqual([...fallback[1].matchAll(/href="tel:([^"]+)"/g)].map(match => match[1]), ['1676', '1546'])
  assert.match(fallback[1], /data-source-secondary href="https:\/\/ratchakitcha\.soc\.go\.th\/search-result\/"/)
})

test('public HTML keeps the question processor disabled and provides a static example', () => {
  assert.match(home, /data-questions="disabled"/)
  assert.match(home, /id="ask"[^>]*\bdisabled\b/)
  assert.match(home, /<textarea id="question"[^>]*>/)
  assert.doesNotMatch(home.match(/<textarea[^>]*>/)[0], /\bname=/)
  assert.match(home, /href="#sources" id="agency-link"/)
  assert.match(home, /id="worked-example"/)
  assert.match(home, /href="https:\/\/www\.opdc\.go\.th\/vdo-channel\/e-service_labor\/"/)
  assert.match(home, /src="\/dr-non-listens\.webp"/)
})

test('the public edition shows no control a reader can write into but not send', () => {
  // The desk keeps its two working links and drops the field and the button:
  // a reader must never be able to type into a question that cannot be sent.
  assert.match(styles, /body\[data-questions="disabled"\] #question-form/)
  assert.match(styles, /body\[data-questions="disabled"\] \.ask-button/)
  assert.match(home, /<div class="question-actions">[\s\S]*?href="#worked-example"[\s\S]*?id="agency-link"/)
})
