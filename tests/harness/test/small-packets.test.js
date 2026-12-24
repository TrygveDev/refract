import assert from 'node:assert/strict'
import test from 'node:test'
import { madeEvening } from '../lib/made-evening.js'
import { dearer, sumUp } from '../lib/small-packets.js'

const COMMON = ['entity_velocity', 'entity_head_rotation', 'rel_entity_move', 'entity_move_look', 'entity_look']
const each = n => sumUp([...COMMON, 'map_chunk'], [...COMMON.map(() => n), 1e6])

test('only what comes with every mob that moves counts', () => {
  assert.equal(each(100).together, 100)
  assert.deepEqual(sumUp([...COMMON, 'entity_velocity'], [10, 20, 30, 40, 50, 30]), { together: 30, entity_velocity: 20, entity_head_rotation: 20, rel_entity_move: 30, entity_move_look: 40, entity_look: 50 })
})

test('a count that can\'t be right is a fault and no answer', () => {
  assert.throws(() => sumUp(COMMON, [1]), /1 packets were counted, and 5 sent/)
  assert.throws(() => each(0), /counts no loop turns/)
})

test('more than two of a hundred over what is written down is too much, on any version', () => {
  const written = { '1.8.9': each(200), '1.21.8': each(100) }
  assert.equal(dearer(written, { '1.8.9': each(204), '1.21.8': each(102) }).over, false)
  const { over, lines } = dearer(written, { '1.8.9': each(200), '1.21.8': each(103) })
  assert.equal(over, true)
  assert.deepEqual(lines.slice(0, 3), ['1.8.9: 200 turns a packet, 200 written down (+0.0 %)', '1.21.8: 103 turns a packet, 100 written down (+3.0 %)', '  entity_velocity: 100 -> 103'])
})

test('a version nobody wrote down is too much, and one that got cheaper is said', () => {
  assert.equal(dearer({}, { '1.8.9': each(1) }).over, true)
  const { over, lines } = dearer({ '1.8.9': each(200) }, { '1.8.9': each(150) })
  assert.equal(over, false)
  assert.match(lines[1], /cheaper/)
})

test('the made evening is the same every time, and has what a real one has', () => {
  // The hills of a second one in the same program are others, and no small packet has any.
  const small = ({ frames, begins, names }) => Buffer.concat(frames.slice(begins).filter((_, i) => names[i] !== 'map_chunk'))
  const [one, other] = [madeEvening({ ticks: 40 }), madeEvening({ ticks: 40 })]
  assert.ok(small(one).equals(small(other)))
  assert.equal(one.names.length, one.frames.length - one.begins)
  for (const name of [...COMMON, 'map_chunk', 'spawn_entity', 'entity_destroy', 'entity_metadata']) assert.ok(one.names.includes(name), name)
})
