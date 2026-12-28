// What a tool may break is a list of names up to 1.20.4: the engine calls every block what each of those games calls it.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { FILE, PLACED, RENAMED, ROWS, SOURCE, VERSIONS } from '../../../tools/blocks/names.mjs'
import { load } from '../../../tools/registries/lists.mjs'
import { blocks } from '../../../tools/textures/data.js'
import { above } from '../../../tools/textures/mappings.js'

test('engine/gen/blocks.calx is up to date', () => {
  assert.ok(fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') === SOURCE, 'run node tools/blocks/names.mjs')
})

test('every block from 1.13 to 1.20.4 is called by its own name there', () => {
  const now = load('block').get(779).list.map(entry => entry.split('[')[0])
  let blocks = 0
  for (const [protocol, { version, list }] of load('block')) {
    if (protocol < 393 || protocol > 765) continue
    // As `Names.of` in engine/types/rules.calx does it.
    list.forEach((entry, id) => {
      const block = above(protocol, 'block')[id]
      const older = RENAMED.find(([last, renamed]) => renamed === block && protocol <= last)
      assert.equal(older ? older[2] : now[block], entry.split('[')[0], version)
      blocks++
    })
  }
  assert.ok(blocks > 15000, `${blocks} looked at`)
})

test('the rows say what every older game has for each block of 26.4', () => {
  let pairs = 0
  VERSIONS.forEach((version, v) => {
    const there = at => ROWS[at].since <= version ? [ROWS[at].block] : ROWS[at].to.flatMap(there)
    for (const { id, name, minStateId, maxStateId } of blocks.values()) {
      const placed = new Set(PLACED[v].slice(minStateId, maxStateId + 1))
      assert.deepEqual([...new Set(there(id))].sort((a, b) => a - b), [...placed].sort((a, b) => a - b), `${name} on ${version}`)
      pairs++
    }
  })
  assert.ok(pairs > 65000, `${pairs} looked at`)
})
