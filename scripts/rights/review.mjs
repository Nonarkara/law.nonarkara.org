import { assetsDigest, dependencyIds, hashArt, load, reviewDigest, validate } from './model.mjs'

const arg = (key) => process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : undefined
const edition = await load(arg('--review-file'))
const selector = arg('--lesson')
const lessons = selector ? edition.lessons.filter(({ id }) => id === selector) : edition.lessons
if (!lessons.length) throw Error('Unknown lesson')
const issues = validate(edition, { target: 'public', artHash: hashArt })
console.log(JSON.stringify(lessons.map((lesson) => ({
  id: lesson.id,
  title: lesson.title,
  digest: reviewDigest(edition, lesson),
  artDigest: assetsDigest(lesson, hashArt),
  dependencies: dependencyIds(edition, lesson),
  open: issues.filter((issue) => issue.endsWith(` ${lesson.id}`)
    || lesson.claims.some((id) => issue.endsWith(` ${id}`)))
})), null, 2))
