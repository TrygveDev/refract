// Which blocks get a display over their stand-in, on made-up ones: the rules are the same, and none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { coated } from './coats.js'

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']

/** A picture of 16 dots by 16, black where `shows(column, row)`. */
function png (shows) {
  const chunk = (type, body) => {
    const size = Buffer.alloc(4)
    size.writeUInt32BE(body.length)
    return Buffer.concat([size, Buffer.from(type), body, Buffer.alloc(4)])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(16, 0)
  head.writeUInt32BE(16, 4)
  head.set([8, 6], 8)
  const rows = Array.from({ length: 16 }, (_, r) => [0, ...Array.from({ length: 16 }, (_, c) => [0, 0, 0, shows(c, r) ? 255 : 0]).flat()])
  return Buffer.concat([Buffer.alloc(8), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.from(rows.flat())))])
}

/** A game's jar with `boxes`, each the only one of a model of its name: name => [from, to, what of its picture shows]. */
function jarOf (boxes) {
  const files = new Map()
  for (const [name, [from, to, shows = () => true]] of Object.entries(boxes)) {
    files.set(`textures/block/${name}.png`, png(shows))
    files.set(`models/block/${name}.json`, { textures: { all: `block/${name}` }, elements: [{ from, to, faces: Object.fromEntries(SIDES.map(side => [side, { texture: '#all' }])) }] })
  }
  return { files, has: f => files.has(f), json: f => files.get(f), read: f => files.get(f) }
}

const parts = name => [{ model: `block/${name}` }]
const shaped = shape => ({ shape: 'model', tinted: false, ...shape })
/** What comes of a block that is drawn as `real` and goes as `standIn`, one look for each of its states. */
function over (real, standIn, { name = 'new_block', ...own } = {}) {
  const [newest, client] = [jarOf(real), jarOf(standIn)]
  const looks = Object.keys(real).map((name, i) => ({ parts: parts(name), shape: shaped(), states: [i] }))
  const { coats, not } = coated({ newest, client, left: [{ block: { name, looks } }], under: id => parts(Object.keys(standIn)[id]), ...own })
  return coats.length ? coats[0].bare.map(look => look.states[0]) : not[0].why
}

const SLAB = [[0, 0, 0], [16, 8, 16]]
const LOW = [[0, 0, 0], [16, 6, 16]]
const POST = [[6, 0, 6], [10, 10, 10]]

test('a block is shown over a stand-in that it hides', () => {
  assert.deepEqual(over({ slab: SLAB }, { old: SLAB }), [])
  assert.deepEqual(over({ slab: SLAB }, { old: LOW }), [])
  assert.equal(over({ low: LOW }, { old: SLAB }), 'shows')
  assert.equal(over({ slab: SLAB }, {}), 'code')
})

test('up to a third of the stand-in may show in the holes of a block, and nothing beside it', () => {
  const holes = part => (c, r) => (r * 16 + c) / 256 >= part
  const whole = [[0, 0, 7], [16, 16, 9]]
  assert.deepEqual(over({ door: [...whole, holes(0.25)] }, { old: whole }), [])
  assert.equal(over({ door: [...whole, holes(0.5)] }, { old: whole }), 'shows')
})

test('fire has none, whatever its first picture hides, and a campfire has', () => {
  assert.equal(over({ flame: POST }, { old: POST }, { name: 'soul_fire' }), 'shows')
  assert.deepEqual(over({ flame: POST }, { old: POST }, { name: 'soul_campfire' }), [])
})

test('no stand-in that the game draws off its place has a block over it', () => {
  assert.deepEqual(over({ flower: POST }, { old: POST }), [])
  assert.equal(over({ flower: POST }, { old: POST }, { moved: () => true }), 'shows')
  // Up to half of a block's states may go without: the others are shown.
  assert.deepEqual(over({ a: POST, b: SLAB }, { old: POST, other: SLAB }, { moved: id => id === 0 }), [0])
})
