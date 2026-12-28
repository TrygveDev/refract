// The windows a pack shows as they are to a game that lacks them. Such a window opens as a chest of three rows, and one item in it has a model that is the
// whole window, cut from the newest client's own picture of it and laid so that each of its slots is where the chest has one. What changes while the
// window is open, such as a slot of a crafter that is off, is an item too. The engine puts them there (engine/types/pictures.calx) and has the same numbers.
import { itemId } from './data.js'
import { SINCE, copy, filled, sheet, text } from './files.js'
import { DEFINED, NAMED } from './items.js'
import { alphaOf } from './states.js'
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
  powered: ['crafter/powered_redstone', 34, 0, 16, 16],
  handle: ['stonecutter/scroller', 50, 0, 12, 15],
  row: ['stonecutter/recipe', 0, 18, 16, 18],
  rowChosen: ['stonecutter/recipe_selected', 16, 18, 16, 18],
  still: ['stonecutter/scroller_disabled', 32, 18, 12, 15],
  error: ['smithing/error', 0, 36, 28, 21],
  tile: ['loom/pattern', 28, 36, 14, 14],
  tileChosen: ['loom/pattern_selected', 42, 36, 14, 14],
  slot: ['slot', 44, 18, 18, 18]
}
/** What an empty slot shows of what belongs in it, on a sheet of its own. */
const GHOSTS = {
  template: ['slot/smithing_template_armor_trim', 0, 0, 16, 16],
  banner: ['slot/banner', 16, 0, 16, 16],
  dye: ['slot/dye', 32, 0, 16, 16],
  pattern: ['slot/banner_pattern', 48, 0, 16, 16],
  saddle: ['slot/saddle', 0, 16, 16, 16],
  armor: ['slot/nautilus_armor_inventory', 16, 16, 16, 16],
  locked: ['cartography_table/locked', 32, 16, 10, 14]
}
/** The sheet a map is on in a cartography table is 66 dots each way, so it is here without its middle. */
const MAP = 'cartography_table/map'
export const SHEETS = {
  sheet: Object.values(SHEET).map(whole),
  ghosts: Object.values(GHOSTS).map(whole),
  parchment: [[MAP, [[0, 0, 32, 32, 0, 0], [34, 0, 32, 32, 32, 0], [0, 34, 32, 32, 0, 32], [34, 34, 32, 32, 32, 32]]]]
}
function whole ([path, x, y, w, h]) { return [path, [[0, 0, w, h, x, y]]] }

const GUI = 'textures/gui/'

/** Where slot `n` of a chest is in its window. */
const slotAt = n => [8 + 18 * (n % 9), 18 + 18 * Math.floor(n / 9)]

// A part of a window's own picture: from where in it, how large, and to where in the chest's window.
const cut = (x, y, w, h, left, top) => ({ from: [x, y, w, h], to: [left, top, w, h] })
// The same of another size, for what looks alike all over.
const stretched = (x, y, w, h, left, top, wide, high) => ({ from: [x, y, w, h], to: [left, top, wide, high] })
// The three rows of the chest covered in the gray of the window, of which there are eight dots by eight at `x`, `y`. Or a part of them.
const blank = (x, y, to = [7, 17, 162, 54]) => stretched(x, y, 8, 8, ...to)
// The chest's first slot is what it is, and the rest covered: there the picture lies in the second, and would hide how many the first has.
const blankButFirst = (x, y) => [blank(x, y, [25, 17, 144, 54]), blank(x, y, [7, 35, 18, 36])]
// One of the small pictures, or the part of it from `x`, `y` on.
const small = (name, left, top, [x, y, w, h] = [0, 0]) => {
  const sheet = name in SHEET ? 'sheet' : 'ghosts'
  const [, fromLeft, fromTop, wide, high] = SHEET[name] ?? GHOSTS[name]
  return { sheet, from: [fromLeft + x, fromTop + y, w ?? wide, h ?? high], to: [left, top, w ?? wide, h ?? high] }
}
// The sheet for a map with its middle: the two dots there are like those beside them.
const parchment = (left, top) => {
  const spans = [[0, 32, 0, 32], [31, 1, 32, 2], [32, 32, 34, 32]]
  return spans.flatMap(([y, h, down, high]) => spans.map(([x, w, right, wide]) => ({ sheet: 'parchment', from: [x, y, w, h], to: [left + right, top + down, wide, high] })))
}
const ghost = (name, of, since, slot) => ({ name: `ghost_${name}`, of, since, slot, over: true, parts: [small(name, ...slotAt(slot))] })
const upTo = n => Array.from({ length: n + 1 }, (_, i) => i)

