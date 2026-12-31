// What a player of 1.8 points at is what the tables say, for the blocks that game won't put down by itself (engine/in_the_way.calx).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { FILE, SOURCE, aimOf } from '../../../tools/blocks/aims.mjs'
import { blocks, states, statesOf } from '../../../tools/textures/data.js'
import { shownOn } from '../../../tools/textures/shown.js'

const aims = (name, props = {}) => statesOf(name, props).map(([id, its]) => aimOf(name, id, its))
const WHOLE = [0, 0, 0, 16, 16, 16]

test('engine/gen/aims.calx is up to date', () => {
  assert.ok(fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') === SOURCE, 'run node tools/blocks/aims.mjs')
})

test('a player of 1.8 aims at all of a stone and through water, and at the low half of a slab', () => {
  for (const name of ['stone', 'oak_planks', 'tuff_bricks', 'cherry_planks', 'glass']) for (const aim of aims(name)) assert.deepEqual(aim, { box: WHOLE, gives: false }, name)
  for (const name of ['air', 'water', 'lava', 'cave_air']) for (const aim of aims(name)) assert.equal(aim, 'through', name)
  for (const aim of aims('stone_slab', { type: 'bottom' })) assert.deepEqual(aim, { box: [0, 0, 0, 16, 8, 16], gives: false })
})

test('stairs have their half and their step, and a corner is as straight ones', () => {
  const [LOWER, UPPER] = [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 16]]
  for (const name of ['oak_stairs', 'cherry_stairs', 'deepslate_tile_stairs']) {
    for (const aim of aims(name, { half: 'bottom', facing: 'north' })) assert.deepEqual(aim, { box: LOWER, gives: false, step: [0, 8, 0, 16, 16, 8] }, name)
    for (const aim of aims(name, { half: 'bottom', facing: 'east' })) assert.deepEqual(aim, { box: LOWER, gives: false, step: [8, 8, 0, 16, 16, 16] }, name)
    for (const aim of aims(name, { half: 'top', facing: 'west' })) assert.deepEqual(aim, { box: UPPER, gives: false, step: [0, 0, 0, 8, 8, 16] }, name)
    for (const aim of aims(name, { half: 'top', facing: 'south' })) assert.deepEqual(aim, { box: UPPER, gives: false, step: [0, 0, 8, 16, 8, 16] }, name)
  }
})

test('grass gives way to a block, and flowers don\'t', () => {
  for (const name of ['short_grass', 'dead_bush', 'tall_grass', 'vine']) for (const aim of aims(name)) assert.ok(aim.gives, name)
  for (const name of ['poppy', 'sunflower', 'torch', 'chest']) for (const aim of aims(name)) assert.ok(!aim.gives, name)
  for (const layers of [1, 2, 7]) for (const aim of aims('snow', { layers: String(layers) })) assert.equal(aim.gives, layers === 1, `${layers} layers of snow`)
})

test('what is narrow has the box that game gives it, joined to what is beside it', () => {
  const boxes = (name, props) => [...new Set(aims(name, props).map(aim => aim.box.join(' ')))]
  const alone = { north: 'false', south: 'false', west: 'false', east: 'false' }
  assert.deepEqual(boxes('oak_fence', alone), ['6 0 6 10 16 10'])
  assert.deepEqual(boxes('cherry_fence', { ...alone, west: 'true', south: 'true' }), ['0 0 6 10 16 16'])
  assert.deepEqual(boxes('glass_pane', alone), ['0 0 0 16 16 16'])
  assert.deepEqual(boxes('glass_pane', { ...alone, north: 'true' }), ['7 0 0 9 16 9'])
  assert.deepEqual(boxes('tuff_wall', { north: 'low', south: 'tall', west: 'none', east: 'none' }), ['5 0 0 11 13 16'])
  assert.deepEqual(boxes('tuff_wall', { north: 'low', south: 'none', west: 'none', east: 'none' }), ['4 0 0 12 16 12'])
  assert.deepEqual(boxes('torch'), ['6.4 0 6.4 9.6 9.6 9.6'])
  assert.deepEqual(boxes('wall_torch', { facing: 'north' }), ['5.6 3.2 11.2 10.4 12.8 16'])
  assert.deepEqual(boxes('chest', { type: 'single' }), ['1 0 1 15 14 15'])
  // The half to the left of a chest that faces north has the other one to the east.
  assert.deepEqual(boxes('chest', { type: 'left', facing: 'north' }), ['1 0 1 16 14 15'])
  assert.deepEqual(boxes('oak_door', { facing: 'east', open: 'false' }), ['0 0 0 3 16 16'])
  // The game has one box or another for it, by what was asked for last.
  assert.deepEqual(aims('brewing_stand'), Array(8).fill(null))
})

test('every block that is shown by stands is one a player of 1.8 can aim at', () => {
  // A lantern has the torch it goes as under it.
  const TORCH = [6.4, 0, 6.4, 9.6, 9.6, 9.6]
  const { coats } = shownOn(47)
  const shown = new Set(coats.flatMap(c => c.states.map((_, i) => c.first + i)))
  const HALVES = { bottom: [0, 0, 0, 16, 8, 16], top: [0, 8, 0, 16, 16, 16] }
  for (const [name, block] of blocks) {
    for (const [id, props] of states(block)) {
      if (!shown.has(id)) continue
      const { step, ...aim } = aimOf(name, id, props)
      const box = name.endsWith('lantern') ? TORCH : HALVES[name.endsWith('_slab') ? props.type : name.endsWith('_stairs') ? props.half : ''] ?? WHOLE
      assert.deepEqual(aim, { box, gives: false }, name)
      assert.equal(!!step, name.endsWith('_stairs'), name)
    }
  }
})
