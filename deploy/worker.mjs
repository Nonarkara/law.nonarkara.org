import { questionResponse } from '../server/question/request.mjs'

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      return Response.redirect(url, 308)
    }
    if (url.pathname === '/api/question') {
      return questionResponse({ error: 'ขณะนี้เปิดให้ดูตัวอย่างคำตอบ' }, 503)
    }
    return env.ASSETS.fetch(request)
  },
}
