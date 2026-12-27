// What a server sends a player on an ordinary evening, made up: the same packets on every machine and every time, so that what they cost can be
// counted and compared. "What a small packet costs" in docs/dev/TESTING.md.
import fs from 'node:fs'
import path from 'node:path'
import { frame, splitFrames } from './framing.js'
import { largeServer } from './large-server.js'
import { packetTable, serializePacket } from './protocol.js'
import { rng } from './synth.js'
import { loadVersion } from './versions.js'

const V = loadVersion(779)
const list = name => JSON.parse(fs.readFileSync(path.join(V.dataDir, name + '.json'), 'utf8'))
const send = (name, fields) => frame(serializePacket(V, 'play', 'toClient', name, fields))
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const MOBS = ['cow', 'pig', 'sheep', 'chicken', 'zombie', 'skeleton', 'creeper', 'spider', 'villager', 'iron_golem', 'cat', 'bat', 'enderman', 'horse', 'rabbit', 'copper_golem', 'happy_ghast']
const STILL = { x: 0, y: 0, z: 0 }
const EMPTY = { itemCount: 0 }

/**
 * How many of each a player gets in a tick, from the recording of a real evening with 14 players (run 51654704858: 60,347 packets in 4 minutes).
 * That run doesn't say how many there were of the last four, so those are a guess. `respawn` is a mob that leaves their sight and another that comes.
 */
const MIX = [['entity_velocity', 2.54], ['entity_head_rotation', 1.92], ['rel_entity_move', 1.49], ['entity_move_look', 1.43], ['entity_metadata', 0.62], ['sync_entity_position', 0.26], ['multi_block_change', 0.24], ['entity_update_attributes', 0.22], ['block_change', 0.21], ['respawn', 0.2], ['world_event', 0.15], ['entity_equipment', 0.11], ['entity_look', 0.5], ['sound_effect', 0.5], ['animation', 0.1], ['entity_sound_effect', 0.05]]

/**
 * An evening of `ticks` ticks beside `players` others and `mobs` mobs, with a new chunk every `chunkEvery` ticks: frames of 26.4.1 for a
 * translator that begins with both sides in `join`. `names` are what they are called, and `begins` is the first after everybody is there.
 */
