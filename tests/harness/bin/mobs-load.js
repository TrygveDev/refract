#!/usr/bin/env node
// What the newer mobs shown as themselves cost a server: the same mobs among the same players, with their looks and with their stand-ins only, in turn on
// the same machine. Or with two builds of Refract in turn, which says what a change of those looks costs.
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { buildFrom } from '../lib/evening/builds.js'
import { profiled, sampleProcess } from '../lib/evening/measure.js'
import { readProfile, readTicks } from '../lib/evening/summary.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { PACKS_ON, packsMade, takePacks } from '../lib/survival/packs.js'
import { driverFor } from '../lib/survival/run.js'
import { ServerView } from '../lib/survival/server.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/mobs-load.js --task <name> [options]
Players stand around a pen in which mobs walk about. Prints how long Refract worked in a tick, and for how much of it their looks are to blame.

  --clients <a,b>   which versions, each measured by itself. Default 1.19.4,1.20.1,1.21.1,1.21.4,1.21.8
  --players <n>     how many of a version stand there, default 10
  --walk            they walk up and down along the pen meanwhile, for what depends on where they are
  --mob <type>      which, default copper_golem
  --wears <item>    what each has on its body, such as red_harness
  --data <nbt>      what else is said of each, such as item:{id:arrow},spawn_item_after_ticks:99999L for an ominous_item_spawner
  --moves <how>     the mob is a display, and all are told in one tick to spin, tip or slide until they are told again, as data packs do, or to count: a text that says another number each time. With walk it can be any mob, and
                    goes on in a circle as fast as a player walks, with --every 1. A mannequin like that takes the place of a player, whom no command lets carry anything
  --every <ticks>   how often that is, default 20
  --going <n>       only so many of them go on, and the others stay as they came. Default all
  --mobs <n>        how many of them walk there, default 32
  --later           they come once the players have the pack, for what is shown as itself only then, such as wind_charge
  --water           the pen is full of water, for what dies on land, such as glow_squid
  --rows            the mob is a boat, such as poplar_boat: each player sits in one there and rows round and round, instead of --mobs
  --machine <n>     no mobs, but a machine of so many sticky pistons with newer blocks between them. Each lifts two or three newer blocks and takes them down again, all on one clock of ten ticks.
                    Over them a piston moves two slime blocks and the nine blocks that stick to those to and fro, which is about what a flying machine moves
  --plain           the machine is of blocks that every game has
  --chests          with full copper chests on one side of the pen and empty chests on the other, for golems that carry
  --shown <a,b>     what newer_mobs is set to, in turn. Default 0,32,32,0
  --config <line>   one more line of this build's settings, such as "smooth_displays = 128"
  --seconds <n>     how long each is measured, default 30
  --perf <seconds>  then look with Linux's perf at what the server spends its time on. A folder for each version, beside the logs
  --before <build>  play with that one too, in the order before, after, after, before, all with their looks. A refract.calcite, a release such as v0.5.0, or the number of a run of real-client.yml
  --plugin <path>   default build/plugin/refract.calcite
  --calcite <exe>   default as in the survival suite
  --log-dir <dir>   the servers' logs
  --out <file>      the numbers`

const WIDE = 10
const mean = list => list.reduce((a, b) => a + b, 0) / list.length

/** Joins, takes the pack, and counts what it is told of. */
async function join (n, protocol, port) {
  const seen = { spawned: 0, packets: 0 }
  const report = { parseErrors: [], handlerErrors: [] }
  const client = new (driverFor(protocol))({ port, protocol, username: `Sees${n}`, trace: null, report, log: () => {} })
  const { observe } = client
  client.observe = (packet, data) => {
    seen.packets++
    if (packet.startsWith('spawn_entity')) seen.spawned++
    for (const list of [client.packets, client.texts, client.collects, client.read]) if (list.length > 200) list.splice(0, 150)
    return observe.call(client, packet, data)
  }
  const connecting = client.connect(60000)
  const offers = takePacks(client)
  await connecting
  for (const by = Date.now() + 15000; !offers[0]?.done; await sleep(50)) if (Date.now() > by) throw new Error('was offered no pack')
  if (offers[0].error) throw new Error(`the pack: ${offers[0].error}`)
  return { client, seen, report }
}

/** Has player `n` sit in a boat of their own and row round and round, once in five seconds. */
async function sitDown (server, client, boat, n) {
  const [x, z] = [(n % 4) * 5 - 7.5, Math.floor(n / 4) * 5 - 7.5]
  await server.order(`summon minecraft:${boat} ${x + 1} -60 ${z} {Tags:["of${n}"]}`)
  await server.order(`ride Sees${n} mount @e[tag=of${n},limit=1]`)
  await sleep(300)
  client.write('steer_boat', { leftPaddle: true, rightPaddle: true })
  let turn = 0
  return setInterval(() => {
    turn += Math.PI / 50
    client.write('vehicle_move', { x: x + Math.cos(turn), y: -60, z: z + Math.sin(turn), yaw: turn * 180 / Math.PI, pitch: 0, onGround: true })
  }, 50)
}

/** What a display is told the `n`th time: a third of a turn about the vertical or about another axis, three blocks up or down again, or another number in two lines. */
function display (how, n, every) {
  if (how === 'count') return `{text:{text:"Top players\\n",color:"gold",extra:[{text:"Someone: ${n} points",color:"white"}]}}`
  const half = n * Math.PI / 3
  const turn = [how === 'tip' ? Math.sin(half) : 0, how === 'spin' ? Math.sin(half) : 0, 0, how === 'slide' ? 1 : Math.cos(half)]
  const list = numbers => `[${numbers.map(x => `${x.toFixed(4)}f`)}]`
  return `{start_interpolation:0,interpolation_duration:${every},transformation:{translation:${list([0, how === 'slide' ? n % 2 * 3 : 0, 0])},left_rotation:${list(turn)},scale:${list([1, 1, 1])},right_rotation:${list([0, 0, 0, 1])}}}`
}

/** Builds a machine of `count` pistons (`--machine`), and gives back how it is switched on or off. */
async function machine (server, count, plain) {
  const rows = Math.ceil(count / 10)
  const row = i => 2 * i - rows + 1
  // Half of them go on note blocks up to 1.18.2, which those games change by themselves beside what moves.
  const blocks = plain ? ['stone', 'bricks', 'oak_planks', 'dirt'] : ['poplar_planks', 'polished_deepslate', 'stripped_poplar_log', 'tuff_bricks']
  for (let i = 0; i < rows; i++) {
    const z = 2 * row(i)
    await server.order(`fill ${-WIDE} -60 ${z} ${WIDE} -58 ${z} minecraft:${blocks[i % blocks.length]}`)
    for (let n = 0; n < Math.min(10, count - 10 * i); n++) {
      const x = 2 * n - WIDE + 1
      await server.order(`setblock ${x} -60 ${z} minecraft:sticky_piston[facing=up]`)
      if (n % 2) await server.order(`setblock ${x} -57 ${z} minecraft:${blocks[(i + n) % blocks.length]}`)
    }
  }
  const [y, x] = [-50, -4]
  await server.order(`setblock ${x} ${y} 0 minecraft:sticky_piston[facing=east]`)
  for (const by of [1, 2]) {
    await server.order(`setblock ${x + by} ${y} 0 minecraft:slime_block`)
    for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) await server.order(`setblock ${x + by} ${y + dy} ${dz} minecraft:${blocks[3]}`)
  }
  await server.order(`setblock ${x + 3} ${y} 0 minecraft:${blocks[3]}`)
  return async on => {
    const what = on ? 'redstone_block' : 'stone'
    for (let i = 0; i < rows; i++) server.backend.command(`fill ${-WIDE} -61 ${2 * row(i)} ${WIDE} -61 ${2 * row(i)} minecraft:${what}`)
    server.backend.command(`setblock ${x - 1} ${y} 0 minecraft:${what}`)
  }
}

/** Has a machine go, from tick to tick by the clock, until what it gives back is called. */
function keepSwitching (switches) {
  let on = false
  const timer = setInterval(() => switches(on = !on), 500)
  return () => clearInterval(timer)
}

/** What a mob is told to do all the time. */
const WALKS = 'at @s run tp @s ^ ^ ^0.215 ~4 0'

/** Has all that `who` says go on in the same tick, once in `every` ticks, until what it gives back is called. */
function keepMoving (server, who, how, every) {
  let going = true
  const done = (async () => {
    for (let n = 1; going; n++) {
      const next = Date.now() + every * 50
      await server.order(`execute as @e[${who}] ${how === 'walk' ? WALKS : `run data merge entity @s ${display(how, n, every)}`}`)
      await sleep(Math.max(0, next - Date.now()))
    }
  })()
  return () => { going = false; return done }
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.19.4,1.20.1,1.21.1,1.21.4,1.21.8' }, players: { type: 'string', default: '10' },
    mob: { type: 'string', default: 'copper_golem' }, wears: { type: 'string' }, data: { type: 'string' }, moves: { type: 'string' }, config: { type: 'string', default: '' }, mobs: { type: 'string', default: '32' }, rows: { type: 'boolean' }, machine: { type: 'string' }, plain: { type: 'boolean' }, walk: { type: 'boolean' }, later: { type: 'boolean' }, water: { type: 'boolean' }, chests: { type: 'boolean', default: false }, before: { type: 'string' }, shown: { type: 'string', default: '0,32,32,0' }, seconds: { type: 'string', default: '30' }, going: { type: 'string' }, every: { type: 'string', default: '20' }, perf: { type: 'string' },
    plugin: { type: 'string' }, calcite: { type: 'string' }, out: { type: 'string' }, 'log-dir': { type: 'string' }
  })
  const going = Number(values.going ?? Infinity)
  const [players, mobs, seconds] = [values.players, values.rows ? values.players : values.machine ? 0 : values.mobs, values.seconds].map(Number)
  const what = values.machine ? `a ${values.plain ? 'plain ' : ''}machine of ${values.machine} pistons` : `${mobs} of ${values.mob}`
  const port = portsFor(taskFrom(values)).backend
  const folder = values['log-dir'] ? path.resolve(values['log-dir']) : path.join(cacheRoot(), 'mobs-load', String(Date.now()))
  fs.mkdirSync(folder, { recursive: true })
  const rows = []
  const own = path.resolve(values.plugin || path.join(repoRoot(), 'build/plugin/refract.calcite'))
  const builds = { after: own, ...values.before && { before: buildFrom(values.before, path.join(cacheRoot(), 'builds', values.before.replace(/\W/g, ''))) } }
  const rounds = values.before ? ['before', 'after', 'after', 'before'].map(build => ({ build, shown: 32 })) : values.shown.split(',').map(n => ({ build: 'after', shown: Number(n) }))
  for (const [round, { build, shown }] of rounds.entries()) {
    const backend = await startCalcite({
      port, calcite: values.calcite, plugin: builds[build], copyLogTo: path.join(folder, `${round}.log`),
      pluginConfig: `${PACKS_ON}newer_mobs = ${shown}\n${build === 'after' ? values.config : ''}\n`, properties: { 'max-players': players + 1, 'spawn-protection': 0 }
    })
    try {
      const server = new ServerView(backend, 'Nobody')
      await packsMade(backend)
      for (const rule of ['spawn_mobs false', 'mob_griefing false', 'advance_time false']) await server.order(`gamerule minecraft:${rule}`)
      // Some burn by day, and in peace there are none of them.
      for (const order of ['time set midnight', 'difficulty normal']) await server.order(order)
      await server.order('forceload add -32 -32 32 32')
      await server.order(`fill ${-WIDE - 1} -60 ${-WIDE - 1} ${WIDE + 1} -58 ${WIDE + 1} minecraft:barrier outline`)
      await server.order(`fill ${-WIDE} -60 ${-WIDE} ${WIDE} -58 ${WIDE} minecraft:${values.water ? 'water' : 'air'}`)
      await server.order('kill @e[type=!player]')
      // Each golem takes 16 at a time, so 27 stacks in each last for the whole of it.
      const items = Array.from({ length: 27 }, (_, slot) => `{Slot:${slot}b,id:"minecraft:apple",count:64}`)
      for (let x = 2 - WIDE; values.chests && x < WIDE; x += 3) {
        await server.order(`setblock ${x} -60 ${-WIDE} minecraft:copper_chest[facing=south]{Items:[${items}]}`)
        await server.order(`setblock ${x} -60 ${WIDE} minecraft:chest[facing=north]`)
      }
      const worn = (values.wears ? `,equipment:{body:{id:"minecraft:${values.wears}"}}` : '') + (values.data ? `,${values.data}` : '')
      const summon = async () => {
        for (let i = 0; i < mobs; i++) await server.order(`summon minecraft:${values.mob} ${(i * 5) % (2 * WIDE - 1) - WIDE + 1} -60 ${(i * 7) % (2 * WIDE - 1) - WIDE + 1} {PersistenceRequired:1b${i < going ? ',Tags:["goes"]' : ''}${worn}}`)
      }
      if (!values.rows && !values.later) await summon()
      const switches = values.machine && await machine(server, Number(values.machine), values.plain)
      for (const version of values.clients.split(',')) {
        const all = []
        const rowing = []
        let walking = false
        let still = null
        try {
          for (let n = 0; n < players; n++) {
            all.push(await join(n, toProtocol(version), backend.port))
            // Nobody is attacked who can't be hurt.
            await server.order(`gamemode creative Sees${n}`)
            await server.order(`tp Sees${n} ${n * 2 - players + 0.5} -60 ${WIDE + 2.5} 180 0`)
          }
          if (values.later) {
            await server.order('kill @e[type=!player]')
            await summon()
          }
          if (values.rows) {
            await server.order('kill @e[type=!player]')
            for (const [n, { client }] of all.entries()) rowing.push(await sitDown(server, client, values.mob, n))
          }
          walking = values.walk
          for (const { client } of all) {
            (async () => { for (let way = 1; walking; way = -way) await client.walkTo(way * (WIDE - 2), WIDE + 2.5, () => !walking) })().catch(() => {})
          }
          if (values.moves) still = keepMoving(server, `type=${values.mob}${going < mobs ? ',tag=goes' : ''}`, values.moves, Number(values.every))
          if (switches) still = keepSwitching(switches)
          // What a join takes isn't what is asked here.
          await sleep(5000)
          for (const { seen } of all) seen.packets = 0
          // Only this one's report is to be there.
          fs.rmSync(path.join(backend.dir, 'debug', 'profiling'), { recursive: true, force: true })
          await server.ask('profile start --local')
          await sleep(seconds * 1000)
          await server.ask('profile stop --local')
          const ticks = readTicks(await profiled(backend.dir))
          if (!ticks) throw new Error('the server gave no profile')
          const wrong = all.flatMap(p => [...p.report.parseErrors, ...p.report.handlerErrors])
          if (wrong.length) throw new Error(`a player couldn't read what came: ${JSON.stringify(wrong[0]).slice(0, 300)}`)
          const row = {
            version, build, shown, micros: Math.round(ticks.refract.mean * 1000 / players * 10) / 10, p99: ticks.refract.p99, whole: ticks.whole.mean, most: ticks.whole.most, late: Math.round(1000 * ticks.late / ticks.ticks) / 10,
            spawned: Math.round(mean(all.map(p => p.seen.spawned))), packets: Math.round(mean(all.map(p => p.seen.packets)) / seconds), longest: readProfile(await server.ask('profile plugins'))?.longest
          }
          rows.push(row)
          console.log(`${version}${values.before ? `, ${build}` : ''}, ${shown} shown at most: ${row.micros} µs of a tick for each player (${row.p99} ms for all in the slowest of a hundred, a whole tick ${row.whole} ms and ${row.most} at most, ${row.late} % of them over 50), ${row.spawned} entities and ${row.packets} packets a second each`)
          if (values.perf) {
            const to = path.join(folder, `${version}-${build}`)
            fs.mkdirSync(to, { recursive: true })
            for (const line of (await sampleProcess(backend.proc.child.pid, Number(values.perf), to)).slice(0, 40)) console.log(line)
          }
        } finally {
          await still?.()
          walking = false
          for (const one of rowing) clearInterval(one)
          for (const { client } of all) await client.quit().catch(() => {})
          await sleep(1500)
        }
      }
    } finally {
      await backend.stop()
    }
  }
  const totals = {}
  for (const version of values.clients.split(',')) {
    const of = pick => rows.filter(r => r.version === version && pick(r)).map(r => r.micros)
    const [without, having] = values.before ? [of(r => r.build === 'before'), of(r => r.build === 'after')] : [of(r => r.shown === 0), of(r => r.shown > 0)]
    if (!without.length || !having.length) continue
    totals[version] = Math.round((mean(having) - mean(without)) * 10) / 10
    console.log(`${version}: ${values.before ? `with ${what} the change takes ${totals[version]} µs more` : `the looks of ${what} take ${totals[version]} µs`} of a tick for each player`)
  }
  if (values.out) writeJson(values.out, { players, mob: values.mob, mobs, machine: values.machine && Number(values.machine), seconds, rows, totals })
  return 0
})
