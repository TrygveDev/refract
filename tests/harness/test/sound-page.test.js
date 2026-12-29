// The numbers of docs/SOUNDS.md: each sound is in one column and no more.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PAGE, counts } from '../lib/sound-page.js'
import { rowsOf } from '../lib/how-much.js'

test('a sound the pack brings counts once, though the game has another by its name', () => {
  const rows = [
    { heard: 'a', taken: 'a', same: true }, { heard: 'b', taken: 'refract:b', same: true }, { heard: 'a', taken: 'refract:c', same: false }, { heard: null, taken: 'refract:d', same: false },
    { heard: 'a', taken: 'a', same: false }, { heard: null, taken: null, same: false }
  ]
  assert.deepEqual(counts(rows), { same: 1, brings: 3, other: 1, none: 1 })
})

test('the columns of docs/SOUNDS.md come to all sounds on every version', () => {
  const page = fs.readFileSync(PAGE, 'utf8')
  const all = Number(/Each of the ([\d,]+) sounds/.exec(page)[1].replace(',', ''))
  const rows = rowsOf(page, ['Client', 'The same recordings'])
  assert.ok(rows.length > 20)
  for (const row of rows) assert.equal(['The same recordings', 'From the pack', 'Stand-in', 'Nothing'].reduce((sum, head) => sum + Number(row[head]), 0), all, row.Client)
})
