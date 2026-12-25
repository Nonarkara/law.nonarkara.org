// Downloads the current consolidated acts from the Council of State's public law database.
//   node scripts/law/fetch.mjs <empty-or-existing-cache-directory>
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { acts } from './acts.mjs'

const out = process.argv[2]
if (!out) throw Error('Usage: node scripts/law/fetch.mjs <cache-directory>')
mkdirSync(out, { recursive: true })
const queue = Object.entries(acts)
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next; (next = queue.shift());) {
    const [id, { doc }] = next
    const response = await fetch('https://searchlaw.ocs.go.th/ocs-api/public/doc/getLawDoc', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({
        reqHeader: { reqId: 1, reqChannel: 'WEB', reqDtm: new Date().toISOString().replace('T', ' ').slice(0, 23), reqBy: 'unknow', serviceName: 'getPublicLawDoc' },
        reqBody: { timelineId: doc },
      }),
    })
    const data = await response.json()
    if (data.respHeader?.errorCode !== 'SUCCESS' || !data.respBody?.lawSections?.length) throw Error(`${id}: ${data.respHeader?.errorDesc}`)
    writeFileSync(join(out, `${id}.json`), JSON.stringify(data.respBody))
    console.log(id, data.respBody.lawInfo.lawNameTh, data.respBody.lawSections.length)
  }
}))