// The choices of a stonecutter and a loom: four columns and three rows of the chest from column `column` on, of which so many have a button.
const CHOICES = 12
const choice = (column, n) => slotAt(column + n % 4 + 9 * Math.floor(n / 4)).map(v => v - 1)
// A stonecutter's button is 16 dots wide and a loom's 14 each way, and the chest's slots are 18: they are laid twice or four times, each time from another edge.
const wideButton = name => ([x, y]) => [small(name, x, y, [0, 0, 9, 18]), small(name, x + 9, y, [7, 0, 9, 18])]
const largeButton = name => ([x, y]) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => small(name, x + 9 * a, y + 9 * b, [5 * a, 5 * b, 9, 9]))

/**
 * The pictures, whose numbers count from 1 in this order: the window it is of, the first protocol whose game has that itself, the slot of the chest it lies in, and its
 * parts, each over those before it. One `over` another lies on top of the window.
 */
export const PICTURES = [
  // The grid and what is made lie in the chest's own columns, a dot lower than in a crafter.
  { name: 'crafter', of: 'crafter', since: 765, slot: 0, parts: [cut(7, 16, 162, 54, 7, 17), small('unpowered', 97, 36)] },
  { name: 'crafter_powered', of: 'crafter', since: 765, slot: 14, over: true, parts: [small('powered', 97, 36)] },
  // Any slot of the grid that is off.
  { name: 'crafter_off', of: 'crafter', since: 765, slot: 1, over: true, parts: [small('off', 25, 17)] },
  // The slots are in the chest's last row, six dots lower, and the hammer stays. The game writes the title beside it.
  {
    name: 'smithing',
    of: 'smithing',
    since: 762,
    slot: 0,
    parts: [blank(120, 20), cut(7, 7, 30, 31, 7, 8), cut(7, 47, 54, 18, 7, 53), cut(68, 49, 22, 15, 68, 55), cut(97, 47, 18, 18, 97, 53)]
  },
  { name: 'smithing_error', of: 'smithing', since: 762, slot: 21, over: true, parts: [small('error', 65, 52)] },
  ghost('template', 'smithing', 762, 18),
  // What is cut in the first column, the choices in the third to sixth, then the bar beside them, and what is made in the last.
  ...upTo(CHOICES).map(n => ({
    name: `stonecutter_${n}`,
    of: 'stonecutter',
    since: 477,
    slot: 0,
    parts: [
      blank(120, 74), cut(19, 32, 18, 18, 7, 35),
      cut(51, 14, 33, 56, 42, 16), stretched(80, 14, 4, 56, 75, 16, 8, 56), cut(84, 14, 33, 56, 83, 16),
      cut(118, 14, 14, 56, 117, 16), small('slot', 151, 35),
      ...upTo(CHOICES).slice(0, n).flatMap(i => wideButton('row')(choice(2, i)))
    ]
  })),
  ...upTo(CHOICES - 1).map(n => ({ name: `stonecutter_chosen_${n + 1}`, of: 'stonecutter', since: 477, slot: 1, over: true, parts: wideButton('rowChosen')(choice(2, n)) })),
  // The banner and the dye beside each other and the pattern below the banner, in a rack that is as much narrower. Then as in a stonecutter, a column farther right.
  ...upTo(CHOICES).map(n => ({
    name: `loom_${n}`,
    of: 'loom',
    since: 477,
    slot: 0,
    parts: [
      blank(120, 74),
      cut(7, 14, 20, 10, 5, 24), cut(35, 14, 20, 10, 25, 24), cut(9, 24, 36, 1, 7, 34),
      cut(7, 24, 2, 37, 5, 34), cut(53, 24, 2, 37, 43, 34), cut(7, 64, 20, 2, 5, 71), cut(35, 64, 20, 2, 25, 71),
      cut(9, 44, 9, 18, 25, 53), cut(10, 44, 9, 18, 34, 53), cut(12, 25, 18, 18, 7, 35), cut(12, 25, 18, 18, 25, 35), cut(12, 25, 18, 18, 7, 53),
      cut(59, 12, 29, 28, 60, 16), stretched(84, 12, 4, 28, 89, 16, 16, 28), cut(88, 12, 29, 28, 105, 16),
      cut(59, 42, 29, 28, 60, 44), stretched(84, 42, 4, 28, 89, 44, 16, 28), cut(88, 42, 29, 28, 105, 44),
      cut(118, 12, 14, 28, 135, 16), cut(118, 42, 14, 28, 135, 44), cut(141, 8, 20, 40, 150, 8), small('slot', 151, 53),
      ...upTo(CHOICES).slice(0, n).flatMap(i => largeButton('tile')(choice(3, i)))
    ]
  })),
  ...upTo(CHOICES - 1).map(n => ({ name: `loom_chosen_${n + 1}`, of: 'loom', since: 477, slot: 1, over: true, parts: largeButton('tileChosen')(choice(3, n)) })),
  ghost('banner', 'loom', 477, 9),
  ghost('dye', 'loom', 477, 10),
  ghost('pattern', 'loom', 477, 18),
  // What one takes hold of in the bar, gray when all choices fit, and else in nine places from the top down. The bar of a loom is in the next column.
  { name: 'bar_still', of: 'stonecutter', since: 477, slot: 6, over: true, parts: [small('still', 118, 17)] },
  ...upTo(8).map(n => ({ name: `bar_${n + 1}`, of: 'stonecutter', since: 477, slot: 6, over: true, parts: [small('handle', 118, 17 + Math.round(n * 39 / 8))] })),
  // The stone and its two slots, the lower one three dots nearer to the upper.
  {
    name: 'grindstone',
    of: 'grindstone',
    since: 477,
    slot: 0,
    parts: [blank(150, 60), cut(30, 15, 54, 24, 25, 14), cut(30, 39, 54, 32, 25, 35), cut(95, 34, 22, 15, 100, 36), cut(128, 33, 18, 18, 133, 35)]
  },
  { name: 'grindstone_error', of: 'grindstone', since: 477, slot: 14, over: true, parts: [small('error', 97, 33)] },
  // The map and what is put to it in the first and the last row, the sheet and all before it farther left. What is on a map only its own item shows here.
  {
    name: 'cartography',
    of: 'cartography_table',
    since: 477,
    slot: 1,
    parts: [...blankButFirst(100, 20), cut(14, 51, 18, 18, 7, 53), cut(16, 35, 13, 13, 9, 38), cut(38, 34, 22, 15, 31, 36), cut(140, 34, 26, 26, 129, 31), ...parchment(60, 14)]
  },
  { name: 'cartography_error', of: 'cartography_table', since: 477, slot: 10, over: true, parts: [small('error', 28, 33)] },
  { name: 'cartography_locked', of: 'cartography_table', since: 477, slot: 3, over: true, parts: [small('locked', 59, 13)] },
  // The first two slots are the chest's own. Nobody swims in the dark beside them.
  { name: 'nautilus', of: 'nautilus', since: 774, slot: 1, parts: [blank(100, 30, [79, 17, 90, 54]), blank(100, 30, [7, 53, 18, 18]), cut(25, 17, 54, 54, 25, 17)] },
  ghost('saddle', 'nautilus', 774, 0),
  ghost('armor', 'nautilus', 774, 9)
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
  const elements = parts.flatMap(({ sheet, from: [fx, fy, w, h], to: [tx, ty, wide, high] }, n) => {
    const [side, texture, z] = [sheet ? 64 : 256, `#${sheet ?? 'window'}`, near(8 + n / 50)]
    const all = [fx, fy, fx + w, fy + h].map(v => v * 16 / side)
    if (wide !== w || high !== h) return [{ from: [x(tx), y(ty + high), z], to: [x(tx + wide), y(ty), z], shade: false, faces: { south: { uv: all, texture } } }]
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
    ...Object.fromEntries(Object.keys(SHEETS).filter(s => parts.some(p => p.sheet === s)).map(s => [s, `refract:item/window/${s}`]))
  }
  const scale = [ACROSS, near(DOWN / Math.cos(lean * Math.PI / 180)), 1]
  return {
    gui_light: 'front',
    textures: { ...textures, particle: Object.values(textures)[0] },
    display: { gui: { ...lean && { rotation: [lean, 0, 0] }, translation: [right, up, over ? -40 : -80], scale } },
    elements
  }
}

// Beside and below a window its picture has nothing, more than half of it, and there a game up to 1.13.2 is slowest (docs/dev/LEGACY_TEXTURES.md, "How long a game loads").
function full (file, newest) {
  const { width, at } = alphaOf(newest, file.slice('textures/'.length, -'.png'.length))
  for (const { sheet, from: [x, y, w, h] } of PICTURES.filter(p => file.endsWith(`/${p.of}.png`)).flatMap(p => p.parts)) {
    if (!sheet && Array.from({ length: h }, (_, i) => at.slice((y + i) * width + x, (y + i) * width + x + w)).some(row => row.some(a => a < 255))) throw new Error(`a window shows a dot of ${file} where there is nothing`)
  }
  return filled(file)
}

/** Adds to `pack` the pictures of the windows its game lacks. `newest` is the client they are cut from and `client` the game's own. */
export function dressWindows (pack, client, newest) {
  const protocol = pack.protocols[0]
  pack.windows = []
  if (protocol < WORN) return
  const all = PICTURES.map((p, i) => ({ ...p, number: i + 1 })).filter(p => protocol < p.since)
  if (!all.length) return
  const lean = pack.protocols.at(-1) < LEANS ? LEAN : 0
  for (const of of new Set(all.filter(p => p.parts.some(part => !part.sheet)).map(p => p.of))) pack.files.set(`assets/refract/textures/item/window/${of}.png`, (protocol < SINCE.widePictures ? full : copy)(`${GUI}container/${of}.png`, newest))
  for (const [name, pictures] of Object.entries(SHEETS)) {
    if (all.some(p => p.parts.some(part => part.sheet === name))) pack.files.set(`assets/refract/textures/item/window/${name}.png`, sheet(64, pictures.map(([path, pieces]) => [`${GUI}sprites/container/${path}.png`, pieces])))
  }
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
