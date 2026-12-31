import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { CLICKS, clicksOf } from '../../../tools/textures/clicks.js'
import { blocks, itemId, stateOf, statesOf } from '../../../tools/textures/data.js'
import { above, below } from '../../../tools/textures/mappings.js'
import { shownOn } from '../../../tools/textures/shown.js'
import { PROTOCOLS } from '../lib/versions.js'

const text = fs.readFileSync(new URL('../../../engine/steps/s777_778/items.calx', import.meta.url), 'utf8')
const props = said => Object.fromEntries(said.split(',').map(part => part.split('=')))
/** What the engine has the items say that they put down: [item, the item it goes as, the state of that one's block]. */
const engine = [.../^const AT_THE_CLICK: .*= \[\r?\n([^]*?)^\]/m.exec(text)[1].matchAll(/\((\d+), (\d+), "([^"]+)"\)/g)].map(([, item, as, said]) => [Number(item), Number(as), props(said)])
const MUSHROOM = itemId('shelf_mushroom')

// The game puts the block down by itself, facing away from the wall, and gives it what the item says (`BlockItem.place`). Whatever is seen there until the server answers must be the mushroom.
test('a shelf mushroom in the hand puts down the very state that shows a young one', () => {
  const [, as, said] = engine.find(([item]) => item === MUSHROOM)
  assert.equal(as, itemId('iron_trapdoor'))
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

test('a plant in the hand puts down what the pack draws it on', () => {
  const pack = CLICKS.map(({ name, as, props }) => [itemId(name), itemId(as), props])
  assert.deepEqual(engine.filter(([, as]) => as !== itemId('iron_trapdoor')), pack)
})

// One that lay on something else too would be a cactus flower there, or have another block flash at the click.
test('nothing else is on a state that a plant in the hand puts down, and a real one goes as another', () => {
  for (const protocol of PROTOCOLS.filter(id => id < 777)) {
    const { items, looks, real, under } = shownOn(protocol)
    const [down, up] = [below(protocol, 'item'), above(protocol, 'item')]
    for (const { name, as, props } of CLICKS) {
      const lacks = up[down[itemId(name)]] !== itemId(name)
      const goes = lacks && clicksOf(protocol).some(c => c.name === name && c.as === as)
      assert.equal(items.get(name) === as, goes, `protocol ${protocol}: ${name} as ${items.get(name)}`)
      if (!goes) continue
      for (const [id] of statesOf(as, props)) {
        for (const [from, to] of [...looks, ...real, ...under]) assert.notEqual(to, id, `protocol ${protocol}: ${stateOf(from)} is on what ${name} puts down`)
        const other = new Map(real).get(id)
        assert.equal(other !== undefined && stateOf(other)[0], as, `protocol ${protocol}: a real ${as} looks like ${name}`)
      }
    }
  }
})
