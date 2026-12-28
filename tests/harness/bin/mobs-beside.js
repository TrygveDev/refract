#!/usr/bin/env node
// Players take the pack, or say no to it, right beside every kind of mob, while those are given things, put them on and drop them, get on each other and off, grow up, change and die.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { FORMAT } from '../lib/data-pack.js'
import { KINDS, batchesOf, functionsOf, writeFunctions } from '../lib/mobs-beside.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { pluginFaults } from '../lib/survival/diagnostics.js'
import { PACKS_ON, READY, READY_WITHIN, hasPack, takePacks } from '../lib/survival/packs.js'
import { driverFor } from '../lib/survival/run.js'
import { ServerView } from '../lib/survival/server.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/mobs-beside.js --task <name> [options]
A dozen mobs at a time stand around the players, and all of them change every other tick, by themselves. Meanwhile everybody joins and answers the pack. In the end they join beside
all mobs at once. Nobody may be thrown out or get what their game can't read, and Refract may have no fault in the server's log.

  --clients <a,b>   which versions, all on one server. Default 1.8.9,1.9.4,1.12.2,1.13.2,1.16.5,1.18.2,1.20.1,1.21.4,1.21.8,1.21.11
  --answers <a,b>   what they say to the pack, one player each. Default stays,yes,slow,no
                    yes: at once. slow: after half a second to four, another each time. stays: joins once, before the server has made its packs, and sees all of it
  --kinds <a,b>     only these mobs
  --rounds <n>      how often each dozen is joined beside. Default 2
  --plugin <path>   default build/plugin/refract.calcite
  --calcite <exe>   default as in the survival suite
  --log-dir <dir>   the server's log
  --out <file>      what was found`

const ANSWERS = ['stays', 'yes', 'slow', 'no']
/** How long somebody stays once they have answered, in ms: Refract hears how the mobs' parts are joined some ticks after that. */
const STAYS = 2000

const until = async (check, ms) => {
  for (const by = Date.now() + ms; ; await sleep(50)) {
    const got = check()
    if (got || Date.now() > by) return got
  }
}

/** One player, who joins again and again. */
class Guest {
  constructor (version, answer, port) {
    Object.assign(this, { version, answer, port, protocol: toProtocol(version), visits: 0, loaded: 0 })
    this.name = `${answer}_${version.replaceAll('.', '_')}`
    this.title = `${version} (${answer})`
  }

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
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.9.4,1.12.2,1.13.2,1.16.5,1.18.2,1.20.1,1.21.4,1.21.8,1.21.11' }, answers: { type: 'string', default: ANSWERS.join(',') },
    kinds: { type: 'string' }, rounds: { type: 'string', default: '2' }, plugin: { type: 'string' }, calcite: { type: 'string' }, out: { type: 'string' }, 'log-dir': { type: 'string' }
  })
  const answers = values.answers.split(',')
  for (const a of answers) if (!ANSWERS.includes(a)) throw new Error(`no answer ${a}, only ${ANSWERS.join(', ')}`)
  const kinds = values.kinds ? KINDS.filter(k => values.kinds.split(',').includes(k)) : KINDS
  const port = portsFor(taskFrom(values)).backend
  const folder = path.resolve(values['log-dir'] ?? path.join(cacheRoot(), 'mobs-beside', String(Date.now())))
  fs.mkdirSync(folder, { recursive: true })
  const guests = values.clients.split(',').flatMap(version => answers.map(a => new Guest(version, a, port)))
  const batches = batchesOf(kinds)
  const functions = functionsOf(batches)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-mobs-beside-'))
  writeFunctions(path.join(dir, 'world'), functions, FORMAT)
  const backend = await startCalcite({
    port, dir, calcite: values.calcite, plugin: path.resolve(values.plugin ?? path.join(repoRoot(), 'build/plugin/refract.calcite')), copyLogTo: path.join(folder, 'server.log'),
    pluginConfig: `debug = true\n${PACKS_ON}`, properties: { 'max-players': guests.length + 1, difficulty: 'normal' },
    // Five faults in a minute would end the round, and there may be more than one to find.
    capabilities: `${fs.readFileSync(path.join(repoRoot(), 'plugin', 'capabilities.toml'), 'utf8')}fault-limit = 0\n`
  })
  const { lines } = backend.proc
  const server = new ServerView(backend, 'Nobody')
  const problems = []
  let mark = 0
  /** What went wrong since the last time, while `what` was done. */
  const look = what => {
    const say = problem => { problems.push({ what, problem }); console.log(`WRONG ${what}: ${problem}`) }
    const found = Map.groupBy(pluginFaults(lines.slice(mark)), l => l)
    mark = lines.length
    for (const [fault, all] of found) say(`${fault}${all.length > 1 ? ` (${all.length} times)` : ''}`)
    for (const guest of guests) {
      if (!guest.report) continue
      const errors = [...guest.report.parseErrors.splice(0), ...guest.report.handlerErrors.splice(0)].map(e => JSON.stringify(e).slice(0, 300))
      if (errors.length) say(`${guest.title} can't read ${errors.length}, the first ${errors[0]}`)
      const offer = guest.offers?.[0]
      if (guest.failed) say(`${guest.title} didn't get in: ${guest.failed}`)
      else if (guest.client.ended) say(`${guest.title} is thrown out: ${guest.client.ended}`)
      else if (hasPack(guest.protocol) && guest.answer !== 'no' && !offer?.loaded) say(`${guest.title} has no pack: ${offer?.error ?? 'was offered none'}`)
      else if (offer?.loaded) guest.loaded++
      // Who is out comes again with the next ones.
      if (guest.failed || guest.client.ended) guest.report = null
      guest.failed = null
    }
  }
  const comes = async guest => {
    try {
      await guest.join()
      await server.order(`gamemode spectator ${guest.name}`)
      await server.order(`tp ${guest.name} ${(guests.indexOf(guest) % 6) / 2 - 1.5} -60 ${Math.floor(guests.indexOf(guest) / 6) / 2 - 1.5}`)
    } catch (e) {
      guest.failed = e.message
    }
  }
  const leaves = all => Promise.all(all.map(async g => {
    g.report = null
    await g.client?.quit().catch(() => {})
  }))
  const calls = async name => {
    const answer = (await server.ask(`function beside:${name}`)).join(' / ')
    if (!/Executed|Running/i.test(answer)) throw new Error(`function ${name}: ${answer}`)
  }
  const stay = guests.filter(g => g.answer === 'stays')
  const come = guests.filter(g => g.answer !== 'stays')
  /** Everybody joins while the mobs of `name` change. */
  const joins = async (name, what) => {
    const all = [...come, ...stay.filter(g => !g.report)]
    await calls(`${name}/summon`)
    await calls(`${name}/turn0`)
    await Promise.all(all.map(comes))
    await until(() => all.every(g => g.failed || g.answered), 20000)
    await sleep(STAYS)
    await calls(`${name}/end`)
    look(what)
    await server.ask('kill @e[type=!player]')
    await sleep(300)
    look(`${what}, as they die`)
  }
  try {
    for (const rule of ['spawn_mobs false', 'mob_drops false', 'advance_time false']) await server.order(`gamerule minecraft:${rule}`)
    await server.order('time set midnight')
    await server.order('forceload add -32 -32 32 32')
    if (stay.length) {
      await calls('all/summon')
      await calls('all/turn0')
      await Promise.all(stay.map(comes))
      if (lines.some(l => READY.test(l))) console.log('The packs were there before the first players')
      await until(() => lines.some(l => READY.test(l)), READY_WITHIN)
      await until(() => stay.every(g => g.failed || g.answered), 20000)
      await sleep(STAYS)
      await calls('all/end')
      look('all of them, and the packs come later')
      await server.ask('kill @e[type=!player]')
    }
    if (!await until(() => lines.some(l => READY.test(l)), READY_WITHIN)) throw new Error('the plugin made no packs')
    for (let round = 1; round <= Number(values.rounds); round++) {
      for (const [n, batch] of batches.entries()) {
        await joins(`b${n}`, batch.map(m => m.kind + (m.baby ? ' (young)' : '')).join(' '))
        await leaves(come)
      }
      await joins('all', 'all of them')
      await leaves(come)
    }
    // And as they like, for all who are still there.
    await Promise.all(come.map(comes))
    await server.order('gamerule minecraft:mob_griefing false')
    await calls('all/summon')
    await server.ask('execute as @e[tag=beside] run data modify entity @s NoAI set value 0b')
    await sleep(8000)
    look('all of them doing as they like')
  } catch (e) {
    problems.push({ what: 'the round', problem: e.stack })
    console.log(`WRONG ${e.stack}`)
  } finally {
    await leaves(guests)
    await backend.stop()
  }
  look('the end')
  const joined = come.reduce((sum, g) => sum + g.visits, 0)
  console.log(`${problems.length ? 'FAIL' : 'ok'}: ${kinds.length} kinds of mob in ${batches.length} groups, ${guests.length} players, ${joined} joins beside them, ${guests.reduce((sum, g) => sum + g.loaded, 0)} times with the pack: ${problems.length} problems`)
  if (values.out) writeJson(values.out, { ok: !problems.length, clients: values.clients, answers, kinds, joined, problems, profile: backend.profile })
  return problems.length ? 1 : 0
})
