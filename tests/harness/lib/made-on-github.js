// Has GitHub run the makers of lib/made.js, and puts what they made in place. docs/dev/TESTING.md, "On GitHub".
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { api, fault, follow, gh, isRed, minutes } from './github.js'
import { isMade, MAKERS, makes } from './made.js'
import { onCleanup } from './proc.js'

const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const gitIn = (root, env) => (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/**
 * The commit GitHub makes the files from: what is in the index, on top of `parents`, with the programs that are to run in its message. No
 * branch here has it. The same things give the same commit, so whoever asks again finds the run there is.
 */
export function asking (root, makers, parents) {
  const message = `Make again what ${makers.length === 1 ? 'a program makes' : `${makers.length} programs make`}\n\n${makers.map(m => m.by).join('\n')}\n`
  const date = gitIn(root)('show', '-s', '--format=%cI', parents.at(-1))
  const git = gitIn(root, { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date })
  return git('commit-tree', git('write-tree'), ...parents.flatMap(p => ['-p', p]), '-m', message)
}

/** Packs into `bundle` what has changed since the commit that is checked out, all of which programs have to have made. Those named `failed` may have left something half made: that stays out. */
export function pack (root, bundle, failed = []) {
  const git = gitIn(root)
  const changed = () => git('-c', 'core.quotepath=off', 'diff', '--cached', '--name-only', '--no-renames').split('\n').filter(Boolean)
  git('add', '-A')
  const half = changed().filter(file => MAKERS.some(m => failed.includes(m.by) && makes(m, file)))
  if (half.length) git('reset', '-q', '--', ...half)
  const other = changed().filter(file => !isMade(file))
  if (other.length) throw new Error(`a program made ${other.join(', ')}, and lib/made.js doesn't say so`)
  git('-c', 'user.name=made', '-c', 'user.email=made@localhost', 'commit', '-q', '--no-verify', '--allow-empty', '-m', `Made again, but for\n\n${failed.join('\n')}`)
  git('bundle', 'create', '-q', bundle, 'HEAD', '^HEAD~1')
}

/**
 * Puts what `bundle` has on top of `asked` into the index and on disk, and gives those `files` and the names of the programs that `failed`. What
 * somebody has changed here since `asked` stays as it is: `changed`.
 */
export function putInPlace (root, bundle, asked) {
  const git = gitIn(root)
  // Git takes a bundle only on top of what one of its names leads to. This one is this worktree's alone.
  const name = 'refs/worktree/made'
  git('update-ref', name, asked)
  try {
    git('fetch', '-q', '--no-tags', '--no-write-fetch-head', bundle, `+HEAD:${name}`)
    const list = (...args) => git('-c', 'core.quotepath=off', ...args).split('\n').filter(Boolean)
    const files = list('diff', '--name-only', '--no-renames', asked, name)
    const other = files.filter(file => !isMade(file))
    if (other.length) throw new Error(`GitHub changed ${other.join(', ')}, which no program makes`)
    const failed = list('log', '-1', '--format=%b', name)
    if (!files.length) return { files, failed, changed: [] }
    const touched = new Set([...list('diff', '--name-only', '--no-renames', asked, '--', ...files), ...list('ls-files', '--others', '--', ...files)])
    const changed = list('diff', '--name-only', '--no-renames', name, '--', ...files).filter(file => touched.has(file))
    const ours = files.filter(file => !changed.includes(file))
    if (ours.length) git('restore', '-q', '--source', name, '--staged', '--worktree', '--', ...ours)
    return { files: ours, failed, changed }
  } finally {
    git('update-ref', '-d', name)
  }
}

/** Has GitHub run `makers` on what is in the index, waits, and puts the files in place. Gives the names of those that couldn't. */
export async function makeOnGithub (root, makers, parents) {
  const git = gitIn(root)
  const asked = asking(root, makers, parents)
  const branch = `made/${git('rev-parse', '--abbrev-ref', 'HEAD')}/${asked.slice(0, 8)}`
  const runs = async () => (await api(`actions/runs?head_sha=${asked}&event=push&per_page=20`)).workflow_runs
  // One that is under way, or whose files are still there.
  const has = async run => run.status !== 'completed' || (run.conclusion === 'success' && (await api(`actions/runs/${run.id}/artifacts`)).artifacts.some(a => !a.expired))
  const before = await runs()
  let run = before[0]
  if (!run || !await has(run)) {
    // The branch is only there to have a run begin, which goes by the commit.
    const away = () => { try { git('push', '-q', '--no-verify', 'origin', '--delete', branch) } catch (e) { console.log(`the branch ${branch} is still on GitHub: ${e.message}`) } }
    const forget = onCleanup(away)
    try {
      git('push', '-q', '--no-verify', 'origin', `+${asked}:refs/heads/${branch}`)
      for (const until = Date.now() + 120000; ; await pause(3000)) {
        run = (await runs()).find(r => !before.some(b => b.id === r.id))
        if (run) break
        if (Date.now() > until) throw new Error('GitHub began no run within two minutes')
      }
    } finally {
      forget()
      away()
    }
  }
  console.log(`GitHub runs ${makers.map(m => path.posix.basename(m.by)).join(', ')}: ${run.html_url}\nYou can stop this at any time: run the same again, and it goes on from there.`)
  const { state, jobs } = await follow(run.id)
  for (const job of jobs.filter(isRed)) console.log(await fault(job))
  // Where one failed, the others' files are there too.
  const { artifacts } = await api(`actions/runs/${run.id}/artifacts`)
  if (!artifacts.some(a => !a.expired)) return makers.map(m => m.by)
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-made-'))
  await gh('run', 'download', String(run.id), '-n', 'made', '-D', folder)
  const { files, failed, changed } = putInPlace(root, path.join(folder, 'made.bundle'), asked)
  fs.rmSync(folder, { recursive: true })
  if (changed.length) {
    console.log(`Changed here since GitHub was asked, and left as you have it: ${changed.join(', ')}. Commit that or take it back.`)
    failed.push(...makers.filter(m => !failed.includes(m.by) && changed.some(file => makes(m, file))).map(m => m.by))
  }
  if (files.length || failed.length < makers.length) console.log(files.length ? `made again on GitHub in ${minutes(Date.parse(state.updated_at) - Date.parse(state.run_started_at))}: ${files.join(', ')}` : 'GitHub made the same files as are here')
  return failed
}
