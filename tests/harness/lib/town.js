// A player who has the pack with the newer textures walks through a town that is built of newer blocks: stairs, fences and walls that the
// client has a stand-in for, with displays over the nearest (docs/dev/LEGACY_TEXTURES.md, "Displays over a stand-in").
import { shownOn } from '../../../tools/textures/shown.js'
import { PACK, both, joined } from './item-sweep.js'
import { encodeVarInt as varint } from './framing.js'
import { parsePacket, packetTable, serializePacket } from './protocol.js'
import { capture } from './semantic-prelude.js'
import { rng } from './synth.js'
import { loadVersion } from './versions.js'

const V = loadVersion(779)
const [ACCEPTED, LOADED] = [3, 0]
// `oak_hanging_sign[attached=false,rotation=0,waterlogged=false]` of 26.4 (minecraft-data), and what is in it in `block_entity_type` (registry report).
const [HANGS, HANGING] = [7536, 8]
// `light[level=15,waterlogged=true]`, and behind it the same without water. As an item it has a number of its own.
const [LIGHTS, LIGHT] = [14825, 595]
// `bubble_column[drag=false]`, which lifts.
const LIFTS = 19481
/** How far the player goes in a tick: a sprint. */
const STEP = 0.28
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))

/** The blocks of a chunk of the town, for sections -4 to 19: ground up to y 63, houses in the next 48 blocks, and air. One block in `every` is a newer one. */
function houses (states, every, random) {
  const palette = [0, 1, ...states]
  const section = pick => {
    const longs = Buffer.alloc(8 * Math.ceil(4096 / 12))
    for (let at = 0; at < longs.length; at += 8) {
      let word = 0n
      for (let k = 0; k < 12; k++) word |= BigInt(pick()) << BigInt(5 * k)
      longs.writeBigUInt64BE(word, at)
    }
    return Buffer.concat([Buffer.from([16, 0, 0, 0, 5]), varint(palette.length), ...palette.map(varint), longs])
  }
  const same = state => Buffer.concat([Buffer.from(state ? [16, 0, 0, 0, 0] : [0, 0, 0, 0, 0]), varint(state)])
  const biome = Buffer.from([0, 1])
  return Buffer.concat(many(24, i => Buffer.concat([
    i < 8 ? same(1) : i < 11 ? section(() => random.u32() % every ? random.u32() % 3 ? 0 : 1 : 2 + random.u32() % states.length) : same(0),
    biome
  ])))
}

/** A session in which a player on `protocol` has taken the pack and stands at `place`, with what adds to it: `{ parts, server, player, part, quiet, step, chunk, input }`. */
function arrival (protocol, place) {
  const own = loadVersion(protocol)
  const packets = []
  const parts = []
  const server = (name, fields) => packets.push([0, serializePacket(V, 'play', 'toClient', name, fields)])
  const player = (name, fields) => packets.push([1, serializePacket(own, 'play', 'toServer', name, fields)])
  const part = (name, make) => { const from = packets.length; make(); parts.push({ name, from, to: packets.length }) }
  const quiet = n => { for (let i = 0; i < n; i++) server('keep_alive', { keepAliveId: [0, i] }) }

  packets.push(...joined(protocol))
  const { out, configuration } = capture()
  const chunkId = packetTable(V, 'play', 'toClient').byName.get('map_chunk')
  const chunk = { ...parsePacket(V, 'play', 'toClient', out.slice(configuration).find(p => p[0] === chunkId)).data, blockEntities: [] }
  server('position', { teleportId: 1, ...place, dx: 0, dy: 0, dz: 0, yaw: 0, pitch: 0, flags: 0 })
  // Up to 1.16.5 the lowest block of a world, here 64 below 0, is at 0.
  const lift = protocol < 755 ? 64 : 0
  const here = () => ({ ...place, y: place.y + lift, onGround: true, flags: { onGround: true, hasHorizontalCollision: false } })
  const step = () => player('position', here())
  // The world is held back from here until the player has said what became of the pack.
  server('chunk_batch_start', {})
  for (const result of [ACCEPTED, LOADED]) player('resource_pack_receive', { hash: '0'.repeat(40), uuid: PACK, result })
  // And with the world comes where they stand, which a game answers before it moves (`engine/hold.calx`). 1.8 has no word for it but the move and the
  // `transaction` behind it (`engine/steps/s047_107/teleports.calx`), and from 26.3 on the place is in the answer.
  const there = { ...here(), yaw: 0, pitch: 0 }
  if (protocol >= 107) player('teleport_confirm', { teleportId: 1, ...there })
  if (protocol < 777) player('position_look', there)
  if (protocol < 107) player('transaction', { windowId: 0, action: -1, accepted: true })
  return { parts, server, player, part, quiet, step, chunk, input: () => Buffer.concat(packets.map(([way, payload]) => both(way, payload))) }
}

/**
 * The session for xlate's `--bound both` and `--pack`, on `protocol`: `{ input, parts, ticks }`, or null where no block has displays. `parts`
 * is `[{ name, from, to }]`, with the numbers of the packets in the input. One in `every` blocks of the houses is a newer one, `ticks` is how
 * long the player walks, and the chunks go `radius` far from where they start.
 */
