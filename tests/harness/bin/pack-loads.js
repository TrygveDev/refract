#!/usr/bin/env node
// TRIAL, not for main. What a pack costs Mojang's own game: how long it loads, and how much memory it takes. Several builds of Refract in turns on one machine.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cli, need, run, writeJson } from '../lib/cli.js'
import { buildFrom } from '../lib/evening/builds.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = 'usage: node bin/pack-loads.js --slot <n> --versions <v,...> --builds <name=run or file,...> [--variants <name,...>] [--by-hand <name=made.json,...>] [--rounds <n>] --log-dir <dir> --out <file>'
const middle = l => { const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const WHAT = { first: ['s', 1000, 'until it reads again, the first time after its start'], firstGap: ['s', 1000, 'the longest it stands still then'], picture: ['s', 1000, 'until its pictures are put together'], reads: ['s', 1000, 'until it reads again'], gap: ['s', 1000, 'the longest it stands still'], heap: ['MB', 1e6, 'of Java\'s memory, after clearing up'], rss: ['MB', 1e6, 'of the machine\'s memory'], more: ['MB', 1e6, 'of that more than before the pack'], bytes: ['MB', 1e6, 'to download'], packed: ['MB', 1e6, 'to download with those models, about'], models: ['models', 1, 'more'] }

run(async () => {
  const { values } = cli(USAGE, { slot: { type: 'string' }, versions: { type: 'string' }, builds: { type: 'string' }, rounds: { type: 'string', default: '3' }, variants: { type: 'string' }, 'by-hand': { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  need(values, ['slot', 'versions', 'builds', 'log-dir', 'out'], USAGE)
  const dir = path.resolve(values['log-dir'])
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'loads-'))
  const tools = path.join(temp, 'display')
  spawn('bash', [path.join(repoRoot(), '.github/scripts/install-display.sh'), 'install', path.join(temp, 'debs'), tools], { stdio: 'ignore', detached: true }).unref()
  const builds = Object.fromEntries(values.builds.split(',').map(b => b.split('=')).map(([name, from]) => [name, from === 'own' ? path.join(repoRoot(), 'build/plugin/refract.calcite') : buildFrom(from, path.join(cacheRoot(), 'builds', name))]))
  // With variants of the pack it is one build, and the game loads each four times over in one visit.
  const names = values.variants?.split(',') ?? Object.keys(builds)
  // With the lists of packs of each build the game loads that build's own four times over in one visit.
  const lists = Object.fromEntries((values['by-hand'] ?? '').split(',').filter(Boolean).map(b => b.split('=')).map(([name, file]) => [name, JSON.parse(fs.readFileSync(file, 'utf8')).packs]))
  const again = Boolean(values.variants || values['by-hand'])
  const visits = []
  const processor = `${os.cpus().length} x ${os.cpus()[0].model}`
  console.log(`on ${processor}`)
  let failed = false
  for (const version of values.versions.split(',')) {
    for (let round = 0; round < Number(values.rounds); round++) {
      // Forward and back in turns, so none is always first.
      for (const name of round % 2 ? [...names].reverse() : names) {
        const out = path.join(dir, `${version}-${round + 1}-${name}`)
        const file = path.join(out, 'loads.json')
        fs.mkdirSync(out, { recursive: true })
        const began = Date.now()
        const { status, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('./real-client.js', import.meta.url)), '--version', version, '--slot', values.slot, '--no-control', '--pack', again ? 'no' : 'yes', '--scenario', 'join', '--stay', '1000',
          '--plugin', builds[name] ?? Object.values(builds)[0], '--calcite', process.env.REFRACT_CALCITE, '--downloads', path.join(temp, 'mojang'), '--tools', tools, '--out', out], { env: { ...process.env, TRIAL_LOADS: file, ...(again ? { TRIAL_PACK: name } : {}), ...(lists[name] ? { TRIAL_SHA1: lists[name].find(p => p.protocols.includes(toProtocol(version))).sha1 } : {}) }, encoding: 'utf8', maxBuffer: 1 << 28 })
        const loads = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
        // The first is slower, as Java hasn't made its own code of all of it yet.
        if (loads?.all) for (const what of ['picture', 'reads', 'gap']) loads[what] = middle(loads.all.slice(1).map(l => l[what] ?? NaN))
        if (loads?.all) Object.assign(loads, { first: loads.all[0].reads, firstGap: loads.all[0].gap })
        visits.push({ version, name, status, seconds: Math.round((Date.now() - began) / 1000), loads })
        console.log(`${version} ${round + 1} ${name.padEnd(8)} exit ${status}, ${visits.at(-1).seconds} s, ${JSON.stringify(loads)}`)
        if (!loads) console.log(stderr.slice(-1500))
        writeJson(values.out, { processor, visits })
      }
    }
    for (const [what, [unit, by, words]] of Object.entries(WHAT)) {
      const say = names.map(name => {
        const l = visits.filter(v => v.version === version && v.name === name && v.loads?.[what]).map(v => v.loads[what] / by)
        if (l.length < Number(values.rounds) && what === 'reads') failed = true
        return l.length ? `${name} ${middle(l).toFixed(2)} (${Math.min(...l).toFixed(2)} to ${Math.max(...l).toFixed(2)}, ${l.length})` : `${name} none`
      })
      console.log(`= ${version} ${unit} ${words}: ${say.join(', ')}`)
    }
  }
  return failed ? 1 : 0
})
