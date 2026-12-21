#!/usr/bin/env node
// Survival gameplay through the packaged plugin. See "Survival gameplay" in docs/dev/TESTING.md.
import fs from 'node:fs'
import path from 'node:path'
import { cli, run, writeJson } from '../lib/cli.js'
import { taskFrom } from '../lib/ports.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { gameVersionOf, toProtocol } from '../lib/versions.js'
import { lostToBudget, runSurvival } from '../lib/survival/run.js'
import { STAGES } from '../lib/survival/stages/index.js'

// The versions mineflayer is tested on upstream: "Which versions the bot can drive".
const DEFAULT_CLIENTS = '47,110,210,316,340,404,498,578,754,756,758,759,760,761,762,763,764,765,766,767,768,769,770,771,772,773,774,775'

const USAGE = `usage: node bin/survival.js (--task <name> | --slot <n>) [options]

Plays in survival with one client version after another, each on a fresh Calcite server with
Refract installed, and compares the client with the server after every stage.

  --clients <a,b,...>  client versions, default ${DEFAULT_CLIENTS}
  --stages <a,b,...>   default ${STAGES.map(s => s.name).join(',')}
  --strict             known faults fail the run too
  --plugin <path>      default build/plugin/refract.calcite
  --calcite <exe>      default $REF/calcite-server/calcite/calcite[.exe]
  --log-dir <dir>      default tests/harness/.cache/survival/<time>, one folder per client
  --out <file>         where the summary goes (default standard output)`

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' },
    slot: { type: 'string' },
    clients: { type: 'string', default: DEFAULT_CLIENTS },
    stages: { type: 'string' },
    strict: { type: 'boolean' },
    plugin: { type: 'string' },
    calcite: { type: 'string' },
    'log-dir': { type: 'string' },
    out: { type: 'string' }
  })
  const log = m => process.stderr.write(`[survival] ${m}\n`)
  const task = taskFrom(values)
  const plugin = values.plugin || path.join(repoRoot(), 'build', 'plugin', 'refract.calcite')
  if (!fs.existsSync(plugin)) throw new Error('Run bash plugin/build.sh first or supply --plugin')
  const wanted = values.stages?.split(',').map(s => s.trim())
  const unknown = wanted?.find(n => !STAGES.some(s => s.name === n))
  if (unknown) throw new Error(`no stage "${unknown}"; there are ${STAGES.map(s => s.name).join(', ')}`)
  const stages = wanted ? STAGES.filter(s => wanted.includes(s.name)) : STAGES
  const logDir = values['log-dir'] || path.join(cacheRoot(), 'survival', String(Date.now()))
  const summary = { ok: true, plugin, logDir, clients: [] }
  for (const name of values.clients.split(',').map(s => s.trim()).filter(Boolean)) {
    const protocol = toProtocol(name)
    log(`${gameVersionOf(protocol)} (${protocol})`)
    const once = attempt => runSurvival({
      client: protocol, stages, plugin, calcite: values.calcite, task,
      logDir: path.join(logDir, attempt === 1 ? String(protocol) : `${protocol}-${attempt}`), log: m => log(`  ${m}`)
    })
    let report = await once(1)
    if (lostToBudget(report)) {
      log(`  ${report.faults[0]}: running this client again`)
      report = { ...await once(2), firstAttempt: { error: report.error, faults: report.faults, logDir: report.logDir } }
    }
    if (values.strict && report.stages.some(s => s.status === 'known')) report.ok = false
    summary.clients.push(report)
    if (!report.ok) summary.ok = false
    log(`${report.client}: ${report.ok ? 'PASS' : 'FAIL'}${report.error ? ` (${report.error})` : ''} ${report.stages.map(s => `${s.name}:${s.status}`).join(' ')}`)
  }
  writeJson(values.out, summary)
  return summary.ok ? 0 : 1
})
