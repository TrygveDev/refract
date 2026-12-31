// What every client hears of mobs that its game shows as others (`engine/voices.calx`): what the server only names by a number, and the sounds that
// go with a mob. A client hears the first only if it has the recordings, and each of the others as it hears the same sound at a place.
// What comes by the clock is tested in the engine (`voices`, `voices_test`), as the translator has none.

import fs from 'node:fs'
import path from 'node:path'
import { load } from '../../../tools/registries/lists.mjs'
import { filed } from '../../../tools/registries/same.mjs'
import { encodeVarInt, frame, readVarInt } from './framing.js'
import { repoRoot } from './paths.js'
import { packetTable, parsePacket } from './protocol.js'
import { NEWEST, packOf, soundsOf, through } from './sound-table.js'
import { played } from './survival/stages/sounds.js'
import { numbers } from './unheard.js'
import { loadVersion, PROTOCOLS } from './versions.js'
import { eachClient } from './workers.js'

/** What `voices.calx` calls what by its number. */
const VOICES = {
  FANGS_ATTACK: 'entity.evoker_fangs.attack', TOTEM_USE: 'item.totem.use', PEEK: 'entity.armadillo.peek', DIGGING: 'entity.sniffer.digging', SEARCHING: 'entity.sniffer.searching', FLAP: 'entity.phantom.flap',
  HEARTBEAT: 'entity.warden.heartbeat', WHIRL: 'entity.breeze.whirl', IDLE_GROUND: 'entity.breeze.idle_ground', IDLE_AIR: 'entity.breeze.idle_air', SPIN: 'entity.copper_golem.spin',
  SPIN_WEATHERED: 'entity.copper_golem_weathered.spin', SPIN_OXIDIZED: 'entity.copper_golem_oxidized.spin', POP: 'ui.hud.bubble_pop', MIRROR: 'entity.illusioner.mirror_move', HUM: 'entity.bee.loop', ANGRY_HUM: 'entity.bee.loop_aggressive',
  RIDING_GHAST: 'entity.happy_ghast.riding', RIDING_NAUTILUS: 'entity.nautilus.riding'
}

/** The first protocol whose own game has a mob. These had another name up to 1.12.2. */
const BEFORE = { evoker_fangs: 'evocation_fangs', illusioner: 'illusion_illager' }
const since = mob => PROTOCOLS.find(p => [mob, BEFORE[mob] ?? mob].some(name => load('entity_type').get(p)?.list.includes(name)))

/** What `voices.calx` has wrong of the newest game's sounds and of which game has which mob: a list of texts. */
export function named (text = fs.readFileSync(path.join(repoRoot(), 'engine', 'voices.calx'), 'utf8')) {
  const out = numbers(text, Object.fromEntries(Object.entries(VOICES).map(([constant, name]) => [constant, ['sound', name]])))
  const mobs = Object.fromEntries([...text.matchAll(/^const (\w+): str = "(\w+)"/gm)].map(([, constant, name]) => [constant, name]))
  const [, speaks] = /const SPEAKS: [^=]* = \[(.*)\]/.exec(text)
  for (const [, constant, from] of speaks.matchAll(/\((\w+), (\d+)\)/g)) {
    if (since(mobs[constant]) !== Number(from)) out.push(`${mobs[constant]} is there from ${since(mobs[constant])} on, not ${from}`)
  }
  const [, goes] = /const GOES_WITH: [^=]* = \[([^\]]*)\]/.exec(text)
  for (const [, constant, name] of goes.matchAll(/\((?:(\w+)|"(\w+)"), \w+\)/g)) {
    if (!load('entity_type').get(NEWEST).list.includes(name ?? mobs[constant])) out.push(`there is no ${name ?? constant}`)
  }
  return out
}

/** What is wrong for every client: a list of texts. */
export const voiceFaults = async (xlate, protocols = PROTOCOLS.slice(0, -1)) => [...named(), ...[...(await eachClient(import.meta.url, 'clientVoices', xlate, protocols)).values()].flat()]

