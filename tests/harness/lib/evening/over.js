// A trial: what the engine of each of these commits needs for the same recorded evening, in instructions that valgrind counts, each built with
// the same Calx. It says which pull request made a version dearer, and in which functions.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { encodeVarInt, splitFrames } from '../framing.js'
import { both, taken, WITH_PACK } from '../item-sweep.js'
import { packetTable } from '../protocol.js'
import { buildOf, commitOf } from '../translator.js'
import { gameVersionOf, loadVersion } from '../versions.js'

const said = (file, args, options = {}) => new Promise((resolve, reject) => {
  const child = execFile(file, args, { maxBuffer: 2 ** 30, encoding: 'buffer', ...options }, (error, stdout, stderr) => error && error.code !== 1 ? reject(new Error(`${file}: ${error.message.slice(0, 300)} ${String(stderr).slice(-600)}`)) : resolve({ stdout, stderr: String(stderr) }))
  if (options.input) { child.stdin.on('error', () => {}); child.stdin.end(options.input) }
})

/** What a player on `protocol` and the server say to each other: the recorded join, a yes to the `pack` if they take it, and the rest of the first `packets`. */
export function withPack (record, protocol, packets, pack = true) {
  const table = packetTable(loadVersion(779), 'configuration', 'toClient').byName
  const frames = splitFrames(record).slice(0, packets)
  const begins = frames.findIndex(f => f.id === table.get('finish_configuration') && f.payload.length === 1) + 1
  const login = packetTable(loadVersion(779), 'play', 'toClient').byName.get('login')
  const inside = frames.findIndex((f, i) => i >= begins && f.id === login) + 1
  const down = list => list.map(f => both(0, f.payload))
  const own = protocol >= 764 ? [both(1, encodeVarInt(packetTable(loadVersion(protocol), 'configuration', 'toServer').byName.get('finish_configuration')))] : []
  return Buffer.concat([...down(frames.slice(0, begins)), ...own, ...down(frames.slice(begins, inside)), ...pack ? taken(protocol).map(([way, payload]) => both(way, payload)) : [], ...down(frames.slice(inside))])
}

async function count (xlate, { protocol, pack, input }, dir) {
  const file = path.join(dir, `${protocol}-${pack}.out`)
  const args = ['--server', '779', '--client', String(protocol), '--state', 'join', '--bound', 'both', '--clock', '40', ...pack ? WITH_PACK : []]
  const { stderr } = await said('valgrind', ['--tool=callgrind', `--callgrind-out-file=${file}`, xlate, ...args], { input, env: { ...process.env, GLIBC_TUNABLES: 'glibc.cpu.x86_rep_movsb_threshold=2000000000:glibc.cpu.x86_rep_stosb_threshold=2000000000' } })
  const total = Number(/Collected : (\d+)/.exec(stderr)?.[1])
  if (!total) throw new Error(`valgrind said: ${stderr.slice(-600)}`)
  const table = async inclusive => {
    const text = String((await said('callgrind_annotate', ['--auto=no', '--threshold=100', `--inclusive=${inclusive}`, file])).stdout)
    const rows = new Map()
    for (const line of text.split('\n')) {
      const m = /^\s*([\d,]+) \([\s\d.]+%\)\s+(?:\S*:)?(.+?)(?: \[.*\])?$/.exec(line)
      if (!m || m[2] === 'PROGRAM TOTALS') continue
      const name = m[2].replace(/\.llvm\.\d+$/, '')
      rows.set(name, (rows.get(name) ?? 0) + Number(m[1].replaceAll(',', '')))
    }
    return rows
  }
  const [own, within] = [await table('no'), await table('yes')]
  fs.rmSync(file, { force: true })
  return { total, own, within, failed: (stderr.match(/handler_failed/g) ?? []).length }
}

const moved = (was, is, whole, top) => [...new Set([...was.keys(), ...is.keys()])].map(name => [(is.get(name) ?? 0) - (was.get(name) ?? 0), name]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, top).map(([n, name]) => [100 * n / whole, name])

/** Goes over `commits` in turn. Each is compared with the one before it, and the last with the first. */
export async function countOver ({ commits, record, clients, packets = 20000, log = () => {} }) {
  const once = fs.readFileSync(record)
  const cases = clients.flatMap(protocol => [true, false].map(pack => ({ name: `${gameVersionOf(protocol)}${pack ? ' with the pack' : ''}`, protocol, pack, input: withPack(once, protocol, packets, pack) })))
  const rows = []
  const states = new Map()
  const tell = (title, was, is) => {
    for (const { name: p } of cases) {
      const change = 100 * (is[p].total / was[p].total - 1)
      if (Math.abs(change) < 0.2) continue
      log(`  ${title} ${p}: ${change > 0 ? '+' : ''}${change.toFixed(2)} %`)
      for (const [n, name] of moved(was[p].own, is[p].own, was[p].total, 6)) if (Math.abs(n) > 0.05) log(`      ${n > 0 ? '+' : ''}${n.toFixed(2)}  ${name}`)
      log(`      with what they call: ${moved(was[p].within, is[p].within, was[p].total, 14).filter(([n]) => Math.abs(n) > 0.1).map(([n, name]) => `${n > 0 ? '+' : ''}${n.toFixed(2)} ${name}`).join(', ')}`)
    }
  }
  let before = null
  for (const name of commits) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-over-'))
    try {
      const commit = commitOf(name)
      const began = Date.now()
      const built = await buildOf(commit, path.join(dir, 'built'))
      const lean = path.join(dir, 'xlate')
      await said('strip', ['--strip-debug', '-o', lean, built])
      const took = Date.now() - began
      const state = {}
      await Promise.all(cases.map(async c => { state[c.name] = await count(lean, c, dir) }))
      rows.push({ commit, totals: Object.fromEntries(cases.map(c => [c.name, state[c.name].total])) })
      log(`${commit.slice(0, 9)}: ${cases.map(({ name: p }) => `${p} ${(state[p].total / 1e6).toFixed(1)}${state[p].failed ? ` (${state[p].failed} failed)` : ''}`).join(', ')} million, built in ${(took / 1000).toFixed(0)} s`)
      if (before) tell('since the one before', before, state)
      before = state
      if (!states.has('first')) states.set('first', state)
    } catch (e) { log(`${name}: ${e.message.slice(0, 1500)}`) } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  }
  log('the last beside the first:')
  tell('in all', states.get('first'), before)
  return rows
}
