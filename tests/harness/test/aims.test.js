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
  for (const name of ['stone', 'oak_planks', 'tuff_bricks', 'cherry_planks', 'oak_stairs', 'glass']) for (const aim of aims(name)) assert.deepEqual(aim, { box: WHOLE, gives: false }, name)
  for (const name of ['air', 'water', 'lava', 'cave_air']) for (const aim of aims(name)) assert.equal(aim, 'through', name)
  for (const aim of aims('stone_slab', { type: 'bottom' })) assert.deepEqual(aim, { box: [0, 0, 0, 16, 8, 16], gives: false })
})

test('grass gives way to a block, and a flower, a fence, a pane, a torch and a chest are left alone', () => {
  for (const name of ['short_grass', 'dead_bush']) for (const aim of aims(name)) assert.ok(aim.gives, name)
  for (const layers of [1, 2, 7]) for (const aim of aims('snow', { layers: String(layers) })) assert.equal(aim.gives, layers === 1, `${layers} layers of snow`)
  for (const name of ['poppy', 'oak_fence', 'glass_pane', 'torch', 'copper_torch', 'chest', 'cobblestone_wall']) for (const aim of aims(name)) assert.equal(aim, null, name)
})

test('every block that is shown by stands is one a player of 1.8 can aim at', () => {
  const { coats } = shownOn(47)
  const shown = new Set(coats.flatMap(c => c.states.map((_, i) => c.first + i)))
  for (const [name, block] of blocks) for (const [id, props] of states(block)) if (shown.has(id)) assert.deepEqual(aimOf(name, id, props), { box: WHOLE, gives: false }, name)
})
