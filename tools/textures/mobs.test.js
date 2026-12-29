import assert from 'node:assert/strict'
import test from 'node:test'
import { squares, wearing } from './mobs.js'

const base = (name, uses, looks) => ({ name, uses, looks, models: [] })

test('models of mobs go on the item with the most room, but never on a helmet or on armor of leather', () => {
  const [hoe, sword, helmet, boots] = [base('iron_hoe', 250, 240), base('iron_sword', 250, 200), base('iron_helmet', 165, 2), base('leather_boots', 65, 2)]
  const wears = wearing({ bases: [hoe, helmet, boots, sword] })
  assert.equal(wears.add(['a', 'b']).number, 201)
  assert.deepEqual([hoe, sword, helmet, boots].map(b => b.looks), [240, 202, 2, 2])
  assert.equal(sword.mobs, 201)
  // One of these games draws a stand's helmet as armor, whatever its model is, and colors what is of leather.
  const bases = [hoe, helmet, boots, sword]
  const more = wearing({ bases })
  assert.equal(more.add(Array(60).fill('c')).number, 1)
  assert.deepEqual(bases.slice(4).map(({ name, uses, looks, worn }) => ({ name, uses, looks, worn })), [{ name: 'elytra', uses: 432, looks: 60, worn: 0 }])
  assert.throws(() => more.add(Array(400).fill('c')), /no item has room for 400/)
})

// How bright a game shows a side that looks up on a model that is `x`, `y` and `z` large: two lights from above and a little to the sides, on a normal that is only as long as it should be where a model is as large along each axis.
const light = (protocol, [x, y, z]) => 0.4 + 0.6 * 2 / Math.hypot(0.2, 1, 0.7) * (protocol < 573 ? z / y : Math.min(1, Math.cbrt(x * y * z) / y))

test('a square over an ominous spawner has its own color in each game, and its own size', () => {
  for (const protocol of [477, 498, 573, 754, 761]) {
    for (const [i, { plane, scale }] of squares(protocol).entries()) {
      const bright = light(protocol, scale)
      assert.ok(bright > 0.9 && bright < 1.25, `${protocol}: ${bright}`)
      const [high, wide] = [(plane.to[0] - plane.from[0]) * Math.sin(Math.PI / 8) * scale[1], (plane.to[2] - plane.from[2]) * scale[2]].map(n => n / 16 * 0.4375)
      assert.ok(Math.abs(high - wide) < 1e-4 && Math.abs(high - [0.02, 0.035, 0.05, 0.065, 0.08][i]) < 1e-4, `${high} ${wide}`)
      assert.ok(plane.from.every(n => n >= -16) && plane.to.every(n => n <= 32))
    }
  }
})
