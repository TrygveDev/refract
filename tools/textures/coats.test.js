// Which blocks get a display over their stand-in, on made-up ones: the rules are the same, and none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { deflateSync } from 'node:zlib'
import { paint } from './blocks.js'
import { MIDDLE, WORN, betterUnder, closeUp, coated, dressCoats, feet, onHead, seen, torn } from './coats.js'
import { itemId } from './data.js'
import { Files } from './files.js'
import { LID, TURNS, UPRIGHT, WAY_BITS, modelOf, packed, sideOf, wayOf } from './shown.js'
import { PAINTED } from './tint.js'
import { beneath } from './under.js'

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']

/** A picture of 16 dots by 16, black where `shows(column, row)`, or as much of it as that says, to 255. */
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
  const rows = Array.from({ length: 16 }, (_, r) => [0, ...Array.from({ length: 16 }, (_, c) => [0, 0, 0, Number(shows(c, r)) > 1 ? shows(c, r) : shows(c, r) ? 255 : 0]).flat()])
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
  const looks = Object.keys(real).map((name, i) => ({ parts: parts(name), shape: shaped(), states: [i], is: {} }))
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

test('a coat goes along with a stand-in that the game draws as far off its place as the block', () => {
  const laid = along => {
    const [newest, client] = [jarOf({ spike: POST, base: SLAB }), jarOf({ old: POST, other: SLAB })]
    const looks = ['spike', 'base'].map((name, i) => ({ parts: parts(name), shape: shaped(), states: [i], is: { collision: [] } }))
    const { coats, not } = coated({ newest, client, left: [{ block: { name: 'new_spike', looks, facts: {} } }], under: id => parts(['old', 'other'][id]), moved: () => true, along })
    if (not.length) return not[0].why
    return dressCoats(new Files(newest, client, 767), coats).patterns.flatMap(states => states.map(([code]) => code))
  }
  assert.equal(laid(() => 0), 'shows')
  assert.deepEqual(laid(() => 1), [4, 4])
  assert.deepEqual(laid(id => id + 1), [4, 8])
  // So it does over one drawn as nothing, which a stand gets in place of one that hides as well.
  const over = (moved, old, more) => {
    const looks = [{ parts: parts('spike'), shape: shaped(), states: [0], is: { collision: [[0, 0, 0, 12, 16, 12]], moved, outline: [[0, 0, 0, 12, 16, 12]] } }]
    const [newest, client] = [jarOf({ spike: POST }), jarOf({ old })]
    const { coats } = coated({ newest, client, left: [{ block: { name: 'new_spike', looks, facts: {} } }], under: () => parts('old'), beneath: () => ({ as: 7, carrier: { is: {} } }), ...more })
    const { patterns, unders } = dressCoats(new Files(newest, client, 767), coats)
    return [...unders, ...patterns.flatMap(states => states.map(([code]) => code))]
  }
  assert.deepEqual([over(true, SLAB), over(false, SLAB)], [[7, 32 + 4 + 2], [7, 32 + 2]])
  const goes = { moved: () => true, along: () => 1 }
  assert.deepEqual([over(true, POST, { ...goes, stands: true }), over(true, POST, goes)], [[7, 32 + 4 + 2], [4]])
  // But not where that is one bumps into and just as large, as dripstone is under a sulfur spike.
  const as = (x1, x2) => ({ is: { collision: [[x1, 0, x1, x2, 16, x2]], outline: [[x1, 0, x1, x2, 16, x2]] } })
  assert.deepEqual([[0, 12], [6, 10]].map(its => over(true, POST, { ...goes, stands: true, at: () => as(...its) })), [[4], [7, 32 + 4 + 2]])
})

