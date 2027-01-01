// Items as large as displays have them, on the head of an armor stand and in its hands, for the games from 1.14 to 1.19.3.
import test from 'node:test'
import assert from 'node:assert/strict'
import { itemId } from './data.js'
import { looksOf } from './displayed.js'
import { BACKS, FULLER, OWN_FULL, SHAPES, dressFull, placed, shownAsBlocks } from './full.js'
import { addNumbers, edit, text } from './files.js'
import { above } from './mappings.js'

const BASE = 14000000
const flat = new Set(['item/ladder'])
// A game that has all items under their own names, and a pack that has something for some newer ones: the numbers it ends up with, and the models by their names.
function packed (protocol, had = [], name = n => n, looks = []) {
  const [models, pictures] = [new Map(), []]
  const client = { json: file => (looks.length && FILES[file]) || (file === 'models/block/any.json' ? { elements: [] } : { parent: flat.has(file.slice(7, -5)) ? 'item/generated' : 'block/any' }) }
  client.has = file => file !== 'models/item/generated.json' && !file.includes('not_yet')
  const numbers = new Map(had)
  const made = dressFull({ client, newest: client, protocol, put: (path, { json }) => path.endsWith('.png') ? pictures.push(path) : models.set(path.slice(path.lastIndexOf('/') + 1, -5), json) }, numbers, name, BASE, looks)
  return { models, pictures, numbers, made }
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

// What a game does to a model a stand wears, from the joint of the head or the arm on (`CustomHeadLayer`, `ItemInHandLayer`, `ItemTransform`, 1.14.4 to 1.19.3 jars): where `at` of the model comes to, in blocks, seen from a
// stand that looks north. x is east and y up. A small stand has it all at 0.7 on its head, and at half the size in its hands.
const turned = ([x, y, z], [ofX, ofY, ofZ]) => {
  const by = (a, b, angle) => [a * Math.cos(angle * Math.PI / 180) - b * Math.sin(angle * Math.PI / 180), a * Math.sin(angle * Math.PI / 180) + b * Math.cos(angle * Math.PI / 180)]
  ;[x, y] = by(x, y, ofZ)
  ;[z, x] = by(z, x, ofY)
  ;[y, z] = by(y, z, ofX)
  return [x, y, z]
}
const shown = (at, place, { rotation = [0, 0, 0], translation = [0, 0, 0], scale }) => {
  const mirror = place === 'thirdperson_lefthand' ? -1 : 1
  const v = turned(at.map((n, i) => (n / 16 - 0.5) * scale[i]), [rotation[0], mirror * rotation[1], mirror * rotation[2]]).map((n, i) => n + (i ? 1 : mirror) * translation[i] / 16)
  if (place === 'head') {
    const [x, y, z] = turned(v.map((n, i) => n * [0.625, -0.625, -0.625][i]), [0, 180, 0])
    // A part of a mob is drawn with x and y the other way around.
    return [-x, -(y - 0.25), z]
  }
  const [x, y, z] = turned(turned([v[0] + mirror / 16, v[1] + 0.125, v[2] - 0.625], [0, 180, 0]), [-90, 0, 0])
  return [-x, -y, z]
}
const near = (a, b, about) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 0.001, `${about}: ${a}, not ${b}`))

test('a thing has its size in each place a stand can have it, and looks the same way in all of them', () => {
  for (const [name, turn, right] of [['stone', 0, 0.5], ['oak_stairs', 270, 0.5], ['stick', 180, 0.5], ['iron_helmet', 180, 1], ['player_head', 180, 1]]) {
    for (const protocol of [754, 578]) {
      const all = placed(name, turn, protocol)
      for (const [place, size, low] of [['head', 1, -1.4385], ['thirdperson_righthand', right, -1.375], ['thirdperson_lefthand', 4, -1.375]]) {
        // Up to 1.16.1 it hangs as far below the joint as that is above the stand's feet, and the largest do in every game.
        const middle = [0, protocol >= 751 && size < 4 ? (place === 'head' ? 0.25 : 0) : low, 0]
        const about = `${name} ${protocol} ${place}`
        near(shown([8, 8, 8], place, all[place]), middle, about)
        // East, up and south of the model, turned about the vertical as a head turns it.
        for (const at of [[16, 8, 8], [8, 16, 8], [8, 8, 16]]) near(shown(at, place, all[place]), turned(at.map(n => (n / 16 - 0.5) * size), [0, turn, 0]).map((n, i) => n + middle[i]), `${about} ${at}`)
      }
      // A thrown item is seen from behind, and a display that faces the player from its front.
      assert.deepEqual(all.ground, { rotation: [0, 180, 0], translation: [0, 2, 0], scale: [1, 1, 1] })
    }
  }
})

