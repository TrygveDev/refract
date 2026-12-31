// Whether the night has still to be played, for nightly.yml. GitHub delays the runs of a clock and now and then drops one, as on 23 December
// 2026, so the clock has more than one time for it, and the later ones play only what the first didn't.
//
// When `main` stands where it stood the last night, only Calcite can have changed. Then the night is played on Calcite's newest public
// nightly in the place of the commit that main is pinned to, so what breaks there is known before the pin moves.

import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** A night that began this short a time ago is this one, also if `main` has gone on since. */
export const SAME_NIGHT_HOURS = 8

/**
 * The run that already plays this night, or null. `runs` are those of nightly.yml on `main`, as GitHub's API gives them. Of two that
 * begin together the first plays, so only older ones count.
 */
export function playedBy (runs, { id, sha, now }) {
  return runs.find(run => run.id < id && run.conclusion !== 'cancelled' &&
    (run.head_sha === sha || now - Date.parse(run.created_at) < SAME_NIGHT_HOURS * 3600e3)) ?? null
}

/**
 * What to play: { by, calcite }. `by` is the run that has played it already, if one has. `calcite` is the public Calcite to play on, or
 * empty for the commit that main is pinned to. `newest` is Calcite's newest nightly, as GitHub's API gives a release, if there is one.
 */
export function tonight (runs, { id, sha, now, newest }) {
  const by = playedBy(runs, { id, sha, now })
  if (!by || now - Date.parse(by.created_at) < SAME_NIGHT_HOURS * 3600e3 || !newest) return { by, calcite: '' }
  const since = runs.find(run => run.id < id && run.conclusion !== 'cancelled' && Date.parse(run.created_at) >= Date.parse(newest.published_at))
  return since ? { by: since, calcite: '' } : { by: null, calcite: newest.tag_name }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { GITHUB_EVENT_NAME: event, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: id, GITHUB_SHA: sha, GITHUB_OUTPUT: out, CALCITE: asked } = process.env
  const ask = (path) => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }))
  // By hand it always plays, and when GitHub doesn't answer too.
  let night = { by: null, calcite: asked ?? '' }
  if (event === 'schedule') {
    try {
      const { workflow_runs: runs } = ask(`repos/${repo}/actions/workflows/nightly.yml/runs?branch=main&per_page=30`)
      const newest = ask('repos/ellipog/calcite/releases?per_page=30').find(release => /^nightly-\d{4}-\d\d-\d\d$/.test(release.tag_name))
      night = tonight(runs, { id: Number(id), sha, now: Date.now(), newest })
    } catch (e) {
      console.log(`::warning::Nobody could say whether this night is played already, so it is: ${String(e.message).split('\n')[0]}`)
    }
  }
  console.log(night.by ? `Already played by ${night.by.html_url}` : `To be played on ${night.calcite || 'the Calcite that main is pinned to'}`)
  if (out) appendFileSync(out, `due=${!night.by}\ncalcite=${night.calcite}\n`)
}
