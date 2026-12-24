import test from 'node:test'
import assert from 'node:assert/strict'
import { Choices, layout } from '../lib/survival/containers.js'

const ctx = (protocol, packs) => ({ protocol, options: { packs } })

test('a window with its own picture is a chest of three rows, for who has the pack and lacks the window', () => {
  const kinds = (protocol, packs) => ['smithing', 'loom', 'grindstone', 'crafter_3x3', 'nautilus'].map(m => layout(ctx(protocol, packs), m).kind)
  assert.deepEqual(kinds(404, false), ['hopper', 'generic_9x6', 'hopper', 'crafting', 'hopper'])
  assert.deepEqual(kinds(404, true), Array(5).fill('generic_9x3'))
  // 1.8 gets no pack until the player turns it on, and has no picture of a window then either.
  assert.deepEqual(kinds(47, true), kinds(47, false))
  assert.deepEqual(kinds(764, true), ['smithing', 'loom', 'grindstone', 'generic_9x3', 'generic_9x3'])
  assert.deepEqual(kinds(776, true), ['smithing', 'loom', 'grindstone', 'crafter_3x3', 'horse'])
  assert.equal(layout(ctx(404, true), 'crafter_3x3').of(9), 16)
  assert.equal(layout(ctx(404, false), 'crafter_3x3').of(9), 0)
  assert.equal(layout(ctx(776, false), 'crafter_3x3').of(9), 45)
  assert.equal(layout(ctx(776, false), 'loom').choices, null)
})

test('the bar beside a picture\'s choices is turned until every one was in view', async () => {
  for (const count of [7, 12, 14, 33]) {
    const stacks = Array.from({ length: count }, (_v, n) => ({ blockId: n + 1, itemCount: 1 }))
    const below = Math.max(0, Math.ceil(count / 4) - 3)
    let row = 0
    const pressed = []
    const problems = []
    const screen = { layout: layout(ctx(404, true), 'loom'), read: place => stacks[4 * row + screen.layout.choices.indexOf(place)] ?? null }
    const client = {
      cursor: () => null,
      clickAs (place) {
        const n = screen.layout.choices.indexOf(place)
        if (n >= 0) pressed.push(4 * row + n)
        else row = Math.max(0, Math.min(below, row + (place === 7 ? -3 : 3)))
      }
    }
    const choices = new Choices({ client, idle () {}, until: async f => f(), problem: p => problems.push(p) }, screen)
    assert.deepEqual(await choices.all(), stacks)
    for (const n of [0, count - 1, Math.floor(count / 2)]) assert.equal(await choices.press(n), stacks[n])
    assert.deepEqual(pressed, [0, count - 1, Math.floor(count / 2)])
    assert.deepEqual(problems, [])
  }
})
