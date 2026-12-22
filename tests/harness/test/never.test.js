import assert from 'node:assert/strict'
import test from 'node:test'

test('never for main: this is red on purpose, to see that nothing merges it', () => assert.fail('red on purpose'))
