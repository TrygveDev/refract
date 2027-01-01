// What decides which newer block an older client shows on which of its states. None of the games is here,
// so the blocks are made up: the rules are the same.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import { aims } from './aims.js'
import { pairUp, partsLeft } from './blocks.js'
import { carriers, FREE, strays } from './carriers.js'
import { keptForClicks, putDown } from './clicks.js'
import { CLIENTS } from './clients.js'
import { atRest, besideMiddle, factsOf, held, leans, missed } from './facts.js'
import { nearest } from './far.js'
import { fewer, least } from './fewer.js'
import { PAST, closer, hung, match, onRods, posts, rodUnder, way } from './match.js'
import { OF } from './report.js'
import { shownOn } from './shown.js'
import { dots, locks, partsOf, reach, shapeOf, still } from './states.js'
import { strangers } from './verify.js'
import { fromAfar, looked } from './wanted.js'

const CUBE = [[0, 0, 0, 16, 16, 16]]
const FACE = { texture: '#all' }
const FACES = Object.fromEntries(['down', 'up', 'north', 'south', 'west', 'east'].map(side => [side, FACE]))

const is = (own = {}) => Object.freeze({ collision: CUBE, outline: CUBE, light: 0, dims: 15, solid: true, hard: 1, moved: false, key: JSON.stringify(own), ...own })
const facts = own => ({ class: 'Block', does: {}, sound: 'stone', friction: 0.6, layer: 'solid', tool: false, dug: ['pickaxe'], ...own })

/** A game with `blocks`: name => { class, states: {property: values}, look(props), is(props), ...facts }. */
function game (blocks) {
  const files = new Map()
  const known = new Map()
  const list = []
  let next = 0
  for (const [name, { states = {}, look = () => name, is: at = () => is(), ...own }] of Object.entries(blocks)) {
    const names = Object.keys(states)
    let all = [{}]
    for (const n of names) all = all.flatMap(p => states[n].map(v => ({ ...p, [n]: v })))
    const first = next
    next += all.length
    list.push({ name, minStateId: first, maxStateId: next - 1, states: names.map(n => ({ name: n, type: 'enum', values: states[n], num_values: states[n].length })) })
    known.set(name, { ...facts(own), first, at: n => at(all[n]) })
    files.set(`blockstates/${name}.json`, { variants: Object.fromEntries(all.map(p => [Object.entries(p).map(e => e.join('=')).join(','), { model: `block/${look(p)}` }])) })
    for (const p of all) files.set(`models/block/${look(p)}.json`, { textures: { all: `block/${look(p)}` }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: FACES }] })
  }
  const paths = new Map([...files].map(([f, json]) => [`assets/minecraft/${f}`, json]))
  return { list, facts: known, jar: { files: paths, has: f => files.has(f), json: f => files.get(f), readPath: p => JSON.stringify(paths.get(p)) } }
}

const spareOf = g => carriers(g.jar, g.facts, g.list)
const look = (own = {}) => ({ drawn: own.name ?? 'new', props: {}, wet: false, is: is(), opaque: true, usual: true, shape: { shape: 'cube', veil: 0 }, states: [0], ...own })
const block = (name, looks, own = {}) => ({ name, looks, facts: facts(own) })
const now = { block: 'stone', props: {}, is: is(), facts: facts(), wet: false }

const TARGET = { class: 'TargetBlock', states: { power: ['0', '1', '2', '3'] } }

test('a state that looks and acts like another is spare, and real blocks go as the idle one', () => {
  const { spare } = spareOf(game({ stone: {}, target: TARGET }))
  assert.deepEqual(spare.map(s => [s.id, s.to]), [[2, 1], [3, 1], [4, 1]])
})

test('the page about the packs can say of each kind of spare state what it is', () => {
  assert.deepEqual(Object.keys(FREE).filter(by => (FREE[by].free.length || FREE[by].never) && !OF[by]), [])
})

test('a state is not spare if anything about it shows', () => {
  const two = own => spareOf(game({ target: { ...TARGET, ...own } })).spare.map(s => s.props.power)
  assert.deepEqual(two({ look: p => p.power === '3' ? 'lit' : 'target' }), ['1', '2'])
  assert.deepEqual(two({ is: p => is(p.power === '3' ? { light: 7 } : {}) }), ['1', '2'])
  assert.deepEqual(two({ is: p => is(p.power === '3' ? { hard: 9 } : {}) }), ['1', '2'])
  assert.deepEqual(two({ class: 'Block' }), [])
})

test('what a game changes by itself stands for no other block there', () => {
  const on = (name, protocols, covered) => protocols.map(protocol => strays({ class: name }, protocol, covered))
  assert.deepEqual(on('CactusBlock', [340, 756, 757, 779]), [true, true, false, false])
  assert.deepEqual(on('ChorusFlowerBlock', [404, 477, 754, 755]), [false, true, true, false])
  assert.deepEqual(on('TargetBlock', [735, 777]), [true, true])
  assert.deepEqual(on('TntBlock', [404, 769, 770]), [true, true, false])
  assert.deepEqual(on('NoteBlock', [756]), [false])
  // Under a display a chorus flower may lie, and a cactus may not.
  assert.deepEqual([on('ChorusFlowerBlock', [498], true), on('CactusBlock', [498], true)], [[false], [true]])
})

test('a block with something inside goes as the plain one, also when that one is spare itself', () => {
  const door = { class: 'DoorBlock', states: { powered: ['true', 'false'] }, look: () => 'door' }
  const { spare } = spareOf(game({ copper_door: door, waxed_copper_door: door, infested_stone: { look: () => 'stone' }, stone: {} }))
  assert.deepEqual(spare.map(s => [s.id, s.to]).sort((a, b) => a[0] - b[0]), [[0, 1], [2, 1], [3, 1], [4, 5]])
})

test('the oak slab only a command gives lends its states though it sounds like stone', () => {
  const slab = { class: 'SlabBlock', states: { type: ['top', 'bottom', 'double'] }, look: p => `oak_${p.type}` }
  const spare = other => spareOf(game({ oak_slab: { ...slab, sound: 'wood' }, [other]: slab })).spare.map(s => [s.id, s.to])
  assert.deepEqual(spare('petrified_oak_slab'), [[3, 0], [4, 1], [5, 2]])
  assert.deepEqual(spare('waxed_oak_slab'), [])
})

test('from 1.16 to 1.16.5 a wire that is tied on one side only is spare, as no game makes one', () => {
  const tied = ['up', 'side', 'none']
  const wire = game({ redstone_wire: { class: 'RedStoneWireBlock', states: { north: tied, south: tied, west: tied, east: tied, power: ['0', '1'] }, look: p => `wire_${Object.values(p).join('_')}`, is: p => is({ solid: false, collision: [], key: JSON.stringify(p) }) } })
  const on = protocol => carriers(wire.jar, wire.facts, wire.list, protocol)
  const { spare, states } = on(754)
  const sides = p => ['north', 'south', 'west', 'east'].map(side => p[side]).join()
  assert.deepEqual(spare.map(s => `${sides(s.props)} ${s.props.power} ${sides(states[s.to].props)} ${states[s.to].props.power}`).sort(), [
    'none,none,none,side 0 none,none,side,side 0', 'none,none,none,up 0 none,none,side,up 0', 'none,none,side,none 0 none,none,side,side 0', 'none,none,up,none 0 none,none,up,side 0',
    'none,side,none,none 0 side,side,none,none 0', 'none,up,none,none 0 side,up,none,none 0', 'side,none,none,none 0 side,side,none,none 0', 'up,none,none,none 0 up,side,none,none 0'
  ])
  assert.ok(spare.every(s => s.turns && !s.clicks))
  assert.deepEqual([735, 736, 755, 578, undefined].map(protocol => on(protocol).spare.length), [8, 8, 0, 0, 0])
})

test('blocks get a look in their order, all of it or none', () => {
  const { spare } = spareOf(game({ target: TARGET }))
  const three = ['a', 'b', 'c'].map(name => look({ name }))
  const found = match([block('one', [look({ name: 'x' })]), block('three', three), block('two', three.slice(0, 2))], spare, () => now, 754)
  assert.deepEqual(found.shown.map(s => s.block.name), ['one', 'two'])
  assert.deepEqual(found.left.map(l => [l.block.name, l.why]), [['three', 'room']])
  assert.equal(new Set(found.shown.flatMap(s => s.looks.map(l => l.carrier.id))).size, 3)
  assert.equal(found.free.length, 0)
})

