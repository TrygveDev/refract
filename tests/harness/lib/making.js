// Runs the makers of lib/made.js on this machine. docs/dev/TESTING.md, "Merging main".
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { makes } from './made.js'
import { startProcess } from './proc.js'
import { takeTurn } from './queue.js'
import { readSources } from './reach.js'
import { calx, pathWith } from './shared.js'
import { gameVersionOf, PROTOCOLS } from './versions.js'

const FACTS = 'tools/textures/facts/all.mjs'

/** When each file was written that `maker` makes. */
function written (root, maker) {
  const files = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n')
  return new Map(files.filter(file => file && makes(maker, file) && fs.existsSync(path.join(root, file))).map(file => [file, fs.statSync(path.join(root, file)).mtimeMs]))
}

/** Runs a maker, and says whether it could. */
async function make (maker, { root, exe, env, xlate }) {
  const { by, args = [], measured, long, facts } = maker
  const began = Date.now()
  const before = written(root, maker)
  const given = [...measured ? [xlate] : [], ...args]
  if (facts) {
    const asked = startProcess(process.execPath, [FACTS, ...facts === 'newest' ? [gameVersionOf(PROTOCOLS.at(-1))] : []], { cwd: root, env: process.env })
    if ((await asked.exited).code !== 0) return console.log(`FAILED ${FACTS}, for ${by}\n${asked.lines.slice(-20).join('\n')}`), false
    // It ends with where the answers lie. Those of the older servers know how long a block takes to dig.
    const folder = asked.lines.filter(Boolean).at(-1)
    given.push(...facts === 'all' ? [path.join(folder, 'servers')] : [], folder)
  }
  const turn = long ? await takeTurn(undefined, { job: 'made', log: console.log }) : null
  const one = by.endsWith('.calx')
    ? startProcess(exe, ['run', '--release', '--no-line', by, '--', ...given], { cwd: root, env })
    : startProcess(process.execPath, [by, ...given], { cwd: root, env: exe ? { ...process.env, PATH: pathWith(exe) } : process.env })
  const { code } = await one.exited
  turn?.giveBack()
  console.log(`${code === 0 ? 'made again by' : 'FAILED'} ${by} in ${Math.round((Date.now() - began) / 1000)} s`)
  if (code !== 0) console.log(one.lines.slice(-20).join('\n'))
  if (code !== 0) return false
  // Each writes its files even when they come out as they were, or says that none had to be written, as refract_datagen.calx does. One that does neither did something else, or nothing.
  const wrote = [...written(root, maker)].some(([file, when]) => before.get(file) !== when) || one.lines.some(line => /^wrote 0 of [1-9]\d* files/.test(line))
  if (!wrote) console.log(`FAILED ${by}: it ended as if all were well, and wrote none of the files it makes`)
  return wrote
}

/** Runs `makers`, as `stale` or `named` of lib/made.js give them, and gives the names of those that couldn't, or that wait for one that couldn't. Those that read nothing another one makes run side by side. */
export async function makeHere (root, makers) {
  const { exe, env } = makers.some(m => m.measured || [m.by, ...m.also ?? []].some(file => file.endsWith('.calx'))) ? calx(root) : {}
  const tools = { root, exe, env: { ...env, CALX_LTO: '0' }, xlate: path.join(root, 'build', 'check', process.platform === 'win32' ? 'xlate.exe' : 'xlate') }
  const done = new Map()
  let translator
  for (const maker of makers) {
    const first = maker.after.map(m => done.get(m.by))
    done.set(maker.by, (async () => {
      const before = await Promise.all(first)
      if (before.includes(false)) return false
      if (maker.measured) {
        translator ??= (async () => {
          fs.mkdirSync(path.dirname(tools.xlate), { recursive: true })
          const one = startProcess(exe, ['build', '--no-line', '--release', '--fuel', 'tools/xlate/xlate.calx', '-o', tools.xlate], { cwd: root, env: tools.env })
          const { code } = await one.exited
          if (code !== 0) console.log(`FAILED tools/xlate\n${one.lines.slice(-30).join('\n')}`)
          return code === 0
        })()
        if (!await translator) return false
      }
      return make(maker, tools)
    })())
  }
  await Promise.all(done.values())
  const failed = []
  for (const [by, well] of done) if (!await well) failed.push(by)
  return failed
}

// Where a try in which one failed has written down what the others made. It is this worktree's alone.
const notes = (root) => path.resolve(root, execFileSync('git', ['rev-parse', '--git-path', 'refract-made'], { cwd: root, encoding: 'utf8' }).trim())

/** What `maker` reads and what it has made, as one sum. */
function stateOf (root, maker) {
  const there = Object.keys(readSources(root)).filter(file => maker.reads.has(file) || makes(maker, file))
  const sum = createHash('sha256')
  for (const file of there) { const bytes = fs.readFileSync(path.join(root, file)); sum.update(`${file}\0${bytes.length}\0`).update(bytes) }
  return sum.digest('hex')
}

/** Those of `makers` that still have to run: without the ones that could the last time, when another failed, if what they read and made is as it was then. */
export function stillToMake (root, makers) {
  const file = notes(root)
  if (!fs.existsSync(file)) return makers
  const before = JSON.parse(fs.readFileSync(file, 'utf8'))
  const still = makers.filter(maker => maker.measured || before[maker.by] !== stateOf(root, maker))
  const done = makers.filter(maker => !still.includes(maker))
  if (done.length) console.log(`made the last time already: ${done.map(m => m.by).join(', ')}`)
  return still
}

/** Writes down for `stillToMake` that of `makers` only those named `failed` couldn't. */
export function note (root, makers, failed) {
  const file = notes(root)
  if (!failed.length) return fs.rmSync(file, { force: true })
  // The translator holds the whole engine, so what is measured with it runs each time.
  fs.writeFileSync(file, JSON.stringify(Object.fromEntries(makers.filter(m => !m.measured && !failed.includes(m.by)).map(m => [m.by, stateOf(root, m)]))))
}
