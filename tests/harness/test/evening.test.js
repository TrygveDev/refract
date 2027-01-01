import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { glide, lookVector } from '../lib/evening/glide.js'
import { fly, open, roam } from '../lib/evening/land.js'
import { EveningPlayer, homeOf, numbers } from '../lib/evening/player.js'
import { callerMoves } from '../lib/survival/driver-mineflayer.js'
import { noteChunks, sameChunks, toldChunks } from '../lib/evening/chunks.js'
import { callersIn, pluginsOwn } from '../lib/evening/measure.js'
import { averages, joinsOf, orderOf } from '../lib/evening/pair.js'
import { ghosts, MORE } from '../lib/evening/more.js'
import { WINDOWS } from '../lib/evening/visits.js'
import { menuNames } from '../lib/survival/menu.js'
import { growing, notClean, readMspt, readProfile, readThreads, readTicks, summarize, told, warnings, wrong } from '../lib/evening/summary.js'
import { byName, recordIn, sizeOf } from '../lib/evening/weigh.js'

/** A clock that is there as soon as somebody waits for it. */
function clock () {
  let ms = 0
  return { now: () => ms, sleep: async more => { ms += more } }
}

test('a trade interrupted by death still fails, with the sale count and the emeralds on the ground', async () => {
  const player = new EveningPlayer({ n: 1, protocol: 773, strict: true })
  let held = 6
  player.ask = async command => {
    if (command.startsWith('clear ')) return [`Found ${command.includes('emerald') ? held : 0} matching`]
    if (command.includes('Offers.Recipes')) return ['Villager has the following entity data: {maxUses:99}']
    if (command.includes('Item.count')) return ['Item has the following entity data: 6']
    return []
  }
  player.client = {
    alive () {}, slots: () => ({ 42: true }), select () {}, entityAt: () => 1, useEntity () {},
    screen: { trades: [{}], read: () => true }, write () {}, closeWindow () {},
    clickAs () { held = 0; player.report.deaths++ }
  }
  await assert.rejects(MORE.trade(player), /0 sales.*6 emeralds on the ground/)
  assert.equal(player.report.items.length, 1)
  assert.equal(player.report.items[0].after, 'trade')
})

/** A client on land where `solid(x, y, z)` says what is there. */
function clientOn (solid, at) {
  const sent = []
  return {
    sent, at,
    alive () {}, selfId: () => 1, write () {}, inAir () {},
    position () { return { ...this.at } },
    block: p => solid(p.x, p.y, p.z) ? { air: false, name: 'stone' } : { air: true, name: 'air' },
    soar (p, onGround) { this.at = { x: p.x, y: p.y, z: p.z }; sent.push({ ...p, onGround }) }
  }
}

test('an elytra carries a player far for the height it takes', () => {
  assert.equal(Math.round(lookVector(0, 0).z), 1)
  let motion = { x: 0, y: -0.1, z: 0 }
  let [far, down] = [0, 0]
  for (let n = 0; n < 400; n++) { motion = glide(motion, 0, n < 25 ? 35 : 4); far += motion.z; down -= motion.y }
  assert.ok(far > 400 && far < 600, `${far} blocks`)
  assert.ok(down > 40 && down < 90, `${down} blocks down`)
  assert.ok(Math.abs(motion.x) < 1e-9)
})

test('a flight ends before the hill, not in it', async () => {
  const hill = clientOn((x, y, z) => y < 0 || z >= 12, { x: 0.5, y: 30, z: 0.5 })
  await fly(hill, 0, 4000, clock())
  assert.ok(hill.at.z <= 11.7, `${hill.at.z}`)
  assert.ok(hill.sent.every(p => !p.onGround))
})

test('a flier the server puts back goes on from there', async () => {
  const sky = clientOn((x, y, z) => y < 0 || z >= 30, { x: 0.5, y: 60, z: 0.5 })
  const { soar } = sky
  let back = null
  sky.soar = function (p, onGround) {
    soar.call(this, p, onGround)
    if (!back && p.z > 5) { back = this.sent.length; this.at = { x: 0.5, y: 60, z: 0.5 } }
  }
  await fly(sky, 0, 2500, clock())
  const next = sky.sent[back]
  assert.ok(next.z < 1 && next.y > 59, JSON.stringify(next))
})

