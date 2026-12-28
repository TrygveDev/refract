// The rules of their own that 1.8 to 1.12.2 have, on made-up blocks: none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { stateFile } from './blocks.js'
import { wetness } from './carriers.js'
import { CLIENTS } from './clients.js'
import { blocks, stateOf, states, statesOf } from './data.js'
import { match } from './match.js'
import { drawnHere, joined, oldCarriers, partsOfLine, readLine, upright } from './old.js'
import { shownOn } from './shown.js'
import { oldStrangers } from './verify.js'
import { inOrder } from './wanted.js'

const CUBE = [[0, 0, 0, 16, 16, 16]]
const is = own => Object.freeze({ collision: CUBE, outline: CUBE, light: 0, dims: 15, solid: true, hard: 1, moved: false, hides: true, key: JSON.stringify(own ?? {}), ...own })
const facts = own => ({ class: 'Block', does: {}, sound: 'stone', friction: 0.6, layer: 'solid', tool: false, dug: ['pickaxe'], ...own })
const faces = Object.fromEntries(['down', 'up', 'north', 'south', 'west', 'east'].map(side => [side, { texture: '#all' }]))

/** A client's jar with `files`: name without its end => what is in it. */
function jarOf (files) {
  const all = new Map(Object.entries(files).map(([name, json]) => [`${name}.json`, json]))
  return { has: f => all.has(f), json: f => all.get(f) }
}
const cube = picture => ({ textures: { all: picture }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces }] })

// Two double slabs by their numbers, 0 with a seam and 8 without, as whole stone looks, and stone.
const slabs = (own = {}) => {
  const slab = (id, line, more = {}) => ({ id, block: 'smooth_stone_slab', props: { type: 'double' }, line, placed: false, is: is(), facts: facts({ class: 'SlabBlock' }), wet: false, ...more })
  const all = [slab(0, 'slab#seam'), slab(8, 'slab#all', own), { id: 16, block: 'smooth_stone', props: {}, line: 'stone#normal', placed: false, is: is(), facts: facts(), wet: false }]
  const jar = jarOf({
    'blockstates/slab': { variants: { seam: { model: 'seam' }, all: { model: 'whole' } } },
    'blockstates/stone': { variants: { normal: { model: 'whole' } } },
    'models/block/seam': cube('blocks/seam'),
    'models/block/whole': cube('blocks/whole')
  })
  return oldCarriers(jar, all, [16, 0, 8])
}

test('a line lends itself when all its states have a twin that looks and acts the same', () => {
  const [spare, ...more] = slabs()
  assert.equal(more.length, 0)
  assert.deepEqual([spare.line, spare.ids, [...spare.twins], spare.as, spare.by], ['slab#all', [8], [[8, 16]], 2, 'two slabs'])
  // One that sounds otherwise doesn't, but for the oak slab only a command gives.
  const wood = { facts: facts({ class: 'SlabBlock', sound: 'wood' }) }
  assert.deepEqual(slabs(wood), [])
  assert.equal(slabs({ ...wood, block: 'petrified_oak_slab' }).length, 1)
  // Two slabs may take twice as long to dig, which the engine makes up for (engine/dig_speed.calx). Nothing else may, and none whose looks depend on the blocks beside it.
  assert.equal(slabs({ is: is({ hard: 2 }) }).length, 1)
  assert.deepEqual(slabs({ is: is({ hard: 2 }), props: { type: 'top' } }), [])
  assert.deepEqual(slabs({ placed: true }), [])
})

test('the oak slab only a command gives lends its line to the other, though its number is lower', () => {
  const slab = (id, block, line, sound) => ({ id, block, props: { type: 'top' }, line, placed: false, is: is(), facts: facts({ class: 'SlabBlock', sound }), wet: false })
  const jar = jarOf({ 'blockstates/old': { variants: { top: { model: 'top' } } }, 'blockstates/oak': { variants: { top: { model: 'top' } } }, 'models/block/top': cube('blocks/oak') })
  const spare = oldCarriers(jar, [slab(0, 'petrified_oak_slab', 'old#top', 'stone'), slab(8, 'oak_slab', 'oak#top', 'wood')], [0, 8])
  assert.deepEqual(spare.map(s => [s.line, [...s.twins], s.by]), [['old#top', [[0, 8]], 'petrified']])
})

