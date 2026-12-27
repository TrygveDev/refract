import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { targetData } from '../lib/registry-audit.js'
import { loadVersion } from '../lib/versions.js'

const text = fs.readFileSync(new URL('../../../engine/steps/s777_778/own_lines.calx', import.meta.url), 'utf8')
/** The pairs in the list `name` there. */
const pairs = name => [...text.match(new RegExp(`const ${name}: .+= \\[([^\\]]+)\\]`))[1].matchAll(/\((\d+), "([^"]+)"\)/g)].map(([, id, says]) => [Number(id), says])
const names = protocol => new Map(targetData(loadVersion(protocol)).itemRows.map(row => [row.id, row.name]))

test('the engine knows every disc and banner pattern that some game lacks, by the right number', () => {
  const newest = names(778)
  const discs = pairs('DISCS')
  for (const [id, song] of discs) assert.equal(newest.get(id), `music_disc_${song}`)
  const others = pairs('OTHERS')
  for (const [id, key] of others) assert.equal(newest.get(id), key.split('.').pop())
  // Those of 1.13, the first game with a name for each, and of 1.14, the first with banner patterns.
  const [first, patterns] = [393, 477].map(protocol => new Set(names(protocol).values()))
  const lacked = [...newest.values()].filter(name => (name.startsWith('music_disc_') && !first.has(name)) || (name.endsWith('_banner_pattern') && !patterns.has(name)))
  const known = [...discs.map(([, song]) => `music_disc_${song}`), ...others.map(([, key]) => key.split('.').pop())]
  assert.deepEqual(lacked.filter(name => !known.includes(name)), [])
})