test('a carrier that is far too slow to dig goes to what nothing else can show', () => {
  // Two states of a target, and two of a barrel that takes the most time.
  const { spare } = spareOf(game({ target: { ...TARGET, states: { power: ['0', '1'] } }, dropper: { class: 'DropperBlock', states: { triggered: ['false', 'true'] }, look: () => 'dropper', is: () => is({ hard: 50 }) } }))
  const found = match(['one', 'two', 'three'].map(name => block(name, [look({ name })])), spare, () => now, 754)
  assert.deepEqual(found.shown.map(s => [s.block.name, s.looks[0].carrier.block]), [['one', 'target'], ['two', 'dropper']])
  assert.deepEqual(found.left.map(l => [l.block.name, l.why]), [['three', 'room']])
})

test('a block moves to another carrier to make room, but not to one much worse', () => {
  // One state of each that breaks as fast, and what is lit fits only on a target.
  const dropper = own => ({ class: 'DropperBlock', states: { triggered: ['false', 'true'] }, look: () => 'dropper', ...own })
  const { spare } = spareOf(game({ target: { ...TARGET, states: { power: ['0', '1'] }, layer: 'cutout' }, dropper: dropper({ sound: 'wood' }) }))
  const clear = look({ name: 'grate', opaque: false, shape: { shape: 'clear cube', veil: 1, still: false, covers: {} }, is: is({ solid: false }) })
  const there = () => ({ ...now, is: is({ solid: false }) })
  const open = spare.map(s => s.block === 'target' ? { ...s, is: is({ solid: false }) } : s)
  const on = (sound, protocol) => match([block('mud', [look({ name: 'mud', is: is({ solid: false }) })], { sound }), block('grate', [clear])], open, there, protocol).shown.map(s => [s.block.name, s.looks[0].carrier.block])
  assert.deepEqual(on('stone', 754), [['mud', 'dropper'], ['grate', 'target']])
  // Before 1.14 what goes where is a matter of its own.
  assert.deepEqual(on('stone', 404), [['mud', 'target']])
})

test('two looks that each want what another block can move to end without room, and not never', () => {
  // The first block does on either of the two, and each look of the second on one of them alone.
  const wide = (from, to) => is({ collision: [], solid: false, hard: 0, outline: [[from, 0, from, to, 16, to]] })
  const carrier = (id, name, its) => ({ id, to: id + 10, block: name, props: {}, wet: false, is: its, facts: facts({ class: name, layer: 'cutout' }) })
  const plant = (name, its) => look({ name, usual: false, is: its, opaque: false, shape: { shape: 'planes', veil: 0 } })
  const blocks = [['both', [plant('a', wide(0, 16))]], ['each', [plant('b', wide(0, 4)), plant('c', wide(12, 16))]]].map(([name, looks]) => block(name, looks, { layer: 'cutout' }))
  const { shown, left } = match(blocks, [carrier(1, 'northwest', wide(0, 8)), carrier(2, 'southeast', wide(8, 16))], () => ({ ...now, is: wide(0, 16) }), 754)
  assert.deepEqual([shown.map(s => s.block.name), left.map(l => [l.block.name, l.why])], [['both'], [['each', 'room']]])
})

test('what players build with goes on what leaves a click alone, but not to sound like something else', () => {
  // One state of each. The dropper takes every click, and what comes first gets the target.
  const on = (protocol, names, sound = 'stone', first = 'stone') => {
    const { spare } = spareOf(game({ target: { ...TARGET, states: { power: ['0', '1'] } }, dropper: { class: 'DropperBlock', states: { triggered: ['false', 'true'] }, look: () => 'dropper', sound } }))
    return match(names.map((name, i) => block(name, [look({ name })], { sound: i ? sound : first })), spare, () => now, protocol).shown.map(s => [s.block.name, s.looks[0].carrier.block])
  }
  assert.deepEqual(on(754, ['chiseled_copper', 'cherry_planks']), [['chiseled_copper', 'dropper'], ['cherry_planks', 'target']])
  assert.deepEqual(on(754, ['cherry_planks', 'chiseled_copper']), [['cherry_planks', 'target'], ['chiseled_copper', 'dropper']])
  // Planks that sound like wood on the dropper, and wouldn't on the target.
  assert.deepEqual(on(754, ['chiseled_copper', 'cherry_planks'], 'wood'), [['chiseled_copper', 'target'], ['cherry_planks', 'dropper']])
  // There is room for all: a block for operators may be on the dropper.
  assert.deepEqual(on(765, ['chiseled_copper', 'test_block']), [['chiseled_copper', 'target'], ['test_block', 'dropper']])
})

test('what lies on any side shows fewer of them where there is no room for all', () => {
  const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']
  const looks = Array.from({ length: 64 }, (_, n) => Object.fromEntries(SIDES.map((s, i) => [s, String(!!(n >> i & 1))]))).map((props, i) => look({ name: SIDES.filter(s => props[s] === 'true').join() || 'none', props, states: [i] }))
  const vein = block('vein', looks, { class: 'SculkVeinBlock' })
  assert.deepEqual([least(vein), fewer(vein).length, fewer(block('stone', [look()])).length], [6, 2, 0])
  const [two, one] = fewer(vein).map(b => Object.fromEntries(b.looks.map((l, i) => [looks[i].drawn, l.drawn])))
  assert.deepEqual([two['down,up,north'], two['up,east'], one['down,up,north'], one['up,east'], one.up, two.none, one.none], ['down,north', 'up,east', 'down', 'east', 'up', 'down,north', 'down'])
  const free = n => spareOf(game({ target: { ...TARGET, states: { power: Array.from({ length: n + 1 }, (_, i) => String(i)) } } })).spare
  const drawn = (n, after = []) => { const { shown, left } = match([vein, ...after], free(n), () => now, 754); return [new Set(shown.find(s => s.block === vein)?.looks.map(l => l.look.drawn)).size, shown.find(s => s.block === vein)?.fewer, left.length] }
  assert.deepEqual([64, 63, 21, 20, 6, 5].map(n => drawn(n)), [[64, false, 0], [21, true, 0], [21, true, 0], [6, true, 0], [6, true, 0], [0, undefined, 1]])
  // A block that comes later goes before the sides nobody needs.
  assert.deepEqual(drawn(64, [block('late', [look({ name: 'late' })])]), [21, true, 0])
  // Nor does a crop give up an age for those, from 1.14 on.
  const aged = protocol => match([vein], free(64).map((c, i) => i ? c : { ...c, block: 'carrots', goes: c.is }), () => now, protocol).shown[0].fewer
  assert.deepEqual([404, 477].map(aged), [undefined, true])
})

test('crops lend the ages that look like another, though they are aimed at a little higher', () => {
  const crop = { class: 'CarrotBlock', layer: 'cutout', states: { age: ['0', '1', '2'] }, look: p => `carrots_${p.age === '2' ? 1 : 0}`, is: p => is({ collision: [], solid: false, hard: 0, outline: [[0, 0, 0, 16, 2 + Number(p.age), 16]] }) }
  const g = game({ carrots: crop, wheat: { ...crop, class: 'CropBlock' } })
  const { spare } = spareOf(g)
  assert.deepEqual(spare.map(s => [s.id, s.to, s.turns]), [[1, 0, true]])
  // A real one is aimed at as it should be then, so from 1.14 on something else is lent, even if that is a little worse for the look.
  const plant = () => is({ collision: [], solid: false, hard: 0, outline: [[0, 0, 0, 16, 3, 16]] })
  const other = { id: 9, block: 'tripwire', props: {}, wet: false, is: is({ ...plant(), outline: [[0, 0, 0, 16, 2, 16]] }), facts: { ...spare[0].facts, class: 'TripWireBlock' } }
  const on = protocol => match([block('new', [look({ is: plant(), opaque: false, shape: { shape: 'planes', veil: 0 } })], { layer: 'cutout' })], [...spare, other], () => ({ ...now, is: plant() }), protocol).shown[0].looks[0].carrier.block
  assert.deepEqual([404, 477].map(on), ['carrots', 'tripwire'])
})

