import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { changes } from '../scripts/law/watch.mjs'
import { mainSections } from '../scripts/law/sections.mjs'

const laws = JSON.parse(readFileSync(new URL('../server/ask/laws.json', import.meta.url), 'utf8'))
const row = (n, text) => ({ sectionLabel: `มาตรา ${n}`, sectionContent: `<p>มาตรา ${n} ${text}</p>` })

test('an amending act that reuses a section number never replaces the main act', () => {
  const found = mainSections([row(1, 'ตรา'), row(2, 'ตรา'), ...[1, 2, 3, 4].map((n) => row(n, 'จริง')), row(2, 'แก้ไข'), row(3, 'แก้ไข')].map((r, sectionSeq) => ({ ...r, sectionSeq })))
  assert.match(found.get('2'), /จริง/)
  assert.match(found.get('3'), /จริง/)
})

test('the law file holds the exact sections that earlier answers got wrong', () => {
  assert.match(laws.sections.PC96.text, /ภายในสามเดือนนับแต่วันที่รู้เรื่องความผิดและรู้ตัวผู้กระทำความผิด/)
  assert.match(laws.sections.LPA10.text, /คืนหลักประกัน.*ภายในเจ็ดวัน/s)
  for (const [id, { act, number, topic, text }] of Object.entries(laws.sections)) {
    assert.ok(laws.acts[act].url.startsWith('https://searchlaw.ocs.go.th/'), id)
    assert.ok(topic && text.length > 20, id)
    const digits = text.replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d))
    assert.ok(digits.startsWith(`มาตรา ${number}`), `${id} opens with the wrong number`)
  }
})

test('the weekly check notices one changed word and a new edition', () => {
  const { sections, acts } = laws
  assert.deepEqual(changes(laws, laws), { acts: [], sections: [] })
  assert.deepEqual(changes(laws, { acts: { ...acts, PC: { ...acts.PC, edition: '2027-01-01' } }, sections: { ...sections, PC96: { ...sections.PC96, text: sections.PC96.text.replace('สามเดือน', 'หกเดือน') } } }), { acts: ['PC'], sections: ['PC96'] })
})
