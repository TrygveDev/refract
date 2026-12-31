import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import path from 'node:path'
import test from 'node:test'
import { newestRuns, onlyTable, pushed, why } from '../lib/github.js'
import { machinesFor, outcome, secondsFor, shares, stagesFor } from '../lib/round.js'
import { CLIENTS, dealt, joined, secondsOf, servers } from '../lib/survival/parts.js'
import { STAGES } from '../lib/survival/stages/index.js'

const names = STAGES.map(s => s.name)

test('every stage of every version is played once, however many machines share them', () => {
  const all = servers(CLIENTS, names)
  const wanted = CLIENTS.flatMap(c => names.map(n => `${c} ${n}`)).sort()
  for (const machines of [1, 3, 12, 500]) {
    const parts = dealt(all, machines)
    assert.equal(parts.length, machines)
    assert.deepEqual(parts.flat().flatMap(s => s.stages.map(n => `${s.client} ${n}`)).sort(), wanted)
  }
  // Each asks for itself, so each has to get the same answer.
  assert.deepEqual(dealt(servers(CLIENTS, names), 7), dealt(all, 7))
  assert.equal(new Set(all.map(s => s.name)).size, all.length)
  const sums = dealt(all, 12).map(m => m.reduce((sum, s) => sum + s.seconds, 0))
  assert.ok(Math.max(...sums) - Math.min(...sums) < 200, sums.join(' '))
})

test('a server gets no more than it can play in two minutes, unless one stage alone is longer', () => {
  for (const { stages, seconds, name } of servers([47], names)) {
    assert.equal(seconds, 15 + stages.reduce((sum, n) => sum + secondsOf(n), 0))
    assert.ok(seconds <= 120 || stages.length === 1, `${name}: ${seconds}`)
  }
  assert.deepEqual(servers([47, 340], ['dig', 'use'], true).map(s => [s.name, s.stages]), [['47', ['dig', 'use']], ['340', ['dig', 'use']]])
  assert.equal(servers([47], ['dig'])[0].name, '47')
  // One with data packs would change the others' recipes and texts.
  for (const whole of [true, false]) assert.deepEqual(servers([47], ['dig', 'own-worlds', 'use'], whole).map(s => s.stages), [['own-worlds'], ['dig', 'use']])
})

const stage = (name, status = 'pass', problems = [], more = {}) => ({ name, status, problems: problems.map(problem => ({ problem })), advice: [], known: [], stale: [], ...more })
const report = (protocol, stages, more = {}) => ({ client: `v${protocol}`, protocol, announced: protocol, ok: stages.every(s => s.status !== 'fail'), error: null, stages, parseErrors: [], handlerErrors: [], faults: [], connections: [1], leftCleanly: true, logDir: `${protocol}`, ...more })

test('the servers of one version make one report, and none of their faults is lost', () => {
  const one = joined([report(47, [stage('use')], { traced: { logDir: 't', error: null, stages: [stage('use')] } }), report(47, [stage('dig', 'fail', ['it stayed'])], { faults: ['f'], leftCleanly: false, error: 'thrown out' })], names)
  assert.deepEqual([one.ok, one.error, one.leftCleanly, one.stages.map(s => s.name), one.faults, one.connections, one.traced.stages.length], [false, 'thrown out', false, ['dig', 'use'], ['f'], [1, 1], 1])
})

test('a fault is said once with its versions, and what was not played or known is counted', () => {
  const busy = 'the server took up to 900 ms to answer the console: the machine is busy'
  const reports = [
    { ok: false, clients: [report(47, [stage('dig', 'fail', ['it stayed'], { advice: [busy] }), stage('use')]), report(340, [stage('dig', 'fail', ['it stayed'])])] },
    { ok: true, clients: [report(47, [stage('bundle', 'skipped'), stage('storage', 'known')])] }
  ]
  const { ok, lines, counts } = outcome(reports)
  assert.deepEqual([ok, lines, counts], [false, ['dig on 47 340: it stayed', `dig on 47: ${busy}`], '2 versions, 1 stage passed, 2 failed, 1 skipped, 1 with a known fault'])
  assert.deepEqual(outcome([{ ok: true, clients: [report(47, [stage('dig')])] }]), { ok: true, lines: [], counts: '1 version, 1 stage passed' })
  // One that passed the second time is still a failure, and says so.
  const again = outcome([{ ok: false, clients: [report(47, [stage('dig', 'fail', ['it stayed'])], { traced: { logDir: '', stages: [stage('dig')] } }), report(340, [stage('dig', 'fail', ['it stayed'])], { traced: { logDir: '', stages: [stage('dig', 'fail')] } })] }])
  assert.deepEqual([again.ok, again.lines, again.counts], [false, ['dig on 47 340: it stayed (passed when it was played again on 47)'], '2 versions, 0 stages passed, 2 failed, 1 of them only the first time'])
  // Of machines that said nothing there is nothing to be glad about.
  assert.equal(outcome([]).ok, false)
  // refract-e2e.js says its stages in words.
  assert.deepEqual(outcome([{ ok: false, clients: [{ client: '1.8.9', protocol: 47, ok: false, error: 'chunks: none', stages: ['login:pass'] }] }]).lines, ['1.8.9: chunks: none'])
  assert.equal(outcome([{ ok: false, clients: Array.from({ length: 50 }, (_, i) => report(i, [stage('dig', 'fail', [`fault ${i}`])])) }]).lines.length, 31)
})

