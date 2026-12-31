// The slowest call of the engine for each client version, with what a large server sends and what a player
// with large stacks sends back. Calcite ends a
// player's connection when one packet takes a plugin more than 20 ms, and a server owner's processor may be
// half as fast as this one. "The slowest call" in docs/dev/TESTING.md.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { largeClient } from '../lib/large-client.js'
import { PACK, PACK_URL, both } from '../lib/item-sweep.js'
import { encodeVarInt as varint, splitFrames } from '../lib/framing.js'
import { everyRecipe, largeServer, tuffToCut } from '../lib/large-server.js'
import { ownTemp } from '../lib/own-temp.js'
import { packetTable, serializePacket } from '../lib/protocol.js'
import { hall, pond, street, town } from '../lib/town.js'
import { gameVersionOf, loadVersion, PROTOCOLS, toProtocol } from '../lib/versions.js'
import { shownOn } from '../../../tools/textures/shown.js'

const USAGE = 'usage: slowest.js [path/to/xlate] [--ms] [--all] [clients ...]\n  xlate has to be built with calx build --release --fuel, and is $REFRACT_XLATE when none is named\n  --ms   go by the processor time instead of loop turns, the least of three runs\n  --all  print every case, not just the slowest'
const args = process.argv.slice(2)
const flag = name => args.includes(name) && !!args.splice(args.indexOf(name), 1)
// Compare the two builds on the same runner for this branch.
if (args.includes('--against')) {
  const { buildHere, buildOf, commitOf } = await import('../lib/translator.js')
  const { execFileSync } = await import('node:child_process')
  const take = name => args.splice(args.indexOf(name), 2)[1]
  const base = commitOf(take('--against'))
  const out = take('--log-dir')
  take('--slot')
  take('--out')
  const bytes = flag('--bytes')
  process.env.REFRACT_BOX_PAIR = '1'
  const before = path.resolve(os.tmpdir(), 'xlate-before')
  const after = path.resolve(os.tmpdir(), 'xlate-after')
  await buildOf(base, before)
  await buildHere(after)
  const run = (side, exe, options) => {
    const result = execFileSync(process.execPath, [process.argv[1], exe, '--all', ...options, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
    fs.writeFileSync(path.join(out, side + '.txt'), result)
    console.log(side, result.split('\n').filter(row => /^\d|chest and an inventory of enchanted|full box of enchanted|enchanted sword/.test(row)).join('\n'))
  }
  run('before', before, [])
  run('after', after, [])
  run('before-ms', before, ['--ms'])
  run('after-ms', after, ['--ms'])
  if (bytes) execFileSync(process.execPath, ['tests/harness/bin/same-bytes.js', '--before', before, '--after', after, '--out', path.join(out, 'bytes.json')], { stdio: 'inherit' })
  process.exit(0)
}
const [ms, all] = [flag('--ms'), flag('--all')]
// What `real-client.yml` gives every program of its `bots`. This one starts no server and prints what it has to say.
for (const name of ['--slot', '--log-dir', '--out']) if (args.includes(name)) args.splice(args.indexOf(name), 2)
const xlate = /^[^\d]|[\\/]/.test(args[0] ?? '') ? args.shift() : process.env.REFRACT_XLATE
const clients = args
if (!xlate) throw new Error(USAGE)

// Calcite also ends a call after 20 million loop turns, which are the same on every machine. A sixteenth of that is the limit here: on a
// server's machine a million is up to 7 ms, a machine can be half as fast, and a call has 20. What comes many times a minute has less.
const LIMIT = { turns: 1200, ms: 5 }
const OFTEN = { turns: 800, ms: 2 }
// Every player has a login of their own, and nobody gets in without it: a call of it that runs over throws out all who come.
const LOGIN = { turns: 650, ms: 2 }
// What a client is sent as soon as it says that it has the pack with the newer textures. Many of them say so at once after a restart.
const DRESSED = { turns: 450, ms: 1.5 }

// A player's heap gives nothing back before they leave, so what it takes has to stop growing. In MiB, from the 40th chunk of a walk to
// the 160th.
const GROWTH = 1
// Nothing else comes as often and is as large as a chunk, so on a server with many players this is where the time goes. In thousands of
// turns, for a chunk of the walk. Up to 1.15.2 the blocks of a chunk are packed anew.
const chunkLimit = protocol => protocol < 735 ? 160 : 65

// A sprint through a town of newer blocks, by a player whose pack lays displays over them: the nearest thousand change with every block they
// go. In thousands of turns for each tick. It was 150 before the displays went past the steps (`engine/alike.calx`).
const SPRINT = 20

// Two changes that are each just under a limit are over it together, and nobody sees that before both are in `main`. So `ci` says in its summary
// what is this near, and doesn't fail for it.
const NEAR = 0.9

const { join, cases, stay, view, crowd, place } = largeServer()
const walk = [...join, ...stay(160)]
const input = Buffer.concat([...join, ...cases.flatMap(c => c.frames)])
ownTemp()
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-slowest-'))

function run (protocol, bound, sent, more) {
  const file = path.join(dir, `${protocol}`)
  return new Promise((resolve, reject) => {
    const child = spawn(xlate, ['--server', '779', '--client', String(protocol), '--state', 'join', '--bound', bound, '--times', file, ...more], { stdio: ['pipe', 'ignore', 'pipe'] })
    let problems = ''
    child.stderr.on('data', d => { problems += d })
    child.on('error', reject)
    child.stdin.on('error', () => {})
    child.on('close', () => {
      const failed = problems.split('\n').find(l => /"kind":"(handler_failed|bad_input|chain|usage|runaway)"/.test(l))
      if (failed) return reject(new Error(`${protocol}: ${failed.slice(0, 400)}`))
      resolve(fs.readFileSync(file, 'utf8').trim().split('\n').map(l => l.split(' ').map(Number)))
    })
    child.stdin.end(sent)
  })
}

// A player on 1.8 turns the pack on by themselves. As if they had.
const ON = ['--settings', 'newer_textures_1_8 = true']

// What each packet of `sent` took.
async function spentOn (protocol, bound, sent, more = []) {
  const runs = [await run(protocol, bound, sent, more)]
  if (ms) runs.push(await run(protocol, bound, sent, more), await run(protocol, bound, sent, more))
  const spent = runs[0].map(([, turns], i) => ms ? Math.min(...runs.map(r => r[i][0])) / 1000 : turns / 1000)
  if (!ms && !spent.some(t => t)) throw new Error('xlate counts no loop turns: build it with calx build --release --fuel')
  return spent
}

// The calls that set a player's translator up, on a server that compresses what it sends and on one that doesn't.
async function login (protocol) {
  const rows = []
  for (const [kind, calls] of [['compressed', ['compression', 'success', 'the first call after it']], ['plain', ['success', 'the first call after it']]]) {
    const spent = await spentOn(protocol, 'clientbound', Buffer.alloc(0), ['--login', kind])
    if (spent.length !== calls.length) throw new Error(`${protocol}: a ${kind} login has ${spent.length} calls`)
    calls.forEach((name, i) => rows.push({ name: `the login, ${kind}: ${name}`, login: true, spent: spent[i] }))
  }
  return rows
}

async function measure (protocol) {
  const spent = await spentOn(protocol, 'clientbound', input)
  let at = join.length
  const rows = cases.map(({ name, often, frames }) => ({ name, often, spent: Math.max(...spent.slice(at, at += frames.length)) }))
  const client = largeClient(xlate, protocol)
  const taken = await spentOn(protocol, 'both', client.input)
  const theirs = client.cases.map(({ name, often, at: nr }) => ({ name: `from the player: ${name}`, often, spent: taken[nr] }))
  if (process.env.REFRACT_BOX_PAIR) {
    const { LARGE } = await import('../lib/large-server.js')
    const { SLOT, joined, converse, echo } = await import('../lib/item-sweep.js')
    const { withoutPings, parsePacket } = await import('../lib/protocol.js')
    const game = loadVersion(protocol)
    const held = LARGE[0][1].components[0].data.contents.slice(0, 9)
    const first = joined(protocol)
    const server = loadVersion(779)
    const given = held.map((item, i) => [0, serializePacket(server, 'play', 'toClient', 'set_slot', { windowId: 0, stateId: 0, slot: SLOT + i, item })])
    const packets = [...first, ...given]
    const got = converse(xlate, protocol, packets)
    const header = varint(packetTable(game, 'play', 'toClient').byName.get('set_slot')).length + (protocol >= 756 ? 4 : 3)
    const slot = varint(packetTable(game, 'play', 'toServer').byName.get('set_creative_slot')).length
    for (const [i] of given.entries()) {
      const payload = withoutPings(game, got[first.length + i].client)[0]
      const raw = parsePacket(game, 'play', 'toClient', payload).data.item
      const send = echo(protocol, game, payload, header, raw)
      send.writeInt16BE(SLOT + i, slot)
      packets.push([1, send])
    }
    const answers = converse(xlate, protocol, packets)
    if (answers.slice(-9).some(answer => !answer.server.length)) throw new Error('missing stack from the hotbar')
    const times = await spentOn(protocol, 'both', Buffer.concat(packets.map(([way, sent]) => both(way, sent))))
    theirs.push({ name: 'a creative hotbar of nine enchanted tools and pieces of armor, total', spent: times.slice(-9).reduce((a, b) => a + b) })
  }
  return [...await login(protocol), ...await dressed(protocol), ...await goDown(protocol), { name: 'the join itself', often: false, spent: Math.max(...spent.slice(0, join.length)) }, ...rows, ...theirs]
}

// The join of a player whose game takes the pack. The world is kept back until it says that it has it, and what waits goes a few packets at a time. 26.4 knows
// every block of 26.4.1 and gets none.
async function dressed (protocol) {
  if (protocol === 778) return []
  const [newest, own] = [loadVersion(779), loadVersion(protocol)]
  const down = (name, fields) => [0, serializePacket(newest, 'play', 'toClient', name, fields)]
  const packets = splitFrames(Buffer.concat(join)).map(f => [0, f.payload])
  const finish = varint(packetTable(newest, 'configuration', 'toClient').byName.get('finish_configuration'))
  const at = packets.findIndex(([, p]) => finish.equals(p))
  if (protocol >= 764) packets.splice(at + 1, 0, [1, varint(packetTable(own, 'configuration', 'toServer').byName.get('finish_configuration'))])
  packets.push(down('chunk_batch_start', {}))
  const answer = packets.length
  for (const result of [3, 0]) packets.push([1, serializePacket(own, 'play', 'toServer', 'resource_pack_receive', { hash: '0'.repeat(40), uuid: PACK, result })])
  const calls = () => { for (let i = 0; i < 200; i++) packets.push(down('keep_alive', { keepAliveId: [0, i] })) }
  calls()
  const book = packets.length
  packets.push(down(...everyRecipe()))
  calls()
  const cuts = packets.length
  for (const packet of tuffToCut()) packets.push(down(...packet))
  calls()
  const spent = await spentOn(protocol, 'both', Buffer.concat(packets.map(([way, p]) => both(way, p))), ['--pack', PACK_URL, ...ON])
  if (!ms && Math.max(...spent.slice(answer, book)) < 50) throw new Error(`${protocol}: nothing waited for the answer about the pack`)
  return [
    { name: 'the join of a player who takes the pack', dressed: true, spent: Math.max(...spent.slice(answer, book)) },
    { name: 'every recipe of vanilla in the book, with the pack', often: false, spent: Math.max(...spent.slice(book, cuts)) },
    { name: 'a newer block in a stonecutter, with that book', often: false, spent: Math.max(...spent.slice(cuts)) }
  ]
}

// The calls of a player up to 1.16.5 who goes down a shaft, past the height at which the window onto the world moves (`docs/dev/WHOLE_HEIGHT.md`):
// the server sends every chunk once more.
async function goDown (protocol) {
  if (protocol > 754) return []
  const own = loadVersion(protocol)
  const at = y => [1, serializePacket(own, 'play', 'toServer', 'position', { x: 8, y, z: 8, onGround: true, flags: { onGround: true } })]
  const sent = frames => splitFrames(Buffer.concat(frames)).map(f => [0, f.payload])
  // 1.8 names no teleport: it answers a `transaction` behind each, and they count down from -1 (`engine/steps/s047_107/teleports.calx`).
  const arrived = protocol >= 107 ? [['teleport_confirm', { teleportId: 2 }]] : [1, 2, 3, 4].map(n => ['transaction', { windowId: 0, action: -n, accepted: true }])
  const packets = [...sent([...join, place(8, 60, 8), ...view(), ...crowd]), ...arrived.map(p => [1, serializePacket(own, 'play', 'toServer', ...p)]), at(60)]
  const [begin, down] = [packets.length, sent(view())]
  packets.push(at(39.5), at(39), ...down)
  const spent = await spentOn(protocol, 'both', Buffer.concat(packets.map(([way, p]) => both(way, p))), ['--settings', 'whole_height = true'])
  return [{ name: 'the window onto the world moves', often: false, spent: Math.max(...spent.slice(begin)) }]
}

// The calls of a player who comes to a town and walks through it, and what the walk takes for each tick. Nothing where no block has displays.
async function visit (protocol) {
  const there = town(protocol)
  if (!there) return null
  const spent = await spentOn(protocol, 'both', there.input, ['--pack', PACK_URL, ...ON])
  const { from, to } = there.parts.find(p => p.name === 'a walk')
  const each = spent.slice(from, to).reduce((a, b) => a + b, 0) / there.ticks
  if (!ms && each < 2) throw new Error(`${protocol}: the town has no displays, a tick of the walk takes ${each}k turns`)
  return { each, rows: rowsOf('a town of newer blocks', there, spent) }
}

// The dearest call of each part of a session. Only the first part doesn't come often.
const rowsOf = (what, { parts }, spent) => parts.map(({ name, from, to }, i) => ({ name: `${what}: ${name}`, often: i > 0, spent: Math.max(...spent.slice(from, to)) }))

// The calls of a player who comes to a street of written signs that hang, and walks away and back. Up to 1.19.2 each is a coat over another sign, whose words are told anew with it.
async function shop (protocol) {
  if (protocol < 393) return []
  const there = street(protocol)
  return rowsOf('a street of signs', there, await spentOn(protocol, 'both', there.input, ['--pack', PACK_URL, ...ON]))
}

// The calls of a player in a hall of light blocks who takes one into the hand. Only on versions that get marks for them.
async function lit (protocol) {
  if (!shownOn(protocol).marks.length) return []
  const there = hall(protocol)
  const rows = rowsOf('a hall of light blocks', there, await spentOn(protocol, 'both', there.input, ['--pack', PACK_URL, ...ON]))
  if (!ms && rows.find(r => r.name.endsWith('in the hand')).spent < 40) throw new Error(`${protocol}: no light block has a mark`)
  return rows
}

// The calls of a player in a pond full of columns of bubbles. Only for games that take them for still water.
async function fizzy (protocol) {
  if (protocol >= 393) return []
  const there = pond(protocol)
  const rows = rowsOf('a pond of bubble columns', there, await spentOn(protocol, 'both', there.input, ['--pack', PACK_URL, ...ON, '--clock', '1']))
  if (!ms && rows.find(r => r.name.endsWith('still in it')).spent < 40) throw new Error(`${protocol}: no column has bubbles`)
  return rows
}

// How much more a player's heap has taken after 160 new chunks than after 40, how much it has then, and what the dearest of them took.
function heap (protocol) {
  return new Promise((resolve, reject) => {
    const child = spawn(xlate, ['--server', '779', '--client', String(protocol), '--state', 'join', '--bound', 'clientbound', '--memory'], { stdio: ['pipe', 'pipe', 'pipe'] })
    let [said, problems] = ['', '']
    child.stdout.on('data', d => { said += d })
    child.stderr.on('data', d => { problems += d })
    child.on('error', reject)
    child.stdin.on('error', () => {})
    child.on('close', code => {
      const rows = said.trim().split('\n').map(l => l.split(' ').map(Number))
      const taken = rows.map(r => r[1] / 1048576)
      if (code || taken.length !== walk.length + 1) return reject(new Error(`${protocol}: the walk ended with ${code} after ${taken.length - 1} of ${walk.length} packets: ${problems.slice(0, 400)}`))
      const chunk = Math.max(...rows.slice(join.length + 1).map(r => r[3])) / 1000
      resolve({ grew: taken.at(-1) - taken[join.length + 80], taken: taken.at(-1), chunk })
    })
    child.stdin.end(Buffer.concat(walk))
  })
}

const queue = (clients.length ? clients.map(toProtocol) : PROTOCOLS).filter(p => p < 779)
const results = new Map()
const heaps = new Map()
const visits = new Map()
const waiting = [...queue]
try {
  await Promise.all(Array.from({ length: ms ? 1 : Math.min(4, os.availableParallelism()) }, async () => {
    for (let next; (next = waiting.shift()) !== undefined;) {
      const seen = await visit(next)
      if (seen) visits.set(next, seen.each)
      results.set(next, [...await measure(next), ...seen?.rows ?? [], ...await shop(next), ...await lit(next), ...await fizzy(next)])
      if (!ms) heaps.set(next, await heap(next))
    }
  }))
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}

const show = n => ms ? `${n.toFixed(3)} ms` : `${n.toFixed(3)}k turns`
let over = 0
const near = []
const weigh = (protocol, what, spent, limit) => {
  const said = `${gameVersionOf(protocol)}: ${what} takes ${show(spent)}, and the limit is ${show(limit)}`
  if (spent > limit) {
    over++
    console.error(`  TOO SLOW ${said}`)
  } else if (!ms && spent > limit * NEAR) near.push(said)
}
for (const protocol of queue) {
  const rows = results.get(protocol).sort((a, b) => b.spent - a.spent)
  console.log(`${gameVersionOf(protocol)} (${protocol}): ${show(rows[0].spent)}, ${rows[0].name}${heaps.has(protocol) ? `; a heap of ${heaps.get(protocol).taken} MiB after 160 chunks of at most ${show(heaps.get(protocol).chunk)}` : ''}${visits.has(protocol) ? `; ${ms ? `${visits.get(protocol).toFixed(3)} ms` : show(visits.get(protocol))} a tick in a town of newer blocks` : ''}`)
  if (all) for (const r of rows.slice(1)) console.log(`    ${show(r.spent)}, ${r.name}`)
  for (const r of rows) weigh(protocol, r.name, r.spent, (r.login ? LOGIN : r.dressed ? DRESSED : r.often ? OFTEN : LIMIT)[ms ? 'ms' : 'turns'])
}
for (const [protocol, { grew, taken, chunk }] of heaps) {
  weigh(protocol, 'a chunk of the walk', chunk, chunkLimit(protocol))
  if (grew <= GROWTH) continue
  over++
  console.error(`  KEEPS GROWING ${gameVersionOf(protocol)}: the heap took ${grew} MiB more from the 40th chunk to the 160th and has ${taken}, and the limit is ${GROWTH}`)
}
if (!ms) for (const [protocol, each] of visits) weigh(protocol, 'a tick of a sprint through a town of newer blocks', each, SPRINT)
if (near.length) {
  const title = `Near the limit of \`slowest.js\`, more than ${NEAR * 100} % of it`
  console.log(`${title}:\n${near.map(n => `  ${n}`).join('\n')}`)
  if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Near the limit of slowest.js::${near[0]}${near.length > 1 ? `, and ${near.length - 1} more` : ''}`)
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${title}\n\n${near.map(n => `- ${n}\n`).join('')}`)
}
// Turns are the same everywhere, but how long they take is up to the machine.
if (over && !ms) process.exitCode = 1
