// Players who join a server again and again, answer the pack each their way, and tell what went wrong for them. For mobs-beside.js and first-player.js.
import { setTimeout as sleep } from 'node:timers/promises'
import { pluginFaults } from './survival/diagnostics.js'
import { hasPack, takePacks } from './survival/packs.js'
import { driverFor } from './survival/run.js'
import { toProtocol } from './versions.js'

export const ANSWERS = ['stays', 'yes', 'slow', 'no']

/** Settings of Calcite's for a round that looks for faults: five in a minute would end it, and there may be more than one to find. A finished release file is trusted by its name. */
export const SEVERAL_FAULTS = { 'plugin-fault-limit': 0, 'trusted-plugins': 'refract' }

/** Throws if the server has started without Refract. */
export function loads (backend) {
  if (!backend.proc.lines.some(l => /Loaded plugin refract/.test(l))) throw new Error(backend.proc.lines.find(l => /Plugin refract didn't load/.test(l)) ?? 'the server has no Refract')
}

export async function until (check, ms) {
  for (const by = Date.now() + ms; ; await sleep(50)) {
    const got = check()
    if (got || Date.now() > by) return got
  }
}

export class Guest {
  constructor (version, answer, port) {
    Object.assign(this, { version, answer, port, protocol: toProtocol(version), visits: 0, loaded: 0 })
    this.name = `${answer}_${version.replaceAll('.', '_')}`
    this.title = `${version} (${answer})`
  }

  /** Joins, and says about the pack what they say: `slow` after half a second to four, another each time. */
  async join () {
    this.report = { parseErrors: [], handlerErrors: [], announced: null }
    const after = this.answer === 'slow' ? 500 + 700 * (this.visits % 6) : 0
    this.visits++
    const client = this.client = new (driverFor(this.protocol))({ port: this.port, protocol: this.protocol, username: this.name, trace: null, report: this.report, log: () => {} })
    // Only what is there now counts, and thousands of packets come by.
    const { observe } = client
    client.observe = (name, data) => {
      for (const list of [client.packets, client.texts, client.collects, client.read]) if (list?.length > 200) list.splice(0, 150)
      return observe.call(client, name, data)
    }
    const joined = client.connect(75000)
    this.offers = hasPack(this.protocol) ? takePacks(client, { no: this.answer === 'no', after }) : []
    await joined
  }

  /** Has said what they say, and has the pack if that was yes. */
  get answered () { return this.client.ended || !hasPack(this.protocol) || this.offers[0]?.done }

  /** How many entities the game knows of, its own player among them. */
  get sees () { return this.client.bot ? Object.keys(this.client.bot.entities).length : this.client.world.mobs.size }

  async leave () {
    this.report = null
    await this.client?.quit().catch(() => {})
  }
}

/** Collects what goes wrong: in the server's log, and for the guests who are there. */
export class Watch {
  constructor () { this.problems = []; this.mark = 0 }

  say (what, problem) {
    this.problems.push({ what, problem })
    console.log(`WRONG ${what}: ${problem}`)
  }

  /** What went wrong since the last time, while `what` was done. Each of `guests` who is there must know of `least` entities. */
  look (what, lines, guests, least = 0) {
    const found = Map.groupBy(pluginFaults(lines.slice(this.mark)), l => l)
    this.mark = lines.length
    for (const [fault, all] of found) this.say(what, `${fault}${all.length > 1 ? ` (${all.length} times)` : ''}`)
    for (const guest of guests) {
      if (!guest.report) continue
      const errors = [...guest.report.parseErrors.splice(0), ...guest.report.handlerErrors.splice(0)].map(e => JSON.stringify(e).slice(0, 300))
      if (errors.length) this.say(what, `${guest.title} can't read ${errors.length}, the first ${errors[0]}`)
      const offer = guest.offers?.[0]
      const out = guest.failed || guest.client.ended
      if (guest.failed) this.say(what, `${guest.title} didn't get in: ${guest.failed}`)
      else if (out) this.say(what, `${guest.title} is thrown out: ${out}`)
      else if (guest.sees < least) this.say(what, `${guest.title} knows of ${guest.sees} entities, and ${least} are there`)
      if (!out && hasPack(guest.protocol) && guest.answer !== 'no') {
        if (offer?.loaded) guest.loaded++
        else this.say(what, `${guest.title} has no pack: ${offer?.error ?? 'was offered none'}`)
      }
      // Who is out comes again with the next ones.
      if (out) guest.report = null
      guest.failed = null
    }
  }
}
