#!/usr/bin/env node
// Makes the files again that programs make, here or on GitHub. docs/dev/TESTING.md, "On GitHub".
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import { cli, run } from '../lib/cli.js'
import { isHeavy, named, stale } from '../lib/made.js'
import { makeOnGithub, pack } from '../lib/made-on-github.js'
import { makeHere, note, stillToMake } from '../lib/making.js'
import { repoRoot } from '../lib/paths.js'
import { changedFiles, graph, mergeBase, readSources } from '../lib/reach.js'

const USAGE = `usage: node tests/harness/bin/made.js [<made file> | <program>]... [options]

Makes the files again that programs make: the named ones, or those that hang on something this branch has changed. The pages that are
measured with the translator (ENTITIES.md, SOUNDS.md, ITEMS.md, and digging and loudness in engine/gen) only when they are named: check.js says when one is
out of date. It leaves the commit to you.

  --github          has GitHub make them, when one of them takes more than some seconds. It sees what is committed
  --bundle <file>   packs what has changed into this file. The workflow made.yml does that`

const root = repoRoot()
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

run(async () => {
  const { values, positionals } = cli(USAGE, { github: { type: 'boolean' }, bundle: { type: 'string' } }, { allowPositionals: true })
  process.chdir(root)
  os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL)
  const users = graph(readSources(root))
  let makers
  if (positionals.length) makers = named(positionals.map(name => name.replaceAll('\\', '/').replace(/^\.\//, '')), users)
  else {
    const changed = changedFiles(root, mergeBase(root))
    makers = stale({ ours: changed, theirs: changed, open: [], users })
  }
  if (!makers.length) return console.log('no file that a program makes hangs on what this branch has changed')
  const todo = values.bundle ? makers : stillToMake(root, makers)
  const away = values.github && todo.some(isHeavy)
  if (away) {
    if (git('status', '--porcelain', '--untracked-files=no')) throw new Error('Commit what you have first: GitHub makes them from that.')
    const unseen = git('ls-files', '--others', '--exclude-standard')
    if (unseen) console.log(`GitHub doesn't see these, as they aren't committed:\n${unseen}`)
  }
  const failed = away ? await makeOnGithub(root, todo, [git('rev-parse', 'HEAD')]) : await makeHere(root, todo)
  if (values.bundle) {
    pack(root, values.bundle, failed)
    return failed.length ? 1 : 0
  }
  note(root, makers, failed)
  if (!failed.length) return
  console.log(`\nNot made: ${failed.join(', ')}. Mend that, commit it with what was made, and run the same again: it only makes what is left.`)
  return 1
})
