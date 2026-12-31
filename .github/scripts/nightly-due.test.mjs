import assert from 'node:assert/strict'
import test from 'node:test'
import { playedBy, tonight } from './nightly-due.mjs'

const now = Date.parse('2026-12-24T03:47:00Z')
const run = (id, sha, at, conclusion = 'success') => ({ id, head_sha: sha, created_at: at, conclusion })
const by = (...runs) => playedBy(runs, { id: 100, sha: 'new', now })?.id ?? null

test('a night the first time of the clock was dropped for is played', () => {
  assert.equal(by(), null)
  assert.equal(by(run(1, 'old', '2026-12-23T03:47:00Z')), null)
  // Somebody stopped it.
  assert.equal(by(run(1, 'new', '2026-12-24T01:23:00Z', 'cancelled')), null)
})

test('a night that is played, or being played, is not played twice', () => {
  // `main` may have gone on in between.
  assert.equal(by(run(1, 'old', '2026-12-24T01:23:00Z', null)), 1)
  // A red one is somebody's to look at, and the same again says nothing new.
  assert.equal(by(run(1, 'new', '2026-12-22T01:23:00Z', 'failure')), 1)
})

test('of two that begin in the same moment one plays', () => {
  const both = [run(101, 'new', '2026-12-24T03:47:00Z', null), run(100, 'new', '2026-12-24T03:47:00Z', null)]
  assert.equal(playedBy(both, { id: 100, sha: 'new', now }), null)
  assert.equal(playedBy(both, { id: 101, sha: 'new', now })?.id, 100)
})

test('a night with nothing new but Calcite is played on its newest nightly, once', () => {
  const newest = { tag_name: 'nightly-2026-12-24', published_at: '2026-12-24T03:10:00Z' }
  const night = (runs, at = now) => tonight(runs, { id: 100, sha: 'new', now: at, newest })
  const before = run(1, 'new', '2026-12-23T03:47:00Z')
  assert.deepEqual(night([before]), { by: null, calcite: 'nightly-2026-12-24' })
  // Something new on `main` is played on the Calcite it is pinned to.
  assert.deepEqual(night([run(1, 'old', '2026-12-23T03:47:00Z')]), { by: null, calcite: '' })
  // The same night, before that nightly came.
  assert.equal(night([run(2, 'new', '2026-12-24T01:23:00Z'), before]).by.id, 2)
  // Somebody has played since it came, and there is no newer one the next night.
  assert.equal(night([run(2, 'new', '2026-12-24T03:47:00Z'), before], Date.parse('2026-12-25T03:47:00Z')).by.id, 2)
  assert.equal(night([run(2, 'new', '2026-12-24T03:47:00Z', 'cancelled'), before], Date.parse('2026-12-25T03:47:00Z')).calcite, 'nightly-2026-12-24')
  // Nobody knows of a nightly.
  assert.equal(tonight([before], { id: 100, sha: 'new', now, newest: undefined }).by.id, 1)
})
