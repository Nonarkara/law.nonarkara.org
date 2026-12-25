import assert from 'node:assert/strict'
import test from 'node:test'
import { readQuestion } from '../server/question/request.mjs'

const origin = 'http://127.0.0.1:8472'
const question = 'เงินเดือนเดือนนี้เข้าไม่ครบ ควรเริ่มเช็กอะไร?'
const request = (data, source = origin) => new Request(origin + '/api/question', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: source }, body: JSON.stringify(data),
})

test('question transport caps input and accepts only same-origin opted-in Thai questions', async () => {
  assert.deepEqual(await readQuestion(request({ question, consent: true }), origin), { question, consent: true })
  assert.equal((await readQuestion(request({ question }, 'https://example.org'), origin)).status, 403)
  assert.equal((await readQuestion(request({ question }), origin)).status, 400)
  assert.equal((await readQuestion(request({ question: 'เลขประจำตัว ๑๒๓๔๕๖๗๘๙๐๑๒๓', consent: true }), origin)).status, 400)
  assert.equal((await readQuestion(request({ question: 'ก'.repeat(2000), consent: true }), origin)).status, 413)
})