// Oak leaves by their numbers from 1.9 on: 4 for those that stay, 8 for those the server is about to look at.
const every = [[false, true], [false, false], [true, true], [true, false]].map(([check, decays]) => `check_decay=${check},decayable=${decays}`)
const leaves = every.map((more, i) => ({ id: 288 + 4 * i, block: 'oak_leaves', props: { persistent: `${i % 2 === 1}` }, line: `oak_leaves#normal?${more}`, every, placed: false, is: is({ solid: false }), facts: facts({ class: 'LeavesBlock', sound: 'grass' }), wet: false }))
const tree = jarOf({ 'blockstates/oak_leaves': { variants: { normal: { model: 'oak_leaves' } } }, 'models/block/oak_leaves': cube('blocks/leaves_oak') })

test('from 1.9 on each state of a line lends itself, and leaves go as those a player puts down', () => {
  const spare = oldCarriers(tree, leaves, [288, 292, 296, 300])
  assert.deepEqual(spare.map(s => [s.id, s.ids, [...s.twins], s.as, s.whole]), [[300, [300], [[300, 292]], 3, true], [288, [288], [[288, 292]], 0, true], [296, [296], [[296, 292]], 2, true]])
  // On 1.8 they are one line, and the one kind of leaves there is.
  assert.deepEqual(oldCarriers(tree, leaves.map(({ every, ...s }) => ({ ...s, line: 'oak_leaves#normal' })), [288, 292, 296, 300]), [])
})

test('a line says which file and variant draws a state, and what a condition has to ask for besides', () => {
  assert.deepEqual(readLine('oak_leaves#normal'), { file: 'oak_leaves', variant: 'normal', props: {}, besides: undefined })
  assert.deepEqual(readLine('oak_door#half=lower,open=true?powered=true'), { file: 'oak_door', variant: 'half=lower,open=true', props: { half: 'lower', open: 'true' }, besides: { powered: 'true' } })
})

