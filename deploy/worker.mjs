import Anthropic from '@anthropic-ai/sdk'
import { DurableObject } from 'cloudflare:workers'
import { BudgetCore } from '../server/ask/budget.mjs'
import { handleQuestion } from '../server/ask/handle.mjs'

export class Budget extends DurableObject {
  core = new BudgetCore(this.ctx.storage)
  // One at a time: two questions must never both pass on the same remaining money.
  reserve(...args) { return this.ctx.blockConcurrencyWhile(() => this.core.reserve(...args)) }
  alarm() { return this.ctx.storage.deleteAll() }
  settle(...args) { return this.ctx.blockConcurrencyWhile(() => this.core.settle(...args)) }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.protocol === 'http:' && url.hostname !== 'localhost') {
      url.protocol = 'https:'
      return Response.redirect(url, 308)
    }
    if (url.pathname === '/api/question') {
      return handleQuestion(request, url.origin, {
        client: env.ANTHROPIC_API_KEY && new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1 }),
        budget: env.BUDGET?.getByName('site'),
        dailyDollars: Number(env.DAILY_DOLLARS),
        address: request.headers.get('cf-connecting-ip') ?? 'unknown',
      })
    }
    if (url.pathname.startsWith('/api/')) return Response.json({ error: 'ไม่พบ' }, { status: 404 })
    return env.ASSETS.fetch(request)
  },
}
