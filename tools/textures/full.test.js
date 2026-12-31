// Blocks at their full size on the head of an armor stand, for the games from 1.14 to 1.19.3.
import test from 'node:test'
import assert from 'node:assert/strict'
import { itemId } from './data.js'
import { FULLER, OWN_FULL, dressFull, shownAsBlocks } from './full.js'
import { above } from './mappings.js'

const BASE = 14000000
const flat = new Set(['item/ladder'])
// A game that has all items under their own names, and a pack that has something for some newer ones: the numbers it ends up with, and the models by their names.
function packed (protocol, had = [], name = n => n) {
  const models = new Map()
  const client = { has: () => true, json: file => file === 'models/block/any.json' ? { elements: [] } : { parent: flat.has(file.slice(7, -5)) ? 'item/generated' : 'block/any' } }
  client.has = file => file !== 'models/item/generated.json'
  const numbers = new Map(had)
  const made = dressFull({ client, protocol, put: (path, { json }) => models.set(path.slice(path.lastIndexOf('/') + 1, -5), json) }, numbers, name, BASE)
  return { models, numbers, made }
}
// The ID that an item of 26.4 has in 1.19.4, the last game before which there are no displays.
const before = name => above(762, 'item').indexOf(itemId(name))

test('the engine\'s table says which items are a block on a head, and how each is turned', () => {
  assert.deepEqual([...shownAsBlocks('WORN: str = "- b1 b 2b14 16- f20 3h40 3t30/2 24r 4b30"')], [[1, 'b'], [2, 'b'], [14, 'b'], [30, 't'], [31, 'r']])
  const all = shownAsBlocks()
  assert.ok(all.size > 500)
  assert.deepEqual(['stone', 'oak_stairs', 'chest', 'oak_sign', 'diamond', 'zombie_head'].map(name => all.get(before(name))), ['b', 'l', 't', undefined, undefined, undefined])
})

test('only a game whose items can have numbers and that has no displays gets them', () => {
  for (const protocol of [47, 404, 762, 776]) assert.deepEqual([packed(protocol).made, packed(protocol).models.size], [[], 0], `${protocol}`)
  for (const protocol of [477, 578, 736, 758, 761]) assert.ok(packed(protocol).made.includes(OWN_FULL + before('stone')), `${protocol}`)
})

test('a block is as large on a head as it is, and faces as it does at the usual size', () => {
  const { models, numbers } = packed(754)
  const { parent, display: { head } } = models.get('oak_stairs')
  assert.equal(parent, 'item/oak_stairs')
  // What a head makes of any model (`CustomHeadLayer`, 1.14.4 to 1.19.3 jars).
  for (const by of head.scale) assert.equal(by * 0.625, 1)
  assert.deepEqual([head.rotation, models.get('chest').display.head.rotation, models.get('stone').display.head.rotation], [[0, 270, 0], [0, 180, 0], [0, 0, 0]])
  assert.deepEqual(numbers.get('stone'), [[BASE + OWN_FULL + before('stone'), 'refract:full/stone']])
})

test('so is a newer block, by the model the pack has for it, and not what has other looks beside its number', () => {
  const [newer, looks] = [itemId('pale_oak_planks'), itemId('test_block')]
  const had = [[BASE + newer, 'refract:item/pale'], [BASE + looks, 'refract:item/of_many', { damage: 1 }], [BASE + 20000 + newer, 'refract:item/on_guard']]
  const { models, numbers, made } = packed(754, [['oak_planks', had]])
  assert.equal(models.get('pale_oak_planks').parent, 'refract:item/pale')
  assert.deepEqual(numbers.get('oak_planks').slice(3), [[BASE + FULLER + newer, 'refract:full/pale_oak_planks'], [BASE + OWN_FULL + before('oak_planks'), 'refract:full/oak_planks']])
  assert.ok(!models.has('test_block'))
  assert.deepEqual(made, [...made].sort((a, b) => a - b))
  assert.equal(new Set(made).size, made.length)
})

test('an item that isn\'t a block for this game stops the build', () => {
  assert.throws(() => packed(754, [], name => name === 'stone' ? 'ladder' : name), /no block on a head/)
})