test('others move one after the other so that a crop has its ages back', () => {
  const thin = (high, own = {}) => is({ collision: [], solid: false, hard: 0, outline: [[0, 0, 0, 16, high, 16]], ...own })
  const carrier = (id, block, its, own = {}) => ({ id, to: id + 10, block, props: {}, wet: false, is: its, facts: facts({ class: block, layer: 'cutout' }), ...own })
  const [crop, wire, plate] = [carrier(1, 'carrots', thin(11), { goes: thin(9) }), carrier(2, 'tripwire', thin(8)), carrier(3, 'plate', thin(1, { hard: 0.5 }))]
  const plant = (name, high) => block(name, [look({ name, is: thin(high), opaque: false, shape: { shape: 'planes', veil: 0 } })], { layer: 'cutout' })
  const on = (spare, protocol = 754) => Object.fromEntries(match([plant('low', 4), plant('high', 13)], spare, () => ({ ...now, is: thin(16) }), protocol).shown.map(s => [s.block.name, s.looks[0].carrier.block]))
  // Clicks on what is high would go past a plate, so it takes the wire, and what is low the plate.
  assert.deepEqual(on([crop, wire]), { low: 'tripwire', high: 'carrots' })
  assert.deepEqual(on([crop, wire, plate]), { low: 'plate', high: 'tripwire' })
  // What finds room only by others moving on stays out if that would cost the crop an age for good, and before 1.14 it does not.
  const late = own => match([plant('low', 2), plant('high', 13), block('late', [look({ name: 'late', is: thin(13), opaque: false, shape: { shape: 'planes', veil: 0 } })], { layer: 'cutout' })], own, () => ({ ...now, is: thin(16) }), 754)
  const cane = carrier(4, 'sugar_cane', thin(16))
  assert.deepEqual([late([crop, wire, plate]), late([crop, wire, plate, cane])].map(({ shown, left }) => [shown.map(s => s.looks[0].carrier.block).includes('carrots'), left.map(l => [l.block.name, l.why])]), [[false, [['late', 'room']]], [false, []]])
})

test('a new sapling has the state of another one, if what is there does about as well elsewhere', () => {
  const thin = high => is({ collision: [], solid: false, hard: 0, outline: [[2, 0, 2, 14, high, 14]] })
  const carrier = (id, name, type, sound) => ({ id, to: id + 10, block: name, props: {}, wet: false, is: thin(12), facts: facts({ class: type, layer: 'cutout', sound }) })
  const plant = (name, type, sound) => block(name, [look({ name, is: thin(12), opaque: false, shape: { shape: 'planes', veil: 0 } })], { layer: 'cutout', class: type, sound })
  const on = sound => Object.fromEntries(match([plant('fungus', 'FungusBlock', sound), plant('pale_oak_sapling', 'SaplingBlock', 'stone')], [carrier(1, 'oak_sapling', 'SaplingBlock', sound), carrier(2, 'sugar_cane', 'SugarCaneBlock', 'stone')], () => ({ ...now, is: thin(16) }), 498).shown.map(s => [s.block.name, s.looks[0].carrier.block]))
  assert.deepEqual([on('stone'), on('wood')], [{ fungus: 'sugar_cane', pale_oak_sapling: 'oak_sapling' }, { fungus: 'oak_sapling', pale_oak_sapling: 'sugar_cane' }])
})

test('from 1.19 on what is not gone at a touch goes on what is not either, if there is such a one', () => {
  const [target] = spareOf(game({ target: { ...TARGET, is: () => is({ hard: 0.25 }), sound: 'wool' } })).spare
  const tnt = { ...target, id: 9, block: 'tnt', is: is({ hard: 0 }), facts: { ...target.facts, class: 'TntBlock', sound: 'stone' } }
  const on = (protocol, hard) => match([block('new', [look({ is: is({ hard }) })])], [target, tnt], () => ({ ...now, is: is({ hard }) }), protocol).shown[0].looks[0].carrier.block
  assert.deepEqual([on(758, 0.1), on(759, 0.1), on(759, 0)], ['tnt', 'target', 'tnt'])
})

test('a carpet may go on what the client has nothing of, and a slab may not', () => {
  const flat = high => is({ collision: [[0, 0, 0, 16, high, 16]], outline: [[0, 0, 0, 16, high, 16]], solid: false, hard: 0.1 })
  const wire = { ...TARGET, layer: 'cutout', is: () => is({ collision: [], solid: false, hard: 0, outline: [[0, 0, 0, 16, 1, 16]] }) }
  const why = (high, protocol) => match([block('new', [look({ is: flat(high), opaque: false, shape: { shape: 'boxes', veil: 0, covers: {} } })])], spareOf(game({ wire })).spare, () => ({ ...now, is: flat(high) }), protocol).left[0]?.why
  assert.deepEqual([why(1, 477), why(8, 477), why(1, 404)], [undefined, 'shape', 'shape'])
})

test('a flat carpet of moss has a frame no higher than it, and one that climbs a wall goes on what is', () => {
  const cane = { class: 'SugarCaneBlock', layer: 'cutout', states: { age: ['0', '1', '2'] }, is: () => is({ collision: [], outline: [[2, 0, 2, 14, 16, 14]], solid: false, hard: 0 }) }
  const plate = { class: 'WeightedPressurePlateBlock', layer: 'cutout', states: { power: ['0', '1', '2'] }, sound: 'metal', tool: true, is: () => is({ collision: [], outline: [[1, 0, 1, 15, 0.5, 15]], solid: false, hard: 5 }) }
  const moss = (south, outline) => look({ drawn: south, props: { bottom: 'true', north: 'none', south, west: 'none', east: 'none' }, opaque: false, shape: { shape: 'boxes', veil: 0, covers: {} }, is: is({ collision: [[0, 0, 0, 16, 1, 16]], outline, solid: false, hard: 0.1 }) })
  const carpet = block('pale_moss_carpet', [moss('none', [[0, 0, 0, 16, 1, 16]]), moss('tall', [[0, 0, 0, 16, 1, 16], [0, 0, 15, 16, 16, 16]])], { class: 'MossyCarpetBlock', dug: [] })
  const on = protocol => match([carpet], spareOf(game({ cane, plate })).spare, l => ({ ...now, is: l.is }), protocol).shown[0].looks.map(l => l.carrier.block)
  assert.deepEqual([on(477), on(761), on(762)], [['plate', 'cane'], ['plate', 'cane'], ['cane', 'cane']])
})

test('a post may go on one that is a little thinner, wider or lower, and on nothing that is higher or fills its place', () => {
  const post = (side, low = 0, high = 16) => [[side, low, side, 16 - side, high, 16 - side]]
  const icicle = post(2)
  assert.deepEqual([post(6), post(1, 0, 15), post(0), post(7), post(2, 0, 14), post(2, 1)].map(its => posts(icicle, its) !== undefined), [true, true, true, false, false, false])
  // What it has above and below is told, and that may not be much.
  assert.equal(posts(post(5, 0, 11), post(6)), 5 * 16 / 4096)
  assert.equal(posts(post(0), post(0)), undefined)
  assert.equal(posts([...icicle, ...icicle], icicle), undefined)
})

