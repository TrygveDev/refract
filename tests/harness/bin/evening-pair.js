#!/usr/bin/env node
// Two builds of Refract in the same evening (evening.js) on the same machine, in turn: before, after, after, before. GitHub's
// machines differ by a third, so an evening on one of them says little about an evening on another.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cli, need, run, writeJson } from '../lib/cli.js'
import { buildFrom } from '../lib/evening/builds.js'
import { averages, joinsOf, means, orderOf } from '../lib/evening/pair.js'
import { wrong } from '../lib/evening/summary.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'

const USAGE = `usage: node bin/evening-pair.js --slot <n> [--before <build>] [--after <build>] [options]

  A build is a refract.calcite, a release such as v0.5.0, or the number of a run of real-client.yml. The last two are fetched with gh. Without one it is build/plugin/refract.calcite.

  --rounds <n>        how many evenings with each, default 2. Each takes the minutes and three more
  --players <n>       default 20
  --minutes <n>       default 3
  --clients <a,b,..>  their versions, as evening.js has them
  --town              through a town of newer blocks, as evening.js has it
  --packs <which>     everybody takes the pack, as evening.js has it: in both, or only before or after, which says what the pack costs
  --among <n>         among so many newer mobs, as evening.js has it
  --at-once           they all join in the same second, and how long that took them is said too, as evening.js has it
  --only <a,b,..>     what they do, as evening.js has it
  --strict, --seed <n>, --latency <a-b>, --beside <a,b,..>
                      as evening.js has them
  --calcite-before <exe>, --calcite-after <exe>
                      each on a Calcite of its own, for a change in Calcite; before and after may then be the same build.
                      On GitHub --calcite-after also takes <owner>/calcite@<commit>, which real-client.yml builds
  --settings-before <toml>, --settings-after <toml>
                      each with these settings of Refract, as evening.js has them, to see what an option costs
  --perf <seconds>    look at what the server spends its time on in each evening, as evening.js has it
  --log-dir <dir>     default tests/harness/.cache/evening/pair-<time>
  --out <file>        the numbers, default pair.json in that folder`

const OWN = path.join(repoRoot(), 'build/plugin/refract.calcite')

run(async () => {
  const { values } = cli(USAGE, {
    slot: { type: 'string' }, before: { type: 'string', default: OWN }, after: { type: 'string', default: OWN }, rounds: { type: 'string', default: '2' }, players: { type: 'string', default: '20' },
    minutes: { type: 'string', default: '3' }, clients: { type: 'string' }, town: { type: 'boolean', default: false }, packs: { type: 'string', default: '' }, among: { type: 'string' }, 'at-once': { type: 'boolean', default: false }, only: { type: 'string' }, latency: { type: 'string' }, beside: { type: 'string' }, 'calcite-before': { type: 'string' }, 'calcite-after': { type: 'string' }, 'settings-before': { type: 'string' }, 'settings-after': { type: 'string' }, perf: { type: 'string' },
    strict: { type: 'boolean' }, seed: { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' }
  })
  need(values, ['slot'], USAGE)
  if (!['', 'both', 'before', 'after'].includes(values.packs)) throw new Error('--packs is both, before or after')
  const dir = path.resolve(values['log-dir'] || path.join(cacheRoot(), 'evening', `pair-${Date.now()}`))
  const builds = {}
  for (const name of ['before', 'after']) builds[name] = buildFrom(values[name], path.join(cacheRoot(), 'builds', `${name}-${values[name].replace(/\W/g, '')}`))
  // The workflow has built the commit it names, and says where that is.
  if (/@[0-9a-f]{40}$/.test(values['calcite-after'] ?? '')) {
    if (!fs.existsSync(process.env.REFRACT_CALCITE_AFTER ?? '')) throw new Error(`nobody has built ${values['calcite-after']}: only real-client.yml does`)
    values['calcite-after'] = process.env.REFRACT_CALCITE_AFTER
  }
  const evenings = []
  let failed = false
  for (const [i, name] of orderOf(Number(values.rounds)).entries()) {
    const folder = path.join(dir, `${i + 1}-${name}`)
    const args = ['--slot', values.slot, '--plugin', builds[name], '--players', values.players, '--minutes', values.minutes, '--rest', '10', '--log-dir', folder, '--out', path.join(folder, 'report.json')]
    if (values.clients) args.push('--clients', values.clients)
    if (values.town) args.push('--town')
    if (['both', name].includes(values.packs)) args.push('--packs')
    if (values.among) args.push('--among', values.among)
    if (values['at-once']) args.push('--at-once')
    if (values.strict) args.push('--strict')
    for (const same of ['only', 'latency', 'beside', 'seed']) if (values[same]) args.push(`--${same}`, values[same])
    if (values[`calcite-${name}`]) args.push('--calcite', path.resolve(values[`calcite-${name}`]))
    if (values[`settings-${name}`]) args.push('--settings', values[`settings-${name}`])
    if (values.perf) args.push('--perf', values.perf)
    const { status } = spawnSync(process.execPath, [fileURLToPath(new URL('./evening.js', import.meta.url)), ...args], { stdio: ['ignore', values.strict ? 'inherit' : 'ignore', 'inherit'] })
    // A fault in one build must not keep the other from playing on the same machine.
    if (status !== 0) {
      failed = true
      if (!fs.existsSync(path.join(folder, 'report.json'))) throw new Error(`evening ${i + 1}, ${name}, ended with ${status}`)
    }
    const { summary, people } = JSON.parse(fs.readFileSync(path.join(folder, 'report.json'), 'utf8'))
    const joins = joinsOf(people)
    evenings.push({ name, summary, joins })
    const { whole, plugins } = means(summary.ticks)
    console.log(`${name.padEnd(6)} plugins ${plugins} ms of a tick of ${whole}, ${summary.refract.calls} Refract calls of ${summary.refract.perCall} ms, the longest ${summary.refract.longest}${values['at-once'] ? `; the first is in after ${joins.first} ms, half after ${joins.half}, the last after ${joins.last}` : ''}`)
    for (const line of wrong(summary)) console.log(line)
  }
  const both = averages(evenings)
  for (const [name, a] of Object.entries(both)) console.log(`${name.padEnd(6)} on average: plugins ${a.refract} ms (${a.each.join(', ')}), Refract ${a.perCall} µs a call, the rest of a tick ${a.rest} ms`)
  console.log(`after takes ${((both.after.refract - both.before.refract) / Number(values.players)).toFixed(3)} ms more of a tick for each player`)
  console.log(`after is ${both.after.perCall < both.before.perCall ? 'less' : 'more'}: ${(100 * both.after.perCall / both.before.perCall).toFixed(0)} % of before for a call`)
  writeJson(values.out || path.join(dir, 'pair.json'), { averages: both, evenings })
  return failed ? 1 : 0
})
