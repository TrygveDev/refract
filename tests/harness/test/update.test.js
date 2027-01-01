import assert from 'node:assert/strict'
import test from 'node:test'
import { newWarnings, packsAfterUpdate } from '../lib/textures.js'

const before = new Map([['same', 1], ['old', 1]])

test('an update keeps the packs that are still right, makes the rest and deletes the old ones', () => {
  assert.deepEqual(packsAfterUpdate(before, new Map([['same', 1], ['new', 2]]), ['same', 'new']), { before: 2, kept: 1, made: 1, gone: 1, problems: [] })
})

test('packs that are made again, missing or left behind are told', () => {
  const { problems } = packsAfterUpdate(before, new Map([['same', 2], ['old', 1]]), ['same', 'new'])
  assert.deepEqual(problems.map(p => p.replace(/^\d+ /, '')), ['packs that were there were made again: same', 'packs aren\'t there after the update: new', 'packs of the older version are still there: old'])
})

test('packs the older version was not done with may be made again', () => {
  assert.deepEqual(packsAfterUpdate(new Map([['same', 1]]), new Map([['same', 2]]), ['same'], false), { before: 1, kept: 0, made: 1, gone: 0, problems: [] })
})

test('only a warning the older version did not give is one after an update', () => {
  const before = ['[10:00:00] [Plugin Host/WARN]: Plugin refract runs native without a sandbox.', '[10:00:01] [Plugin Host/INFO]: Loaded plugin refract 0.5.0 (native) in 122.9 ms', '[10:00:02] [Server thread/WARN]: 3 of 5 are late']
  const after = ['[11:00:00] [Plugin Host/WARN]: Plugin refract runs native without a sandbox.', '[11:00:01] [Plugin Host/INFO]: Loaded plugin refract 0.6.0 (native) in 98.1 ms', '[11:00:02] [Server thread/WARN]: 4 of 6 are late', '[11:00:03] [Plugin Host/WARN]: Plugin refract ran over its time budget']
  assert.deepEqual(newWarnings(before, after), [])
  assert.deepEqual(newWarnings(before, [...after, '[11:00:04] [Plugin Host/WARN]: Plugin refract was denied events']), ['[Plugin Host/WARN]: Plugin refract was denied events'])
})
