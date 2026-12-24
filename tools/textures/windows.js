// The windows a pack shows as they are to a game that lacks them. Such a window opens as a chest of three rows, and one item in it has a model that is the
// whole window, cut from the newest client's own picture of it and laid so that each of its slots is where the chest has one. What changes while the
// window is open, such as a slot of a crafter that is off, is an item too. The engine puts them there (engine/types/pictures.calx) and has the same numbers.
import { itemId } from './data.js'
import { copy, sheet, text } from './files.js'
import { DEFINED, NAMED } from './items.js'
import { wornModel } from './worn.js'

/** The first number of a picture. Below are those of items, coats and mobs. */
export const WINDOW_NUMBERS = 14300000

/** What shows them where a number picks a model: an item no window has a use for, which no newer item goes as. */
export const BOOK = 'knowledge_book'

/** And up to 1.13.2, where only an item that wears out has more than one model: which, and how often it can be used. A helmet, since nothing else goes as one. */
export const HELMET = { name: 'chainmail_helmet', uses: 165 }

/** The first protocol whose models go by how worn an item is, the first whose go by a number, and the first that cuts off what reaches out of a slot unless told. */
const WORN = 107
const NUMBERED = 477
const OVERSIZED = 771

/** The games before 1.15 light an item in a window from above, and a picture that faces the player is too dark there. Leaned back so far it isn't. */
const LEANS = 573
const LEAN = -30

// How many dots of a window one of a model's sixteenths is, across and down. A model has 48 of them.
const [ACROSS, DOWN] = [4, 2]
// How large a piece may be: the game draws the edges of a picture from a little farther in, and the more the larger it is.
const PIECE = 32

/**
 * The small pictures the windows have besides, which are laid on one sheet: a game that gets one 18 dots wide draws all its blocks from afar without
 * mipmaps. Each is [path under `sprites/container/`, x, y, width, height].
 */
const SHEET = {
  off: ['crafter/disabled_slot', 0, 0, 18, 18],
  unpowered: ['crafter/unpowered_redstone', 18, 0, 16, 16],
  powered: ['crafter/powered_redstone', 34, 0, 16, 16]
}

const GUI = 'textures/gui/'

/** Where slot `n` of a chest is in its window. */
const slotAt = n => [8 + 18 * (n % 9), 18 + 18 * Math.floor(n / 9)]

// A part of a window's own picture: from where in it, how large, and to where in the chest's window.
const cut = (x, y, w, h, left, top) => ({ from: [x, y, w, h], to: [left, top, w, h] })
// One of the small pictures.
const small = (name, left, top) => {
  const [, x, y, w, h] = SHEET[name]
  return { sheet: true, from: [x, y, w, h], to: [left, top, w, h] }
}

/**
 * The pictures, whose numbers count from 1 in this order: the window it is of, the first protocol whose game has that itself, the slot of the chest it lies in, and its
 * parts, each over those before it. One `over` another lies on top of the window.
 */
export const PICTURES = [
  // The grid and what is made lie in the chest's own columns, a dot lower than in a crafter.
  { name: 'crafter', of: 'crafter', since: 765, slot: 0, parts: [cut(7, 16, 162, 54, 7, 17), small('unpowered', 97, 36)] },
  { name: 'crafter_powered', of: 'crafter', since: 765, slot: 14, over: true, parts: [small('powered', 97, 36)] },
  // Any slot of the grid that is off.
  { name: 'crafter_off', of: 'crafter', since: 765, slot: 1, over: true, parts: [small('off', 25, 17)] }
]

const near = v => Number(v.toFixed(4))
const within = v => Math.max(-80, Math.min(80, v))

