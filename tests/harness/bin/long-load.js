#!/usr/bin/env node
// Players whose game stands still in the middle of a fight, because a pack has come and it loads that (engine/long_load.calx): what they are told once it
// goes on, whether that is in order and soon, and how much was kept for them. Bots play it. docs/dev/TESTING.md, "Newer textures".
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, run } from '../lib/cli.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, slotFor, taskFrom } from '../lib/ports.js'
import { MineflayerDriver } from '../lib/survival/driver-mineflayer.js'
import { faultLines } from '../lib/survival/diagnostics.js'
import { ServerView } from '../lib/survival/server.js'
import { slowMojang } from '../lib/texture-fetch.js'
import { until } from '../lib/textures.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node tests/harness/bin/long-load.js [options]

  --clients <a,b>    each fights, is moved and dies while its game loads (default 1.8.9,1.9.4,1.11.2,1.12.2)
  --crowd <n>        and so many players on 1.8.9 load at the same time, one of them where 32,768 blocks change ten times a second (default 0)
  --latency <ms>     each way (default 100)
  --plugin <path>    default build/plugin/refract.calcite
  --against <path>   another build that plays the same afterwards
  --calcite <exe>    default $REF/calcite-server/calcite/calcite[.exe]
  --task, --slot     as elsewhere
  --log-dir <dir>, --out <file>`

const READY_WITHIN = 240000
/** How long a game stands still in the fight, and in a crowd. */
const [FIGHT, CROWD] = [8000, 20000]
/** How often something happens that the player has to hear of in order. */
const EVERY = 250
/** What stands in one place, one after the other. Up to 1.12.2 a client is told of each as a number, 16 for each kind. */
const BLOCKS = ['stone', 'dirt', 'cobblestone', 'bricks']
const NUMBERS = [1, 3, 4, 45].map(id => id << 4)
/** The most Refract keeps for one player (`MAX_KEPT` in engine/hold.calx). */
const MAX_KEPT = 4194304
/** How long after its game goes on a player may wait for what came meanwhile, over the way there and back: ms. A tick or two, and a slow machine. */
const SOON = 500

const gate = async (to, latency) => {
  const doors = []
  const server = net.createServer((game) => {
    const far = net.connect({ host: '127.0.0.1', port: to })
    const door = { down: [] }
    doors.push(door)
    const carry = (from, on, seen) => {
      from.on('data', (bytes) => {
        seen?.(bytes)
        if (on.writableLength > 1 << 20) { from.pause(); on.once('drain', () => from.resume()) }
        setTimeout(() => { if (!on.destroyed) on.write(bytes) }, latency)
      })
      from.on('close', () => setTimeout(() => on.destroy(), latency))
      from.on('error', () => {})
      from.setNoDelay(true)
    }
    carry(game, far)
    carry(far, game, bytes => door.down.push([Date.now(), bytes.length]))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return { port: server.address().port, doors, stop: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections?.() }) }
}

/** One player on a line of their own. */
class Player {
  constructor ({ logDir, build, name, ...rest }) {
    Object.assign(this, { name, ...rest })
    this.report = { parseErrors: [], handlerErrors: [] }
    this.trace = path.join(logDir, `${build}-${name}.txt`)
    this.told = []
  }

  async join () {
    this.gate = await gate(this.to, this.latency)
    this.bot = new MineflayerDriver({ port: this.gate.port, protocol: this.protocol, username: this.name, trace: this.trace, report: this.report, log: () => {} })
    const joined = this.bot.connect(90000)
    const { wire } = this.bot
    wire.on('resource_pack_send', (offer) => { this.offer = offer })
    const hear = what => (data) => this.told.push({ at: Date.now(), what, data })
    for (const what of ['position', 'update_health']) wire.on(what, hear(what))
    wire.on('block_change', ({ location, type }) => this.told.push({ at: Date.now(), what: 'block', data: `${location.x} ${location.y - this.bot.lift} ${location.z} ${type}` }))
    wire.on('chat', ({ message }) => { const n = /"(?:text":")?at (\d+)"/.exec(message)?.[1]; if (n) this.told.push({ at: Date.now(), what: 'at', data: Number(n) }) })
    await joined
  }

  /** The game says that it takes the pack and has it, and stands still from there on. */
  freeze () {
    const { wire } = this.bot
    for (const result of [3, 0]) wire.write('resource_pack_receive', { hash: this.offer.hash, result })
    this.write = wire.write
    wire.write = () => {}
    this.bot.bot.physicsEnabled = false
    wire.socket.pause()
    this.froze = Date.now()
  }

  thaw () {
    const { wire } = this.bot
    wire.write = this.write
    this.thawed = Date.now()
    wire.socket.resume()
    this.bot.bot.physicsEnabled = true
  }

  /** What came to this player's door in that time, in bytes. */
  came (from, to) { return this.gate.doors.at(-1).down.reduce((sum, [at, n]) => sum + (at >= from && at < to ? n : 0), 0) }

  async quit () { await this.bot?.quit().catch(() => {}); await this.gate?.stop() }
}

/** A server that has no packs until `makes` is called, so that they come in the world. */
async function start ({ build, plugin, calcite, task, name, logDir, properties, latency, players, traced = [] }) {
  const { backend: port, spare } = portsFor(task)
  let makes
  const when = new Promise(resolve => { makes = resolve })
  const mojang = await slowMojang(spare[0], () => when, { most: 8000 })
  const server = await startCalcite({
    port, plugin, calcite, copyLogTo: path.join(logDir, `${name}.log`), pluginConfig: [
      'newer_textures_1_8 = true', 'newer_sounds = false', `newer_textures_source = "${mojang.source}"`,
      ...(traced.length ? ['debug = true', 'trace = true', 'trace_skip = []', 'trace_lines_per_tick = 1000', `trace_players = ${JSON.stringify(traced)}`] : []), ''
    ].join('\n'),
    properties: { 'max-players': 40, difficulty: 'easy', ...properties }
  }).catch(async (e) => { await mojang.stop(); throw e })
  const all = players.map(p => new Player({ to: port, latency, logDir, build, ...p }))
  return {
    server, all, makes, view: new ServerView(server, all[0].name),
    async stop () { await Promise.all(all.map(p => p.quit())); await server.stop(); await mojang.stop() }
  }
}

const field = async (view, name, what) => (await view.ask(`data get entity ${name} ${what}`)).join(' ').split('data: ').at(-1)

async function fight ({ clients, build, ...options }) {
  const kinds = ['walks', 'moved', 'dies']
  const players = clients.flatMap(client => kinds.map(kind => ({ protocol: toProtocol(client), client, kind, name: `${kind}${client.replaceAll('.', '_')}` })))
  const one = await start({ build, name: `${build}-fight`, players, ...options })
  const { server, all, view } = one
  const rows = []
  try {
    await Promise.all(all.map(p => p.join()))
    await view.order('time set midnight')
    await view.order('gamerule minecraft:immediate_respawn true')
    const place = i => ({ x: 8 + i * 48, z: 8 })
    for (const [i, p] of all.entries()) {
      const { x, z } = place(i)
      await view.order(`forceload add ${x - 4} ${z - 4} ${x + 30} ${z + 8}`)
      await view.order(`fill ${x - 2} -61 ${z - 2} ${x + 30} -58 ${z + 2} minecraft:glass outline`)
      await view.order(`fill ${x - 1} -60 ${z - 1} ${x + 29} -58 ${z + 1} minecraft:air`)
      await view.order(`tp ${p.name} ${x} -60 ${z} -90 0`)
      await view.order(`attribute ${p.name} minecraft:max_health base set 100`)
      await view.order(`effect give ${p.name} minecraft:instant_health 1 20`)
    }
    await sleep(2000)
    one.makes()
    if (!await until(() => all.every(p => p.offer || p.bot.ended), READY_WITHIN)) throw new Error('not everybody was offered the pack in the world')
    for (const [i, p] of all.entries()) {
      const { x, z } = place(i)
      await view.order(`summon minecraft:husk ${x + 3} -60 ${z}`)
      p.bot.bot.setControlState('forward', true)
    }
    await sleep(1500)
    await server.handlers()
    for (const p of all) p.freeze()
    const began = Date.now()
    let n = 0
    const orders = setInterval(() => {
      n++
      for (const [i, p] of all.entries()) {
        const { x, z } = place(i)
        server.command(`setblock ${x} -57 ${z} minecraft:${BLOCKS[n % 4]}`)
        server.command(`tellraw ${p.name} {"text":"at ${n}"}`)
      }
    }, EVERY)
    await sleep(FIGHT / 2)
    for (const [i, p] of all.entries()) {
      const { x, z } = place(i)
      if (p.kind === 'moved') server.command(`tp ${p.name} ${x + 20} -60 ${z} -90 0`)
      if (p.kind === 'dies') server.command(`damage ${p.name} 1000`)
    }
    await sleep(FIGHT - (Date.now() - began))
    const last = n
    for (const p of all) p.thaw()
    await sleep(4000)
    clearInterval(orders)
    server.command('kill @e[type=minecraft:husk]')
    for (const p of all) p.bot.bot.setControlState('forward', false)
    await sleep(1500)
    for (const [i, p] of all.entries()) {
      const { x, z } = place(i)
      const problems = [...p.report.parseErrors, ...p.report.handlerErrors].map(e => JSON.stringify(e))
      const after = p.told.filter(t => t.at >= p.thawed)
      const numbers = p.told.filter(t => t.what === 'at').map(t => t.data)
      if (p.bot.ended) problems.push(p.bot.ended)
      if (numbers.some((v, k) => v !== k + 1) || numbers.length !== n) problems.push(`heard ${numbers.length} of ${n}, in this order: ${numbers.join(' ')}`)
      // The server says the number at once and the block at the end of the tick, so the block is still that of the number before, or this one's already if a
      // tick ended between the two. Who died has left the place.
      let block = null
      let wrong = 0
      for (const t of p.told) {
        if (t.what === 'block' && t.data.startsWith(`${x} -57 ${z} `)) block = t.data.split(' ').at(-1)
        if (p.kind !== 'dies' && t.what === 'at' && t.data > 1 && ![t.data - 1, t.data].some(k => NUMBERS[k % 4] === Number(block))) wrong++
      }
      if (wrong) problems.push(`the block was another at ${wrong} of the numbers, last ${block}`)
      const row = {
        build, client: p.client, kind: p.kind, frozen: p.thawed - p.froze,
        // Until everything from before is there.
        caughtUp: (after.find(t => t.what === 'at' && t.data >= last)?.at ?? Infinity) - p.thawed,
        died: p.kind === 'dies' ? (after.find(t => t.what === 'update_health' && t.data.health <= 0)?.at ?? Infinity) - p.thawed : null,
        put: after.filter(t => t.what === 'position').length,
        hurt: after.filter(t => t.what === 'update_health').length,
        cameFrozen: p.came(p.froze, p.thawed), cameAfter: p.came(p.thawed, p.thawed + 1500)
      }
      const latest = 2 * p.latency + SOON
      for (const [what, ms] of [['what was said', row.caughtUp], ['the death', row.died]]) if (ms > latest) problems.push(`${what} came after ${ms} ms, not within ${latest}`)
      if (!p.bot.ended) {
        // Mobs may still push them, and what the game says of it is on its way for a while.
        let [sx, sz, at] = []
        for (let k = 0; k < 10 && !(row.apart <= 0.3); k++) {
          if (k) await sleep(500)
          ;[sx, , sz] = (await field(view, p.name, 'Pos')).replace(/[[\]d]/g, '').split(',').map(Number)
          at = p.bot.position()
          row.apart = Math.hypot(sx - at.x, sz - at.z).toFixed(2)
        }
        row.at = (at.x - x).toFixed(1)
        row.health = [Number((await field(view, p.name, 'Health')).replace('f', '')).toFixed(1), p.bot.bot.health?.toFixed(1)].join(' and ')
        if (row.apart > 0.3) problems.push(`the server has the player at ${sx} ${sz}, the game at ${at.x} ${at.z}`)
        if (p.kind === 'moved' && at.x < x + 19.5) problems.push(`not where they were moved: ${at.x - x} from the start`)
      }
      problems.push(...faultLines(server.proc.lines, p.name), ...server.proc.lines.filter(l => l.includes(p.name) && /moved (?:too quickly|wrongly)|lost connection/.test(l) && !p.quits))
      rows.push({ ...row, problems })
    }
    slowest(rows, await server.handlers())
  } finally { await one.stop() }
  return rows
}

/** How many bytes of the server's stayed with Refract from the player's word on, by its trace: until something other than a `keep_alive` left, or to the end. */
function keptFor (lines, name) {
  const of = lines.filter(l => l.includes(`trace ${name} `))
  const from = of.findLastIndex(l => l.includes('C>S play resource_pack_receive'))
  let kept = 0
  for (const line of of.slice(from + 1)) {
    const [, what, bytes, out] = /S>C play (\S+) 0x\w+ (\d+)B => (\S+)/.exec(line) || []
    if (!what || what === 'keep_alive') continue
    if (out !== 'nothing') break
    kept += Number(bytes)
  }
  return kept
}

/** Refract's longest calls, in ms, with the handler each was in. */
const slowest = (rows, handlers) => { rows[0].slowest = handlers.slice(0, 3).map(h => `${h.slowestMs} ${h.handler}`) }

async function crowd ({ count, build, ...options }) {
  const players = Array.from({ length: count }, (_, i) => ({ protocol: 47, client: '1.8.9', name: `Crowd${i}` }))
  const traced = players.slice(0, 2).map(p => p.name)
  const one = await start({ build, name: `${build}-crowd`, players, traced, properties: { 'level-type': 'minecraft:normal', 'view-distance': 8, 'simulation-distance': 8, difficulty: 'normal' }, ...options })
  const { server, all, view } = one
  const rows = []
  try {
    // One a tick or so, as players come.
    for (const p of all) { p.joined = p.join(); p.joined.catch(() => {}); await sleep(100) }
    await Promise.all(all.map(p => p.joined))
    for (const p of all) await view.order(`gamemode creative ${p.name}`)
    // The first of them where a lot goes on, far from the others.
    await view.order(`tp ${all[0].name} 1000 200 1000`)
    await sleep(8000)
    one.makes()
    if (!await until(() => all.every(p => p.offer || p.bot.ended), READY_WITHIN)) throw new Error('not everybody was offered the pack in the world')
    await sleep(2000)
    await server.handlers()
    for (const p of all) p.freeze()
    let turn = 0
    const fills = setInterval(() => server.command(`fill 984 200 984 1015 231 1015 minecraft:${turn++ % 2 ? 'stone' : 'dirt'}`), 100)
    await sleep(CROWD)
    clearInterval(fills)
    for (const p of all) p.thaw()
    await sleep(500)
    server.command('tellraw @a {"text":"at 1"}')
    await until(() => all.every(p => p.bot.ended || p.told.some(t => t.what === 'at')), 60000)
    await sleep(5000)
    for (const [i, p] of all.entries()) {
      const caught = p.told.find(t => t.what === 'at')?.at
      const problems = [...p.report.parseErrors, ...p.report.handlerErrors].map(e => JSON.stringify(e)).slice(0, 5)
      if (p.bot.ended) problems.push(p.bot.ended)
      if (!caught) problems.push('never heard what was said after')
      problems.push(...faultLines(server.proc.lines, p.name).slice(0, 5))
      const row = { build, client: p.client, kind: i ? 'crowd' : 'flooded', frozen: p.thawed - p.froze, caughtUp: caught - p.thawed, cameFrozen: p.came(p.froze, p.thawed), cameAfter: p.came(p.thawed, caught ?? Infinity) }
      if (traced.includes(p.name)) row.kept = keptFor(server.proc.lines, p.name)
      // A game that stands still gets the question and what goes behind it, some 9 KB, and the one with too much all the rest too.
      if (i && row.cameFrozen > 65536) problems.push(`${row.cameFrozen} bytes went to a game that stood still`)
      if (row.kept > MAX_KEPT || (!i && row.kept < MAX_KEPT * 0.9)) problems.push(`${row.kept} bytes were kept, of ${MAX_KEPT} at most`)
      rows.push({ ...row, problems })
    }
    slowest(rows, await server.handlers())
  } finally { await one.stop() }
  return rows
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.9.4,1.11.2,1.12.2' }, crowd: { type: 'string', default: '0' },
    latency: { type: 'string', default: '100' }, plugin: { type: 'string' }, against: { type: 'string' }, calcite: { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' }
  })
  const logDir = values['log-dir'] || path.join(cacheRoot(), 'long-load', String(Date.now()))
  fs.mkdirSync(logDir, { recursive: true })
  const builds = { ours: path.resolve(values.plugin || path.join(repoRoot(), 'build', 'plugin', 'refract.calcite')), ...(values.against && { other: path.resolve(values.against) }) }
  const rows = []
  for (const [build, plugin] of Object.entries(builds)) {
    const options = { build, plugin, calcite: values.calcite, task: slotFor(taskFrom(values)), logDir, latency: Number(values.latency) }
    if (values.clients !== 'none') rows.push(...await fight({ clients: values.clients.split(','), ...options }))
    if (Number(values.crowd)) rows.push(...await crowd({ count: Number(values.crowd), ...options }))
  }
  for (const { problems, ...row } of rows) process.stderr.write(`${problems.length ? 'FAIL' : 'ok'} ${JSON.stringify(row)}${problems.length ? ` ${problems.slice(0, 4).join(' | ').slice(0, 900)}` : ''}\n`)
  const report = { ok: rows.every(r => r.build !== 'ours' || !r.problems.length), maxKept: MAX_KEPT, rows }
  const text = `${JSON.stringify(report, null, 2)}\n`
  values.out ? fs.writeFileSync(values.out, text) : process.stdout.write(text)
  return report.ok ? 0 : 1
})
