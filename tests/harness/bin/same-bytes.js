#!/usr/bin/env node
// Whether every version gets the same bytes of two builds of the translator, for a change that is only meant to make something cheaper.
// "The same bytes as before" in docs/dev/TESTING.md.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cli, run, writeJson } from '../lib/cli.js'
import { repoRoot } from '../lib/paths.js'
import { startProcess } from '../lib/proc.js'
import { takeTurn } from '../lib/queue.js'
import { mergeBase } from '../lib/reach.js'
import { calx, linkingLess } from '../lib/shared.js'
import { extractTgz } from '../lib/tar.js'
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

const root = repoRoot()
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const PROGRAM = path.join('tools', 'xlate', 'xlate.calx')

/** Builds the translator of the checkout at `from` into `exe`. */
async function build (from, exe) {
  const { exe: compiler, env } = calx(root)
  const made = startProcess(compiler, ['build', '--no-line', '--release', '--fuel', PROGRAM.replaceAll('\\', '/'), '-o', exe], { cwd: from, env: linkingLess({ ...env, CALX_LTO: '0' }), silent: 600000 })
  const { code } = await made.exited
  if (code) throw new Error(`the translator of ${from} doesn't build:\n${made.lines.slice(-30).join('\n')}`)
}

/** The translator with the engine of a commit. The program around the engine is this folder's, so that both take the same options. */
async function builtFrom (commit, folder, exe) {
  const [there, packed] = [path.join(folder, 'before'), path.join(folder, 'before.tgz')]
  git('archive', '--format=tar.gz', '-o', packed, commit, 'engine', 'tools/xlate')
  extractTgz(packed, there)
  fs.copyFileSync(path.join(root, PROGRAM), path.join(there, PROGRAM))
  await build(there, exe)
}

run(async () => {
  const { values } = cli(USAGE, { before: { type: 'string' }, after: { type: 'string' }, clients: { type: 'string' }, 'no-sweeps': { type: 'boolean', default: false }, each: { type: 'string', default: '12' }, seed: { type: 'string', default: '1' }, record: { type: 'string' }, out: { type: 'string' } })
  const isFile = at => at !== undefined && fs.existsSync(at) && fs.statSync(at).isFile()
  if (values.after && !isFile(values.after)) throw new Error(`there is no ${values.after}`)
  const clients = values.clients ? values.clients.split(',').map(v => toProtocol(v.trim())) : PROTOCOLS.filter(p => p !== 779)
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-same-'))
  const suffix = process.platform === 'win32' ? '.exe' : ''
  const builds = { before: isFile(values.before) ? path.resolve(values.before) : path.join(folder, `before${suffix}`), after: values.after ? path.resolve(values.after) : path.join(folder, `after${suffix}`) }
  const commit = isFile(values.before) ? null : git('rev-parse', '--verify', `${values.before ?? mergeBase(root)}^{commit}`)
  const turn = await takeTurn(undefined, { job: 'same-bytes', log: m => console.error(m) })
  try {
    if (commit) await builtFrom(commit, folder, builds.before)
    if (!values.after) await build(root, builds.after)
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
