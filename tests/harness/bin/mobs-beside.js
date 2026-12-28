#!/usr/bin/env node
// Players take the pack, or say no to it, right beside every kind of mob, while those are given things, put them on and drop them, get on each other and off, grow up, change and die.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { FORMAT } from '../lib/data-pack.js'
import { ANSWERS, Guest, SEVERAL_FAULTS, Watch, loads, until } from '../lib/guests.js'
import { KINDS, batchesOf, functionsOf, writeFunctions } from '../lib/mobs-beside.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { PACKS_ON, READY, READY_WITHIN } from '../lib/survival/packs.js'
import { ServerView } from '../lib/survival/server.js'

const USAGE = `usage: node bin/mobs-beside.js --task <name> [options]
A dozen mobs at a time stand around the players, and all of them change every fifth of a second, by themselves. Meanwhile everybody joins and answers the pack. In the end they join beside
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

/** How long somebody stays once they have answered, in ms: Refract hears how the mobs' parts are joined some ticks after that. */
const STAYS = 2000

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
    calciteProperties: SEVERAL_FAULTS
  })
  const { lines } = backend.proc
  const server = new ServerView(backend, 'Nobody')
  server.patience = 60000
  const watch = new Watch()
  const { problems } = watch
  const look = (what, least) => watch.look(what, lines, guests, least)
  const comes = async guest => {
    try {
      await guest.join()
      await server.order(`gamemode spectator ${guest.name}`)
      await server.order(`tp ${guest.name} ${(guests.indexOf(guest) % 6) / 2 - 1.5} -60 ${Math.floor(guests.indexOf(guest) / 6) / 2 - 1.5}`)
    } catch (e) {
      guest.failed = e.message
    }
  }
  const leaves = all => Promise.all(all.map(g => g.leave()))
  const calls = async name => {
    const answer = (await server.ask(`function beside:${name}`)).join(' / ')
    if (!/Executed|Running/i.test(answer)) throw new Error(`function ${name}: ${answer}`)
  }
  /** Takes all mobs away. One left over would be there with the next ones too, and a slime that splits soon makes hundreds. */
  const goes = async name => {
    await calls(`${name}/gone`)
    await sleep(1500)
    if ((await server.ask('execute if entity @e[tag=beside]')).some(l => /passed/i.test(l))) throw new Error('some mobs are still there after they were taken away')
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
    await goes(name)
    look(`${what}, as they die`)
  }
  try {
    loads(backend)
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
      await goes('all')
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
    watch.say('the round', e.stack)
  } finally {
    await leaves(guests)
    await backend.stop()
  }
  look('the end')
  const slow = lines.filter(l => /One tick took/.test(l))
  if (slow.length) console.log(`${slow.length} ticks took long, such as: ${slow.at(-1)}`)
  const joined = come.reduce((sum, g) => sum + g.visits, 0)
  console.log(`${problems.length ? 'FAIL' : 'ok'}: ${kinds.length} kinds of mob in ${batches.length} groups, ${guests.length} players, ${joined} joins beside them, ${guests.reduce((sum, g) => sum + g.loaded, 0)} times with the pack: ${problems.length} problems`)
  if (values.out) writeJson(values.out, { ok: !problems.length, clients: values.clients, answers, kinds, joined, problems, profile: backend.profile })
  return problems.length ? 1 : 0
})
