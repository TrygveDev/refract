// What an older player costs: sends what a 26.4.1 player was sent in a real evening through the engine for each older version, in
// a heap like the one Calcite gives a player. It says what the heap holds and has taken, and how long each packet took.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import { splitFrames } from '../framing.js'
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
    if ([47, 340].includes(protocol) && fs.existsSync(record + '.times')) w.stacks = await stacksAgain(path.resolve(xlate), protocol, record, frames, nameOf, weigh, log)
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
 * Which functions the engine spends its work in for each protocol, in instructions that valgrind counts: the same on every
 * machine and every time, unlike time. `own` is what a function did itself, `with` what it did with all it called, and
 * `callers` who asked the dearest ones for it, with how often each did.
 */
export function countInstructions ({ xlate, record, clients, packets = 20000, top = 30, log = () => {} }) {
  const once = fs.readFileSync(record)
  const frames = splitFrames(once)
  const input = once.subarray(0, frames[Math.min(packets, frames.length) - 1].offset)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-count-'))
  const all = {}
  // Valgrind gives no function its name when it can't read a program's notes for debuggers. Without those it takes the names of the program itself.
  const lean = path.join(dir, 'xlate')
  try {
    execFileSync('strip', ['--strip-debug', '-o', lean, path.resolve(xlate)])
    for (const protocol of clients) {
      const file = path.join(dir, String(protocol))
      const run = spawnSync('valgrind', ['--tool=callgrind', `--callgrind-out-file=${file}`, lean, '--server', '779', '--client', String(protocol), '--state', 'join', '--bound', 'clientbound'], { input, maxBuffer: 2 ** 31 - 1, env: { ...process.env, GLIBC_TUNABLES: LOOPS } })
      const total = Number(/Collected : (\d+)/.exec(String(run.stderr))?.[1])
      if (!total) throw new Error(`valgrind said: ${String(run.error ?? run.stderr).slice(-600)}`)
      const annotate = (...options) => execFileSync('callgrind_annotate', ['--auto=no', '--threshold=100', ...options, file], { encoding: 'utf8', maxBuffer: 2 ** 30 }).split('\n')
      const table = inclusive => annotate(`--inclusive=${inclusive}`)
        .map(l => /^\s*([\d,]+) \([\s\d.]+%\)\s+(?:\S*:)?(.+?)(?: \[.*\])?$/.exec(l)).filter(Boolean).map(([, n, name]) => [Number(n.replaceAll(',', '')), name]).filter(([, name]) => name !== 'PROGRAM TOTALS')
      const own = table('no').slice(0, 200)
      all[protocol] = { total, own, with: table('yes').slice(0, 200), callers: callersOf(annotate('--tree=caller'), new Set(own.slice(0, 16).map(([, name]) => name))) }
      log(`${gameVersionOf(protocol)}: ${(total / 1e6).toFixed(0)} million instructions for ${Math.min(packets, frames.length)} packets`)
      for (const [n, name] of all[protocol].own.slice(0, top)) log(`    ${(100 * n / total).toFixed(1).padStart(5)} %  ${name}`)
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  return all
}

/**
 * What a change in the engine saves on this very evening: whether each version still gets the same bytes, and how many instructions
 * `after` needs for each hundred of `before`. `counts` is of `countInstructions` for `after`.
 */
export async function against ({ before, after, record, clients, counts, log = () => {} }) {
  const all = {}
  const input = fs.readFileSync(record)
  for (const protocol of clients) {
    const [{ differs }] = await compare({ before, after, protocol, list: [{ name: 'the evening', input, args: ['--clock', '40'], bound: 'clientbound' }] })
    all[protocol] = { differs }
    log(`${gameVersionOf(protocol)}: ${differs ?? 'the same bytes'}`)
  }
  const counted = Object.keys(counts ?? {}).map(Number)
  const earlier = countInstructions({ xlate: before, record, clients: counted, top: 0 })
  for (const protocol of counted) {
    const [was, is] = [earlier[protocol].total, counts[protocol].total]
    all[protocol] = { ...all[protocol], before: was, after: is }
    log(`${gameVersionOf(protocol)}: ${(was / 1e6).toFixed(1)} million instructions before and ${(is / 1e6).toFixed(1)} now, ${(100 * is / was).toFixed(1)} of a hundred`)
    const own = new Map(earlier[protocol].own.map(([n, name]) => [name, n]))
    const moved = new Map(counts[protocol].own.map(([n, name]) => [name, n - (own.get(name) ?? 0)]))
    for (const [name, n] of own) if (!moved.has(name)) moved.set(name, -n)
    for (const [name, n] of [...moved].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 12)) if (Math.abs(n) > was / 2000) log(`    ${n > 0 ? '+' : ''}${(100 * n / was).toFixed(2)} %  ${name}`)
  }
  return all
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

// Measure what repeats cost by sending the same packets twice more. Once with just the stacks
// new to that player in a minute and once with empty slots, so both pay for the windows.
async function stacksAgain (xlate, protocol, record, frames, nameOf, weigh, log) {
  const { frame } = await import('../framing.js')
  const { parsePacket, serializePacket } = await import('../protocol.js')
  const version = loadVersion(779)
  const times = JSON.parse(fs.readFileSync(record + '.times'))
  const seen = new Map()
  const counts = {}
  const all = []
  const fresh = []
  const empty = []
  const track = []
  const put = (name, data) => serializePacket(version, 'play', 'toClient', name, data)
  for (const [index, { payload }] of frames.entries()) {
    const name = nameOf(index)
    const packet = frame(payload)
    all.push(packet)
    if (!['window_items', 'set_slot', 'set_cursor_item', 'set_player_inventory', 'entity_equipment'].includes(name)) {
      fresh.push(packet)
      empty.push(packet)
      continue
    }
    const { data, consumed, error } = parsePacket(version, 'play', 'toClient', payload)
    if (!consumed || !put(name, data).equals(payload)) throw new Error(name + ' did not round trip, ' + error)
    const row = counts[name] ??= { packets: 0, stacks: 0, repeated: 0, samePacket: 0, plain: 0, repeatedPlain: 0 }
    row.packets++
    const slots = name === 'window_items' ? [...data.items.map((_, i) => [data.items, i]), [data, 'carriedItem']]
      : name === 'entity_equipment' ? data.equipments.map(e => [e, 'item'])
        : [[data, name === 'set_slot' ? 'item' : 'contents']]
    for (const [holder, at] of slots) {
      const item = holder[at]
      if (!item.itemCount) continue
      row.stacks++
      const plain = !item.addedComponentCount && !item.removedComponentCount
      if (plain) row.plain++
      const bytes = put('set_cursor_item', { contents: item }).toString('base64')
      const before = seen.get(bytes)
      if (before !== undefined && times[index] - times[before] <= 60000) {
        row.repeated++
        if (plain) row.repeatedPlain++
        if (before === index) row.samePacket++
        holder[at] = { itemCount: 0 }
      }
      seen.set(bytes, index)
    }
    fresh.push(frame(put(name, data)))
    for (const [holder, at] of slots) holder[at] = { itemCount: 0 }
    empty.push(frame(put(name, data)))
    track.push([index, name])
  }
  const tally = {}
  for (const [key, packets] of Object.entries({ all, fresh, empty })) {
    const stream = Buffer.concat(packets)
    const table = {}
    for (let run = 0; run < 3; run++) {
      const { code, err, rows } = await weigh(xlate, protocol, stream)
      if (code || rows.length !== frames.length + 1 || /bad_input|handler_failed|runaway/.test(err)) throw new Error('weigh ' + key + ' ' + rows.length + ' ' + err.slice(0, 300))
      const totals = {}
      for (const [index, name] of track) {
        const [, , us, turns] = rows[index + 1]
        for (const group of ['total', name]) {
          const cost = totals[group] ??= { us: 0, turns: 0 }
          cost.us += us
          cost.turns += turns
        }
      }
      for (const [group, cost] of Object.entries(totals)) (table[group] ??= []).push(cost)
    }
    tally[key] = table
  }
  const result = { counts, tally, duration: times.at(-1) - times[0], frames: times.length }
  log('Stacks on ' + protocol + ': ' + JSON.stringify(result))
  return result
}
