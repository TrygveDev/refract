// Which blocks get a display over their stand-in, on made-up ones: the rules are the same, and none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { MIDDLE, WORN, coated, dressCoats, feet, onHead, seen } from './coats.js'
import { itemId } from './data.js'
import { Files } from './files.js'
import { beneath } from './under.js'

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

test('all of a ladder may show inside scaffolding, and nothing of it beside', () => {
  const frame = [[0, 0, 7], [16, 16, 9], (c, r) => [c, r].some(n => n === 0 || n === 15)]
  const lies = (x, name) => over({ frame }, { ladder: [[0, 0, 7], [x, 16, 9]] }, { name })
  assert.deepEqual(lies(16, 'scaffolding'), [])
  assert.equal(lies(20, 'scaffolding'), 'shows')
  assert.equal(lies(16, 'new_block'), 'shows')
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

test('a stand-in that would show may have another state in its place, but not under a sign', () => {
  const lies = { as: 7, carrier: {} }
  const asked = []
  const beneath = given => (block, look, coat) => { asked.push([block.name, look.states, coat.form.spots.length > 0]); return given }
  assert.deepEqual(over({ low: LOW }, { old: SLAB }, { beneath: beneath(lies) }), [])
  assert.deepEqual(asked, [['new_block', [0], true]])
  assert.equal(over({ low: LOW }, { old: SLAB }, { beneath: beneath(null) }), 'shows')
  assert.deepEqual(over({ flower: POST }, { old: POST }, { moved: () => true, beneath: beneath(lies) }), [])
  // What the client draws by code is no better.
  assert.deepEqual(over({ slab: SLAB }, {}, { beneath: beneath(lies) }), [])
  asked.length = 0
  assert.deepEqual(over({ slab: SLAB }, { old: SLAB }, { beneath: beneath(lies) }), [])
  assert.equal(over({ low: LOW }, { old: SLAB }, { name: 'new_wall_sign', beneath: beneath(lies) }), 'shows')
  assert.deepEqual(asked, [])
})

test('what the game colors by the biome has its picture painted, and nothing else has', () => {
  const newest = jarOf({ petals: POST, stem: POST })
  newest.files.get('models/block/petals.json').elements[0].faces.up.tintindex = 0
  const both = jarOf({ bush: POST })
  Object.assign(both.files.get('models/block/bush.json'), { textures: { gray: 'block/petals', plain: 'block/stem' } })
  both.files.get('models/block/bush.json').elements[0].faces = { up: { texture: '#gray', tintindex: 0 }, down: { texture: '#plain' } }
  for (const [name, file] of both.files) newest.files.set(name, file)
  const files = new Files(newest, jarOf({}), 736)
  const coat = (name, model, tinted) => ({ block: { name, facts: { tinted }, looks: [{ parts: parts(model), states: [model === 'bush' ? 1 : 2], is: { collision: [] } }] }, bare: [] })
  dressCoats(files, [coat('wildflowers', 'bush', true), coat('torchflower', 'petals', false)])
  const shown = [...files.files].filter(([, file]) => file.json?.textures).map(([, file]) => file.json.textures)
  assert.deepEqual(shown, [{ gray: 'refract:block/petals_grass', plain: 'block/stem' }, { all: 'block/petals' }])
  assert.deepEqual(files.files.get('assets/refract/textures/block/petals_grass.png'), { kind: 2, file: 'textures/block/petals.png', color: 0x91BD59 })
  assert.ok(!files.files.has('assets/refract/textures/block/stem_grass.png'))
})

test('a coat that is see-through goes as an item the game draws so', () => {
  const look = (name, veil, id) => ({ block: { name, facts: {}, looks: [{ parts: parts(name), states: [id], shape: { veil }, is: { collision: [] } }] }, bare: [] })
  const itemsOf = coats => { const { items, blocks } = dressCoats(new Files(jarOf({ glass: POST, wall: POST }), jarOf({}), 736), coats); return blocks.map(b => items[b[3]]) }
  assert.deepEqual(itemsOf([look('wall', 1, 1), look('glass', 2, 2)]), ['stone', 'ice'].map(itemId))
})

test('a head lies in front of the skull under it, which the game draws nearer than it is from 1.15 on', () => {
  const width = protocol => {
    const model = 'refract:code/piglin_piglin'
    const newest = jarOf({ head: POST })
    newest.files.set(`models/${model}.json`, newest.json('models/block/head.json'))
    const files = new Files(newest, jarOf({}), protocol)
    dressCoats(files, [{ block: { name: 'piglin_head', facts: {}, looks: [{ parts: [{ model }], states: [1], is: { collision: [] } }] }, bare: [] }])
    const [{ from, to }] = files.files.get('assets/refract/models/coat/code/piglin_piglin.json').json.elements
    return to[0] - from[0]
  }
  // By so much of its distance the skull comes nearer, and it is at most 16 blocks away.
  assert.ok(width(578) - width(498) > 2 * 16 * 16 / 4096 * 0.99)
})

test('a chest has its lid as a model of its own where a display can turn it, with the hinge in the middle', () => {
  const made = protocol => {
    const model = 'refract:code/chest_single_copper'
    const newest = jarOf({ chest: [[1, 0, 1], [15, 10, 15]], lid: [[1, 9, 1], [15, 14, 15]] })
    const [box, lid] = ['chest', 'lid'].map(name => newest.json(`models/block/${name}.json`).elements[0])
    newest.files.set(`models/${model}.json`, { textures: { all: 'block/chest' }, elements: [box, lid], hinge: [8, 9, 1] })
    const files = new Files(newest, jarOf({}), protocol)
    const { patterns } = dressCoats(files, [{ block: { name: 'copper_chest', facts: {}, looks: [{ parts: [{ model }], states: [1], is: { collision: [1] } }] }, bare: [] }])
    return [patterns[0][0].slice(1), ...['', '_lid'].map(end => files.files.get(`assets/refract/models/coat/code/chest_single_copper${end}.json`)?.json.elements.map(e => [e.from, e.to].map(p => p.map(n => Math.round(n) + 0))))]
  }
  assert.deepEqual(made(762), [[0, 8 + 7], [[[1, 0, 1], [15, 10, 15]]], [[[1, 8, 8], [15, 13, 22]]]])
  assert.deepEqual(made(761), [[0], [[[1, 0, 1], [15, 10, 15]], [[1, 9, 1], [15, 14, 15]]], undefined])
})

test('what lies under the lid of a chest is asked for where a display can turn it, and for nothing else that is hidden', () => {
  const model = 'refract:code/chest_single_copper'
  const newest = jarOf({ chest: SLAB })
  newest.files.set(`models/${model}.json`, { ...newest.json('models/block/chest.json'), hinge: [8, 9, 1] })
  const lies = (parts, whole) => {
    const asked = []
    const look = { parts, shape: shaped(), states: [0] }
    const { coats: [{ unders, bare }] } = coated({
      newest, client: jarOf({}), left: [{ block: { name: 'copper_chest', looks: [look] } }], under: () => null, code: () => [{ model }], whole, beneath: (...given) => { asked.push(given[3]); return { as: 7 } }
    })
    return [asked, unders.get(look)?.as, bare.length]
  }
  assert.deepEqual(lies([{ model }], false), [[true], 7, 0])
  assert.deepEqual(lies([{ model }], true), [[], undefined, 0])
  assert.deepEqual(lies(parts('chest'), false), [[], undefined, 0])
})

test('up to 1.12.2 a potted plant lies over the empty pot, which a pot is until the game is told what is in it', () => {
  const client = jarOf({ flower_pot: POST })
  client.files.set('blockstates/flower_pot.json', { variants: { 'contents=empty': { model: 'flower_pot' }, 'contents=rose': { model: 'flower_pot_rose' } } })
  const is = { key: 1, collision: [], outline: [], hard: 0, light: 0, dims: 0, solid: false, moved: false, replaced: false }
  const facts = { class: 'FlowerPotBlock', sound: 'any' }
  const pot = { id: 0, block: 'flower_pot', props: {}, placed: true, is, facts }
  const find = beneath({ client, chosen: { states: [pot], empty: [], spare: [], free: [] }, protocol: 340, down: [0] })
  const over = box => find({ facts }, { is, states: [0] }, seen(jarOf({ plant: box }), parts('plant')))
  assert.deepEqual(over(POST), { as: 0 })
  assert.equal(over([POST[0], [10, 5, 10]]), null)
})

test('an armor stand that faces south has the block on its head in the place it is for', () => {
  // The place beside the block that each side is shown from, as `BESIDE` in engine/steps/s777_778/coats.calx has them.
  const beside = [[0, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]
  for (const protocol of [110, 340, 404, 498, 578, 736, 761]) {
    for (const [side, at] of beside.entries()) {
      const { rotation, translation: [x, y, z], scale } = onHead({ protocol }, side).display.head
      // The game turns who faces south by half, and the model turns that back.
      const middle = [at[0] - x / 16 * WORN, at[1] + feet(protocol, side) + MIDDLE + y / 16 * WORN, at[2] - z / 16 * WORN]
      assert.deepEqual(rotation, [0, 180, 0])
      for (const [i, wanted] of [0, 0.5, 0].entries()) assert.ok(Math.abs(middle[i] - wanted) < 1e-5, `${protocol}, side ${side}: ${middle}`)
      for (const n of [x, y, z]) assert.ok(Math.abs(n) <= 80, `${protocol}, side ${side}: the game takes no more than 80 of ${n}`)
      for (const n of scale) assert.ok(Math.abs(n * WORN - 1) < 1e-5)
    }
  }
})
