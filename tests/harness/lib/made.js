// Which files of the repository a program makes, which program, and what it takes to make them again. docs/dev/TESTING.md, "Merging main".
import { needs } from './reach.js'

const MINECRAFT_DATA = 'tests/harness/node_modules/minecraft-data/minecraft-data'

/**
 * In the order they run, as a later one reads what an earlier one wrote. `makes` has the files, `also` programs it runs beside itself.
 * `measured` ones ask the translator, so nearly every change could reach them. `check.js` runs their `--check`, and they only run where
 * both sides changed the page. `facts` needs what the games say of themselves, of the newest one or of `all`, which tools/textures/facts/all.mjs
 * asks them once on each machine. What `apart` ones make is renewed in a pull request of its own, so a branch keeps what main has and they only run when they are named.
 */
export const MAKERS = [
  {
    by: 'tools/datagen/refract_datagen.calx',
    args: ['--minecraft-data', MINECRAFT_DATA],
    makes: /^engine\/gen\/(versions|packets|carriers)\.calx$|^engine\/mappings\/(mappings\.bin|(data|names|mobs|stack_sizes|sounds)\.calx)$|^docs\/steps\/(diff|mappings)\//
  },
  { by: 'tools/blocks/names.mjs', makes: /^engine\/gen\/blocks\.calx$/ },
  { by: 'tools/blocks/picks.mjs', makes: /^engine\/gen\/picks\.calx$/ },
  { by: 'tools/blocks/numbers.mjs', makes: /^engine\/gen\/numbers\.calx$/ },
  { by: 'tools/textures/sounds.js', args: ['--write'], makes: /^engine\/gen\/sounds\.(bin|calx)$/ },
  { by: 'tools/blocks/breaks.mjs', facts: 'newest', makes: /^engine\/gen\/(breaks|places)\.calx$/ },
  { by: 'tools/blocks/again.mjs', long: true, makes: /^tools\/blocks\/again\.json$/ },
  { by: 'tools/textures/build.js', also: ['tools/textures/pack.calx'], long: true, makes: /^engine\/gen\/(looks\.(bin|calx)|textures\.bin)$|^docs\/BLOCK_LOOKS\.md$|^tools\/textures\/(made|aims)\.json$/ },
  { by: 'tools/blocks/obstacles.mjs', makes: /^engine\/gen\/obstacles\.calx$/ },
  { by: 'tools/blocks/lights.mjs', makes: /^engine\/gen\/lights\.calx$/ },
  { by: 'tools/blocks/shelved.mjs', makes: /^engine\/gen\/shelved\.calx$/ },
  { by: 'tools/blocks/solid.mjs', makes: /^engine\/gen\/solid\.calx$/ },
  { by: 'tools/blocks/aims.mjs', makes: /^engine\/gen\/aims\.calx$/ },
  { by: 'tools/blocks/met.mjs', makes: /^tools\/blocks\/met\.json$/ },
  { by: 'tools/textures/loudness.js', measured: true, makes: /^engine\/gen\/loudness\.calx$/ },
  { by: 'tests/harness/bin/entities.js', measured: true, makes: /^docs\/ENTITIES\.md$/ },
  { by: 'tests/harness/bin/sounds.js', measured: true, makes: /^docs\/SOUNDS\.md$/ },
  { by: 'tests/harness/bin/item-table.js', args: ['--write', '--jobs', '8'], measured: true, makes: /^docs\/ITEMS\.md$/ },
  { by: 'tools/blocks/digging.mjs', facts: 'all', measured: true, makes: /^engine\/gen\/digging\.(bin|calx)$/ },
  { by: 'tools/textures/beside.js', apart: true, long: true, makes: /^tools\/textures\/beside\.json$/ },
  { by: 'tests/harness/bin/compatibility.js', args: ['--write'], apart: true, makes: /^docs\/(COMPATIBILITY|BLOCKS)\.md$|^assets\/compatibility\.svg$/, partly: ['README.md'] }
]

/** What a program made once out of what isn't here at all. A conflict in one of them is for whoever has that. */
export const FROM_ELSEWHERE = /^data\/(registries|supplement|semantics)\/|^engine\/words\/keys\.(txt|calx)$|^engine\/steps\/(all|s761_762\/worn)\.calx$|^tools\/datagen\/mappings\/recordings\.txt$|^tools\/registries\/sounds-1\.8\.txt$|^tools\/blocks\/(shapes|lights)\.bin$|^tools\/textures\/measured\.txt$/

export const makerOf = (file) => MAKERS.find(m => m.makes.test(file)) ?? null

/** Whether a program makes `file`, or a part of it. */
export const isMade = (file) => MAKERS.some(m => makes(m, file))

/** Whether `maker` makes `file`, or a part of it. */
export const makes = (maker, file) => maker.makes.test(file) || Boolean(maker.partly?.includes(file))

/** Whether it takes more than a few seconds, or gigabytes. */
export const isHeavy = (maker) => Boolean(maker.long || maker.measured || maker.facts)

/** Those of the makers that `picks` says yes to, in their order, each with what it reads as `reads` and those it waits for as `after`. `picks` gets the maker and both. */
function inOrder (users, picks) {
  const anew = []
  for (const [i, maker] of MAKERS.entries()) {
    const later = MAKERS.slice(i)
    const reads = new Set([maker.by, ...maker.also ?? []].flatMap(program => [...needs(program, users, { translator: false })]).filter(file => !later.some(m => m.makes.test(file))))
    // The translator holds the whole engine.
    const after = anew.filter(m => maker.measured ? !m.measured : [...reads].some(file => m.makes.test(file)))
    if (picks(maker, reads, after)) anew.push({ ...maker, reads, after })
  }
  return anew
}

/**
 * The makers that have to run after a merge, as `inOrder` gives them. What one makes hangs on what it reads: where only one side changed that, its own
 * files are right already. `ours` and `theirs` are what each side changed, `open` the made files git couldn't merge, `users` the graph of `reach`.
 */
export function stale ({ ours, theirs, open, users }) {
  return inOrder(users, (maker, reads, after) => {
    if (maker.apart) return false
    const both = [ours, theirs].every(side => side.some(file => reads.has(file)))
    return open.some(file => maker.makes.test(file)) || (!maker.measured && (both || after.length > 0))
  })
}

/** The makers of `names`, each a program or a file one makes, as `inOrder` gives them. */
export function named (names, users) {
  const of = (maker, name) => maker.by === name || makes(maker, name)
  const none = names.filter(name => !MAKERS.some(m => of(m, name)))
  if (none.length) throw new Error(`no program makes ${none.join(', ')}, as far as lib/made.js knows`)
  return inOrder(users, maker => names.some(name => of(maker, name)))
}
