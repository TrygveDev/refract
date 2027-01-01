#!/usr/bin/env node
// What players are sent in a desert, in a pale garden and among firefly bushes at night, and what it takes: two builds in turn. For one measurement.
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { buildFrom } from '../lib/evening/builds.js'
import { profiled } from '../lib/evening/measure.js'
import { readProfile, readTicks } from '../lib/evening/summary.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { PACKS_ON, packsMade, takePacks } from '../lib/survival/packs.js'
import { SOUNDS_MADE } from '../lib/real-client/packs.js'
import { driverFor } from '../lib/survival/run.js'
import { ServerView } from '../lib/survival/server.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = 'usage: node bin/idle-load.js --task <name> --clients <a,b> --players <n> --before <build> --seconds <n>'

async function join (n, protocol, port) {
  const seen = new Map()
  const report = { parseErrors: [], handlerErrors: [] }
  const client = new (driverFor(protocol))({ port, protocol, username: `Sees${n}`, trace: null, report, log: () => {} })
  const { observe } = client
  client.observe = (packet, data) => {
    const sound = /sound/.test(packet) ? ` ${typeof data.sound === 'object' ? data.sound?.data?.soundName ?? data.sound?.soundId : data.soundName ?? data.soundId ?? data.sound}` : ''
    seen.set(packet + sound, (seen.get(packet + sound) ?? 0) + 1)
    for (const list of [client.packets, client.texts, client.collects, client.read]) if (list.length > 200) list.splice(0, 150)
    return observe.call(client, packet, data)
  }
  const connecting = client.connect(60000)
  const offers = takePacks(client)
  await connecting
  for (const by = Date.now() + 15000; !offers[0]?.done; await sleep(50)) if (Date.now() > by) throw new Error('was offered no pack')
  return { client, seen, report, protocol }
}

