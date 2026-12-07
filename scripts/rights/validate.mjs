import { load, validate, hashArt } from './model.mjs'

const reviewIndex = process.argv.indexOf('--review-file')
const at = process.argv.indexOf('--target')
const target = at === -1 ? 'preview' : process.argv[at + 1]
const issues = validate(await load(reviewIndex === -1 ? undefined : process.argv[reviewIndex + 1]), {
  target,
  artHash: hashArt
})
if (issues.length) {
  console.error(issues.join('\n'))
  process.exitCode = 1
} else {
  console.log(`${target}: records valid`)
}