test('a stand-in that would show may have another state in its place, but not under a sign', () => {
  const lies = { as: 7, carrier: { is: {} } }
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

test('a stand-in that is hidden gives way to what is drawn as nothing and acts just as the block does', () => {
  const [high, low] = [[0, 0, 0, 16, 8, 16], [0, 0, 0, 16, 6, 16]].map(box => ({ collision: [box], outline: [box] }))
  const under = (stands, found) => {
    const look = { parts: parts('slab'), shape: shaped(), states: [0], is: high }
    const { coats } = coated({ newest: jarOf({ slab: SLAB }), client: jarOf({ old: LOW }), left: [{ block: { name: 'new_sensor', looks: [look] } }], under: () => parts('old'), at: id => ({ is: id ? high : stands }), beneath: () => found })
    return coats[0].unders.get(look)
  }
  const empty = { as: 5, carrier: { is: high } }
  assert.equal(under(low, empty), empty)
  // One of the client's own is seen through honey, and of a door the older games work out the rest by themselves.
  assert.equal(under(low, { as: 1 }), undefined)
  // What is nearer but not the same isn't worth it, and neither is another of the same.
  assert.equal(under(low, { as: 5, carrier: { is: low } }), undefined)
  assert.equal(under(low, null), undefined)
  assert.equal(under(high, empty), undefined)
  // But what is lent for this very block is, however it acts.
  const meant = { as: 5, carrier: { is: low }, meant: true }
  assert.equal(under(low, meant), meant)
})

test('a block that acts otherwise on a carrier gets a coat, if what lies under that acts as it should', () => {
  const [low, high] = [2, 8].map(top => { const box = [[5, 0, 5, 11, top, 11]]; return { collision: [], outline: box } })
  const block = { name: 'new_button', looks: [{ states: [3], is: low }] }
  const better = ({ on = high, at = low, bare = [], under } = {}) => {
    const asked = []
    const lay = off => { asked.push(...off); return off.map(({ block }) => ({ block, bare, unders: new Map(under ? [[block.looks[0], under]] : []) })) }
    const names = betterUnder([{ block, looks: [{ look: block.looks[0], carrier: { is: on } }] }], lay, id => ({ is: id === 3 ? at : low }))
    return [asked.length, names]
  }
  assert.deepEqual(better(), [1, ['new_button']])
  assert.deepEqual(better({ on: low }), [0, []])
  // Half a pixel is nothing a player feels.
  assert.deepEqual(better({ on: { collision: [], outline: [[5, 0, 5, 11, 2.5, 11]] } }), [0, []])
  assert.deepEqual(better({ at: high }), [1, []])
  assert.deepEqual(better({ at: high, under: { as: 7 } }), [1, ['new_button']])
  assert.deepEqual(better({ at: high, under: { carrier: { is: low } } }), [1, ['new_button']])
  assert.deepEqual(better({ under: { carrier: { is: high } } }), [1, []])
  // It would lose its look.
  assert.deepEqual(better({ bare: [block.looks[0]] }), [1, []])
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

test('a state no look is for has no coat, and the next one still has its own', () => {
  const files = new Files(jarOf({ straw: POST }), jarOf({}), 340)
  const { blocks, patterns } = dressCoats(files, [{ block: { name: 'straw_bed', facts: {}, looks: [{ parts: parts('straw'), states: [7, 9], is: { collision: [] } }] }, bare: [] }])
  assert.deepEqual([blocks[0][0], patterns[0].map(([code, ...models]) => [code, models.length])], [7, [[0, 1], [0, 0], [0, 1]]])
})

test('a leaf that a stand wears is as much brighter as the game makes it darker, and has its picture on one side up to 1.14.4', () => {
  const leaf = angle => ({ from: [0, 0, 8], to: [16, 16, 8], rotation: { origin: [8, 8, 8], axis: 'y', angle }, shade: false, faces: { north: { uv: [0, 0, 16, 16], texture: '#all' }, south: { uv: [0, 0, 16, 16], texture: '#all' } } })
  const newest = jarOf({ dripleaf_stem: POST })
  newest.files.get('models/block/dripleaf_stem.json').elements = [leaf(45), leaf(-45)]
  const look = { parts: parts('dripleaf_stem'), states: [0], is: { collision: [] } }
  const made = (protocol, under) => {
    const files = new Files(newest, jarOf({}), protocol)
    dressCoats(files, [{ block: { name: 'dripleaf_stem', facts: {}, looks: [look] }, bare: [], unders: new Map([[look, under]]) }])
    const turned = [...files.files.values()].find(f => f.kind === 6)
    return [turned.without, [...files.files].filter(([path]) => path.endsWith('.png')).map(([path, f]) => [path, f.kind])]
  }
  const [bright, plain, unshaded] = [[['assets/refract/textures/block/dripleaf_stem_bright.png', 12]], [['assets/minecraft/textures/block/dripleaf_stem.png', 1]], [['assets/refract/textures/block/dripleaf_stem_bright.png', 3]]]
  assert.deepEqual([made(498, { as: 5, carrier: true }), made(498, { as: 5 })], [[64 + 256, bright], [256, plain]])
  assert.deepEqual([made(573, { as: 5, carrier: true }), made(754, { as: 5 })], [[256, bright], [256, bright]])
  // From 1.17 on the pack says that it has no shade.
  assert.deepEqual([made(755, { as: 5, carrier: true }), made(761, { as: 5 })], [[256, unshaded], [256, unshaded]])
  // It lies so that the game takes it to look north or south, flat in x from 1.14 on and leaning back on 1.13. Before that it looks there anyway.
  assert.deepEqual([made(404, { as: 5, carrier: true }), made(340, { as: 5, carrier: true })].map(([without]) => without), [64 + 512, 64])
  // One dot of it, from the front alone, is what the pack's check looks for then.
  const [both, one] = [0, 64].map(how => seen(newest, parts('dripleaf_stem'), newest, how).form.spots)
  assert.ok(one.length * 2 === both.length && both.length > 0)
})

test('what a stand shows of a block near by is as bright as that block farther off, from 1.17 to 1.19.3', () => {
  const newest = jarOf({ dripleaf_stem: POST })
  const look = { parts: parts('dripleaf_stem'), states: [0], is: { collision: [] } }
  const made = (protocol, close) => {
    const files = new Files(newest, jarOf({}), protocol)
    dressCoats(files, [{ block: { name: 'dripleaf_stem', facts: {}, looks: [look] }, bare: [], unders: new Map([[look, { as: 5 }]]), close }])
    return [...files.files].filter(([path]) => path.endsWith('.png')).map(([path, f]) => [path, f.alpha])
  }
  const usual = [['assets/minecraft/textures/block/dripleaf_stem.png', undefined]]
  assert.deepEqual([755, 761].map(id => made(id, true)), Array(2).fill([['assets/refract/textures/block/dripleaf_stem_near.png', 253]]))
  assert.deepEqual([made(754, true), made(762, true), made(761, false)], [usual, usual, usual])
  // What checks a pack knows each such name for the picture it is made from.
  const files = new Files(newest, jarOf({}), 755)
  const names = [['leaves'], [undefined, true], [undefined, false, true], ['leaves', true, true]].map(how => paint(files, 'block/dripleaf_stem', ...how))
  assert.deepEqual(names.map(name => name.replace(new RegExp(`^${PAINTED}$`), '$1')), Array(4).fill('block/dripleaf_stem'))
})

test('from 1.17 to 1.19.3 all a block draws without shade is as bright on a stand, whichever way it looks', () => {
  const box = (shade, texture) => ({ from: [6, 0, 6], to: [10, 10, 10], ...shade === undefined ? {} : { shade }, faces: Object.fromEntries(SIDES.map(side => [side, { texture }])) })
  const pictures = (protocol, elements, about, x) => {
    const newest = jarOf({ torch: POST, post: POST })
    newest.files.set('models/block/torch.json', { textures: { all: 'block/torch', post: 'block/post' }, elements })
    if (about) newest.files.set('textures/block/torch.png.mcmeta', about)
    const files = new Files(newest, jarOf({}), protocol)
    dressCoats(files, [{ block: { name: 'torch', facts: {}, looks: [{ parts: [{ model: 'block/torch', ...x && { x } }], states: [0], is: { collision: [] } }] }, bare: [], unders: new Map() }])
    return [...files.files.keys()].filter(f => f.endsWith('.png')).map(f => f.split('/').at(-1)).sort()
  }
  const lit = [box(false, '#all')]
  assert.deepEqual([754, 755, 761, 762].map(protocol => pictures(protocol, lit)), [['torch.png'], ['torch_bright.png'], ['torch_bright.png'], ['torch.png']])
  assert.deepEqual(pictures(761, lit, undefined, 90), ['torch_bright.png'])
  // A picture that has shade somewhere, or moves, stays as it is.
  assert.deepEqual(pictures(761, [...lit, box(undefined, '#post')]), ['post.png', 'torch_bright.png'])
  assert.deepEqual(pictures(761, [...lit, box(undefined, '#all')]), ['torch.png'])
  assert.deepEqual(pictures(761, lit, { animation: {} }), ['torch.png'])
})

test('what else a plant has, and how it looks from afar, leaves its leaves as bright', () => {
  const plane = (angle, faces) => ({ from: [0, 0, 8], to: [16, 16, 8], rotation: { origin: [8, 8, 8], axis: 'y', angle }, shade: false, faces: Object.fromEntries(faces.map(side => [side, { uv: [0, 0, 16, 16], texture: '#leaf' }])) })
  const bright = ({ faces = ['north', 'south'], beside = [], about, x }) => {
    const newest = jarOf({ pitcher: POST, pod: POST })
    newest.files.set('models/block/pitcher.json', { textures: { leaf: 'block/pitcher', pod: 'block/pod' }, elements: [plane(45, faces), plane(-45, faces), ...beside] })
    if (about) newest.files.set('textures/block/pitcher.png.mcmeta', about)
    const look = { parts: [{ model: 'block/pitcher', ...x && { x } }], states: [0], is: { collision: [] } }
    const files = new Files(newest, jarOf({}), 340)
    dressCoats(files, [{ block: { name: 'pitcher', facts: {}, looks: [look] }, bare: [], unders: new Map([[look, { as: 5, carrier: true }]]) }])
    return [...files.files.keys()].filter(f => f.endsWith('_bright.png')).map(f => f.split('/').at(-1))
  }
  const its = ['pitcher_bright.png']
  const box = texture => ({ from: [3, 0, 3], to: [13, 5, 13], faces: Object.fromEntries(SIDES.map(side => [side, { texture }])) })
  assert.deepEqual(bright({}), its)
  assert.deepEqual(bright({ about: { texture: { mipmap_strategy: 'strict_cutout' } } }), its)
  assert.deepEqual(bright({ about: { animation: {} } }), [])
  // Mojang's pitcher plant has the edges of its leaves too, which have no width, and its crop a pod with pictures of its own.
  assert.deepEqual(bright({ faces: SIDES }), its)
  assert.deepEqual(bright({ beside: [box('#pod')] }), its)
  assert.deepEqual(bright({ beside: [box('#leaf')] }), [])
  // On a wall one of the two planes looks up, and has its light without that.
  assert.deepEqual([90, 180, 270].map(x => bright({ x })), [[], its, []])
})

test('a coat that is see-through goes as an item the game draws so', () => {
  const look = (name, veil, id) => ({ block: { name, facts: {}, looks: [{ parts: parts(name), states: [id], shape: { veil }, is: { collision: [] } }] }, bare: [] })
  const itemsOf = coats => { const { items, blocks } = dressCoats(new Files(jarOf({ glass: POST, wall: POST }), jarOf({}), 736), coats); return blocks.map(b => items[b[3]]) }
  assert.deepEqual(itemsOf([look('wall', 1, 1), look('glass', 2, 2)]), ['stone', 'ice'].map(itemId))
})

test('a block one sees through that only has cracks its stand-in lacks gets those and no more', () => {
  const [BLOCK, ice] = [[[0, 0, 0], [16, 16, 16]], () => 190]
  const [newest, client] = [jarOf({ cracked: [...BLOCK, (c, r) => c > 2 && c < 5 && r < 3 ? 255 : 190] }), jarOf({ ice: [...BLOCK, ice], cloudy: [...BLOCK, () => 230], stone: BLOCK })]
  const look = { parts: parts('cracked'), shape: shaped({ shape: 'clear cube', veil: 2 }), states: [0], is: { collision: [[0, 0, 0, 16, 16, 16]] } }
  const on = name => coated({ newest, client, left: [{ block: { name: 'brittle_ice', facts: {}, looks: [look] } }], under: () => parts(name) })
  assert.equal(on('stone').not[0].why, 'cube')
  // That lets less through than the block does, and no coat takes something away.
  assert.equal(on('cloudy').not[0].why, 'cube')
  const { coats } = on('ice')
  assert.deepEqual([...coats[0].overs], [[look, 'block/ice']])
  const files = new Files(newest, client, 777)
  const { patterns } = dressCoats(files, coats)
  assert.deepEqual(patterns, [[[0, 1, 2, 3, 4, 5, 6].map((n, i) => i ? packed(n - 1, n) : 0)]])
  assert.deepEqual(files.files.get('assets/refract/models/coat/north/cracks_cracked.json').json.elements, [{ from: [11, 13, -0.003], to: [13, 16, -0.003], faces: { north: { uv: [3, 0, 5, 3], texture: '#all' } } }])
})

test('a whole block is shown side by side on displays too, but not where the client has it right', () => {
  const BLOCK = [[0, 0, 0], [16, 16, 16]]
  const [newest, client] = [jarOf({ bulb: BLOCK, slate: BLOCK }), jarOf({ lamp: [...BLOCK, () => 254], slate: BLOCK })]
  const on = (name, under, own) => {
    const look = { parts: parts(name), shape: shaped({ shape: 'cube', veil: 0 }), states: [0], is: { collision: [[0, 0, 0, 16, 16, 16]] } }
    return coated({ newest, client, left: [{ block: { name, facts: {}, looks: [look] } }], under: () => parts(under), ...own })
  }
  const files = new Files(newest, client, 763)
  assert.deepEqual(dressCoats(files, on('bulb', 'lamp').coats).patterns, [[[0, 1, 2, 3, 4, 5, 6].map((n, i) => i ? packed(n - 1, n) : 0)]])
  assert.equal(on('slate', 'slate').not[0].why, 'cube')
  assert.equal(on('bulb', 'lamp', { right: id => id === 0 }).not[0].why, 'cube')
  // An armor stand shows it either way.
  assert.equal(on('slate', 'slate', { stands: true }).coats.length, 1)
})

/** A jar with two upright planes from corner to corner under each name, and what of the picture on them shows. */
function crosses (all) {
  const jar = jarOf(Object.fromEntries(Object.entries(all).map(([name, shows]) => [name, [[0, 0, 0], [16, 16, 16], shows]])))
  const plane = (from, to, ...sides) => ({ from, to, rotation: { origin: [8, 8, 8], axis: 'y', angle: 45, rescale: true }, shade: false, faces: Object.fromEntries(sides.map(side => [side, { uv: [0, 0, 16, 16], texture: '#cross' }])) })
  const elements = [plane([0.8, 0, 8], [15.2, 16, 8], 'north', 'south'), plane([8, 0, 0.8], [8, 16, 15.2], 'west', 'east')]
  for (const name of Object.keys(all)) jar.files.set(`models/block/${name}.json`, { textures: { cross: `block/${name}` }, elements })
  return jar
}

// A crystal that leans to one side, so that no turned picture is like another.
const crystal = (c, r) => r > 5 && c > 2 && c < r
/** What is made for a crystal that stands, hangs and is on a wall, over a bud that shows `more` dots than it: what `coated` and `dressCoats` say, the files, and what the pack's own check finds. */
function crystals (more = () => false, protocol = 777, name = 'ice_crystal') {
  const [newest, client] = [crosses({ crystal }), crosses({ bud: (c, r) => crystal(c, r) || more(c, r) })]
  const turns = [{}, { x: 180 }, { x: 90 }, { x: 90, y: 90 }, { x: 90, y: 180 }, { x: 90, y: 270 }]
  const looks = turns.map((turn, i) => ({ parts: [{ model: 'block/crystal', ...turn }], shape: shaped(), states: [i], is: { collision: [] } }))
  const { coats } = coated({ newest, client, left: [{ block: { name, facts: {}, looks } }], under: id => [{ model: 'block/bud', ...turns[id] }] })
  const files = new Files(newest, client, protocol)
  const laid = dressCoats(files, coats)
  const json = file => files.files.get(file.replace(/^(\w+)\/refract:/, 'assets/refract/$1/'))?.json
  const pack = { client, has: file => !!json(file), json }
  return { coats, laid, json, faults: () => torn(pack, newest, coats, laid, protocol).filter(f => f.includes('coat/bright')) }
}

// One display for both planes of a crystal that stands or hangs, and one for each of a crystal on a wall, by how the planes lie.
const WAYS = [[UPRIGHT], [UPRIGHT], ...[8, 6, 8, 6].map(n => [UPRIGHT + n, UPRIGHT + n + 1])]

test('crossed planes lie almost flat in their model and look up, which makes them as bright as in a block', () => {
  const { laid, json, faults } = crystals()
  assert.deepEqual(laid.patterns[0].map(([, ...all]) => all.map(wayOf)), WAYS)
  assert.deepEqual(faults(), [])
  const names = ['', '_x180', ...['', '_y90', '_y180', '_y270'].flatMap(y => [`_x90${y}`, `_x90${y}_2`])]
  for (const name of names) {
    const { elements } = json(`models/refract:coat/bright${name}/crystal.json`)
    // Of a crystal on a wall one display has the plane that lies its way, and of the other plane the side that looks up there.
    assert.equal(elements.length, name.startsWith('_x90') ? name.endsWith('_2') ? 1 : 3 : 4)
    for (const { from, to, rotation: r, faces } of elements) {
      assert.deepEqual(Object.keys(faces), ['up'])
      // One of the other plane, which looks up as it lies.
      if (!r) continue
      // A game takes no other angles up to 1.21.10, and with this one a face is nearer to up than to any side.
      assert.equal(Math.abs(r.angle), 22.5)
      const thin = r.axis === 'x' ? 2 : 0
      assert.ok(to[thin] - from[thin] < 0.03 && from[1] === to[1], `${from} ${to}`)
      // All of it is on its own side of the plane, so that nothing of what lies under it shows.
      assert.ok(from[thin] > 8.002 || to[thin] < 7.998, `${from} ${to}`)
    }
  }
})

test('the check of a pack sees when such a plane shows its picture turned, or somewhere else', () => {
  const { json, faults } = crystals()
  const [plane] = json('models/refract:coat/bright/crystal.json').elements
  plane.faces.up.rotation = (plane.faces.up.rotation + 180) % 360
  assert.equal(faults().length, 1)
  plane.faces.up.rotation = (plane.faces.up.rotation + 180) % 360
  assert.deepEqual(crystals().faults(), [])
  const other = crystals()
  other.json('models/refract:coat/bright_x180/crystal.json').elements[2].rotation.angle *= -1
  assert.equal(other.faults().length, 1)
})

test('a dot or two of a bud that show beside a crystal have the nearest dot of the crystal before them, and more stay as they are', () => {
  const { coats, laid, json, faults } = crystals((c, r) => c === 12 && r === 11)
  assert.deepEqual([...coats[0].fills.values()].map(dots => dots.length), Array(6).fill(4))
  assert.deepEqual(laid.patterns[0].map(([, ...all]) => all.map(wayOf)), WAYS)
  assert.deepEqual(faults(), [])
  for (const turn of ['', '_x180', '_x90', '_x90_y90', '_x90_y180', '_x90_y270']) {
    const elements = ['', '_2'].flatMap(end => json(`models/refract:coat/bright${turn}${end}/crystal.json`)?.elements ?? [])
    // Column 11 of row 12 is as near as any, and row 11 ends with column 10.
    const dots = elements.filter(e => Object.values(e.faces)[0].uv[2] < 16).map(e => Object.values(e.faces)[0].uv.slice(0, 2).join(' '))
    assert.ok(dots.length === 4 && dots.every(d => d === '11 12'), `${turn}: ${dots}`)
    assert.ok(elements.every(e => !e.faces.down), `${turn} has one that looks down`)
  }
  assert.equal(crystals((c, r) => c === 13 && r > 8 && r < 14, 777, 'sulfur_spike').coats[0].fills.size, 0)
})

/** What is made for one block whose model is `elements`, turned in each of `turns`, over one like it. */
function lit (elements, turns, protocol = 772) {
  const jars = ['new', 'old'].map(name => {
    const jar = jarOf({ [name]: [[0, 0, 0], [16, 16, 16], (c, r) => (c * 7 + r * 3) % 5 ? 255 : 200] })
    jar.files.set(`models/block/${name}.json`, { textures: { all: `block/${name}` }, elements })
    return jar
  })
  const looks = turns.map((turn, i) => ({ parts: [{ model: 'block/new', ...turn }], shape: shaped(), states: [i], is: { collision: [] } }))
  const { coats } = coated({ newest: jars[0], client: jars[1], left: [{ block: { name: 'new', facts: {}, looks } }], under: id => [{ model: 'block/old', ...turns[id] }] })
  const files = new Files(...jars, protocol)
  const laid = dressCoats(files, coats)
  const json = file => files.files.get(file.replace(/^(\w+)\/refract:/, 'assets/refract/$1/'))?.json
  return { files: files.files, ways: laid.patterns[0].map(([, ...all]) => all.map(n => wayOf(n))), models: laid.models.map(name => json(`models/${name}.json`)), faults: torn({ client: jars[1], has: file => !!json(file), json }, jars[0], coats, laid, protocol) }
}

test('a torch and a chain are as bright as in a block, with one display, and a chain that lies with two', () => {
  const faces = (...all) => Object.fromEntries(all.map(([side, ...uv]) => [side, { uv, texture: '#all' }]))
  const stick = faces(['down', 7, 13, 9, 15], ['up', 7, 6, 9, 8], ...['north', 'east', 'south', 'west'].map(side => [side, 7, 6, 9, 16]))
  const around = [{}, { y: 90 }, { y: 180 }, { y: 270 }]
  const all = {
    torch: [[{ from: [7, 0, 7], to: [9, 10, 9], shade: false, faces: stick }], [{}], [[9]]],
    'torch on a wall': [[{ from: [-1, 3.5, 7], to: [1, 13.5, 9], rotation: { origin: [0, 3.5, 8], axis: 'z', angle: -22.5 }, shade: false, faces: stick }], around, [[10], [11], [12], [13]]],
    chain: [[
      { from: [6.5, 0, 8], to: [9.5, 16, 8], rotation: { origin: [8, 8, 8], axis: 'y', angle: 45 }, shade: false, faces: faces(['north', 3, 0, 0, 16], ['south', 0, 0, 3, 16]) },
      { from: [8, 0, 6.5], to: [8, 16, 9.5], rotation: { origin: [8, 8, 8], axis: 'y', angle: 45 }, shade: false, faces: faces(['west', 6, 0, 3, 16], ['east', 3, 0, 6, 16]) }
    ], [{}, { x: 90 }, { x: 90, y: 90 }], [[8], [16, 17], [14, 15]]]
  }
  for (const [name, [elements, turns, ways]] of Object.entries(all)) {
    const { ways: got, models, faults } = lit(elements, turns)
    assert.deepEqual([got, faults], [ways, []], name)
    // Nothing looks down but the foot of a torch.
    const down = models.flatMap(m => m.elements.filter(e => e.faces.down))
    assert.equal(down.length, name === 'chain' ? 0 : turns.length, name)
  }
  // What a game shades by its sides stays as it is, also below a ring, which has a display of its own.
  const lamp = { from: [5, 0, 5], to: [11, 7, 11], faces: stick }
  assert.deepEqual(lit([lamp], [{}]).ways, [[0]])
  const { ways, models, files } = lit([lamp, ...all.chain[0]], [{}])
  assert.deepEqual([ways, models[1].elements.length], [[[0, 8]], 4])
  assert.deepEqual([...files.values()].flatMap(f => f.without ?? []), [128])
  // The same where a side of it fills the block's, as the root of an icicle does. Pictures that stay where they are say nothing of a model that isn't turned.
  const root = { from: [0, 15.9, 0], to: [16, 16, 16], faces: faces(['up', 0, 0, 16, 16], ['down', 0, 0, 16, 16]) }
  for (const turn of [{}, { uvlock: true }]) {
    const icicle = lit([root, ...all.chain[0]], [turn])
    assert.deepEqual(icicle.ways, [[2, 0, 8]])
    assert.deepEqual([...icicle.files.values()].flatMap(f => f.without ?? []), [128 + 2])
  }
  // But for one that would take two more.
  assert.deepEqual(lit([lamp, ...all.chain[0]], [{ x: 90 }]).ways, [[0]])
})

test('the engine turns what it stretches as the pack is made for', () => {
  const source = fs.readFileSync(new URL('../../engine/steps/s777_778/coats.calx', import.meta.url), 'utf8')
  const table = [...source.match(/const TURNS: [^=]*= \[([\s\S]*?)\n\]/)[1].matchAll(/\(([^)]+)\)/g)].map(m => m[1].split(',').map(Number))
  const times = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g]
  const one = ([axis, angle]) => { const half = angle * Math.PI / 360; return ['x', 'y', 'z'].map(a => a === axis ? Math.sin(half) : 0).concat(Math.cos(half)) }
  const wanted = TURNS.map(turns => turns.reduce((all, turn) => times(one(turn), all), [0, 0, 0, 1]))
  assert.equal(table.length, wanted.length)
  for (const [i, q] of wanted.entries()) for (const [j, n] of q.entries()) assert.ok(Math.abs(n * Math.sign(q[3]) - table[i][j]) < 1e-6, `${i}: ${q} is ${table[i]}`)
})

test('a plant in the pot that its stand-in has too is shown without that, and one in another pot with it', () => {
  const pot = { from: [5, 0, 5], to: [11, 6, 11], faces: { north: { uv: [5, 10, 11, 16], texture: '#pot' } } }
  const potted = (name, clay, empty) => {
    const jar = crosses({ [name]: crystal })
    const model = jar.files.get(`models/block/${name}.json`)
    jar.files.set('textures/block/pot.png', png(clay))
    jar.files.set(`models/block/${name}.json`, { textures: { ...model.textures, pot: 'block/pot' }, elements: [pot, ...empty ? [] : model.elements] })
    return jar
  }
  const shows = (clay, empty) => {
    const [newest, client] = [potted('new_plant', () => true), potted('old_plant', clay, empty)]
    const looks = [{ parts: parts('new_plant'), shape: shaped(), states: [0], is: { collision: [] } }]
    const { coats } = coated({ newest, client, left: [{ block: { name: 'potted_new_plant', facts: {}, looks } }], under: () => parts('old_plant') })
    const files = new Files(newest, client, 777)
    const laid = dressCoats(files, coats)
    const json = file => files.files.get(file.replace(/^(\w+)\/refract:/, 'assets/refract/$1/'))?.json
    return [wayOf(laid.patterns[0][0][1]), laid.models[0].includes('coat/bright/') ? json(`models/${laid.models[0]}.json`).elements.length : 0, () => torn({ client, has: file => !!json(file), json }, newest, coats, laid, 777)]
  }
  for (const empty of [false, true]) {
    const [side, count, faults] = shows(() => true, empty)
    assert.deepEqual([side, count, faults()], [UPRIGHT, 4, []])
  }
  assert.deepEqual(shows((c, r) => (c + r) % 2 ? 255 : 254).slice(0, 2), [0, 0])
})

test('an armor stand has crossed planes as they are, as nothing stretches what it wears', () => {
  const { laid } = crystals(undefined, 761)
  assert.ok(laid.patterns[0].every(([, n]) => wayOf(n) === 0))
})

/** What is made for a flower that leans to one side and lies over one of the game's own for who is near. */
function flower (protocol) {
  const shows = (c, r) => r > 7 && c > 4 && c < 11 && c < r
  const [newest, client] = [crosses({ flower: shows }), crosses({ dandelion: shows })]
  const look = { parts: parts('flower'), shape: shaped(), states: [0], is: { collision: [] } }
  const coats = [{ block: { name: 'flower', facts: {}, looks: [look] }, bare: [], unders: new Map([[look, { as: 0 }]]), close: true }]
  const files = new Files(newest, client, protocol)
  const laid = dressCoats(files, coats)
  const own = file => files.files.get(file.replace(/^(\w+)\/refract:/, 'assets/refract/$1/'))?.json
  // The items' own models are made later, with the numbers of all else that goes as one.
  const json = file => own(file) ?? { overrides: laid.numbers.get(file.slice('models/item/'.length, -5)).map(([n, model]) => ({ predicate: { custom_model_data: n }, model })) }
  const pack = { client, has: file => !!json(file), json }
  return { laid, models: laid.models.map(name => json(`models/${name}.json`)), pictures: [...files.files.keys()].filter(name => name.endsWith('.png')), faults: () => torn(pack, newest, coats, laid, protocol) }
}

test('a flower near by is as bright on a stand as in the ground from 1.14 to 1.16.5, and its picture is as it was', () => {
  for (const [protocol, stands] of [[477, 1], [498, 1], [573, 2], [754, 2]]) {
    const { laid, models, pictures, faults } = flower(protocol)
    assert.equal(laid.patterns[0][0].length - 1, stands, `${protocol}`)
    assert.deepEqual(pictures, ['assets/minecraft/textures/block/flower.png'])
    // The game takes the crumbs from it before it looks up any other name.
    assert.ok(models.every(m => m.textures.particle === 'block/flower'))
    assert.deepEqual(faults(), [])
    for (const { elements, display: { head } } of models) {
      // What the game takes: no point of a model farther out than that, no larger scale and no other angle.
      for (const { from, to, rotation: r } of elements) assert.ok([...from, ...to].every(n => n >= -16 && n <= 32) && (!r || Math.abs(r.angle) === 22.5))
      assert.ok(head.scale.every(n => Math.abs(n) <= 4))
      assert.deepEqual(head.translation, onHead({ protocol }).display.head.translation)
    }
    // Eight rows, each seen from four sides. From 1.15 on each stand has the two sides that are bright on it.
    assert.deepEqual(models.map(m => m.elements.length), stands === 1 ? [32] : [2, 2])
  }
  assert.equal(flower(755).models[0].display.head.rotation[1], 180)
})

test('the check of a pack sees when a flower on a stand is darker, or its picture lies otherwise', () => {
  for (const [protocol, spoil, says] of [
    [498, ({ display: { head } }) => { head.scale = [2, 2, 2] }, /looks nowhere/],
    [498, ({ display: { head } }) => { head.rotation = [0, 180, 0] }, /dark/],
    [498, ({ elements: [e] }) => { e.faces.south.uv = e.faces.south.uv.map((n, i) => i % 2 ? n + 1 : n) }, /somewhere else/],
    [498, ({ elements }) => { elements.pop() }, /not all/],
    [754, ({ display: { head } }) => { head.scale = head.scale.map(Math.abs) }, /dark/],
    [754, ({ display: { head } }) => { head.rotation = [-head.rotation[0], ...head.rotation.slice(1)] }, /dark/]
  ]) {
    const { models, faults } = flower(protocol)
    spoil(models[0])
    assert.match(faults()[0] ?? 'nothing', says)
  }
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
  // So does any other block that lies over a skull, and its model is another than it has elsewhere.
  const core = (protocol, under) => {
    const files = new Files(jarOf({ core: POST }), jarOf({}), protocol)
    const look = { parts: [{ model: 'block/core' }], states: [1], is: { collision: [] } }
    dressCoats(files, [{ block: { name: 'heavy_core', facts: {}, looks: [look] }, bare: [], unders: new Map([[look, under]]) }])
    return [...files.files].filter(([name]) => /coat\/block_core/.test(name)).map(([name, { grow }]) => [/_skull\.json$/.test(name), grow])
  }
  assert.deepEqual([core(765, { as: 5, skull: true }), core(765, { as: 5 }), core(498, { as: 5, skull: true })], [[[true, 70]], [[false, 3]], [[false, 3]]])
})

test('each side a model is shown from, a lid and crossed planes have a number of their own, and the engine has the same', () => {
  const source = fs.readFileSync(new URL('../../engine/textures/looks.calx', import.meta.url), 'utf8')
  assert.deepEqual(Object.fromEntries([...source.matchAll(/^const (LID|UPRIGHT|WAY_BITS): i32 = (\d+)\r?$/gm)].map(([, name, n]) => [name, Number(n)])), { LID, UPRIGHT, WAY_BITS })
  const ways = [0, ...SIDES.map((side, i) => i + 1), LID, ...TURNS.keys().map(i => UPRIGHT + i)]
  assert.ok(new Set(ways).size === 8 + TURNS.length && Math.max(...ways) < 1 << WAY_BITS)
  for (const model of [0, 1, 4000]) {
    for (const way of ways) assert.deepEqual([modelOf, wayOf, sideOf].map(part => part(packed(model, way))), [model, way, way > SIDES.length ? 0 : way])
  }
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
  assert.deepEqual(made(762), [[0, packed(1, LID)], [[[1, 0, 1], [15, 10, 15]]], [[[1, 8, 8], [15, 13, 22]]]])
  assert.deepEqual(made(761), [[0], [[[1, 0, 1], [15, 10, 15]], [[1, 9, 1], [15, 14, 15]]], undefined])
})

test('what lies under the lid of a chest is asked for where a display can turn it, and for nothing else that is hidden', () => {
  const model = 'refract:code/chest_single_copper'
  const newest = jarOf({ chest: SLAB })
  newest.files.set(`models/${model}.json`, { ...newest.json('models/block/chest.json'), hinge: [8, 9, 1] })
  const lies = (parts, stands) => {
    const asked = []
    const look = { parts, shape: shaped(), states: [0] }
    const { coats: [{ unders, bare }] } = coated({
      newest, client: jarOf({}), left: [{ block: { name: 'copper_chest', looks: [look] } }], under: () => null, code: () => [{ model }], stands, beneath: (...given) => { asked.push(given[3]); return { as: 7 } }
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

test('one of the game\'s own that is as wide and a little shorter lies under a block, if the coat hides it', () => {
  const client = jarOf({ bud: POST })
  client.files.set('blockstates/bud.json', { variants: { '': parts('bud')[0] } })
  const is = { key: 1, outline: [], hard: 0, light: 0, dims: 0, solid: false, moved: false, replaced: false }
  const facts = { class: 'AmethystClusterBlock', sound: 'any' }
  const crystal = { ...is, collision: [[3, 0, 3, 13, 7, 13]] }
  const under = (collision, box = POST) => {
    const states = [{ id: 0, block: 'cluster', props: {}, is: crystal, facts }, { id: 1, block: 'bud', props: {}, is: { ...is, key: 2, collision }, facts }]
    const find = beneath({ client, chosen: { states, empty: [], spare: [], free: [] }, protocol: 777, down: [0, 0, 1] })
    return find({ facts }, { is: crystal, states: [0], shape: {} }, seen(jarOf({ crystal: box }), parts('crystal')))
  }
  assert.deepEqual(under([[3, 0, 3, 13, 5, 13]]), { as: 2 })
  assert.deepEqual(under([[3, 2, 3, 13, 7, 13]]), { as: 2 })
  // Three pixels are too many, a thinner one isn't as wide, and this one would show.
  assert.equal(under([[3, 0, 3, 13, 4, 13]]), null)
  assert.equal(under([[4, 0, 4, 12, 7, 12]]), null)
  assert.equal(under([[3, 0, 3, 13, 5, 13]], [POST[0], [10, 5, 10]]), null)
})

test('what shows fewer sides than it has gets them all from who is near, and what lies flat stays without a display', () => {
  const carpet = (name, ...states) => ({ parts: parts(name), states, props: { name }, is: { collision: [], outline: [] } })
  const [flat, climbs] = [carpet('flat', 5), carpet('climbs', 6, 7)]
  const block = { name: 'pale_moss_carpet', facts: {}, looks: [flat, climbs] }
  const carrier = { is: flat.is }
  const entry = (name, more = {}) => ({ block: { ...block, name }, looks: [{ look: flat, carrier }, { look: { ...climbs, parts: flat.parts }, carrier }], ...more })
  const newest = jarOf({ flat: SLAB, climbs: [SLAB[0], [16, 16, 16]] })
  const coats = closeUp(newest, [entry('pale_moss_carpet', { fewer: true }), entry('sculk_vein'), { ...entry('resin_clump', { fewer: true }), looks: [flat, climbs].map(look => ({ look, carrier })) }], () => assert.fail('all act as they should'))
  assert.deepEqual(coats.map(({ block, bare }) => [block.name, bare]), [['pale_moss_carpet', [flat]]])
  const { patterns, unders } = dressCoats(new Files(newest, newest, 767), coats)
  assert.deepEqual([patterns.flatMap(states => states.map(([code, ...models]) => [code, models.length > 0])), unders], [[[0, false], [1, true], [1, true]], []])
})

test('who is near what acts otherwise gets the game\'s own block that acts as it should, under a coat that hides it', () => {
  const [low, tall] = [[[0, 0, 0, 16, 1, 16]], [[2, 0, 2, 14, 16, 14]]]
  const is = (key, outline, own) => ({ key, collision: outline, outline, hard: 0.1, light: 0, dims: 0, solid: false, moved: false, replaced: false, ...own })
  const [cane, facts] = [is(1, tall, { collision: [] }), { class: 'Any', sound: 'any' }]
  const jar = jarOf({ low: [[0, 0, 0], [16, 1, 16]], less: [[0, 0, 0], [8, 1, 16]], old: [[0, 0, 0], [16, 1, 16]] })
  const own = { id: 1, block: 'old', props: {}, wet: false, is: is(2, low), facts }
  jar.files.set('blockstates/old.json', { variants: { '': parts('old')[0] } })
  const near = (what, states = [own], covers = {}, lent = cane, along) => {
    const look = { parts: parts('low'), states: [0], wet: false, props: {}, shape: { covers }, is: is(9, low), ...what }
    const find = beneath({ newest: jar, client: jar, chosen: { states: [{ ...own, id: 0, block: 'usual' }, ...states], empty: [], spare: [], free: [] }, protocol: 767, down: [0, 1] })
    const coats = closeUp(jar, [{ block: { name: 'new', facts, looks: [look] }, looks: [{ look, carrier: { is: lent } }] }], (block, look, coat, now) => find(block, look, coat, false, now), along)
    return coats.map(({ unders, bare, close, leaning }) => [unders.get(look), bare.length, close, ...along ? [leaning.get(look)] : []])
  }
  assert.deepEqual(near({}), [[{ as: 1 }, 0, true]])
  // It must be hidden, be just as the block is, and stand where the game puts the block.
  assert.deepEqual([near({ parts: parts('less') }), near({}, [{ ...own, is: is(3, [[0, 0, 0, 16, 2, 16]]) }]), near({ is: is(9, low, { moved: true }) })], [[], [], []])
  // An armor stand goes along with a flower, as far as that is put off its place.
  assert.deepEqual([2, 0].map(by => near({ is: is(9, low, { moved: true }) }, [own], {}, cane, () => by)), [[[{ as: 1 }, 0, true, 2]], []])
  // With a low side it has no such block, and one to stand on is nearer than a cane. Most clicks on one with a tall side would go past it, and what can be stood on already stays.
  const [side, wall] = [10, 16].map(top => is(9, [...low, [0, 1, 0, 1, top, 16]], { collision: low }))
  assert.deepEqual([near({ is: side }), near({ is: wall }), near({ is: side }, [own], {}, is(3, tall, { collision: low }))], [[[{ as: 1 }, 0, true]], [], []])
  // What acts as it should on what it is lent needs nothing.
  assert.deepEqual(near({ is: cane }), [])
  const coat = { block: { name: 'new', facts, looks: [{ parts: parts('low'), states: [0], is: is(9, low) }] }, bare: [], close: true }
  assert.deepEqual([767, 754].map(protocol => dressCoats(new Files(jar, jar, protocol), [{ ...coat, unders: new Map([[coat.block.looks[0], { as: 1 }]]) }]).patterns[0][0][0]), [33, 33])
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