test('a flier falls before they open the elytra, for on the ground the server refuses it', async () => {
  const sky = clientOn((x, y, z) => y < 0, { x: 0.5, y: 200, z: 0.5 })
  let falls = false
  let opened = null
  sky.write = (name, params) => { if (params.actionId === 'start_fall_flying') opened = falls }
  const { soar } = sky
  sky.soar = function (p, onGround) { falls ||= !onGround && p.y < 200; soar.call(this, p, onGround) }
  await fly(sky, 0, 500, clock())
  assert.equal(opened, true)
})

test('a flier says nothing before the server knows that they are where it has put them', async () => {
  const sky = clientOn((x, y, z) => y < 0, { x: 0.5, y: 200, z: 0.5 })
  const said = []
  let ticks = 0
  Object.defineProperty(sky, 'unanswered', { get: () => ++ticks < 4 })
  sky.write = name => said.push(name)
  const { soar } = sky
  sky.soar = function (p, onGround) { said.push('move'); soar.call(this, p, onGround) }
  await fly(sky, 0, 500, clock())
  assert.ok(ticks >= 4)
  assert.deepEqual(said.slice(0, 3), ['move', 'entity_action', 'move'])
})

test('a flier who is to stay up waits for the land, however long it takes', async () => {
  const sky = clientOn((x, y, z) => y < 0, { x: 0.5, y: 200, z: 0.5 })
  const time = clock()
  const { block } = sky
  sky.block = function (p) { return p.z > 20 && time.now() < 6000 ? null : block.call(this, p) }
  await fly(sky, 0, 500, time, 25, () => time.now() < 10000)
  assert.ok(sky.at.z > 40, `${sky.at.z}`)
})

test('mineflayer says no place of its own while the caller moves the player, but answers a teleport', () => {
  const said = []
  const client = { write (name, params) { said.push([name, params.x]) } }
  callerMoves(client)
  client.write('position', { x: 1 })
  client.callerMoves = true
  client.moveAsCaller({ x: 2 })
  client.write('position', { x: 2 })
  client.write('look', {})
  client.write('teleport_confirm', {})
  client.write('position_look', { x: 3 })
  client.write('position_look', { x: 3 })
  client.write('arm_animation', {})
  client.callerMoves = false
  client.write('position', { x: 4 })
  assert.deepEqual(said, [['position', 1], ['position_look', 2], ['teleport_confirm', undefined], ['position_look', 3], ['arm_animation', undefined], ['position', 4]])
})

test('a flier over land that is not there yet sends nothing, as the game does', async () => {
  const edge = clientOn((x, y, z) => y < 0, { x: 0.5, y: 200, z: 0.5 })
  const { block } = edge
  edge.block = function (p) { return p.z >= 20 ? null : block.call(this, p) }
  await fly(edge, 0, 8000, clock())
  assert.ok(edge.sent.length > 10)
  // A server that lets nobody fly throws out who stays at one height.
  for (const [i, p] of edge.sent.entries()) if (i) assert.ok(p.z > edge.sent[i - 1].z, `twice at ${JSON.stringify(p)}`)
})

test('on foot a player steps up one block and never stands in one', async () => {
  const solid = (x, y, z) => y < (z >= 3 ? 1 : 0)
  const walker = clientOn(solid, { x: 0.5, y: 0, z: 0.5 })
  await roam(walker, 0, 1800, () => 0, clock())
  assert.equal(walker.at.y, 1)
  assert.ok(walker.at.z > 4)
  for (const p of walker.sent) for (const dz of [-0.3, 0.3]) assert.ok(open(walker, p.x, p.y + 0.01, p.z + dz), JSON.stringify(p))
})

test('a walker who died goes on from the spawn', async () => {
  const walker = clientOn((x, y, z) => y < 0, { x: 0.5, y: 0, z: 0.5 })
  const { soar } = walker
  let died = null
  walker.soar = function (p, onGround) {
    soar.call(this, p, onGround)
    if (!died && this.sent.length === 10) { died = 10; this.at = { x: 100.5, y: 0, z: 0.5 } }
  }
  await roam(walker, 0, 1000, () => 0, clock())
  assert.ok(walker.sent.slice(died).every(p => p.x > 100), JSON.stringify(walker.sent[died]))
})

test('every player has a house of their own, and the same evening each time', () => {
  assert.equal(new Set(Array.from({ length: 110 }, (_, n) => JSON.stringify(homeOf(n)))).size, 110)
  const [a, b] = [numbers(7), numbers(7)]
  for (let n = 0; n < 20; n++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1) }
})

