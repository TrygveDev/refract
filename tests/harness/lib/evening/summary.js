// The few numbers an evening comes down to.

const UNIT = { 'µs': 0.001, ms: 1, s: 1000, KB: 1 / 1024, MB: 1, GB: 1024, B: 1 / 1048576 }
const middle = list => list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : null
const at = (list, q) => { const sorted = [...list].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] }
const label = p => `${p.protocol}${p.refuses ? ' without the pack' : ''}${p.rtt ? ' over a slow line' : ''}`
const round = (n, to = 1) => n == null ? null : Number(n.toFixed(to))

/** What `/profile plugins` says of Refract: times in milliseconds, the heap in MiB. Null when Refract isn't there. */
export function readProfile (lines) {
  const at = lines.findIndex(l => /^\s*refract\s/.test(l))
  if (at < 0) return null
  const line = lines[at]
  const sized = pattern => { const m = new RegExp(pattern).exec(line); return m ? Number(m[1]) * UNIT[m[2]] : null }
  const handlers = {}
  for (const [, name, ms, unit] of (lines[at + 1] ?? '').matchAll(/([\w-]+) ([\d.]+) (µs|ms|s) \(/g)) handlers[name] = Number(ms) * UNIT[unit]
  return {
    perTick: sized('([\\d.]+) (µs|ms|s)/t'),
    calls: Number(/(\d+) calls/.exec(line)?.[1] ?? 0),
    perCall: sized('([\\d.]+) (µs|ms|s) a call'),
    longest: sized('max ([\\d.]+) (µs|ms|s)'),
    overBudget: Number(/(\d+) over budget/.exec(line)?.[1] ?? 0),
    faults: Number(/(\d+) faults/.exec(line)?.[1] ?? 0),
    heap: sized('heap ([\\d.]+) (B|KB|MB|GB)'),
    handlers
  }
}

/** The tick times `/mspt` tells, over the last minute. */
export function readMspt (lines) {
  const m = lines.map(l => /1m avg ([\d.]+)\s+p50 ([\d.]+)\s+p95 ([\d.]+)\s+p99 ([\d.]+)\s+max ([\d.]+)/.exec(l)).find(Boolean)
  return m ? { avg: Number(m[1]), p50: Number(m[2]), p95: Number(m[3]), p99: Number(m[4]), max: Number(m[5]) } : null
}

/** What the ticks between `/profile start` and `stop` took in milliseconds, whole and Refract's part of them. */
export function readTicks (profiled) {
  if (!profiled?.ticks.length) return null
  const of = k => {
    const ms = profiled.ticks.map(t => t[k] / 1e6)
    return { mean: round(ms.reduce((a, b) => a + b, 0) / ms.length, 2), middle: round(at(ms, 0.5), 2), p95: round(at(ms, 0.95)), p99: round(at(ms, 0.99)), most: round(Math.max(...ms)) }
  }
  // Calcite only keeps the last 6,000 individual ticks, but adds up the work of them all.
  const { count, summary } = profiled
  const all = count > profiled.ticks.length && { ticks: count, whole: round(summary.total_work_ns / count / 1e6, 2), plugins: round(summary.plugin_ns / count / 1e6, 2) }
  return { ticks: profiled.ticks.length, late: profiled.ticks.filter(t => t[0] > 50e6).length, whole: of(0), refract: of(1), ...all && { all } }
}

/**
 * What the server's threads had between two samples, for each tick there was meanwhile: `[name, ran, waited]` in milliseconds, those
 * that ran most first. Null where the samples don't tell.
 */
export function readThreads (samples, ticks) {
  const [from, to] = [samples[0]?.threads, samples.at(-1)?.threads]
  if (!from || !to || !ticks) return null
  return Object.entries(to).map(([name, had]) => [name, ...had.map((ms, i) => round((ms - (from[name]?.[i] ?? 0)) / ticks, 2))])
    .filter(t => t[1] > 0).sort((a, b) => b[1] - a[1])
}

export function summarize (report) {
  const { marks, samples, players } = report
  const during = (from, to) => samples.filter(s => s.at >= from && s.at < to)
  const memory = list => round(middle(list.map(s => s.private)), 0)
  const playing = during(marks.playing, marks.leaving)
  const quarter = (marks.leaving - marks.playing) / 4
  const empty = memory(during(marks.empty, marks.coming))
  const quarters = [0, 1, 2, 3].map(q => memory(during(marks.playing + q * quarter, marks.playing + (q + 1) * quarter)))
  const cpu = playing.length > 1 ? (playing.at(-1).cpu - playing[0].cpu) / ((playing.at(-1).at - playing[0].at) / 1000) : null
  const profiles = report.profiles.filter(p => p.at <= marks.leaving + 1000)
  const all = report.profiles.map(p => ({ at: p.at, plugin: readProfile(p.text) })).filter(p => p.plugin)
  const last = all.findLast(p => p.at <= marks.leaving + 1000)?.plugin
  // The last sample, after everybody has left, includes the joins. The samples during play start at /profile start.
  const peakHeap = [1, 2, 3, 4].map(q => all.findLast(p => p.at <= marks.playing + q * quarter && p.plugin.heap != null)?.plugin.heap ?? null)
  const longestIncludingJoins = Math.max(...all.map(p => p.plugin.longest))
  const mspt = profiles.map(p => readMspt(p.mspt)).filter(Boolean)
  const done = {}
  const failed = {}
  for (const p of report.people) {
    for (const [what, n] of Object.entries(p.did)) done[what] = (done[what] ?? 0) + n
    for (const [what, why] of Object.entries(p.failed)) (failed[what] ??= []).push(...why.map(w => `${label(p)}: ${w}`))
  }
  return {
    players,
    memory: { empty, quarters, most: round(Math.max(...playing.map(s => s.private)), 0), left: memory(during(marks.left + (marks.end - marks.left) / 2, marks.end)), perPlayer: round((quarters[3] - empty) / players), grew: round((quarters[3] - quarters[1]) / players) },
    cores: round(cpu, 2),
    machine: round(100 * middle(playing.map(s => s.load)), 0),
    refract: last ? { calls: last.calls, perCall: round(last.perCall, 4), longest: round(last.longest), longestIncludingJoins, peakHeap, overBudget: last.overBudget, faults: last.faults } : null,
    tick: mspt.length ? { avg: round(middle(mspt.map(m => m.avg)), 2), p95: round(middle(mspt.map(m => m.p95))), max: round(Math.max(...mspt.map(m => m.max))) } : null,
    ticks: readTicks(report.ticks),
    threads: readThreads(playing, report.ticks?.count ?? report.ticks?.ticks.length),
    joins: report.people.reduce((n, p) => n + p.joins, 0),
    joinMs: middle(report.people.flatMap(p => p.joinMs)),
    deaths: report.people.reduce((n, p) => n + (p.deaths ?? 0), 0),
    putMs: spread(report.people.flatMap(p => p.putMs ?? [])),
    longestJoin: Math.max(0, ...report.people.flatMap(p => p.joinMs)),
    walked: round(report.people.reduce((n, p) => n + p.far, 0), 0),
    done,
    failed,
    lost: report.people.flatMap(p => p.lost.map(l => `${label(p)}${l.doing ? ` in ${l.doing}` : ''}: ${l.why}`)),
    errors: report.people.flatMap(p => [...p.parseErrors, ...p.handlerErrors].map(e => `${p.protocol}: ${typeof e === 'string' ? e : JSON.stringify(e)}`)),
    ghosts: report.people.flatMap(p => (p.ghosts ?? []).map(g => `${label(p)} after ${g.after}: ${g.problem}`)),
    items: report.people.flatMap(p => (p.items ?? []).map(i => `${label(p)} after ${i.after}: ${i.problem}`)),
    late: round(Math.max(0, ...report.late.map(l => l.ms)), 0),
    stray: report.stray
  }
}

/**
 * What to say when the server took more than `limit` MiB more for each player from the second quarter to the last, or null. In the first
 * quarter the players still come to what is new for them, and after it a server has what it needs: what grows on then has no end.
 */
export function growing (s, limit) {
  const { grew, quarters } = s.memory
  if (quarters.includes(null)) return `the server's memory isn't known for every quarter: ${quarters.join(', ')} MiB`
  if (grew <= limit) return null
  return `KEEPS GROWING: ${grew} MiB more for each of ${s.players} players from the second quarter to the last, over the limit of ${limit} (--steady). The server had ${quarters.join(', ')} MiB in the four quarters`
}

/** What of an evening may not be there with `--strict`, a line each: somebody thrown out, a wrong block or item, and a fault of Refract's in the server's log. */
export function notClean (s, faults) {
  const said = [[s.lost, 'thrown out'], [s.ghosts, 'shown a wrong block'], [s.items, 'left with wrong items'], [faults, 'faults of Refract in the log'], [s.errors ?? [], 'client errors'], [s.stray ?? [], 'incomplete play or errors in the bots']]
  return said.filter(([list]) => list.length).map(([list, what]) => `${what} ${list.length}x, such as ${list[0]}`)
}

/** The warnings and errors in a server's log, those that differ only in their numbers and names of players taken together: `[line, how often]`, most first. */
export function warnings (lines) {
  const said = lines.map(l => /\/(?:WARN|ERROR)\]: (.*)$/.exec(l)?.[1]).filter(Boolean)
  return tally(said.map(l => l.replace(/\bEve\d+\b/g, 'Eve').replace(/-?\d+(?:\.\d+)?/g, 'N').slice(0, 240)))
}