export function madeEvening ({ ticks = 800, players = 12, mobs = 45, chunkEvery = 3, seed = 779 } = {}) {
  const { join, stay } = largeServer()
  const { u32, int, chance, pick } = rng(seed)
  const types = new Map(list('entities').map(e => [e.name, e.id]))
  const [blocks, items] = [list('blocks'), new Map(list('items').map(i => [i.name, i.id]))]
  const near = () => (u32() % 640) / 10 - 32
  const turn = () => int(-128, 127)
  const others = Array.from({ length: players + mobs }, (_, i) => ({ id: 100 + i, player: i < players, type: i < players ? 'player' : MOBS[i % MOBS.length] }))
  const step = () => int(-600, 600)
  const steps = (id, more = {}) => ({ entityId: id, steps: 0, onGround: 1, delta: { dX: step(), dY: chance(0.2) ? step() : 0, dZ: step() }, ...more })
  const made = {
    rel_entity_move: ({ id }) => steps(id),
    entity_move_look: ({ id }) => steps(id, { yaw: turn(), pitch: turn() }),
    entity_look: ({ id }) => ({ entityId: id, onGround: true, yaw: turn(), pitch: turn() }),
    entity_head_rotation: ({ id }) => ({ entityId: id, headYaw: turn() }),
    entity_velocity: ({ id }) => ({ entityId: id, velocity: { x: near() / 100, y: near() / 100, z: near() / 100 } }),
    sync_entity_position: ({ id }) => ({ entityId: id, position: { type: 'linear', path: { x: near(), y: 80, z: near() } }, yaw: 90, pitch: 10, headYaw: 80, onGround: true }),
    entity_metadata: ({ id }) => ({ entityId: id, metadata: [{ key: 0, type: 'byte', value: pick([0, 2, 8]) }, ...chance(0.3) ? [{ key: 9, type: 'float', value: int(1, 20) }] : [], ...chance(0.2) ? [{ key: 6, type: 'pose', value: pick([0, 5]) }] : []] }),
    entity_update_attributes: ({ id }) => ({ entityId: id, properties: [{ key: 'generic.movement_speed', value: 0.1, modifiers: chance(0.5) ? [{ uuid: 'minecraft:sprinting', amount: 0.3, operation: 2 }] : [] }] }),
    block_change: () => ({ location: { x: int(-30, 30), y: int(60, 90), z: int(-30, 30) }, type: pick(blocks).defaultState }),
    sound_effect: () => ({ sound: { soundId: int(1, 1500) }, soundCategory: 'block', x: int(-200, 200), y: 640, z: int(-200, 200), volume: 1, pitch: 1, seed: [0, int(1, 1e6)] }),
    entity_sound_effect: ({ id }) => ({ sound: { soundId: int(1, 1500) }, soundCategory: 'neutral', entityId: id, volume: 1, pitch: 1, seed: [0, int(1, 1e6)] }),
    animation: ({ id }) => ({ entityId: id, animation: 0 }),
    entity_equipment: ({ id }) => ({ entityId: id, equipments: [{ slot: 0, item: chance(0.5) ? EMPTY : { itemCount: 1, itemId: items.get(pick(['iron_sword', 'copper_pickaxe', 'oak_planks', 'mace'])), addedComponentCount: 0, removedComponentCount: 0, components: [], removeComponents: [] } }] }),
    multi_block_change: () => ({ chunkCoordinates: { x: int(-2, 2), z: int(-2, 2), y: 4 }, records: Array.from({ length: int(2, 12) }, () => pick(blocks).defaultState << 12 | int(0, 4095)) }),
    world_event: () => ({ effectId: 2001, location: { x: int(-30, 30), y: int(60, 90), z: int(-30, 30) }, data: pick(blocks).defaultState, global: false })
  }
  const out = [...join]
  const spawn = ({ id, type }) => send('spawn_entity', { entityId: id, objectUUID: uuid(id), type: types.get(type), x: near(), y: 80, z: near(), velocity: STILL, pitch: 0, yaw: turn(), headPitch: turn(), objectData: 0 })
  const everything = { add_player: true, initialize_chat: false, update_game_mode: true, update_listed: true, update_latency: true, update_display_name: false, update_hat: false, update_list_order: false }
  out.push(send('player_info', { action: everything, data: others.filter(o => o.player).map(({ id }) => ({ uuid: uuid(id), player: { name: `Player${id}`, properties: [] }, gamemode: 0, listed: 1, latency: 40 })) }))
  out.push(...others.map(spawn))
  const begins = out.length
  const chunks = stay(Math.ceil(ticks / chunkEvery))
  const until = t => Math.floor(t * chunks.length / ticks)
  for (let t = 0; t < ticks; t++) {
    if (t % 20 === 0) out.push(send('update_time', { age: [0, 1000 + t], clockUpdates: [{ id: 0, totalTicks: 1000 + t, partialTick: 0, rate: 1 }] }))
    if (t % 300 === 0) out.push(send('keep_alive', { keepAliveId: [0, t] }))
    out.push(...chunks.slice(until(t), until(t + 1)))
    for (const [name, often] of MIX) {
      for (let n = Math.floor(often) + (chance(often % 1) ? 1 : 0); n > 0; n--) {
        const one = pick(name === 'respawn' ? others.slice(players) : others)
        out.push(...name === 'respawn' ? [send('entity_destroy', { entityIds: [one.id] }), spawn(one)] : [send(name, made[name](one))])
      }
    }
  }
  const { byId } = packetTable(V, 'play', 'toClient')
  return { frames: out, begins, names: splitFrames(Buffer.concat(out.slice(begins))).map(f => byId.get(f.id)) }
}
