// Where the plates of 1.8 are (plates.js): on their side of a block, whichever item carries the picture, with the stand the engine puts there.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { deflateSync } from 'node:zlib'
import { alpha, mean } from './states.js'
import { CARRIERS, LAMP_STAND, amiss, cheapest, choose, fileOf, headOf, held, inTurn, lampHand, outside, quadsOf, shapeOf, spots, standFor, standing, uncovered, upright, worn } from './plates.js'

const SHAPES = [...new Set(CARRIERS.map(c => shapeOf(c.name)))]
const turns = side => side < 2 ? [0, 1, 2, 3] : [0, 1]

test('a picture lies on its side of the block, a hair outside it', () => {
  assert.equal(SHAPES.length, 9)
  for (const shape of SHAPES) {
    const [front, ...smaller] = quadsOf(shape).reverse()
    for (const side of [0, 1, 2, 3, 4, 5]) {
      for (const turn of turns(side)) {
        const [along, off] = amiss(front, headOf(shape), side, turn)
        assert.ok(along < 0.0028 && off > 0.0009 && off < 0.019, `${shape} on side ${side}, turned by ${turn}: ${along}, ${off}`)
        // Upside down in its item, it is right where the stand is turned by half more.
        const [over] = amiss(front, headOf(shape, true), side, side < 2 ? (turn + 2) % 4 : turn + 2, turn)
        assert.ok(over < 0.0028, `${shape} upside down on side ${side}: ${over}`)
        for (const quad of smaller) assert.ok(amiss(quad, headOf(shape), side, turn)[0] < 0.0031)
      }
    }
  }
})

test('what most blocks go on is cheaper to paint', () => {
  const smaller = shape => quadsOf(shape).filter(q => q.faces.north).length - 1
  assert.deepEqual(['cube', 'end_portal_frame', 'stairs', 'slab'].map(smaller), [8, 8, 8, 8])
  assert.deepEqual(['enchanting_table', 'daylight_detector', 'pressure_plate', 'snow', 'carpet'].map(smaller), [16, 16, 16, 16, 16])
})

test('all of an item is covered on a head, its back as well', () => {
  const box = (from, to, sides) => ({ from, to, faces: Object.fromEntries(sides.split(' ').map(side => [side, { texture: '#own' }])) })
  const all = 'down up north south west east'
  const lies = high => standing([box([0, 0, 0], [16, high, 16], all)])
  const items = {
    cube: [box([0, 0, 0], [16, 16, 16], all)], enchanting_table: [box([0, 0, 0], [16, 12, 16], all)], end_portal_frame: [box([0, 0, 0], [16, 13, 16], all)],
    slab: lies(8), daylight_detector: lies(6), snow: lies(2), carpet: lies(1), pressure_plate: standing([box([1, 6, 1], [15, 10, 15], all)]),
    stairs: standing(outside([box([0, 0, 0], [16, 8, 16], all), box([8, 8, 0], [16, 16, 16], all)]))
  }
  assert.deepEqual(Object.keys(items).sort(), SHAPES.toSorted())
  for (const [shape, own] of Object.entries(items)) assert.deepEqual(uncovered([...own, ...quadsOf(shape)]), [], shape)
  // What lies on another box only in part has a side one can see.
  const [low, over] = [box([0, 0, 0], [16, 8, 16], all), box([8, 8, 0], [16, 16, 17], all)]
  assert.deepEqual(outside([low, over]), [low, over])
  // A lower item under a picture as wide as it is high would reach out on both sides, and nothing hides a back without a picture of its own.
  assert.deepEqual(uncovered([box([-1, 0, 0], [16, 16, 16], all), ...quadsOf('cube')]), ['north', 'south', 'x'])
  assert.deepEqual(uncovered([...items.cube, ...quadsOf('cube').slice(1)]), ['south'])
})

// Beyond these it takes the limit instead (`ItemTransformVec3f.Deserializer`, 1.8.9 jar).
test('the game takes what a model says for a head as it is', () => {
  for (const shape of SHAPES) {
    for (const { translation, scale } of [headOf(shape), headOf(shape, true)]) assert.ok(translation.every(n => Math.abs(n) <= 24) && scale.every(n => Math.abs(n) <= 4), `${shape}: ${translation}, ${scale}`)
  }
})

