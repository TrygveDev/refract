// What an older player costs: sends what a 26.4.1 player was sent in a real evening through the engine for each older version, in
// a heap like the one Calcite gives a player. It says what the heap holds and has taken, and how long each packet took.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import { splitFrames } from '../framing.js'
import { PACK, WITH_PACK, both } from '../item-sweep.js'
import { packetTable, parsePacket, serializePacket } from '../protocol.js'
import { compare } from '../same-bytes.js'
import { gameVersionOf, loadVersion } from '../versions.js'

const MB = 1048576
const mb = n => (n / MB).toFixed(1)

/**
 * Where an evening's visits are recorded. What a server sent has the game's world, registries and recipes in it, so that is the evening's
 * own folder `dir` only when somebody wants to `keep` it, and never on GitHub, which uploads from there. Otherwise a temporary one.
 */
export const recordIn = (dir, keep, env = process.env) => keep && !env.GITHUB_ACTIONS ? dir : fs.mkdtempSync(path.join(os.tmpdir(), 'refract-visits-'))

/** The heap after each packet and what it took: `[[used, taken, microseconds, turns, most held, went on as it was], ...]`, the first before any. */
function weigh (xlate, protocol, stream, beside = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(xlate, ['--server', '779', '--client', String(protocol), '--state', 'join', '--bound', 'clientbound', '--memory', ...beside.length ? ['--beside', beside.join(',')] : []], { stdio: ['pipe', 'pipe', 'pipe'] })
    const out = []
    let err = ''
    child.stdout.on('data', d => out.push(d))
    child.stderr.on('data', d => { err += d })
    child.stdin.on('error', () => {})
    child.on('error', reject)
    child.on('close', code => resolve({ code, err: err.slice(0, 500), rows: Buffer.concat(out).toString().trim().split('\n').map(l => l.split(' ').map((n, i) => i === 2 ? n / 1000 : Number(n))) }))
    child.stdin.end(stream)
  })
}

// From this size on a server packs a packet, unless its owner changed that.
const PACKED_FROM = 256

/** What goes over the line for `frames`: how many packets, their bytes, and their bytes as a server packs them. */
export function sizeOf (frames) {
  let [bytes, packed] = [0, 0]
  for (const { payload } of frames) {
    bytes += payload.length
    packed += payload.length < PACKED_FROM ? payload.length + 2 : deflateSync(payload).length + 4
  }
  return { packets: frames.length, bytes, packed }
}

/** What the player is sent of `stream`. */
function sent (xlate, protocol, stream) {
  const { status, stdout, stderr } = spawnSync(xlate, ['--server', '779', '--client', String(protocol), '--state', 'join', '--bound', 'clientbound', '--clock', '40'], { input: stream, maxBuffer: 2 ** 31 - 1 })
  if (status === null || status > 1) throw new Error(`${protocol}: xlate ended with ${status} ${String(stderr).slice(0, 300)}`)
  return sizeOf(splitFrames(stdout))
}

/** The middle one, the 99th of a hundred, the 999th of a thousand and the largest. */
export function spread (list) {
  const sorted = [...list].sort((a, b) => a - b)
  const at = q => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]
  return { middle: at(0.5), p99: at(0.99), p999: at(0.999), longest: sorted.at(-1) }
}

/** What each kind of packet took, the dearest first: `[{ name, count, whole, micros, turns }]`. `whole` is how many went on as they were. */
export function byName (packets, nameOf) {
  const kinds = new Map()
  for (const [i, [,, micros, turns, , whole]] of packets.entries()) {
    const name = nameOf(i)
    if (!kinds.has(name)) kinds.set(name, { name, count: 0, whole: 0, micros: 0, turns: 0 })
    const kind = kinds.get(name)
    kind.count++
    kind.whole += whole
    kind.micros += micros
    kind.turns += turns
  }
  return [...kinds.values()].sort((a, b) => b.turns - a.turns || b.micros - a.micros)
}

/**
 * Weighs `record`, a file of `evening.js`, for each protocol of `clients`, one after the other, so that none waits for a processor.
 * `crowd`: that many players of these versions get every packet in turn, and the time of one of them is told beside the time alone.
 * `times`: the visit this many times over, as one long stay. `steps`: how many of the largest steps up, and of the dearest packets, are named, and `kinds` how many kinds of packet.
 */
