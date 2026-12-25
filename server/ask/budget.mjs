// One counter for the whole site. It answers "may this visitor ask now, and is there money left today?"
// Visitor keys are hashed with a random daily salt and wiped with the day, so they cannot be traced back.
export const worstCase = 0.6 // dollars held while a question is running; the real cost replaces it
const perMinute = 3, perDay = 15

export class BudgetCore {
  constructor(storage) { this.storage = storage }

  async reserve(address, dailyDollars, now = Date.now()) {
    const day = new Date(now + 7 * 3600e3).toISOString().slice(0, 10)
    if (await this.storage.get('day') !== day) {
      await this.storage.deleteAll()
      await this.storage.put({ day, salt: crypto.randomUUID(), spent: 0 })
    }
    const spent = await this.storage.get('spent')
    if (!(spent + worstCase <= dailyDollars)) return 'closed'
    const bytes = new TextEncoder().encode(await this.storage.get('salt') + address)
    const key = 'v:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
    const times = await this.storage.get(key) ?? []
    if (times.length >= perDay || times.filter((t) => t > now - 60e3).length >= perMinute) return 'slow'
    await this.storage.put({ [key]: [...times, now], spent: spent + worstCase })
    return day
  }

  async settle(day, dollars) {
    if (await this.storage.get('day') === day) await this.storage.put('spent', Math.max(0, await this.storage.get('spent') - worstCase + dollars))
  }
}

// An IPv6 household owns a whole /64, so its last half is not a different visitor.
export const visitor = (ip) => (ip.includes(':') ? ip.split('::')[0].split(':').slice(0, 4).join(':') : ip)
