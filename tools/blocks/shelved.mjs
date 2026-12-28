#!/usr/bin/env node
// How large each item lies on a shelf and where, for `engine/steps/s777_778/shelves.calx`: a game without shelves is shown an item on
// display there, which draws it as in an item frame. So is a game that has shelves, for the items it doesn't know.
//
//   node tools/blocks/shelved.mjs            # writes engine/gen/shelved.calx
//   node tools/blocks/shelved.mjs --check    # says whether it is up to date
//
// The game draws an item on a shelf as its model says (`on_shelf`), a quarter as large, with the middle of its box in the middle of the
// shelf, or the lower side of it on the board (`ShelfRenderer.submitItem`, 26.4.1 jar). A display draws it as in a frame (`fixed`), turned
// by half. This works out what lies between the two, from the models in Mojang's client, which jar.js fetches. Run it again for a new
// version of the game.
//
// A game before 1.19.4 has no displays. There an armor stand that nobody sees holds the item (`engine/steps/s777_778/hands.calx`), so this
// also says how the model is held in each hand. That is the same in all games from 1.9 on, but for what `OTHERWISE`, `SHAPED` and `BED` have.
import fs from 'node:fs'
import { dataFile, items } from '../textures/data.js'
import { VERSION, fetchJar } from '../textures/jar.js'
import { BUILD } from '../textures/shapes.js'

const FILE = new URL('../../engine/gen/shelved.calx', import.meta.url)
const jar = await fetchJar(VERSION)
/** A number as Calx has it. */
const number = v => (v + 0).toFixed(6).replace(/(\.\d+?)0+$/, '$1')
const plain = name => name.replace(/^minecraft:/, '')

/** From where to where what the game draws by code reaches, in sixteenths of a block above the lower side of its place. */
const DRAWN = {
  banner: [0, 29.3], chest: [0, 14], conduit: [5, 11], copper_golem_statue: [0, 16], decorated_pot: [0, 20], head: [0, 8], player_head: [0, 8],
  shield: [-11, 11], shulker_box: [0, 16], trident: [-15, 16]
}
const WHOLE = [0, 16]

/** What an older game holds in another way than 26.4.1. It isn't held on a shelf there. */
const OTHERWISE = /^(dragon_head|straw_bed)$/
/** What only the pack draws in a game before 1.19.4, by a shape of its own with its front to the south. */
const SHAPED = [[/^decorated_pot$/, BUILD.decorated_pot, {}], [/copper_golem_statue$/, BUILD.copper_golem_statue, {}], [/^piglin_head$/, BUILD.head, { kind: 'piglin' }]]
/** How a bed is held from 1.12 to 1.19.3. Its model is the other way round there. */
const BED = { thirdperson_righthand: { rotation: [30, 160, 0], translation: [0, 3, -2], scale: [0.23, 0.23, 0.23] } }

/** The models an item has on a shelf, or in another `place`, most of the time, each with what the game draws in its place, if anything. */
function modelsOf (m, place = 'on_shelf') {
  const type = plain(m.type)
  const next = other => modelsOf(other, place)
  if (type === 'model') return [{ model: m.model, moved: m.transformation }]
  if (type === 'special') return [{ model: m.base, drawn: plain(m.model.type) }]
  if (type === 'composite') return m.models.flatMap(next)
  if (type === 'condition') return next(m.on_false)
  const here = plain(m.property ?? '') === 'display_context' && m.cases.find(c => [c.when].flat().includes(place))?.model
  const other = here || (m.fallback ?? (m.cases ?? m.entries)?.[0].model)
  return other ? next(other) : []
}

/** What `name` and the models it builds on say of where it is shown and what it is made of. */
function whole (name) {
  const all = { display: {}, elements: null }
  for (let at = name; at && jar.has(`models/${plain(at)}.json`);) {
    const m = jar.json(`models/${plain(at)}.json`)
    all.display = { ...m.display, ...all.display }
    all.elements ??= m.elements ?? null
    at = m.parent
  }
  return all
}

const turn = ([x, y, z], [rx, ry, rz]) => {
  const [a, b, c] = [rx, ry, rz].map(d => d * Math.PI / 180)
  ;[x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]
  ;[x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)]
  ;[y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]
  return [x, y, z]
}
/** Where a part of an item goes that has a place of its own, as the foot of a bed: turned, and then moved. */
function put (at, moved) {
  if (!moved) return at
  const [x, y, z, w] = moved.left_rotation
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const t = cross([x, y, z], at).map(v => 2 * v)
  const u = cross([x, y, z], t)
  return at.map((v, i) => v + w * t[i] + u[i] + moved.translation[i])
}
const placed = (t = {}) => ({ rotation: t.rotation ?? [0, 0, 0], translation: (t.translation ?? [0, 0, 0]).map(v => v / 16), scale: (t.scale ?? [1, 1, 1])[0] })

