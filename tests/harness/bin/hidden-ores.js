#!/usr/bin/env node
// Whether what Calcite's anti-xray hides stays hidden from older players when a chunk comes to them once more, and beside pistons (lib/survival/hidden-ores.js),
// with each of the ways it has to hide ores, and without any, which has to show them.
import path from 'node:path'
import { cli, run, writeJson } from '../lib/cli.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { SLOTS, slotFor, taskFrom } from '../lib/ports.js'
import { runSurvival } from '../lib/survival/run.js'
import stage, { WAYS, besidePistons } from '../lib/survival/hidden-ores.js'
import { gameVersionOf, toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/hidden-ores.js (--task <name> | --slot <n>) [options]

  --clients <a,b,..>  default 1.12.2,1.18.2. From 1.19 on no chunk comes once more
  --pistons <a,b,..>  who is beside pistons, with the pack. Default 1.13.2,1.16.5. Only games from 1.13 to 1.18.2 change blocks by themselves there
  --ways <a,b,..>     default ${Object.keys(WAYS).join(',')}
  --jobs <n>          servers at the same time, default 3
  --plugin <path>     default build/plugin/refract.calcite
  --calcite <exe>     default as in the survival suite
  --log-dir <dir>     default tests/harness/.cache/hidden-ores/<time>
  --out <file>        the report`

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.12.2,1.18.2' }, pistons: { type: 'string', default: '1.13.2,1.16.5' }, ways: { type: 'string', default: Object.keys(WAYS).join(',') }, jobs: { type: 'string', default: '3' },
    plugin: { type: 'string' }, calcite: { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' }
  })
  const plugin = path.resolve(values.plugin || path.join(repoRoot(), 'build/plugin/refract.calcite'))
  const dir = values['log-dir'] || path.join(cacheRoot(), 'hidden-ores', String(Date.now()))
  const slot = slotFor(taskFrom(values))
  const waiting = values.ways.split(',').flatMap(way => {
    if (!WAYS[way]) throw new Error(`no way "${way}"; there are ${Object.keys(WAYS).join(', ')}`)
    return [[values.clients, stage], [values.pistons, besidePistons]].flatMap(([clients, stage]) => clients.split(',').filter(Boolean).map(client => ({ way, stage, client: toProtocol(client.trim()) })))
  })
  const rows = []
  await Promise.all(Array.from({ length: Number(values.jobs) }, async (_, job) => {
    for (let next; (next = waiting.shift());) {
      const { way, client, stage } = next
      const report = await runSurvival({ client, stages: [stage], plugin, calcite: values.calcite, task: (slot + job) % SLOTS, packs: stage === besidePistons, logDir: path.join(dir, `${client}-${way.replaceAll(' ', '-')}`), calciteProperties: WAYS[way], hides: way })
      const { status = 'fail', problems = [], advice = [], detail = null } = report.stages[0] ?? {}
      const row = { client: gameVersionOf(client), stage: stage.name, way, ok: status === 'pass' && !report.error, error: report.error, problems, advice, detail }
      rows.push(row)
      console.log(`${row.ok ? 'ok  ' : 'FAIL'} ${row.client}${stage === besidePistons ? ' beside pistons' : ''}, ${way}: ${detail ? detail.told.map(t => `${t.what} ${t.ores}${t.before === undefined ? '' : ` (before ${t.before})`}`).join(', ') : report.error ?? ''}`)
      for (const p of problems) console.log(`       ${p.problem}`)
      for (const a of advice) console.log(`       (${a})`)
    }
  }))
  writeJson(values.out || path.join(dir, 'report.json'), rows)
  return rows.every(r => r.ok) ? 0 : 1
})
