#!/usr/bin/env node
// Whether every version gets the same bytes of two builds of the translator, for a change that is only meant to make something cheaper.
// "The same bytes as before" in docs/dev/TESTING.md.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cli, run, writeJson } from '../lib/cli.js'
import { repoRoot } from '../lib/paths.js'
import { takeTurn } from '../lib/queue.js'
import { mergeBase } from '../lib/reach.js'
import { buildHere, buildOf, commitOf } from '../lib/translator.js'
import { gameVersionOf, PROTOCOLS, toProtocol } from '../lib/versions.js'
import { eachClient, processes } from '../lib/workers.js'

const USAGE = `usage: node bin/same-bytes.js [--before <commit or xlate>] [--after <xlate>] [options]

  --before <build>    a commit, whose engine is built, or a built xlate. Default: where this branch left main
  --after <xlate>     default: built from what is in this folder now
  --clients <a,b,..>  default: every version
  --no-sweeps         without what the sweeps of the last two days asked on this machine
  --each <n>          how many of every packet there is, with other contents each, default 12
  --seed <n>          for other contents, default 1
  --record <file.bin> and an evening that evening.js --record kept
  --out <file.json>   how many bytes each got, and where they part`

run(async () => {
  const { values } = cli(USAGE, { before: { type: 'string' }, after: { type: 'string' }, clients: { type: 'string' }, 'no-sweeps': { type: 'boolean', default: false }, each: { type: 'string', default: '12' }, seed: { type: 'string', default: '1' }, record: { type: 'string' }, out: { type: 'string' } })
  const isFile = at => at !== undefined && fs.existsSync(at) && fs.statSync(at).isFile()
  if (values.after && !isFile(values.after)) throw new Error(`there is no ${values.after}`)
  const clients = values.clients ? values.clients.split(',').map(v => toProtocol(v.trim())) : PROTOCOLS.filter(p => p !== 779)
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-same-'))
  const suffix = process.platform === 'win32' ? '.exe' : ''
  const builds = { before: isFile(values.before) ? path.resolve(values.before) : path.join(folder, `before${suffix}`), after: values.after ? path.resolve(values.after) : path.join(folder, `after${suffix}`) }
  const commit = isFile(values.before) ? null : commitOf(values.before ?? mergeBase(repoRoot()))
  const turn = await takeTurn(undefined, { job: 'same-bytes', log: m => console.error(m) })
  try {
    if (commit) await buildOf(commit, builds.before)
    if (!values.after) await buildHere(builds.after)
    const answers = await eachClient(new URL('../lib/same-bytes.js', import.meta.url).href, 'compareOne', { ...builds, each: Number(values.each), seed: Number(values.seed), sweeps: !values['no-sweeps'], record: values.record && path.resolve(values.record) }, clients, processes())
    let [bytes, packets, parted] = [0, 0, 0]
    for (const [protocol, rows] of answers) {
      for (const row of rows) {
        bytes += row.bytes
        packets += row.packets
        if (!row.differs) continue
        parted++
        console.log(`${gameVersionOf(protocol)}: ${row.name}: ${row.differs}`)
      }
    }
    console.log(`${parted ? `${parted} conversations part` : 'The same bytes'}: ${clients.length} versions, ${packets} packets, ${(bytes / 1048576).toFixed(0)} MiB of answers, ${commit ? commit.slice(0, 9) : values.before} before`)
    if (values.out) writeJson(values.out, Object.fromEntries(answers))
    return parted ? 1 : 0
  } finally { turn.giveBack() }
})
