// The sums of bin/evening-pair.js.

/** Before, after, after, before, and so on: a machine that gets slower or faster by and by then does so for both. */
export const orderOf = rounds => Array.from({ length: rounds }, (_, i) => i % 2 ? ['after', 'before'] : ['before', 'after']).flat()

const mean = (list, to) => Number((list.reduce((a, b) => a + b, 0) / list.length).toFixed(to))

/** Use the same interval for the server and its plugins, also when only the last minutes have individual ticks. */
export const means = t => t.all ?? { whole: t.whole.mean, plugins: t.refract.mean }

/** What each build took: Refract's milliseconds of a tick, the microseconds of a call, and the rest of the tick, which should be alike. */
export function averages (evenings) {
  const of = name => {
    const mine = evenings.filter(e => e.name === name).map(e => e.summary)
    return {
      refract: mean(mine.map(s => means(s.ticks).plugins), 2),
      each: mine.map(s => means(s.ticks).plugins),
      perCall: mean(mine.map(s => s.refract.perCall * 1000), 1),
      rest: mean(mine.map(s => means(s.ticks).whole - means(s.ticks).plugins), 1)
    }
  }
  return { before: of('before'), after: of('after') }
}

/** How long the first joins of an evening's `people` took: the shortest, the one in the middle and the longest, in milliseconds. */
export function joinsOf (people) {
  const all = people.map(p => p.joinMs[0]).filter(ms => ms !== undefined).sort((a, b) => a - b)
  return { first: all[0], half: all[Math.ceil(all.length / 2) - 1], last: all.at(-1) }
}
