import assert from 'node:assert/strict'
import test from 'node:test'
import { items } from './data.js'
import { NUMBERS } from './items.js'
import { MOB_NUMBERS } from './mobs.js'
import { ALWAYS, BEFORE, NOWHERE, itemsOn, leads, marks, nameBefore, shownAt, statesOn } from './stands.js'

const M = 'assets/minecraft/models/'
const S = 'assets/minecraft/blockstates/'
const pack = files => ({ has: path => path in files, json: path => files[path], paths: Object.keys(files) })
const number = (id, model) => ({ predicate: { custom_model_data: NUMBERS + id }, model })
const worn = (n, uses, model, more = {}) => ({ predicate: { ...more, damage: (n - 0.5) / uses }, model })

test('a file leads to the models it names, and not to those of other items', () => {
  const model = { parent: 'item/generated', textures: { layer0: 'model' }, overrides: [number(1, 'item/other')] }
  assert.deepEqual(leads(`${M}item/a.json`, model), [`${M}item/generated.json`])
  assert.deepEqual(leads('assets/minecraft/items/a.json', { model: { type: 'select', cases: [{ model: { model: 'refract:item/b' } }, { model: { model: 'minecraft:item/c' } }], fallback: { model: 'item/c' } } }), ['assets/refract/models/item/b.json', `${M}item/c.json`])
  // Up to 1.12.2 a block's states leave out the folder of its models.
  assert.deepEqual(leads(`${S}a.json`, { variants: { 'a=1': [{ model: 'chalk', y: 90 }], 'a=2': { model: 'refract:slate' }, 'a=3': { model: 'block/moss' } } }), [`${M}block/chalk.json`, 'assets/refract/models/block/slate.json', `${M}block/moss.json`])
})

test('an item stands on its own model and on its stand-in, or on that one alone', () => {
  const files = {
    [`${M}item/paper.json`]: { overrides: [number(10, 'item/spear'), number(11, 'refract:item/flag')] },
    // The number after its item is that of another, which stands on paper.
    [`${M}item/rod.json`]: { overrides: [number(9, 'item/spear'), number(10, 'item/rod')] },
    [`${M}item/brick.json`]: { overrides: [number(30, 'item/shield'), number(31, 'item/brick')] },
    [`${M}item/spear.json`]: { parent: 'item/handheld' },
    'assets/refract/models/item/flag.json': {}
  }
  assert.deepEqual(itemsOn({ protocols: [765], items: [] }, pack(files), new Set()).map(g => [g.on, g.things]), [
    [`${M}item/paper.json`, [[10, `${M}item/spear.json`], [11, 'assets/refract/models/item/flag.json']]],
    [`${M}item/rod.json`, [[9, `${M}item/spear.json`]]],
    [`${M}item/brick.json`, [[30, NOWHERE], [31, BEFORE]]],
    [`${M}item/spear.json`, []]
  ])
})

test('an item that is told apart by wear stands on the model its line leads to', () => {
  const names = [...items.values()].map(i => i.name)
  const [bow, sword] = ['bow', 'iron_sword'].map(name => names.indexOf(name))
  const lines = [worn(1, 250, 'item/flute'), worn(2, 250, 'refract:item/drum'), worn(3, 250, 'item/iron_sword'), worn(1, 250, 'item/drawn', { pulling: 1 }), worn(1, 250, 'item/iron_sword', { damaged: 1 })]
  const files = { [`${M}item/iron_sword.json`]: { overrides: lines }, [`${M}item/flute.json`]: {}, 'assets/refract/models/item/drum.json': {} }
  const list = [1, 2, 3].map(look => ({ id: 100 + look, look, as: 'iron_sword' }))
  const groups = itemsOn({ protocols: [340], bases: [{ id: sword, uses: 250, mobs: 2 }, { id: bow, uses: 384 }], items: [...list, { id: 200, look: 1, as: 'bow' }] }, pack(files), new Set())
  assert.deepEqual(groups, [
    { on: `${M}item/iron_sword.json`, things: [[101, `${M}item/flute.json`], [102, 'assets/refract/models/item/drum.json'], [103, ALWAYS], [MOB_NUMBERS - NUMBERS + sword, 'assets/refract/models/item/drum.json']] },
    // A stand-in whose model isn't in the pack shows itself.
    { on: null, things: [[200, ALWAYS]] }
  ])
})

test('an item with a definition stands on that, or on the model of its name', () => {
  const list = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }, { id: 3, name: 'c' }, { id: 4, name: 'd' }]
  const files = { 'assets/minecraft/items/a.json': {}, [`${M}item/a.json`]: {}, [`${M}item/b.json`]: {}, [`${M}item/d.json`]: {} }
  assert.deepEqual(itemsOn({ protocols: [768], items: list }, pack(files), new Set([1, 2, 3])), [{ on: null, things: [[1, 'assets/minecraft/items/a.json'], [2, `${M}item/b.json`], [3, NOWHERE], [4, NOWHERE]] }])
})

test('the line that shows is the last whose number is reached', () => {
  for (const all of [[], [0.5], [0.1, 0.2, 0.3], [0.1, 0.3, 0.2, 0.4], [0.4, 0.3, 0.3, 0.2], [0, 0, 0.9, 0.1, 0.5, 0.5]]) {
    const lines = marks({ overrides: all.map((damage, i) => ({ predicate: { damage }, model: `item/m${i}` })) })
    for (let wear = 0.05; wear < 1.2; wear += 0.1) {
      const last = all.findLastIndex(n => wear >= n)
      assert.equal(shownAt(lines, wear), last < 0 ? undefined : `${M}item/m${last}.json`, `${all} at ${wear}`)
    }
  }
})

test('a run of states stands on the file of the block that lends them', () => {
  // Real blocks that lend a state, and newer ones that take them. 1.20.2 has another name for short grass.
  const names = [[9, 'stone'], [19, 'tnt'], [29, 'kelp'], [39, 'short_grass'], [49, 'oak_slab'], [59, 'newer']]
  const nameOf = state => names.find(([last]) => state <= last)[1]
  const files = Object.fromEntries(['tnt', 'kelp', 'oak_double_slab'].map(name => [`${S}${name}.json`, {}]))
  const [tnt, kelp, slab] = Object.keys(files)
  // First state, how many, what the first goes as, and how far it is to what the next does.
  const runs = [[11, 1, 10, 0], [21, 1, 0, 0], [31, 1, 0, 0], [50, 1, 11, 0], [52, 2, 11, 10], [54, 1, 31, 0], [55, 1, 41, 0], [18, 4, 0, 1]]
  assert.deepEqual(statesOn({ states: runs }, pack(files), nameOf), [[tnt], [kelp], [NOWHERE], [tnt], [tnt, kelp], [NOWHERE], [slab], [tnt, kelp]])
})

test('a block of today has its file of 1.12', () => {
  const names = {
    oak_slab: 'oak_double_slab', stone_brick_slab: 'stone_brick_double_slab', mushroom_stem: 'red_mushroom_block', infested_stone: 'stone_monster_egg', infested_cobblestone: 'cobblestone_monster_egg',
    infested_stone_bricks: 'stone_brick_monster_egg', infested_mossy_stone_bricks: 'mossy_brick_monster_egg', infested_cracked_stone_bricks: 'cracked_brick_monster_egg', infested_chiseled_stone_bricks: 'chiseled_brick_monster_egg', farmland: null
  }
  for (const [now, before] of Object.entries(names)) assert.equal(nameBefore(now), before, now)
})