test('what juts out from a wall goes on an iron trapdoor that is open there, and a newer trapdoor leaves it that if it can', () => {
  const FLAT = { north: [[0, 0, 13, 16, 16, 16]], south: [[0, 0, 0, 16, 16, 3]] }
  const DOOR = {
    class: 'TrapDoorBlock', layer: 'cutout', states: { facing: ['north', 'south'], open: ['true', 'false'], powered: ['true', 'false'], waterlogged: ['true', 'false'] },
    is: p => { const boxes = p.open === 'true' ? FLAT[p.facing] : [[0, 0, 0, 16, 3, 16]]; return is({ collision: boxes, outline: boxes, solid: false, facing: p.facing, open: p.open }) }
  }
  const door = own => ({ ...DOOR, look: p => `${own}_${p.facing}_${p.open}` })
  const PLANT = { class: 'SugarCaneBlock', layer: 'cutout', states: { age: ['0', '1', '2', '3'] }, look: () => 'cane', is: () => is({ collision: [], outline: [[2, 0, 2, 14, 16, 14]], solid: false, hard: 0 }) }
  const { spare } = spareOf(game({ iron_trapdoor: door('iron'), oak_trapdoor: door('oak'), sugar_cane: PLANT }))
  const thin = own => look({ opaque: false, shape: { shape: 'other', veil: 0 }, is: is({ solid: false, ...own }), ...own })
  const ledge = (name, box) => ({ ...thin({ collision: [box], outline: [box], hard: 0, wall: name }), drawn: name, props: { facing: name } })
  // One that juts out to the north from a wall in the south, and one the other way around.
  const mushroom = block('shelf_mushroom', [ledge('north', [1, 8, 6, 15, 11, 16]), ledge('south', [1, 8, 0, 15, 11, 10])])
  const air = { block: 'sugar_cane', props: {}, is: is({ collision: [], outline: [[2, 0, 2, 14, 16, 14]], solid: false, hard: 0 }), facts: facts(PLANT), wet: false }
  const newer = block('copper_trapdoor', ['north', 'south'].flatMap(facing => ['true', 'false'].flatMap(open => ['true', 'false'].map(waterlogged => {
    const its = DOOR.is({ facing, open })
    return { ...look({ is: its, opaque: false, shape: { shape: 'other', veil: 0 } }), drawn: `copper_${facing}_${open}`, props: { facing, open, waterlogged, powered: 'false' }, wet: waterlogged === 'true' }
  }))), { class: 'TrapDoorBlock', layer: 'cutout' })
  newer.alike = true
  const on = found => Object.fromEntries(found.shown.map(s => [s.block.name, [...new Set(s.looks.map(l => l.carrier.block))].join()]))
  const stand = l => l.props.open ? { block: 'oak_trapdoor', props: l.props, is: l.is, facts: facts(DOOR), wet: l.wet } : air
  const alone = match([mushroom], spare, stand, 763)
  assert.deepEqual(on(alone), { shelf_mushroom: 'iron_trapdoor' })
  assert.deepEqual(alone.shown[0].looks.map(l => [l.look.props.facing, l.carrier.props.facing, l.carrier.props.open, l.carrier.props.waterlogged]), [['north', 'north', 'true', 'false'], ['south', 'south', 'true', 'false']])
  // The newer trapdoor comes first and takes the one of iron. With a second kind to lend it goes there.
  const first = [newer, mushroom]
  const found = match(first, spare, stand, 763)
  assert.deepEqual(on(found), { copper_trapdoor: 'iron_trapdoor', shelf_mushroom: 'sugar_cane' })
  const cane = found.shown[1].looks[0].carrier
  const all = hung(match(first, spare, stand, 763), spare, stand, 763)
  assert.deepEqual(on(all), { copper_trapdoor: 'oak_trapdoor', shelf_mushroom: 'iron_trapdoor' })
  // Each of its looks is where one like it was, and what nobody has any longer is free again.
  assert.ok(all.shown[0].looks.every(l => ['facing', 'open', 'waterlogged'].every(k => l.look.props[k] === l.carrier.props[k])))
  const used = all.shown.flatMap(s => s.looks.map(l => l.carrier))
  assert.deepEqual([new Set(used).size, all.free.length, all.free.includes(cane)], [used.length, spare.length - used.length, true])
  assert.ok(!all.free.some(c => used.includes(c)))
  // With none, or with one that a shelf needs, it keeps that one: nothing is to lose its look for the mushroom.
  const few = spare.filter(c => c.block !== 'oak_trapdoor')
  const tight = match(first, few, stand, 763)
  assert.equal(hung(tight, few, stand, 763), tight)
  const shelf = block('oak_shelf', [{ ...ledge('west', [13, 0, 0, 16, 16, 16]), props: { open: 'true' } }], { class: 'ShelfBlock' })
  shelf.why = 'code'
  const beside = match([...first, shelf], spare, stand, 763)
  assert.equal(hung(beside, spare, stand, 763), beside)
  // What stands on the ground has no use for it, whatever it takes.
  const lamp = block('shelf_mushroom', [ledge('up', [1, 0, 1, 15, 8, 15])])
  assert.notEqual(on(match([lamp], spare, stand, 763)).shelf_mushroom, 'iron_trapdoor')
})

// Its young looks are first in a game's list, and each comes in four ways.
const WALLS = ['north', 'south', 'west', 'east']
const mushrooms = () => block('shelf_mushroom', ['0', '1'].flatMap(age => WALLS.map(facing => look({ drawn: `${facing}_${age}`, props: { facing, age }, usual: age === '0' && facing === 'north' }))))

test('a young shelf mushroom goes on a rod that lies and was just struck, and a grown one near by over it', () => {
  const ROD = { class: 'LightningRodBlock', layer: 'cutout', states: { facing: [...WALLS, 'up', 'down'], powered: ['true', 'false'], waterlogged: ['true', 'false'] } }
  const { states } = spareOf(game({ stone: {}, lightning_rod: ROD }))
  states.forEach(s => { s.wet = s.props.waterlogged === 'true' })
  const found = hangs => { const b = mushrooms(); return { shown: [{ block: b, looks: b.looks.map((l, i) => ({ look: l, carrier: { block: 'tripwire', id: 100 + i, hangs, facts: facts() }, how: 'whole' })) }], left: [], free: [] } }
  const old = found(false)
  const on = onRods(old, states, id => id + 1000, 760)
  const [{ block: its, looks }] = on.shown
  for (const { look: { props }, carrier: c } of looks) {
    if (props.age === '1') { assert.equal(c.block, 'tripwire'); continue }
    assert.deepEqual([c.block, c.props.facing, c.props.powered, c.props.waterlogged, c.as], ['lightning_rod', props.facing, 'true', 'false', c.id + 1000])
    // A real one is shown as one that wasn't struck.
    assert.deepEqual({ ...states[c.to].props }, { ...c.props, powered: 'false' })
  }
  // What it was on is free again.
  assert.deepEqual(on.free.map(c => c.id), [100, 101, 102, 103])
  assert.deepEqual(looks.map(({ look }) => rodUnder(on.shown, its, look)?.as), [undefined, undefined, undefined, undefined, ...looks.slice(0, 4).map(l => l.carrier.as)])
  // Not where it hangs on trapdoors, nor in a game without rods.
  const kept = found(true)
  assert.equal(onRods(kept, states, id => id, 761), kept)
  const none = onRods(found(false), states.slice(0, 1), id => id, 754)
  assert.ok(none.shown[0].looks.every(l => l.carrier.block === 'tripwire') && !none.free.length && rodUnder(none.shown, none.shown[0].block, none.shown[0].looks[4].look) === undefined)
})

test('a shelf mushroom in the hand puts down a locked hopper, which points to the wall it grows from', () => {
  const HOPPER = { class: 'HopperBlock', states: { enabled: ['true', 'false'], facing: ['down', ...WALLS] }, look: p => `hopper_${p.facing}` }
  const { spare } = spareOf(game({ stone: {}, hopper: HOPPER }))
  // One at work is what a player puts down, so that one is kept for real ones.
  assert.deepEqual([spare.length, new Set(spare.map(s => s.props.enabled))], [5, new Set(['false'])])
  const clicks = keptForClicks(spare, [mushrooms()], 760)
  assert.deepEqual(clicks.map(({ look: l, carrier: { props } }) => [props.facing, l?.props.facing, l?.props.age]), [['north', 'south', '0'], ['east', 'west', '0'], ['south', 'north', '0'], ['west', 'east', '0'], ['down', undefined, undefined]])
  const put = putDown(clicks, 760)
  assert.deepEqual(put.map(({ block: b, looks: [{ look: { states, parts }, how }] }) => [b.name, states, parts?.length, how]), [...Array(4).fill(['shelf_mushroom', [], undefined, 'whole']), ['air', [], 0, 'whole']])
  assert.equal(put[4].looks[0].look.bits, 'block/shelf_mushroom_particle')
  assert.deepEqual([keptForClicks(spare, [mushrooms()], 761), keptForClicks(spare, [mushrooms()], 404)], [[], []])
})

