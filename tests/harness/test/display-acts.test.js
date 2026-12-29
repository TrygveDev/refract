import assert from 'node:assert/strict'
import test from 'node:test'
import { DISPLAYS, FIRST, LAST, PARTS, allTheyCan, bearers, displaysOn, unknown } from '../lib/display-acts.js'
import { entityFields } from '../lib/semantics.js'
import { PROTOCOLS } from '../lib/versions.js'

const without = PROTOCOLS.filter(p => p >= FIRST && p <= LAST)

test('every value of a display that a player sees is in one part', () => {
  const newest = PROTOCOLS.at(-1)
  for (const [type, kind] of Object.entries(DISPLAYS)) {
    const said = PARTS.filter(({ of }) => !of || of.includes(kind)).flatMap(p => p.values)
    const own = entityFields(type, newest).filter(f => f.class.startsWith('Display')).map(f => f.name)
    assert.ok(own.length > 15, `${type} has ${own.length}`)
    for (const name of own) assert.equal(said.filter(v => v === name).length, 1, `${type}: ${name}`)
  }
})

test('every value of those games\' entities that words, an item, a block or a turn could go into has been looked at', () => {
  for (const p of without) assert.deepEqual(unknown(p), [], `protocol ${p}`)
  // It does find one: the newest game has displays, which nothing here knows.
  assert.ok(unknown(PROTOCOLS.at(-1)).includes('Display.scale'))
})

test('what is said to be the limit of a game is what nothing in it can bear', () => {
  for (const p of without) {
    // Only a name draws words, and it faces the player in one size.
    assert.deepEqual(bearers('text', p).map(b => [b.name, b.turns, b.sizes]), [['a name', 'player', [1]]], `protocol ${p}`)
    // No game draws a block in its state without taking the clicks for what is behind it.
    assert.ok(!bearers('block', p).some(b => b.state), `protocol ${p}`)
    // Of a block, an item and with those a letter there can be one turned in any way, with a model of the pack. So a pack can add to every part, and none leaves the count as a whole.
    for (const kind of ['block', 'item']) assert.ok(bearers(kind, p).some(b => b.turns === 'any' && b.models), `${kind} on protocol ${p}`)
  }
})

test('a display counts once nothing is left that its game can show', () => {
  for (const p of PROTOCOLS) {
    const done = allTheyCan(p)
    if (p < FIRST || p > LAST) assert.equal(done.size, 0)
    for (const [type, gone] of done) {
      const { some, left } = displaysOn(p).get(type)
      assert.deepEqual([left, gone], [[], some], `${type} on protocol ${p}`)
    }
  }
})
