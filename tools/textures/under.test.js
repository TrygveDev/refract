// What lies under a coat, on made-up blocks: none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { beneath, emptied, setAside } from './under.js'

const SLAB = [[0, 0, 0, 16, 8, 16]]
const POST = [[6, 0, 6, 10, 10, 10]]
const carrier = (id, name, props = {}, is = {}) => ({ id, props, facts: { class: name }, is: { solid: false, ...is } })

test('one state of each kind is kept to lie under coats, and the rest is lent as before', () => {
  const spare = [
    carrier(1, 'SaplingBlock'), carrier(2, 'SaplingBlock'), carrier(3, 'SlabBlock', { type: 'double' }, { solid: true }),
    carrier(4, 'SlabBlock', { type: 'top' }), carrier(5, 'SlabBlock', { type: 'bottom' }), carrier(6, 'NoteBlock'), { ...carrier(7, 'FarmBlock'), only: true }
  ]
  const { spare: left, empty } = setAside(spare)
  assert.deepEqual(empty.map(e => e.carrier.id), [1, 5, 4])
  assert.deepEqual(left.map(c => c.id), [2, 3, 6, 7])
  assert.deepEqual(setAside([]), { spare: [], empty: [] })
})

/** What a block of a newer game is and what it goes as, and what a client has besides: `own` with [name, what it is], and `empty` ones. */
function lying (real, standIn, { own = [], empty = [], block = {}, wet = false } = {}) {
  const is = ({ key = 0, collision = [], outline = POST, hard = 0, light = 0, ...rest }) => ({ key, collision, outline, hard, light, dims: 0, solid: false, moved: false, replaced: false, ...rest })
  const files = new Map()
  const all = [['old', standIn], ...own, ...empty.map((e, i) => [`empty_${i}`, e])].map(([name, { wet = false, kind = name, box = [[6, 0, 6], [10, 10, 10]], ...given }], id) => {
    files.set(`blockstates/${name}.json`, { variants: { '': { model: `block/${name}` } } })
    files.set(`models/block/${name}.json`, { textures: { all: 'block/any' }, elements: [{ from: box[0], to: box[1], faces: { up: { texture: '#all' } } }] })
    return { id, block: name, props: {}, wet, is: is({ key: id, ...given }), facts: { class: kind, sound: 'any' } }
  })
  const client = { files, has: f => files.has(f), json: f => files.get(f) }
  const kept = all.slice(1 + own.length).map(carrier => ({ carrier, bits: 'any' }))
  const chosen = { states: all.slice(0, 1 + own.length), empty: kept, spare: [], free: [] }
  // The newest game has the block itself first, which comes down as the stand-in.
  const down = [0, ...all.map((_, i) => i)]
  const find = beneath({ client, chosen, protocol: 404, down })
  const found = find({ facts: { class: 'New', sound: 'any' }, ...block }, { is: is(real), states: [0], wet }, { form: { id: -1, spots: [], boxes: [] } })
  return found && (found.as === undefined ? found : all[down[found.as]].block)
}

test('a small block lies over one that the pack draws nothing for', () => {
  assert.equal(lying({}, {}, { empty: [{}] }), 'empty_0')
  assert.equal(lying({}, {}), null)
  // The one that is most like the block.
  assert.equal(lying({ collision: SLAB, outline: SLAB }, {}, { empty: [{}, { collision: SLAB, outline: SLAB }] }), 'empty_1')
})

test('what lies under a block is no worse to bump into, to dig and to see by than its stand-in', () => {
  assert.equal(lying({ collision: SLAB }, { collision: SLAB }, { empty: [{}] }), null)
  assert.equal(lying({}, {}, { empty: [{ collision: SLAB }] }), null)
  assert.equal(lying({ hard: 3 }, { hard: 3 }, { empty: [{ hard: 0 }] }), null)
  assert.equal(lying({ hard: 0.2 }, { hard: 3 }, { empty: [{ hard: 0 }] }), 'empty_0')
  assert.equal(lying({ light: 14 }, { light: 14 }, { empty: [{}] }), null)
  assert.equal(lying({ light: 14 }, {}, { empty: [{}] }), 'empty_0')
})

test('what the player clicks still takes the click', () => {
  const button = { block: { facts: { class: 'ButtonBlock', sound: 'any' } } }
  assert.equal(lying({ hard: 0.5 }, { hard: 0.5, kind: 'WoodButtonBlock' }, { ...button, empty: [{}] }), null)
  assert.equal(lying({ hard: 0.5 }, { hard: 0.5, kind: 'WoodButtonBlock' }, { ...button, empty: [{}, { kind: 'LeverBlock' }] }), 'empty_1')
  // Its stand-in doesn't either.
  assert.equal(lying({ hard: 0.5 }, { hard: 0.5 }, { ...button, empty: [{}] }), 'empty_0')
  // One that takes clicks for its own is the last choice under a block that doesn't.
  assert.equal(lying({}, {}, { empty: [{ kind: 'LeverBlock' }, { light: 2 }] }), 'empty_1')
})

test('water is itself what lies under what grows in it', () => {
  const chosen = { states: [{ id: 0, block: 'water', is: {}, facts: {} }], empty: [], spare: [], free: [] }
  const find = beneath({ client: {}, chosen, protocol: 404, down: [0] })
  assert.deepEqual(find({ facts: {} }, { states: [0], wet: true, is: {} }, {}), {})
  assert.equal(find({ facts: {} }, { states: [0], wet: false, is: {} }, {}), null)
})

test('what is drawn as nothing is so once, and only where a coat lies on it', () => {
  const [one, other] = [carrier(1, 'SaplingBlock'), carrier(2, 'SaplingBlock')]
  const unders = [new Map([[{}, { as: 5, carrier: one, bits: 'a' }], [{}, { as: 5, carrier: one, bits: 'a' }]]), new Map([[{}, { as: 9 }], [{}, {}]])]
  const drawn = emptied(unders.map(u => ({ unders: u })))
  assert.deepEqual(drawn.map(d => d.looks[0].carrier), [one])
  assert.deepEqual(drawn[0].looks[0].look.parts, [])
  assert.ok(!drawn.some(d => d.looks[0].carrier === other))
})