test('a grown shelf mushroom goes on a head on a wall where that comes closer, and keeps the trapdoor for one that is no block', () => {
  const boxes = { north: [[4, 4, 8, 12, 12, 16]], south: [[4, 4, 0, 12, 12, 8]] }
  const HEAD = { class: 'PlayerWallHeadBlock', layer: 'cutout', states: { facing: ['north', 'south'], powered: ['true', 'false'] }, look: () => 'skull', is: p => is({ collision: boxes[p.facing], outline: boxes[p.facing], solid: false, facing: p.facing }) }
  const { spare: heads } = spareOf(game({ player_wall_head: HEAD }))
  assert.deepEqual(heads.map(c => [c.props.facing, c.props.powered, c.by]), [['north', 'true', 'PlayerWallHeadBlock'], ['south', 'true', 'PlayerWallHeadBlock']])
  const thin = (age, facing, its) => ({ ...look({ opaque: false, shape: { shape: 'other', veil: 0 }, is: is({ solid: false, collision: its, outline: its, hard: 0, wall: facing }) }), drawn: `${facing}_${age}`, props: { facing, age } })
  // Its stem and its cap.
  const mushroom = block('shelf_mushroom', [thin('0', 'north', [[5, 8, 12, 11, 11, 16], [3, 9, 9, 13, 11, 16]]), thin('1', 'north', [[4, 6, 10, 12, 11, 16], [1, 8, 6, 15, 11, 16]]), thin('0', 'south', [[5, 8, 0, 11, 11, 4], [3, 9, 0, 13, 11, 7]]), thin('1', 'south', [[4, 6, 0, 12, 11, 6], [1, 8, 0, 15, 11, 10]])])
  const door = facing => ({ block: 'iron_trapdoor', props: { facing }, is: is({ collision: [facing === 'north' ? [0, 0, 13, 16, 16, 16] : [0, 0, 0, 16, 16, 3]], outline: [facing === 'north' ? [0, 0, 13, 16, 16, 16] : [0, 0, 0, 16, 16, 3]], solid: false }), facts: facts({ class: 'TrapDoorBlock' }), wet: false })
  const stand = l => door(l.props.facing)
  const found = () => ({ shown: [{ block: mushroom, looks: mushroom.looks.map((l, i) => ({ look: { ...l, states: [i] }, carrier: { ...door(l.props.facing), id: i }, cost: i % 2 ? 6.5 : 3.9, how: 'whole' })), cost: 5.2 }], left: [], doubles: [], free: [] })
  const got = closer(found(), heads, stand, 776)
  // There are as many as it has sides, and the grown one gains more by them.
  assert.deepEqual(got.shown[0].looks.map(l => [l.look.props.age, l.look.props.facing, l.carrier.block, l.carrier.props.facing]), [['0', 'north', 'iron_trapdoor', 'north'], ['1', 'north', 'player_wall_head', 'north'], ['0', 'south', 'iron_trapdoor', 'south'], ['1', 'south', 'player_wall_head', 'south']])
  assert.ok(got.shown[0].cost < 5.2)
  // The pack draws it on both, and no state of the server's goes as the trapdoor.
  assert.deepEqual([got.besides.map(({ looks: [{ look, carrier }] }) => [look.drawn, look.states.length, carrier.id]), got.free], [[['north_1', 0, 1], ['south_1', 0, 3]], []])
  // No client with heads lacks a mushroom, or lets it have none.
  assert.equal(closer(found(), [], stand, 776).besides, undefined)
  const none = { shown: [], left: [], doubles: [], free: [] }
  assert.equal(closer(none, heads, stand, 776), none)
})

test('what takes a click goes on what takes one, from 1.19.4 on, and what takes none on what takes none', () => {
  const does = { does: { useWithoutItem: 'its' } }
  const { spare } = spareOf(game({ target: TARGET, note_block: { class: 'NoteBlock', states: { powered: ['true', 'false'] }, ...does } }))
  const on = (name, own, protocol) => match([block(name, [look()], own)], spare, () => now, protocol).shown[0].looks[0].carrier.block
  assert.deepEqual([762, 761].map(p => on('crafter', does, p)), ['note_block', 'target'])
  assert.equal(on('chiseled_soulshale', {}, 762), 'target')
  // One opens for operators in creative mode alone.
  assert.equal(on('test_block', does, 762), 'target')
  // A door goes on a door, but not on one of iron, which no hand opens.
  const door = own => ({ class: 'DoorBlock', states: { open: ['true', 'false'], powered: ['true', 'false'] }, look: p => `${own}_${p.open}`, is: p => is({ open: p.open, solid: false }), ...does })
  const doors = spareOf(game({ iron_door: { ...door('iron'), sound: 'copper' }, oak_door: { ...door('oak'), sound: 'wood' } })).spare
  const newer = block('oxidized_copper_door', ['true', 'false'].map(open => ({ ...look({ is: is({ open, solid: false }), opaque: false }), drawn: `copper_${open}`, props: { open, powered: 'false' } })), { class: 'DoorBlock', sound: 'copper', ...does })
  const goes = protocol => [...new Set(match([newer], doors, l => ({ ...now, is: l.is }), protocol).shown[0].looks.map(l => l.carrier.block))]
  assert.deepEqual([goes(761), goes(762)], [['iron_door'], ['oak_door']])
})

test('what is as low and as wide as a bed goes on a daylight detector, and the pillow somebody sleeps on stays a bed', () => {
  const low = (high, more = {}) => is({ collision: [[0, 0, 0, 16, high, 16]], outline: [[0, 0, 0, 16, high, 16]], solid: false, hides: false, ...more })
  const straw = high => block('straw_bed', [look({ is: low(high), opaque: false, shape: { shape: 'model', veil: 0 } })], { class: 'StrawBedBlock' })
  const detector = { id: 5, to: 4, block: 'daylight_detector', props: { inverted: 'false', power: '1' }, is: low(6), facts: facts({ class: 'DaylightDetectorBlock' }), wet: false }
  const bed = () => ({ block: 'yellow_bed', props: {}, is: low(9), facts: facts({ class: 'BedBlock' }), wet: false })
  assert.deepEqual([4, 5, 9].map(high => match([straw(high)], [detector], bed, 776).shown.length), [1, 1, 0])
  const states = { part: ['head', 'foot'], occupied: ['true', 'false'] }
  const g = game({ straw_bed: { class: 'StrawBedBlock', states } })
  assert.deepEqual(looked(g.jar, g.list[0], g.facts, () => null).looks.flatMap(l => l.states), [1, 2, 3])
})

test('no block that is dark goes on one that shines', () => {
  const lamp = { ...TARGET, is: () => is({ light: 15 }) }
  const why = (light, standIn) => match([block('new', [look({ is: is({ light }) })])], spareOf(game({ lamp })).spare, () => ({ ...now, is: is({ light: standIn }) }), 777).left[0]?.why
  assert.deepEqual([why(0, 0), why(15, 0), why(0, 15)], ['light', undefined, undefined])
})

test('ice that no older game has goes on nothing that slides less than its stand-in', () => {
  const why = (friction, standIn) => match([block('blue_ice', [look()], { friction: 0.989 })], spareOf(game({ target: { ...TARGET, friction } })).spare, () => ({ ...now, facts: facts({ friction: standIn }) }), 340).left[0]?.why
  assert.deepEqual([why(0.6, 0.98), why(0.98, 0.98), why(0.6, 0.6), why(0.6, 0.989)], ['shape', undefined, undefined, 'shape'])
})

test('with armor stands leaves go first, then what is farthest from its stand-in, and planks before other building blocks', () => {
  const list = ['deepslate_bricks', 'cherry_planks', 'red_poplar_leaves', 'azalea', 'crafter', 'mud', 'deepslate_iron_ore'].map(name => block(name, [look()]))
  const often = new Map(list.map(b => [b.name, { mud: { place: 0, files: 9, wild: 9 }, red_poplar_leaves: { place: 1, files: 3, wild: 3 }, azalea: { place: 1, files: 9, wild: 9 } }[b.name] ?? { place: 2, files: 0, wild: 0 }]))
  assert.deepEqual(fromAfar(list, often, b => ({ cherry_planks: 1, azalea: 11, deepslate_bricks: 23 }[b.name] ?? 30)).map(b => b.name), ['red_poplar_leaves', 'mud', 'cherry_planks', 'deepslate_bricks', 'azalea', 'crafter', 'deepslate_iron_ore'])
})

test('with armor stands what players sow waits for what lies in the woods', () => {
  const list = ['torchflower_crop', 'leaf_litter'].map(name => block(name, [look()]))
  const often = new Map(list.map(b => [b.name, { place: 1, files: 4, wild: 4 }]))
  assert.deepEqual(fromAfar(list, often, b => b.name === 'leaf_litter' ? 10 : 30).map(b => b.name), ['leaf_litter', 'torchflower_crop'])
})

