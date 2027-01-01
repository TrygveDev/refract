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
  const pack = CLICKS.map(({ name, as, held = as, props }) => [itemId(name), itemId(held), props])
  assert.deepEqual(engine.filter(([, as]) => as !== itemId('iron_trapdoor')), pack)
})

// One that lay on something else too would be a cactus flower there, or have another block flash at the click.
test('nothing else is on a state that a plant in the hand puts down, and a real one goes as another', () => {
  for (const protocol of PROTOCOLS.filter(id => id < 777)) {
    const { items, looks, real, under } = shownOn(protocol)
    const [down, up] = [below(protocol, 'item'), above(protocol, 'item')]
    for (const { name, as, held = as, props } of CLICKS) {
      const lacks = up[down[itemId(name)]] !== itemId(name)
      const goes = lacks && clicksOf(protocol).some(c => c.name === name && c.as === as)
      assert.equal(items.get(name) === held, goes, `protocol ${protocol}: ${name} as ${items.get(name)}`)
      if (!goes) continue
      for (const [id] of statesOf(as, props)) {
        for (const [from, to] of [...looks, ...real, ...under]) assert.notEqual(to, id, `protocol ${protocol}: ${stateOf(from)} is on what ${name} puts down`)
        const other = new Map(real).get(id)
        assert.equal(other !== undefined && stateOf(other)[0], as, `protocol ${protocol}: a real ${as} looks like ${name}`)
      }
    }
  }
})

// A game gives these one of 25 ages by chance when they are put down (`getStateForPlacement` of `KelpBlock` and `GrowingPlantHeadBlock`, 1.14.4 to 1.19.3 jars). Up to 1.13.2 an item can't say which.
test('a plant whose age is chance says which one it gets where another block is on one of them', () => {
  const chance = [.../^const BY_CHANCE: .*= \[(.*)\]\r?$/m.exec(text)[1].matchAll(/\((\d+), (\d+), (\d+)\)/g)].map(m => m.slice(1).map(Number))
  assert.deepEqual(props(/^const YOUNG: str = "(.*)"/m.exec(text)[1]), { age: '0' })
  const items = { kelp: 'kelp', twisting_vines: 'twisting_vines', weeping_vines: 'weeping_vines', cave_vines: 'glow_berries' }
  for (const protocol of PROTOCOLS.filter(id => id >= 477 && id < 777)) {
    const { looks, under } = shownOn(protocol)
    const [down, up] = [below(protocol), above(protocol)]
    for (const [name, item] of Object.entries(items)) {
      const ages = statesOf(name, {}).filter(([id, { age }]) => up[down[id]] === id && Number(age) < 25)
      if (!ages.length) continue
      const taken = new Set([...looks, ...under].map(([, to]) => to).concat(clicksOf(protocol).filter(c => c.as === name).flatMap(c => statesOf(name, c.props).map(([id]) => id))))
      const others = ages.filter(([id]) => taken.has(id))
      assert.equal(chance.some(([one, from, to]) => one === itemId(item) && protocol >= from && protocol <= to), others.length > 0, `protocol ${protocol}: ${others.length} ages of ${name} are others`)
      assert.ok(others.every(([, { age }]) => age !== '0'), `protocol ${protocol}: ${name} of age 0 is another`)
    }
  }
})