test('what stands on its edge in the pack is seen as it lies', () => {
  const textures = { own: 'blocks/own' }
  const face = (texture, uv) => ({ texture, uv })
  const faces = { down: face('#own', [0, 0, 16, 16]), up: face('#own', [2, 3, 14, 9]), north: face('#own', [0, 8, 16, 16]), south: face('#own', [1, 8, 16, 16]), west: face('#own', [2, 8, 16, 16]), east: face('#own', [3, 8, 16, 16]) }
  const elements = [{ from: [0, 0, 0], to: [16, 8, 16], faces }, { from: [8, 8, 0], to: [16, 16, 16], faces }]
  // As 1.8 has stairs.
  const display = { thirdperson: { rotation: [10, -45, 170], translation: [0, 1.5, -2.75], scale: [0.375, 0.375, 0.375] }, gui: { rotation: [0, 180, 0] } }
  const stands = { elements: standing(elements), textures, display: upright(display) }
  for (const where of ['thirdperson', 'firstperson', 'gui', 'ground', 'fixed']) {
    assert.deepEqual(spots(stands, where), spots({ elements, textures, display }, where), where)
    // A model without a word of it is as large as it is and in its place, so that one says no more than how it is turned.
    assert.deepEqual(Object.keys(stands.display[where]), display[where]?.translation ? ['rotation', 'translation', 'scale'] : ['rotation', 'scale'])
  }
  assert.notDeepEqual(spots({ ...stands, display }, 'ground'), spots({ elements, textures, display }, 'ground'))
  assert.throws(() => upright({ gui: { scale: [1, 2, 1] } }), /stretched/)
})

test('the engine has the same stands', () => {
  const source = fs.readFileSync(new URL('../../engine/steps/s777_778/plates.calx', import.meta.url), 'utf8')
  const list = name => JSON.parse(new RegExp(`const ${name}: \\[.*?; 24\\] = (\\[[^\\]]*\\])`, 's').exec(source)[1].replaceAll('(', '[').replaceAll(')', ']').replace(/,\s*\]$/, ']'))
  const [feet, yaw] = [list('FEET'), list('YAW')]
  for (let side = 0; side < 6; side++) {
    for (const turn of turns(side)) {
      const stand = standFor(side, turn)
      const at = side * 4 + turn
      assert.deepEqual([feet[at], yaw[at] * 90, side !== 0], [stand.feet.map(n => n + 0), stand.yaw, stand.sneaks], `side ${side}, turned by ${turn}`)
    }
  }
})

test('a plate that leans comes out of its block, all of it but one edge, which stays as far out as it was', () => {
  const source = fs.readFileSync(new URL('../../engine/steps/s777_778/plates.calx', import.meta.url), 'utf8')
  const leans = /const LEANS: .* = \[(.*)\]/.exec(source)[1].split(', ').map(parseFloat)
  assert.equal(leans[0], 0)
  const [front] = quadsOf('cube').reverse()
  for (const lean of leans) {
    for (const side of [1, 2, 3, 4, 5]) {
      for (const turn of turns(side)) {
        const stand = standFor(side, turn)
        const pose = side === 1 ? [-90, 0, -lean] : [0, lean, stand.pose[2]]
        const middle = [0.5, 0.5, 0.5]
        const [axis, out] = [[1, 2, 0][side >> 1], side % 2 ? 1 : -1]
        middle[axis] += out / 2
        const far = [[0, 0], [16, 0], [0, 16], [16, 16]].map(([x, y]) => (worn([x, y, front.from[2]], { ...stand, pose }, headOf('cube'))[axis] + stand.feet[axis] / 32 - middle[axis]) * out)
        assert.ok(Math.min(...far) > 0.0007, `side ${side}, turned by ${turn}, leans by ${lean}: ${far}`)
        assert.ok(Math.abs(Math.max(...far) - Math.min(...far) - Math.sin(lean * Math.PI / 180)) < 1e-4)
      }
    }
  }
})

test('a lantern is as large as a block and in its own place, and the engine puts its stand there', () => {
  const hand = lampHand()
  // What the game cuts off beyond these (`ItemTransformVec3f.Deserializer`, 1.8.9 jar).
  assert.ok(hand.translation.every(n => Math.abs(n) <= 24) && hand.scale.every(n => n <= 4))
  for (const corner of [[0, 0, 0], [16, 0, 16], [5, 1, 11], [16, 16, 0]]) {
    const at = held(corner, LAMP_STAND, hand).map((n, i) => n * 16 + LAMP_STAND.feet[i] / 2)
    assert.ok(at.every((n, i) => Math.abs(n - corner[i]) < 1e-3), `${corner}: ${at}`)
  }
  const source = fs.readFileSync(new URL('../../engine/steps/s777_778/plates.calx', import.meta.url), 'utf8')
  const [feet, lower, yaw] = [/const LAMP: .* = \((.*)\)/, /const LOWER: i32 = (\d+)/, /const LAMP_YAW: i32 = (\d+)/].map(r => r.exec(source)[1])
  assert.deepEqual([feet, Number(lower), yaw * 90], [LAMP_STAND.feet.join(', '), LAMP_STAND.lower, LAMP_STAND.yaw])
})

