#!/usr/bin/env node
// TRIAL, not for main. How long Mojang's own game stands still while it loads the pack: two builds of Refract in turns on one machine.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cli, need, run, writeJson } from '../lib/cli.js'
import { buildFrom } from '../lib/evening/builds.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'

const USAGE = 'usage: node bin/loads-pair.js --slot <n> --version <v> [--before <build>] [--after <build>] [--rounds <n>] --log-dir <dir> --out <file>'
const middle = l => { const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

run(async () => {
  const { values } = cli(USAGE, { slot: { type: 'string' }, version: { type: 'string' }, before: { type: 'string' }, after: { type: 'string', default: path.join(repoRoot(), 'build/plugin/refract.calcite') }, rounds: { type: 'string', default: '3' }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  need(values, ['slot', 'version', 'before', 'log-dir', 'out'], USAGE)
  const dir = path.resolve(values['log-dir'])
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'loads-'))
  const tools = path.join(temp, 'display')
  spawn('bash', [path.join(repoRoot(), '.github/scripts/install-display.sh'), 'install', path.join(temp, 'debs'), tools], { stdio: 'ignore', detached: true }).unref()
  const builds = { before: buildFrom(values.before, path.join(cacheRoot(), 'builds', 'before')), after: buildFrom(values.after, path.join(cacheRoot(), 'builds', 'after')) }
  const visits = []
  console.log(`on ${os.cpus().length} x ${os.cpus()[0].model}`)
  const order = Array.from({ length: Number(values.rounds) }, () => ['before', 'after', 'after', 'before']).flat()
  for (const [i, name] of order.entries()) {
    const out = path.join(dir, `${i + 1}-${name}`)
    const file = path.join(out, 'loads.json')
    fs.mkdirSync(out, { recursive: true })
    const began = Date.now()
    const { status, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('./real-client.js', import.meta.url)), '--version', values.version, '--slot', values.slot, '--no-control', '--pack', 'yes', '--scenario', 'join', '--stay', '1000',
      '--plugin', builds[name], '--calcite', process.env.REFRACT_CALCITE, '--downloads', path.join(temp, 'mojang'), '--tools', tools, '--out', out], { env: { ...process.env, TRIAL_LOADS: file }, encoding: 'utf8', maxBuffer: 1 << 28 })
    const loads = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
    visits.push({ name, status, seconds: Math.round((Date.now() - began) / 1000), loads })
    console.log(`${i + 1} ${name.padEnd(6)} exit ${status}, ${visits.at(-1).seconds} s, ${JSON.stringify(loads)}`)
    if (!loads) console.log(stderr.slice(-1500))
    writeJson(values.out, { version: values.version, processor: os.cpus()[0].model, visits })
  }
  for (const what of ['picture', 'still']) {
    const of = name => visits.filter(v => v.name === name && v.loads?.[what]).map(v => v.loads[what] / 1000)
    const [b, a] = [of('before'), of('after')]
    if (!a.length || !b.length) throw new Error('nothing was measured')
    const say = l => `${middle(l).toFixed(1)} s (${Math.min(...l).toFixed(1)} to ${Math.max(...l).toFixed(1)}, ${l.length})`
    console.log(`${values.version} ${what.padEnd(8)} before ${say(b)}, after ${say(a)}, ${(middle(a) / middle(b)).toFixed(2)} times`)
  }
  return 0
})
