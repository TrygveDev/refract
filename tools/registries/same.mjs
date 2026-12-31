// Which older sound plays the same recordings as one of the newest version, by the rules of tools/datagen: the older name in the
// step that lost it, and what a client has among its files without a number for it.
import fs from 'node:fs'
import { load } from './lists.mjs'

const lists = load('sound')
const PROTOCOLS = [47, ...[...lists.keys()].filter(p => p !== 47)].sort((a, b) => a - b)

/** The sounds of a version by number. 1.8 numbers none. */
export const soundsOf = protocol => lists.get(protocol)?.list ?? []

/** The sounds of the newest version that have no recording in its own list, so that nothing is what everybody should hear. `tools/textures/sounds.js` holds this against Mojang's. */
export const SILENT = new Set(['block.fungus.fall', 'block.fungus.hit', 'entity.cod.ambient', 'entity.salmon.ambient', 'entity.snow_golem.ambient', 'entity.tropical_fish.ambient', 'music.nether.warped_forest'])

const alike = new Map(PROTOCOLS.map(p => [p, new Map()]))
const files = new Map(PROTOCOLS.map(p => [p, new Map()]))
for (const file of ['recordings.txt', 'renames.txt']) {
  for (const line of fs.readFileSync(new URL(`../datagen/mappings/${file}`, import.meta.url), 'utf8').split('\n')) {
    const [kind, where, ...rest] = line.replace(/(#|--).*/, '').trim().split(/\s+/)
    const newer = Number(where?.split('_')[1])
    if (kind === 'recording') alike.get(newer).set(rest[0], rest[2])
    if (kind === 'rename' && rest[0].split(',').includes('sound')) alike.get(newer).set(rest[2], rest[1])
    if (kind === 'named') files.get(Number(where)).set(rest[0], rest[2])
  }
}

// 1.8 names its sounds otherwise, and more than one of them can play the same recordings: by a version's own name for a sound, those of 1.8.
const OLDEST = 47
const NEXT = 107
const users = [NEXT, 'newest'].map(() => new Map())
/** What 1.8 calls its own sounds. */
export const OLDEST_SOUNDS = new Set()
let section = -1
for (const line of fs.readFileSync(new URL('./sounds-1.8.txt', import.meta.url), 'utf8').split('\n')) {
  const [, old, names] = /^(?!#)(\S+):(.*)$/.exec(line) ?? []
  if (/^== /.test(line)) section++
  if (!old) continue
  OLDEST_SOUNDS.add(old)
  for (const name of names.split(' ').filter(Boolean)) (users[section].get(name) ?? users[section].set(name, []).get(name)).push(old)
}
const [ofNext, ofNewest] = users

/** The sounds of the newest version that `protocol` has among its files and in no list, by what it calls them. */
export const filed = protocol => files.get(protocol)

/** All that the game of `protocol` calls the recordings of `sound`, which is more than one name only on 1.8. */
export function allAs (sound, protocol) {
  if (protocol !== OLDEST) return [sameAs(sound, protocol)].filter(Boolean)
  return ofNewest.get(sound) ?? ofNext.get(sameAs(sound, NEXT)) ?? []
}

/** What the game of `protocol` calls the recordings of `sound`, or null if it lacks them. */
export function sameAs (sound, protocol) {
  if (protocol === OLDEST) return allAs(sound, protocol)[0] ?? null
  if (files.get(protocol).has(sound)) return files.get(protocol).get(sound)
  let name = sound
  for (let k = PROTOCOLS.length - 1; PROTOCOLS[k] > protocol; k--) {
    const older = soundsOf(PROTOCOLS[k - 1])
    if (older.includes(name)) continue
    name = alike.get(PROTOCOLS[k]).get(name)
    if (!older.includes(name)) return null
  }
  return name
}
