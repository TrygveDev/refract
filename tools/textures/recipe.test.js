import assert from 'node:assert/strict'
import test from 'node:test'
import { crc32 } from 'node:zlib'
import { finish, plan, recipe } from './recipe.js'

test('a pack keeps its zip and hash when another pack uses its files first', () => {
  const bytes = Buffer.from('ab')
  const files = ['a', 'b'].map((name, from) => ({ name, from, packed: 1, size: 1, method: 0, crc: crc32(bytes.subarray(from, from + 1)) }))
  const where = { version: 'test', url: '', parts: [{ from: 0, to: 2, files: 2, sha256: '00'.repeat(32) }], files }
  const pack = (...entries) => ({ files: new Map(entries), protocols: [477], items: [], states: [] })
  const first = { kind: 2, file: 'a', color: 1 }
  const last = { kind: 2, file: 'b', color: 2 }
  const another = { kind: 2, file: 'a', color: 3 }
  const text = { kind: 0, json: 'two' }
  const ours = pack(['a', { kind: 1, file: 'a' }], ['b', first], ['c', last], ['d', another], ['e', { kind: 0, json: 'one' }], ['f', text])
  const made = (...packs) => {
    const p = plan({ bytes }, where, packs)
    return recipe(finish(p, p.made.map(f => Buffer.from([f.color])))).packs.at(-1)
  }
  const alone = made(ours)
  assert.equal(alone.files, 6)
  for (const file of [last, another, text]) assert.deepEqual(made(pack(['other', file]), ours), alone)
})