test('a file with parts says what each state of a line looks like, and the game\'s own look for the rest', () => {
  const newest = jarOf({ 'models/block/cherry_leaves': cube('block/cherry_leaves'), 'models/block/pale_oak_leaves': cube('block/pale_oak_leaves') })
  const path = 'assets/minecraft/blockstates/oak_leaves.json'
  // `Layers` looks for a client's file by its path.
  const files = new Map([['blockstates/oak_leaves', tree], ['models/block/oak_leaves', tree]].map(([name, jar]) => [`assets/minecraft/${name}.json`, jar.json(`${name}.json`)]))
  const client = { ...tree, files, readPath: name => JSON.stringify(files.get(name)) }
  const [cherry, pale] = ['cherry_leaves', 'pale_oak_leaves'].map(name => ({ name, facts: facts({ class: 'LeavesBlock' }) }))
  const spare = new Map(oldCarriers(tree, leaves, [288, 292, 296, 300]).map(s => [s.id, s]))
  const on = (block, carrier) => ({ block, looks: [{ look: { ...look({}), parts: [{ model: `block/${block.name}` }] }, carrier, how: 'whole' }] })
  const packed = shown => {
    const said = new Map(shown.map(({ block, looks: [{ carrier }] }) => [carrier, [{ model: `minecraft:block/${block.name}` }]]))
    return new Map([[path, stateFile({ client: tree }, 'oak_leaves', said)], ...['cherry_leaves', 'pale_oak_leaves'].map(name => [`assets/minecraft/models/block/${name}.json`, cube(`block/${name}`)])])
  }
  const faults = (own, shown) => oldStrangers({ files: own, readPath: path => own.has(path) ? JSON.stringify(own.get(path)) : undefined }, client, newest, shown)
  const one = [on(cherry, spare.get(288))]
  const own = packed(one)
  // What the player's own leaves look like comes first: the bits that fly off are always of the first part.
  assert.deepEqual(own.get(path).multipart.map(p => p.when), [{ OR: [{ check_decay: 'false|true', decayable: 'false' }, { check_decay: 'true', decayable: 'true' }] }, { check_decay: 'false', decayable: 'true' }])
  assert.equal(own.get(path).multipart[0].apply.model, 'oak_leaves')
  assert.equal(own.get(path).variants, undefined)
  assert.deepEqual(faults(own, one), [])
  // Where the rest differ in a single property, one condition has them all.
  const two = [...one, on(pale, spare.get(296))]
  assert.deepEqual(packed(two).get(path).multipart[0].when, { check_decay: 'false|true', decayable: 'false' })
  assert.deepEqual(faults(packed(two), two), [])
  // A state that is left out, or gets the look of another, is found.
  own.get(path).multipart[0].when.OR.pop()
  assert.match(faults(own, one).join(), /^assets\/minecraft\/blockstates\/oak_leaves\.json: normal\?check_decay=true,decayable=true isn't drawn as the client does$/)
  own.get(path).multipart[1].apply = { model: 'oak_leaves' }
  assert.match(faults(own, one).join(), /check_decay=false,decayable=true isn't drawn as cherry_leaves/)
})

// A door that opens to one side: its lower half by 0 to 3 for where it looks and 4 if it is open, its upper one by 8, 1 for the hinge and 2 for a signal.
const SIDES = ['east', 'south', 'west', 'north']
const signs = props => Object.entries(props).map(p => p.join('=')).join()
const every4 = ['false', 'true']
const doorOf = (block, file, at) => {
  const kin = SIDES.flatMap(facing => ['lower', 'upper'].flatMap(half => ['left', 'right'].flatMap(hinge => every4.flatMap(open => every4.map(powered => ({ props: { facing, half, hinge, open, powered }, is: is({ solid: false }) }))))))
  const state = (n, props) => ({ id: at + n, block, props, line: `${file}#facing=east,half=${props.half},hinge=right,open=false`, kin, placed: true, is: is({ solid: false, hard: 3 }), facts: facts({ class: 'DoorBlock', sound: 'wood', layer: 'cutout' }), wet: false })
  return [
    ...Array.from({ length: 8 }, (_, n) => state(n, { facing: SIDES[n % 4], half: 'lower', hinge: 'left', open: `${n > 3}`, powered: 'false' })),
    ...Array.from({ length: 4 }, (_, n) => state(8 + n, { facing: 'north', half: 'upper', hinge: n % 2 ? 'right' : 'left', open: 'false', powered: `${n > 1}` }))
  ]
}
const variants = (file, keys) => ({ [`blockstates/${file}`]: { variants: Object.fromEntries(keys.map((key, i) => [key, { model: file, y: i }])) } })
const doorKeys = SIDES.flatMap(facing => ['lower', 'upper'].flatMap(half => ['left', 'right'].flatMap(hinge => every4.map(open => signs({ facing, half, hinge, open })))))

test('from 1.9 on a door with a signal lends all its looks to a newer one, and only the upper half is another state', () => {
  const all = [...doorOf('oak_door', 'wooden_door', 1024), ...doorOf('iron_door', 'iron_door', 1136)]
  const jar = jarOf({ ...variants('wooden_door', doorKeys), ...variants('iron_door', doorKeys) })
  const spare = oldCarriers(jar, all, all.map(s => s.id))
  // None of iron: those games don't open it at a click.
  assert.deepEqual([spare.length, new Set(spare.map(s => s.block)).size, spare[0].only, spare[0].free], [32, 1, true, ['powered']])
  const on = (facing, half, hinge, open) => { const { id, ids, twins } = spare.find(s => s.line === `wooden_door#${signs({ facing, half, hinge, open })}?powered=true`); return [id, ids, [...twins]] }
  assert.deepEqual(on('south', 'lower', 'right', 'true'), [1029, [], []])
  assert.deepEqual(on('south', 'upper', 'right', 'true'), [1035, [1035], [[1035, 1033]]])
  assert.deepEqual(on('west', 'upper', 'left', 'false'), [1034, [1034], [[1034, 1032]]])
})

test('a gate with a signal lends itself, wall beside it or not', () => {
  const kin = SIDES.flatMap(facing => every4.flatMap(in_wall => every4.flatMap(open => every4.map(powered => ({ props: { facing, in_wall, open, powered }, is: is({ solid: false }) })))))
  const gates = Array.from({ length: 16 }, (_, n) => ({
    id: n, block: 'oak_fence_gate', props: { facing: SIDES[n % 4], in_wall: 'false', open: `${n % 8 > 3}`, powered: `${n > 7}` }, line: 'fence_gate#facing=east,in_wall=false,open=false', kin, placed: true, is: is({ solid: false }), facts: facts({ class: 'FenceGateBlock' }), wet: false
  }))
  const keys = SIDES.flatMap(facing => every4.flatMap(in_wall => every4.map(open => signs({ facing, in_wall, open }))))
  const spare = oldCarriers(jarOf(variants('fence_gate', keys)), gates, gates.map(s => s.id))
  assert.equal(spare.length, 16)
  assert.deepEqual(spare.filter(s => s.id === 13).map(s => [s.props.in_wall, [...s.twins]]), [['false', [[13, 5]]], ['true', [[13, 5]]]])
})

test('a fire that is a step older is soul fire on every side, and the game\'s own look goes for all other ages', () => {
  const ages = Array.from({ length: 16 }, (_, age) => `age=${age}`)
  const fire = ages.map((more, n) => ({ id: 816 + n, block: 'fire', props: { age: `${n}`, up: 'false' }, line: `fire#up=false?${more}`, every: ages, placed: true, is: is({ solid: false }), facts: facts({ class: 'FireBlock', sound: 'wool' }), wet: false }))
  const own = { multipart: [{ when: { up: false }, apply: { model: 'fire_floor' } }, { when: { OR: [{ up: true }, { up: false }] }, apply: [{ model: 'fire_side' }] }] }
  const jar = jarOf({ 'blockstates/fire': own })
  const [spare, ...more] = oldCarriers(jar, fire, fire.map(s => s.id))
  assert.deepEqual([more.length, spare.line, [...spare.twins], spare.as], [0, 'fire#?age=1', [[817, 816]], 1])
  const rest = '0|2|3|4|5|6|7|8|9|10|11|12|13|14|15'
  assert.deepEqual(stateFile({ client: jar }, 'fire', new Map([[spare, [{ model: 'minecraft:block/soul_floor' }, { model: 'minecraft:block/soul_side' }]]])), {
    multipart: [
      { when: { up: false, age: rest }, apply: { model: 'fire_floor' } },
      { when: { OR: [{ up: true, age: rest }, { up: false, age: rest }] }, apply: [{ model: 'fire_side' }] },
      { when: { age: '1' }, apply: { model: 'minecraft:soul_floor' } },
      { when: { age: '1' }, apply: { model: 'minecraft:soul_side' } }
    ]
  })
})

test('a line names its models without their folder', () => {
  const jar = jarOf({ 'blockstates/a': { variants: { normal: { model: 'one', y: 90 }, many: [{ model: 'refract:one' }, { model: 'two' }] } } })
  assert.deepEqual(partsOfLine(jar, 'a#normal'), [{ model: 'block/one', y: 90 }])
  assert.deepEqual(partsOfLine(jar, 'a#many'), [[{ model: 'refract:block/one' }, { model: 'block/two' }]])
  assert.deepEqual(partsOfLine(jar, 'a#none'), [])
})

test('models are joined when they lie alike and mean the same pictures by their names', () => {
  const jar = jarOf({ 'models/block/a': cube('block/a'), 'models/block/b': cube('block/b'), 'models/block/more': { ...cube('block/a'), textures: { all: 'block/a', top: 'block/top' } } })
  assert.equal(joined(jar, [{ model: 'block/a' }, { model: 'block/more' }]), true)
  assert.equal(joined(jar, [{ model: 'block/a' }, { model: 'block/b' }]), false)
  assert.equal(joined(jar, [{ model: 'block/a', y: 90 }, { model: 'block/more' }]), false)
  assert.equal(joined(jar, [[{ model: 'block/a' }], { model: 'block/more' }]), false)
})

const look = (props, own = {}) => ({ props, drawn: JSON.stringify(props), usual: props.axis === 'y', is: is(), opaque: true, shape: { shape: 'cube', veil: 0 }, states: [props.axis ?? props.part], ...own })
const block = (name, looks, own = {}) => ({ name, looks, facts: facts(own) })

test('stone that lies on its side stands up, and a trunk stays as it is', () => {
  const three = ['x', 'y', 'z'].map(axis => look({ axis }))
  const basalt = upright(block('basalt', three))
  assert.equal(basalt.looks.length, 1)
  assert.deepEqual([basalt.looks[0].props.axis, basalt.looks[0].states], ['y', ['x', 'y', 'z']])
  assert.equal(upright(block('log', three, { sound: 'wood' })).looks.length, 3)
  const two = [look({ part: 'a' }, { usual: true }), look({ part: 'b' })]
  assert.equal(upright(block('other', two)).looks.length, 2)
})

test('where little can be shown, what is in the wild goes before what is in buildings', () => {
  const often = new Map([['brick', { place: 1, files: 90, wild: 0 }], ['ore', { place: 1, files: 4, wild: 4 }], ['ground', { place: 0, files: 1, wild: 1 }], ['made', { place: 2, files: 0, wild: 0 }]])
  const list = ['made', 'brick', 'ore', 'ground'].map(name => block(name, [look({ part: 'a' })]))
  assert.deepEqual(inOrder(list, often).map(b => b.name), ['ground', 'brick', 'ore', 'made'])
  assert.deepEqual(inOrder(list, often, true).map(b => b.name), ['ground', 'ore', 'brick', 'made'])
  // What looks wrong on a stand goes before all of it.
  often.set('spore_blossom', { place: 2, files: 0, wild: 0 })
  assert.equal(inOrder([...list, block('spore_blossom', [look({ part: 'a' })])], often, true)[0].name, 'spore_blossom')
})

test('a wall these games draw with a post has one, and nothing else changes its look', () => {
  // Every state is a look by itself here.
  const each = name => ({ name, looks: [...states(blocks.get(name))].map(([id]) => ({ states: [id] })) })
  const [id, post] = ['false', 'true'].map(up => statesOf('cobblestone_wall', { up, north: 'tall', south: 'tall', east: 'none', west: 'none', waterlogged: 'false' })[0][0])
  assert.deepEqual(drawnHere(each('cobblestone_wall')).looks.find(l => l.states.includes(id)).states.toSorted(), [id, post].toSorted())
  for (const name of ['sculk_vein', 'glow_lichen', 'resin_clump', 'vine']) assert.equal(drawnHere(each(name)).looks.length, each(name).looks.length, name)
})

test('what has a stand-in of its own kind waits until the others have had their turn', () => {
  const [spare] = slabs()
  // A newer flower goes as a flower the game has already, and the other block as plain stone.
  const flower = block('flower', [look({ part: 'a' })], { class: 'FlowerBlock' })
  const ore = block('ore', [look({ part: 'b' })])
  const now = l => ({ block: 'any', props: {}, wet: false, ...l === flower.looks[0] ? { is: is({ solid: false }), facts: facts({ class: 'FlowerBlock' }) } : { is: is(), facts: facts() } })
  const first = protocol => match([flower, ore], [spare], now, protocol).shown.map(s => s.block.name)
  assert.deepEqual([first(340), first(404)], [['ore'], ['flower']])
})

test('what grows in water stays water, and is no plant in a hole in the sea', () => {
  for (const { protocols: [protocol] } of CLIENTS.filter(c => c.protocols[0] < 393)) {
    const dry = shownOn(protocol).looks.map(([id]) => stateOf(id)[0]).filter(name => wetness(blocks.get(name), {}))
    assert.deepEqual([protocol, ...new Set(dry)], [protocol])
  }
})
