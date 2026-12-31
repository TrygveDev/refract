import assert from 'node:assert/strict'
import test from 'node:test'
import { wrongVersions } from '../lib/textures.js'

test('a version whose looks nobody can read is refused before anything starts', () => {
  assert.equal(wrongVersions({ clients: '1.8.9,1.21.4,26.1.2', fresh: 'all', restarts: '1.8.9,26.4.1', standstill: 'none', tight: '1.8.9,26.3' }), null)
  assert.match(wrongVersions({ clients: '1.8.9,1.13.2,1.14,1.21.4,26.3' }), /^--clients can't play 26\.3, as mineflayer has no data for versions after 26\.1/)
  assert.match(wrongVersions({ clients: 'none', 'slow-answer': '26.2,26.3', tight: '26.4.1,1.8.9' }), /^--slow-answer can't play 26\.2 and 26\.3, .*\. --tight can't play 26\.4\.1, /)
  // One that isn't there at all is an error right away too, wherever it stands.
  assert.throws(() => wrongVersions({ clients: 'none', sounds: '1.8.9,1.99' }), /1\.99/)
})