export async function weighAll ({ xlate, record, clients, times = 1, steps = 6, kinds = 15, crowd = 0, log = () => {} }) {
  const once = fs.readFileSync(record)
  const frames = splitFrames(once)
  const table = loadVersion(779).protocolJson
  const mapped = state => table[state].toClient.types.packet[1][0].type[1].mappings
  const names = { configuration: mapped('configuration'), play: mapped('play') }
  const notes = record.replace(/bin$/, 'json')
  const doing = fs.existsSync(notes) ? JSON.parse(fs.readFileSync(notes)) : []
  const during = n => doing.findLast(([from]) => from <= n)?.[1] ?? ''
  // The play packets again: the whole visit but its configuration, which ends with `finish_configuration`.
  const finish = Number(Object.keys(names.configuration).find(k => names.configuration[k] === 'finish_configuration'))
  const begins = frames.findIndex(f => f.id === finish && f.payload.length === 1) + 1
  const stream = Buffer.concat([once, ...Array(times - 1).fill(once.subarray(frames[begins].offset))])
  const frameAt = i => frames[i < frames.length ? i : begins + (i - frames.length) % (frames.length - begins)]
  const nameOf = i => { const { id } = frameAt(i); return names[i < begins ? 'configuration' : 'play']['0x' + id.toString(16).padStart(2, '0')] ?? String(id) }
  const said = i => `${nameOf(i)} of ${frameAt(i).payload.length} bytes, ${during(i)}`
  // Once they are in, until they leave: from the first thing they do on. Old recordings don't say when that was.
  const [first, last] = [doing[1], doing.at(-1)]
  const stay = first?.[2] ? { from: first[0], to: last[0], ticks: (last[2] - first[2]) / 50 } : null
  const size = ({ packets, bytes, packed }) => `${packets} packets of ${mb(bytes)} MiB, ${mb(packed)} as they go over the line`
  log(`${size(sizeOf(frames))}, ${doing.length} activities`)
  const all = {}
  for (const protocol of clients) {
    const { code, err, rows } = await weigh(path.resolve(xlate), protocol, stream)
    const [start, ...packets] = rows
    const quarters = k => [1, 2, 3, 4].map(q => rows[Math.min(rows.length - 1, Math.floor(rows.length * q / 4))][k])
    const spent = packets.map(r => r[2])
    const turns = packets.map(r => r[3])
    const sum = list => list.reduce((a, b) => a + b, 0)
    const named = (list, of) => list.map((r, i) => [of(r, i), i]).filter(([d]) => d > 0).sort((a, b) => b[0] - a[0]).slice(0, steps).map(([d, i]) => [d, said(i)])
    const w = {
      start: start[0],
      held: quarters(0),
      taken: quarters(1),
      most: rows.at(-1)[4],
      takenAtStart: start[1],
      micros: { ...spread(spent), all: sum(spent), packets: spent.length },
      turns: { ...spread(turns), all: sum(turns) },
      grew: named(packets, (r, i) => r[1] - rows[i][1]),
      dearest: named(packets, r => r[2]),
      kinds: byName(packets, nameOf),
      sent: sent(path.resolve(xlate), protocol, once),
      fault: code ? `ended with ${code} ${err}` : null
    }
    all[protocol] = w
    if (crowd) {
      const others = Array.from({ length: crowd - 1 }, (_, i) => clients[(clients.indexOf(protocol) + 1 + i) % clients.length])
      const among = (await weigh(path.resolve(xlate), protocol, stream, others)).rows.slice(1)
      const there = among.map(r => r[2])
      w.crowd = { players: crowd, ...spread(there), all: sum(there) }
      if (stay) w.stay = { packets: stay.to - stay.from, ticks: Math.round(stay.ticks), kinds: byName(among.slice(stay.from, stay.to), i => nameOf(i + stay.from)).sort((a, b) => b.micros - a.micros) }
    }
    log(`${gameVersionOf(protocol)}: ${mb(w.start)} MiB before the first packet, with ${mb(w.takenAtStart)} taken; held ${w.held.map(mb).join(', ')} at each quarter, ${mb(w.most)} at most; taken ${w.taken.map(mb).join(', ')}${w.fault ? `; ${w.fault}` : ''}`)
    const us = n => n < 10 ? n.toFixed(1) : n.toFixed(0)
    log(`    a packet took ${us(w.micros.middle)} µs in the middle, ${us(w.micros.p99)} at the 99th of 100, ${us(w.micros.p999)} at the 999th of 1,000, ${us(w.micros.longest)} at most, ${us(w.micros.all / 1000)} ms in all`)
    log(`    the player is sent ${size(w.sent)}`)
    if (w.crowd) log(`    among ${crowd} players ${us(w.crowd.middle)} µs, ${us(w.crowd.p99)}, ${us(w.crowd.p999)} and ${us(w.crowd.longest)}, ${us(w.crowd.all / 1000)} ms in all: ${(w.crowd.all / w.micros.all).toFixed(1)} times as long as alone`)
    if (w.stay) {
      const [n, whole] = [w.stay.ticks, sum(w.stay.kinds.map(k => k.micros))]
      log(`    once in, for ${(n / 20).toFixed(0)} s: ${(w.stay.packets / n).toFixed(1)} packets and ${us(whole / n)} µs of each tick, of which`)
      for (const k of w.stay.kinds.slice(0, kinds)) log(`    ${us(k.micros / n).padStart(7)} µs ${(100 * k.micros / whole).toFixed(1).padStart(5)} %  ${k.name}: ${(k.count / n).toFixed(2)} a tick of ${us(k.micros / k.count)} µs`)
    }
    if (w.turns.all) log(`    in loop turns ${w.turns.middle}, ${w.turns.p99}, ${w.turns.p999} and ${w.turns.longest}, ${(w.turns.all / 1e6).toFixed(1)} million in all`)
    for (const [d, what] of w.grew) log(`    +${mb(d)} MiB: ${what}`)
    for (const [d, what] of w.dearest) log(`    ${us(d)} µs: ${what}`)
    const whole = w.kinds.reduce((a, k) => a + k.whole, 0)
    log(`    ${whole} of ${packets.length} packets went on as they were. By kind, the dearest first: how many, their share of the turns and of the time`)
    for (const k of w.kinds.slice(0, kinds)) log(`    ${String(k.count).padStart(7)} ${(100 * k.turns / (w.turns.all || 1)).toFixed(1).padStart(5)} % ${(100 * k.micros / w.micros.all).toFixed(1).padStart(5)} %  ${k.name}${k.whole ? `, ${k.whole} as they were` : ''}`)
  }
  return all
}