/** A player whose game is at `raw`, by its own heights, and `lift` higher than the server's by the bot's account. */
function playerAt (raw, lift, ask) {
  const player = new EveningPlayer({ n: 0, protocol: 754, port: 0, ask, log () {} })
  player.client = { raw, lift, placed: 0, putAt: null, alive () {}, position () { return { x: 0.5, y: this.raw - this.lift, z: 0.5 } } }
  return player
}

test('a teleport that waits for its chunks is waited for, and says itself how high the game has the world', async () => {
  // From y 141 to y 300, where the game has everything 64 blocks lower. The server knows of it at once, and the game later.
  const player = playerAt(141, 0, async command => {
    setTimeout(() => Object.assign(player.client, { raw: 236, putAt: 236, placed: 1 }), 150)
    return [`${command.startsWith('data') ? 'Eve0 has the following entity data: 300.0d' : 'Teleported Eve0'}`]
  })
  await player.put(0.5, 300, 0.5)
  assert.deepEqual([player.client.lift, player.client.position().y], [-64, 300])
  assert.ok(player.report.putMs[0] >= 100, `${player.report.putMs}`)
})

test('a player who falls while the server is asked is in no other window for it', async () => {
  const falls = playerAt(140, -64, async () => { falls.client.raw -= 30; return ['Eve0 has the following entity data: 190.5d'] })
  assert.equal(await falls.level(), 0)
  // And one whose game is 64 blocks off is found out.
  const off = playerAt(76, 0, async () => ['Eve0 has the following entity data: 12.0d'])
  assert.deepEqual([await off.level(), off.client.lift], [64, 64])
})

test('who comes down from the sky glides until they are home, however long the console takes', async () => {
  const client = Object.assign(clientOn((x, y, z) => y < 141, { x: 0.5, y: 141, z: 0.5 }), { lift: 0, placed: 0, putAt: null, folded: 0, inAir (on) { if (!on) this.folded = this.sent.length } })
  let asked = 0
  const player = new EveningPlayer({
    n: 0, protocol: 754, port: 0, log () {},
    ask: async command => {
      const to = /run tp \S+ (\S+) (\S+) (\S+)/.exec(command)
      if (to) {
        Object.assign(client, { at: { x: +to[1], y: +to[2], z: +to[3] }, putAt: +to[2], placed: client.placed + 1 })
        return ['Teleported Eve0']
      }
      asked = client.sent.length
      // It answers once the game has moved four times more. On a busy computer that takes a while.
      for (const end = Date.now() + 10000; client.sent.length < asked + 4 && Date.now() < end;) await new Promise(resolve => setTimeout(resolve, 10))
      return [`Eve0 has the following entity data: ${client.at.y}d`]
    }
  })
  Object.assign(player, { client, glides: 200 })
  await player.sky()
  assert.ok(asked > 0 && client.folded >= asked + 4, `folded the elytra after ${client.folded} of its moves, asked after ${asked}`)
  assert.equal(client.at.y >= 141, true)
})

test('what `/profile plugins` and `/mspt` say is read', () => {
  const profile = readProfile(['Plugins  (1, since each loaded; ms/t is own time a tick over the last minute)', '  refract 0.1.0 (native)  2.40 ms/t  269089 calls  32.0 µs a call  max 24.44 ms  1 over budget, 2 faults  heap 15 KB', '    by handler: net 8618.95 ms (100%)  ·  on_load 3.31 ms (0%)'])
  assert.deepEqual({ ...profile, heap: Math.round(profile.heap * 1024) }, { perTick: 2.4, calls: 269089, perCall: 0.032, longest: 24.44, overBudget: 1, faults: 2, heap: 15, handlers: { net: 8618.95, on_load: 3.31 } })
  assert.equal(readProfile(['Plugins  (0)']), null)
  assert.deepEqual(readMspt(['  10s avg 5.74  p50 3.56  p95 17.82  p99 26.19  max 31.12 ms', '   1m avg 5.37  p50 3.34  p95 17.02  p99 49.71  max 75.42 ms']), { avg: 5.37, p50: 3.34, p95: 17.02, p99: 49.71, max: 75.42 })
})

