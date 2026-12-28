// What stands on what in the packs, so that the plugin can say what a server's own pack hides of Refract's (engine/textures/search.calx)
// without opening a file: which files of a pack each model, item and block's states lead to, and which file each newer item, coat and
// run of states has its look from.
import { inflateRawSync } from 'node:zlib'
import { COAT_NUMBERS } from './coats.js'
import { items, stateOf } from './data.js'
import { MOB_NUMBERS } from './mobs.js'
import { NAMED, NUMBERS } from './items.js'
import { fileOf } from './plates.js'
import { BOARD, isLent } from './signs.js'
import { MOST_USES } from './shown.js'
import { WORN } from './version.js'
import { HELMET, WINDOW_NUMBERS } from './windows.js'

/** How a client with the pack tells its items apart. The numbers are those of `How` in looks.calx. */
export const how = protocol => protocol < WORN ? 0 : protocol < 477 ? 3 : protocol < NAMED ? 1 : 2

const ASSETS = 'assets/minecraft/'
const OURS = 'refract:'

/** What a thing stands on that isn't a file of the pack, and behind these the number of the file's path. */
export const NOWHERE = 0
export const ALWAYS = 1
export const BEFORE = 2
const FIRST = 3

const bare = name => name.replace(/^minecraft:/, '')
const modelFile = name => name.startsWith(OURS) ? `assets/refract/models/${name.slice(OURS.length)}.json` : `${ASSETS}models/${bare(name)}.json`
// Up to 1.12.2 what says how a block's states look leaves out that its models are in the folder `block`.
const blockFile = name => modelFile(name.includes('/') ? name : name.includes(':') ? name.replace(':', ':block/') : `block/${name}`)

// The models that a model, an item or a block's states name. Those in `overrides` are other items.
function named (json, out = []) {
  if (Array.isArray(json)) for (const one of json) named(one, out)
  else if (json && typeof json === 'object') {
    for (const [key, value] of Object.entries(json)) {
      if (typeof value === 'string') { if (key === 'model' || key === 'parent') out.push(value) } else if (key !== 'overrides') named(value, out)
    }
  }
  return out
}

/** The paths of the files that the file `json` at `path` leads to. */
export const leads = (path, json) => [...new Set(named(json).map(path.startsWith(`${ASSETS}blockstates/`) ? blockFile : modelFile))]

/** The numbers a stand-in's model has for newer items, and the file each leads to: [[number, path]]. */
export const numbers = json => (json.overrides ?? []).map(o => [o.predicate?.custom_model_data ?? 0, modelFile(o.model ?? '')]).filter(([n]) => n > NUMBERS)

/**
 * From how worn on the model of an item that wears out shows which other, as long as it can't break and isn't in use: so Refract
 * sends a newer item that is whole. Each number is above the one before: a line with a number that a later one has or is below never shows.
 */
export function marks (json) {
  const out = []
  for (const { predicate = {}, model } of json.overrides ?? []) {
    if (predicate.damage === undefined || Object.keys(predicate).length !== 1) continue
    while (out.length && out.at(-1)[0] >= predicate.damage) out.pop()
    out.push([predicate.damage, modelFile(model ?? '')])
  }
  return out
}

/** The file that shows an item worn by `wear`, from 0 to 1, by what `marks` gave: that of the last number it reaches. */
export const shownAt = (lines, wear) => lines.findLast(([from]) => wear >= from)?.[1]

/** What 1.12.2 calls the file of a block of 26.4 that can lend it a state, where that isn't its name. */
export function nameBefore (block) {
  if (block.endsWith('_slab')) return block.replace(/_slab$/, '_double_slab')
  if (block === 'mushroom_stem') return 'red_mushroom_block'
  if (!block.startsWith('infested_')) return null
  const stone = block.slice('infested_'.length).replaceAll('stone_bricks', 'brick')
  return `${stone === 'brick' ? 'stone_brick' : stone}_monster_egg`
}

/**
 * What the items and the coats of a pack stand on, in groups: { on: the path of the stand-in whose file goes with all of them, or null, things: [[key, what]] },
 * where `what` is a path, or NOWHERE (the pack has no such file), ALWAYS (it shows as its stand-in in any case) or BEFORE (it stands on the stand-in alone). `has` says whether the pack
 * has a path, and `json` gives a file of it. `names` has the items that `items/` is asked for by their name.
 */
