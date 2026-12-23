#!/usr/bin/env node
// How large each item lies on a shelf and where, for `engine/steps/s777_778/shelves.calx`: a game without shelves is shown an item on
// display there, which draws it as in an item frame.
//
//   node tools/blocks/shelved.mjs            # writes engine/gen/shelved.calx
//   node tools/blocks/shelved.mjs --check    # says whether it is up to date
//
// The game draws an item on a shelf as its model says (`on_shelf`), a quarter as large, with the middle of its box in the middle of the
// shelf, or the lower side of it on the board (`ShelfRenderer.submitItem`, 26.4.1 jar). A display draws it as in a frame (`fixed`), turned
// by half. This works out what lies between the two, from the models in Mojang's client, which jar.js fetches. Run it again for a new
// version of the game.
import fs from 'node:fs'
import { items } from '../textures/data.js'
import { VERSION, fetchJar } from '../textures/jar.js'

const FILE = new URL('../../engine/gen/shelved.calx', import.meta.url)
const jar = await fetchJar(VERSION)
const plain = name => name.replace(/^minecraft:/, '')

/** From where to where what the game draws by code reaches, in sixteenths of a block above the lower side of its place. */
const DRAWN = {
  banner: [0, 29.3], chest: [0, 14], conduit: [5, 11], copper_golem_statue: [0, 16], decorated_pot: [0, 20], head: [0, 8], player_head: [0, 8],
  shield: [-11, 11], shulker_box: [0, 16], trident: [-15, 16]
}
const WHOLE = [0, 16]

/** The model an item has on a shelf most of the time, and what the game draws in its place, if anything. */
function modelOf (m) {
  const type = plain(m.type)
  if (type === 'model') return { model: m.model }
  if (type === 'special') return { model: m.base, drawn: plain(m.model.type) }
  if (type === 'composite') return modelOf(m.models[0])
  if (type === 'condition') return modelOf(m.on_false)
  const here = plain(m.property ?? '') === 'display_context' && m.cases.find(c => [c.when].flat().includes('on_shelf'))?.model
  const other = here || (m.fallback ?? (m.cases ?? m.entries)?.[0].model)
  return other ? modelOf(other) : {}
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
const placed = (t = {}) => ({ rotation: t.rotation ?? [0, 0, 0], translation: (t.translation ?? [0, 0, 0]).map(v => v / 16), scale: (t.scale ?? [1, 1, 1])[0] })

/** How many times as large as in a frame the item is on a shelf, and how far up and out it goes there: with its middle in the middle, and on the board. */
function lies (name) {
  const { model, drawn } = modelOf(jar.json(`items/${name}.json`).model)
  if (!model) return [1, 0, 0, 0]
  const { display, elements } = whole(model)
  const shelf = placed(display.on_shelf)
  const frame = placed(display.fixed)
  const boxes = drawn ? [[[0, DRAWN[drawn][0], 0], [16, DRAWN[drawn][1], 16]]] : elements?.map(e => [e.from, e.to]) ?? [[[0, WHOLE[0], 0], [16, WHOLE[1], 16]]]
  if (boxes.flat(2).some(v => v === undefined)) throw new Error(`${name}: ${drawn} has no height here`)
  const heights = boxes.flatMap(([a, b]) => [a, b].flatMap(x => [a, b].flatMap(y => [a, b].map(z =>
    turn([x[0], y[1], z[2]].map(v => (v / 16 - 0.5) * shelf.scale), shelf.rotation)[1] + shelf.translation[1]))))
  const [low, high] = [Math.min(...heights), Math.max(...heights)]
  const larger = shelf.scale / frame.scale
  // In blocks: a quarter of what the models say. Where the frame has the item is made up for.
  const near = v => Math.round(v * 64) / 64
  const up = shelf.translation[1] - larger * frame.translation[1]
  return [near(larger), near((up - (low + high) / 2) / 4), near((up - low) / 4), near((shelf.translation[2] + larger * frame.translation[2]) / 4)]
}

const kinds = []
const which = [...items.values()].sort((a, b) => a.id - b.id).map(({ name }) => {
  const one = (name === 'air' ? [1, 0, 0, 0] : lies(name)).map(v => (v + 0).toFixed(6)).join(', ')
  if (!kinds.includes(one)) kinds.push(one)
  return kinds.indexOf(one)
})
// One letter an item, from `0` on in ASCII's order but for the backslash.
const letter = n => String.fromCharCode(48 + n + (48 + n >= 92 ? 1 : 0))
if (kinds.length > 75) throw new Error(`${kinds.length} kinds don't have a letter each`)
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
${kinds.map(k => `    (${k.replaceAll(/(\.\d+?)0+(?=,|$)/g, '$1')}),`).join('\n')}
]

/// Which of them each item of 26.4 is, a letter for each from \`0\` on, without the backslash.
pub const ITEMS: str = "${which.map(letter).join('')}"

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
