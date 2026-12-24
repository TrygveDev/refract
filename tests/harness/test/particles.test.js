// The particles an older game is shown as something else, held to the games' own lists.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { constants, count, inPlace, lists, newest, rows } from '../lib/particles.js'

const versions = [...lists.keys()].sort((a, b) => a - b)

test('every row is read, by number', () => {
  assert.equal(rows.length, count)
  assert.deepEqual(rows.map(r => r.id), rows.map(r => r.id).toSorted((a, b) => a - b))
})

test('a particle has its number, and the first game that has it', () => {
  for (const { id, name, since } of rows) {
    assert.equal(newest[id], name)
    assert.equal(versions.find(v => lists.get(v).includes(name)), since, name)
  }
})

test('what is shown is in the game it is shown in', () => {
  // Before 1.13 the names are others, and the bots look there (`survival/stages/particles.js`).
  for (const version of versions.filter(v => v >= 393 && v < 778)) {
    for (const { name, since } of rows) {
      const shown = inPlace(version, name)
      assert.equal(shown === null, version >= since)
      if (shown) assert.ok(shown.some(n => lists.get(version).includes(n)), `${version}: ${name} is shown as ${shown}`)
    }
  }
})

test('dust and leaves have a color, and dust a size', () => {
  for (const { name, to, color, size } of rows) {
    if (to === constants.DUST) assert.ok(size > 0 && (color !== null || name === 'tinted_leaves'), name)
    if (to === constants.TINTED_LEAVES) assert.notEqual(color, null, name)
  }
})