/** The model of an item in slot `slot` that draws `parts` of a window over it. `lean` turns it from the player, and it is as much higher. */
export function drawn ({ of, slot, parts, over }, lean) {
  const [left, top] = slotAt(slot).map(v => v + 8)
  const middle = i => (Math.min(...parts.map(p => p.to[i])) + Math.max(...parts.map(p => p.to[i] + p.to[i + 2]))) / 2
  const [right, up] = [within(middle(0) - left), within(top - middle(1))]
  const x = v => near(8 + (v - left - right) / ACROSS)
  const y = v => near(8 - (v - top + up) / DOWN)
  const elements = parts.flatMap(({ sheet, from: [fx, fy, w, h], to: [tx, ty] }, n) => {
    const [side, texture, z] = [sheet ? 64 : 256, sheet ? '#sheet' : '#window', 8 + n / 20]
    const out = []
    for (let b = 0; b < h; b += PIECE) {
      for (let a = 0; a < w; a += PIECE) {
        const [c, d] = [Math.min(a + PIECE, w), Math.min(b + PIECE, h)]
        const uv = [fx + a, fy + b, fx + c, fy + d].map(v => v * 16 / side)
        out.push({ from: [x(tx + a), y(ty + d), z], to: [x(tx + c), y(ty + b), z], shade: false, faces: { south: { uv, texture } } })
      }
    }
    return out
  })
  const textures = {
    ...parts.some(p => !p.sheet) && { window: `refract:item/window/${of}` },
    ...parts.some(p => p.sheet) && { sheet: 'refract:item/window/sheet' }
  }
  const scale = [ACROSS, near(DOWN / Math.cos(lean * Math.PI / 180)), 1]
  return {
    gui_light: 'front',
    textures: { ...textures, particle: Object.values(textures)[0] },
    display: { gui: { ...lean && { rotation: [lean, 0, 0] }, translation: [right, up, over ? -40 : -80], scale } },
    elements
  }
}

/** Adds to `pack` the pictures of the windows its game lacks. `newest` is the client they are cut from and `client` the game's own. */
export function dressWindows (pack, client, newest) {
  const protocol = pack.protocols[0]
  pack.windows = []
  if (protocol < WORN) return
  const all = PICTURES.map((p, i) => ({ ...p, number: i + 1 })).filter(p => protocol < p.since)
  if (!all.length) return
  const lean = pack.protocols.at(-1) < LEANS ? LEAN : 0
  for (const of of new Set(all.map(p => p.of))) pack.files.set(`assets/refract/textures/item/window/${of}.png`, copy(`${GUI}container/${of}.png`))
  pack.files.set('assets/refract/textures/item/window/sheet.png', sheet(64, Object.values(SHEET).map(([path, x, y]) => [`${GUI}sprites/container/${path}.png`, x, y])))
  const named = p => `refract:item/window/${p.name}`
  for (const p of all) pack.files.set(`assets/refract/models/item/window/${p.name}.json`, text(drawn(p, lean)))
  pack.windows = all.map(p => p.number)
  if (protocol < NUMBERED) {
    const { name, uses } = HELMET
    const file = `assets/minecraft/models/item/${name}.json`
    if (pack.files.has(file) || all.length !== PICTURES.length) throw new Error(`${name} shows something else already`)
    pack.files.set(file, wornModel({ newest, client }, name, uses, all.map(named), 0))
    pack.bases = [...pack.bases, { id: itemId(name), name, uses, looks: all.length, worn: 0 }].sort((a, b) => a.id - b.id)
    return
  }
  const usual = `minecraft:item/${BOOK}`
  const entries = all.map(p => [WINDOW_NUMBERS + p.number, named(p)])
  // One more behind the last, so that a higher number shows nothing of this.
  const overrides = [...entries, [entries.at(-1)[0] + 1, usual]].map(([n, model]) => ({ predicate: { custom_model_data: n }, model }))
  if (protocol >= DEFINED) {
    const model = name => ({ type: 'minecraft:model', model: name })
    pack.files.set('assets/refract/items/window.json', text({ ...pack.protocols.at(-1) >= OVERSIZED && { oversized_in_gui: true }, model: { type: 'minecraft:range_dispatch', property: 'minecraft:custom_model_data', entries: entries.map(([n, name]) => ({ threshold: n, model: model(name) })), fallback: model(usual) } }))
  } else if (protocol >= NAMED) {
    pack.files.set('assets/refract/models/item/window.json', text({ parent: usual, overrides }))
  } else {
    const file = `assets/minecraft/models/item/${BOOK}.json`
    if (pack.files.has(file)) throw new Error(`${BOOK} shows something else already`)
    const { parent, textures, overrides: old = [] } = client.json(`models/item/${BOOK}.json`)
    pack.files.set(file, text({ parent, textures, overrides: [...old, ...overrides] }))
  }
}
