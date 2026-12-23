#!/usr/bin/env node
// Merges `main` into this branch and makes again what programs make. docs/dev/TESTING.md, "Merging main".
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cli, run } from '../lib/cli.js'
import { newestFirst, withTableOf } from '../lib/compatibility-page.js'
import { FROM_ELSEWHERE, MAKERS, makerOf, stale } from '../lib/made.js'
import { settle } from '../lib/merging.js'
import { repoRoot } from '../lib/paths.js'
import { startProcess } from '../lib/proc.js'
import { takeTurn } from '../lib/queue.js'
import { changedFiles, graph, readSources } from '../lib/reach.js'
import { calx } from '../lib/shared.js'

const USAGE = `usage: node tests/harness/bin/merge-main.js [options]

Merges origin/main into this branch. It makes the files again that programs make, where both sides changed what they are made from,
keeps both of two additions in the same place, and leaves the rest to you. Then mend those, and run it again: it goes on from there.

  --from <ref>       merges that instead of origin/main
  --facts <folder>   what the games say of their blocks (tools/blocks/README.md), for the two programs that need it`

const root = repoRoot()
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
const lines = (text) => text.split('\n').filter(Boolean)
const open = () => lines(git('-c', 'core.quotepath=off', 'diff', '--name-only', '--diff-filter=U'))
const says = (name) => { const { status, stdout } = spawnSync('git', ['rev-parse', '-q', '--verify', name], { cwd: root, encoding: 'utf8' }); return status === 0 ? stdout.trim() : null }
const text = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const hasMarks = (file) => /^(<{7}|>{7}) /m.test(text(file))

/** Settles what it can of `file`, and says whether nothing is left. */
function mend (file) {
  if (makerOf(file)) {
    if (!lines(git('ls-files', '-u', '--', file)).some(l => / 3\t/.test(l))) return false
    // It is made again below. Until then main's is there, so that whatever reads it can.
    git('checkout', '-q', '--theirs', '--', file)
    return true
  }
  if (FROM_ELSEWHERE.test(file) || /\.(bin|png|gif|webm)$/.test(file)) return false
  const stage = (n) => { try { return git('show', `:${n}:${file}`) } catch { return null } }
  let [base, ours, theirs] = [1, 2, 3].map(stage)
  if ([base, ours, theirs].includes(null)) return false
  if (MAKERS.some(m => m.partly?.includes(file))) [base, ours] = [base, ours].map(text => withTableOf(text, theirs))
  const { text: now, settled, left } = settle(file, base, ours, theirs)
  fs.writeFileSync(path.join(root, file), settled.length && !left && file === 'docs/what-differs.json' ? newestFirst(now) : now)
  for (const line of settled) console.log(`both kept in ${file}: ${line}`)
  return !left
}

/** Runs a maker, and says whether it could. */
async function make (maker, { exe, env, xlate }, facts) {
  const { by, args = [], measured, long } = maker
  const given = [...measured ? [xlate] : [], ...maker.facts ? [facts] : [], ...args]
  const began = Date.now()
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

run(async () => {
  const { values } = cli(USAGE, { from: { type: 'string', default: 'origin/main' }, facts: { type: 'string', default: process.env.REFRACT_FACTS } })
  process.chdir(root)
  os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL)
  if (!says('MERGE_HEAD')) {
    if (lines(git('status', '--porcelain', '--untracked-files=no')).length) throw new Error('Commit what you have first, so that a merge can be taken back.')
    if (values.from === 'origin/main') git('fetch', '-q', 'origin', 'main')
    if (spawnSync('git', ['merge-base', '--is-ancestor', values.from, 'HEAD'], { cwd: root }).status === 0) return console.log(`${values.from} is in this branch already`)
    const { stdout, stderr } = spawnSync('git', ['merge', '--no-commit', '--no-ff', values.from], { cwd: root, encoding: 'utf8' })
    if (!says('MERGE_HEAD')) throw new Error(`git doesn't merge: ${(stderr || stdout).trim()}`)
    // Which files git left open is kept, as those a program makes are made again in any case.
    fs.writeFileSync(git('rev-parse', '--git-path', 'refract-merge').trim(), JSON.stringify(open()))
    for (const file of open()) if (mend(file)) git('add', '--', file)
  } else for (const file of open()) if (fs.existsSync(path.join(root, file)) && !hasMarks(file) && !makerOf(file)) git('add', '--', file)

  const left = open()
  if (left.length) {
    console.log(`\nFor you to mend, and then run this again (git merge --abort takes all of it back):\n${left.map(f => `  ${f}`).join('\n')}`)
    return 1
  }
  const marked = lines(git('-c', 'core.quotepath=off', 'diff', '--name-only', 'HEAD')).filter(f => fs.existsSync(path.join(root, f)) && !/\.(bin|png|gif|webm)$/.test(f) && hasMarks(f))
  if (marked.length) throw new Error(`git's marks are still in ${marked.join(', ')}`)

  const kept = git('rev-parse', '--git-path', 'refract-merge').trim()
  const base = git('merge-base', 'HEAD', 'MERGE_HEAD').trim()
  const [ours, theirs] = ['HEAD', 'MERGE_HEAD'].map(side => changedFiles(root, base, side))
  const anew = stale({ ours, theirs, open: fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : [], users: graph(readSources(root)) })
  const byHand = anew.filter(m => m.facts && !values.facts)
  const can = anew.filter(m => !byHand.includes(m))
  const { exe, env } = can.some(m => m.measured || m.by.endsWith('.calx')) ? calx(root) : {}
  const tools = { exe, env: { ...env, CALX_LTO: '0' }, xlate: path.join(root, 'build', 'check', process.platform === 'win32' ? 'xlate.exe' : 'xlate') }
  // Those that read nothing another one makes run side by side. One that is left to a person stops those after it.
  const done = new Map()
  let translator
  for (const maker of can) {
    const first = maker.after.map(m => done.get(m.by) ?? false)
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
      return make(maker, tools, values.facts && path.resolve(values.facts))
    })())
  }
  const all = await Promise.all(done.values())
  if (byHand.length) {
    console.log(`\nBoth sides changed what these are made from. Run them, or this again with --facts:\n${byHand.map(m => `  node ${m.by} ${m.measured ? '<xlate> ' : ''}<facts folder>`).join('\n')}`)
    return 1
  }
  if (all.includes(false)) throw new Error('Mend that, and run this again.')
  git('add', '-u')
  git('commit', '-q', '--no-edit')
  fs.rmSync(kept, { force: true })
  console.log(`merged ${values.from}: ${git('log', '-1', '--format=%h').trim()}. Now node tests/harness/bin/check.js`)
})
