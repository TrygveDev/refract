import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import minecraftData from 'minecraft-data'
import { isUpright, itemOf, others, turnsOf, words } from '../../../tools/displays/worn.mjs'

test('a stand wears the item of a block, turned as its model is on a head', () => {
  const models = {
    'item/stone': { parent: 'minecraft:block/stone' },
    'block/stone': {},
    'item/stairs': { parent: 'block/stairs' },
    'block/stairs': { display: { head: { rotation: [0, -90, 0] } } },
    'item/torch': { parent: 'item/generated' },
    'item/pot': { parent: 'builtin/entity', display: { head: { translation: [0, 16, 0] } } }
  }
  const placed = { variants: { 'half=top': { model: 'block/stairs', x: 180, y: 270 }, 'half=bottom': [{ model: 'block/stairs' }, { model: 'block/stairs', y: 90 }] } }
  const jar = {
    has: file => file === 'blockstates/stairs.json',
    json: file => file.startsWith('blockstates/') ? placed : models[file.slice('models/'.length, -'.json'.length)]
  }
  const half = { name: 'half', type: 'enum', num_values: 2, values: ['top', 'bottom'] }
  const wet = { name: 'waterlogged', type: 'bool', num_values: 2 }
  const block = (name, minStateId, maxStateId, states = []) => ({ name, minStateId, maxStateId, states })
  const items = ['air', 'stone', 'stairs', 'torch', 'zombie_head', 'pot'].map((name, id) => ({ id, name }))
  // In the order of their states. A word leaves out one state, and the item after the last one.
  assert.deepEqual(words([block('wall_torch', 6, 10), block('air', 0, 0), block('stone', 1, 1), block('stairs', 2, 5, [half, wet]), block('zombie_wall_head', 11, 11), block('pot', 12, 12), block('stone', 13, 13)], items, jar),
    { table: ['-', 'b1', '4l/1', '5f', 'h', 'f', 'b1'], turns: ['bb00'] })
  assert.equal(turnsOf(block('stairs', 0, 1, [half]), jar), 'b0')
  assert.equal(turnsOf(block('stone', 0, 0), jar), '')
  assert.throws(() => turnsOf(block('stairs', 0, 0), jar), /has 0 models/)
  // An upper slab has a model of its own, which isn't turned. The item is a lower one.
  const slabs = { has: () => true, json: () => ({ variants: { 'type=top': {}, 'type=bottom': {}, 'type=double': {} } }) }
  assert.equal(turnsOf(block('oak_slab', 0, 2, [{ name: 'type', type: 'enum', num_values: 3, values: ['top', 'bottom', 'double'] }]), slabs), '800')
  // The game draws these itself, or from parts, or has a model for each axis: as items a chest looks to the south, a shulker box up, and a bookshelf to the north.
  const plain = { has: () => true, json: file => /bookshelf/.test(file) ? { multipart: [] } : { variants: { '': {} } } }
  const facing = (...values) => [{ name: 'facing', type: 'enum', num_values: values.length, values }]
  assert.equal(turnsOf(block('ender_chest', 0, 3, facing('north', 'south', 'west', 'east')), plain), '2013')
  assert.equal(turnsOf(block('red_shulker_box', 0, 5, facing('north', 'east', 'south', 'west', 'up', 'down')), plain), '456708')
  assert.equal(turnsOf(block('chiseled_bookshelf', 0, 3, facing('north', 'south', 'west', 'east')), plain), '0231')
  assert.equal(turnsOf(block('stripped_cherry_log', 0, 2, [{ name: 'axis', type: 'enum', num_values: 3, values: ['x', 'y', 'z'] }]), plain), '504')
  assert.throws(() => words([block('stone', 1, 1)], items, jar), /begins at 1, not 0/)
  assert.throws(() => itemOf('green_wall_banner', new Map()), /no item green_banner/)
  assert.equal(itemOf('lava', new Map()), undefined)
})

test('a flat item stands upright above a head unless its model or the game has it otherwise', () => {
  const head = { rotation: [0, 180, 0], translation: [0, 13, 7], scale: [1, 1, 1] }
  const models = {
    'item/generated': { parent: 'builtin/generated', display: { head } },
    'item/handheld': { parent: 'item/generated' },
    'item/sword': { parent: 'minecraft:item/handheld' },
    'item/bone': { parent: 'item/generated', display: { head: { rotation: [0, 0, -45] } } },
    'item/iron_helmet': { parent: 'item/generated' },
    'item/shield': { parent: 'builtin/entity' },
    'item/torch': { parent: 'item/generated' },
    'item/stone': { parent: 'block/stone' },
    'block/stone': {}
  }
  const jar = { json: file => models[file.slice('models/'.length, -'.json'.length)] }
  const items = ['air', 'sword', 'bone', 'iron_helmet', 'shield', 'torch', 'stone'].map((name, id) => ({ id, name }))
  assert.deepEqual(items.slice(1).filter(i => isUpright(i.name, jar)).map(i => i.name), ['sword', 'torch'])
  assert.deepEqual(others([{ name: 'torch' }, { name: 'stone' }], items, jar), [2, 3, 4])
})

// Whether each block is drawn as the table says takes the game's own models: `worn.mjs --check`.
test('the engine has a word for every block of 1.19.4, with the right item and a turn for each state', () => {
  const { blocksArray, itemsArray } = minecraftData('1.19.4')
  const text = fs.readFileSync(new URL('../../../engine/steps/s761_762/worn.calx', import.meta.url), 'utf8')
  const table = text.match(/WORN: str = "(.+)"/)[1].split(' ')
  const turns = text.match(/TURNS: str = "(.+)"/)[1].split(' ')
  const ids = new Map(itemsArray.map(i => [i.name, i.id]))
  const blocks = blocksArray.toSorted((a, b) => a.minStateId - b.minStateId)
  assert.equal(table.length, blocks.length)
  let last = -1
  blocks.forEach((block, i) => {
    const [, states, kind, item, turn] = table[i].match(/^(\d*)([-hfbrtl])(\d*)(?:\/(\d+))?$/)
    const count = Number(states || 1)
    assert.equal(count, block.maxStateId - block.minStateId + 1, block.name)
    if (turn) assert.equal(count % turns[turn - 1].length, 0, block.name)
    const wanted = itemOf(block.name, ids)
    assert.equal(kind === '-', !wanted, block.name)
    if (!wanted) return
    last = item ? Number(item) : last + 1
    assert.equal(last, ids.get(wanted), block.name)
  })
})