/** Where the engine spends its time with `crowd` players of these versions in turn, by Linux's `perf`: `[[percent, function], ...]`. */
export function sampleCrowd ({ xlate, record, clients, crowd, top = 60, log = () => {} }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-sample-'))
  try {
    const data = path.join(dir, 'data')
    const others = Array.from({ length: crowd - 1 }, (_, i) => clients[(1 + i) % clients.length])
    execFileSync('sudo', ['perf', 'record', '-q', '-e', 'cpu-clock', '-F', '4999', '-o', data, '--', path.resolve(xlate), '--server', '779', '--client', String(clients[0]), '--state', 'join', '--bound', 'clientbound', '--memory', '--beside', others.join(',')], { input: fs.readFileSync(record), stdio: ['pipe', 'ignore', 'inherit'] })
    const rows = execFileSync('sudo', ['perf', 'report', '-i', data, '--stdio', '--no-children', '-s', 'symbol', '--percent-limit', '0.05'], { encoding: 'utf8', maxBuffer: 2 ** 26, stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n').map(l => /^\s+([\d.]+)%\s+\[.\] (\S+)/.exec(l)).filter(Boolean).map(([, share, name]) => [Number(share), name])
    execFileSync('sudo', ['rm', '-f', data])
    log(`where the time goes with ${crowd} players in turn:`)
    for (const [share, name] of rows.slice(0, top)) log(`    ${share.toFixed(1).padStart(5)} %  ${name}`)
    return rows
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

// Valgrind counts an instruction for each byte of a large copy, which glibc leaves to one instruction of the processor. So a copy was a third
// of the count, and a fourteenth of the time. With this glibc copies in a loop, 128 bytes a turn, which counts about as it costs.
const LOOPS = 'glibc.cpu.x86_rep_movsb_threshold=2000000000:glibc.cpu.x86_rep_stosb_threshold=2000000000'

/**
 * `frames`, what a server sent in an evening, as a conversation with a player on `protocol` (up to 763) who takes the pack as the world begins: `{ input, args }`
 * for xlate. The evening says only what came to the player, so what they do is made up: they stand where the server puts them, or in the middle of the chunk
 * it says they have walked to, and their game speaks up twenty times a second.
 */
export function dressed (protocol, frames) {
  const [newest, own] = [loadVersion(779), loadVersion(protocol)]
  const { byName } = packetTable(newest, 'play', 'toClient')
  const [BEGINS, PLACED, WALKED, SECOND] = ['chunk_batch_start', 'position', 'update_view_position', 'update_time'].map(n => byName.get(n))
  const finish = packetTable(newest, 'configuration', 'toClient').byName.get('finish_configuration')
  const packets = []
  const says = (name, fields) => packets.push([1, serializePacket(own, 'play', 'toServer', name, fields)])
  const ground = { onGround: true, flags: { onGround: true, hasHorizontalCollision: false } }
  let [play, has, teleports] = [false, false, 0]
  const at = { x: 0, y: 64, z: 0 }
  // Up to 1.16.5 the lowest block of a world, here 64 below 0, is at 0.
  const there = () => ({ ...at, y: at.y + (protocol < 755 ? 64 : 0), ...ground })
  for (const { id, payload } of frames) {
    packets.push([0, payload])
    if (!play) { play = id === finish && payload.length === 1; continue }
    if (id === BEGINS && !has) {
      has = true
      for (const result of [3, 0]) says('resource_pack_receive', { hash: '0'.repeat(40), uuid: PACK, result })
    } else if (id === PLACED) {
      const { teleportId, x, y, z, flags } = parsePacket(newest, 'play', 'toClient', payload).data
      for (const [k, n] of Object.entries({ x, y, z })) at[k] = flags?.[k] ? at[k] + n : n
      if (protocol >= 107) says('teleport_confirm', { teleportId })
      says('position_look', { ...there(), yaw: 0, pitch: 0 })
      // 1.8 names no teleport. It answers a `transaction` behind each, and they count down from -1 (`engine/steps/s047_107/teleports.calx`).
      if (protocol < 107) says('transaction', { windowId: 0, action: -++teleports, accepted: true })
    } else if (id === WALKED) {
      const { chunkX, chunkZ } = parsePacket(newest, 'play', 'toClient', payload).data
      if (Math.floor(at.x / 16) === chunkX && Math.floor(at.z / 16) === chunkZ) continue
      Object.assign(at, { x: chunkX * 16 + 8.5, z: chunkZ * 16 + 8.5 })
      says('position', there())
    } else if (id === SECOND) for (let i = 0; i < 20; i++) says('flying', ground)
  }
  return { input: Buffer.concat(packets.map(([way, payload]) => both(way, payload))), args: ['--bound', 'both', ...WITH_PACK, '--clock', '40'] }
}

/**
 * Which functions the engine spends its work in for each protocol, in instructions that valgrind counts: the same on every
 * machine and every time, unlike time. `own` is what a function did itself, `with` what it did with all it called, and
 * `callers` who asked the dearest ones for it, with how often each did. With `pack` the player has the pack with the newer textures.
 */
export function countInstructions ({ xlate, record, clients, packets = 20000, top = 30, pack = false, log = () => {} }) {
  const once = fs.readFileSync(record)
  const frames = splitFrames(once)
  const first = frames.slice(0, Math.min(packets, frames.length) - 1)
  const said = first.length ? once.subarray(0, frames[first.length].offset) : once
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-count-'))
  const all = {}
  // Valgrind gives no function its name when it can't read a program's notes for debuggers. Without those it takes the names of the program itself.
  const lean = path.join(dir, 'xlate')
  try {
    execFileSync('strip', ['--strip-debug', '-o', lean, path.resolve(xlate)])
    for (const protocol of clients) {
      const file = path.join(dir, String(protocol))
      const { input, args } = pack ? dressed(protocol, first) : { input: said, args: ['--bound', 'clientbound'] }
      const run = spawnSync('valgrind', ['--tool=callgrind', `--callgrind-out-file=${file}`, lean, '--server', '779', '--client', String(protocol), '--state', 'join', ...args], { input, maxBuffer: 2 ** 31 - 1, env: { ...process.env, GLIBC_TUNABLES: LOOPS } })
      const total = Number(/Collected : (\d+)/.exec(String(run.stderr))?.[1])
      if (!total) throw new Error(`valgrind said: ${String(run.error ?? run.stderr).slice(-600)}`)
      const annotate = (...options) => execFileSync('callgrind_annotate', ['--auto=no', '--threshold=100', ...options, file], { encoding: 'utf8', maxBuffer: 2 ** 30 }).split('\n')
      const table = inclusive => annotate(`--inclusive=${inclusive}`)
        .map(l => /^\s*([\d,]+) \([\s\d.]+%\)\s+(?:\S*:)?(.+?)(?: \[.*\])?$/.exec(l)).filter(Boolean).map(([, n, name]) => [Number(n.replaceAll(',', '')), name]).filter(([, name]) => name !== 'PROGRAM TOTALS')
      const own = table('no').slice(0, 200)
      all[protocol] = { total, own, with: table('yes').slice(0, 200), callers: callersOf(annotate('--tree=caller'), new Set(own.slice(0, 16).map(([, name]) => name))) }
      log(`${gameVersionOf(protocol)}${pack ? ' with the pack' : ''}: ${(total / 1e6).toFixed(0)} million instructions for ${Math.min(packets, frames.length)} packets`)
      for (const [n, name] of all[protocol].own.slice(0, top)) log(`    ${(100 * n / total).toFixed(1).padStart(5)} %  ${name}`)
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  return all
}

/**
 * What a change in the engine saves on this very evening: whether each version still gets the same bytes, and how many instructions
 * `after` needs for each hundred of `before`. `counts` is of `countInstructions` for `after`. With `pack` the players have the pack, and a change
 * may well show them more: then it says how long both took over the whole evening instead of whether the bytes are the same.
 */
export async function against ({ before, after, record, clients, counts, pack = false, log = () => {} }) {
  const all = {}
  if (pack) {
    for (const protocol of clients) {
      const took = timesOf(protocol, splitFrames(fs.readFileSync(record)), [before, after])
      all[protocol] = { took }
      log(`${gameVersionOf(protocol)} with the pack: ${took.map(n => n.toFixed(1)).join(' ms before and ')} now for the whole evening`)
    }
  }
  const input = fs.readFileSync(record)
  for (const protocol of pack ? [] : clients) {
    const [{ differs }] = await compare({ before, after, protocol, list: [{ name: 'the evening', input, args: ['--clock', '40'], bound: 'clientbound' }] })
    all[protocol] = { differs }
    log(`${gameVersionOf(protocol)}: ${differs ?? 'the same bytes'}`)
  }
  const counted = Object.keys(counts ?? {}).map(Number)
  const earlier = countInstructions({ xlate: before, record, clients: counted, top: 0, pack })
  for (const protocol of counted) {
    const [was, is] = [earlier[protocol].total, counts[protocol].total]
    all[protocol] = { ...all[protocol], before: was, after: is }
    log(`${gameVersionOf(protocol)}${pack ? ' with the pack' : ''}: ${(was / 1e6).toFixed(1)} million instructions before and ${(is / 1e6).toFixed(1)} now, ${(100 * is / was).toFixed(1)} of a hundred`)
    const own = new Map(earlier[protocol].own.map(([n, name]) => [name, n]))
    const moved = new Map(counts[protocol].own.map(([n, name]) => [name, n - (own.get(name) ?? 0)]))
    for (const [name, n] of own) if (!moved.has(name)) moved.set(name, -n)
    for (const [name, n] of [...moved].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 12)) if (Math.abs(n) > was / 2000) log(`    ${n > 0 ? '+' : ''}${(100 * n / was).toFixed(2)} %  ${name}`)
  }
  return all
}

// How many milliseconds each of `builds` worked on the evening `frames` for a player on `protocol` who has the pack: the middle one of five each, in turns, so that what else a machine does meets both.
function timesOf (protocol, frames, builds) {
  const { input, args } = dressed(protocol, frames)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-times-'))
  try {
    const took = builds.map(() => [])
    for (let i = 0; i < 5 * builds.length; i++) {
      const file = path.join(dir, String(i))
      const run = spawnSync(path.resolve(builds[i % builds.length]), ['--server', '779', '--client', String(protocol), '--state', 'join', ...args, '--times', file], { input, maxBuffer: 2 ** 31 - 1 })
      if (run.status === null || run.status > 1) throw new Error(`${protocol}: xlate ended with ${run.status} ${String(run.error ?? run.stderr).slice(0, 300)}`)
      took[i % builds.length].push(fs.readFileSync(file, 'utf8').trim().split('\n').reduce((all, l) => all + Number(l.split(' ')[0]), 0) / 1000)
    }
    return took.map(list => spread(list).middle)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

/** Who calls each of `names`, from what callgrind_annotate writes with `--tree=caller`: the callers first, marked `<`, then the function, marked `*`. */
export function callersOf (lines, names) {
  const callers = {}
  let above = []
  for (const line of lines) {
    const m = /^\s*([\d,]+) \([\s\d.]+%\)\s+([<*>])\s+(?:\S*:)?(.+?)(?: \(([\d,]+)x\))?(?: \[.*\])?$/.exec(line)
    if (!m) { above = []; continue }
    const [, cost, mark, name, times] = m
    if (mark === '<') above.push([Number(cost.replaceAll(',', '')), Number((times ?? '0').replaceAll(',', '')), name])
    if (mark === '*' && names.has(name)) callers[name] = above.sort((a, b) => b[0] - a[0]).slice(0, 24)
    if (mark !== '<') above = []
  }
  return callers
}
