#!/usr/bin/env node
// Trial, not for main: the slowest calls of several commits' engines on one machine, in turn.
//   trio.js <clients,by,comma> <dir> <rounds> <name=commit ...>    a commit of "here" is what is in this folder
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { run } from '../lib/cli.js'
import { buildHere, buildOf, commitOf } from '../lib/translator.js'

run(async () => {
  const [clients, dir, rounds, ...builds] = process.argv.slice(2)
  fs.mkdirSync(dir, { recursive: true })
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-trio-'))
  console.log(`${os.cpus().length} x ${os.cpus()[0].model}`)
  const exes = {}
  for (const b of builds) {
    const [name, commit] = b.split('=')
    exes[name] = commit === 'here' ? await buildHere(path.join(at, name)) : await buildOf(commitOf(commit), path.join(at, name))
    console.log(`${name}: ${commit === 'here' ? commitOf('HEAD') : commitOf(commit)}`)
  }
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
  const names = Object.keys(exes)
  const got = { turns: {}, ms: Object.fromEntries(names.map(n => [n, []])) }
  for (const [name, exe] of Object.entries(exes)) {
    const text = tool('slowest.js', [exe, '--all', ...clients.split(',')])
    fs.writeFileSync(path.join(dir, `turns-${name}.txt`), text)
    got.turns[name] = read(text)
  }
  for (let i = 0; i < Number(rounds); i++) {
    for (const name of i % 2 ? [...names].reverse() : names) {
      const text = tool('slowest.js', [exes[name], '--ms', '--all', ...clients.split(',')])
      fs.writeFileSync(path.join(dir, `ms-${i + 1}-${name}.txt`), text)
      got.ms[name].push(read(text))
    }
  }
  const lines = []
  for (const version of Object.keys(got.turns[names.at(-1)])) {
    lines.push(`\n${version}: thousands of turns, and ms (the middle of ${rounds}), for ${names.join(', ')}`)
    const keys = [...new Set(names.flatMap(n => Object.keys(got.turns[n][version] ?? {})))]
    const middle = (name, what) => { const l = got.ms[name].map(r => r[version]?.[what]).filter(v => v !== undefined).sort((a, b) => a - b); return l.length ? l[l.length >> 1].toFixed(2) : '-' }
    for (const what of keys.sort((a, b) => (got.turns[names.at(-1)][version]?.[b] ?? 0) - (got.turns[names.at(-1)][version]?.[a] ?? 0))) {
      lines.push(`  ${names.map(n => String(got.turns[n][version]?.[what] ?? '-').padStart(7)).join('')}   ${names.map(n => middle(n, what).padStart(7)).join('')}  ${what}`)
    }
  }
  console.log(lines.join('\n'))
  fs.writeFileSync(path.join(dir, 'calls.txt'), lines.join('\n'))
  fs.writeFileSync(path.join(dir, 'calls.json'), JSON.stringify(got))
  return 0
})
