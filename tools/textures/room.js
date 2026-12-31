// How much of a machine the programs take that do several large things at once. On GitHub's machines nobody else works, and whoever has
// another machine for this alone says so with REFRACT_ALONE=1. On any other somebody may be at work, and that goes first.
import os from 'node:os'

/** Whether this machine is there for us alone. */
export const alone = () => Boolean(process.env.CI || process.env.REFRACT_ALONE)

/** How many gigabytes there are for us: what is free, less 4 for others, or 10 where somebody may be at work. */
export const room = () => os.freemem() / 2 ** 30 - (alone() ? 4 : 10)

/**
 * How many at once of what takes `each` gigabytes, beside `held` that they take together: as many as there are processors and room for, `most` at
 * most, and four where somebody may be at work. `least` run in any case.
 */
export function atOnce (each, { most = Infinity, least = 1, held = 0 } = {}) {
  const fit = Math.floor((room() - held) / each)
  return Math.max(least, Math.min(most, os.availableParallelism(), alone() ? Infinity : 4, fit))
}
