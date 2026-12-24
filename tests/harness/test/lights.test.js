// The table of blocks whose light older games get wrong says what the mappings, the packs and the games' own numbers say.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { FILE, source } from '../../../tools/blocks/lights.mjs'

test('engine/gen/lights.calx is up to date', () => {
  assert.ok(fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') === source(), 'run node tools/blocks/lights.mjs')
})
