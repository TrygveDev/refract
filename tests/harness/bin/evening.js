#!/usr/bin/env node
// An ordinary evening: many players of mixed versions on one server, doing what players do, while the server's memory
// and time are measured. The same evening with 26.4.1 players only says what of it is Refract's.
import { fork } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { sameChunks, toldChunks } from '../lib/evening/chunks.js'
import { buildFrom } from '../lib/evening/builds.js'
import { END_PORTAL, FLOOR, PORTAL, homeOf, numbers } from '../lib/evening/player.js'
import { machineLoad, profiled, sampleProcess, watchProcess } from '../lib/evening/measure.js'
import { growing, notClean, summarize, told, warnings } from '../lib/evening/summary.js'
import { against, countInstructions, recordIn, sampleCrowd, weighAll } from '../lib/evening/weigh.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { overBudget, pluginFaults } from '../lib/survival/diagnostics.js'
import { TOWN, townCommands } from '../lib/evening/town.js'
import { makeHalls } from '../lib/evening/visits.js'
import { PACKS_OFF, PACKS_ON, packsMade } from '../lib/survival/packs.js'
import { ServerView } from '../lib/survival/server.js'
import { buildOf, commitOf } from '../lib/translator.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/evening.js --task <name> [options]

  --players <n>       how many play, default 10
  --first <n>         the first player's number, default 0. It decides where they live and which ways they fly
  --seed <n>          a world seed, also used to choose what the players do
  --clients <a,b,..>  their versions, in turn. Default 1.8.9,1.12.2,1.16.5,1.20.1,1.21.1,1.21.8,26.4.1. Who has 1.8.9:no says no to every pack
  --minutes <n>       how long they play, default 8
  --stay <seconds>    how long a player stays before leaving for some seconds, default 240
  --only <a,b,..>     only some of build, chest, fight, stroll, fly, land, nether, and three that nobody does otherwise: die, shaft, from
                      the village down to y 12, and sky, with an elytra down from y 300. Of these too nobody does any otherwise: mine, a wall
                      dug as fast as it goes, farm, breed, trade, village, a walk in one the world has made, end, through the portal to the End,
                      display, a turning sign beside a golem, town, bed, ride, windows and pack, one that another plugin sends in the middle of play.
                      Both windows and pack need --beside build/plugin/shown.calcite. For halls, a plugin's own world, add build/plugin/halls.calcite
  --latency <a-b>     every second player sits a to b milliseconds from the server, there and back, with jitter within that range.
                      With --strict on GitHub, the local line loses 0.2 percent of packets too
  --strict            the players look whether their game shows what the server has: the blocks before their house after all they do, and what they
                      carry before they leave. It fails if something is wrong, somebody is thrown out or Refract has a fault in the server's log
  --apart <blocks>    the houses are so far from each other, such as 320, that nobody sees another player, and each has a street of its own
  --chunks            say how many of the chunks somebody of the same version had got before with the same bytes
  --town              not the usual evening: everybody takes the pack with the newer textures, and runs through a town of
                      newer blocks, teleports out and comes back
  --packs             everybody takes the pack with the newer textures, which an owner has on from the start. Without this it is off
  --among <n>         so many peaceful newer mobs walk about the village, and everybody takes the pack, which shows them as they look.
                      Setting newer_mobs=0 leaves their looks out
  --settings <toml>   lines for Refract's config.toml, with \\n between them, such as newer_textures_displays=0
  --view <chunks>     the server's view distance, default 8
  --per-process <n>   players in one process, default 6
  --steady <MiB>      fail if the server has so much more for each player in the last quarter than in the second
  --rest <seconds>    how long the empty server is watched before and after, default 45
  --at-once           they all join in the same second, as after a restart, and not one after the other
  --record            keep what the server sent the first 26.4.1 player, for tools/xlate
  --weigh             and send it through the translator for each older version (bin/weigh.js)
  --crowd <n>         and among this many players who get each packet in turn, with --perf function by function
  --count <a,b,..>    and count its instructions, function by function, for these versions. Needs valgrind
                      with --packs also for a player who has the pack, up to 1.20.1
  --against <commit>  with --weigh: whether each version gets the same bytes of that commit's engine, and with --count how many
                      instructions that one needs
  --perf <seconds>    look with Linux's perf at what the server spends its time on, from a minute into the evening
  --xlate <exe>       that translator, default $REFRACT_XLATE or build/xlate
  --plugin <build>    a refract.calcite, a release such as v0.5.0 or the number of a run of real-client.yml. Default build/plugin/refract.calcite
  --beside <a,b,..>   other plugins on the server, as .calcite files
  --no-plugin         a server without Refract, for 26.4.1 players only
  --calcite <exe>     default as in the survival suite
  --log-dir <dir>     default tests/harness/.cache/evening/<time>
  --out <file>        the report, default report.json in that folder`

const HALF = 47
const OLDER = ['1.8.9', '1.12.2', '1.16.5', '1.20.1', '1.21.1', '1.21.8']
/** As many houses as the village has room for, but for the last street, where the portal is. */
const MOST = 110

/** Newer than most of the clients, and none of them hurts a player. */
const PEACEFUL = ['copper_golem', 'armadillo', 'sniffer', 'camel', 'allay', 'frog', 'strider', 'bee', 'fox', 'panda']

async function letInMobs (server, count) {
  for (let i = 0; i < count; i++) await server.order(`summon minecraft:${PEACEFUL[i % PEACEFUL.length]} ${(i * 29) % 81 - 40}.5 ${FLOOR + 1} ${(i * 53) % 81 - 40}.5 {PersistenceRequired:1b}`)
}

/** A village in the sky: a floor with a house's place and a chest for each player, and a way to the Nether. With `apart` each house has a floor of its own. */
async function buildVillage (server, players, apart, withEnd) {
  for (const rule of ['keep_inventory true', 'mob_griefing false', 'advance_time true']) await server.order(`gamerule minecraft:${rule}`)
  await server.order(`forceload add ${-HALF - 1} ${-HALF - 1} ${HALF} ${HALF}`)
  const fill = (a, b, block) => server.order(`fill ${a.join(' ')} ${b.join(' ')} minecraft:${block}`)
  for (let ms = 0; ; ms += 500) {
    try { await fill([-HALF, FLOOR, -HALF], [HALF, FLOOR, HALF], 'stone_bricks'); break } catch (e) { if (ms > 60000) throw e; await sleep(500) }
  }
  // Light, so that only the zombies a player asks for come.
  for (let x = -40; x <= 40; x += 9) for (let z = -40; z <= 40; z += 9) await server.order(`setblock ${x} ${FLOOR} ${z} minecraft:sea_lantern`)
  for (let n = 0; n < players; n++) {
    const h = homeOf(n, apart)
    const around = `${h.x - HALF} ${h.z - 4} ${h.x + HALF} ${h.z + 7}`
    if (apart) {
      await server.order(`forceload add ${around}`)
      for (let ms = 0; ; ms += 500) {
        try { await fill([h.x - HALF, FLOOR, h.z - 4], [h.x + HALF, FLOOR, h.z + 7], 'stone_bricks'); break } catch (e) { if (ms > 60000) throw e; await sleep(500) }
      }
      for (let x = h.x - 45; x <= h.x + 45; x += 9) await server.order(`setblock ${x} ${FLOOR} ${h.z + 1} minecraft:sea_lantern`)
    }
    const items = ['stone 40', 'oak_log 32', 'iron_ingot 12', 'copper_ingot 20', 'resin_brick 16', 'pale_oak_planks 30'].map((s, i) => { const [id, count] = s.split(' '); return `{Slot:${i === 5 ? 9 : i}b,id:"minecraft:${id}",count:${count}}` })
    await server.order(`setblock ${h.x} ${h.y} ${h.z - 2} minecraft:chest[facing=south]{Items:[${items}]}`)
    // From now on it is there while its player is.
    if (apart) await server.order(`forceload remove ${around}`)
  }
  const { x, y, z } = PORTAL
  await fill([x - 1, y - 1, z], [x + 2, y + 3, z], 'obsidian')
  await fill([x, y, z], [x + 1, y + 2, z], 'nether_portal[axis=x]')
  if (withEnd) {
    const e = END_PORTAL
    await fill([e.x - 1, e.y, e.z - 1], [e.x + 1, e.y, e.z + 1], 'end_portal')
  }
  await server.order(`setworldspawn 0 ${FLOOR + 1} 0`)
}

/** Where the world has a village, nearest to the middle. */
async function villageOf (server) {
  const answer = (await server.ask('locate structure #minecraft:village')).join(' ')
  const at = /\[(-?\d+), [^,]+, (-?\d+)\]/.exec(answer)
  if (!at) throw new Error(`this world has no village: ${answer}`)
  return { x: Number(at[1]), z: Number(at[2]) }
}

async function buildTown (server) {
  const [a, b] = [-HALF - 1, HALF]
  await server.order(`forceload add ${TOWN.x + a} ${TOWN.z + a} ${TOWN.x + b} ${TOWN.z + b}`)
  const [floor, ...rows] = townCommands()
  for (let ms = 0; ; ms += 500) {
    try { await server.order(floor); break } catch (e) { if (ms > 60000) throw e; await sleep(500) }
  }
  for (const row of rows) await server.order(row)
}

/** How far player `n` sits from the server, the same each evening. */
function lineOf (n, [from, to]) {
  const jitter = Math.round((to - from) / 3)
  const rtt = Math.round(from + numbers(1000 + n)() * (to - from - jitter))
  return { rtt, jitter }
}

run(async () => {
  const { values } = cli(USAGE, {
    seed: { type: 'string' },
    task: { type: 'string' }, slot: { type: 'string' }, players: { type: 'string', default: '10' }, first: { type: 'string', default: '0' }, clients: { type: 'string', default: '1.8.9,1.12.2,1.16.5,1.20.1,1.21.1,1.21.8,26.4.1' },
    minutes: { type: 'string', default: '8' }, stay: { type: 'string', default: '240' }, only: { type: 'string' }, apart: { type: 'string' }, chunks: { type: 'boolean', default: false }, view: { type: 'string', default: '8' }, 'per-process': { type: 'string', default: '6' },
    rest: { type: 'string', default: '45' }, steady: { type: 'string' }, strict: { type: 'boolean', default: false }, latency: { type: 'string' }, beside: { type: 'string' }, town: { type: 'boolean', default: false }, packs: { type: 'boolean', default: false }, among: { type: 'string', default: '0' }, settings: { type: 'string', default: '' }, record: { type: 'boolean', default: false }, weigh: { type: 'boolean', default: false }, count: { type: 'string' }, against: { type: 'string' }, crowd: { type: 'string', default: '0' }, perf: { type: 'string' }, xlate: { type: 'string' }, 'at-once': { type: 'boolean', default: false }, 'no-plugin': { type: 'boolean', default: false }, out: { type: 'string' }, plugin: { type: 'string' }, calcite: { type: 'string' }, 'log-dir': { type: 'string' }
  })
  const dir = values['log-dir'] || path.join(cacheRoot(), 'evening', String(Date.now()))
  const packs = values.packs || values.town || Number(values.among) > 0
  fs.mkdirSync(dir, { recursive: true })
  const players = Number(values.players)
  if (!(players >= 1 && players <= MOST)) throw new Error(`Use 1 to ${MOST} players`)
  const first = Number(values.first)
  const apart = values.apart ? Number(values.apart) : undefined
  if (apart !== undefined && !(apart >= 100 && apart % 16 === 0)) throw new Error('--apart is a multiple of 16 from 112 on')
  const kinds = values.clients.split(',').map(v => { const [version, no] = v.trim().split(':'); return { protocol: toProtocol(version), refuses: no === 'no' } })
  const protocols = kinds.map(k => k.protocol)
  const only = values.town ? ['town'] : values.only?.split(',')
  const far = values.latency === undefined ? null : /^(\d+)-(\d+)$/.exec(values.latency)?.slice(1).map(Number)
  if (far === undefined || (far && far[0] > far[1])) throw new Error(`--latency is two numbers of milliseconds, such as 100-300, not ${values.latency}`)
  const seed = Number(values.seed ?? 0)
  if (!Number.isSafeInteger(seed)) throw new Error('--seed needs an integer')
  const beside = values.beside?.split(',').map(f => path.resolve(f))
  if (only?.some(w => ['pack', 'windows'].includes(w)) && !beside?.some(f => path.basename(f) === 'shown.calcite')) throw new Error('pack and windows need --beside build/plugin/shown.calcite')
  if (only?.includes('halls') && !beside?.some(f => path.basename(f) === 'halls.calcite')) throw new Error('halls needs --beside build/plugin/halls.calcite')
  const strict = values.strict
  if (values['no-plugin'] && protocols.some(p => p !== 779)) throw new Error('Without Refract only 26.4.1 can join: --clients 26.4.1')
  if (values.weigh && !protocols.slice(0, players).includes(779)) throw new Error('--weigh needs a 26.4.1 player to record: --clients 26.4.1,... or more --players')
  if (values.record && process.env.GITHUB_ACTIONS && !values.weigh) throw new Error('A recording is never uploaded, so --record is of no use on GitHub: --weigh uses it there')
  const visitsIn = values.record || values.weigh ? recordIn(dir, values.record) : null
  const log = m => console.log(`[evening] ${m}`)
  const lines = []
  const backend = await startCalcite({
    port: portsFor(taskFrom(values)).backend, calcite: values.calcite, beside, plugin: values['no-plugin'] ? undefined : values.plugin ? buildFrom(values.plugin, path.join(cacheRoot(), 'builds', values.plugin.replace(/\W/g, ''))) : path.join(repoRoot(), 'build/plugin/refract.calcite'), copyLogTo: path.join(dir, 'backend.log'),
    viewDistance: Number(values.view), pluginConfig: values['no-plugin'] ? undefined : `${packs ? PACKS_ON : PACKS_OFF}${values.settings.replaceAll('\\n', '\n')}\n`,
    properties: { 'level-type': 'minecraft:normal', 'level-seed': values.seed ?? 'refract', 'generator-settings': '{}', difficulty: 'normal', 'generate-structures': Boolean(only?.includes('village')), 'max-players': players + 1, 'allow-flight': false },
    // All players come from one address here, and Calcite gives one address no more than 16 packs at a time.
    calciteProperties: { 'plugin-resource-pack-downloads-per-address': 0 }
  })
  const report = { machine: `${os.cpus().length} x ${os.cpus()[0]?.model.trim()}`, seed: values.seed ?? 'refract', players, protocols, minutes: Number(values.minutes), samples: [], profiles: [], marks: {}, people: [], stray: [], late: [] }
  const mark = name => { report.marks[name] = Date.now(); log(name) }
  const workers = []
  let stopWatching = () => {}
  try {
    const server = new ServerView(backend, 'Nobody')
    server.patience = 60000
    await buildVillage(server, first + players, apart, only?.includes('end'))
    const village = only?.includes('village') ? await villageOf(server) : null
    if (only?.includes('town')) await buildTown(server)
    if (only?.includes('halls')) await makeHalls(server)
    await letInMobs(server, Number(values.among))
    if (packs) await packsMade(backend)
    const load = machineLoad()
    stopWatching = watchProcess(backend.proc.child.pid, 5, s => report.samples.push({ ...s, load: load(), free: Math.round(os.freemem() / 1048576) }))
    mark('empty')
    await sleep(Number(values.rest) * 1000)
    mark('coming')
    const each = Number(values['per-process'])
    const reports = []
    const joined = new Set()
    for (let n = 0; n < players; n++) {
      if (n % each === 0) {
        const child = fork(fileURLToPath(new URL('../lib/evening/worker.js', import.meta.url)), { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], execArgv: ['--max-old-space-size=3072'] })
        child.stderr.on('data', d => lines.push(String(d)))
        child.on('exit', code => { if (code) report.stray.push(`a player process ended with ${code}`) })
        child.on('message', async m => {
          if (m.ask) { try { child.send({ answer: m.ask, lines: await server.ask(m.command) }) } catch (e) { if (child.connected) child.send({ answer: m.ask, error: e.message }) } }
          if (m.report) { reports.push(m.report) }
          if (m.joined) joined.add(m.joined)
          if (m.stray) report.stray.push(m.stray)
          if (m.late !== undefined) report.late.push({ at: Date.now(), ms: m.late, mb: m.mb })
        })
        workers.push(child)
      }
      workers.at(-1).send({ player: { n: first + n, seed, ...kinds[n % kinds.length], port: backend.port, stay: Number(values.stay), only, apart, strict, village, line: far && n % 2 ? lineOf(first + n, far) : null, chunks: values.chunks, packs, record: n === protocols.indexOf(779) ? visitsIn : null } })
      if (!values['at-once']) await sleep(1500)
    }
    // Their first join is a time of its own: what they need then, they need once.
    for (const by = Date.now() + 120000; joined.size < players && Date.now() < by;) await sleep(200)
    if (joined.size < players) report.stray.push(`only ${joined.size} of ${players} were in after two minutes`)
    report.profiles.push({ at: Date.now(), text: await server.ask('profile plugins'), mspt: await server.ask('mspt') })
    mark('playing')
    await server.ask('profile start --local')
    const end = Date.now() + Number(values.minutes) * 60000
    const looked = values.perf ? sleep(60000).then(() => sampleProcess(backend.proc.child.pid, Number(values.perf), dir)).catch(e => [`perf: ${e.message}`]) : null
    while (Date.now() < end) {
      await sleep(Math.min(30000, Math.max(0, end - Date.now())))
      if (!backend.proc.alive()) throw new Error('the server ended')
      report.profiles.push({ at: Date.now(), text: await server.ask('profile plugins'), mspt: await server.ask('mspt') })
      const s = report.samples.at(-1)
      if (s) log(`${Math.round((Date.now() - report.marks.playing) / 1000)} s: ${s.private.toFixed(0)} MiB, machine ${(s.load * 100).toFixed(0)} %, ${s.free} MiB free`)
      if (os.freemem() < 2 * 1024 ** 3) { report.stopped = 'less than 2 GB of memory free on this machine'; break }
    }
    if (looked) report.perf = await looked
    await server.ask('profile stop --local')
    mark('leaving')
    for (const w of workers) w.send({ over: true })
    for (const by = Date.now() + 120000; reports.length < players && Date.now() < by;) await sleep(200)
    report.people = reports.sort((a, b) => Number(a.name.slice(3)) - Number(b.name.slice(3)))
    if (reports.length !== players) report.stray.push(`only ${reports.length} of ${players} players reported back`)
    if (report.stopped) report.stray.push(report.stopped)
    mark('left')
    await sleep(Number(values.rest) * 1000)
    report.profiles.push({ at: Date.now(), text: await server.ask('profile plugins'), mspt: await server.ask('mspt'), health: await server.ask('health') })
    mark('end')
    report.ticks = await profiled(backend.dir)
  } finally {
    stopWatching()
    for (const w of workers) w.kill()
    await backend.stop()
  }
  const text = fs.readFileSync(path.join(dir, 'backend.log'), 'utf8').split('\n')
  report.faults = text.filter(l => /refract/i.test(l) && /WARN|ERROR|error|fault/.test(l)).slice(0, 200)
  report.overBudget = overBudget(text)
  report.warnings = warnings(text).slice(0, 60)
  if (lines.length) fs.writeFileSync(path.join(dir, 'players.log'), lines.join(''))
  if (values.chunks) {
    report.chunks = sameChunks(report.people)
    for (const p of report.people) delete p.chunks
  }
  report.summary = summarize(report)
  if (values.weigh) {
    // The longest visit says the most.
    const visits = fs.readdirSync(visitsIn).filter(f => /^Eve\d+-\d+\.bin$/.test(f)).map(f => path.join(visitsIn, f)).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)
    if (!visits.length) throw new Error('nothing was recorded to weigh')
    const what = { xlate: values.xlate || process.env.REFRACT_XLATE || path.join(repoRoot(), 'build/xlate'), record: visits[0], log }
    report.weights = await weighAll({ ...what, clients: OLDER.map(toProtocol), crowd: Number(values.crowd) })
    if (values.perf && Number(values.crowd)) report.sampled = sampleCrowd({ ...what, clients: OLDER.map(toProtocol), crowd: Number(values.crowd) })
    const counted = values.count ? values.count.split(',').map(v => toProtocol(v.trim())) : []
    if (counted.length) report.counts = countInstructions({ ...what, clients: counted })
    // From 764 on a game has to answer more before it is in, which an evening doesn't have.
    const dressed = packs ? counted.filter(p => p < 764) : []
    if (dressed.length) report.withPack = countInstructions({ ...what, clients: dressed, pack: true })
    if (values.against) {
      const commit = commitOf(values.against)
      log(`against the engine of ${commit}:`)
      const before = await buildOf(commit, path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'refract-against-')), 'xlate'))
      report.against = { commit, ...await against({ before, after: path.resolve(what.xlate), record: what.record, clients: OLDER.map(toProtocol), counts: report.counts, log }) }
      if (dressed.length) report.against.withPack = await against({ before, after: path.resolve(what.xlate), record: what.record, clients: dressed, counts: report.withPack, pack: true, log })
    }
  }
  writeJson(values.out || path.join(dir, 'report.json'), report)
  for (const l of [...told(report.summary), ...report.chunks ? toldChunks(report.chunks) : []]) log(l)
  log(`on ${report.machine}`)
  for (const l of report.perf ?? []) log(l)
  log(`in ${dir}`)
  if (strict) for (const [line, n] of report.warnings.slice(0, 25)) log(`in the server's log ${n}x: ${line}`)
  const wrong = [values.steady === undefined ? null : growing(report.summary, Number(values.steady)), ...strict ? notClean(report.summary, pluginFaults(text)) : []].filter(Boolean)
  for (const w of wrong) log(process.env.GITHUB_ACTIONS ? `\n::error::${w}` : w)
  return wrong.length ? 1 : 0
})
