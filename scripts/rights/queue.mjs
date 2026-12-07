import { join, resolve } from 'node:path'
import { load, readJson } from './model.mjs'
import { reviewQueue } from './check-sources.mjs'

const reviewIndex = process.argv.indexOf('--review-file')
const at = process.argv.indexOf('--out')
const directory = resolve(at === -1 ? 'data/rights-preview' : process.argv[at + 1])
console.log(JSON.stringify(reviewQueue(await load(reviewIndex === -1 ? undefined : process.argv[reviewIndex + 1]), readJson(join(directory, 'source-state.json'), {})), null, 2))