export function itemsOn ({ protocols, items: list, bases = [], coats, windows = [] }, { has, json, paths }, names) {
  const by = how(protocols[0])
  const there = path => has(path) ? path : NOWHERE
  if (by === 3) {
    return bases.map(({ id, uses, mobs }) => {
      const base = [...items.values()][id].name
      const on = `${ASSETS}models/item/${base}.json`
      const lines = has(on) ? marks(json(on)) : []
      const n = (coats?.items ?? []).indexOf(id)
      const looks = list.filter(i => i.as === base).map(i => [i.id, i.look])
      for (const [, , model, item] of coats?.blocks ?? []) if (item === n) looks.push([COAT_NUMBERS - NUMBERS + n * MOST_USES + 1 + model, 1 + model])
      // The mobs that have their models here, all as one.
      if (mobs) looks.push([MOB_NUMBERS - NUMBERS + id, mobs])
      if (base === HELMET.name) looks.push(...windows.map(n => [WINDOW_NUMBERS - NUMBERS + n, n]))
      const shown = path => !path || path === on ? ALWAYS : there(path)
      return { on: has(on) ? on : null, things: looks.map(([key, look]) => [key, shown(shownAt(lines, look / uses))]) }
    })
  }
  // Each item that carries a picture has a file of its own, and `items` has what is worn for them behind them.
  const carriers = by === 0 ? coats?.items.slice(0, coats.items.length / 2) ?? [] : []
  if (by !== 1) {
    // 1.21.2 and 1.21.3 take the name for a model's.
    return [{ on: null, things: list.map(({ id, name }) => [id, [`items/${names.has(id) ? name : ''}.json`, `models/item/${names.has(id) ? name : ''}.json`].map(f => ASSETS + f).find(has) ?? NOWHERE]) },
      ...carriers.length ? [{ on: null, things: carriers.map((id, i) => [COAT_NUMBERS - NUMBERS + i, there(`${ASSETS}models/item/${fileOf([...items.values()][id].name)}.json`)]) }] : []]
  }
  // A number that leads back to its stand-in is an item that looks like it, or the number after its last, which can be an item with another stand-in.
  const found = paths.filter(p => p.startsWith(`${ASSETS}models/item/`)).map(on => ({ on, things: numbers(json(on)).map(([n, path]) => [n - NUMBERS, path === on ? BEFORE : there(path)]) }))
  const elsewhere = new Set(found.flatMap(g => g.things).filter(([, what]) => what !== BEFORE).map(([key]) => key))
  return found.map(({ on, things }) => ({ on, things: things.filter(([key, what]) => what !== BEFORE || !elsewhere.has(key)) }))
}

/**
 * What each run of states stands on: paths, or NOWHERE where the pack has no file for the block. A real block that lends a state goes as its twin,
 * and the newer one as the state that is free then. Both go by the file of the block that lends it: if only the real one kept its own, it would look
 * like the newer. The pack has a file for each block that lends something, and never one for a newer block. A sign is lent by its picture (signs.js).
 */
export function statesOn ({ states }, { has }, nameOf = id => stateOf(id)[0]) {
  const fileOf = name => isLent(name) ? BOARD : [name, nameBefore(name) ?? ''].map(n => `${ASSETS}blockstates/${n}.json`).find(has)
  const of = (first, count, step) => [...new Set(Array.from({ length: count }, (_, i) => nameOf(first + i * step)))]
  return states.map(([first, count, target, step]) => {
    const own = of(first, count, 1)
    const lent = own.some(fileOf) ? own : of(target, count, step)
    return [...new Set(lent.map(name => fileOf(name) ?? NOWHERE))]
  })
}

/** A look into a finished pack by `entries` of recipe.js. */
export function looker (entries) {
  const at = new Map(entries.map(e => [e.path, e]))
  return { has: path => at.has(path), json: path => jsonOf(at.get(path)), paths: [...at.keys()] }
}

/** The JSON of an entry, once. */
export const jsonOf = e => (e.json ??= JSON.parse(e.method ? inflateRawSync(e.bytes) : e.bytes))

/** The number that stands for `what`, with `number` for that of a path. */
export const code = (what, number) => typeof what === 'string' ? number(what) + FIRST : what
