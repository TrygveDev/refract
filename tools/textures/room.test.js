// How many things at once the programs do, on a machine that is there for them alone and on one where somebody is at work.
import assert from 'node:assert/strict'
import os from 'node:os'
import test from 'node:test'
import { Lanes } from './lanes.js'
import { atOnce, room } from './room.js'

/** What `ask` says on a machine with that many processors and gigabytes free, in an environment with only `env` of what counts. */
function on (t, { processors, free, env = {} }, ask) {
  const before = { CI: process.env.CI, REFRACT_ALONE: process.env.REFRACT_ALONE }
  const mocks = [t.mock.method(os, 'freemem', () => free * 2 ** 30), t.mock.method(os, 'availableParallelism', () => processors)]
  try {
    for (const name in before) delete process.env[name]
    Object.assign(process.env, env)
    return ask()
  } finally {
    for (const name in before) if (before[name] === undefined) delete process.env[name]; else process.env[name] = before[name]
    for (const mock of mocks) mock.mock.restore()
  }
}

test('where somebody may be at work four run at once, and 10 GB stay free', t => {
  const at = free => on(t, { processors: 16, free }, () => [room(), atOnce(1.5, { most: 8 }), atOnce(0.4, { most: 8, least: 2 })])
  assert.deepEqual(at(30), [20, 4, 4])
  assert.deepEqual(at(14), [4, 2, 4])
  // One has to run, or nothing would ever come of it.
  assert.deepEqual(at(9), [-1, 1, 2])
})

test('a machine that is there for this alone is used as far as it goes', t => {
  for (const env of [{ CI: 'true' }, { REFRACT_ALONE: '1' }]) {
    const at = (processors, free) => on(t, { processors, free, env }, () => [room(), atOnce(1.5, { most: 8 }), atOnce(0.4, { most: 8, least: 2 })])
    assert.deepEqual(at(4, 14), [10, 4, 4])
    assert.deepEqual(at(6, 10), [6, 4, 6])
    assert.deepEqual(at(16, 30), [26, 8, 8])
  }
})

// What a build of all versions takes with so many lanes, as it was measured (lanes.js).
const TAKES = { 1: 5.6, 2: 7.1, 3: 8.5, 4: 10.1 }

test('a pack build leaves 10 GB to whoever is at work, and takes what there is elsewhere', t => {
  const lanes = (processors, free, env) => on(t, { processors, free, env }, () => new Lanes(31).most)
  assert.deepEqual([31, 20.2, 18.8, 17.2, 15.6, 8].map(free => lanes(16, free)), [4, 4, 3, 2, 1, 1])
  for (let free = 15.6; free < 32; free += 0.1) assert.ok(free - TAKES[lanes(16, free)] > 9.9, `with ${free} GB free`)
  // GitHub's machines, and one that lends 10 GB.
  assert.deepEqual([lanes(4, 14, { CI: 'true' }), lanes(6, 10, { REFRACT_ALONE: '1' })], [4, 3])
  assert.equal(on(t, { processors: 16, free: 31 }, () => new Lanes(2).most), 2)
})
