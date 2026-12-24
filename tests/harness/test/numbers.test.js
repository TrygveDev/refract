// What a newer weapon or piece of armor says of itself on an older game, as the engine has it, is what the tables say.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { FILE, SOURCE } from '../../../tools/blocks/numbers.mjs'

test('engine/gen/numbers.calx is up to date', () => {
  assert.ok(fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') === SOURCE, 'run node tools/blocks/numbers.mjs')
})
