// Faults that are understood and not fixed yet. A failure that matches is reported as `known` and
// does not fail the run; a listed stage that passes is reported as `fixed`, so the entry goes.
// `matches` is tested against every problem of the stage: one that no entry covers still fails.
export const KNOWN = []

/** `pass`, `fixed`, `known` or `fail`, with the reasons of the entries that apply. */
export function judge (stage, protocol, problems, known = KNOWN) {
  const entries = known.filter(k => k.stage === stage && protocol >= k.from && protocol <= k.to)
  if (!problems.length) return { status: entries.length ? 'fixed' : 'pass', known: entries.map(k => k.reason) }
  const used = new Set()
  const covered = problems.every(p => {
    const entry = entries.find(k => k.matches.test(p.problem))
    if (entry) used.add(entry.reason)
    return entry
  })
  return { status: covered ? 'known' : 'fail', known: [...used] }
}
