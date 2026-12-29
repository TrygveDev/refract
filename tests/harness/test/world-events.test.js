import assert from 'node:assert/strict'
import test from 'node:test'
import { counts } from '../lib/sound-page.js'
import { gaps, LEFT, told } from '../lib/world-events.js'

test('every event an older game doesn\'t know is told to it, or left out for a reason', () => {
  assert.deepEqual(gaps(), [])
})

test('an event that is missing, too new or has another sound is found', () => {
  const table = told()
  table.delete(1505)
  table.set(1501, { ...table.get(1501), since: 393 })
  table.set(1042, { ...table.get(1042), sounds: [[548, 'block.grindstone.use']] })
  table.set(2013, { since: 766, sounds: [], particles: [] })
  const found = gaps(table)
  assert.equal(found.length, 4, found.join('\n'))
  for (const event of [1505, 1501, 1042, 2013]) assert(found.some(f => f.startsWith(`${event}:`)), `${event}`)
  assert(2013 in LEFT)
})

test('a sound counts once, as the pack brings it to a game that has its name and no recording', () => {
  const heard = (heard, taken, same = false) => ({ same, heard, taken })
  assert.deepEqual(counts([heard('a', 'a', true), heard('b', 'refract:b', true), heard('stone', 'refract:c'), heard('stone', 'stone'), heard(null, null)]), { same: 1, brings: 2, other: 1, none: 1 })
})