test('from 1.17 on the tools that dig a block are those the server names', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-facts-'))
  const one = { states: [[1, [0, 0, 0, 0, true, 1, false, false, false]]] }
  fs.writeFileSync(path.join(folder, 'old.json'), JSON.stringify({ shapes: [[]], blocks: { chorus_flower: { ...one, dug: 'sword' }, grass: { ...one, dug: 'hoe' } } }))
  const jar = { files: new Map() }
  const server = new Map([['chorus_flower', { dug: ['axe'] }]])
  const dug = facts => [...facts].map(([name, f]) => [name, ...f.dug])
  assert.deepEqual(dug(factsOf(folder, 'old', jar)), [['chorus_flower', 'sword'], ['grass', 'hoe']])
  assert.deepEqual(dug(factsOf(folder, 'old', jar, server)), [['chorus_flower', 'axe'], ['grass', 'hoe']])
  fs.rmSync(folder, { recursive: true })
})

test('what is drawn alike shares a state', () => {
  const { spare } = spareOf(game({ target: TARGET }))
  const { shown, free } = match([block('copper', [look({ name: 'x' })]), block('waxed_copper', [look({ name: 'x' })])], spare, () => now, 754)
  assert.equal(shown[0].looks[0].carrier, shown[1].looks[0].carrier)
  assert.equal(free.length, 2)
})

test('two slabs on each other go where their whole block goes, and one stays what it was', () => {
  const { spare } = spareOf(game({ target: TARGET }))
  const slab = (name, own) => block(`${name}_slab`, ['bottom', 'double'].map(type => {
    const whole = type === 'double'
    return look({ name: whole ? name : `${name} ${type}`, props: { type }, opaque: whole, shape: { shape: whole ? 'cube' : 'boxes', veil: 0 }, is: whole ? is() : is({ outline: [[0, 0, 0, 16, 8, 16]] }) })
  }), { class: 'SlabBlock', ...own })
  const found = match([slab('slate'), block('slate', [look({ name: 'slate' })]), slab('chalk')], spare, () => now, 754)
  assert.deepEqual(found.shown.map(s => s.block.name), ['slate'])
  assert.deepEqual(found.left.map(l => l.block.name), ['slate_slab', 'chalk_slab'])
  assert.deepEqual(found.doubles.map(d => [d.look.drawn, d.look.props.type, d.carrier]), [['slate', 'double', found.shown[0].looks[0].carrier]])
  assert.equal(found.free.length, 2)
})

test('no carrier is worse than the stand-in where the player would feel it', () => {
  const why = (carrier, wanted, own = {}, protocol = 754) => match([block('new', [look(wanted)], own)], spareOf(game({ target: { ...TARGET, ...carrier } })).spare, () => ({ ...now, is: wanted.is ?? now.is }), protocol).left[0]?.why
  assert.equal(why({}, {}), undefined)
  // To fall through what the server has, or bump into what it hasn't.
  assert.equal(why({ is: () => is({ collision: [], solid: false }) }, {}), 'shape')
  assert.equal(why({ is: () => is({ solid: false }) }, { is: is({ collision: [] }), opaque: false, shape: { shape: 'planes', veil: 0 } }), 'shape')
  // Holes would be black.
  assert.equal(why({ is: () => is({ solid: false }) }, { opaque: false, shape: { shape: 'clear cube', veil: 1 } }), 'clear')
  assert.equal(why({ is: () => is({ solid: false }), layer: 'cutout' }, { opaque: false, shape: { shape: 'clear cube', veil: 1 } }), undefined)
  assert.equal(why({}, { is: is({ light: 15 }) }), 'light')
  // From 1.19 on a block that breaks at a touch flickers until the server is through.
  assert.equal(why({ is: () => is({ hard: 0 }) }, { is: is({ hard: 3 }) }, {}, 754), undefined)
  assert.equal(why({ is: () => is({ hard: 0 }) }, { is: is({ hard: 3 }) }, {}, 767), 'quick')
  assert.equal(why({ is: () => is({ hard: 0 }) }, { is: is({ hard: 0.5 }) }, {}, 767), undefined)
})

test('a button only goes where a click finds it', () => {
  const half = { is: () => is({ outline: [[0, 0, 0, 16, 8, 16]], collision: [], solid: false }) }
  const wanted = { is: is({ outline: [[5, 6, 0, 11, 10, 2]], collision: [], solid: false }), opaque: false }
  const why = type => match([block('new', [look(wanted)], { class: type })], spareOf(game({ target: { ...TARGET, ...half } })).spare, () => now, 754).left[0]?.why
  assert.equal(why('ButtonBlock'), 'shape')
  assert.equal(why('Block'), undefined)
})

// Outlines of the games' own blocks, in sixteenths.
const OUTLINES = {
  whole: CUBE,
  litter: [[0, 0, 0, 8, 1, 8]],
  flower: [[5, 0, 5, 11, 10, 11]],
  bush: [[2, 0, 2, 14, 13, 14]],
  cane: [[2, 0, 2, 14, 16, 14]],
  bud: [[0, 4, 4, 3, 12, 12]],
  hanging: [[7, 7, 7, 9, 16, 9]],
  wire: [[0, 1, 0, 16, 2.5, 16]],
  plate: [[1, 0, 1, 15, 0.5, 15]],
  // Against the floor and all four walls.
  clump: [[0, 0, 0, 16, 1, 16], [0, 1, 0, 1, 16, 16], [1, 1, 0, 16, 16, 1], [1, 1, 15, 16, 16, 16], [15, 1, 1, 16, 16, 15]]
}

test('how often a click goes past is told by the outlines', () => {
  const past = (real, shown) => missed(OUTLINES[real], OUTLINES[shown])
  for (const name of Object.keys(OUTLINES)) assert.equal(past(name, name), 0)
  // Leaf litter that lies on the ground, and what 1.19 showed it on until December 2026.
  assert.ok(past('litter', 'hanging') > 0.95)
  assert.ok(past('litter', 'wire') < 0.2 && past('litter', 'plate') < 0.4)
  // A bud on a wall and a plate on the floor, as 1.14 to 1.16.5 had it. A clump on the walls seen from inside.
  for (const [real, shown] of [['bud', 'plate'], ['clump', 'wire'], ['flower', 'hanging'], ['bush', 'hanging']]) assert.ok(past(real, shown) > PAST, `${real} on ${shown}`)
  for (const [real, shown] of [['flower', 'bush'], ['flower', 'cane'], ['clump', 'whole'], ['litter', 'whole']]) assert.ok(past(real, shown) < 0.1, `${real} on ${shown}`)
  // What it lies against is behind it, so nobody looks from there.
  assert.deepEqual(['litter', 'bud', 'hanging', 'whole'].map(name => held(OUTLINES[name])), [[2], [0], [3], []])
})

test('a plant is looked at in the middle of its block, wherever the game moves it', () => {
  const moved = is({ outline: [[1, 0, 1, 7, 10, 7]], moved: true })
  assert.deepEqual(atRest(moved), OUTLINES.flower)
  assert.equal(atRest(moved), atRest(is({ outline: moved.outline, moved: true })))
  assert.equal(atRest(is({ outline: OUTLINES.bud })), OUTLINES.bud)
  // A quarter of a block is two eighths. One that doesn't move has none.
  assert.deepEqual([moved, is({ outline: [[3, 0, 3, 9, 11, 9]], moved: true }), is({ outline: moved.outline }), is({ outline: [], moved: true })].map(leans), [2, 1, 0, 0])
})

test('no block goes where a click on it hits what is behind', () => {
  // A plant that hangs has a state to spare, and one that stands a second.
  const plant = (outline, own = {}) => ({ class: 'TargetBlock', states: { power: ['0', '1'] }, is: () => is({ collision: [], outline, solid: false, hard: 0 }), layer: 'cutout', ...own })
  const litter = { ...look({ name: 'litter', is: is({ collision: [], outline: OUTLINES.litter, solid: false, hard: 0 }), opaque: false }), shape: { shape: 'planes', veil: 1, still: true, covers: {} } }
  const stands = { ...now, is: is({ collision: [], outline: OUTLINES.bush, solid: false, hard: 0 }) }
  const on = blocks => match([block('leaf_litter', [litter])], spareOf(game(blocks)).spare, () => stands, 760)
  assert.equal(on({ propagule: plant(OUTLINES.hanging) }).left[0].why, 'shape')
  // Also where the stand-in is further off.
  const both = on({ propagule: plant(OUTLINES.hanging), tripwire: plant(OUTLINES.wire, { sound: 'wool' }) })
  assert.deepEqual(both.shown.map(s => s.looks[0].carrier.block), ['tripwire'])
})