test('every item gets a model, and not what changes with the world or has another model in a hand', () => {
  const { models, numbers } = packed(754)
  const { parent, display } = models.get('oak_stairs')
  assert.equal(parent, 'item/oak_stairs')
  assert.deepEqual([display, models.get('chest').display, models.get('ladder').display], [placed('oak_stairs', 270, 754), placed('chest', 180, 754), placed('ladder', 180, 754)])
  assert.deepEqual(numbers.get('stone'), [[BASE + OWN_FULL + before('stone'), 'refract:full/stone']])
  for (const name of ['trident', 'compass', 'clock', 'crossbow', 'air']) assert.ok(!models.has(name) && !numbers.has(name), name)
  // The lists of the games up to 1.18.2 have no air.
  assert.ok(!packed(754, [], n => n === 'air' ? undefined : n).numbers.has(undefined))
})

test('so does a newer one, by the model the pack has for it, and not what has other looks beside its number', () => {
  const [newer, looks] = [itemId('pale_oak_planks'), itemId('test_block')]
  const had = [[BASE + newer, 'refract:item/pale'], [BASE + looks, 'refract:item/of_many', { damage: 1 }], [BASE + 20000 + newer, 'refract:item/on_guard']]
  const { models, numbers, made } = packed(754, [['oak_planks', had]])
  assert.equal(models.get('pale_oak_planks').parent, 'refract:item/pale')
  assert.deepEqual(numbers.get('oak_planks').slice(3), [[BASE + FULLER + newer, 'refract:full/pale_oak_planks'], [BASE + OWN_FULL + before('oak_planks'), 'refract:full/oak_planks']])
  assert.ok(!models.has('test_block'))
  assert.deepEqual(made, [...made].sort((a, b) => a - b))
  assert.equal(new Set(made).size, made.length)
})

test('up to 1.16.5 a frame draws such a thing as next to nothing, and there is a back of a glow item frame to go over its own', () => {
  for (const [protocol, plain] of [[477, true], [754, true], [755, false]]) {
    const { models, pictures, numbers, made } = packed(protocol)
    assert.equal(models.get('stone').display.fixed?.scale[0], 0.01, `${protocol}`)
    assert.deepEqual(pictures, plain ? ['assets/refract/textures/item/glow_frame.png'] : [], `${protocol}`)
    for (const [number, name, edge] of BACKS) {
      assert.deepEqual([made.includes(number), models.has(name), numbers.get('item_frame').some(one => one[0] === BASE + number)], [plain, plain, plain], `${protocol} ${name}`)
      if (!plain) continue
      const [{ from, to, faces }] = models.get(name).elements
      assert.deepEqual([from[0], to[0], from[2] === to[2], Object.keys(faces)], [edge, 16 - edge, true, ['north']], name)
    }
    assert.deepEqual(made, [...made].sort((a, b) => a - b))
  }
})

// Two blocks of a game: a lamp that has another model when it burns, and a fence that is put together from a post and its sides.
const SIDES = ['east', 'north', 'south', 'west']
const bool = name => ({ name, type: 'bool', num_values: 2 })
const BLOCKS = [{ name: 'redstone_lamp', minStateId: 10, maxStateId: 11, states: [bool('lit')] }, { name: 'oak_fence', minStateId: 20, maxStateId: 51, states: [...SIDES.slice(0, 3), 'waterlogged', 'west'].map(bool) }]
const box = (from, to) => ({ from, to, faces: { up: { texture: '#texture' } } })
const FILES = {
  'blockstates/redstone_lamp.json': { variants: { 'lit=true': { model: 'block/lamp_on' }, 'lit=false': { model: 'block/lamp' } } },
  'blockstates/oak_fence.json': { multipart: [{ apply: { model: 'block/post' } }, ...['north', 'east', 'south', 'west'].map((side, i) => ({ when: { [side]: 'true' }, apply: { model: 'block/side', uvlock: true, ...(i && { y: 90 * i }) } }))] },
  'models/item/redstone_lamp.json': { parent: 'block/lamp' },
  'models/item/oak_fence.json': { parent: 'block/inventory' },
  'models/block/post.json': { textures: { texture: 'block/planks' }, elements: [box([6, 0, 6], [10, 16, 10])] },
  'models/block/side.json': { textures: { texture: 'block/planks' }, elements: [box([7, 12, 0], [9, 15, 9])] }
}
const jar = { has: file => file in FILES, json: file => FILES[file] }