// Each is 32 by 32 around its middle, where the players stand.
const some = (n, seed) => Array.from({ length: n }, (_, i) => [((i * 37 + seed * 11) % 30) - 15, ((i * 53 + seed * 7) % 30) - 15]).filter(([x, z]) => Math.abs(x) > 2 || Math.abs(z) > 2)
const GROUNDS = {
  desert: x => [`fill ${x - 30} -63 -30 ${x + 30} -61 30 minecraft:sand`, ...some(14, 1).map(([a, b]) => `setblock ${x + a} -60 ${b} minecraft:dead_bush`), ...some(24, 2).map(([a, b]) => `setblock ${x + a} -60 ${b} minecraft:short_dry_grass`)],
  'pale garden': x => [
    `fill ${x - 20} -61 -20 ${x + 20} -61 20 minecraft:pale_moss_block`, `fill ${x - 16} -54 -16 ${x + 16} -54 16 minecraft:pale_oak_leaves[persistent=true]`,
    ...some(60, 1).map(([a, b]) => `setblock ${x + a} -55 ${b} minecraft:pale_hanging_moss`), ...some(20, 2).map(([a, b]) => `setblock ${x + a} -60 ${b} minecraft:open_eyeblossom`),
    ...[[-8, 5], [9, -6], [4, 11]].flatMap(([a, b]) => [`fill ${x + a - 1} -60 ${b - 1} ${x + a + 1} -56 ${b + 1} minecraft:pale_oak_log`, `setblock ${x + a} -58 ${b} minecraft:creaking_heart[axis=y,creaking_heart_state=awake,natural=false]`])
  ],
  'firefly bushes': x => [`fill ${x - 20} -61 -20 ${x + 20} -61 20 minecraft:grass_block`, ...some(8, 3).map(([a, b]) => `setblock ${x + a} -60 ${b} minecraft:firefly_bush`)],
  'a hundred firefly bushes': x => [`fill ${x - 20} -61 -20 ${x + 20} -61 20 minecraft:grass_block`, `fill ${x - 5} -60 -5 ${x + 4} -60 4 minecraft:firefly_bush`]
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.12.2,1.16.5,1.20.1,1.21.1' }, players: { type: 'string', default: '20' }, before: { type: 'string' }, seconds: { type: 'string', default: '60' },
    plugin: { type: 'string' }, calcite: { type: 'string' }, out: { type: 'string' }, 'log-dir': { type: 'string' }
  })
  const [players, seconds] = [values.players, values.seconds].map(Number)
  const port = portsFor(taskFrom(values)).backend
  const folder = values['log-dir'] ? path.resolve(values['log-dir']) : path.join(cacheRoot(), 'idle-load', String(Date.now()))
  fs.mkdirSync(folder, { recursive: true })
  const builds = { after: path.resolve(values.plugin || path.join(repoRoot(), 'build/plugin/refract.calcite')), ...values.before && { before: buildFrom(values.before, path.join(cacheRoot(), 'builds', values.before.replace(/\W/g, ''))) } }
  const rows = []
  for (const [round, build] of (values.before ? ['before', 'after', 'after', 'before'] : ['after']).entries()) {
    const backend = await startCalcite({ port, calcite: values.calcite, plugin: builds[build], copyLogTo: path.join(folder, `${round}.log`), pluginConfig: PACKS_ON, sounds: true, properties: { 'max-players': players + 1, 'spawn-protection': 0 } })
    const all = []
    try {
      const server = new ServerView(backend, 'Nobody')
      await packsMade(backend)
      // Who comes first with a version has the newer sounds made for those after them.
      const versions = values.clients.split(',')
      const made = () => backend.proc.lines.filter(l => SOUNDS_MADE.test(l)).length
      for (const [i, version] of versions.entries()) {
        const { client } = await join(90 + i, toProtocol(version), backend.port)
        for (const by = Date.now() + 240000; made() <= i; await sleep(100)) if (Date.now() > by) throw new Error(`no sounds were made for ${version}`)
        await client.quit()
      }
      for (const rule of ['spawn_mobs false', 'advance_time false', 'advance_weather false', 'random_tick_speed 0']) await server.order(`gamerule minecraft:${rule}`)
      for (const order of ['time set midnight', 'forceload add -32 -32 32 32', 'forceload add 168 -32 232 32', 'forceload add 368 -32 432 32', 'forceload add 568 -32 632 32']) await server.order(order)
      for (const [i, build] of Object.values(GROUNDS).entries()) for (const order of build(i * 200)) await server.order(order)
      for (let n = 0; n < players; n++) {
        all.push(await join(n, toProtocol(versions[n % versions.length]), backend.port))
        await server.order(`gamemode creative Sees${n}`)
      }
      for (const [i, ground] of Object.keys(GROUNDS).entries()) {
        for (let n = 0; n < players; n++) await server.order(`tp Sees${n} ${i * 200 + (n % 5) - 1.5} -60 ${Math.floor(n / 5) - 1.5} 180 0`)
        await sleep(8000)
        for (const { seen } of all) seen.clear()
        fs.rmSync(path.join(backend.dir, 'debug', 'profiling'), { recursive: true, force: true })
        await server.ask('profile start --local')
        await sleep(seconds * 1000)
        await server.ask('profile stop --local')
        const ticks = readTicks(await profiled(backend.dir))
        const wrong = all.flatMap(p => [...p.report.parseErrors, ...p.report.handlerErrors])
        if (wrong.length) throw new Error(`a player couldn't read what came: ${JSON.stringify(wrong[0]).slice(0, 300)}`)
        const sent = {}
        for (const { seen } of all) for (const [name, n] of seen) sent[name] = (sent[name] ?? 0) + n
        const per = n => Math.round(n / players / seconds * 1000) / 1000
        const row = { ground, build, packets: per(Object.values(sent).reduce((a, b) => a + b, 0)), micros: Math.round(ticks.refract.mean * 1000 / players * 10) / 10, longest: readProfile(await server.ask('profile plugins'))?.longest, sent: Object.fromEntries(Object.entries(sent).map(([k, n]) => [k, per(n)]).sort((a, b) => b[1] - a[1])) }
        rows.push(row)
        console.log(`${ground}, ${build}: ${row.packets} packets a second for each of ${players} players, ${row.micros} µs of a tick for each, the longest call ${JSON.stringify(row.longest)}. ${JSON.stringify(row.sent)}`)
      }
    } finally {
      for (const { client } of all) await client.quit().catch(() => {})
      await backend.stop()
    }
  }
  if (values.out) writeJson(values.out, { ok: true, players, seconds, rows })
  return 0
})
