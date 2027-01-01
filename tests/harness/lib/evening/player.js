// A player on an ordinary evening: builds, digs, opens chests, fights, flies off to new land, goes to the Nether, leaves and comes back.
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { frame } from '../framing.js'
import { hit } from '../survival/entities.js'
import { hasPack, takePacks } from '../survival/packs.js'
import { slowRelay } from '../survival/latency.js'
import { driverFor } from '../survival/run.js'
import { noteChunks } from './chunks.js'
import { fly, roam } from './land.js'
import { MORE, ghosts, wrongItems } from './more.js'
import { WALK, streetOf } from './town.js'

/** The floor of the village stands at this height, over all but the highest mountains. */
export const FLOOR = 140
const WIDE = 11
const APART = 8
const EDGE = 40
export const homeOf = (n, apart = APART) => ({ x: (n % WIDE - 5) * apart, y: FLOOR + 1, z: (Math.floor(n / WIDE) % WIDE - 5) * apart })
export const PORTAL = { x: 0, y: FLOOR + 1, z: EDGE + 4 }
/** The middle of the portal to the End, which lies on the floor. */
export const END_PORTAL = { x: 12, y: FLOOR + 1, z: EDGE + 4 }

/** The same numbers in each run. */
export function numbers (seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// How often each is done, of all that is done.
const EVENING = { build: 4, chest: 3, fight: 3, stroll: 3, fly: 3, land: 1, nether: 1 }
// What nobody does unless they are asked to: past the heights at which the window of a game up to 1.16.5 moves (`docs/dev/WHOLE_HEIGHT.md`).
const PAST_THE_WINDOW = { shaft: 1, sky: 1 }
// Nor dying, as it takes the player's effects along, nor what more.js has.
const SELDOM = { ...PAST_THE_WINDOW, die: 1, mine: 3, farm: 2, breed: 1, trade: 2, village: 1, end: 1, pack: 1, display: 1, town: 1, windows: 3, bed: 1, ride: 1, halls: 1 }

export class EveningPlayer {
  /**
   * `ask(command)` runs a console command and returns its feedback. With `record`, a folder, a 26.4.1 player keeps what the
   * server sent on each visit there, for `xlate --state join --bound clientbound`, and what they were doing. With `apart` the houses are
   * so many blocks from each other, each with a street of its own. With `chunks` the report has each chunk the player's game got. With `line`,
   * `{ rtt, jitter }`, they sit so far from the server (`slowRelay`). Who `refuses` says no to every pack. With `strict` they look whether their game
   * shows what the server has: the blocks before their house after all they do, and what they carry before they leave. `village` is where one of the world's is.
   */
  constructor ({ n, seed = 0, protocol, port, ask, log, stay = 240, only = null, packs = false, record = null, apart, chunks = false, line = null, refuses = false, strict = false, village = null }) {
    Object.assign(this, { n, protocol, port, ask, log, stay, packs, record, line, refuses, strict, village, rtt: line ? line.rtt + line.jitter : 0, offers: [], name: `Eve${n}`, home: homeOf(n, apart), middle: apart ? homeOf(n, apart).x : 0, random: numbers(seed + n + 1), flights: 0, glides: 12000 })
    this.report = { name: this.name, protocol, joins: 0, joinMs: [], putMs: [], deaths: 0, did: {}, failed: {}, lost: [], far: 0, parseErrors: [], handlerErrors: [], ...chunks && { chunks: [] }, ...refuses && { refuses }, ...line && { rtt: line.rtt }, ...strict && { ghosts: [], items: [] } }
    this.plan = [...Object.entries(EVENING).filter(([what]) => !only || only.includes(what)), ...Object.entries(SELDOM).filter(([what]) => only?.includes(what))].flatMap(([what, often]) => Array(often).fill(what))
  }

  async join () {
    const { protocol, name, report, log } = this
    if (this.line) this.relay ??= await slowRelay({ port: 0, target: this.port, ...this.line })
    const port = this.relay?.port ?? this.port
    const client = this.client = new (driverFor(protocol))({ port, protocol, username: name, trace: null, report, log })
    const observe = client.observe
    this.worlds = 0
    this.told = new Set()
    client.observe = (packet, data) => {
      if (packet === 'respawn') this.worlds++
      if (packet === 'update_health' && data.health <= 0) report.deaths++
      // A long evening is not to fill the memory with what a stage of the survival suite looks back at.
      for (const list of [client.packets, client.texts, client.collects, client.read]) if (list.length > 200) list.splice(0, 150)
      return observe.call(client, packet, data)
    }
    const start = Date.now()
    if (this.record && protocol === 779) this.keep(client, path.join(this.record, `${name}-${report.joins + 1}`))
    const connecting = client.connect(60000)
    if (report.chunks) noteChunks(client, protocol, report.chunks)
    const offers = this.offers = this.packs || this.plan.includes('pack') ? takePacks(client, { no: this.refuses, after: this.strict && !this.refuses && this.n % 5 === 0 ? 3000 : 0 }) : []
    await connecting
    // Who has said no isn't asked again.
    if (this.packs && !this.refuses && hasPack(protocol) && !await this.until(() => offers[0]?.done, 10000)) throw new Error('was offered no pack')
    if (offers[0]?.error) throw new Error(`the pack: ${offers[0].error}`)
    report.joinMs.push(Date.now() - start)
    report.joins++
    if (report.joins === 1) {
      await this.ask(`effect give ${name} minecraft:resistance infinite 2 true`)
      await this.ask(`effect give ${name} minecraft:saturation infinite 0 true`)
      for (const [slot, item] of [['hotbar.0', 'cobblestone 64'], ['hotbar.1', 'diamond_pickaxe'], ['hotbar.2', 'iron_sword'], ['armor.chest', 'elytra'], ['armor.head', 'iron_helmet'], ['armor.legs', 'iron_leggings']]) {
        await this.ask(`item replace entity ${name} ${slot} with minecraft:${item}`)
      }
    }
    await this.goHome()
  }

  keep (client, file) {
    const out = fs.createWriteStream(file + '.bin')
    let sent = 0
    this.doing = [[0, 'join', Date.now()]]
    this.note = what => { this.doing.push([sent, what, Date.now()]) }
    client.client.keep = (state, payload) => { if (state === 'configuration' || state === 'play') { out.write(frame(payload)); sent++ } }
    client.client.closed.then(() => { this.note('end'); out.end(); fs.writeFileSync(file + '.json', JSON.stringify(this.doing)) })
  }

  async goHome () {
    const { client, home } = this
    await this.put(home.x + 0.5, home.y, home.z + 0.5)
    if (!await this.until(() => { const p = client.position(); return Math.hypot(p.x - home.x - 0.5, p.z - home.z - 0.5) < 1 && Math.abs(p.y - home.y) < 1 && client.block({ ...home, y: FLOOR })?.air === false }, 15000)) throw new Error('never got home')
    await sleep(300)
  }

  async until (ready, ms) {
    for (const end = Date.now() + ms; ; await sleep(50)) {
      this.client.alive()
      if (await ready()) return true
      if (Date.now() > end) return false
    }
  }

  /**
   * Has the server put the player at `x`, `y` and `z` in the overworld, and waits until their game was told. A game up to 1.16.5 is shown 256
   * blocks of the world, and which ones goes with the player, so where it was put says how much higher than the server's its heights are.
   */
  async put (x, y, z, yaw = 0, pitch = 0) {
    const { client } = this
    const before = client.placed
    const start = Date.now()
    await this.ask(`execute in minecraft:overworld run tp ${this.name} ${x} ${y} ${z} ${yaw} ${pitch}`)
    // Nothing moves in the games from 1.17 on.
    if (this.protocol > 754) return
    // One the server sends for another reason has another height.
    if (!await this.until(() => client.placed !== before && (client.putAt - y) % 64 === 0, 15000)) throw new Error(`their game was never told of a teleport to y ${y}, but to ${client.putAt}`)
    this.report.putMs.push(Date.now() - start)
    client.lift = client.putAt - y
  }

  /** Asks the server how high the player is, and so learns how much higher that is in their game. Returns by how much it was wrong. */
  async level () {
    const { client } = this
    if (this.protocol > 754) return 0
    const before = client.position().y
    const y = Number(/(-?\d+(?:\.\d+)?)d\s*$/.exec((await this.ask(`data get entity ${this.name} Pos[1]`)).join(' '))?.[1])
    if (!Number.isFinite(y)) return 0
    // Who falls meanwhile is somewhere between the two. The windows of an overworld are 64 blocks from each other.
    const [low, high] = [before, client.position().y].sort((a, b) => a - b)
    const wrong = Math.round((y < low ? low - y : y > high ? high - y : 0) / 64) * 64
    client.lift += wrong
    return wrong
  }

  async build () {
    const { client, home } = this
    await this.ask(`item replace entity ${this.name} hotbar.0 with minecraft:cobblestone 64`)
    await client.select(0)
    const row = [-2, -1, 0, 1, 2].map(dx => ({ x: home.x + dx, y: FLOOR, z: home.z + 2 }))
    for (const p of row) { await client.place(p, 1); await sleep(250) }
    await client.select(1)
    let dug = 0
    for (const p of row) {
      const on = { ...p, y: p.y + 1 }
      if (!await this.until(() => client.block(on)?.air === false, 2000)) continue
      await client.dig(on, { ms: client.digMs(on) })
      dug++
      await sleep(300)
    }
    if (dug < row.length) throw new Error(`${row.length - dug} of ${row.length} blocks were never there`)
  }

  async chest () {
    const { client, home } = this
    await client.use({ x: home.x, y: home.y, z: home.z - 2 }, 3)
    if (!await this.until(() => client.screen, 4000)) throw new Error('the chest never opened')
    const { screen } = client
    for (const [slot, button, mode] of [[0, 0, 0], [5, 0, 0], [5, 0, 0], [0, 0, 0], [1, 0, 1], [2, 1, 0], [2, 0, 0]]) {
      await client.clickAs(slot, button, mode, screen)
      await sleep(200)
    }
    await client.closeWindow()
    await sleep(200)
  }

  async fight () {
    const { client, home } = this
    await client.select(2)
    const at = { x: home.x + 0.5, y: home.y, z: home.z + 3.5 }
    await this.ask(`summon minecraft:zombie ${at.x} ${at.y} ${at.z} {Tags:["${this.name}"]}`)
    let id = null
    try {
      if (!await this.until(() => { id = client.entityAt(at, 2, 'zombie'); return id != null }, 4000)) throw new Error('the zombie was never seen')
      for (const end = Date.now() + 20000; client.hasEntity(id) && Date.now() < end; await sleep(650)) { client.alive(); hit(client, id) }
      if (client.hasEntity(id)) throw new Error('the zombie was never beaten')
    } finally {
      // One that stays pushes the player about and stands where the next block goes.
      await this.ask(`kill @e[type=minecraft:zombie,tag=${this.name}]`)
    }
  }

  async stroll () {
    const { client, home, middle } = this
    // Along the street in front of the houses, where nothing stands.
    const street = home.z + 4.5
    const far = Math.max(middle - EDGE, Math.min(middle + EDGE, home.x + (this.random() < 0.5 ? -1 : 1) * (15 + this.random() * 20)))
    await client.walkTo(home.x + 3.5, home.z + 0.5, undefined, 4000)
    await client.walkTo(home.x + 3.5, street, undefined, 4000)
    await client.walkTo(far, street, undefined, 12000, { run: true })
    await client.walkTo(home.x + 3.5, street, undefined, 12000, { run: true })
    await this.goHome()
  }

  /** Into the town, twice along its street at a run, and out again, so that all of it comes anew the next time. */
  async town () {
    const { client } = this
    // A player who dies here comes back at the village. Running to the old street would take them off its edge.
    const { deaths } = this.report
    const died = () => this.report.deaths !== deaths
    const { x, y, z } = streetOf(this.n)
    await this.put(x, y, z, -90)
    if (!await this.until(() => client.position().x > x - 2 && client.block({ x: Math.floor(x), y: FLOOR, z: Math.floor(z) })?.air === false, 10000)) throw new Error('the town never came')
    await sleep(1500)
    for (const to of [x + WALK, x]) {
      if (died()) break
      await client.walkTo(to, z, died, 20000, { run: true })
    }
    await this.goHome()
  }

  /** The way to land this player hasn't seen. */
  away () { return ((this.n * 137.5 + this.flights++ * 53) % 360) - 180 }

  async fly () {
    if (this.protocol < 107) return this.land()
    const { client, home } = this
    const yaw = this.away()
    await this.put(home.x + 0.5, FLOOR + 60, home.z + 0.5, yaw, 20)
    if (!await this.until(() => client.position().y > FLOOR + 40 && client.position().y < FLOOR + 70, 5000)) throw new Error('never got up into the air')
    const far = await fly(client, yaw, 25000)
    this.report.far += far
    if (far < 50) throw new Error(`flew only ${far.toFixed(0)} blocks`)
    await roam(client, yaw, 8000, this.random)
    await this.goHome()
  }

  /** Down a shaft of their own, from the village to water at y 12, and back with a teleport. */
  async shaft () {
    const { client, home } = this
    const [x, z] = [home.x - 3, home.z]
    if (!this.dug) {
      for (const [a, b, block] of [[[x - 1, 10, z - 1], [x + 1, FLOOR - 1, z + 1], 'stone'], [[x, 14, z], [x, FLOOR, z], 'air'], [[x, 12, z], [x, 13, z], 'water']]) await this.ask(`fill ${a.join(' ')} ${b.join(' ')} minecraft:${block}`)
      this.dug = true
    }
    await this.put(x + 0.5, FLOOR + 1, z + 0.5)
    if (!await this.until(() => client.position().y < 20, 15000)) throw new Error(`never came down the shaft: ${client.position().y}`)
    await sleep(1000 + this.random() * 3000)
    const wrong = await this.level()
    if (wrong) throw new Error(`the player's game was ${wrong} blocks off`)
    await this.goHome()
  }

  /** From above the clouds down with an elytra. */
  async sky () {
    if (this.protocol < 107) return this.shaft()
    const { client, home } = this
    const yaw = this.away()
    await this.put(home.x + 0.5, 300, home.z + 0.5, yaw, 35)
    if (!await this.until(() => client.position().y > 280 && client.position().y < 310, 5000)) throw new Error('never got up into the sky')
    // They glide until they are home. Who folds the elytra to wait for the console falls like a stone, and takes the fall along through the teleport.
    let up = true
    const flight = fly(client, yaw, this.glides, undefined, 1e9, () => up)
    flight.catch(() => {})
    try {
      await Promise.race([flight, sleep(this.glides)])
      const at = client.position()
      this.report.far += Math.hypot(at.x - home.x, at.z - home.z)
      const wrong = await this.level()
      if (wrong) throw new Error(`the player's game was ${wrong} blocks off`)
      await this.goHome()
    } finally {
      up = false
      await flight
    }
  }

  /** Dies far from home, keeps what they have as the village's rule says, and comes back. */
  async die () {
    const { client, report, home } = this
    await this.put(home.x + 0.5, FLOOR + 1, home.z + 2.5)
    const [{ deaths }, before] = [report, this.worlds]
    await this.ask(`kill ${this.name}`)
    if (!await this.until(() => report.deaths > deaths, 5000)) throw new Error('never heard of their death')
    // It was meant to be.
    report.deaths = deaths
    if (!await this.until(() => this.worlds > before, 15000)) throw new Error('never came back from death')
    await sleep(1000)
    await this.ask(`effect give ${this.name} minecraft:resistance infinite 2 true`)
    await this.ask(`effect give ${this.name} minecraft:saturation infinite 0 true`)
    if (!await this.until(() => !client.ended, 1000)) throw new Error('left as they came back')
    await this.goHome()
  }

  /** On foot over land of its own. */
  async land () {
    await this.comeDown(() => {
      const a = this.away() * Math.PI / 180
      const far = 150 + this.random() * 350
      return { x: Math.cos(a) * far, z: Math.sin(a) * far, within: 48 }
    })
    await sleep(500)
    this.report.far += await roam(this.client, this.away(), 30000, this.random)
    await this.goHome()
  }

  /** Has the server put the player on the ground somewhere `within` so many blocks of the `x` and `z` that `where()` gives, and waits until their game shows it. */
  async comeDown (where) {
    const { client } = this
    const before = client.placed
    let answer
    for (let tries = 0; tries < 5; tries++) {
      const { x, z, within } = where()
      answer = await this.ask(`spreadplayers ${Math.round(x)} ${Math.round(z)} 0 ${within} false ${this.name}`)
      // Out at sea there is nowhere to stand.
      if (!/could not spread/i.test(answer.join(' '))) break
    }
    // Nobody knows how high that is, so the server is asked once the player's game was told.
    const told = () => this.protocol > 754 || client.placed !== before
    const stands = () => client.position().y < FLOOR && client.block({ ...client.position(), ...floor(client.position()) })
    if (!await this.until(async () => told() && (stands() || (await this.level(), stands())), 15000)) throw new Error(`never came down on land: ${answer.join(' ').slice(0, 120)}`)
  }

  /** Whether the player's game shows what the server has before their house, after they did `what`. Each block that is wrong is told once a visit. */
  async lookAround (what) {
    for (const g of await ghosts(this)) {
      if (this.told.has(g.at)) continue
      this.told.add(g.at)
      this.report.ghosts.push({ time: Date.now(), after: what, ...g })
    }
  }

  async leave () {
    const { client, report } = this
    if (this.strict && !client.ended) {
      try {
        const problems = await wrongItems(this)
        if (!client.ended) for (const problem of problems) report.items.push({ time: Date.now(), after: this.busyWith, problem })
      } catch (e) {
        if (!client.ended) report.handlerErrors.push(`checking inventory: ${e.message}`)
      }
    }
    if (client.ended) report.lost.push({ at: Date.now(), doing: this.busyWith, why: client.ended })
    await this.client.quit()
    this.client = null
  }

  async nether () {
    const { client } = this
    const side = this.random() < 0.5 ? 0.5 : 1.5
    await this.put(PORTAL.x + side, PORTAL.y, PORTAL.z - 2.5)
    await this.until(() => Math.abs(client.position().z - PORTAL.z + 2.5) < 1, 5000)
    await sleep(500)
    const before = this.worlds
    await client.walkTo(PORTAL.x + side, PORTAL.z + 0.5, undefined, 4000)
    if (!await this.until(() => this.worlds > before, 15000)) { await this.goHome(); throw new Error('the portal took the player nowhere') }
    await sleep(10000)
    await this.goHome()
    if (this.worlds < before + 2) throw new Error('never told of the way back')
  }

  /** Plays until `end`, or until `stop()`. Every `stay` seconds or so the player leaves and comes back. */
  async play (stop, joined = () => {}) {
    const { report } = this
    let leaves = Date.now() + this.stay * 1000 * (0.5 + this.random())
    while (!stop()) {
      try {
        if (this.client?.ended) throw new Error(this.client.ended)
        if (!this.client) { this.busyWith = 'join'; await this.join(); joined() }
        if (Date.now() > leaves) {
          await this.leave()
          leaves = Date.now() + this.stay * 1000 * (0.7 + this.random() * 0.6)
          await sleep(5000 + this.random() * 10000)
          continue
        }
        const what = this.plan[Math.floor(this.random() * this.plan.length)]
        this.note?.(what)
        this.busyWith = what
        const { deaths } = report
        try {
          await (MORE[what] ? MORE[what](this) : this[what]())
          if (this.client.ended) throw new Error(this.client.ended)
          if (report.deaths > deaths) throw new Error('died')
          report.did[what] = (report.did[what] ?? 0) + 1
        } catch (e) {
          const why = report.failed[what] ??= []
          why.push(report.deaths > deaths && e.message !== 'died' ? `died, and ${e.message}` : e.message)
          if (this.client.ended) throw e
          await this.goHome()
        }
        if (this.strict) await this.lookAround(what)
        await sleep(500 + this.random() * 2000)
      } catch (e) {
        if (this.client?.ended) report.lost.push({ at: Date.now(), doing: this.busyWith, why: String(this.client.ended).slice(0, 300) })
        else report.handlerErrors.push(`${this.busyWith}: ${e.message}`)
        await this.client?.quit().catch(() => {})
        this.client = null
        await sleep(3000)
      }
    }
    if (this.client) await this.leave().catch(e => report.handlerErrors.push(e.message))
    await this.relay?.close()
    return report
  }
}

const floor = p => ({ x: Math.floor(p.x), y: Math.floor(p.y) - 1, z: Math.floor(p.z) })