/** How many times as large as in a frame the item is on a shelf, and how far up and out it goes there: with its middle in the middle, and on the board. And how it is held. */
function lies (name) {
  const { model } = jar.json(`items/${name}.json`)
  const parts = modelsOf(model).map(({ model, drawn, moved }) => ({ drawn, moved, ...whole(model) }))
  if (!parts.length) return { lies: [1, 0, 0, 0] }
  const heights = parts.flatMap(({ display, elements, drawn, moved }) => {
    if (drawn && !DRAWN[drawn]) throw new Error(`${name}: ${drawn} has no height here`)
    const shelf = placed(display.on_shelf)
    const [low, high] = DRAWN[drawn] ?? WHOLE
    const boxes = (!drawn && elements?.map(e => [e.from, e.to])) || [[[0, low, 0], [16, high, 16]]]
    return boxes.flatMap(([a, b]) => [a, b].flatMap(x => [a, b].flatMap(y => [a, b].map(z =>
      turn(put([x[0], y[1], z[2]].map(v => v / 16), moved).map(v => (v - 0.5) * shelf.scale), shelf.rotation)[1] + shelf.translation[1]))))
  })
  const [low, high] = [Math.min(...heights), Math.max(...heights)]
  const [shelf, frame] = [placed(parts[0].display.on_shelf), placed(parts[0].display.fixed)]
  const larger = shelf.scale / frame.scale
  // In blocks: a quarter of what the models say. Where the frame has the item is made up for.
  const near = v => Math.round(v * 64) / 64
  const up = shelf.translation[1] - larger * frame.translation[1]
  const same = JSON.stringify(modelsOf(model)) === JSON.stringify(modelsOf(model, 'thirdperson_righthand'))
  return {
    lies: [near(larger), near((up - (low + high) / 2) / 4), near((up - low) / 4), near((shelf.translation[2] + larger * frame.translation[2]) / 4)],
    held: same && !OTHERWISE.test(name) ? held(name, parts[0].display, shelf, [(low + high) / 2, low].map(v => (v - shelf.translation[1]) / shelf.scale), parts[0].drawn) : undefined
  }
}

/** How an item is held, as `Hold` in what this writes has it: what its model says of the hands, and of the shelf, where the `middle` of its box and the lower side of that are. */
function held (name, display, shelf, [middle, low], drawn) {
  const [, shape, model] = SHAPED.find(([names]) => names.test(name)) ?? []
  if (shape) {
    const heights = shape.elements(model).flatMap(e => [e.from[1], e.to[1]]).map(v => v / 16 - 0.5)
    ;[low, middle] = [Math.min(...heights), (Math.min(...heights) + Math.max(...heights)) / 2]
  }
  const bed = name.endsWith('_bed')
  const { thirdperson_righthand: right, thirdperson_lefthand: left } = shape?.display ?? (bed ? BED : display)
  const [leans, turned, rolls] = shape ? [0, 0, 0] : bed ? [shelf.rotation[0], shelf.rotation[1] + 180, shelf.rotation[2]] : shelf.rotation
  if (rolls || (leans && !bed)) throw new Error(`${name} doesn't stand upright on a shelf`)
  const [aside, , out] = shape ? [0, 0, 0] : shelf.translation.map(v => v / shelf.scale)
  // A game turns what is in the left hand the other way, also where the model has a place for that hand.
  const hand = ({ rotation: [x, y, z] = [0, 0, 0], translation: [a, b, c] = [0, 0, 0] }, side) => [[x, y * side, z * side], [a * side, b, c]]
  const three = v => `(${v.map(number).join(', ')})`
  const both = [['right', right, 1], ['left', left ?? right, -1]].map(([which, how, side]) => `${which}: (${hand(how, side).map(three).join(', ')})`)
  const rest = { size: (right.scale ?? [1])[0], wanted: shelf.scale / 4, turned, leans, early: /head$/.test(drawn) && !shape ? 180 : 0, middle, low, aside, out }
  return `Hold { ${[...both, ...Object.entries(rest).map(([key, v]) => `${key}: ${number(v)}`)].join(', ')} }`
}

