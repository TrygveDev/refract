import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import minecraftData from 'minecraft-data'
import { itemOf, words } from '../../../tools/displays/worn.mjs'

test('a stand wears the item of a block, turned as its model is on a head', () => {
  const models = {
    'item/stone': { parent: 'minecraft:block/stone' },
    'block/stone': {},
    'item/stairs': { parent: 'block/stairs' },
    'block/stairs': { display: { head: { rotation: [0, -90, 0] } } },
    'item/torch': { parent: 'item/generated' },
    'item/pot': { parent: 'builtin/entity', display: { head: { translation: [0, 16, 0] } } }
  }
  const jar = { json: file => models[file.slice('models/'.length, -'.json'.length)] }
  const block = (name, minStateId, maxStateId) => ({ name, minStateId, maxStateId })
  const items = ['air', 'stone', 'stairs', 'torch', 'zombie_head', 'pot'].map((name, id) => ({ id, name }))
  // In the order of their states. A word leaves out one state, and the item after the last one.
  assert.deepEqual(words([block('wall_torch', 7, 10), block('air', 0, 0), block('stone', 1, 1), block('stairs', 2, 6), block('zombie_wall_head', 11, 11), block('pot', 12, 12), block('stone', 13, 13)], items, jar),
    ['-', 'b1', '5l', '4f', 'h', 'f', 'b1'])
  assert.throws(() => words([block('stone', 1, 1)], items, jar), /begins at 1, not 0/)
  assert.throws(() => itemOf('green_wall_banner', new Map()), /no item green_banner/)
  assert.equal(itemOf('lava', new Map()), undefined)
})

// Whether each block is drawn as the table says takes the game's own models: `worn.mjs --check`.
test('the engine has a word for every block of 1.19.4, with the right item', () => {
  const { blocksArray, itemsArray } = minecraftData('1.19.4')
  const text = fs.readFileSync(new URL('../../../engine/steps/s761_762/worn.calx', import.meta.url), 'utf8')
  const table = text.match(/WORN: str = "(.+)"/)[1].split(' ')
  const ids = new Map(itemsArray.map(i => [i.name, i.id]))
  const blocks = blocksArray.toSorted((a, b) => a.minStateId - b.minStateId)
  assert.equal(table.length, blocks.length)
  let last = -1
  blocks.forEach((block, i) => {
    const [, states, kind, item] = table[i].match(/^(\d*)([-hfbrtl])(\d*)$/)
    assert.equal(Number(states || 1), block.maxStateId - block.minStateId + 1, block.name)
    const wanted = itemOf(block.name, ids)
    assert.equal(kind === '-', !wanted, block.name)
    if (!wanted) return
    last = item ? Number(item) : last + 1
    assert.equal(last, ids.get(wanted), block.name)
  })
})
