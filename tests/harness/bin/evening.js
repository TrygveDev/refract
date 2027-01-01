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
import { countOver } from '../lib/evening/over.js'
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

const ROWS = ['1.8.9', '1.12.2', '1.16.5', '1.19.3', '1.21.4']
const OVER = ['v0.5.0', 'f498796398708b81e0bd484c2357da3c565f80c2', 'cc7332273fc493a60714aa0c2892ee7d068811d7', 'd3c02c491becc9a38410b93470989c71adb3ebb9', '39d1a595c15dd33226f52ee6cb97aa04986770f7', 'fc4d6626f58344b42c2ee2c4dc6194e64dd3a08f', '5fdaa66bf306516aba37be085b709109b1997ffd', '5537bba2089f88957b8709853e1e28e3ba7748dd', 'e8441c0da7d6b342cfc61b1b3853e7f30a3c6c24', '14caa4f6dfba8919a2cc5303906d3b803354aff6', '816f0a562329743efed65f22f921370e4a9f3090', '4127758763be35959a2a027ada932ef35a34f9f1', '3083db37a0021be1c1483fb08cdae96717a3f6ad', '674a7709250371a9b49bfd026847fcb916b17d23', 'b860b8b619a9b80ebfc2261356b8b74473121769', '90c579bb4535adf0dedee454c47bd3f9675b39a2', '415efead846ba87ca4f2e17550610cf8d0e7164f', 'fec3e75bfe2d7d1ddcab8586db081dd6c1bd2560', '0880d9b0f1b19a3524cc10f40c249fdfc2451a64', '5546b7cdde2144d57440038b49d1b761365d0e0e', 'f68e75b3cb36d1ced45dc56de938c1e2638349bc', 'd7f28b632316486a91552b55f9c9473218bf34d4', '3a7a054060dc4ed4d1202539449a256b2d5bf6c1', '5a62a5816f5914757d75870ed9ec2b8fd7bd84fa', '7be89bf56f86355cce37b08dfb32ad5ab03d3245', 'e214ba3cc7d08e24dc0eb7444d65e123f8e07dd0', 'b0a459de4f2041cdab80c6cb0cc748a8e21cc514', '79d2628fa34fe65eb80ec757206cac2609f7bce9', '87455d1e6c66ef94b664a41b31f82fcc283082c5', '6d303b6916495a9ce40f4070f6ce86d423355379', 'b054595dcc355e8962c9bedca90870740b5925a4', '855cd32e7dec7da42ccd5f81cd096dceb3e08d8c', '8d741cb2b22889922e890d50b75daede5d6a26be', '493da9c1418d395e73de6ccee068776f983075e1', '788a40e46f3c25a3fc9ea5d1ec62d49cbbd8304c', 'e32d223637703ead02d45475f82782d8bc2dd685', '11dab0a3ebca1f0c7691844c2606e475c55bb15d', 'eddff87c4d210a2d3c1f215186793b888add591e', 'd13f52863a3f426cd9ca6fc52ce237bbc1b12000', '41c40f12c0ffc1defb1b8d29bfa793a6a8469981', 'd6b007c973bfc964dedd89c05b6009c7bf91dca6', 'ebe65ec55cd4ed0f900a0f84daed06d36d8c218e', 'd93945f79a1930682a6bf5448716ad42dfccfa6d', 'bea7b1aa657ed51b578065d33ffd4142c83d2f8e', '8b77da786cf4fd6472ec4963b5080287017350c0', '7e919cf6af20d163b2a5f5d1e418220237acca45', 'fe0e79623fada6dd5cb0c629e5681441ed1e3a03', 'eb05256142011b7435b1f06112591910d11289d6', '036f5f13c7582fb318282b1982131949d69c5d3f', 'ece5f4e16965fba1b439a93cdab1a95bfe229560', '485089e272289a9a62f118d84136a7d58140c968', '2a5b0a9e403de9a79161f221ae580644543783ab', '86f91ae9616226def72012bbdc9cd0d77640fccc', '6889d0814d121fe9efb38fe1ee177edaa8da61fc', 'd139339b2633e7657f527815baf89570f14a64e5', 'ffb3d4122460976ceab32b63d1263f887b779de8', 'ddb6a605b417269bb8ca39b26a87d05ea9c6985d', '4d458322bc9df8847cb74a9ade2122b763f447d1', '0e523b357ad6de7fea49d4bfe78acbd0acdf7f15', '5960eedb4c9c6db66310e0f085595643e1e7dc32', 'f403dbcb88a92bd98086e09f305f23791e981183', 'ff90d4af7cd6831b328c6ef45d722f631078648d', 'f152891abda4fd013c0bd47c9cc588d2f61c2d6e', 'e547d8d688bf9423e7427c2b8ef3aa325c483caf', '1e49ed44801b2c0b75ab5bf0fd89231dbd102144', '47273357eaf745e2677e78d95bbc67f647b76e19', '90f30c4f83eb9c66bb1a39b275b3cee789c685b6', '9133e91cedddacddfdbf705d74377a82ac982b67', '42305fb0d5221a34a67a17dd27dc34295c102f77', 'ad7654e195642be880905dc4b7d0ddbac28d2ae6', '17883a545d8e0bfc12348a60709c36c0375e3b2b', '1174bf7a7ced3b04f502ee242536ab49706bbbe1', '56428413691168be9d3c9a9343d2787c1f3da79f', 'ff61ffb877e0a1b06037d0f9c23a1ac51992ec67']
const HALF = 47
const OLDER = ['1.8.9', '1.12.2', '1.16.5', '1.19.3', '1.21.4', '1.21.8']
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
    rest: { type: 'string', default: '45' }, steady: { type: 'string' }, 'count-over': { type: 'string' }, strict: { type: 'boolean', default: false }, latency: { type: 'string' }, beside: { type: 'string' }, town: { type: 'boolean', default: false }, packs: { type: 'boolean', default: false }, among: { type: 'string', default: '0' }, settings: { type: 'string', default: '' }, record: { type: 'boolean', default: false }, weigh: { type: 'boolean', default: false }, count: { type: 'string' }, against: { type: 'string' }, crowd: { type: 'string', default: '0' }, perf: { type: 'string' }, xlate: { type: 'string' }, 'at-once': { type: 'boolean', default: false }, 'no-plugin': { type: 'boolean', default: false }, out: { type: 'string' }, plugin: { type: 'string' }, calcite: { type: 'string' }, 'log-dir': { type: 'string' }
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
    // A join is over in seconds, so who wants to see that has to look from before it.
    const look = after => sleep(after).then(() => sampleProcess(backend.proc.child.pid, Number(values.perf), dir)).catch(e => [`perf: ${e.message}`])
    if (values['at-once']) await server.ask('profile start --local')
    const early = values.perf && values['at-once'] ? look(0) : null
    if (early) await sleep(1500)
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
    if (!values['at-once']) await server.ask('profile start --local')
    const end = Date.now() + Number(values.minutes) * 60000
    const looked = early ?? (values.perf ? look(60000) : null)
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
    report.ticks = await profiled(backend.dir, dir)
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
    if (values['count-over']) {
      const [part, parts] = values['count-over'].split('/').map(Number)
      const at = n => Math.floor(n * (OVER.length - 1) / parts)
      report.over = await countOver({ record: what.record, log, clients: ROWS.map(toProtocol), commits: [...part > 1 ? [OVER[0]] : [], ...OVER.slice(at(part - 1), at(part) + 1)] })
      writeJson(values.out || path.join(dir, 'report.json'), report)
      return 0
    }
    report.weights = await weighAll({ ...what, clients: OLDER.map(toProtocol), crowd: Number(values.crowd) })
    if (values.perf && Number(values.crowd)) report.sampled = sampleCrowd({ ...what, clients: OLDER.map(toProtocol), crowd: Number(values.crowd) })
    if (values.count) report.counts = countInstructions({ ...what, clients: values.count.split(',').map(v => toProtocol(v.trim())) })
    if (values.against) {
      const commit = commitOf(values.against)
      log(`against the engine of ${commit}:`)
      const before = await buildOf(commit, path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'refract-against-')), 'xlate'))
      report.weightsBefore = await weighAll({ ...what, xlate: before, log: () => {}, clients: OLDER.map(toProtocol), crowd: Number(values.crowd) })
      report.against = { commit, ...await against({ before, after: path.resolve(what.xlate), record: what.record, clients: OLDER.map(toProtocol), counts: report.counts, log }) }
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