/** The name in a sound that goes with a mob and is told by it, after the packet's number and a 0. The library doesn't know from 1.19.3 to 1.20.4 that there is one. */
function byName (payload) {
  const start = readVarInt(payload, 0).size + 1
  const { value, size } = readVarInt(payload, start)
  return payload.toString('utf8', start + size, start + size + value).replace(/^minecraft:/, '')
}

const [MOB, HOLDER] = [5, 6]
/** Who is heard with which status, and the first protocol whose game does that by itself. */
const TOLD = [['evoker_fangs', 4, 'entity.evoker_fangs.attack', 315], ['player', 35, 'item.totem.use', 315], ['sniffer', 63, 'entity.sniffer.digging', 762], ['armadillo', 64, 'entity.armadillo.peek', 766]]

export async function clientVoices (xlate, protocol) {
  const ids = packetTable(loadVersion(NEWEST), 'play', 'toClient').byName
  const version = loadVersion(protocol); const sounds = soundsOf(NEWEST); const types = load('entity_type').get(NEWEST).list
  const packet = (name, ...parts) => frame(Buffer.concat([Buffer.from([0]), encodeVarInt(ids.get(name)), ...parts]))
  const place = Buffer.alloc(24); [1.5, 64, -3.25].forEach((v, i) => place.writeDoubleBE(v, 8 * i))
  const spawn = (id, type) => packet('spawn_entity', encodeVarInt(id), Buffer.alloc(16, id), encodeVarInt(types.indexOf(type)), place, Buffer.alloc(5))
  // Of the source `master`, as loud and high as it is, with a seed.
  const [source, rest] = [Buffer.from([0]), Buffer.concat([Buffer.from('3f8000003f800000', 'hex'), Buffer.alloc(8)])]
  const at = n => packet('sound_effect', encodeVarInt(n + 1), source, Buffer.alloc(12), rest)
  const along = n => packet('entity_sound_effect', encodeVarInt(n + 1), source, encodeVarInt(HOLDER), rest)
  const status = number => packet('entity_status', Buffer.from([0, 0, 0, MOB, number]))
  const packets = [
    ...TOLD.flatMap(([mob, number], i) => [[null, spawn(MOB, mob)], [`told ${i}`, status(number)]]),
    // Each game up to 1.19.2 needs to have this one's sounds put at a place.
    [null, spawn(HOLDER, 'copper_golem')],
    ...sounds.flatMap((_, n) => [[`at ${n}`, at(n)], [`along ${n}`, along(n)]])
  ]
  const out = []
  for (const more of packOf(protocol) ? [[], ['--sounds']] : [[]]) {
    const got = new Map()
    for (const { up, from, payload } of await through(xlate, protocol, Buffer.concat(packets.map(([, p]) => p)), ...more)) {
      const [what] = packets[from]
      if (up || !what) continue
      const { name, data, error } = parsePacket(version, 'play', 'toClient', payload)
      if (error) throw new Error(`${what}: ${error}`)
      const sound = played(soundsOf(protocol), name, data, protocol)
      if (sound !== null) got.set(what, [...got.get(what) ?? [], sound === 'number -1' ? byName(payload) : sound])
    }
    const heard = what => got.get(what)?.join(', ') ?? 'nothing'
    const pack = more.length ? packOf(protocol).sounds : []
    for (const [i, [mob, number, sound, own]] of TOLD.entries()) {
      // Some have the recordings among their files, though not the mob.
      const want = protocol >= own ? 'nothing' : pack.includes(sound) ? `refract:${sound}` : filed(protocol).get(sound) ?? 'nothing'
      if (heard(`told ${i}`) !== want) out.push(`${protocol} ${mob} with status ${number}${more.length ? ' with the pack' : ''}: ${heard(`told ${i}`)}, not ${want}`)
    }
    for (const [n, sound] of sounds.entries()) {
      if (heard(`along ${n}`) !== heard(`at ${n}`)) out.push(`${protocol} ${sound} with a mob${more.length ? ' with the pack' : ''}: ${heard(`along ${n}`)}, not ${heard(`at ${n}`)}`)
    }
  }
  return out
}
