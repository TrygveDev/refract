#!/usr/bin/env node
// What displays over newer blocks cost: evenings in the town (evening.js --town) on one machine, without displays, with those of `main`
// and with those of this build in turn, there and back. Then the processor time of this build's slowest calls there (slowest.js --ms).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetched } from '../lib/evening/builds.js'
import { cli, need, run, writeJson } from '../lib/cli.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'

const USAGE = `usage: node bin/evening-town.js --slot <n> --clients <a,b,..> [options]

  A build is a refract.calcite, or the number of a run of real-client.yml, whose build is fetched with gh.

  --main <build>      also with the displays of that build
  --this <build>      default build/plugin/refract.calcite
  --displays <a,b,..> how many displays at most, default 1024. More than one number: evenings with each
  --rounds <n>        how often there and back, default 1: an evening each way with each. Each takes the minutes and two more
  --players <n>       default 20
  --minutes <n>       default 2
  --slowest           also ask the translator at $REFRACT_XLATE for the slowest calls
  --log-dir <dir>     default tests/harness/.cache/evening/town-<time>
  --out <file>        the numbers, default town.json in that folder`

const mean = list => list.reduce((a, b) => a + b, 0) / list.length
const bin = name => fileURLToPath(new URL(name, import.meta.url))

run(async () => {
  const { values } = cli(USAGE, {
    slot: { type: 'string' }, main: { type: 'string' }, this: { type: 'string', default: path.join(repoRoot(), 'build/plugin/refract.calcite') }, clients: { type: 'string' }, displays: { type: 'string', default: '1024' },
    rounds: { type: 'string', default: '1' }, players: { type: 'string', default: '20' }, minutes: { type: 'string', default: '2' }, slowest: { type: 'boolean', default: false }, 'log-dir': { type: 'string' }, out: { type: 'string' }
  })
  need(values, ['slot', 'clients'], USAGE)
  const dir = path.resolve(values['log-dir'] || path.join(cacheRoot(), 'evening', `town-${Date.now()}`))
  const [main, mine] = [values.main, values.this].map((build, i) => build && fetched(build, path.join(cacheRoot(), 'builds', `town-${i}`)))
  const most = values.displays.split(',')
  const kinds = { none: [mine, '0'], ...(main && { main: [main, most[0]] }), ...Object.fromEntries(most.map(n => [`this-${n}`, [mine, n]])) }
  const there = Object.keys(kinds)
  const order = Array.from({ length: Number(values.rounds) }, () => [...there, ...there.toReversed()]).flat()
  const evenings = []
  for (const [i, name] of order.entries()) {
    const folder = path.join(dir, `${i + 1}-${name}`)
    const [plugin, displays] = kinds[name]
    const { status } = spawnSync(process.execPath, [bin('./evening.js'), '--slot', values.slot, '--plugin', plugin, '--displays', displays, '--town', '--stay', '60', '--rest', '10',
      '--players', values.players, '--minutes', values.minutes, '--clients', values.clients, '--log-dir', folder, '--out', path.join(folder, 'report.json')], { stdio: ['ignore', 'ignore', 'inherit'] })
    if (status) throw new Error(`evening ${i + 1}, ${name}, ended with ${status}`)
    const { summary: s } = JSON.parse(fs.readFileSync(path.join(folder, 'report.json'), 'utf8'))
    const evening = { name, each: s.ticks.refract.mean / s.players, longest: s.refract.longest, kb: s.kbPerSecond, late: s.ticks.late, whole: s.ticks.whole.mean, overBudget: s.refract.overBudget, faults: s.refract.faults, lost: s.lost.length, failed: Object.keys(s.failed) }
    evenings.push(evening)
    console.log(`${name.padEnd(4)} ${JSON.stringify(evening)}`)
  }
  const of = (name, what) => evenings.filter(e => e.name === name).map(e => e[what])
  const none = mean(of('none', 'each'))
  const costs = {}
  for (const name of there.slice(1)) {
    costs[name] = Number((mean(of(name, 'each')) - none).toFixed(4))
    console.log(`${values.clients}, displays of ${name.padEnd(4)}: ${costs[name].toFixed(3)} ms per tick and player over ${none.toFixed(3)} without (${of(name, 'each').map(e => (e - none).toFixed(3)).join(', ')}; without: ${of('none', 'each').map(e => (e - none).toFixed(3)).join(', ')}), ${mean(of(name, 'kb')).toFixed(0)} KB a second instead of ${mean(of('none', 'kb')).toFixed(0)}`)
  }
  let slowest = null
  if (values.slowest) {
    const { stdout, stderr } = spawnSync(process.execPath, [bin('./slowest.js'), process.env.REFRACT_XLATE || path.join(repoRoot(), 'build/xlate'), '--ms', '--all', ...values.clients.split(',')], { encoding: 'utf8', maxBuffer: 1 << 26 })
    slowest = stdout.split('\n').filter(l => /town/.test(l))
    for (const l of [...slowest, ...stderr.split('\n').filter(l => /TOO SLOW|Error/.test(l))]) console.log(l)
  }
  writeJson(values.out || path.join(dir, 'town.json'), { clients: values.clients, none, costs, evenings, slowest })
  return 0
})
