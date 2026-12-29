import assert from 'node:assert/strict'
import test from 'node:test'
import { DISPLAYS, FIRST, FONTS, LAST, MODELS, PARTS, allTheyCan, bearers, displaysOn, unknown } from '../lib/display-acts.js'
import { entityFields } from '../lib/semantics.js'
import { PROTOCOLS } from '../lib/versions.js'

const without = PROTOCOLS.filter(p => p >= FIRST && p <= LAST)
const can = (part, kind, protocol) => PARTS.find(p => p.part === part).can(kind, protocol)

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
    // A block and an item can be turned in any way.
    for (const kind of ['block', 'item']) assert.ok(bearers(kind, p).some(b => b.turns === 'any'), `${kind} on protocol ${p}`)
    // Before the pack can say which model a stack has, and which font a text has, there is no other way.
    assert.equal(can('its size', 'text', p), p >= MODELS ? 'some' : 'never')
    assert.equal(can('how it is turned', 'text', p), p >= MODELS ? 'all' : 'never')
    assert.equal(can('what it shows', 'block', p), p >= MODELS ? 'all' : 'some')
    // What it can't have at all isn't left to do, and what there is less of than all has a reason.
    for (const [type, { never, left }] of displaysOn(p)) assert.ok(!left.some(([part]) => never.includes(part)), `${type} on protocol ${p}`)
  }
  for (const { part, can, why } of PARTS) assert.equal(Boolean(why), without.some(p => Object.values(DISPLAYS).some(kind => can(kind, p) !== 'all')), part)
  assert.ok(MODELS < FONTS)
})

test('a display counts once nothing is left that its game can show', () => {
  for (const p of PROTOCOLS) {
    const done = allTheyCan(p)
    if (p < FIRST || p > LAST) assert.equal(done.size, 0)
    for (const [type, gone] of done) {
      const { never, some, left } = displaysOn(p).get(type)
      assert.deepEqual([left, gone.length], [[], never.length + some.length], `${type} on protocol ${p}`)
    }
  }
})
