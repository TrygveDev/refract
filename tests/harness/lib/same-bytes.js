// The same packets through two builds of the translator, and whether every version gets the same of both, to the byte. For a change that
// is only meant to make something cheaper. "The same bytes as before" in docs/dev/TESTING.md.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { questionsOf } from './again.js'
import { splitFrames } from './framing.js'
import { PACK_URL, both, joined } from './item-sweep.js'
import { largeClient } from './large-client.js'
import { largeServer } from './large-server.js'
import { packetTable, parsePacket, serializePacket } from './protocol.js'
import { rng, synthAll } from './synth.js'
import { tag } from './text-cases.js'
import { SENT, everyText } from './text-places.js'
import { town } from './town.js'
import { loadVersion } from './versions.js'

const [CLIENT, SERVER] = [0, 1]
const NEWEST = 779
// What moves a side to another state, after which the rest of a conversation would only be refused.
const TURNS = new Set(['start_configuration', 'configuration_acknowledged', 'login'])

/** The ways packets of a conversation go, behind the join of a player on `protocol`. */
const conversation = (protocol, packets) => Buffer.concat([...joined(protocol), ...packets].map(([way, payload]) => both(way, payload)))

/** A frame of `--bound clientbound` as one of a conversation. */
const down = frames => splitFrames(Buffer.concat(frames)).map(f => [CLIENT, f.payload])

// The fields that name an entity. Of a few entities each is spawned, dressed, moved and removed, and a step meets what it remembers.
const ENTITY = /^(entityId|entity_id|entityIds|passengers|vehicle|target|collectedEntityId|collectorEntityId|holdingEntityId|attachedEntityId|cameraId|playerId)$/
const FEW = 12

/** `payload` with one of a few entities wherever it names one. It is left as it is when it can't be written again. */
function amongFew (version, way, payload) {
  const few = n => typeof n === 'number' ? Math.abs(n) % FEW : Array.isArray(n) ? n.map(few) : n
  try {
    const { name, params } = parsePacket(version, 'play', way, payload)
    let named = false
    for (const [key, value] of Object.entries(params)) if (ENTITY.test(key)) { params[key] = few(value); named = true }
    return named ? serializePacket(version, 'play', way, name, params) : payload
  } catch { return payload }
}

const SERVERS = new Map()

/**
 * Every packet there is, `each` of a kind, from the server and from the client in turn. They are laid out right and mean nothing, so many of
 * them are refused, and then for the same reason.
 */
export function everyPacket (protocol, each, seed) {
  const random = rng(seed)
  // The server's are the same for every version, and making them up takes seconds.
  const key = `${each} ${seed}`
  const of = (p, bound) => synthAll(loadVersion(p), 'play', bound, seed, { perPacket: each }).packets.filter(({ name }) => !TURNS.has(name)).map(({ payload }) => ({ payload: amongFew(loadVersion(p), bound, payload) }))
  if (!SERVERS.has(key)) SERVERS.set(key, of(NEWEST, 'toClient'))
  const packets = [...SERVERS.get(key).map(p => [CLIENT, p.payload]), ...of(protocol, 'toServer').map(p => [SERVER, p.payload])]
  for (let i = packets.length - 1; i > 0; i--) { const k = random.int(0, i); [packets[i], packets[k]] = [packets[k], packets[i]] }
  return packets
}