/** The middle, the slowest of 20 and the slowest of all of some milliseconds, or null without any. */
function spread (ms) {
  if (!ms.length) return null
  const sorted = [...ms].sort((a, b) => a - b)
  const at = q => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]
  return { n: ms.length, middle: at(0.5), p95: at(0.95), most: sorted.at(-1) }
}

const tally = list => Object.entries(list.reduce((all, x) => ({ ...all, [x]: (all[x] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])

/** What went wrong for the players of an evening, in lines for people. */
export function wrong (s) {
  const lines = s.deaths ? [`  players died ${s.deaths}x`] : []
  for (const [what, why] of Object.entries(s.failed)) for (const [w, n] of tally(why).slice(0, 6)) lines.push(`  ${what} failed ${n}x: ${w}`)
  for (const [w, n] of tally(s.lost).slice(0, 10)) lines.push(`  lost ${n}x: ${w}`)
  for (const [w, n] of tally(s.ghosts ?? []).slice(0, 20)) lines.push(`  shown wrong ${n}x: ${w}`)
  for (const [w, n] of tally(s.items ?? []).slice(0, 20)) lines.push(`  carried wrong ${n}x: ${w}`)
  return lines
}

/** The summary in lines for people. */
export function told (s) {
  const m = s.memory
  const lines = [
    `${s.players} players: ${m.empty} MiB with nobody, ${m.quarters.join(', ')} MiB over the four quarters, ${m.most} at most, ${m.left} after they left; ${m.perPlayer} MiB a player`,
    `the server took ${s.cores} cores, the machine was ${s.machine} % busy; ticks ${s.tick?.avg} ms on average, ${s.tick?.p95} at the 95th, ${s.tick?.max} at most`,
    s.refract ? `Refract: ${s.refract.calls} calls of ${s.refract.perCall} ms, the longest ${s.refract.longest} ms, ${s.refract.overBudget} over budget, ${s.refract.faults} faults` : 'Refract: not there',
    `${s.joins} joins of ${s.joinMs} ms, the longest ${s.longestJoin}, ${s.walked} blocks over new land; ${Object.entries(s.done).map(([what, n]) => `${what} ${n}`).join(', ')}`
  ]
  if (s.ticks) {
    const line = t => `${t.mean} ms on average, ${t.middle} in the middle, ${t.p95} at the 95th of 100, ${t.p99} at the 99th, ${t.most} at most`
    const { all } = s.ticks
    lines.splice(2, 0, `${all ? 'last ' : ''}${s.ticks.ticks} ticks as they played, ${s.ticks.late} over 50 ms: ${line(s.ticks.whole)}`, `plugins in them: ${line(s.ticks.refract)}; ${round(s.ticks.refract.mean / s.players, 3)} a player`)
    if (all) lines.splice(2, 0, `all ${all.ticks} ticks averaged ${all.whole} ms, of which the plugins took ${all.plugins} ms`)
  }
  if (s.putMs) lines.push(`a teleport was there after ${s.putMs.middle} ms, the slowest of 20 after ${s.putMs.p95}, ${s.putMs.most} at most, of ${s.putMs.n} up to 1.16.5`)
  if (s.refract?.peakHeap) lines.push(`Refract's peak heap in MiB by quarter: ${s.refract.peakHeap.join(', ')}. Longest call including joins: ${s.refract.longestIncludingJoins} ms`)
  if (s.threads) lines.push(`for each tick, the server's threads ran and waited for a processor: ${s.threads.slice(0, 12).map(([name, ran, waited]) => `${name} ${ran} and ${waited} ms`).join(', ')}`)
  lines.push(...wrong(s))
  for (const [w, n] of tally(s.errors).slice(0, 10)) lines.push(`  error ${n}x: ${w.slice(0, 200)}`)
  for (const w of s.stray.slice(0, 5)) lines.push(`  stray: ${String(w).slice(0, 200)}`)
  if (s.late > 1000) lines.push(`  the players' own processes were up to ${s.late} ms late`)
  return lines
}