export function town (protocol, { every = 8, ticks = 200, radius = 3 } = {}) {
  const { coats } = shownOn(protocol)
  if (!coats.length) return null
  const random = rng(454)
  const states = many(24, () => { const c = coats[random.u32() % coats.length]; return c.first + c.states.findIndex(models => models.length) })
  const place = { x: 8.5, y: 72, z: 8.5 }
  const { parts, server, part, quiet, step, chunk, input } = arrival(protocol, place)
  const load = (x, z) => server('map_chunk', { ...chunk, x, z, chunkData: houses(states, every, random) })
  part('the town comes', () => {
    for (let x = -radius; x <= radius; x++) for (let z = -radius; z <= radius; z++) load(x, z)
    server('chunk_batch_finished', { batchSize: (2 * radius + 1) ** 2 })
  })
  part('its displays come', () => quiet(100))
  part('a walk', () => {
    for (let i = 0; i < ticks; i++) {
      place.x += STEP
      step()
      server('keep_alive', { keepAliveId: [1, i] })
    }
  })
  part('a changed block', () => {
    server('block_change', { location: { x: Math.floor(place.x) + 2, y: 73, z: 8 }, type: states[0] })
    quiet(2)
  })
  return { input: input(), parts, ticks }
}

/** The same for a street with 256 signs that hang, all with four lines on each side, which the player walks away from and back to. Each is told what it says anew when it gets its coat or loses it (`steps.s777_778.hanging`). */
export function street (protocol) {
  const place = { x: 8.5, y: 72, z: 8.5 }
  const { parts, server, part, quiet, step, chunk, input } = arrival(protocol, place)
  // Two of the four bits of a block say whether it is `oak_hanging_sign[attached=false,rotation=0,waterlogged=false]`: those of the lowest layer are.
  const signs = Buffer.concat([Buffer.from([1, 0, 0, 0, 4]), varint(2), varint(0), varint(HANGS), Buffer.alloc(128, 0x11), Buffer.alloc(8 * 240)])
  const air = Buffer.from([0, 0, 0, 0, 0, 0])
  const chunkData = Buffer.concat(many(24, i => Buffer.concat([i === 8 ? signs : air, Buffer.from([0, 1])])))
  const side = i => ({ type: 'compound', value: { messages: { type: 'list', value: { type: 'string', value: [`Shop ${i}`, 'Buy 64 for 10', 'Stone bricks', 'Refract'] } } } })
  const blockEntities = many(256, i => ({ x: i & 15, z: i >> 4, y: 64, type: HANGING, nbtData: { type: 'compound', name: '', value: { front_text: side(i), back_text: side(i + 1) } } }))
  part('it comes', () => {
    server('map_chunk', { ...chunk, x: 0, z: 0, chunkData, blockEntities })
    server('chunk_batch_finished', { batchSize: 1 })
  })
  part('a walk away from it and back', () => {
    for (let i = 0; i < 240; i++) {
      place.x += i < 120 ? 0.5 : -0.5
      step()
      quiet(1)
    }
  })
  return { input: input(), parts }
}

/** The same for a hall that is full of light blocks, every other one in water. In creative the player takes one into the hand, sees the marks of the nearest (`steps.s777_778.marks`), and changes the hand again and again. */
export function hall (protocol) {
  const place = { x: 8.5, y: 72, z: 8.5 }
  const { parts, server, player, part, quiet, step, chunk, input } = arrival(protocol, place)
  const lights = Buffer.concat([Buffer.from([0, 0, 0, 0, 4]), varint(2), varint(LIGHTS), varint(LIGHTS + 1), Buffer.alloc(8 * 256, 0x10)])
  const air = Buffer.from([0, 0, 0, 0, 0, 0])
  const chunkData = Buffer.concat(many(24, i => Buffer.concat([i === 8 ? lights : air, Buffer.from([0, 1])])))
  part('it comes', () => {
    server('game_state_change', { reason: 'change_game_mode', gameMode: 1 })
    server('map_chunk', { ...chunk, x: 0, z: 0, chunkData })
    server('chunk_batch_finished', { batchSize: 1 })
    quiet(20)
  })
  part('a light block in the hand', () => {
    server('set_slot', { windowId: 0, stateId: 1, slot: 36, item: { itemCount: 1, itemId: LIGHT, addedComponentCount: 0, removedComponentCount: 0, components: [], removeComponents: [] } })
    quiet(40)
  })
  part('put away and taken out', () => {
    for (let i = 0; i < 20; i++) {
      player('held_item_slot', { slotId: i & 1 ? 0 : 1 })
      quiet(20)
    }
  })
  part('a walk with it', () => {
    for (let i = 0; i < 120; i++) {
      place.x += i < 60 ? 0.28 : -0.28
      step()
      quiet(1)
    }
  })
  return { input: input(), parts }
}

/**
 * The same for a pond of 48 by 48 blocks that is full of columns of bubbles, 48 high (`steps.s340_393.fizz`). The player stands still in the middle, with a second between two moves as from 1.9 on, and then swims.
 * It goes with a clock that ticks with every packet.
 */
export function pond (protocol) {
  const place = { x: 8.5, y: 72, z: 8.5 }
  const { parts, server, part, quiet, step, chunk, input } = arrival(protocol, place)
  const [full, air] = [Buffer.concat([Buffer.from([16, 0, 0, 0, 0]), varint(LIFTS), Buffer.from([0, 1])]), Buffer.from([0, 0, 0, 0, 0, 0, 0, 1])]
  const chunkData = Buffer.concat(many(24, i => i > 6 && i < 10 ? full : air))
  part('it comes', () => {
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) server('map_chunk', { ...chunk, x, z, chunkData })
    server('chunk_batch_finished', { batchSize: 9 })
  })
  part('a player who stands still in it', () => {
    for (let i = 0; i < 5; i++) {
      quiet(20)
      step()
    }
  })
  part('a swim through it', () => {
    for (let i = 0; i < 60; i++) {
      place.x += i < 30 ? 0.1 : -0.1
      step()
      quiet(1)
    }
  })
  return { input: input(), parts }
}
