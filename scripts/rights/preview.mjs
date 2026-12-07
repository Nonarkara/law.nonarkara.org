import express from 'express'
import { resolve } from 'node:path'
import { createRightsReader } from '../../server/rights.js'

const reader = createRightsReader(resolve(process.argv[2] ?? 'data/rights-preview'), 'preview')
if (!reader.enabled()) throw Error('Run the preview build before serving it.')
const app = express()
app.disable('x-powered-by')
app.use('/rights', reader.serve)
const port = Number(process.env.RIGHTS_PREVIEW_PORT ?? 8468)
app.listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/rights/index.html`))
