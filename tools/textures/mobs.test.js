import assert from 'node:assert/strict'
import test from 'node:test'
import { wearing } from './mobs.js'

const base = (name, uses, looks) => ({ name, uses, looks, models: [] })

test('models of mobs go on the item with the most room, but never on a helmet or on armor of leather', () => {
  const [hoe, sword, helmet, boots] = [base('iron_hoe', 250, 240), base('iron_sword', 250, 200), base('iron_helmet', 165, 2), base('leather_boots', 65, 2)]
  const wears = wearing({ bases: [hoe, helmet, boots, sword] })
  assert.equal(wears.add(['a', 'b']).number, 201)
  assert.deepEqual([hoe, sword, helmet, boots].map(b => b.looks), [240, 202, 2, 2])
  assert.equal(sword.mobs, 201)
  // One of these games draws a stand's helmet as armor, whatever its model is, and colors what is of leather.
  assert.throws(() => wears.add(Array(60).fill('c')), /no item has room for 60/)
})
