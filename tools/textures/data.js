// The blocks and items of the version Refract translates from, and those of older ones.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const load = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const NEWEST = fileURLToPath(new URL('../../data/supplement/pc/26.4/', import.meta.url))
export const blocks = new Map(load(path.join(NEWEST, 'blocks.json')).map(b => [b.name, b]))
export const items = new Map(load(path.join(NEWEST, 'items.json')).map(i => [i.name, i]))

const RARITIES = ['common', 'uncommon', 'rare', 'epic']
const rarities = new Map(load(path.join(NEWEST, 'rarities.json')).map(i => [i.name, RARITIES.indexOf(i.rarity) + 1]))

/** How rare an item is, from 1 for a common one to 4, or 0 if it and `other`, which it goes as, are common. */
export function rarity (name, other) {
  const [real, shown] = [name, other].map(n => rarities.get(n) ?? 1)
  return real === 1 && shown === 1 ? 0 : real
}

export function itemId (name) {
  if (!items.has(name)) throw new Error(`26.4 has no item ${name}`)
  return items.get(name).id
}

/**
 * What is added to the ID of a spear for its further looks, which the table has as items of their own (`LYING`, `GUARD` and `OWN` in engine/textures/looks.calx). Up to 1.21.1 there
 * is one for a frame and the ground, where the model for all places has the wrong light. Up to 1.21.3 there is one for somebody else's hand, on a shield, which their game holds up when they charge,
 * and one for the player's own while they do.
 */
export const LYING = 10000
export const GUARD = 20000
export const OWN = 30000
// A bow that another player raises when they use it (engine/textures/looks.calx).
export const RAISED = 40000

const entities = new Map(load(path.join(NEWEST, 'entities.json')).map(e => [e.name, e]))

function entity (name) {
  if (!entities.has(name)) throw new Error(`26.4 has no entity ${name}`)
  return entities.get(name)
}

export const entityId = name => entity(name).id

/** How high an entity's box is, in blocks. */
export const entityHeight = name => entity(name).height

/** Where the entity's data has `key`, by minecraft-data's name of it. */
export function entityKey (name, key) {
  const at = entity(name).metadataKeys.indexOf(key)
  if (at < 0) throw new Error(`${name} says nothing of ${key}`)
  return at
}

/** Where minecraft-data's `kind` for a Java version is, or data/supplement's. */
export function dataPath (minecraftData, version, kind) {
  const ours = fileURLToPath(new URL(`../../data/supplement/pc/${version}/${kind}.json`, import.meta.url))
  if (fs.existsSync(ours)) return ours
  const paths = load(path.join(minecraftData, 'data/dataPaths.json')).pc
  const found = paths[version] ?? paths[version.split('.').slice(0, 2).join('.')]
  if (!found?.[kind]) throw new Error(`minecraft-data has no ${kind} for ${version}`)
  return path.join(minecraftData, 'data', found[kind], `${kind}.json`)
}

export const dataFile = (...which) => load(dataPath(...which))

const valuesOf = p => p.type === 'bool' ? ['true', 'false'] : (p.values ?? Array.from({ length: p.num_values }, (_, i) => i)).map(String)

// The properties of each block with what they can be, the one that changes from one state to the next first.
const known = new WeakMap()
function propsOf (block, id) {
  if (!known.has(block)) known.set(block, block.states.map(p => [p.name, valuesOf(p)]).reverse())
  let rest = id - block.minStateId
  const props = {}
  for (const [name, values] of known.get(block)) {
    props[name] = values[rest % values.length]
    rest = Math.floor(rest / values.length)
  }
  return props
}

/** Every state of a block of 1.13 or newer, as [ID, properties]. */
export function * states (block) {
  for (let id = block.minStateId; id <= block.maxStateId; id++) yield [id, propsOf(block, id)]
}

/** The states of a block of 26.4 that have `wanted`, as [ID, properties]. */
export function statesOf (name, wanted) {
  const block = blocks.get(name)
  if (!block) throw new Error(`26.4 has no block ${name}`)
  for (const [key, value] of Object.entries(wanted)) {
    const p = block.states.find(s => s.name === key)
    if (!p || !valuesOf(p).includes(value)) throw new Error(`${name} has no ${key}=${value}`)
  }
  return [...states(block)].filter(([, props]) => Object.entries(wanted).every(([k, v]) => props[k] === v))
}

const owners = []
for (const b of blocks.values()) for (let id = b.minStateId; id <= b.maxStateId; id++) owners[id] = b

/** What state `id` of 26.4 is: [name, properties]. */
export function stateOf (id) {
  const block = owners[id]
  if (!block) throw new Error(`26.4 has no state ${id}`)
  return [block.name, propsOf(block, id)]
}
