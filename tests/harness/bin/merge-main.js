#!/usr/bin/env node
// Merges `main` into this branch and makes again what programs make. docs/dev/TESTING.md, "Merging main".
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cli, run } from '../lib/cli.js'
import { newestFirst, withTableOf } from '../lib/compatibility-page.js'
import { FROM_ELSEWHERE, isHeavy, MAKERS, makerOf, stale } from '../lib/made.js'
import { makeOnGithub } from '../lib/made-on-github.js'
import { makeHere, note, stillToMake } from '../lib/making.js'
import { settle } from '../lib/merging.js'
import { repoRoot } from '../lib/paths.js'
import { changedFiles, graph, readSources } from '../lib/reach.js'

const USAGE = `usage: node tests/harness/bin/merge-main.js [options]

Merges origin/main into this branch. It makes the files again that programs make, where both sides changed what they are made from,
keeps both of two additions in the same place, and leaves the rest to you. Then mend those, and run it again: it goes on from there.
The pages that GitHub makes on main at night become those of main, so that the branch no longer changes them.

  --github       has GitHub make them, when one of them takes more than some seconds
  --from <ref>   merges that instead of origin/main`

const root = repoRoot()
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
const lines = (text) => text.split('\n').filter(Boolean)
const open = () => lines(git('-c', 'core.quotepath=off', 'diff', '--name-only', '--diff-filter=U'))
const says = (name) => { const { status, stdout } = spawnSync('git', ['rev-parse', '-q', '--verify', name], { cwd: root, encoding: 'utf8' }); return status === 0 ? stdout.trim() : null }
const text = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const hasMarks = (file) => /^(<{7}|>{7}) /m.test(text(file))

/** Gives the branch the pages of main that GitHub makes there at night, and main's table in a README. */
function asOnMain () {
  const main = (file) => git('show', `MERGE_HEAD:${file}`)
  for (const { makes, partly = [] } of MAKERS.filter(m => m.atNight)) {
    const files = lines(git('ls-tree', '-r', '--name-only', 'MERGE_HEAD')).filter(file => makes.test(file))
    git('checkout', '-q', 'MERGE_HEAD', '--', ...files)
    for (const file of partly) fs.writeFileSync(path.join(root, file), withTableOf(text(file).replaceAll('\r\n', '\n'), main(file)))
  }
}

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

run(async () => {
  const { values } = cli(USAGE, { from: { type: 'string', default: 'origin/main' }, github: { type: 'boolean' } })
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

  asOnMain()
  const kept = git('rev-parse', '--git-path', 'refract-merge').trim()
  const base = git('merge-base', 'HEAD', 'MERGE_HEAD').trim()
  const [ours, theirs] = ['HEAD', 'MERGE_HEAD'].map(side => changedFiles(root, base, side))
  const anew = stale({ ours, theirs, open: fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : [], users: graph(readSources(root)) })
  // Without this `git merge --abort` refuses to take back what is made now, and GitHub gets what is in the index.
  git('add', '-u')
  const todo = stillToMake(root, anew)
  const failed = values.github && todo.some(isHeavy) ? await makeOnGithub(root, todo, ['HEAD', 'MERGE_HEAD'].map(says)) : await makeHere(root, todo)
  git('add', '-u')
  note(root, anew, failed)
  if (failed.length) {
    console.log(`\nNot made: ${failed.join(', ')}. Mend that, and run this again: it only makes what is left (git merge --abort takes all of it back).`)
    return 1
  }
  git('commit', '-q', '--no-edit')
  fs.rmSync(kept, { force: true })
  console.log(`merged ${values.from}: ${git('log', '-1', '--format=%h').trim()}. Now node tests/harness/bin/check.js`)
})
