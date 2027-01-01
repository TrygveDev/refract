// A bot that does with a server's resource packs what a game from 1.20.3 on does, which holds several: it fetches them one after the other while its
// player goes on, keeps each file for the next visit, and loads them when none is on its way any more. Read in the games from 1.20.4 to 1.21.8.
import crypto from 'node:crypto'
import { MineflayerDriver } from './survival/driver-mineflayer.js'

const [LOADED, DECLINED, FAILED, ACCEPTED, DOWNLOADED, DISCARDED] = [0, 1, 2, 3, 4, 7]

/** What the server has a client play, by its name: a client is told that in place of a number. */
const soundIn = {
  named_sound_effect: p => p.soundName,
  custom_sound_effect: p => p.soundName,
  sound_effect: p => p.sound?.data?.soundName ?? p.sound?.soundName ?? p.soundEvent?.resource
}

export class PackGame {
  /**
   * `kept` is what this player's game has in its folder of packs, by `<uuid> <sha1>`, and goes with them from visit to visit. The player says yes when `says`, a
   * promise, comes true, and no when it comes false. `get(url)` fetches a pack: its bytes, or null.
   */
  constructor ({ port, protocol, username, kept = new Map(), says = Promise.resolve(true), get = fetchPack, trace, log = () => {} }) {
    this.report = { parseErrors: [], handlerErrors: [] }
    this.bot = new MineflayerDriver({ port, protocol, username, report: this.report, trace, log })
    Object.assign(this, { username, kept, says, get })
    /** Every pack it was offered, in that order: `{ uuid, hash, url, said, taken, removed, fetched, past }`, where `taken` says whether it is loaded now and `past` whether it is sure to have begun with it. */
    this.offers = []
    /** When it had loaded all of them, each time. */
    this.loads = []
    this.heard = []
    this.working = false
  }

  async join (ms = 60000) {
    const joined = this.bot.connect(ms)
    const { wire } = this.bot
    wire.on('add_resource_pack', offer => this.offered(offer))
    wire.on('remove_resource_pack', ({ uuid }) => {
      for (const o of this.offers) {
        if (uuid && o.uuid !== uuid) continue
        Object.assign(o, { removed: true, taken: false })
        // A game accepts a pack first, and then puts the download among what it has to do. If the pack is taken back in between, it never fetches it.
        if (!o.past) o.waits = false
      }
    })
    // It takes what comes in turn, so by now it is through with each offer before this.
    wire.on('ping', () => { for (const o of this.offers) o.past = true })
    for (const [packet, name] of Object.entries(soundIn)) wire.on(packet, p => { const sound = name(p); if (sound) this.heard.push(sound) })
    await joined
    return this
  }

  answer (offer, result) {
    offer.said.push(result)
    if (!this.bot.ended) this.bot.wire.write('resource_pack_receive', { uuid: offer.uuid, result })
  }

  async offered ({ uuid, hash, url }) {
    const offer = { uuid, hash, url, said: [], taken: false, removed: false, fetched: false, past: false }
    this.offers.push(offer)
    const yes = await this.says
    if (!yes) return this.answer(offer, DECLINED)
    offer.waits = true
    this.answer(offer, ACCEPTED)
    if (!this.working) await this.work()
  }

  async work () {
    this.working = true
    // The server's word that a pack is to go again can be right behind it.
    await new Promise(resolve => setTimeout(resolve, 50))
    for (let offer; (offer = this.offers.find(o => o.waits));) {
      offer.waits = false
      const name = `${offer.uuid} ${offer.hash}`
      let bytes = this.kept.get(name)
      if (!bytes) {
        bytes = await this.get(offer.url).catch(() => null)
        if (bytes && crypto.createHash('sha1').update(bytes).digest('hex') !== offer.hash) bytes = null
        offer.fetched = Boolean(bytes)
        if (bytes) this.kept.set(name, bytes)
      }
      // Of one that was taken away meanwhile it says nothing more.
      if (offer.removed) continue
      offer.ready = Boolean(bytes)
      if (bytes) this.answer(offer, DOWNLOADED)
      else {
        // What else isn't loaded yet goes with it, in one breath.
        this.answer(offer, FAILED)
        for (const o of this.offers) {
          if ((!o.ready && !o.waits) || o.taken || o.removed) continue
          Object.assign(o, { ready: false, waits: false, removed: true })
          this.answer(o, DISCARDED)
        }
      }
      if (this.offers.some(o => o.waits)) continue
      const news = this.offers.filter(o => o.ready && !o.taken && !o.removed)
      for (const o of news) { o.taken = true; this.answer(o, LOADED) }
      if (news.length) this.loads.push(Date.now())
    }
    this.working = false
  }

  /** What is wrong with what it was sent. */
  faults () {
    this.bot.alive()
    return [...this.report.parseErrors, ...this.report.handlerErrors].map(e => JSON.stringify(e))
  }

  quit () { return this.bot.quit() }
}

async function fetchPack (url) {
  const answer = await fetch(url)
  return answer.ok ? Buffer.from(await answer.arrayBuffer()) : null
}
