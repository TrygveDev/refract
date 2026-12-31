// What lies under a coat, on made-up blocks: none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { dressBlocks, pairs, stateFile } from './blocks.js'
import { blocks, stateOf, states, statesOf } from './data.js'
import { Files } from './files.js'
import { asides, beneath, emptied, lain, owners, setAside, under, undrawn } from './under.js'
import { oldStrangers, strangers } from './verify.js'

const SLAB = [[0, 0, 0, 16, 8, 16]]
const POST = [[6, 0, 6, 10, 10, 10]]
// A picture of one dot in a color.
const picture = rgb => {
  const part = (type, data) => { const size = Buffer.alloc(4); size.writeUInt32BE(data.length); return Buffer.concat([size, Buffer.from(type), data, Buffer.alloc(4)]) }
  return Buffer.concat([Buffer.alloc(8), part('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])), part('IDAT', deflateSync(Buffer.from([0, ...rgb]))), part('IEND', Buffer.alloc(0))])
}
const carrier = (id, name, props = {}, is = {}) => ({ id, props, facts: { class: name }, is: { solid: false, ...is } })

test('only the eighth layer of snow is lent to mud, and the real pile keeps its height up close', () => {
  const snow = [1, 7, 8].map(id => ({ ...carrier(id, 'SnowLayerBlock', { layers: String(id) }), block: 'snow' }))
  snow.push({ ...carrier(9, 'Block'), block: 'snow_block' })
  const lent = protocol => setAside([], snow, id => id + 100, protocol).empty
  assert.deepEqual([lent(47), lent(477)], [[], []])
  for (const protocol of [107, 340, 393, 404]) {
    const empty = lent(protocol)
    assert.equal(empty.length, 1)
    const [{ carrier: full, of }] = empty
    assert.ok(of.test('mud') && !of.test('packed_mud'))
    assert.equal(full.turns, true)
    assert.equal(full.to ?? full.twins.get(8), 9)
    const real = id => under(empty, { name: 'snow' }, { states: [id] })
    assert.equal(real(107), null)
    assert.deepEqual(real(108), { as: 108 })
  }
})

test('one state of each kind is kept to lie under coats, and the rest is lent as before', () => {
  const spare = [
    carrier(1, 'SaplingBlock'), carrier(2, 'SaplingBlock'), carrier(3, 'SlabBlock', { type: 'double' }, { solid: true }),
    carrier(4, 'SlabBlock', { type: 'top' }), carrier(5, 'SlabBlock', { type: 'bottom' }), carrier(6, 'NoteBlock'), { ...carrier(7, 'FarmBlock'), only: true }
  ]
  const { spare: left, empty } = setAside(spare)
  assert.deepEqual(empty.map(e => e.carrier.id), [1, 5, 4])
  assert.deepEqual(left.map(c => c.id), [2, 3, 6, 7])
  assert.deepEqual(setAside([]), { spare: [], empty: [] })
  // From 1.19.4 on nothing lies over a sapling, so it is lent like any other.
  assert.deepEqual([761, 762].map(protocol => setAside(spare, [], undefined, protocol).empty.map(e => e.carrier.id)), [[1, 5, 4], [5, 4]])
  assert.deepEqual(setAside(spare, [], undefined, 762).spare.map(c => c.id), [1, 2, 3, 6, 7])
  // A cactus lies under decorated pots up to 1.19.3, and is lent from there on.
  assert.deepEqual([757, 761, 762].map(protocol => setAside([carrier(1, 'CactusBlock'), carrier(2, 'CactusBlock')], [], undefined, protocol).empty.map(e => e.carrier.id)), [[1], [1], []])
  // A campfire needs a dry one, and one under water a wet one.
  const low = (id, wet) => ({ ...carrier(id, 'SlabBlock', { type: 'bottom' }), wet })
  assert.deepEqual(setAside([low(1, true), low(2, true), low(3, false), low(4, false)]).empty.map(e => e.carrier.id), [3, 1])
})

test('a vine that hangs on nothing lies under what is climbed, up to 1.12.2', () => {
  const vine = (id, props, line = `vine#${id}`) => ({ ...carrier(id, 'VineBlock', { north: 'false', east: 'false', south: 'false', west: 'false', up: 'false', ...props }), block: 'vine', line })
  const all = [undefined, { ...carrier(1, 'Block'), line: 'stone' }, vine(2, { north: 'true' }), vine(3, {}), vine(4, { up: 'true' }), vine(5, { north: 'true', south: 'true', east: 'true', west: 'true' })]
  const { spare, empty: [{ carrier: loose, restore }, ...more] } = setAside([], all, id => id + 100)
  assert.deepEqual([spare, loose.id, loose.as, restore, more], [[], 3, 103, true, []])
  const down = new Map([[103, 3], [104, 3]])
  const blank = [{ looks: [{ look: { states: [] }, carrier: loose }] }]
  assert.deepEqual(pairs({ shown: [], doubles: [] }, down, [], blank), [[103, 105]])
  assert.deepEqual(setAside([], [vine(3, {}, null)]).empty, [])
})

test('a rod that hangs down and was struck lies under icicles, up to where there are rods with wax', () => {
  const rod = (id, powered, waterlogged = 'false', facing = 'down') => ({ ...carrier(id, 'LightningRodBlock', { facing, powered, waterlogged }), block: 'lightning_rod', wet: waterlogged === 'true' })
  const all = [rod(0, 'true', 'false', 'up'), rod(1, 'true', 'true'), rod(2, 'false', 'true'), rod(3, 'true'), rod(4, 'false')]
  const set = states => setAside([], states, id => id + 100).empty.map(({ carrier: c, bits }) => [c.id, c.to, c.as, !!c.wet, bits])
  assert.deepEqual(set(all), [[3, 4, 103, false, 'block/icicle_side'], [1, 2, 101, true, 'block/icicle_side']])
  assert.deepEqual(set([...all, { ...carrier(5, 'LightningRodBlock'), block: 'waxed_lightning_rod' }]), [])
})

test('two plants of chorus lie under an icicle from 1.17 to 1.21.8, and a real one keeps its value under a coat of its own', () => {
  const plant = (id, ...sides) => ({ ...carrier(id, 'ChorusPlantBlock', Object.fromEntries(['north', 'east', 'south', 'west', 'up', 'down'].map(side => [side, String(sides.includes(side))]))), block: 'chorus_plant' })
  const all = [plant(0, 'up', 'down'), plant(1, 'up'), plant(2), plant(3, 'up', 'east'), plant(4, 'down')]
  const set = (protocol, of = all) => setAside([], of, id => id + 100, protocol).empty.map(({ carrier: c, bits, piece, restore }) => [c.id, c.to, c.as, bits, piece, restore])
  const both = [[1, 0, 101, 'block/icicle_side', 'middle', true], [2, 4, 102, 'block/icicle_side', 'frustum', true]]
  assert.deepEqual([754, 755, 772].map(protocol => set(protocol)), [[], both, both])
  assert.deepEqual(set(772, all.slice(1)), both.slice(1))
})

test('a skull with a signal lies under a heavy core, for the games that know of one and have no core', () => {
  const skull = (id, powered, rotation = '0', block = 'wither_skeleton_skull') => ({ ...carrier(id, 'WitherSkullBlock', { rotation, ...powered && { powered } }), block, is: { key: 1, collision: [], outline: [] } })
  const all = [skull(0, 'true', '1'), skull(1, 'true'), skull(2, 'false'), skull(3, 'true', '0', 'skeleton_skull')]
  const lent = states => setAside([], states, id => id + 100).empty
  assert.deepEqual(lent(all).map(({ carrier: c, bits }) => [c.id, c.to, c.as, bits]), [[1, 2, 101, 'block/heavy_core']])
  assert.deepEqual([lent([...all, { ...carrier(4, 'HeavyCoreBlock'), block: 'heavy_core' }]), lent([skull(0)])], [[], []])
  // No skull stands in water, so a core there has the same under it. A real one goes as one without a signal, and needs no coat.
  const find = beneath({ client: {}, chosen: { states: [undefined], empty: lent(all), spare: [], free: [] }, protocol: 765, down: [0] })
  for (const wet of [false, true]) {
    const { as, bits, own, meant, skull } = find({ name: 'heavy_core', facts: { class: 'New' } }, { is: {}, states: [0], wet, props: {} }, {})
    assert.deepEqual([as, bits, own, meant, skull], [101, 'block/heavy_core', true, true, true])
  }
  assert.deepEqual([owners(lent(all)), under(lent(all), { name: 'wither_skeleton_skull' }, { states: [101] })], [[], null])
  // Before 1.20.2 a skull knows of no signal, and it is a real one.
  const real = [undefined, skull(1), skull(2, undefined, '0', 'skeleton_skull')]
  const older = beneath({ client: { has: () => false }, chosen: { states: real, empty: lent(real), spare: [], free: [] }, protocol: 763, down: [0, 1, 2] })
  assert.deepEqual(older({ name: 'heavy_core', facts: { class: 'New' } }, { is: {}, states: [0], wet: true, props: {} }, {}), { as: 1, skull: true })
})

test('a thin block hangs over another thin one, though the player bumps into it a little beside', () => {
  const [icicle, rod] = [{ collision: [[4, 0, 4, 12, 11, 12]], outline: [[4, 0, 4, 12, 11, 12]] }, { collision: [[6, 0, 6, 10, 16, 10]], outline: [[6, 0, 6, 10, 16, 10]] }]
  const cube = { collision: [[0, 0, 0, 16, 16, 16]], outline: [[0, 0, 0, 16, 16, 16]] }
  assert.equal(lying(icicle, icicle, { empty: [rod] }), 'empty_0')
  assert.equal(lying(icicle, icicle, { empty: [cube] }), null)
})

test('up to 1.9.4 a structure void is the tripwire that is drawn as nothing', () => {
  const wire = { carrier: { id: 3, by: 'wire' }, bits: 'block/redstone_dust_overlay' }
  const block = { name: 'structure_void', looks: [{ states: [17661], parts: [{ model: 'string' }], props: {} }] }
  const [one, ...more] = undrawn({ left: [{ block: { name: 'air', looks: [] } }, { block, why: 'none' }], empty: [{ carrier: { id: 1 } }, wire] })
  assert.deepEqual([one.block, one.looks, more], [block, [{ look: { states: [17661], parts: [], props: {}, bits: wire.bits }, carrier: wire.carrier, how: 'whole' }], []])
  // From 1.10 on the game has one itself, and 1.8 lends no tripwire.
  assert.deepEqual([undrawn({ left: [], empty: [wire] }), undrawn({ left: [{ block }], empty: [] })], [[], []])
})

test('an icicle breaks as ice, over one of its own if what is lent breaks as planks', () => {
  const none = { north: 0n, south: 0n, west: 0n, east: 0n, up: 0n, down: 0n }
  const leaves = (id, block, more = {}) => ({ id, block, props: {}, line: block, wet: false, facts: { class: 'LeavesBlock', sound: 'grass' }, is: { key: 1, collision: [], outline: POST, hard: 0, light: 0, dims: 0, solid: false }, ...more })
  const under = (name, free, bits = 'block/oak_planks') => {
    const standIn = { ...leaves(0, 'glass'), is: { ...leaves(0).is, key: 0, solid: true } }
    const lies = beneath({ client: { has: () => false }, chosen: { states: [standIn], empty: [{ carrier: leaves(1, 'oak_leaves'), bits }], spare: [], free }, protocol: 404, down: [0, 0, 1, 2, 3, 4] })
    const one = lies({ name, facts: { class: 'New', sound: 'any' } }, { is: standIn.is, states: [1], wet: false, shape: { covers: none } }, { form: { id: -1, spots: [], boxes: [] } })
    return one && [one.carrier.id, one.as, one.bits, ...one.own ? ['own'] : []]
  }
  const free = [leaves(2, 'oak_leaves'), leaves(3, 'birch_leaves', { wet: true }), leaves(4, 'birch_leaves')]
  assert.deepEqual(under('icicle', free), [4, 5, 'block/icicle_side', 'own'])
  // What is ice already stays, and nothing else gets one.
  assert.deepEqual(under('icicle', free, 'block/icicle_side'), [1, 2, 'block/icicle_side', 'own'])
  assert.deepEqual(under('other', free), [1, 2, 'block/oak_planks'])
  // Not over leaves the game colors, as ice would be green. An azalea's have no color, and cherry leaves would let their petals fall.
  const colored = free.map(c => ({ ...c, facts: { ...c.facts, tinted: true } }))
  const other = (id, block, name) => leaves(id, block, { facts: { class: name, sound: block } })
  assert.equal(under('icicle', colored), null)
  assert.deepEqual(under('icicle', [...colored.slice(0, 2), other(3, 'cherry_leaves', 'CherryLeavesBlock'), other(4, 'azalea_leaves', 'LeavesBlock')]), [4, 5, 'block/icicle_side', 'own'])
  // Rather nothing than dust of wood.
  assert.equal(under('icicle', free.slice(0, 2)), null)
})

test('a vine on all four sides and the ceiling keeps its ceiling up close on 1.13 to 1.13.2', () => {
  const vine = (id, up, sides = 'true') => ({ ...carrier(id, 'VineBlock', { north: sides, east: 'true', south: 'true', west: 'true', up }), block: 'vine' })
  const all = [undefined, vine(1, 'false'), vine(2, 'true', 'false'), vine(3, 'true')]
  const [{ carrier: lent }, ...more] = setAside([], all, id => id + 100).empty
  assert.deepEqual([lent.id, lent.as, lent.to, more], [3, 103, 1, []])
  for (const protocol of [393, 401, 404, 477, 578]) {
    const empty = setAside([], all, id => id + 100, protocol).empty
    const near = id => under(empty, { name: 'vine' }, { states: [id] })?.carrier
    assert.equal(near(101), undefined)
    assert.deepEqual(near(103) && [near(103).id, near(103).turns], protocol < 477 ? [3, true] : undefined)
  }
  assert.deepEqual(setAside([], [...all, { ...carrier(4, 'WeepingVinesBlock'), block: 'weeping_vines' }]).empty, [])
})

test('bamboo that has grown out is lent while a game has no dripstone, and a real one goes as one that grows', () => {
  const bamboo = (id, leaves, stage, age = '0') => ({ ...carrier(id, 'BambooBlock', { age, leaves, stage }), block: 'bamboo' })
  const all = [undefined, bamboo(1, 'none', '0'), bamboo(2, 'none', '1'), bamboo(3, 'small', '1'), bamboo(4, 'large', '0'), bamboo(5, 'large', '1', '1'), bamboo(6, 'large', '1')]
  const lent = setAside([], all, id => id + 100).empty.map(({ carrier: c }) => [c.id, c.as, c.to])
  assert.deepEqual(lent, [[2, 102, 1], [6, 106, 4]])
  assert.deepEqual(setAside([], [...all, { ...carrier(7, 'PointedDripstoneBlock'), block: 'pointed_dripstone' }]).empty, [])
})

test('a wall and a pane that stand alone are lent while a game has nothing else as thin, and a real one goes as another', () => {
  const sides = (value, more) => ({ north: value, east: value, south: value, west: value, ...more })
  const wall = (id, block, wet, props = sides('false', { up: 'true' })) => ({ ...carrier(id, 'WallBlock', props), block, wet })
  const pane = (id, block, wet, props = sides('false')) => ({ ...carrier(id, 'StainedGlassPaneBlock', props), block, wet })
  const all = [
    undefined, wall(1, 'red_nether_brick_wall', false, sides('true', { up: 'true' })), wall(2, 'red_nether_brick_wall', false, sides('none', { up: 'false' })), wall(3, 'red_nether_brick_wall', false),
    wall(4, 'red_nether_brick_wall', true), wall(5, 'nether_brick_wall', false), wall(6, 'nether_brick_wall', true), wall(7, 'red_sandstone_wall', false), wall(8, 'red_sandstone_wall', true),
    wall(9, 'granite_wall', false), wall(10, 'granite_wall', true, sides('none', { up: 'true' })), pane(11, 'magenta_stained_glass_pane', false), pane(12, 'purple_stained_glass_pane', false),
    pane(13, 'brown_stained_glass_pane', false), pane(14, 'gray_stained_glass_pane', false)
  ]
  const lent = protocol => setAside([], all, id => id + 100, protocol).empty
  const said = protocol => lent(protocol).map(({ carrier: c, of }) => [c.id, c.to, c.as, of.source])
  const [icicles, spike, iron, copper] = [[[3, 5, 103, '^icicle$'], [4, 6, 104, '^icicle$']], [[8, 10, 108, '^sulfur_spike$']], [[13, 14, 113, '^iron_chain$']], [[11, 12, 111, 'copper_chain$']]]
  // A chain is a block of the game's own from 1.16 on, and copper goes as one that hangs until 1.16.2 has those that lie. From 1.17 on there are rods.
  assert.deepEqual([404, 578, 736, 754, 755].map(said), [[...iron, ...copper], [...icicles, ...spike, ...iron, ...copper], [...icicles, ...spike, ...copper], [...icicles, ...spike], []])
  assert.ok(lent(754).every(e => e.carrier.turns && e.carrier.by === 'alone'))
  // A real one lies over itself, as it isn't drawn, and nothing else of its block does.
  const real = (name, ...states) => under(lent(754), { name }, { states })?.as
  assert.deepEqual([real('red_nether_brick_wall', 103), real('red_nether_brick_wall', 101), real('nether_brick_wall', 103), real('red_sandstone_wall', 107, 108)], [103, undefined, undefined, 108])
})

test('on 1.13 all spikes share the post of one wall, and a grindstone lies over an anvil that lies the same way', () => {
  const alone = { north: 'false', east: 'false', south: 'false', west: 'false', up: 'true' }
  const wall = (id, block, wet) => ({ ...carrier(id, 'WallBlock', alone), block, wet })
  const anvil = (id, facing, block = 'damaged_anvil') => ({ ...carrier(id, 'AnvilBlock', { facing }), block, wet: false })
  const all = [undefined, wall(1, 'cobblestone_wall', false), wall(2, 'cobblestone_wall', true), wall(3, 'mossy_cobblestone_wall', false), wall(4, 'mossy_cobblestone_wall', true),
    anvil(5, 'north'), anvil(6, 'south'), anvil(7, 'west'), anvil(8, 'east'), anvil(9, 'north', 'anvil')]
  const { empty } = setAside([], all, id => id + 100, 404)
  assert.deepEqual(empty.map(({ carrier: c }) => [c.id, c.to, c.as]).sort(), [[3, 1, 103], [4, 2, 104], [5, 6, 105], [7, 8, 107]])
  // A real one lies over itself, and the one turned round, which goes as ever, does not.
  assert.deepEqual([105, 106, 107, 108].map(id => under(empty, { name: 'damaged_anvil' }, { states: [id] })?.as), [105, undefined, 107, undefined])
  const find = beneath({ client: { has: () => false }, chosen: { states: all, empty, spare: [], free: [] }, protocol: 404, down: all.map((_, id) => id) })
  const lies = (name, props, wet = false) => { const one = find({ name, facts: { class: 'New', sound: 'any' } }, { is: all[1].is, states: [1], wet, props }, { form: { id: -1, spots: [], boxes: [] } }); return [one.as, one.own] }
  // What flies off that post is dripstone.
  assert.deepEqual(['icicle', 'pointed_dripstone', 'sulfur_spike'].flatMap(name => [lies(name, {}), lies(name, {}, true)]), [[103, false], [104, false], [103, true], [104, true], [103, false], [104, false]])
  assert.deepEqual(['north', 'south', 'west', 'east'].map(facing => lies('grindstone', { facing, face: 'wall' })), [[105, true], [105, true], [107, true], [107, true]])
  // From 1.14 on the game has a grindstone.
  assert.deepEqual(setAside([], [...all, { ...anvil(10, 'north', 'grindstone') }], id => id + 100, 477).empty, [])
})

test('a real one of what is lent has a coat for the state that is, and for no other', () => {
  const block = blocks.get('red_nether_brick_wall')
  const [wet, dry] = ['true', 'false'].map(waterlogged => [...states(block)].find(([, p]) => p.waterlogged === waterlogged && p.up === 'true' && ['north', 'east', 'south', 'west'].every(side => p[side] === 'none'))[0])
  const part = side => ({ when: { [side]: 'low' }, apply: { model: `block/${side}` } })
  const jar = { json: file => file.startsWith('blockstates/') ? { multipart: [{ when: { up: 'true' }, apply: { model: 'block/post' } }, part('north'), part('east')] } : { textures: {}, elements: [] }, has: () => true }
  const facts = new Map([[block.name, { class: 'WallBlock', at: () => ({ key: 1, collision: [], outline: [] }) }]])
  const lent = [dry, wet].map(as => ({ carrier: { block: block.name, as }, bits: 'any', of: /^icicle$/ }))
  const found = owners([{ carrier: { block: 'other' }, bits: 'any' }, ...lent], jar, facts)
  assert.deepEqual(found.map(({ block: b }) => [b.name, b.looks.map(l => [l.states, l.wet, l.parts.map(p => p.model)])]), [[block.name, [[[dry], false, ['block/post']]]], [block.name, [[[wet], true, ['block/post']]]]])
})

test('real ones that go as the same state are all drawn as the first of them', () => {
  // A lever that is on leans to the other side when it faces the other way, and a game before 1.13 has one state for both.
  const [west, east] = ['west', 'east'].map(facing => statesOf('lever', { face: 'floor', facing, powered: 'true' })[0][0])
  const turns = { north: 0, east: 90, south: 180, west: 270 }
  const variants = Object.fromEntries([...states(blocks.get('lever'))].map(([, { face, facing, powered }]) => [`face=${face},facing=${facing},powered=${powered}`, { model: `block/lever_${face}_${powered}`, y: turns[facing] }]))
  const jar = { json: file => file.startsWith('blockstates/') ? { variants } : { textures: {}, elements: [] }, has: () => true }
  const facts = new Map([['lever', { class: 'LeverBlock', at: () => ({ key: 1, collision: [], outline: [] }) }]])
  const [{ block }] = owners([{ carrier: { block: 'lever', as: west, reals: [west, east] }, bits: 'any', of: /_button$/ }], jar, facts)
  assert.deepEqual(block.looks.map(l => [l.states, l.parts.map(p => [p.model, p.y])]), [[[west, east], [['block/lever_floor_true', 270]]]])
})

test('the two azaleas share the dry top slab on 1.9 to 1.13.2', () => {
  const slab = (id, type, wet) => ({ ...carrier(id, 'SlabBlock', { type }), block: 'petrified_oak_slab', wet })
  const states = [slab(0, 'top', true), slab(1, 'bottom', false), slab(2, 'top', false)]
  const { empty } = setAside(states)
  for (const protocol of [107, 108, 109, 110, 210, 315, 316, 335, 338, 340, 393, 401, 404]) {
    const find = beneath({ client: {}, chosen: { states, empty, spare: [], free: [] }, protocol, down: [0, 1, 1, 2] })
    for (const name of ['azalea', 'flowering_azalea']) {
      const one = find({ name }, {}, null)
      assert.deepEqual([one.as, one.carrier.id, one.bits], [3, 2, 'block/moss_block'])
    }
  }
})

test('what is lent for one block lies under that and no other', () => {
  const post = { collision: [[4, 0, 4, 12, 24, 12]], outline: [[4, 0, 4, 12, 16, 12]] }
  const all = [post, post].map((is, id) => ({ id, block: `wall_${id}`, props: {}, wet: false, facts: { class: 'WallBlock', sound: 'any' }, is: { key: id, hard: 0, light: 0, dims: 0, solid: false, ...is } }))
  const chosen = { states: all, empty: [{ carrier: { ...all[1], as: 9 }, bits: 'block/ice', of: /^icicle$/ }, { carrier: { ...all[1], as: 8 }, bits: 'block/chain', of: /_chain$/, axis: 'y' }], spare: [], free: [] }
  const find = beneath({ client: { has: () => false }, chosen, protocol: 404, down: [0, 0, 1] })
  const none = { north: 0n, south: 0n, west: 0n, east: 0n, up: 0n, down: 0n }
  const under = (name, wet, axis) => find({ name, facts: { class: 'New', sound: 'any' } }, { is: all[0].is, states: [0], wet, props: { axis }, shape: { covers: none } }, { form: { id: -1, spots: [], boxes: [] } })
  const found = under('icicle', false)
  assert.deepEqual([found.as, found.carrier.id, found.bits, found.own, found.meant], [9, 1, 'block/ice', true, true])
  assert.ok(!under('icicle', true)?.meant)
  assert.equal(under('other', false), null)
  assert.deepEqual([under('iron_chain', false, 'y').as, under('iron_chain', false, 'x')], [8, null])
})

test('a plant of chorus with two arms is lent for a chain that lies, up to 1.16.1', () => {
  const plant = (id, ...sides) => ({ ...carrier(id, 'ChorusPlantBlock', Object.fromEntries(['north', 'east', 'south', 'west', 'up', 'down'].map(side => [side, String(sides.includes(side))]))), block: 'chorus_plant' })
  const all = [plant(0), plant(1, 'east', 'west', 'down'), plant(2, 'north', 'south', 'down'), plant(3, 'north', 'south'), plant(4, 'east', 'west', 'up'), plant(5, 'east', 'west'), plant(6, 'east')]
  const lent = protocol => setAside([], all, id => id + 100, protocol).empty
  const said = protocol => lent(protocol).map(({ carrier: c, axis }) => [axis, c.id, c.to, c.as, c.turns])
  assert.deepEqual([340, 393, 736, 751].map(said), [[], ...[0, 0].map(() => [['x', 5, 1, 105, true], ['z', 3, 2, 103, true]]), []])
  assert.ok(['iron_chain', 'waxed_oxidized_copper_chain'].every(name => lent(404)[0].of.test(name)))
  const real = (protocol, id) => under(lent(protocol), { name: 'chorus_plant' }, { states: [id] })
  for (const protocol of [393, 401, 404]) {
    assert.deepEqual([101, 102, 103, 105].map(id => real(protocol, id)?.carrier.id), [undefined, undefined, 3, 5])
  }
  assert.deepEqual([owners(lent(477)), real(477, 105)], [[], null])
})

// What 1.9 to 1.12.2 have of what is lent there by name, with their numbers for the states.
const oldOnes = () => {
  const sides = value => Object.fromEntries(['north', 'east', 'south', 'west', 'up', 'down'].map(side => [side, value]))
  const lever = (id, line, face, powered) => ({ ...carrier(id, 'LeverBlock', { face, facing: 'west', powered }), block: 'lever', line: `lever#facing=${line},powered=${powered}` })
  const wire = (id, powered) => ({ ...carrier(id, 'TripWireBlock', { attached: 'true', disarmed: 'false', powered, ...sides('false') }), block: 'tripwire', line: 'tripwire#attached=true,east=false,north=false,south=false,west=false' })
  return [
    undefined,
    { ...carrier(1, 'WallBlock', sides('false')), block: 'cobblestone_wall', line: 'cobblestone_wall#up=false', placed: true }, { ...carrier(2, 'WallBlock', sides('false')), block: 'mossy_cobblestone_wall', line: 'mossy_cobblestone_wall#up=false', placed: true },
    { ...carrier(3, 'ChorusPlantBlock', sides('false')), block: 'chorus_plant', line: 'chorus_plant#up=false' }, wire(4, 'false'), wire(5, 'true'),
    lever(6, 'up_x', 'floor', 'false'), lever(7, 'up_x', 'floor', 'true'), lever(8, 'down_x', 'ceiling', 'false'), lever(9, 'down_x', 'ceiling', 'true'), lever(10, 'up_z', 'floor', 'true'),
    ...['gray', 'brown'].map((color, i) => ({ ...carrier(11 + i, 'StainedGlassPaneBlock', sides('false')), block: `${color}_stained_glass_pane`, line: `${color}_stained_glass_pane#east=false`, placed: true }))
  ].map(s => s && { ...s, wet: false, is: { ...s.is, collision: [], outline: [], hard: 1, light: 0, dims: 0 } })
}

test('from 1.9 to 1.12.2 a mossy wall, a pane of brown glass, a plant of chorus, a wire and two levers are lent by name, and a real one goes as its twin', () => {
  const all = oldOnes()
  const lent = protocol => setAside([], all, id => id + 100, protocol).empty
  assert.deepEqual([47, 393].map(lent), [[], []])
  for (const protocol of [107, 340]) assert.deepEqual(lent(protocol).map(({ carrier: c }) => [c.id, c.by, [...c.twins], c.ids]), [[2, 'wall', [[2, 1]], [2]], [12, 'pane', [[12, 11]], [12]], [3, 'alone', [], []], [5, 'wire', [[5, 4]], [5]], [7, 'lever', [[7, 6]], [7]], [9, 'lever', [[9, 8]], [9]]])
  const { empty } = setAside([], all, id => id + 100, 340)
  // What is not joined to anything is one state in 26.4.
  const { carrier: plant } = empty.find(e => e.carrier.by === 'alone')
  assert.deepEqual([stateOf(plant.as)[0], new Set(Object.values(stateOf(plant.as)[1]))], ['chorus_plant', new Set(['false'])])
  const find = beneath({ client: { has: () => false }, chosen: { states: all, empty, spare: [], free: [] }, protocol: 340, down: all.map((_, id) => id) })
  const lies = (name, props = {}, wet = false) => find({ name, facts: { class: 'New', sound: 'any' } }, { is: all[1].is, states: [1], wet, props }, { form: { id: -1, spots: [], boxes: [] } })
  // In water too: these games have none in a block.
  for (const wet of [false, true]) {
    assert.deepEqual(['iron_chain', 'waxed_oxidized_copper_chain', 'icicle', 'pointed_dripstone', 'sulfur_spike', 'conduit'].map(name => lies(name, {}, wet).as), [112, 112, 102, 102, 102, plant.as])
  }
  assert.equal(lies('soul_fire').as, 105)
  const button = (face, facing) => lies('stone_button', { face, facing })?.as
  assert.deepEqual([['floor', 'east'], ['floor', 'west'], ['ceiling', 'east'], ['ceiling', 'west']].map(way => button(...way)), [107, 107, 109, 109])
  // The game has buttons of its own for the other ways, and nothing is lent for those.
  assert.deepEqual(empty.filter(e => e.face).map(({ face, ways }) => [face, ways]), [['floor', ['east', 'west']], ['ceiling', ['east', 'west']]])
  // A real wall has a coat whichever way it is joined, a lever and a plant in the one state that is lent, and a wire needs none.
  const real = (name, ...states) => under(empty, { name }, { states })?.as
  assert.deepEqual([1, 112].map(state => real('brown_stained_glass_pane', state)), [112, 112])
  assert.deepEqual([real('mossy_cobblestone_wall', 1), real('mossy_cobblestone_wall', 102), real('chorus_plant', plant.as), real('chorus_plant', 1), real('tripwire', 105)], [102, 102, plant.as, undefined, undefined])
  // These games know a lever on the floor or under a ceiling by its axis alone, so one that faces east goes as one that faces west, and either is the lent one when it is on.
  const lever = (face, facing, powered) => real('lever', statesOf('lever', { face, facing, powered })[0][0])
  for (const [face, as] of [['floor', 107], ['ceiling', 109]]) {
    assert.deepEqual([['east', 'true'], ['west', 'true'], ['north', 'true'], ['east', 'false'], ['west', 'false']].map(how => lever(face, ...how)), [as, as, undefined, undefined, undefined])
  }
})

test('up to 1.12.2 a wall is drawn as nothing whatever it is joined to, and so is a wire with a signal, but not one without', () => {
  const { empty } = setAside([], oldOnes(), id => id + 100, 340)
  const own = {
    'blockstates/mossy_cobblestone_wall.json': { multipart: [{ when: { up: 'true' }, apply: { model: 'post' } }] },
    'blockstates/tripwire.json': { variants: Object.fromEntries(['true', 'false'].flatMap(attached => Array.from({ length: 16 }, (_, n) => [`attached=${attached},${['east', 'north', 'south', 'west'].map((side, i) => `${side}=${!!(n >> i & 1)}`).join()}`, { model: `wire_${attached}_${n}` }]))) }
  }
  const files = { client: { json: file => own[file] } }
  const file = (by, look) => { const { carrier: c } = empty.find(e => e.carrier.by === by); return stateFile(files, c.block, new Map([[c, [{ model: `minecraft:block/${look}` }]]])) }
  for (const by of ['wall', 'pane']) assert.deepEqual(file(by, 'nothing'), { multipart: [{ apply: { model: 'minecraft:nothing' } }] })
  const { variants, multipart } = file('wire', 'nothing')
  // Those that are not held at both ends are as ever.
  assert.deepEqual(Object.keys(variants).map(v => v.split(',')[0]), Array(16).fill('attached=false'))
  const asks = (when, state) => when.OR ? when.OR.some(one => asks(one, state)) : Object.entries(when).every(([key, v]) => v.split('|').includes(state[key]))
  const drawn = state => multipart.filter(({ when }) => asks(when, state)).map(({ apply }) => apply.model)
  for (let n = 0; n < 16; n++) {
    const joined = Object.fromEntries(['east', 'north', 'south', 'west'].map((side, i) => [side, String(!!(n >> i & 1))]))
    assert.deepEqual([['false', 'true'], ['false', 'false'], ['true', 'true'], ['true', 'false']].map(([disarmed, powered]) => drawn({ attached: 'true', disarmed, powered, ...joined })), [['minecraft:nothing'], ...Array(3).fill([`wire_true_${n}`])])
  }
})

test('a chain of iron that lies is laid over where the game has only one that hangs', () => {
  const jar = { json: file => file.startsWith('blockstates/') ? { variants: { '': { model: 'block/chain' } } } : { textures: {}, elements: [] }, has: () => true }
  const facts = new Map([['iron_chain', { class: 'ChainBlock', at: n => ({ key: n >> 1, collision: [], outline: [] }) }]])
  const at = protocol => lain(jar, facts, protocol).map(({ block }) => [block.name, block.looks.flatMap(l => l.states).map(id => new Map(states(blocks.get('iron_chain'))).get(id))])
  assert.deepEqual([578, 736, 751].map(at), [[], ['x', 'z'].map(axis => ['iron_chain', [{ axis, waterlogged: 'false' }]]), []])
})

/** What a block of a newer game is and what it goes as, and what a client has besides: `own` with [name, what it is], and `empty` ones. */
function lying (real, standIn, { own = [], empty = [], block = {}, wet = false, spots = [], open = false } = {}) {
  const is = ({ key = 0, collision = [], outline = POST, hard = 0, light = 0, ...rest }) => ({ key, collision, outline, hard, light, dims: 0, solid: false, moved: false, replaced: false, ...rest })
  const files = new Map()
  const all = [['old', standIn], ...own, ...empty.map((e, i) => [`empty_${i}`, e])].map(([name, { wet = false, kind = name, box = [[6, 0, 6], [10, 10, 10]], ...given }], id) => {
    files.set(`blockstates/${name}.json`, { variants: { '': { model: `block/${name}` } } })
    files.set(`models/block/${name}.json`, { textures: { all: 'block/any' }, elements: [{ from: box[0], to: box[1], faces: { up: { texture: '#all' } } }] })
    return { id, block: name, props: {}, wet, is: is({ key: id, ...given }), facts: { class: kind, sound: 'any' } }
  })
  const client = { files, has: f => files.has(f), json: f => files.get(f) }
  const kept = all.slice(1 + own.length).map(carrier => ({ carrier, bits: 'any', floor: carrier.is.floor }))
  const chosen = { states: all.slice(0, 1 + own.length), empty: kept, spare: [], free: [] }
  // The newest game has the block itself first, which comes down as the stand-in.
  const down = [0, ...all.map((_, i) => i)]
  const find = beneath({ client, chosen, protocol: 404, down })
  const found = find({ facts: { class: 'New', sound: 'any' }, ...block }, { is: is(real), states: [0], wet, shape: { covers: { north: 0n, south: 0n, west: 0n, east: 0n, up: 0n, down: 0n } } }, { form: { id: -1, spots, boxes: [] } }, open)
  return found && (found.as === undefined ? found : all[down[found.as]].block)
}

test('a chest whose lid is up lies over what is nearest of all that is not drawn, dry or in water as it is', () => {
  const [chest, cube, tall] = [[1, 14, 15], [0, 16, 16], [1, 15, 15]].map(([from, up, to]) => [[from, 0, from, to, up, to]])
  const real = { collision: chest, outline: chest }
  const empty = [cube, tall].map(box => ({ collision: box, outline: box }))
  const facts = { class: 'CopperChestBlock', sound: 'any' }
  assert.equal(lying(real, { ...real, kind: 'ChestBlock' }, { empty, block: { facts }, open: true }), 'empty_1')
  // Neither would do for one that is always there: they are larger, and take no click.
  assert.equal(lying(real, { ...real, kind: 'ChestBlock' }, { empty, block: { facts } }), null)
  assert.equal(lying(real, { ...real, kind: 'ChestBlock' }, { empty: [{ ...empty[1], wet: true }, empty[0]], block: { facts }, open: true }), 'empty_1')
  assert.equal(lying(real, { ...real, kind: 'ChestBlock' }, { own: [['other', real]], block: { facts }, open: true }), null)
})

test('a shelf lies over a trapdoor that is lent, and so is what a click makes of it', () => {
  const door = (id, block, open, more = {}, sound = 'wood') => ({ id, block, props: { facing: 'north', half: 'bottom', waterlogged: 'false', powered: 'true', open, ...more }, facts: { class: 'TrapDoorBlock', sound }, is: {}, only: true })
  // One that is lent whichever way it faces, dry and wet, open and shut. The first two face north and are dry.
  const pair = (first, half, sound) => ['north', 'south', 'west', 'east'].flatMap(facing => ['false', 'true'].flatMap(waterlogged => ['true', 'false'].map(open => ({ facing, waterlogged, open, half }))))
    .map(({ open, ...more }, i) => door(first + i, 'birch_trapdoor', open, more, sound))
  const usual = door(0, 'oak_trapdoor', 'true', { powered: 'false' })
  const outline = [[0, 0, 13, 16, 16, 16], [0, 0, 11, 16, 4, 13]]
  const planks = { oak: [160, 130, 80], birch: [190, 175, 120], poplar: [200, 190, 130], spruce: [145, 115, 70] }
  const newest = { has: () => true, read: name => picture(planks[name.match(/block\/(\w+)_planks/)[1]]) }
  const lie = (free, names = ['oak_shelf'], protocol = 772) => {
    const left = names.map(name => ({ block: { name, facts: { class: 'ShelfBlock' }, looks: [{ is: { outline }, states: [1] }] } }))
    const lies = beneath({ newest, client: {}, chosen: { states: [usual], empty: [], spare: [], free, left: [...new Map(left.map(l => [l.block.name, l])).values()] }, protocol, down: [0, 0, ...Array.from({ length: 32 }, (_, i) => i + 1)] })
    return left.map(({ block }) => lies(block, block.looks[0]))
  }
  const find = (...asked) => lie(...asked).map(one => one && [one.carrier.id, one.shut.id, one.as, one.bits])
  const [below, above] = [pair(1, 'bottom'), pair(17, 'top')]
  assert.deepEqual(find(below), [[1, 2, 2, 'block/oak_planks']])
  // Not one that isn't there for some way a shelf can face, nor one that sounds like metal.
  assert.deepEqual([find(below.slice(1)), find(below.slice(0, 15)), find(pair(1, 'bottom', 'copper'))], [[null], [null], [null]])
  // What hangs from above is another pair, and each shelf has its own, or what flies off it would be of another wood.
  const [oak, poplar] = [[1, 2, 2, 'block/oak_planks'], [17, 18, 18, 'block/poplar_planks']]
  assert.deepEqual(find([...below, ...above], ['oak_shelf', 'poplar_shelf']), [oak, poplar])
  // With too few of them they share, so that the colors of their planks are as near as can be, whichever comes first.
  for (const names of [['oak', 'poplar', 'spruce', 'birch'], ['birch', 'spruce', 'poplar', 'oak']]) {
    const shelves = names.map(name => `${name}_shelf`)
    const its = new Map(find([...below, ...above], shelves).map((one, i) => [names[i], one]))
    assert.deepEqual([its.get('oak'), its.get('birch')], [its.get('spruce'), its.get('poplar')])
    assert.notDeepEqual(its.get('oak'), its.get('birch'))
    // What the server says flies off one is that of the lent one only if it is of the same wood.
    assert.deepEqual(lie([...below, ...above], shelves).map(one => one.own), names.map(name => its.get(name)[3] === `block/${name}_planks`))
  }
  assert.deepEqual(emptied([{ unders: new Map([[1, { carrier: below[0], shut: below[1] }]]) }]).map(e => e.looks[0].carrier.id), [1, 2])
  // The cracks of a dig are drawn on the shelf's own boxes, once for each wood and way it looks. Up to 1.14.4 they would show nothing.
  const [first, again, other] = lie([...below, ...above], ['oak_shelf', 'oak_shelf', 'poplar_shelf']).map(one => one.cracks)
  assert.deepEqual(first.map(b => JSON.parse(b)), [{ from: [0, 0, 13], to: [16, 16, 16] }, { from: [0, 0, 11], to: [16, 4, 13] }])
  assert.ok(first === again && first !== other)
  assert.equal(lie(below, ['oak_shelf'], 498)[0].cracks, undefined)
})

test('a shelf has an open trapdoor of iron too, for a click at its side', () => {
  const doors = ['north', 'south', 'west', 'east'].flatMap(facing => ['top', 'bottom'].flatMap(half => ['true', 'false'].flatMap(open => ['true', 'false'].flatMap(powered => ['true', 'false'].map(waterlogged => ({ facing, half, open, powered, waterlogged }))))))
    .map((props, id) => ({ id, block: 'iron_trapdoor', props, wet: props.waterlogged === 'true', facts: { class: 'TrapDoorBlock', sound: 'iron' }, is: { key: props.open === 'true' ? props.facing : props.half } }))
  const at = props => doors.find(d => Object.entries(props).every(([k, v]) => d.props[k] === v))
  // What carriers.js says is spare: those with a signal.
  const spare = () => doors.filter(d => d.props.powered === 'true').map(d => ({ ...d, to: at({ ...d.props, powered: 'false' }).id, only: true }))
  const set = (protocol, more = []) => { const all = spare(); return { all, ...setAside(all, [...doors, ...more], id => id + 1000, protocol) } }
  const { all, spare: left, empty } = set(772)
  const iron = empty.filter(e => e.aside)
  assert.deepEqual(iron.map(({ carrier: { props } }) => [props.facing, props.waterlogged]).sort(), ['east', 'north', 'south', 'west'].flatMap(f => ['false', 'true'].map(w => [f, w])))
  for (const { carrier } of iron) {
    assert.deepEqual([carrier.props.half, carrier.props.open, carrier.props.powered, carrier.as], ['top', 'true', 'false', carrier.id + 1000])
    // A real one goes as the same from below, with a signal or without.
    const twin = at({ ...carrier.props, half: 'bottom' }).id
    assert.equal(carrier.to, twin)
    assert.equal(all.find(c => c.props.half === 'top' && c.props.open === 'true' && c.props.facing === carrier.props.facing && c.wet === carrier.wet).to, twin)
  }
  // All that was spare still is, a shut one goes as before, and none of these lies under anything else.
  assert.equal(left.length, 32)
  assert.ok(all.filter(c => c.props.open === 'false').every(c => c.to === at({ ...c.props, powered: 'false' }).id))
  assert.deepEqual(owners(empty.filter(e => e.aside)), [])
  // The same for all shelves that face one way, with their boxes for the cracks somebody else makes. Up to 1.14.4 those would show nothing.
  const outline = [[0, 0, 13, 16, 16, 16]]
  const shelf = kind => ({ block: { facts: { class: kind }, looks: iron.map(({ carrier: { props, wet } }) => ({ props: { ...props }, wet, is: { outline } })) } })
  const under = asides([shelf('ShelfBlock'), shelf('ShelfBlock')], empty, 772)
  assert.deepEqual([...under.values()].map(one => one.as), iron.map(e => e.carrier.as))
  assert.deepEqual([...under.values()][0].cracks.map(b => JSON.parse(b)), [{ from: [0, 0, 13], to: [16, 16, 16] }])
  assert.equal([...asides([shelf('ShelfBlock')], empty, 498).values()][0].cracks, undefined)
  assert.equal(emptied([{ unders: under }]).length, 8)
  assert.deepEqual([asides([shelf('ChestBlock')], empty, 772).size, asides([], [], 772).size], [0, 0])
  // Up to 1.10.2 even iron takes a click. Until 1.13 there is one dry state for each way it faces.
  const old = doors.filter(d => !d.wet && d.props.powered === 'false').map(d => ({ ...d, line: String(d.id) }))
  const before = protocol => setAside([], old, id => id + 1000, protocol).empty.filter(e => e.aside)
  assert.deepEqual(before(210), [])
  assert.equal(before(315).length, 4)
  for (const { carrier } of before(340)) assert.equal(carrier.twins.get(carrier.id), at({ ...carrier.props, half: 'bottom' }).id)
  assert.deepEqual([393, 404, 477].map(p => set(p).empty.filter(e => e.aside).length), [8, 8, 8])
  assert.deepEqual(set(773, [{ block: 'oak_shelf', props: {}, facts: { class: 'ShelfBlock' }, is: {} }]).empty.filter(e => e.aside), [])
})

test('each way a golem statue stands has its own state below, with the boxes its cracks are drawn on', () => {
  const box = (x, z, rotation) => ({ from: [x, 0, z], to: [x + 2, 8, z + 2], ...rotation && { rotation }, faces: {} })
  const [body, arm] = [box(7, 7), box(2, 7, { origin: [8, 8, 8], axis: 'x', angle: 45 })]
  const ways = { standing: [body, box(7, 12)], standing_180: [box(7, 2), body], running: [body, arm, box(7, 12)] }
  const newest = { has: () => true, json: f => ({ elements: ways[f.match(/statue_(\w+)\.json/)[1]] }) }
  const cactus = (id, more) => ({ id, block: 'cactus', props: { age: `${id}` }, wet: false, facts: { class: 'CactusBlock', sound: 'any' }, is: { key: 1, collision: [], outline: POST, hard: 0, light: 0, dims: 0, solid: false, ...more } })
  const under = (free, wet = false) => {
    const standIn = { ...cactus(0, { key: 0, solid: true }), block: 'copper_block' }
    const lies = beneath({ newest, client: { has: () => false }, chosen: { states: [standIn], empty: [], spare: [], free }, protocol: 772, down: [0, 0, 1, 2, 3, 4] })
    const none = { north: 0n, south: 0n, west: 0n, east: 0n, up: 0n, down: 0n }
    return Object.keys(ways).map(way => lies({ name: 'copper_golem_statue', facts: { class: 'CopperGolemStatueBlock', sound: 'any' } },
      { is: standIn.is, states: [1], wet, shape: { covers: none }, parts: [{ model: `refract:code/statue_${way}` }] }, { form: { id: -1, spots: [], boxes: [] } }))
  }
  // The two that stand differ in the nose only, so they share one without it. The first of all stays as it is, for what else lies there.
  const all = under([cactus(1), cactus(2), cactus(3)])
  assert.deepEqual(all.map(u => [u.carrier.id, u.cracks.length]), [[2, 1], [2, 1], [3, 3]])
  assert.equal(emptied([{ unders: new Map(all.map((u, i) => [i, u])) }]).length, 2)
  // With none left it has no cracks, as before.
  assert.deepEqual(under([cactus(1), cactus(2)]).map(u => [u.carrier.id, u.cracks?.length]), [[2, 1], [2, 1], [1, undefined]])
  // One in water lies over a block in water, or the water would be gone around it, even if a dry one is nearer in all else.
  const grate = { ...cactus(4, { key: 4, hard: 3 }), block: 'copper_grate', wet: true }
  assert.deepEqual(under([cactus(1), cactus(2), cactus(3), grate], true).map(u => [u.carrier.id, u.cracks?.length]), Array(3).fill([4, undefined]))
})

test('a small block lies over one that the pack draws nothing for', () => {
  assert.equal(lying({}, {}, { empty: [{}] }), 'empty_0')
  assert.equal(lying({}, {}), null)
  // The one that is most like the block.
  assert.equal(lying({ collision: SLAB, outline: SLAB }, {}, { empty: [{}, { collision: SLAB, outline: SLAB }] }), 'empty_1')
})

test('a post that the game puts off its place lies over a thinner one that it puts off too', () => {
  // As both stand at 0 0, where each is as far to the north and west as it goes.
  const post = (half, off, top = 16) => [[8 - half - off, 0, 8 - half - off, 8 + half - off, top, 8 + half - off]]
  const spike = (half, more) => ({ collision: post(half, 2), outline: post(half, 2), moved: true, ...more })
  const stalk = { collision: post(1.5, 4), outline: post(5, 4), moved: true }
  const wall = { collision: [[4, 0, 4, 12, 24, 12]], outline: [[4, 0, 4, 12, 16, 12]] }
  assert.equal(lying(spike(6), wall, { empty: [stalk] }), 'empty_0')
  assert.equal(lying(spike(3, { collision: post(3, 2, 11) }), wall, { empty: [stalk] }), 'empty_0')
  // Not one that stands still, nor one that is wider still.
  assert.equal(lying(spike(6, { moved: false }), wall, { empty: [stalk] }), null)
  assert.equal(lying(spike(7), wall, { empty: [stalk] }), null)
})

test('what lies under a block is no worse to bump into, to dig and to see by than its stand-in', () => {
  assert.equal(lying({ collision: SLAB }, { collision: SLAB }, { empty: [{}] }), null)
  assert.equal(lying({}, {}, { empty: [{ collision: SLAB }] }), null)
  assert.equal(lying({ hard: 3 }, { hard: 3 }, { empty: [{ hard: 0 }] }), null)
  assert.equal(lying({ hard: 0.2 }, { hard: 3 }, { empty: [{ hard: 0 }] }), 'empty_0')
  assert.equal(lying({ light: 14 }, { light: 14 }, { empty: [{}] }), null)
  assert.equal(lying({ light: 14 }, {}, { empty: [{}] }), 'empty_0')
})

test('a low block lies over one that is wider, as a player steps onto either', () => {
  const [pot, eggs] = [{ collision: [[5, 0, 5, 11, 6, 11]] }, [[1, 0, 1, 15, 7, 15]]]
  assert.equal(lying({ collision: eggs }, pot, { empty: [{ collision: SLAB }] }), 'empty_0')
  // Not one that is a wall for them, nor for a block that hangs or is a wall itself.
  assert.equal(lying({ collision: eggs }, pot, { empty: [{ collision: [[0, 0, 0, 16, 16, 16]] }] }), null)
  assert.equal(lying({ collision: [[1, 9, 1, 15, 16, 15]] }, pot, { empty: [{ collision: SLAB }] }), null)
  assert.equal(lying({ collision: [[1, 0, 1, 15, 16, 15]] }, pot, { empty: [{ collision: SLAB }] }), null)
})

test('a pot lies over a post that is as wide and a dot lower', () => {
  const box = (top, side) => [[side, 0, side, 16 - side, top, 16 - side]]
  const post = (top, side = 1) => ({ collision: box(top, side), outline: box(16, side), hard: 0.4 })
  // Its stand-in stops a player as high up as the pot does.
  const [pot, wall] = [{ ...post(16), hard: 0 }, post(16, 0)]
  assert.deepEqual([15, 14, 12].map(top => lying(pot, wall, { empty: [post(top)] })), ['empty_0', 'empty_0', null])
})

test('what the player clicks still takes the click', () => {
  const button = { block: { facts: { class: 'ButtonBlock', sound: 'any' } } }
  assert.equal(lying({ hard: 0.5 }, { hard: 0.5, kind: 'WoodButtonBlock' }, { ...button, empty: [{}] }), null)
  assert.equal(lying({ hard: 0.5 }, { hard: 0.5, kind: 'WoodButtonBlock' }, { ...button, empty: [{}, { kind: 'LeverBlock' }] }), 'empty_1')
  // Its stand-in doesn't either.
  assert.equal(lying({ hard: 0.5 }, { hard: 0.5 }, { ...button, empty: [{}] }), 'empty_0')
  // One that takes clicks for its own is the last choice under a block that doesn't.
  assert.equal(lying({}, {}, { empty: [{ kind: 'LeverBlock' }, { dims: 5 }] }), 'empty_1')
})

test('nobody sees through the world beside a block whose carrier hides what is next to it', () => {
  // A low slab hides the ground, and this block looks up in so many of the rows over it.
  const slab = { outline: SLAB, collision: SLAB, hides: true }
  const on = (rows, floor) => lying({ outline: SLAB, collision: SLAB }, { outline: SLAB, collision: SLAB }, { empty: [{ ...slab, floor }], spots: Array.from({ length: rows * 16 }, (_, i) => ({ at: [i % 16 + 0.5, 4, Math.floor(i / 16) + 0.5], side: 1, lean: 0 })) })
  assert.equal(on(16), 'empty_0')
  assert.equal(on(14), null)
  assert.equal(on(14, 'dark'), 'empty_0')
  assert.equal(on(8, 'dark'), null)
  // The floor is of no use for what stands behind it.
  assert.equal(lying({}, {}, { empty: [{ outline: [[0, 0, 0, 16, 16, 8]], hides: true, floor: 'dark' }] }), null)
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

test('a slab with a floor shows that and nothing else', () => {
  const state = { ...carrier(0, 'SlabBlock', { type: 'bottom' }), block: 'oak_slab' }
  const older = { variants: { 'type=bottom': { model: 'block/oak_slab' }, 'type=top': { model: 'block/oak_slab' } } }
  const game = { files: new Map(), has: () => true, json: file => file.startsWith('blockstates/') ? older : { textures: {}, elements: [] } }
  const files = new Files(game, game, 404)
  const shown = emptied([{ unders: new Map([[{}, { as: 5, carrier: state, bits: 'block/oak_log', floor: 'block/coal_block' }]]) }])
  dressBlocks(files, shown)
  const own = new Map([...files.files].filter(([path]) => path.endsWith('.json')).map(([path, { json }]) => [path, json]))
  const model = own.get('assets/refract/models/block/nothing_oak_log.json')
  assert.deepEqual(model, { textures: { particle: 'block/oak_log', floor: 'block/coal_block' }, elements: [{ from: [0, 0, 0], to: [16, 0, 16], faces: { up: { texture: '#floor' } } }] })
  const list = [{ name: 'oak_slab', minStateId: 0, maxStateId: 1, states: [{ name: 'type', type: 'enum', num_values: 2, values: ['bottom', 'top'] }] }]
  const faults = () => strangers({ files: own, readPath: path => own.has(path) ? JSON.stringify(own.get(path)) : undefined }, game, game, shown, list)
  assert.deepEqual(faults(), [])
  model.elements[0].to[1] = 8
  assert.match(faults().join(), /isn't drawn as a floor of block\/coal_block and nothing else/)
})

test('up to 1.12.2 what is drawn as nothing has a box without size, as those games draw a pink cube for a model without any', () => {
  const model = 'assets/refract/models/block/nothing_moss_block.json'
  const jar = { files: new Map(), has: () => true, json: () => ({ variants: { 'stage=1': {} } }) }
  const drawnOn = protocol => {
    const files = new Files(jar, jar, protocol)
    const shown = emptied([{ unders: new Map([[{}, { as: 5, carrier: { ...carrier(1, 'SaplingBlock', { stage: '1' }), block: 'oak_sapling', ...protocol < 393 && { line: 'oak_sapling#stage=1' } }, bits: 'block/moss_block' }]]) }])
    dressBlocks(files, shown)
    const own = new Map([...files.files].filter(([path]) => path.endsWith('.json')).map(([path, { json }]) => [path, json]))
    return { own, shown, faults: () => oldStrangers({ files: own, readPath: path => own.has(path) ? JSON.stringify(own.get(path)) : undefined }, jar, jar, shown) }
  }
  assert.deepEqual(drawnOn(404).own.get(model), { textures: { particle: 'block/moss_block' }, elements: [] })
  const { own, faults } = drawnOn(340)
  assert.deepEqual(own.get(model).elements.map(e => [e.from, e.to]), [[[8, 8, 8], [8, 8, 8]]])
  assert.deepEqual(faults(), [])
  own.get(model).elements = []
  assert.match(faults().join(), /^assets\/minecraft\/blockstates\/oak_sapling\.json: stage=1 isn't drawn as air/)
})

test('up to 1.12.2 a file that is all of a wall, several lines of a tripwire and one plant of chorus are looked through too', () => {
  const [wall, plant] = ['mossy_cobblestone_wall#up=true', 'chorus_plant#up=false']
  const wires = ['true', 'false'].map(east => `tripwire#east=${east}`)
  const every = ['powered=false', 'powered=true']
  const game = {
    files: new Map(),
    has: () => true,
    json: file => ({
      'blockstates/tripwire.json': { variants: { 'east=true': { model: 'wire' }, 'east=false': { model: 'wire' } } }
    })[file] ?? (file.startsWith('blockstates/') ? { multipart: [{ apply: { model: 'wire' } }] } : { elements: [] })
  }
  const files = new Files(game, game, 340)
  const lent = [[wall, { lines: null }], [plant, {}], [`${wires[0]}?powered=true`, { lines: wires.map(w => `${w}?powered=true`), every }]]
  const shown = emptied(lent.map(([line, more], i) => ({ unders: new Map([[{}, { as: i, carrier: { ...carrier(i, 'Block', {}), block: line.split('#')[0], line, ...more }, bits: 'block/moss_block' }]]) })))
  dressBlocks(files, shown)
  const own = new Map([...files.files].filter(([path]) => path.endsWith('.json')).map(([path, { json }]) => [path, json]))
  const faults = () => oldStrangers({ files: own, readPath: path => own.has(path) ? JSON.stringify(own.get(path)) : undefined }, game, game, shown)
  assert.deepEqual(faults(), [])
  const file = name => `assets/minecraft/blockstates/${name}.json`
  const was = own.get(file('mossy_cobblestone_wall'))
  own.set(file('mossy_cobblestone_wall'), { multipart: [{ when: { up: 'true' }, ...was.multipart[0] }] })
  assert.match(faults().join(), /mossy_cobblestone_wall\.json doesn't draw all of it as nothing/)
  own.delete(file('mossy_cobblestone_wall'))
  assert.match(faults().join(), /^1 carriers have no line in a file$/)
  own.set(file('mossy_cobblestone_wall'), was)
  own.get(file('tripwire')).multipart.at(-1).apply = { model: 'wire' }
  assert.match(faults().join(), /tripwire\.json: east=/)
})