/** Every text in the chat and in every other place, and each once more as a part of others: in a list, in a text, as what a sentence is about, and deep in several. */
function texts () {
  const newest = loadVersion(NEWEST)
  const inside = text => [['a', text, 'b'], { text: '', extra: ['a', text], bold: true }, { translate: 'chat.type.text', with: ['a', text] }, Array.from({ length: 6 }).reduce(of => ({ extra: [of, { text: 'c' }], text: '' }), text)]
  const parts = SENT.flatMap(([, text]) => inside(text)).map(content => serializePacket(newest, 'play', 'toClient', 'system_chat', { content: tag(content), isActionBar: false }))
  // A plugin puts the same lines on several items of a menu. Each kind of text comes twice, with a different line between them.
  const menu = SENT.map(([, text], i) => {
    const item = (a, b) => ({ itemCount: 1, itemId: 1, addedComponentCount: 1, removedComponentCount: 0, components: [{ type: 'lore', data: [tag(a), tag(b)] }], removeComponents: [] })
    const other = SENT[(i + 1) % SENT.length][1]
    const items = [item(text, other), item(other, text), ...Array(44).fill({ itemCount: 0 })]
    return serializePacket(newest, 'play', 'toClient', 'window_items', { windowId: 0, stateId: i + 1, items, carriedItem: { itemCount: 0 } })
  })
  return [...everyText(newest).map(p => p.payload), ...parts, ...menu].map(payload => [CLIENT, payload])
}

let big
/** What is sent through both for a player on `protocol`: `[{ name, input, args }]`, each a whole conversation for `xlate --bound both`. */
export function conversations (xlate, protocol, { each = 12, seed = 1, record, sweeps = true } = {}) {
  big ??= largeServer()
  const all = [
    { name: 'a large server and a walk', input: conversation(protocol, [...down(big.cases.flatMap(c => c.frames)), ...down(big.stay(12)), ...down(big.crowd)]), args: [] },
    { name: 'large stacks handed back', input: largeClient(xlate, protocol).input, args: [] },
    { name: 'every text', input: conversation(protocol, texts()), args: [] },
    { name: 'every packet there is', input: conversation(protocol, everyPacket(protocol, each, seed)), args: ['--clock', '20'] }
  ]
  const there = town(protocol, { ticks: 60, radius: 2 })
  if (there) all.push({ name: 'a town with the pack', input: there.input, args: ['--pack', PACK_URL, '--settings', 'newer_textures_1_8 = true', '--clock', '2'] })
  // An evening that `evening.js --record` kept: what the server sent a player, and nothing the other way.
  if (record) all.push({ name: 'a recorded evening', input: fs.readFileSync(record), args: ['--clock', '40'], bound: 'clientbound' })
  // What the sweeps asked, whose cases somebody thought about.
  const own = ['--server', '--client', '--state', '--bound', '--times']
  for (const { args, input } of sweeps ? questionsOf(protocol) : []) {
    const of = name => args[args.indexOf(name) + 1]
    if (args.includes('--memory') || of('--server') !== String(NEWEST)) continue
    all.push({ name: 'a question of a sweep', input: input(), args: args.filter((a, i) => !own.includes(a) && !own.includes(args[i - 1])), bound: of('--bound'), state: of('--state') })
  }
  return all
}

/** What `xlate` makes of a conversation: `{ out, said, stopped }`. `stopped` is true when it didn't come to the end. A player would lose the connection there. */
export function translated (xlate, protocol, { input, args = [], bound = 'both', state = 'join' }) {
  return new Promise((resolve, reject) => {
    const child = spawn(xlate, ['--server', String(NEWEST), '--client', String(protocol), '--state', state, '--bound', bound, ...args], { stdio: ['pipe', 'pipe', 'pipe'] })
    const out = []
    const said = []
    child.stdout.on('data', d => out.push(d))
    child.stderr.on('data', d => said.push(d))
    child.stdin.on('error', () => {})
    child.on('error', reject)
    child.on('close', code => {
      const text = Buffer.concat(said).toString()
      if (code !== 0 && code !== 1 && !said.length) return reject(new Error(`${protocol}: xlate ended with ${code}: ${text.slice(0, 400)}`))
      resolve({ out: Buffer.concat(out), said: text, stopped: code !== 0 && code !== 1 })
    })
    child.stdin.end(input)
  })
}

const NAMES = new Map()
const nameOf = (protocol, way, id) => {
  const key = `${protocol} ${way}`
  if (!NAMES.has(key)) NAMES.set(key, packetTable(loadVersion(protocol), 'play', way === CLIENT ? 'toClient' : 'toServer').byId)
  return NAMES.get(key).get(id) ?? `packet ${id}`
}

