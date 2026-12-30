// One counter for the whole site. It answers "may this visitor ask now, and is there money left today?"
// Visitor keys are hashed with a random daily salt. Whoever holds this storage could still test addresses against it,
// so an alarm wipes it all just after midnight Thai time.
export const worstCase = 0.65 // dollars held while a question is running; the real cost replaces it
const perMinute = 3, perDay = 8

export class BudgetCore {
  constructor(storage) { this.storage = storage }

  async reserve(address, dailyDollars, now = Date.now()) {
    const day = new Date(now + 7 * 3600e3).toISOString().slice(0, 10)
    if (await this.storage.get('day') !== day) {
      await this.storage.deleteAll()
      await this.storage.put({ day, salt: crypto.randomUUID(), spent: 0 })
      await this.storage.setAlarm(Date.parse(`${day}T00:01:00+07:00`) + 86400e3)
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
    // A question that crosses midnight is charged to the new day too, so the cap holds.
    const spent = await this.storage.get('spent')
    if (spent !== undefined) await this.storage.put('spent', Math.max(0, spent + dollars - (await this.storage.get('day') === day ? worstCase : 0)))
  }
}

// An IPv6 household owns a whole /64, so its last half is not a different visitor.
export function visitor(ip) {
  if (!ip.includes(':')) return ip
  const [head, tail] = ip.toLowerCase().split('::').map((half) => half.split(':').filter(Boolean))
  const full = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head
  return full.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')
}
