#!/usr/bin/env node
// Every kind of mob, holding and wearing things, right beside players who say yes to the pack, who say no, who let it wait, and who came before it was made.
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, need, run, writeJson } from '../lib/cli.js'
import { BATCH, CHANGES, KINDS, batchesOf, summonOf } from '../lib/mobs-beside.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { pluginFaults } from '../lib/survival/diagnostics.js'
import { PACKS_ON, READY, READY_WITHIN, hasPack, takePacks } from '../lib/survival/packs.js'
import { driverFor } from '../lib/survival/run.js'
import { ServerView } from '../lib/survival/server.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/mobs-beside.js --task <name> [options]
Every kind of mob comes right beside the players, holding and wearing things, and gets others, is hurt, rides and dies. Then all of them stand there as the players join
once more. Nobody may be thrown out, nobody may get what their game can't read, and Refract may have no fault in the server's log.

  --clients <a,b>   which versions, all on one server. Default 1.8.9,1.9.4,1.12.2,1.13.2,1.16.5,1.19.3,1.20.1,1.21.4,1.21.8
  --answers <a,b>   what they say to the pack, one player each. Default yes,no,late,before
                    late: they say nothing until they have seen half of the mobs. before: they come while the server makes its packs for the first time
  --kinds <a,b>     only these mobs
  --plugin <path>   default build/plugin/refract.calcite
  --calcite <exe>   default as in the survival suite
  --log-dir <dir>   the server's log
  --out <file>      what was found`

const FLOOR = -60
const until = async (check, ms) => {
  for (const by = Date.now() + ms; ; await sleep(50)) {
    const got = check()
    if (got || Date.now() > by) return got
  }
}

/** One player: joins as their answer has it, and again whenever they were thrown out. */
class Guest {
  constructor (version, answer, port, folder) {
    Object.assign(this, { version, answer, port, protocol: toProtocol(version), folder, visits: 0 })
    this.name = `${answer}_${version.replaceAll('.', '_')}`.slice(0, 16)
  }

  get title () { return `${this.version}, ${this.answer}` }

  async join () {
    this.report = { parseErrors: [], handlerErrors: [] }
    this.visits++
    const client = this.client = new (driverFor(this.protocol))({ port: this.port, protocol: this.protocol, username: this.name, trace: path.join(this.folder, `${this.name}-${this.visits}.txt`), report: this.report, log: () => {} })
    // Only what is there now counts, and thousands of packets come by.
    const { observe } = client
    client.observe = (packet, data) => {
      for (const list of [client.packets, client.texts, client.collects, client.read]) if (list.length > 200) list.splice(0, 150)
      return observe.call(client, packet, data)
    }
    const connecting = client.connect(75000)
    if (this.answer === 'yes' || this.answer === 'before') this.offers = takePacks(client)
    else this.offers = this.waits(client)
    await connecting
  }

  // Says no at once, or nothing until `says` is called.
  waits (client) {
    const offers = []
    const modern = this.protocol > 775
    const reply = (offer, result) => (modern ? client.client.send.bind(client.client) : client.wire.write.bind(client.wire))('resource_pack_receive', { hash: offer.hash, uuid: offer.uuid, result })
    const heard = offer => {
      offers.push(offer)
      if (this.answer === 'no') reply(offer, 1)
    }
    this.says = async () => {
      for (const offer of offers.splice(0)) {
        reply(offer, 3)
        await (await fetch(offer.url)).arrayBuffer()
        reply(offer, 0)
      }
    }
    if (modern) {
      const { observe } = client
      client.observe = function (name, p) {
        if (name === 'add_resource_pack') heard(p)
        return observe.call(this, name, p)
      }
    } else client.wire.on(this.protocol < 765 ? 'resource_pack_send' : 'add_resource_pack', heard)
    return offers
  }

  /** How many entities the game knows of. */
  sees () { return this.client.bot ? Object.keys(this.client.bot.entities).length : this.client.world.mobs.size }
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.9.4,1.12.2,1.13.2,1.16.5,1.19.3,1.20.1,1.21.4,1.21.8' }, answers: { type: 'string', default: 'yes,no,late,before' },
    kinds: { type: 'string' }, plugin: { type: 'string' }, calcite: { type: 'string' }, out: { type: 'string' }, 'log-dir': { type: 'string' }
  })
  const answers = values.answers.split(',')
  if (answers.some(a => !['yes', 'no', 'late', 'before'].includes(a))) need({}, ['answers'], USAGE)
  const kinds = values.kinds ? KINDS.filter(k => values.kinds.split(',').includes(k)) : KINDS
  const port = portsFor(taskFrom(values)).backend
  const folder = values['log-dir'] ? path.resolve(values['log-dir']) : path.join(cacheRoot(), 'mobs-beside', String(Date.now()))
  fs.mkdirSync(folder, { recursive: true })
  const problems = []
  const guests = values.clients.split(',').flatMap(version => answers.filter(a => a === 'no' || hasPack(toProtocol(version))).map(a => new Guest(version, a, port, folder)))
  const backend = await startCalcite({
    port, calcite: values.calcite, plugin: path.resolve(values.plugin || path.join(repoRoot(), 'build/plugin/refract.calcite')), copyLogTo: path.join(folder, 'server.log'),
    pluginConfig: `debug = true\n${PACKS_ON}`, properties: { 'max-players': guests.length + 1, difficulty: 'normal' },
    // Five faults in a minute would end the round, and there may be more than one to find.
    capabilities: `${fs.readFileSync(path.join(repoRoot(), 'plugin', 'capabilities.toml'), 'utf8')}fault-limit = 0\n`
  })
  const { lines } = backend.proc
  const server = new ServerView(backend, 'Nobody')
  const say = problem => { problems.push(problem); console.log(`WRONG ${problem}`) }
  const here = []

  const comes = async guest => {
    const i = guests.indexOf(guest)
    try {
      await guest.join()
      await server.order(`gamemode creative ${guest.name}`)
      await server.order(`tp ${guest.name} ${(i % 6) - 2.5} ${FLOOR} ${Math.floor(i / 6) - 2.5}`)
      if (!here.includes(guest)) here.push(guest)
    } catch (e) {
      say(`${guest.title}: didn't get in: ${e.message}`)
      here.splice(here.indexOf(guest) >>> 0, 1)
    }
  }
  let mark = 0
  /** What went wrong since the last time, while `what` was done. Who was thrown out comes back. */
  const look = async what => {
    for (const fault of new Set(pluginFaults(lines.slice(mark)))) say(`${what}: ${fault}`)
    mark = lines.length
    for (const guest of [...here]) {
      const { report } = guest
      for (const e of [...report.parseErrors.splice(0), ...report.handlerErrors.splice(0)].slice(0, 3)) say(`${what}: ${guest.title} can't read ${JSON.stringify(e).slice(0, 300)}`)
      if (!guest.client.ended) continue
      say(`${what}: ${guest.title} is out, ${guest.client.ended}`)
      await comes(guest)
    }
  }
  const shows = async (batches, turn = () => {}) => {
    for (const [n, batch] of batches.entries()) {
      await turn(n)
      const what = batch.map(m => m.kind + (m.baby ? ' (young)' : '')).join(' ')
      const before = here.map(g => g.sees())
      let there = 0
      for (const [i, mob] of batch.entries()) if (!/Unable|Invalid|Unknown|failed/i.test((await server.ask(summonOf(mob, i))).join())) there++
      if (!there) say(`${what}: the server summons none of them`)
      await until(() => here.every((g, i) => g.client.ended || g.sees() >= before[i] + there), 3000)
      for (const [i, g] of here.entries()) if (!g.client.ended && g.sees() < before[i] + there) say(`${what}: ${g.title} knows only ${g.sees() - before[i]} of ${there}`)
      for (const change of CHANGES) {
        for (const order of change) await server.ask(order)
        await sleep(250)
      }
      await look(what)
      await server.ask('kill @e[tag=beside]')
      await sleep(400)
      await server.ask('kill @e[type=!player]')
      await look(`${what}, as they die`)
    }
  }
  try {
    for (const rule of ['spawn_mobs false', 'mob_griefing false', 'advance_time false']) await server.order(`gamerule minecraft:${rule}`)
    await server.order('time set midnight')
    await server.order('forceload add -32 -32 32 32')
    // Who comes before the packs are there finds them all, and they change once they have theirs.
    const all = batchesOf(kinds)
    const crowd = async () => { for (const batch of all) for (const [i, mob] of batch.entries()) await server.ask(summonOf(mob, i)) }
    const early = guests.filter(g => g.answer === 'before')
    if (early.length) {
      await crowd()
      await Promise.all(early.map(comes))
      if (lines.some(l => READY.test(l))) say('the packs were there before those who should come before them')
      await look('joining beside all of them before the packs are there')
    }
    if (!await until(() => lines.some(l => READY.test(l)), READY_WITHIN)) throw new Error('the plugin made no packs')
    await until(() => early.every(g => g.client?.ended || g.offers?.[0]?.done), 20000)
    for (const g of early) if (!g.offers?.[0]?.loaded) say(`${g.title}: has no pack: ${g.offers?.[0]?.error ?? 'was offered none'}`)
    await sleep(2000)
    await look('getting the pack beside all of them')
    await server.ask('kill @e[type=!player]')

    await Promise.all(guests.filter(g => g.answer !== 'before').map(comes))
    await look('joining')
    const late = guests.filter(g => g.answer === 'late')
    await shows(all, async n => {
      if (n !== Math.floor(all.length / 2)) return
      await crowd()
      await sleep(1500)
      await Promise.all(late.map(g => g.says?.().catch(e => say(`${g.title}: ${e.message}`))))
      await sleep(2000)
      await look('saying yes late, beside all of them')
      await server.ask('kill @e[type=!player]')
      await sleep(500)
    })

    // All of them stand there, and everybody joins once more.
    await crowd()
    for (const g of here) await g.client.quit().catch(() => {})
    await sleep(1500)
    const again = here.splice(0)
    for (const g of again) if (g.answer === 'before') g.answer = 'yes'
    await Promise.all(again.map(comes))
    await sleep(2000)
    await look('joining beside all of them')
    await server.ask('execute as @e[tag=beside] run data modify entity @s NoAI set value 0b')
    await sleep(5000)
    await look('all of them doing as they like')
  } catch (e) {
    say(e.stack)
  } finally {
    for (const g of here) await g.client.quit().catch(() => {})
    await backend.stop()
  }
  for (const fault of new Set(pluginFaults(lines.slice(mark)))) say(`at the end: ${fault}`)
  console.log(`${problems.length ? 'FAIL' : 'ok'}: ${kinds.length} kinds of mob, ${BATCH} at a time, beside ${guests.length} players (${guests.map(g => g.name).join(', ')}): ${problems.length} problems`)
  if (values.out) writeJson(values.out, { ok: !problems.length, clients: values.clients, answers, kinds, problems, profile: backend.profile })
  return problems.length ? 1 : 0
})