test('a round is shared out over as many machines as it needs', () => {
  const seconds = secondsFor('survival.js', CLIENTS, stagesFor())
  assert.ok(seconds > 20000)
  const machines = (program, ...times) => times.map(t => machinesFor(program, t, 12))
  assert.deepEqual(machines('survival.js', seconds, 3841, 3840, 500), [12, 2, 1, 1])
  assert.deepEqual(machines('refract-e2e.js', 721, 720), [2, 1])
  assert.deepEqual(shares('survival.js', ['--stages', 'dig'], [47, 340], 2), ['survival.js --clients 47,340 --stages dig --jobs 16 --part 1/2', 'survival.js --clients 47,340 --stages dig --jobs 16 --part 2/2'])
  assert.deepEqual(shares('refract-e2e.js', [], [47, 340, 404], 2), ['refract-e2e.js --clients 47,404 --at-once 4', 'refract-e2e.js --clients 340 --at-once 4'])
  assert.deepEqual(shares('online.js', ['--any-chat'], [], 1), ['online.js --any-chat'])
  assert.deepEqual(stagesFor('use, dig'), ['dig', 'use'])
})

test('a program that counts checks says which failed', () => {
  assert.deepEqual(outcome([{ ok: false, passed: 5, failed: ['FAIL  1.8.9 is thrown out'] }]), { ok: false, lines: ['FAIL  1.8.9 is thrown out'], counts: '5 checks passed' })
  assert.deepEqual(outcome([{ ok: true, passed: 5, failed: [], ways: [] }, { ok: true, passed: 2, failed: [] }]), { ok: true, lines: [], counts: '7 checks passed' })
})

test('a red log says why without what passed', () => {
  const log = ['##[group]Run npm test', 'npm test', '##[endgroup]', '✔ one (1ms)', 'an older step', '##[group]Run node x', 'node x', 'shell: bash', '##[endgroup]', 'ok 1 - fine', '✖ two (3ms)', '  Expected 1', '##[error]two failed', '##[error]Process completed with exit code 1.', '##[group]Run after', 'cleaning'].map(l => `2026-12-22T22:04:29.1234567Z ${l}`).join('\n')
  assert.equal(why(log), 'two failed\n✖ two (3ms)\n  Expected 1')
  assert.match(why(Array.from({ length: 99 }, (_, i) => `2026-12-22T22:04:29.1Z ##[error]fault ${i}`).join('\n')), /^fault 0\n[\s\S]*fault 9\nand 89 more errors$/)
})

test('the command refuses what no bot plays, and says how it is used', async () => {
  const bots = (...args) => new Promise(resolve => execFile(process.execPath, [path.join(import.meta.dirname, '../bin/bots.js'), ...args], (_error, stdout, stderr) => resolve(stdout + stderr)))
  const said = await Promise.all([bots('--clients', '999'), bots('nothing.js', '--clients', '47'), bots('--help')])
  assert.match(said[0], /999/)
  assert.match(said[1], /there is no nothing\.js/)
  assert.match(said[2], /--github/)
})

test('a pull request is at the commit its branch was pushed to, also while GitHub still names the one before', async () => {
  const [old, next, later] = ['a', 'b', 'c'].map(c => c.repeat(40))
  // What GitHub names and what the branch is at, each time it is asked. The last answer stays.
  const ask = (named, tips, more = {}, options = {}) => {
    const said = { views: 0, tips: 0 }
    const view = async () => ({ number: 7, state: 'OPEN', headRefName: 'one', headRefOid: named[Math.min(said.views++, named.length - 1)], ...more })
    const tip = async branch => { assert.equal(branch, 'one'); return tips[Math.min(said.tips++, tips.length - 1)] }
    return pushed('7', { view, tip, every: 1, most: 1000, ...options }).then(p => [p.head, p.headRefOid, said.views])
  }
  assert.deepEqual(await ask([next], [next]), [next, next, 1])
  assert.deepEqual(await ask([old, old, next], [next]), [next, next, 3])
  assert.deepEqual(await ask([old, next, later], [next, later]), [later, later, 3], 'pushed again meanwhile')
  assert.deepEqual(await ask([old], [next], {}, { now: true }), [next, old, 1], 'not waited for')
  await assert.rejects(ask([old], [next], {}, { most: 20 }), /bbbbbbbb was pushed to #7, and GitHub still names aaaaaaaa/)
  // Right after a push from here too, and before one.
  assert.deepEqual(await ask([old, next], [next], {}, { mine: next }), [next, next, 2])
  await assert.rejects(ask([old], [old], {}, { mine: next }), /you are at bbbbbbbb: push first/)
  // These have no branch here, or none any more.
  assert.deepEqual(await ask([old], [next], { state: 'MERGED' }), [old, old, 1])
  assert.deepEqual(await ask([old], [next], { isCrossRepository: true }), [old, old, 1])
  assert.deepEqual(await ask([old], ['']), [old, old, 1])
})

test('of a commit with two runs of one workflow the newest counts, as when a draft is marked as ready', () => {
  const run = (id, workflow) => ({ id, workflow_id: workflow })
  assert.deepEqual(newestRuns([run(30, 1), run(20, 2), run(10, 1)]), [30, 20])
  assert.deepEqual(newestRuns([run(10, 1), run(30, 1)]), [30])
  assert.deepEqual(newestRuns([]), [])
})

test('a run of games is read as soon as only its table is left', () => {
  const jobs = (...all) => all.map(said => { const [name, status] = said.split(':'); return { name, status } })
  assert.equal(onlyTable(jobs('Build:completed', 'Client 1.8.9:completed', 'Table:queued')), true)
  assert.equal(onlyTable(jobs('Build:completed', 'Client 1.8.9:in_progress', 'Table:queued')), false)
  // GitHub names the table a moment after the last game has ended, and until then nobody knows what comes.
  assert.equal(onlyTable(jobs('Build:completed', 'Client 1.8.9:completed')), false)
  assert.equal(onlyTable(jobs('Build:completed', 'Client 1.8.9:completed', 'Table:completed')), false)
})