/** Where two answers to `input` part, in words, or null when they are the same. Two that both stop are never the same. `labelled` answers say of which packet each came. */
export function parting (protocol, input, before, after, labelled = true) {
  if (after.stopped) return `it stops: ${after.said.slice(Math.max(0, after.said.search(/^panic /m))).slice(0, 600)}`
  if (before.out.equals(after.out) && before.said === after.said) return null
  const [a, b] = [splitFrames(before.out), splitFrames(after.out)]
  const at = a.findIndex((f, i) => !b[i]?.payload.equals(f.payload))
  const first = at < 0 ? a.length : at
  if (first === a.length && first === b.length) {
    const [x, y] = [before.said.split('\n'), after.said.split('\n')]
    const i = x.findIndex((l, k) => l !== y[k])
    return `the same packets, and other problems: ${(x[i] || 'nothing').slice(0, 300)} before, ${(y[i] || 'nothing').slice(0, 300)} now`
  }
  const read = f => {
    if (!f) return null
    if (!labelled) return { way: CLIENT, id: f.id, body: f.payload }
    let [way, i, of, shift] = [f.payload[0], 1, 0, 0]
    for (; ; shift += 7) { const byte = f.payload[i++]; of |= (byte & 127) << shift; if (byte < 128) break }
    let id = 0
    for (shift = 0; ; shift += 7) { const byte = f.payload[i++]; id |= (byte & 127) << shift; if (byte < 128) break }
    return { way, of, id, body: f.payload.subarray(i) }
  }
  const told = p => p ? `${nameOf(p.way === CLIENT ? protocol : NEWEST, p.way, p.id)} of ${p.body.length} bytes to the ${p.way === CLIENT ? 'client' : 'server'}` : 'nothing more'
  const [x, y] = [read(a[first]), read(b[first])]
  let cause = ''
  if (labelled) {
    const of = splitFrames(input)[Math.min(x?.of ?? Infinity, y?.of ?? Infinity)]
    if (of) { const [way, inner] = [of.payload[0], of.payload.subarray(1)]; cause = `, of ${nameOf(way === CLIENT ? NEWEST : protocol, way, varintAt(inner))} from the ${way === CLIENT ? 'server' : 'client'} (packet ${Math.min(x?.of ?? Infinity, y?.of ?? Infinity)})` }
  }
  let where = ''
  if (x && y && x.id === y.id && x.way === y.way) {
    let i = 0
    while (i < x.body.length && x.body[i] === y.body[i]) i++
    const cut = p => p.body.subarray(Math.max(0, i - 4), i + 12).toString('hex')
    where = `; they part at byte ${i}: …${cut(x)}… before, …${cut(y)}… now`
  }
  return `packet ${first} of ${a.length} is ${told(x)} before and ${told(y)} now${cause}${where}`
}

function varintAt (bytes) {
  let id = 0
  for (let i = 0, shift = 0; ; shift += 7) { const byte = bytes[i++]; id |= (byte & 127) << shift; if (byte < 128) return id }
}

/** Sends what is in `list` through both builds: `[{ name, bytes, packets, differs }]`. */
export async function compare ({ before, after, protocol, list }) {
  const rows = []
  for (const one of list) {
    const [a, b] = await Promise.all([translated(before, protocol, one), translated(after, protocol, one)])
    rows.push({ name: one.name, bytes: a.out.length, packets: splitFrames(one.input).length, differs: parting(protocol, one.input, a, b, (one.bound ?? 'both') === 'both') })
  }
  return rows
}

/** The same for one version, in a process of its own (`eachClient`): `builds` has `before`, `after` and what `conversations` takes. */
export const compareOne = ({ before, after, ...how }, protocol) => compare({ before, after, protocol, list: conversations(after, protocol, how) })
