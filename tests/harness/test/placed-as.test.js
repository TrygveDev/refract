import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { blocks, stateOf, statesOf } from '../../../tools/textures/data.js'
import { shownOn } from '../../../tools/textures/shown.js'
import { PROTOCOLS } from '../lib/versions.js'

const text = fs.readFileSync(new URL('../../../engine/steps/s777_778/items.calx', import.meta.url), 'utf8')
const said = Object.fromEntries([.../^const ON_A_WALL: .*= \[(.*)\]\r?$/m.exec(text)[1].matchAll(/\("(\w+)", "(\w+)"\)/g)].map(([, name, value]) => [name, value]))

// The game puts the block down by itself, facing away from the wall, and gives it what the item says (`BlockItem.place`). Whatever is seen there until the server answers must be the mushroom.
test('a shelf mushroom in the hand puts down the very state that shows a young one', () => {
  assert.deepEqual(Object.keys(said).sort(), blocks.get('iron_trapdoor').states.map(s => s.name).filter(name => name !== 'facing').sort())
  for (const protocol of PROTOCOLS.filter(id => id < 777)) {
    const { items, looks } = shownOn(protocol)
    const as = items.get('shelf_mushroom')
    const placed = statesOf('shelf_mushroom', { age: '0' }).map(([id, { facing }]) => [facing, stateOf(new Map(looks).get(id) ?? 0)])
    // An older game has no such trapdoor to spare, and up to 1.13.2 the item goes by its wear.
    if (placed.some(([, [name]]) => name !== 'iron_trapdoor')) { assert.notEqual(as, 'iron_trapdoor', `protocol ${protocol}`); continue }
    assert.equal(as, 'iron_trapdoor', `protocol ${protocol}`)
    for (const [facing, [, props]] of placed) assert.deepEqual({ ...props }, { ...said, facing }, `protocol ${protocol}, ${facing}`)
  }
})
