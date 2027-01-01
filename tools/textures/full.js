// Items as large as displays have them, on the head of an armor stand and in its hands, for the games from 1.14 to 1.19.3. Those have no displays, and show the blocks and items that a plugin or a map puts up on stands
// (engine/steps/s761_762/displays.calx). A head has a block at five eighths of its size, and a flat item somewhere above it. So every item gets one number more, whose model is as large as the item and has its middle in the
// same place, in three sizes by where the stand has it. A small stand makes three more of them.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { items } from './data.js'
import { bare, copy, lastOf, resolve, shaped, text, turnedBy } from './files.js'
import { above, below } from './mappings.js'
import { locks, partsOf } from './states.js'

/** The first (1.14) and the last protocol (1.19.3) this is for. */
export const FULL = [477, 761]
/**
 * The first that lights a stand by the brightest block it would be in (`LIGHTS_ALL` in engine/steps/s761_762/heads.calx). Those before take the light at its feet, so there the thing hangs at the feet. The largest
 * do in every game: one draws a stand only while it sees about two blocks around those (`EntityRenderer.shouldRender`).
 */
const LIGHTS_ALL = 751
/** The first with displays, whose items the step below it counts (1.19.4). */
const DISPLAYS = 762
/** What is added to the number of a newer item for its model at full size, and where those of the client's own items begin, each at the ID it has in 1.19.4 (`FULLER` and `OWN_FULL` in engine/textures/looks.calx). */
export const FULLER = 500000
export const OWN_FULL = 600000
/** How many IDs there may be of either. What comes behind the newer items are other looks of theirs. */
const IDS = 10000
/** Where the numbers of the looks begin that no item has (`SHAPES` in engine/types/full.calx). */
export const SHAPES = OWN_FULL + IDS

/** How large a thing is on a head, in the right hand, in the left one and thrown. A head makes 0.625 of any model (`CustomHeadLayer`, 1.14.4 to 1.19.3 jars), and no model is made more than four times as large (`ItemTransform`). */
const SIZES = { head: 1, right: 0.5, left: 4, thrown: 1 }
const ON_HEAD = 0.625
/** What a head doesn't show as an item: a helmet is worn there, and a mob's head is drawn without its model. Their size on a head is the one they have in the right hand. */
const NOT_ON_A_HEAD = /(_helmet|_head|_skull)$/
/** From a stand's feet to the middle of a block on its head, in pixels of that block, and to its shoulder (`ArmorStandModel`). */
const TO_HEAD = 1.6885 * 16 / ON_HEAD
const TO_SHOULDER = 22
/** Where a hand has a thing, from the shoulder (`ItemInHandLayer`). */
const IN_HAND = [1, 2, -10]
/**
 * The last without glow item frames (1.16.5). There a stand over the frame shows what is in it, as bright as it is in one of those (engine/steps/s761_762/glowing.calx). The frame has the same thing with the same number, so that
 * it has its name and can be picked, and draws it as next to nothing. The newer ones have the same models, or the plugin's recipe would have a thousand of them once more.
 */
const PLAIN_FRAMES = 754
const HIDDEN = 0.01
/** The back of that frame, and of one with a map in it, by the numbers the engine knows them by: how far it is from the edges of its block, and from the wall in pixels (`template_item_frame` and `template_item_frame_map`, 26.4.1 jar). A hair before the plain one. */
export const BACKS = [[OWN_FULL + 9998, 'glow_frame', 3, 15.5], [OWN_FULL + 9999, 'glow_frame_map', 1, 15.001]]
const BEFORE = 0.04
/** A thrown item is an eighth above its place, as it is without a number (`item/generated`). */
const THROWN = [0, 2, 0]

/** What has another model in a hand or on a head, and what changes with the world or with what is in it. It stays as it is. */
const APART = new Set(['trident', 'spyglass', 'compass', 'recovery_compass', 'clock', 'light', 'crossbow', 'bundle'])

// How far a head turns each kind of block about the vertical, because the models of stairs and chests say so (tools/displays/worn.mjs), and any other item. The engine undoes it, for all sizes.
const TURNS = { b: 0, r: 90, t: 180, l: 270 }
const FLAT = 180

/** How a stand has the thing `name` in each of its places, whose model a head turns by `turn`. */
export function placed (name, turn, protocol) {
  const [size, down] = [n => [n, n, n], protocol < LIGHTS_ALL ? 1 : 0]
  const right = NOT_ON_A_HEAD.test(name) ? SIZES.head : SIZES.right
  // A hand is turned over by a quarter, and the left one is the right one in a mirror.
  const at = low => [-IN_HAND[0], -IN_HAND[1], -IN_HAND[2] - low * TO_SHOULDER]
  return {
    head: { rotation: [0, turn, 0], ...down && { translation: [0, -TO_HEAD, 0] }, scale: size(SIZES.head / ON_HEAD) },
    thirdperson_righthand: { rotation: [90, turn, 0], translation: at(down), scale: size(right) },
    thirdperson_lefthand: { rotation: [90, (360 - turn) % 360, 0], translation: at(1), scale: size(SIZES.left) },
    // A thrown item shows its back to the player, and a display its front.
    ground: { rotation: [0, 180, 0], translation: THROWN, scale: size(SIZES.thrown) },
    fixed: { scale: size(HIDDEN) }
  }
}