test('no item carries two pictures, and none is worn in the place of one that carries one', () => {
  const carriers = CARRIERS.map(c => c.name)
  assert.equal(new Set(carriers).size, carriers.length)
  assert.equal(new Set(carriers.map(fileOf)).size, carriers.length)
  assert.deepEqual(CARRIERS.filter(c => carriers.includes(c.hat)), [])
})

/** A block whose sides are `side`, but for its lower and upper one. */
const block = (name, side, top = side) => ({ block: { name, looks: [] }, states: new Map([[0, [[top, 0], [top, 0], ...Array(4).fill([side, 0])]]]) })

test('the blocks a player has most of come first, and those that look the same come together', () => {
  const all = [block('warped_hyphae', 'a'), block('cherry_planks', 'b'), block('cut_copper', 'c'), block('waxed_cut_copper', 'c'), block('jigsaw', 'd')]
  const names = n => choose(all, n).blocks.map(b => b.block.name)
  assert.deepEqual(names(1), ['cherry_planks'])
  assert.deepEqual(names(2), ['cherry_planks', 'cut_copper', 'waxed_cut_copper'])
  // What is met only by commands never does.
  assert.equal(names(9).length, 4)
})

test('a picture that several blocks or sides have is carried once', () => {
  const all = [block('pillar', 'side', 'end'), block('other', 'end')]
  assert.deepEqual(choose(all, 2).pictures.sort(), ['end', 'side'])
  assert.equal(choose(all, 2).blocks.length, 2)
  assert.deepEqual(choose(all, 1), { blocks: [choose(all, 1).blocks[0]], pictures: ['end'] })
})

test('each picture goes to an item so that all of them together look most like theirs', () => {
  assert.deepEqual(cheapest([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2])
  // The one that is best for both goes to the one that would lose more without it, and what is over gets nothing.
  assert.deepEqual(cheapest([[1, 2, 9], [1, 5, 9]]), [1, 0])
  assert.deepEqual(cheapest([]), [])
})

test('what a player meets most goes on what is best, and the rest in turn', () => {
  // All would rather have the last one.
  const costs = [[9, 8, 1], [7, 9, 2], [5, 5, 4]]
  assert.deepEqual(cheapest(costs), [2, 0, 1])
  assert.deepEqual(cheapest(inTurn(costs, [0, 0, 1])), [1, 0, 2])
  assert.deepEqual(cheapest(inTurn(costs, [1, 0, 2])), [1, 0, 2])
  assert.deepEqual(cheapest(inTurn(costs, [2, 1, 0])), [2, 1, 0])
  assert.deepEqual(cheapest(inTurn(costs, [0, 0, 0])), [2, 0, 1])
})

test('a picture\'s color is read however the file keeps it', () => {
  const png = (kind, depth, height, rows, more = []) => {
    const chunk = (type, body) => { const size = Buffer.alloc(4); size.writeUInt32BE(body.length); return Buffer.concat([size, Buffer.from(type), body, Buffer.alloc(4)]) }
    const head = Buffer.alloc(13)
    head.writeUInt32BE(2, 0); head.writeUInt32BE(height, 4); head.set([depth, kind], 8)
    return Buffer.concat([Buffer.alloc(8), chunk('IHDR', head), ...more.map(([type, body]) => chunk(type, Buffer.from(body))), chunk('IDAT', deflateSync(Buffer.from(rows.flatMap(r => [0, ...r]))))])
  }
  assert.deepEqual(mean(png(2, 8, 2, [[10, 20, 30, 30, 20, 10], [10, 20, 30, 30, 20, 10]])), [20, 20, 20])
  assert.deepEqual(mean(png(6, 8, 4, [[8, 0, 0, 255, 0, 8, 0, 255], [0, 0, 0, 255, 0, 0, 4, 255], [200, 0, 0, 0, 200, 0, 0, 0], [200, 0, 0, 0, 200, 0, 0, 0]])), [2, 2, 1])
  assert.deepEqual(mean(png(3, 1, 2, [[0b01000000], [0b11000000]], [['PLTE', [0, 0, 0, 100, 200, 40]]])), [75, 150, 30])
  assert.deepEqual(mean(png(0, 1, 2, [[0b01000000], [0b11000000]])), [191.25, 191.25, 191.25])
  // What shows of the one with colors by number and of the gray one, where one of them counts as nothing.
  assert.deepEqual([...alpha(png(3, 1, 2, [[0b01000000], [0b11000000]], [['PLTE', [0, 0, 0, 100, 200, 40]], ['tRNS', [7]]])).at], [7, 255, 255, 255])
  assert.deepEqual([...alpha(png(0, 1, 2, [[0b01000000], [0b11000000]], [['tRNS', [0, 1]]])).at], [255, 0, 0, 0])
})
