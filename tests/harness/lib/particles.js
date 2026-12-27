// The particles an older game is shown as something else, from `engine/steps/s777_778/particles.calx`, and the games' own lists of them.
import fs from 'node:fs'
import { load } from '../../../tools/registries/lists.mjs'
import { loadVersion } from './versions.js'

const read = file => fs.readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
const source = read('engine/steps/s777_778/particles.calx')
export const constants = Object.fromEntries([...source.matchAll(/^const (\w+): i32 = (-?\d+)$/gm)].map(([, name, value]) => [name, Number(value)]))
/** How many rows the table says it has. */
export const count = Number(/const SHOWN: \[.*; (\d+)\]/.exec(source)[1])
/** Its rows: a particle's number and name, the first protocol that has it, the number of the one in its place, and that one's color and size. */
export const rows = [...source.matchAll(/^ {4}\((\d+), "(\w+)", (\d+), (\w+), (\w+), ([\d.]+)\),$/gm)].map(([, id, name, since, to, color, size]) =>
  ({ id: Number(id), name, since: Number(since), to: constants[to] ?? Number(to), color: color === 'OWN' ? null : Number(color), size: Number(size) }))
const byId = new Map(rows.map(r => [r.id, r]))

/** The names of the particles of each protocol, by number. */
export const lists = new Map([...load('particle')].map(([protocol, { list }]) => [protocol, list]))
export const newest = lists.get(778)

/** What the steps have in the place of a particle themselves, by its name. */
const fallbacks = new Map([...read('tools/datagen/mappings/fallbacks.txt').matchAll(/^fallback particle (\w+) -> (.+)$/gm)].map(([, name, to]) => [name, to.split(' | ')]))

/** What the table shows a client of `protocol` for particle `name`: the names it may have there, or null if the table leaves it to the steps. */
export function inPlace (protocol, name) {
  let row = rows.find(r => r.name === name && protocol < r.since)
  if (!row) return null
  let id
  while (row && protocol < row.since) { id = row.to; row = byId.get(id) }
  return [newest[id], ...fallbacks.get(newest[id]) ?? []]
}

/** The game's name for a particle a bot read as `type`: its number, or from 1.20.5 on minecraft-data's name for it, which isn't always the game's. */
export function named (protocol, type) {
  if (typeof type === 'number') return lists.get(protocol)[type]
  const { mappings } = loadVersion(protocol).protocolJson.types.Particle[1][0].type[1]
  return lists.get(protocol)[Object.keys(mappings).find(id => mappings[id] === type)]
}