/** The items of 1.19.4 that a head shows as a block, by the engine's own table: from the ID to one of `TURNS`. */
export function shownAsBlocks (source = fs.readFileSync(new URL('../../engine/steps/s761_762/worn.calx', import.meta.url), 'utf8')) {
  const out = new Map()
  let last = -1
  for (const word of source.match(/WORN: str = "([^"]+)"/)[1].split(' ')) {
    const [, kind, item] = /^\d*([-a-z])(\d*)/.exec(word)
    if (kind === '-') continue
    last = item ? Number(item) : last + 1
    if (kind in TURNS && !out.has(last)) out.set(last, kind)
  }
  return out
}

// The model that draws `parts` together, with its pictures. One alone is the game's own, and several become one, once for all blocks that have the same.
function joined (files, parts) {
  if (parts.length === 1) return { parent: parts[0].model }
  const textures = {}
  const all = parts.map(({ model, x = 0, y = 0, uvlock }) => {
    const { elements, textures: its } = resolve(files.newest, model)
    for (const key of new Set(elements.flatMap(e => Object.values(e.faces).map(f => f.texture.slice(1))))) {
      const picture = its[lastOf(its, key)]
      if ((textures[key] ??= picture) !== picture) throw new Error(`${model} has another ${key} than what it is joined to`)
    }
    const turn = uvlock && (x || y) ? locks({ x, y }) : {}
    return { file: shaped(files.newest, model), how: ['down', 'up', 'north', 'south', 'west', 'east'].reduce((sum, side, i) => sum + ((turn[side] ?? 0) << i * 2), 0), x, y }
  })
  const [one, ...more] = all
  const shape = `full/joined_${createHash('sha1').update(JSON.stringify(all)).digest('hex').slice(0, 7)}`
  files.put(`assets/refract/models/${shape}.json`, turnedBy(one.file, one.how, one.x, one.y, 0, 0, more))
  return { parent: `refract:${shape}`, textures }
}

/**
 * Puts the models in the pack of `files` and adds their numbers to `numbers`, by the name of the item in the client: [number, model]. `named` gives that name for an item of 26.4, and `base` is what those numbers begin at.
 * `looks` are those of blocks that no item has (`looksOf` in displayed.js), of which it has those of its own blocks. Returns the numbers there are, without `base`.
 */
export function dressFull (files, numbers, named, base, looks = []) {
  const { client, protocol } = files
  if (protocol < FULL[0] || protocol > FULL[1]) return []
  const all = [...items.values()]
  const [from, down, up] = [above(DISPLAYS, 'item'), below(protocol, 'item'), above(protocol, 'item')]
  const blocks = shownAsBlocks()
  const out = []
  const names = new Map()
  if (from.length > IDS) throw new Error('there are more items than numbers')
  for (const [id, item] of from.entries()) {
    if (item === undefined || up[down[item]] !== item) continue
    const name = named(all[item].name)
    // Air is no item in the lists of the games up to 1.18.2.
    if (!name || name === 'air' || APART.has(name)) continue
    const turn = TURNS[blocks.get(id)] ?? FLAT
    if (blocks.has(id) && /generated$/.test(resolve(client, `item/${name}`).builtin ?? '')) throw new Error(`${name} is no block on a head`)
    const list = numbers.get(name) ?? []
    const put = (number, as, model) => {
      files.put(`assets/refract/models/full/${as}.json`, text({ parent: model, display: placed(name, turn, protocol) }))
      list.push([base + number, `refract:full/${as}`])
      out.push(number)
    }
    // The newer items that go as this one. What goes by more than its number has other looks.
    for (const [number, model, more] of [...list]) {
      const its = number - base
      if (its > 0 && its < IDS && !more) put(its + FULLER, all[its].name, bare(model))
    }
    put(OWN_FULL + id, name, `item/${name}`)
    numbers.set(name, list)
    names.set(id, name)
  }
  for (const [n, { block, item, props }] of looks.entries()) {
    const [name, file] = [names.get(item), `blockstates/${block}.json`]
    if (!name || !client.has(file)) continue
    // The stand turns it as 1.19.4 does. So a chain lies along its axis on 1.16 and 1.16.1 too, whose own ones all hang.
    const parts = partsOf(client.json(file), props).map(p => [p].flat()[0])
    const as = `full/${block}_${n}`
    files.put(`assets/refract/models/${as}.json`, text({ ...joined(files, parts), display: placed(block, 0, protocol) }))
    numbers.get(name).push([base + SHAPES + n, `refract:${as}`])
    out.push(SHAPES + n)
  }
  if (protocol <= PLAIN_FRAMES) {
    const [name, picture] = [named('item_frame'), 'refract:item/glow_frame']
    files.put(`assets/refract/textures/${bare(picture).slice(8)}.png`, copy('textures/block/glow_item_frame.png'))
    for (const [number, as, edge, wall] of BACKS) {
      const [from, to, at] = [edge, 16 - edge, wall - BEFORE]
      const elements = [{ from: [from, from, at], to: [to, to, at], faces: { north: { uv: [from, from, to, to], texture: '#0' } } }]
      files.put(`assets/refract/models/full/${as}.json`, text({ textures: { 0: picture }, elements, display: placed('', 0, protocol) }))
      numbers.get(name).push([base + number, `refract:full/${as}`])
      out.push(number)
    }
  }
  return out.sort((a, b) => a - b)
}
