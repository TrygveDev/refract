#!/usr/bin/env node
// Trial, not for main: the slowest calls and the small packets of two commits' engines on one machine, in turn.
//   release-calls.js --slot 100 --before <commit> --clients 1.8.9,1.16.5,26.3 --log-dir <dir> --out <file>
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cli, run, writeJson } from '../lib/cli.js'
import { buildHere, buildOf, commitOf } from '../lib/translator.js'

run(async () => {
  const { values } = cli('usage: see the head of the file', { slot: { type: 'string' }, before: { type: 'string', default: 'v0.3.0' }, clients: { type: 'string', default: '' }, rounds: { type: 'string', default: '2' }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  const dir = values['log-dir']
  fs.mkdirSync(dir, { recursive: true })
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-calls-'))
  const commit = commitOf(values.before)
  console.log(`before is ${commit}, on ${os.cpus().length} x ${os.cpus()[0].model}`)
  const exes = { before: await buildOf(commit, path.join(at, 'before')), after: await buildHere(path.join(at, 'after')) }
  const clients = values.clients.split(',').filter(Boolean)
  const tool = (name, args) => {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL(`./${name}`, import.meta.url)), ...args], { encoding: 'utf8', maxBuffer: 2 ** 28, env: { ...process.env, TRIAL: '1' } })
    return `${r.stdout}${r.stderr}`
  }
  const read = text => {
    const all = {}
    let version
    for (const line of text.split('\n')) {
      const head = /^([\d.]+) \(\d+\): ([\d.]+)(?: ms|k turns), ([^;]+)(?:; a heap of ([\d.]+) MiB after 160 chunks of at most (\d+)k turns)?(?:; ([\d.]+)(?: ms|k turns) a tick in a town)?/.exec(line)
      if (head) {
        version = all[head[1]] = { [head[3]]: Number(head[2]) }
        if (head[4]) Object.assign(version, { 'HEAP MiB': Number(head[4]), 'CHUNK k': Number(head[5]) })
        if (head[6]) version['TOWN a tick'] = Number(head[6])
      }
      const row = /^ {4}([\d.]+)(?: ms|k turns), (.*)$/.exec(line)
      if (row) version[row[2]] = Number(row[1])
    }
    return all
  }
  const got = { turns: {}, ms: { before: [], after: [] }, small: {} }
  for (const [name, exe] of Object.entries(exes)) {
    const text = tool('slowest.js', [exe, '--all', ...clients])
    fs.writeFileSync(path.join(dir, `turns-${name}.txt`), text)
    got.turns[name] = read(text)
    got.small[name] = tool('small-packets.js', [exe])
    fs.writeFileSync(path.join(dir, `small-${name}.txt`), got.small[name])
  }
  const order = Array.from({ length: Number(values.rounds) }, (_, i) => i % 2 ? ['after', 'before'] : ['before', 'after']).flat()
  for (const [i, name] of order.entries()) {
    const text = tool('slowest.js', [exes[name], '--ms', '--all', ...clients])
    fs.writeFileSync(path.join(dir, `ms-${i + 1}-${name}.txt`), text)
    got.ms[name].push(read(text))
  }
  const lines = []
  for (const version of Object.keys(got.turns.after)) {
    lines.push(`\n${version}: thousands of turns before and now, ms before and now (the mean of ${values.rounds})`)
    const rows = Object.entries(got.turns.after[version]).map(([what, now]) => {
      const mean = name => { const l = got.ms[name].map(r => r[version]?.[what]).filter(v => v !== undefined); return l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(2) : '-' }
      return { what, was: got.turns.before[version]?.[what], now, msWas: mean('before'), msNow: mean('after') }
    }).sort((a, b) => b.now - a.now)
    for (const r of rows) lines.push(`  ${String(r.was ?? '-').padStart(7)} ${String(r.now).padStart(7)}   ${r.msWas.padStart(6)} ${r.msNow.padStart(6)}  ${r.what}`)
  }
  lines.push('\nsmall packets, before:', got.small.before, 'now:', got.small.after)
  console.log(lines.join('\n'))
  fs.writeFileSync(path.join(dir, 'calls.txt'), lines.join('\n'))
  writeJson(values.out, got)
  return 0
})
