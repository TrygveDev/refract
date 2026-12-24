// Runs the makers of lib/made.js on this machine. docs/dev/TESTING.md, "Merging main".
import fs from 'node:fs'
import path from 'node:path'
import { startProcess } from './proc.js'
import { takeTurn } from './queue.js'
import { calx } from './shared.js'
import { gameVersionOf, PROTOCOLS } from './versions.js'

const FACTS = 'tools/textures/facts/all.mjs'

/** Runs a maker, and says whether it could. */
async function make ({ by, args = [], measured, long, facts }, { root, exe, env, xlate }) {
  const began = Date.now()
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
    : startProcess(process.execPath, [by, ...given], { cwd: root, env: process.env })
  const { code } = await one.exited
  turn?.giveBack()
  console.log(`${code === 0 ? 'made again by' : 'FAILED'} ${by} in ${Math.round((Date.now() - began) / 1000)} s`)
  if (code !== 0) console.log(one.lines.slice(-20).join('\n'))
  return code === 0
}

/** Runs `makers`, as `stale` or `named` of lib/made.js give them, and says whether all could. Those that read nothing another one makes run side by side. */
export async function makeHere (root, makers) {
  const { exe, env } = makers.some(m => m.measured || m.by.endsWith('.calx')) ? calx(root) : {}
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
  return !(await Promise.all(done.values())).includes(false)
}
