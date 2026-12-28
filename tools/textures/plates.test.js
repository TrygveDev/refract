// Where the plates of 1.8 are (plates.js): on their side of a block, whichever item carries the picture, with the stand the engine puts there.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { deflateSync } from 'node:zlib'
import { alpha, mean } from './states.js'
import { CUBES, LAMP, LAMP_STAND, LOWS, amiss, cheapest, choose, fileOf, headOf, lampHead, quadsOf, standFor, uncovered, worn } from './plates.js'

const turns = side => side < 2 ? [0, 1, 2, 3] : [0, 1]

test('a picture lies on its side of the block, a hair outside it', () => {
  for (const shape of ['cube', 'enchanting_table', 'end_portal_frame', 'stairs', 'slab']) {
    const [front, ...smaller] = quadsOf(shape).reverse()
    // What lies low in its item is for floors and ceilings.
    const low = ['stairs', 'slab'].includes(shape)
    for (const side of low ? [0, 1] : [0, 1, 2, 3, 4, 5]) {
      for (const turn of turns(side)) {
        const [along, off] = amiss(front, headOf(shape), side, turn)
        assert.ok(along < 0.0028 && off > 0.0009 && off < 0.019, `${shape} on side ${side}, turned by ${turn}: ${along}, ${off}`)
        // Upside down in its item, it is right where the stand is turned by half more.
        const [over] = amiss(front, headOf(shape, true), side, side < 2 ? (turn + 2) % 4 : turn + 2, turn)
        if (!low) assert.ok(over < 0.0028, `${shape} upside down on side ${side}: ${over}`)
        for (const quad of smaller) assert.ok(amiss(quad, headOf(shape), side, turn)[0] < 0.0031)
      }
    }
  }
})

test('all of an item is covered on a head, its back as well', () => {
  const box = (from, to, sides) => ({ from, to, faces: Object.fromEntries(sides.split(' ').map(side => [side, { texture: '#own' }])) })
  const all = 'down up north south west east'
  const items = {
    cube: [box([0, 0, 0], [16, 16, 16], all)], enchanting_table: [box([0, 0, 0], [16, 12, 16], all)], end_portal_frame: [box([0, 0, 0], [16, 13, 16], all)],
    slab: [box([0, 0, 0], [16, 8, 16], all)], stairs: [box([0, 0, 0], [16, 8, 16], all), box([8, 8, 0], [16, 16, 16], 'up north south west east')]
  }
  for (const [shape, own] of Object.entries(items)) assert.deepEqual(uncovered([...own, ...quadsOf(shape)]), [], shape)
  // A lower item under a picture as wide as it is high would reach out on both sides, and nothing hides a back without a picture of its own.
  assert.deepEqual(uncovered([box([-1, 0, 0], [16, 16, 16], all), ...quadsOf('cube')]), ['north', 'south', 'x'])
  assert.deepEqual(uncovered([...items.cube, ...quadsOf('cube').slice(1)]), ['south'])
})

// Beyond these it takes the limit instead (`ItemTransformVec3f.Deserializer`, 1.8.9 jar).
test('the game takes what a model says for a head as it is', () => {
  for (const shape of ['cube', 'enchanting_table', 'end_portal_frame', 'stairs', 'slab']) {
    for (const { translation, scale } of [headOf(shape), headOf(shape, true)]) assert.ok(translation.every(n => Math.abs(n) <= 24) && scale.every(n => Math.abs(n) <= 4), `${shape}: ${translation}, ${scale}`)
  }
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
  const head = lampHead()
  // What the game cuts off beyond these (`ItemTransformVec3f.Deserializer`, 1.8.9 jar).
  assert.ok(head.translation.every(n => Math.abs(n) <= 24) && head.scale.every(n => n <= 4))
  for (const corner of [[0, 0, 0], [16, 0, 16], [5, 1, 11], [16, 16, 0]]) {
    const at = worn(corner, LAMP_STAND, head).map((n, i) => n * 16 + LAMP_STAND.feet[i] / 2)
    assert.ok(at.every((n, i) => Math.abs(n - corner[i]) < 1e-3), `${corner}: ${at}`)
  }
  const source = fs.readFileSync(new URL('../../engine/steps/s777_778/plates.calx', import.meta.url), 'utf8')
  const [feet, lower, yaw] = [/const LAMP: .* = \((.*)\)/, /const LOWER: i32 = (\d+)/, /const LAMP_YAW: i32 = (\d+)/].map(r => r.exec(source)[1])
  assert.deepEqual([feet, Number(lower), yaw * 90], [LAMP_STAND.feet.join(', '), LAMP_STAND.lower, LAMP_STAND.yaw])
  assert.ok(![...CUBES, ...LOWS].some(({ name }) => name === LAMP.name || name === LAMP.hat))
})

test('no item carries two pictures, and none is worn in the place of one that carries one', () => {
  const carriers = [...CUBES, ...LOWS].map(c => c.name)
  assert.equal(new Set(carriers).size, carriers.length)
  assert.equal(new Set(carriers.map(fileOf)).size, carriers.length)
  assert.deepEqual([...CUBES, ...LOWS].filter(c => carriers.includes(c.hat)), [])
})

/** A block whose sides are `side`, but for its lower and upper one. */
const block = (name, side, top = side) => ({ block: { name, looks: [] }, states: new Map([[0, [[top, 0], [top, 0], ...Array(4).fill([side, 0])]]]) })
const carriers = n => Array.from({ length: n }, (_, i) => ({ name: `item_${i}`, hat: 'wool' }))

test('the blocks a player has most of come first, and those that look the same come together', () => {
  const all = [block('warped_hyphae', 'a'), block('cherry_planks', 'b'), block('cut_copper', 'c'), block('waxed_cut_copper', 'c'), block('jigsaw', 'd')]
  const names = n => choose(all, carriers(n), carriers(0)).blocks.map(b => b.block.name)
  assert.deepEqual(names(1), ['cherry_planks'])
  assert.deepEqual(names(2), ['cherry_planks', 'cut_copper', 'waxed_cut_copper'])
  // What is met only by commands never does.
  assert.equal(names(9).length, 4)
})

test('a picture that is only on the ground is carried by an item that is low, and one that walls have too isn\'t carried twice', () => {
  const { carries } = choose([block('pillar', 'side', 'end'), block('other', 'end')], carriers(2), carriers(1))
  assert.deepEqual(carries.map(c => [c.picture, c.low]), [['end', false], ['side', false]])
  assert.deepEqual(choose([block('pillar', 'side', 'end')], carriers(2), carriers(1)).carries.map(c => [c.picture, c.low]), [['side', false], ['end', true]])
  assert.equal(choose([block('pillar', 'side', 'end')], carriers(2), carriers(0)).blocks.length, 0)
})

test('each picture goes to an item so that all of them together look most like theirs', () => {
  assert.deepEqual(cheapest([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2])
  // The one that is best for both goes to the one that would lose more without it, and what is over gets nothing.
  assert.deepEqual(cheapest([[1, 2, 9], [1, 5, 9]]), [1, 0])
  assert.deepEqual(cheapest([]), [])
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