test('a block has a look for each way it is drawn that its item isn\'t, and one that is only turned is the same', () => {
  const { looks, words, forms } = looksOf(BLOCKS, name => ({ id: name === 'oak_fence' ? 282 : 654, name }), jar)
  // All four sides, three, two beside each other, two across, one and none.
  assert.deepEqual(looks.map(l => `${l.block} ${l.item} ${Object.entries(l.props).filter(([key, value]) => value === 'true' && key !== 'waterlogged').map(([key]) => key).sort()}`), [
    'redstone_lamp 654 lit', 'oak_fence 282 east,north,south,west', 'oak_fence 282 east,south,west', 'oak_fence 282 south,west', 'oak_fence 282 east,west', 'oak_fence 282 west', 'oak_fence 282 '
  ])
  assert.deepEqual(words, ['10+2/0/0', '20+32/1/1'])
  assert.equal(forms[0], '00--')
  // Wet or not is the same picture, and it is two letters for each of the 32.
  const states = forms[1].match(/../g)
  assert.equal(states.length, 32)
  for (let n = 0; n < 32; n++) assert.equal(states[n], states[n ^ 2], `${n}`)
  assert.deepEqual([states[0], states[31]], ['00', '50'])
})

test('such a look gets a model, one of its own if it has several parts, with a number behind all others', () => {
  const looks = [{ block: 'redstone_lamp', item: before('redstone_lamp'), props: { lit: 'true' } }, { block: 'oak_fence', item: before('oak_fence'), props: { north: 'false', east: 'true', south: 'true', west: 'false', waterlogged: 'false' } }, { block: 'not_yet', item: before('oak_fence'), props: {} }]
  const { models, numbers, made } = packed(754, [], undefined, looks)
  assert.deepEqual([models.get('redstone_lamp_0').parent, models.get('redstone_lamp_0').display], ['block/lamp_on', placed('redstone_lamp', 0, 754)])
  const fence = models.get('oak_fence_1')
  assert.deepEqual(fence.textures, { texture: 'block/planks' })
  assert.match(fence.parent, /^refract:full\/joined_/)
  assert.ok(models.has(fence.parent.slice(fence.parent.lastIndexOf('/') + 1)))
  assert.deepEqual(made.slice(-3), [OWN_FULL + 9999, SHAPES, SHAPES + 1])
  assert.deepEqual(numbers.get('oak_fence').at(-1), [BASE + SHAPES + 1, 'refract:full/oak_fence_1'])
})

test('a block that is flat for this game stops the build', () => {
  assert.throws(() => packed(754, [], name => name === 'stone' ? 'ladder' : name), /no block on a head/)
})

test('the numbers of the mobs and windows go before those of the items in a model that has both', () => {
  const own = { parent: 'item/generated', textures: { layer0: 'item/book' } }
  const client = { json: () => own }
  const number = (n, model) => ({ predicate: { custom_model_data: n }, model })
  const [mobs, sizes] = [[number(5, 'mob'), number(6, 'book')], [number(50, 'large'), number(51, 'book')]]
  const file = 'assets/minecraft/models/item/book.json'
  for (const had of [text({ ...own, overrides: sizes }), edit('book.json', [[90, 0, `,"overrides":${JSON.stringify(sizes)}`]])]) {
    const files = new Map([[file, had]])
    addNumbers(files, client, 'book', mobs)
    assert.deepEqual(files.get(file).json, { ...own, overrides: [...mobs, ...sizes] })
  }
  const files = new Map()
  addNumbers(files, client, 'book', mobs)
  assert.deepEqual(files.get(file).json, { ...own, overrides: mobs })
})
