// The slowest call of the engine for each client version, with what a large server sends. Calcite ends a
// player's connection when one packet takes a plugin more than 20 ms, and a server owner's processor may be
// half as fast as this one. "The slowest call" in docs/dev/TESTING.md.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { largeServer } from '../lib/large-server.js'
import { gameVersionOf, PROTOCOLS, toProtocol } from '../lib/versions.js'

const USAGE = 'usage: slowest.js path/to/xlate [--ms] [--all] [clients ...]\n  xlate has to be built with calx build --release --fuel\n  --ms   go by the processor time instead of loop turns, the least of three runs\n  --all  print every case, not just the slowest'
const args = process.argv.slice(2)
const flag = name => args.includes(name) && !!args.splice(args.indexOf(name), 1)
const [ms, all] = [flag('--ms'), flag('--all')]
const [xlate, ...clients] = args
if (!xlate) throw new Error(USAGE)

// In thousands of loop turns, which are the same on every machine. 1,000 of them took 2.5 ms where the limits
// were set: 5 ms for any packet, and 2 for those that come many times a minute.
const TURNS_IN_MS = 400
const LIMIT = 5 * TURNS_IN_MS
const OFTEN = 2 * TURNS_IN_MS
// Too slow and known to be. Each has a limit of its own, and goes when it is mended.
const KNOWN = {}

const { join, cases } = largeServer()
const input = Buffer.concat([...join, ...cases.flatMap(c => c.frames)])
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-slowest-'))

function run (protocol) {
  const file = path.join(dir, `${protocol}`)
  return new Promise((resolve, reject) => {
    const child = spawn(xlate, ['--server', '779', '--client', String(protocol), '--state', 'join', '--bound', 'clientbound', '--times', file], { stdio: ['pipe', 'ignore', 'pipe'] })
    let problems = ''
    child.stderr.on('data', d => { problems += d })
    child.on('error', reject)
    child.stdin.on('error', () => {})
    child.on('close', () => {
      const failed = problems.split('\n').find(l => /"kind":"(handler_failed|bad_input|chain|usage)"/.test(l))
      if (failed) return reject(new Error(`${protocol}: ${failed.slice(0, 400)}`))
      resolve(fs.readFileSync(file, 'utf8').trim().split('\n').map(l => l.split(' ').map(Number)))
    })
    child.stdin.end(input)
  })
}

async function measure (protocol) {
  const runs = [await run(protocol)]
  if (ms) runs.push(await run(protocol), await run(protocol))
  const spent = runs[0].map(([, turns], i) => ms ? Math.min(...runs.map(r => r[i][0])) / 1000 : turns / 1000)
  if (!ms && !spent.some(t => t)) throw new Error('xlate counts no loop turns: build it with calx build --release --fuel')
  let at = join.length
  const rows = cases.map(({ name, often, frames }) => ({ name, often, spent: Math.max(...spent.slice(at, at += frames.length)) }))
  return [{ name: 'the join itself', often: false, spent: Math.max(...spent.slice(0, join.length)) }, ...rows]
}

const queue = (clients.length ? clients.map(toProtocol) : PROTOCOLS).filter(p => p < 779)
const results = new Map()
const waiting = [...queue]
try {
  await Promise.all(Array.from({ length: ms ? 1 : Math.min(4, os.availableParallelism()) }, async () => {
    for (let next; (next = waiting.shift()) !== undefined;) results.set(next, await measure(next))
  }))
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}

const show = n => ms ? `${n.toFixed(1)} ms` : `${Math.round(n)}k turns`
let over = 0
for (const protocol of queue) {
  const rows = results.get(protocol).sort((a, b) => b.spent - a.spent)
  console.log(`${gameVersionOf(protocol)} (${protocol}): ${show(rows[0].spent)}, ${rows[0].name}`)
  if (all) for (const r of rows.slice(1)) console.log(`    ${show(r.spent)}, ${r.name}`)
  for (const r of rows) {
    const limit = KNOWN[r.name] ?? (r.often ? OFTEN : LIMIT)
    if (r.spent <= (ms ? limit / TURNS_IN_MS : limit)) continue
    over++
    console.error(`  TOO SLOW ${gameVersionOf(protocol)}: ${r.name} takes ${show(r.spent)}, and the limit is ${show(ms ? limit / TURNS_IN_MS : limit)}`)
  }
}
if (over) process.exitCode = 1
