#!/usr/bin/env node
// How many players on older versions one server holds, and what memory each takes: docs/dev/TESTING.md, "A crowd".
import { fork } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { translationFaults } from '../lib/e2e.js'
import { family, watchProcess } from '../lib/evening/measure.js'
import { readMspt, readProfile } from '../lib/evening/summary.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { ServerView } from '../lib/survival/server.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/crowd.js (--slot <n> | --task <name>) [options]
  --players <n>       how many come, default 256
  --room <n>          how many of them must get in, default all
  --clients <a,b,..>  their versions in turn, default 1.8.9,1.12.2,1.16.5,1.20.1,1.21.1
  --max-players <n>   the server's, default as many as come
  --view <chunks>     its view distance, default 4
  --stay <seconds>    how long they stand there, default 30
  --beside <file>     a worldgen plugin that has to make new land while they are all there, and is loaded again. Its id is the file's name
  --plugin <path>     default build/plugin/refract.calcite
  --calcite <exe>     default as in the survival suite
  --log-dir <dir>     default tests/harness/.cache/crowd/<time>
  --out <file>        the report, default report.json in that folder`

/** So many are on their way in at the same time. */
const AT_ONCE = 24
const PER_PROCESS = 128
/** The new land, far from everybody: 16 by 16 chunks. */
const LAND = [20000, 20255]

/**
 * The memory of each heap Calx has given out in this process, in MiB, from what Linux says of the 1,024 places of 1 GiB they are laid out in.
 * Calcite's own plugins, worldgen and storage have theirs among them.
 */
function heapsOf (pid) {
  if (process.platform !== 'linux') return null
  for (const id of family(pid)) {
    let [from, to, chain] = [0n, 0n, []]
    const parts = []
    let part = null
    for (const line of fs.readFileSync(`/proc/${id}/smaps`, 'utf8').split('\n')) {
      const range = /^([0-9a-f]+)-([0-9a-f]+) /.exec(line)
      if (range) parts.push(part = { from: BigInt(`0x${range[1]}`), to: BigInt(`0x${range[2]}`), rss: 0 })
      const rss = /^Rss:\s+(\d+) kB/.exec(line)
      if (rss) part.rss = Number(rss[1]) / 1024
    }
    for (const p of parts) {
      if (p.from !== to) { from = p.from; chain = [] }
      to = p.to
      chain.push(p)
      if (to - from < 1n << 40n) continue
      // The place begins with the largest hole there is, so what lies right before it isn't mistaken for it.
      const start = to - (1n << 40n)
      const heaps = Array(1024).fill(0)
      for (const c of chain) if (c.from >= start) heaps[Number((c.from - start) >> 30n)] += c.rss
      return heaps.filter(h => h > 0).sort((a, b) => a - b)
    }
  }
  return null
}
const inShort = heaps => heaps && heaps.length ? { count: heaps.length, middle: Number(heaps[Math.floor(heaps.length / 2)].toFixed(2)), most: Number(heaps.at(-1).toFixed(2)), all: Math.round(heaps.reduce((a, b) => a + b, 0)) } : null

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, players: { type: 'string', default: '256' }, room: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.12.2,1.16.5,1.20.1,1.21.1' },
    'max-players': { type: 'string' }, view: { type: 'string', default: '4' }, stay: { type: 'string', default: '30' }, beside: { type: 'string' }, plugin: { type: 'string' }, calcite: { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' }
  })
  const dir = values['log-dir'] || path.join(cacheRoot(), 'crowd', String(Date.now()))
  fs.mkdirSync(dir, { recursive: true })
  const players = Number(values.players)
  const room = Number(values.room ?? players)
  const protocols = values.clients.split(',').map(v => toProtocol(v.trim()))
  const log = m => console.log(`[crowd] ${m}`)
  const backend = await startCalcite({
    port: portsFor(taskFrom(values)).backend, calcite: values.calcite, plugin: values.plugin || path.join(repoRoot(), 'build/plugin/refract.calcite'), copyLogTo: path.join(dir, 'backend.log'), viewDistance: Number(values.view),
    beside: values.beside ? [values.beside] : [], pluginConfig: 'newer_textures = false\nnewer_sounds = false\n', gamemode: 'creative',
    properties: { 'max-players': Number(values['max-players'] ?? players), 'level-type': values.beside ? 'minecraft:normal' : 'minecraft:flat', 'spawn-monsters': false },
    calciteProperties: { 'pending-connections-per-address': 0 }
  })
  const server = new ServerView(backend, 'Nobody')
  server.patience = 60000
  const report = { ok: false, machine: `${os.cpus().length} x ${os.cpus()[0]?.model.trim()}`, players, room, protocols, problems: [], gone: [], stray: [] }
  const samples = []
  const stood = new Set()
  const gone = new Map()
  const workers = []
  const stopWatching = watchProcess(backend.proc.child.pid, 1, s => samples.push(s))
  const memory = () => { const last = samples.slice(-5).map(s => s.private).sort((a, b) => a - b); return Math.round(last[Math.floor(last.length / 2)] ?? 0) }
  try {
    await sleep(8000)
    report.empty = memory()
    report.heapsBefore = inShort(heapsOf(backend.proc.child.pid))
    const began = Date.now()
    for (let n = 0; n < players; n++) {
      if (n % PER_PROCESS === 0) {
        const child = fork(fileURLToPath(new URL('../lib/crowd-worker.js', import.meta.url)), { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] })
        child.on('message', m => {
          if (m.stood) stood.add(m.stood)
          if (m.gone) gone.set(m.gone, m.why)
          if (m.stray) report.stray.push(m.stray)
        })
        workers.push(child)
      }
      while (n - new Set([...stood, ...gone.keys()]).size >= AT_ONCE) {
        await sleep(20)
        if (Date.now() - began > 600000) throw new Error(`only ${stood.size} were in after ten minutes`)
      }
      workers.at(-1).send({ join: { name: `Crowd${n}`, protocol: protocols[n % protocols.length], port: backend.port } })
    }
    for (const by = Date.now() + 60000; stood.size + gone.size < players && Date.now() < by;) await sleep(100)
    report.joining = Math.round((Date.now() - began) / 1000)
    await sleep(Number(values.stay) * 1000)
    report.full = memory()
    const said = await server.ask('list')
    report.online = Number(/There are (\d+) of/.exec(said.join('\n'))?.[1] ?? -1)
    report.gone = [...gone].slice(0, 5)
    report.away = gone.size
    report.mspt = readMspt(await server.ask('mspt'))
    report.profile = readProfile(await server.ask('profile plugins'))
    report.heaps = inShort(heapsOf(backend.proc.child.pid))
    report.each = report.online > 0 ? Number(((report.full - report.empty) / report.online).toFixed(2)) : null
    log(`${report.online} of ${players} are in after ${report.joining} s. The server has ${report.full} MiB, ${report.empty} before: ${report.each} for each. Heaps: ${JSON.stringify(report.heaps)}, ${JSON.stringify(report.heapsBefore)} before. A tick: ${JSON.stringify(report.mspt)}`)
    if (report.online !== room) report.problems.push(`${report.online} are in, and it should be ${room}`)
    if (values.beside) {
      const id = path.basename(values.beside, '.calcite')
      const mark = server.mark()
      const from = Date.now()
      await server.ask(`forceload add ${LAND[0]} ${LAND[0]} ${LAND[1]} ${LAND[1]}`)
      const made = async at => (await server.ask(`execute if loaded ${at} 0 ${at} run time query gametime`)).length > 0
      while (!(await made(LAND[0]) && await made(LAND[1])) && Date.now() - from < 120000) await sleep(200)
      report.land = { seconds: (Date.now() - from) / 1000, made: await made(LAND[0]) && await made(LAND[1]), granite: (await server.ask(`execute if block ${LAND[0]} 0 ${LAND[0]} #minecraft:base_stone_overworld run time query gametime`)).length > 0 }
      await server.ask(`plugin reload ${id}`)
      await sleep(5000)
      await server.ask('save-all flush')
      report.beside = server.since(mark, new RegExp(`${id}|heap|worldgen|[Ss]aved|ERROR|WARN`)).slice(0, 40)
      log(`New land of 256 chunks: ${JSON.stringify(report.land)}`)
      for (const l of report.beside) log(`  ${l}`)
      if (!report.land.made) report.problems.push('the new land was not made')
      if (report.beside.some(l => /ERROR|heap/.test(l))) report.problems.push('the plugin beside it had trouble')
    }
    const lines = backend.proc.lines
    report.refused = lines.filter(l => /connection heap|got no connection heap/.test(l)).slice(0, 5)
    for (const l of report.refused) log(`  ${l}`)
    const faults = translationFaults(lines.join('\n'))
    if (faults.length) report.problems.push(...faults.slice(0, 5))
    for (const w of workers) w.send({ over: true })
    await sleep(15000)
    report.after = memory()
    report.heapsAfter = inShort(heapsOf(backend.proc.child.pid))
    report.left = Number(/There are (\d+) of/.exec((await server.ask('list')).join('\n'))?.[1] ?? -1)
    log(`${report.left} are left, and the server has ${report.after} MiB and these heaps: ${JSON.stringify(report.heapsAfter)}`)
  } catch (e) {
    report.problems.push(e.message)
  } finally {
    stopWatching()
    for (const w of workers) w.kill()
    await backend.stop()
  }
  report.ok = report.problems.length === 0
  for (const p of report.problems) log(`problem: ${p}`)
  writeJson(values.out || path.join(dir, 'report.json'), report)
  log(report.ok ? 'PASS' : 'FAIL')
  if (!report.ok) process.exitCode = 1
})
