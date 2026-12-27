// What a small packet of the server's costs on its way to an older game, in loop turns, on a made-up evening. A player with mobs around gets
// hundreds of them a second, so whatever a feature asks about each of them is paid all the time. "What a small packet costs" in docs/dev/TESTING.md.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { madeEvening } from '../lib/made-evening.js'
import { ownTemp } from '../lib/own-temp.js'
import { dearer, sumUp } from '../lib/small-packets.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = 'usage: small-packets.js [path/to/xlate] [--check | --write]\n  xlate has to be built with calx build --release --fuel, and is $REFRACT_XLATE when none is named\n  --check  fail when a packet takes more than small-packets.json says\n  --write  write there what it takes now'
const args = process.argv.slice(2)
const [check, write] = ['--check', '--write'].map(name => args.includes(name) && !!args.splice(args.indexOf(name), 1))
const xlate = args.shift() ?? process.env.REFRACT_XLATE
if (!xlate || args.length || (check && write)) throw new Error(USAGE)

// The oldest, one of the middle and one of the newest: a feature is for some of them, and its question must cost the others nothing.
const CLIENTS = ['1.8.9', '1.16.5', '1.21.8']
const WRITTEN = new URL('../small-packets.json', import.meta.url)

const { frames, begins, names } = madeEvening()
const input = Buffer.concat(frames)
ownTemp()
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-small-'))
const now = {}
try {
  for (const version of CLIENTS) {
    const file = path.join(dir, version)
    // The clock goes on by a tick every nine packets, which is about what comes in one.
    const { status, stderr, error } = spawnSync(xlate, ['--server', '779', '--client', String(toProtocol(version)), '--state', 'join', '--bound', 'clientbound', '--clock', '9', '--times', file], { input, stdio: ['pipe', 'ignore', 'pipe'], timeout: 120000, maxBuffer: 2 ** 28 })
    const failed = String(stderr).split('\n').find(l => /"kind":"(handler_failed|bad_input|chain|usage)"/.test(l))
    if (error || failed || status > 1) throw new Error(`${version}: ${error?.message ?? failed?.slice(0, 400) ?? `xlate ended with ${status}`}`)
    now[version] = sumUp(names, fs.readFileSync(file, 'utf8').trim().split('\n').slice(begins).map(l => Number(l.split(' ')[1])))
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}

const written = fs.existsSync(WRITTEN) ? JSON.parse(fs.readFileSync(WRITTEN, 'utf8')) : {}
const { lines, over } = dearer(written, now)
for (const line of lines) console.log(line)
if (write) fs.writeFileSync(WRITTEN, `${JSON.stringify(now, null, 2)}\n`)
if (check && over) {
  const said = `A small packet costs more than before. If something new looks at the server's packets, give it a bit in Routes.looks ("Something that looks at packets" in docs/dev/STEPS.md). If every packet has to pay for it, run small-packets.js --write and say in the pull request why it is worth that.`
  // Two pull requests that were each let through can be over the line together. That is no reason to stop everybody on main.
  const warns = process.env.GITHUB_EVENT_NAME && process.env.GITHUB_EVENT_NAME !== 'pull_request'
  console.log(`${process.env.GITHUB_ACTIONS ? `::${warns ? 'warning' : 'error'}::` : ''}${said}`)
  if (!warns) process.exitCode = 1
}
