import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { MOMENTS, cutShort, isWhole, lotsIn } from '../lib/textures-ended.js'

const files = sizes => ({ sizes: new Map(Object.entries(sizes)), most: 3, all: 90 })

test('what a server is in the middle of is told by the files it has written', () => {
  const [none, fetching, changing, packing] = [{}, { 'originals-0.bin': 1, 'originals-1.bin': 1, 'originals-2.bin': 1, 'piece-0-1.bin': 9 }, { 'originals-1.bin': 1, 'originals-2.bin': 1 }, { 'a.zip': 20, 'b.zip': 11 }].map(files)
  assert.equal(lotsIn(fetching.sizes), 3)
  assert.deepEqual([none, fetching].map(MOMENTS.fetching), [false, true])
  assert.deepEqual([fetching, changing].map(MOMENTS.changing), [false, true])
  assert.deepEqual([none, changing, files({ 'a.zip': 30 }), packing].map(MOMENTS.packing), [false, false, false, true])
})

test('nothing is under way once all pieces are there and what stands beside them is gone', () => {
  const there = { 'piece-0-1.bin': 5, 'piece-1-2.bin': 7, 'a.zip': 9 }
  const whole = sizes => isWhole(new Map(Object.entries(sizes)), [5, 7])
  assert.equal(whole(there), true)
  for (const more of [{ 'piece-1-2.bin': 6 }, { 'originals-3.bin': 1 }, { 'originals.bin': 1 }, { 'halfway.bin': 1 }, { 'piece-2-3.bin': 1 }]) assert.equal(whole({ ...there, ...more }), false)
  assert.equal(whole({ 'piece-0-1.bin': 5, 'a.zip': 9 }), false)
})

test('a pack that isn\'t what its name says is found', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-ended-test-'))
  try {
    const name = crypto.createHash('sha1').update('whole').digest('hex')
    fs.writeFileSync(path.join(dir, `${name}.zip`), 'whole')
    fs.writeFileSync(path.join(dir, 'piece-0-1.bin'), 'no pack')
    assert.deepEqual(cutShort(dir), [])
    fs.writeFileSync(path.join(dir, `${name}.zip`), 'who')
    assert.deepEqual(cutShort(dir), [`${name}.zip`])
  } finally {
    fs.rmSync(dir, { recursive: true })
  }
})