test('the middle of a high look has to be on its carrier as well', () => {
  // Moss that climbs the wall in the south, on a crop half as high and on one that fills its place.
  const climbing = [[0, 0, 15, 16, 16, 16]]
  const crop = high => [[0, 0, 0, 16, high, 16]]
  assert.ok(missed(climbing, crop(7)) < PAST && besideMiddle(climbing, crop(7)) > 0.45, `${missed(climbing, crop(7))} ${besideMiddle(climbing, crop(7))}`)
  assert.equal(besideMiddle(climbing, crop(16)), 0)
  assert.equal(besideMiddle(climbing, climbing), 0)
  // With a low piece on the wall beside it, the point is still the middle of the high one.
  const low = [[0, 0, 0, 1, 10, 16], ...climbing]
  assert.ok(besideMiddle(low, crop(7)) > 0.45, `${besideMiddle(low, crop(7))}`)
})

test('where to click is the middle of the largest part, and which side it lies against', () => {
  const states = [is({ outline: OUTLINES.litter }), is({ outline: OUTLINES.litter }), is({ outline: OUTLINES.bud }), is(), is({ outline: [] }), is({ outline: OUTLINES.clump })]
  const known = new Map([['litter', { count: states.length, at: n => states[n] }], ['stone', { count: 1, at: () => is() }]])
  assert.deepEqual(aims(known, ['stone', 'litter']), { litter: [[2, [4, 0.5, 4], 'd'], [1, [1.5, 8, 8], 'w'], [2], [1, [8, 0.5, 8], 'wedns']] })
})

// A picture two dots wide, each row's dots said as how much of them shows.
const picture = (...rows) => painted([9, 9, 9], ...rows)
function painted (rgb, ...rows) {
  const chunk = (type, body) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length); head.write(type, 4, 'latin1'); return Buffer.concat([head, body, Buffer.alloc(4)]) }
  const size = Buffer.from([0, 0, 0, 2, 0, 0, 0, rows.length, 8, 6, 0, 0, 0])
  const data = Buffer.from(rows.flatMap(([a, b]) => [0, ...rgb, a, ...rgb, b]))
  return Buffer.concat([Buffer.alloc(8), chunk('IHDR', size), chunk('IDAT', deflateSync(data))])
}

/** A jar with `models` and `pictures`, each by its name after `block/`. */
function jarOf (models, pictures) {
  return {
    has: f => /^models/.test(f) ? f.slice(13, -5) in models : f.slice(15, -4) in pictures,
    json: f => models[f.slice(13, -5)],
    read: f => pictures[f.slice(15, -4)]
  }
}

test('newer doors go on older ones by color, so that all of them together are as near as can be', () => {
  // The first is nearest to the first column too, but the second would have to go far for that.
  assert.deepEqual(nearest([[1, 2, 9], [1, 10, 9]]), [1, 0])
  assert.deepEqual(nearest([]), [])
  const GRAY = { black: 0, dark: 60, light: 200, white: 255 }
  const model = name => ({ textures: { all: `block/${name}` }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: FACES }] })
  const jar = jarOf(Object.fromEntries(Object.keys(GRAY).map(n => [n, model(n)])), Object.fromEntries(Object.entries(GRAY).map(([n, v]) => [n, painted([v, v, v], [255, 255])])))
  const halves = ['half=lower', 'half=upper']
  const client = { ...jar, json: f => /^blockstates/.test(f) ? { variants: Object.fromEntries(halves.map(h => [h, { model: f.slice(12, -10) }])) } : jar.json(f) }
  const old = name => halves.map(h => ({ block: `${name}_door`, line: `${name}_door#${h}?powered=true`, alone: true, facts: facts({ class: 'DoorBlock' }) }))
  const [black, white] = ['black', 'white'].map(old)
  const on = (name, [lower, upper]) => {
    const looks = halves.map(() => ({ parts: [{ model: `block/${name}` }] }))
    return { block: { name: `${name}_door`, facts: facts({ class: 'DoorBlock' }), looks }, looks: [{ look: looks[0], carrier: lower }, { look: looks[1], carrier: upper }] }
  }
  const stone = { block: { name: 'stone', facts: facts(), looks: [] }, looks: [{ carrier: { block: 'other', facts: facts() } }] }
  const shown = [on('light', black), stone, on('dark', white)]
  pairUp(shown, [...black, ...white, stone.looks[0].carrier], jar, client)
  assert.deepEqual(shown.map(s => s.looks.map(l => l.carrier.line ?? l.carrier.block)), [white.map(c => c.line), ['other'], black.map(c => c.line)])
})

test('holes are cut out where the carrier has none, and where they would hide what is behind', () => {
  const plant = { opaque: false, shape: { shape: 'planes', veil: 1, still: true, covers: {} } }
  const carrier = (layer, own = {}) => ({ facts: facts({ layer }), is: is({ solid: false, ...own }) })
  assert.equal(way(plant, carrier('cutout'), 754), 'whole')
  assert.equal(way(plant, carrier('solid'), 754), 'pieces')
  assert.equal(way(plant, carrier('tripwire'), 754), 'pieces')
  assert.equal(way(plant, carrier('tripwire'), 767), 'whole')
  assert.equal(way({ ...plant, shape: { ...plant.shape, still: false } }, carrier('solid'), 754), 'clear')
  assert.equal(way({ ...plant, shape: { ...plant.shape, veil: 2 } }, carrier('solid'), 754), 'clear')
  // Leaves up to 1.12.2 can hide the ground under them.
  assert.equal(way(plant, { ...carrier('cutout'), whole: true }, 340), 'shape')
  assert.equal(way({ ...plant, shape: { ...plant.shape, shape: 'clear cube' } }, { ...carrier('cutout'), whole: true }, 340), 'whole')
})

test('a look covers what its carrier keeps the game from drawing', () => {
  const plate = { hides: 1, solid: false, outline: [[0, 0, 0, 16, 8, 16]] }
  const carrier = own => ({ facts: facts({ layer: 'cutout' }), is: is({ ...plate, ...own }) })
  const box = (from, to, faces = FACES) => jarOf({ a: { textures: { all: 'block/a' }, elements: [{ from, to, faces }] } }, { a: picture([255, 255], [255, 255]) })
  const on = (jar, own, turn = {}) => way({ opaque: false, shape: shapeOf(jar, [{ model: 'block/a', ...turn }]) }, carrier(own), 767)
  assert.equal(on(box([0, 0, 0], [16, 8, 16])), 'whole')
  assert.equal(on(box([0, 0, 0], [16, 12, 16])), 'whole')
  assert.equal(on(box([0, 0, 0], [16, 7, 16])), 'shape')
  assert.equal(on(box([1, 0, 0], [16, 8, 16])), 'shape')
  assert.equal(on(box([1, 0, 0], [16, 8, 16]), { hides: 0 }), 'whole')
  // Nothing that stands in the middle of a block hides a side of the next.
  assert.equal(on(box([4, 4, 4], [8, 8, 8]), { outline: [[1, 0, 1, 15, 16, 15]] }), 'whole')
  // Turned as the file with its states turns it: what faces north goes down, and east by a turn around y.
  const north = box([0, 0, 0], [16, 16, 3])
  const sides = turn => Object.entries(shapeOf(north, [{ model: 'block/a', ...turn }]).covers).filter(([, dots]) => dots === (1n << 256n) - 1n).map(([side]) => side)
  assert.deepEqual([{}, { x: 90 }, { x: 270 }, { y: 90 }, { x: 90, y: 90 }].map(sides), [['north'], ['down'], ['up'], ['east'], ['down']])
  assert.equal(reach([[[0, 0, 0], [16, 1, 1]]], 'down'), 0x0001000100010001000100010001000100010001000100010001000100010001n)
})

test('a block built of parts is as good as a whole one when no side has a gap', () => {
  const plane = (from, to, side) => ({ textures: { all: 'block/a' }, elements: [{ from, to, faces: { [side]: { texture: '#all' } } }] })
  const { north, ...others } = FACES
  const jar = jarOf({
    body: { textures: { all: 'block/a' }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: others }] },
    left: plane([0, 0, 0], [8, 16, 0], 'north'),
    right: plane([8, 0, 0], [16, 16, 0], 'north'),
    deep: plane([8, 0, 1], [16, 16, 1], 'north'),
    away: plane([8, 0, 0], [16, 16, 0], 'south'),
    holed: { ...plane([8, 0, 0], [16, 16, 0], 'north'), textures: { all: 'block/b' } }
  }, { a: picture([255, 255], [255, 255]), b: picture([0, 255], [255, 255]) })
  const whole = (names, turn = {}) => shapeOf(jar, names.map(name => ({ model: `block/${name}`, ...turn }))).wrapped
  assert.ok(north && whole(['body', 'left', 'right']) && whole(['body', 'left', 'right'], { y: 90 }))
  for (const last of ['left', 'deep', 'away', 'holed']) assert.equal(whole(['body', 'left', last]), false, last)
})

