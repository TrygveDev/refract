// What the plugin keeps in the server's memory outlives a restart in place, and the next Refract may be another one. engine/swap.calx throws away what that one can't read, by its
// name, so its list has to have them all.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { repoRoot } from '../lib/paths.js'

const root = repoRoot()
const read = (...at) => fs.readFileSync(path.join(root, ...at), 'utf8')

test('every name under which the plugin keeps something is in the list of the swap', () => {
  const list = /const NAMES: \[str; \d+\] = \[([^\]]*)\]/.exec(read('engine', 'swap.calx'))[1]
  const cleared = new Set([...list.matchAll(/"([^"]+)"/g)].map(m => m[1]))
  const kept = []
  for (const file of fs.readdirSync(path.join(root, 'plugin')).filter(f => f.endsWith('.calx') && f !== 'kept.calx')) {
    const text = read('plugin', file)
    for (const [, name] of text.matchAll(/kee?pt?_as\((?:self\.)?g, String\((\w+)\)/g)) {
      kept.push([file, new RegExp(`const ${name}: str = "([^"]+)"`).exec(text)[1]])
    }
  }
  assert.ok(kept.length > 15, 'the names are written otherwise now')
  assert.deepEqual(kept.filter(([, name]) => !cleared.has(name)), [])
})
