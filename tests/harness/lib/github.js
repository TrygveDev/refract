// Asks GitHub about a run through `gh`, which knows who is asking, and says only what somebody waiting for it has to know.
import { execFile } from 'node:child_process'
import { repoRoot } from './paths.js'

const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms))

/** What `gh` prints. `{owner}/{repo}` in an address is the repository of this checkout. */
export function gh (...args) {
  return new Promise((resolve, reject) => {
    execFile('gh', args, { cwd: repoRoot(), encoding: 'utf8', maxBuffer: 2 ** 28, windowsHide: true }, (error, stdout, stderr) => {
      if (error) reject(Object.assign(new Error((stderr || error.message).trim()), { stdout, code: error.code })); else resolve(stdout)
    })
  })
}

const seen = new Map()
/** One answer of GitHub's API. Asking again for one that hasn't changed doesn't count against the hour's limit, which all threads share. */
export async function api (address) {
  const before = seen.get(address)
  let said
  try {
    said = await gh('api', '-i', `repos/{owner}/{repo}/${address}`, ...before ? ['-H', `If-None-Match: ${before.etag}`] : [])
  } catch (e) {
    if (before && /^HTTP\/\S+ 304/.test(e.stdout ?? '')) return before.body
    throw e
  }
  const [, head, body] = /^([\s\S]*?)\r?\n\r?\n([\s\S]*)$/.exec(said)
  const answer = JSON.parse(body)
  const etag = /^etag: (\S+)/im.exec(head)?.[1]
  if (etag) seen.set(address, { etag, body: answer })
  return answer
}

const viewed = async (asked) => JSON.parse(await gh('pr', 'view', asked, '--json', 'number,state,headRefName,headRefOid,isCrossRepository,mergeable,autoMergeRequest'))
const tipOf = (branch) => new Promise((resolve, reject) => {
  execFile('git', ['ls-remote', 'origin', `refs/heads/${branch}`], { cwd: repoRoot(), encoding: 'utf8', windowsHide: true }, (error, stdout) => { if (error) reject(error); else resolve(stdout.split(/\s/)[0]) })
})

/**
 * What GitHub says of a pull request, with the commit its branch was pushed to as `head`. For a while after a push GitHub names the commit
 * before (`headRefOid`), and that one's checks say nothing about the new one. So the branch itself is asked, and GitHub again until it names the
 * same, for two minutes at most. With `now` nothing is waited for. `mine` is the commit checked out here, if that is the one somebody asks about.
 */
export async function pushed (asked, { mine, now = false, every = 5000, most = 120000, view = viewed, tip = tipOf } = {}) {
  for (const until = Date.now() + most; ; await pause(every)) {
    const pull = await view(asked)
    // A merged one's branch may be gone, and a fork's isn't in this repository.
    const head = (pull.state === 'OPEN' && !pull.isCrossRepository && await tip(pull.headRefName)) || pull.headRefOid
    if (mine && mine !== head) throw new Error(`#${pull.number} is at ${head.slice(0, 8)} on GitHub, and you are at ${mine.slice(0, 8)}: push first`)
    if (now || head === pull.headRefOid) return { ...pull, head }
    if (Date.now() >= until) throw new Error(`${head.slice(0, 8)} was pushed to #${pull.number}, and GitHub still names ${pull.headRefOid.slice(0, 8)}. Ask again later`)
  }
}

export const isRed = (job) => job.status === 'completed' && !['success', 'skipped', 'neutral'].includes(job.conclusion)

/**
 * The run that counts of each workflow, of all that one commit started: the newest. When a draft is marked as ready it gets another run of `ci`
 * on the same commit, and GitHub cancels the one that is still going.
 */
export const newestRuns = (runs) => [...new Map(runs.toSorted((a, b) => a.id - b.id).map(r => [r.workflow_id, r.id])).values()]

/**
 * Whether nothing is left of a run but the job `Table` of real-client.yml, which puts beside each other what the others have stored already. It goes to
 * the back of the line when they are done.
 */
export const onlyTable = (jobs) => jobs.some(j => j.name === 'Table' && j.status !== 'completed') && jobs.every(j => j.name === 'Table' || j.status === 'completed')

/**
 * Follows a run to its end, or until `enough(jobs)`. `onJob` gets each job once, when it is over. One answer that doesn't come is no
 * reason to give up: only the fifth in a row is.
 */
export async function follow (run, { onJob = () => {}, enough = () => false, every = 8000 } = {}) {
  const told = new Set()
  for (let lost = 0; ; await pause(every)) {
    let state, jobs
    try {
      // The run first: when it is over, the jobs asked for after it are too.
      state = await api(`actions/runs/${run}`)
      jobs = []
      for (let page = 1, more = true; more; page++) {
        const some = (await api(`actions/runs/${run}/jobs?per_page=100&page=${page}`)).jobs
        jobs.push(...some)
        more = some.length === 100
      }
      lost = 0
    } catch (e) {
      if (++lost === 5) throw e
      continue
    }
    for (const job of jobs) if (job.status === 'completed' && !told.has(job.id)) { told.add(job.id); await onJob(job) }
    if (state.status === 'completed' || enough(jobs)) return { state, jobs, over: state.status === 'completed' }
  }
}

/**
 * What of a job's log says why it failed: the end of the step that did, without what passed. A log is every step's output with a time
 * before each line, a step begins with `##[group]Run`, and the one that failed has `##[error]Process completed` at its end.
 */
export function why (log, most = 40) {
  const lines = log.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z ?/, '').replace(/\u001B\[[\d;]*m/g, ''))
  const end = lines.findIndex(l => /^##\[error\]Process completed with exit code/.test(l))
  const until = end === -1 ? lines.findLastIndex(l => l.startsWith('##[error]')) + 1 || lines.length : end
  const from = lines.slice(0, until).findLastIndex(l => /^##\[group\]Run /.test(l))
  const step = lines.slice(from + 1, until)
  // The step's own text and settings come first and end with the group.
  const body = step.slice(step.indexOf('##[endgroup]') + 1)
  const telling = body.filter(l => l.trim() && !/^\s*(ok\b|✔|ℹ|# Subtest)|^\s*(PASS|passed)\b|: PASS\b|: pass \(/.test(l) && !/^##\[(group|endgroup)\]/.test(l))
  const errors = telling.filter(l => l.startsWith('##[error]')).map(l => l.replace('##[error]', ''))
  const shown = errors.slice(0, 10)
  if (errors.length > shown.length) shown.push(`and ${errors.length - shown.length} more errors`)
  const last = telling.filter(l => !l.startsWith('##[error]')).slice(-(most - shown.length))
  return [...shown, ...last].map(l => l.slice(0, 400)).join('\n')
}

/** `why` for a job, and which step it was. */
export async function fault (job) {
  const step = job.steps?.find(s => s.conclusion === 'failure')?.name
  let text
  // The log comes a moment after the end of the job.
  for (let i = 0; ; i++) {
    try { text = why(await gh('api', `repos/{owner}/{repo}/actions/jobs/${job.id}/logs`)); break } catch (e) { if (i === 4) { text = `its log can't be read: ${e.message}`; break } await pause(3000) }
  }
  return `RED ${job.name}${step ? `, step "${step}"` : ''} (${job.conclusion})\n${job.html_url}\n${text}`
}

export const minutes = (ms) => ms < 90000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 6000) / 10} min`