const [kinds, holds] = [[], ['']]
const place = (all, one) => {
  if (!all.includes(one)) all.push(one)
  return all.indexOf(one)
}
const each = [...items.values()].sort((a, b) => a.id - b.id).map(({ name }) => name === 'air' ? { lies: [1, 0, 0, 0] } : lies(name))
const which = each.map(one => place(kinds, one.lies.map(number).join(', ')))
const hold = each.map(one => one.held ? place(holds, one.held) : 0)
// One letter an item, from `0` on in ASCII's order but for the backslash.
const letter = n => String.fromCharCode(48 + n + (48 + n >= 92 ? 1 : 0))
for (const all of [kinds, holds]) if (all.length > 75) throw new Error(`${all.length} kinds don't have a letter each`)
/** The games from the first with shelves to the one before the newest. An item is known by its name there, and shows if it has the same. */
const GAMES = [[773, '1.21.9'], [774, '1.21.11'], [775, '26.1'], [776, '26.2'], [777, '26.3']]
const known = GAMES.map(([, version]) => new Set(dataFile('tests/harness/node_modules/minecraft-data/minecraft-data', version, 'items').map(i => i.name)))
const since = [...items.values()].sort((a, b) => a.id - b.id).map(({ name }) => {
  const last = known.findLastIndex(names => !names.has(name))
  return last < 0 ? 0 : (GAMES[last + 1]?.[0] ?? 778) - 773
})
/** A name as 32 bits (FNV-1a), as the engine works it out too. */
const hash = name => [...Buffer.from(name)].reduce((h, b) => Math.imul(h ^ b, 0x01000193) >>> 0, 0x811C9DC5)
const names = [...items.values()].map(({ id, name }) => [hash(name), id]).sort((a, b) => a[0] - b[0])
if (new Set(names.map(n => n[0])).size !== names.length) throw new Error('two items have one hash')
const lines = []
for (let i = 0; i < names.length; i += 8) lines.push(`    ${names.slice(i, i + 8).map(([h, id]) => BigInt(h) << 16n | BigInt(id)).join(', ')},`)
const source = `// GENERATED by tools/blocks/shelved.mjs from Minecraft ${VERSION}. Do not edit: run it again.

/// How items lie on a shelf, for \`steps.s777_778.shelves\`.
module gen.shelved

/// How many times as large as in an item frame, and how far up from the middle of the shelf, in blocks: with its own middle there, and on
/// the board. And how far out.
pub const KINDS: [(f64, f64, f64, f64); ${kinds.length}] = [
${kinds.map(k => `    (${k}),`).join('\n')}
]

/// Which of them each item of 26.4 is, a letter for each from \`0\` on, without the backslash.
pub const ITEMS: str = "${which.map(letter).join('')}"

/// How an item is in the hand of somebody else, from 1.9 on, and how on a shelf.
pub struct Hold {
    /// In the right hand: its turns about x, y and z in degrees, and its place in sixteenths of a block. And in the left one.
    pub right: ((f64, f64, f64), (f64, f64, f64))
    pub left: ((f64, f64, f64), (f64, f64, f64))
    /// How large it is there, and how large on a shelf.
    pub size: f64
    pub wanted: f64
    /// How far it is turned about y on a shelf, and then about x. And how far its model is turned about y up to 1.10.2, as it is a head.
    pub turned: f64
    pub leans: f64
    pub early: f64
    /// On a shelf, as large as in its model: how far above its middle the middle of its box is, and the lower side of that, and how far to the side and out it goes.
    pub middle: f64
    pub low: f64
    pub aside: f64
    pub out: f64
}

pub const HOLDS: [Hold; ${holds.length - 1}] = [
${holds.slice(1).map(k => `    ${k},`).join('\n')}
]

/// Which of them each item of 26.4 is, as in \`ITEMS\`, from \`1\` on. \`0\` is one that an older game holds in another way or draws in another way there.
pub const HELD: str = "${hold.map(letter).join('')}"

/// The first game with shelves that has each item of 26.4 under its name, a digit for each: 0 is 1.21.9 (773).
pub const SINCE: str = "${since.join('')}"

/// The items of 26.4 by their names: the name's hash (FNV-1a, 32 bits) times 65536 and the item, in order.
pub const NAMES: [u64; ${names.length}] = [
${lines.join('\n')}
]
`
if (process.argv.includes('--check')) {
  if (fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') !== source) {
    console.error('engine/gen/shelved.calx is not what tools/blocks/shelved.mjs writes: run it')
    process.exitCode = 1
  }
} else fs.writeFileSync(FILE, source)