test('a model in pieces is the whole one dot for dot', () => {
  const pictures = { a: picture([255, 0], [255, 255]), moves: picture([255, 0], [255, 255], [255, 255], [255, 255]), glass: picture([255, 99], [255, 255]) }
  const face = (uv, own = {}) => ({ south: { uv, texture: '#all', ...own } })
  const model = (...elements) => ({ textures: { all: 'block/a' }, elements })
  const whole = model({ from: [0, 0, 8], to: [16, 16, 8], faces: face([0, 0, 16, 16]) })
  const jar = jarOf({
    whole,
    pieces: model({ from: [0, 0, 8], to: [8, 16, 8], faces: face([0, 0, 8, 16]) }, { from: [8, 0, 8], to: [16, 8, 8], faces: face([8, 8, 16, 16]) }),
    moved: model({ from: [0, 0, 8], to: [8, 16, 8], faces: face([0, 0, 8, 16]) }, { from: [8, 8, 8], to: [16, 16, 8], faces: face([8, 8, 16, 16]) }),
    mirrored: model({ from: [0, 0, 8], to: [8, 16, 8], faces: face([8, 0, 0, 16]) }, { from: [8, 0, 8], to: [16, 8, 8], faces: face([8, 8, 16, 16]) }),
    colored: model({ from: [0, 0, 8], to: [16, 16, 8], faces: face([0, 0, 16, 16], { tintindex: 0 }) })
  }, pictures)
  const of = (name, plain) => dots(jar, jar, [{ model: `block/${name}` }], plain)
  assert.equal(of('pieces'), of('whole'))
  assert.notEqual(of('moved'), of('whole'))
  assert.notEqual(of('colored'), of('whole'))
  assert.equal(of('colored', true), of('whole'))
  assert.deepEqual(['a', 'moves', 'glass'].map(name => still(jar, `block/${name}`)), [true, false, false])
})

test('a picture the file locks is turned before it is cut', () => {
  const model = (...elements) => ({ textures: { all: 'block/a' }, elements })
  // A vein lies against the north, and its file turns it to the other sides with the picture upright.
  const sheet = (from, to, north, south) => ({ from, to, faces: { north: { uv: north, texture: '#all' }, south: { uv: south, texture: '#all' } } })
  const jar = jarOf({
    vein: model(sheet([0, 0, 1], [16, 16, 1], [16, 0, 0, 16], [0, 0, 16, 16])),
    pieces: model(sheet([0, 8, 1], [8, 16, 1], [8, 0, 0, 8], [0, 0, 8, 8]), sheet([0, 0, 1], [16, 8, 1], [16, 8, 0, 16], [0, 8, 16, 16])),
    // The same with the picture on the north turned by a half, as the engine cuts it.
    half: model(
      { from: [8, 0, 1], to: [16, 8, 1], faces: { north: { uv: [0, 8, 8, 0], texture: '#all' } } },
      { from: [0, 8, 1], to: [16, 16, 1], faces: { north: { uv: [0, 16, 16, 8], texture: '#all' } } },
      { from: [0, 8, 1], to: [8, 16, 1], faces: { south: { uv: [0, 0, 8, 8], texture: '#all' } } },
      { from: [0, 0, 1], to: [16, 8, 1], faces: { south: { uv: [0, 8, 16, 16], texture: '#all' } } }
    )
  }, { a: picture([255, 0], [255, 255]) })
  const of = (name, turn) => dots(jar, jar, [{ model: `block/${name}`, ...turn }])
  const none = { down: 0, up: 0, north: 0, south: 0, west: 0, east: 0 }
  // Around y a picture on the four sides stays upright by itself. On top it turns back.
  assert.deepEqual([{}, { y: 90 }, { y: 180 }].map(locks), [none, { ...none, down: 1, up: 3 }, { ...none, down: 2, up: 2 }])
  for (const y of [0, 90, 180, 270]) assert.equal(of('pieces', { y }), of('vein', { y, uvlock: true }))
  for (const x of [90, 270]) {
    assert.deepEqual([locks({ x }).north, locks({ x }).south], [2, 0])
    assert.equal(of('half', { x }), of('vein', { x, uvlock: true }))
    // The lock moves the picture on the pieces, not the pieces.
    assert.notEqual(of('pieces', { x, uvlock: true }), of('vein', { x, uvlock: true }))
  }
})

test('a block made of parts keeps them for every state that is not lent', () => {
  const all = ['0', '1', '2'].flatMap(age => ['true', 'false'].map(up => ({ age, up })))
  const lent = { props: { age: '1', up: 'false' }, all, free: ['age'] }
  const own = [{ when: { up: 'true' }, apply: 'wall' }, { when: { OR: [{ up: 'true' }, { up: 'false' }] }, apply: 'side' }, { apply: 'glow' }]
  const left = partsLeft(own, [lent])
  for (const props of all) assert.deepEqual(partsOf({ multipart: left }, props), props.age === '1' && props.up === 'false' ? [] : partsOf({ multipart: own }, props))
})

test('fire on the ground lends its age to fire of another color, and to nothing else', () => {
  const flat = is({ collision: [], outline: [], solid: false, hides: false, light: 15 })
  const g = game({ fire: { class: 'FireBlock', sound: 'wool', states: { age: ['0', '1'], up: ['true', 'false'] }, is: () => flat } })
  const { spare } = spareOf(g)
  assert.deepEqual(spare.map(s => [s.id, s.to]), [[3, 1]])
  const thin = { is: is({ collision: [], outline: [[0, 0, 0, 16, 1, 16]], solid: false, hides: false, light: 10 }), opaque: false, shape: { shape: 'cross', veil: 0 } }
  const there = () => ({ block: 'fire', props: {}, is: flat, facts: facts({ class: 'FireBlock' }), wet: false })
  const found = match([block('soul_fire', [look(thin)], { class: 'SoulFireBlock', sound: 'wool' }), block('petals', [look({ ...thin, name: 'petals' })], { class: 'FlowerBedBlock' })], [...spare, { ...spare[0], id: 9 }], there, 498)
  assert.deepEqual(found.shown.map(s => s.block.name), ['soul_fire'])
})

test('a pack that changes a real block, or misses a look, is found', () => {
  const g = game({ target: TARGET })
  const newest = game({ sulfur: {} })
  const { spare } = spareOf(g)
  const shown = [{ block: { name: 'sulfur' }, looks: [{ look: { props: {} }, carrier: spare[0] }] }]
  const said = variants => {
    const files = new Map(Object.entries({
      'assets/minecraft/blockstates/target.json': { variants },
      'assets/minecraft/models/block/sulfur.json': newest.jar.json('models/block/sulfur.json')
    }))
    return strangers({ files, readPath: p => files.has(p) ? JSON.stringify(files.get(p)) : undefined }, g.jar, newest.jar, shown, g.list)
  }
  const model = 'minecraft:block/sulfur'
  assert.deepEqual(said({ 'power=1': { model } }), [])
  assert.match(said({ 'power=2': { model } }).join(), /"power":"1".* isn't drawn as sulfur.*"power":"2".* isn't drawn as the client does/s)
  assert.match(said({ 'power=1': { model }, 'power=9': { model } }).join(), /the block is never power=9/)
  assert.match(said({}).join(), /isn't drawn as sulfur/)
})

test('every look in the engine\'s table has a state no real block has', () => {
  for (const protocol of [47, ...CLIENTS.filter(c => c.blocks).flatMap(c => c.protocols)]) {
    const { looks, real } = shownOn(protocol)
    assert.ok(looks.length > 0)
    const lent = new Set(real.map(p => p[0]))
    for (const [id, carrier] of looks) assert.ok(id !== carrier && lent.has(carrier) || looks.some(l => l[0] === carrier))
    for (const [id, twin] of real) assert.ok(!lent.has(twin), `${id} goes as ${twin}, which goes as another`)
  }
})