test('the ticks of a profile are told whole, and Refract in them', () => {
  const ticks = Array.from({ length: 100 }, (_, n) => [(n + 1) * 1e6, n * 1e5])
  assert.deepEqual(readTicks({ ticks }), { ticks: 100, late: 50, whole: { mean: 50.5, middle: 51, p95: 96, p99: 100, most: 100 }, refract: { mean: 4.95, middle: 5, p95: 9.5, p99: 9.9, most: 9.9 } })
  assert.equal(readTicks(null), null)
  const long = readTicks({ ticks, count: 12000, summary: { total_work_ns: 360e9, plugin_ns: 24e9 } })
  assert.deepEqual(long.all, { ticks: 12000, whole: 30, plugins: 2 })
  assert.equal(long.ticks, 100)
})

test('what a thread ran and waited is told for each tick', () => {
  const samples = [{ threads: { 'Server thread': [1000, 50] } }, {}, { threads: { Light: [30, 0], 'Server thread': [5000, 450], Saver: [0, 0] } }]
  assert.deepEqual(readThreads(samples, 100), [['Server thread', 40, 4], ['Light', 0.3, 0]])
  assert.equal(readThreads([{}, {}], 100), null)
  assert.equal(readThreads(samples, undefined), null)
})

test('an evening comes down to memory a player, and what stayed after they left', () => {
  const samples = [[0, 100], [5, 100], [20, 180], [30, 200], [40, 220], [50, 240], [65, 150], [75, 140]].map(([at, mb]) => ({ at, private: mb, resident: mb, cpu: at / 1000, load: 0.5 }))
  const s = summarize({ players: 10, samples, profiles: [], late: [], stray: [], marks: { empty: 0, coming: 10, playing: 20, leaving: 60, left: 60, end: 80 }, people: [{ protocol: 47, joins: 2, joinMs: [300, 400], did: { build: 3 }, failed: { chest: ['never opened'] }, lost: [], far: 12, parseErrors: [], handlerErrors: [] }] })
  assert.deepEqual(s.memory, { empty: 100, quarters: [180, 200, 220, 240], most: 240, left: 140, perPlayer: 14, grew: 4 })
  assert.equal(growing(s, 4), null)
  assert.match(growing(s, 3), /^KEEPS GROWING: 4 MiB more for each of 10 players .* over the limit of 3 .* 180, 200, 220, 240 MiB/)
  assert.match(growing({ memory: { quarters: [180, null, 220, 240], grew: 24 } }, 30), /isn't known/)
  assert.deepEqual([s.done, s.failed, s.refract], [{ build: 3 }, { chest: ['47: never opened'] }, null])
  assert.ok(told(s).some(l => l.includes('chest failed 1x: 47: never opened')))
})

test('the heap is a peak and a slow join belongs to the whole session, outside the profile of play', () => {
  const profiles = [2, 3, 4, 5, 6, 7].map((heap, i) => ({ at: 10000 * i, text: [`  refract (native)  1 ms  20 calls  5.0 µs a call  max ${i === 0 ? 9 : 1} ms  heap ${heap} MB`], mspt: [] }))
  const s = summarize({ players: 1, samples: [], profiles, late: [], stray: [], marks: { empty: 0, coming: 0, playing: 0, leaving: 40000, left: 41000, end: 50000 }, people: [] })
  assert.deepEqual(s.refract.peakHeap, [3, 4, 5, 6])
  assert.equal(s.refract.longest, 1)
  assert.equal(s.refract.longestIncludingJoins, 9)
})

test('two builds play in turn, so that a machine that slows down does so for both', () => {
  assert.deepEqual(orderOf(2), ['before', 'after', 'after', 'before'])
  const evening = (name, whole, refract, perCall) => ({ name, summary: { ticks: { whole: { mean: whole }, refract: { mean: refract } }, refract: { perCall } } })
  const both = averages([evening('before', 80, 20, 0.018), evening('after', 70, 10, 0.009), evening('after', 72, 12, 0.011), evening('before', 82, 22, 0.02)])
  assert.deepEqual(both, { before: { refract: 21, each: [20, 22], perCall: 19, rest: 60 }, after: { refract: 11, each: [10, 12], perCall: 10, rest: 60 } })
})

test('of those who join at once, the first, half of them and the last say how it went', () => {
  const people = [900, 300, 2100, 700].map(ms => ({ joinMs: [ms, 50] }))
  assert.deepEqual(joinsOf([...people, { joinMs: [] }]), { first: 300, half: 700, last: 2100 })
})

test('what a server sent is never recorded where GitHub uploads from', () => {
  const dir = path.join(os.tmpdir(), 'an-evening')
  assert.equal(recordIn(dir, true, {}), dir)
  for (const [keep, env] of [[true, { GITHUB_ACTIONS: 'true' }], [false, { GITHUB_ACTIONS: 'true' }], [false, {}]]) {
    const folder = recordIn(dir, keep, env)
    assert.ok(path.relative(dir, folder).startsWith('..'), folder)
    fs.rmdirSync(folder)
  }
})

test('what went wrong for the players is told, first of all that they died', () => {
  const lines = wrong({ deaths: 2, failed: { sky: ['754: died', '754: died', '47: never got home'] }, lost: ['404: kicked'] })
  assert.deepEqual(lines, ['  players died 2x', '  sky failed 2x: 754: died', '  sky failed 1x: 47: never got home', '  lost 1x: 404: kicked'])
  assert.deepEqual(wrong({ deaths: 0, failed: {}, lost: [] }), [])
})

test('the time of an evening by the kind of packet, the dearest first', () => {
  // [used, taken, microseconds, turns, most held, went on as it was]
  const rows = [[0, 0, 3, 100, 0, 0], [0, 0, 1, 0, 0, 1], [0, 0, 5, 700, 0, 0], [0, 0, 2, 50, 0, 0]]
  assert.deepEqual(byName(rows, i => ['chunk', 'move', 'recipes', 'chunk'][i]), [
    { name: 'recipes', count: 1, whole: 0, micros: 5, turns: 700 },
    { name: 'chunk', count: 2, whole: 0, micros: 5, turns: 150 },
    { name: 'move', count: 1, whole: 1, micros: 1, turns: 0 }
  ])
})

test('who had libc copy or the system read a clock, and how long a function and all it called took', async () => {
  const text = `    7f01 __memmove (/usr/lib/x86_64-linux-gnu/libc.so.6)
    5501 bytes_of+0x10 (/calcite)
    5502 send+0x20 (/calcite)
    5503 tick+0x1 (/calcite)
    5504 main+0x1 (/calcite)

    5505 step+0x1 (/refract/linux-x64.so)
    5502 send+0x24 (/calcite)

    ffff posix_cpu_clock_get ([kernel.kallsyms])
    7f02 clock_gettime+0x4 (/usr/lib/x86_64-linux-gnu/libc.so.6)
    5506 begin+0x4 (/calcite)
    5503 tick+0x1 (/calcite)

    7ffe __vdso_clock_gettime+0x4 ([vdso])
    5506 begin+0x4 (/calcite)
    5503 tick+0x1 (/calcite)

    5507 cx_free+0x4 (/calcite)
    5508 cx_drop_Effects+0x4 (/calcite)
    5509 settle+0x4 (/calcite)
    5503 tick+0x1 (/calcite)
`
  const said = await callersIn(text.split('\n'))
  assert.match(said, /^5 looks/)
  assert.match(said, / 40\.00 % {2}send\n/)
  assert.match(said, / 80\.00 % {2}tick\n/)
  assert.match(said, / 20\.00 % {2}__memmove for bytes_of < send < tick\n/)
  assert.match(said, / 20\.00 % {2}clock_gettime for begin < tick\n/)
  assert.match(said, / 20\.00 % {2}__vdso_clock_gettime for begin < tick\n/)
  assert.match(said, / 20\.00 % {2}cx_drop_Effects for settle < tick\n/)
})

test('the functions of the plugin on the server\'s thread, for a closer look', () => {
  const text = `     3.10%  Server thread    calcite               [.] send_bytes      -      -
     1.18%  Server thread    linux-x64.so          [.] refract_pipeline__Translator__deliver   -      -
     0.40%  Chunk worker 1   linux-x64.so          [.] refract_other   -      -
     0.20%  Server thread    linux-x64.so          [.] cx_free
`
  assert.deepEqual(pluginsOwn(text), ['refract_pipeline__Translator__deliver', 'cx_free'])
})

test('houses far apart are a multiple of the way between them, and each has its street around it', () => {
  const homes = Array.from({ length: 110 }, (_, n) => homeOf(n, 320))
  assert.equal(new Set(homes.map(h => `${h.x} ${h.z}`)).size, 110)
  for (const [i, a] of homes.entries()) for (const b of homes.slice(0, i)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 320)
  const player = new EveningPlayer({ n: 3, protocol: 754, port: 0, ask () {}, log () {}, apart: 320 })
  assert.deepEqual([player.home, player.middle], [homeOf(3, 320), homeOf(3, 320).x])
})

test('a chunk counts as made again when somebody of the same version had the same bytes', () => {
  const chunk = (at, x, sum, bytes = 1048576) => [at, x, 0, sum, bytes]
  const people = [
    { name: 'a', protocol: 47, chunks: [chunk(0, 1, 'one'), chunk(30000, 1, 'one'), chunk(31000, 2, 'other')] },
    { name: 'b', protocol: 47, chunks: [chunk(500, 1, 'one'), chunk(40000, 2, 'changed since')] },
    { name: 'c', protocol: 340, chunks: [chunk(600, 1, 'one'), chunk(700, 1, 'one')] }
  ]
  const told = sameChunks(people)
  assert.deepEqual(told, { chunks: 7, mb: 7, again: 3, own: 1, within: { 1: 2, 10: 2, 60: 3, 600: 3 }, kept: { 4: 3, 16: 3, 64: 3 } })
  assert.match(toldChunks(told)[0], /^7 chunks of 7 MiB .* before: 43 %, and 14 % only/)
  // What lies longest without being asked for makes room.
  const many = [{ name: 'a', protocol: 47, chunks: [chunk(0, 1, 'x'), ...Array.from({ length: 4 }, (_, i) => chunk(i + 1, i + 2, 'y')), chunk(9, 1, 'x')] }]
  assert.deepEqual(sameChunks(many).kept, { 4: 0, 16: 1, 64: 1 })
})

test('the chunks a game gets are noted from its connection, whichever library it is', () => {
  const payload = Buffer.concat([Buffer.from([0x21]), Buffer.from([0, 0, 0, 7, 255, 255, 255, 254]), Buffer.alloc(20, 1)])
  const old = []
  let hear
  noteChunks({ wire: { on: (_, f) => { hear = f } } }, 47, old)
  hear(payload, { state: 'play' })
  hear(payload, { state: 'login' })
  hear(Buffer.from([0x22, 1]), { state: 'play' })
  assert.equal(old.length, 1)
  assert.deepEqual([old[0][1], old[0][2], old[0][4]], [7, -2, 29])
  const [kept, own] = [[], []]
  const client = { client: { keep: state => kept.push(state) } }
  noteChunks(client, 779, own)
  client.client.keep('play', payload)
  assert.deepEqual(kept, ['play'])
})

test('what goes over the line counts large packets as a server packs them', () => {
  assert.deepEqual(sizeOf([{ payload: Buffer.alloc(255) }]), { packets: 1, bytes: 255, packed: 257 })
  const { bytes, packed } = sizeOf([{ payload: Buffer.alloc(100000) }, { payload: Buffer.alloc(3) }])
  assert.equal(bytes, 100003)
  assert.ok(packed < 300, String(packed))
})

test('a block only the game of a player has before their house is found, and one that is gone by the second look is not', async () => {
  const wall = { x: -40, y: 141, z: -38 }
  const shown = new Set()
  let looks = 0
  const player = new EveningPlayer({
    n: 0, protocol: 758, port: 0, log () {}, strict: true,
    // The server has nothing there.
    ask: async command => { looks += /if blocks/.test(command) ? 1 : 0; if (looks === 3) shown.delete('late'); return ['Test passed'] }
  })
  assert.deepEqual([player.home.x, player.home.z], [wall.x, wall.z - 2])
  player.client = {
    block: p => p.y === 140 || (shown.has('ghost') && p.x === wall.x && p.y === wall.y && p.z === wall.z) || (shown.has('late') && p.y === 142) ? { air: false, name: p.y === 140 ? 'stone_bricks' : 'stone' } : { air: true, name: 'air' }
  }
  assert.deepEqual([await ghosts(player), looks], [[], 1])
  shown.add('late')
  assert.deepEqual([await ghosts(player), looks], [[], 3])
  shown.add('ghost')
  assert.deepEqual(await ghosts(player), [{ at: '-40 141 -38', problem: 'server has air, client shows stone' }])
  // It is told once, however often they look.
  player.told = new Set()
  await player.lookAround('mine')
  await player.lookAround('build')
  assert.deepEqual(player.report.ghosts.map(g => [g.at, g.after]), [['-40 141 -38', 'mine']])
})

test('an evening that has to be clean says who was thrown out, what was shown wrong and what the log has', () => {
  assert.match(notClean({ lost: [], ghosts: [], items: [], errors: ['340: bad pose'] }, [])[0], /bad pose/)
  assert.match(notClean({ lost: [], ghosts: [], items: [], stray: ['missing player'] }, [])[0], /missing player/)
  assert.deepEqual(notClean({ lost: [], ghosts: [], items: [] }, []), [])
  assert.deepEqual(notClean({ lost: ['47 in build: kicked'], ghosts: [], items: ['47 after chest: slot 9'] }, ['Plugin refract stopped']), [
    'thrown out 1x, such as 47 in build: kicked', 'left with wrong items 1x, such as 47 after chest: slot 9', 'faults of Refract in the log 1x, such as Plugin refract stopped'
  ])
  assert.deepEqual(warnings(['[12:00:00] [Server thread/INFO]: Eve1 joined', '[12:00:01] [Server thread/WARN]: Eve1 moved too quickly! 1.5,0.0,2', '[12:00:02] [Server thread/WARN]: Eve12 moved too quickly! 11.5,-3.0,2']), [['Eve moved too quickly! N,N,N', 2]])
})

test('the windows and the trade cover every menu the server opens, and a player can visit town between them', () => {
  assert.deepEqual([...Object.keys(WINDOWS), 'merchant'].sort(), menuNames(779).sort())
  const player = seed => new EveningPlayer({ n: 0, protocol: 340, only: ['town', 'windows', 'trade', 'bed', 'ride'], seed })
  assert.deepEqual([...new Set(player(11).plan)].sort(), ['bed', 'ride', 'town', 'trade', 'windows'])
  assert.equal(player(11).random(), player(11).random())
  assert.notEqual(player(11).random(), player(12).random())
})

test('a player killed in town stops running when back at the village', async () => {
  const player = new EveningPlayer({ n: 21, protocol: 779, only: ['town'] })
  player.put = async () => {}
  player.goHome = async () => {}
  player.until = async () => true
  let walked = 0
  player.client = {
    async walkTo (x, z, done = () => false) {
      if (!done()) walked++
      player.report.deaths++
      if (!done()) walked++
    }
  }
  await player.town()
  assert.equal(walked, 1)
})

test('a lost connection during the last action is not an inventory mismatch or a success', async () => {
  const player = new EveningPlayer({ n: 0, protocol: 340, only: ['build'], strict: true })
  player.client = { quit: async () => {} }
  player.build = async () => { player.client.ended = 'kicked' }
  player.lookAround = async () => {}
  let rounds = 0
  const { lost, failed, items, did } = await player.play(() => rounds++ > 0)
  assert.deepEqual(lost.map(l => l.why), ['kicked'])
  assert.deepEqual([items, did, failed.build], [[], {}, ['kicked']])
})

test('an evening checks the inventory even on the last visit', async () => {
  const player = new EveningPlayer({ n: 0, protocol: 340, ask: async () => [], strict: true })
  player.client = { slots: () => [], cursor: () => ({}), quit: async () => {} }
  const { items } = await player.play(() => true)
  assert.deepEqual(items.map(i => i.problem), ['the game still holds something on its cursor'])
})

test('what a player could not do is in the report, and a village to go to is no way to play', async () => {
  const player = new EveningPlayer({ n: 0, protocol: 758, port: 0, log () {}, ask: async () => ['Could not spread 1 entity'], only: ['village', 'die'], village: { x: 100, z: -40 } })
  assert.deepEqual(player.plan, ['die', 'village'])
  const client = { alive () {}, position: () => ({ x: 0, y: 141, z: 0 }), block: () => null, quit: async () => {} }
  Object.assign(player, { join: async () => { player.client = client }, goHome: async () => {}, until: async () => false, random: () => 0.9 })
  let rounds = 0
  const { did, failed, lost } = await player.play(() => rounds++ > 0)
  assert.deepEqual([did, lost], [{}, []])
  assert.deepEqual(Object.keys(failed), ['village'])
  assert.match(failed.village[0], /never came down on land: Could not spread/)
})
