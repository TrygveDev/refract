// Which jobs `ci` starts, from what a change reaches (tests/harness/bin/reach.js). Reads its answer from the file it is
// given, and writes one `name=value` a line for $GITHUB_OUTPUT. Without a file, as at night, everything runs. So it does when
// the answer can't be read or has something in it this doesn't know: docs/dev/CI.md, "Only what a change reaches".
//
//   node .github/scripts/ci-plan.mjs [reach.json] >> "$GITHUB_OUTPUT"
//   node .github/scripts/ci-plan.mjs reach.json --since <commit> >> "$GITHUB_OUTPUT"
//   node .github/scripts/ci-plan.mjs reach.json --draft | --rest >> "$GITHUB_OUTPUT"
//
// `--since` is for main: the answer is about what has changed since that commit, where every check was green. A check it doesn't
// reach would read the same files byte for byte. The sweeps that do run look at every version then.
//
// `--draft` leaves Windows and the resource packs to when the pull request is marked as ready, and `--rest` runs those alone: docs/dev/CI.md, "While it is a draft".
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const BOTH = ['ubuntu-latest', 'windows-latest']
const XLATE = '"$RUNNER_TEMP/xlate"'
/**
 * What the job "Every packet on every version" runs, each with how many seconds it takes beside three others. What they look
 * for is in docs/dev/TESTING.md:
 *   block-states to commands: "Block state and inventory sweeps"
 *   entities: fails when docs/ENTITIES.md no longer says what the engine does, and when a client would get data its
 *     own entity has no place for. "Every entity"
 *   sounds: fails when docs/SOUNDS.md no longer says what the engine does, and when a client would hear another sound
 *     for one it has, or one it doesn't know. "Every sound"
 *   slowest: fails when one packet of a large server takes so much work that a player would lose the connection. It
 *     counts loop turns, which xlate has when it is built with --fuel and which are the same on a busy machine. "The slowest call"
 *   small-packets: fails in a pull request when what comes with every mob that moves takes more loop turns than before. "What a small packet costs"
 *   refract_datagen: fails when a table or report of tools/datagen is out of date, and when the data they are made from
 *     is not what the game itself has (data/registries). "Data that isn't a version's own" in docs/dev/MAPPINGS.md
 */
export const SWEEPS = {
  statistics: [44, `node tests/harness/bin/statistics.js ${XLATE}`],
  texts: [43, `node tests/harness/bin/texts.js ${XLATE}`],
  entities: [42, `node tests/harness/bin/entities.js ${XLATE} --check`],
  refract_datagen: [26, 'calx run tools/datagen/refract_datagen.calx -- --minecraft-data tests/harness/node_modules/minecraft-data/minecraft-data --check'],
  'block-states': [25, `node tests/harness/bin/block-states.js ${XLATE}`],
  sounds: [24, `node tests/harness/bin/sounds.js ${XLATE} --check`],
  slowest: [19, `node tests/harness/bin/slowest.js ${XLATE}`],
  items: [19, `node tests/harness/bin/items.js ${XLATE}`],
  commands: [8, `node tests/harness/bin/commands.js ${XLATE}`],
  tags: [7, `node tests/harness/bin/tags.js ${XLATE}`],
  'small-packets': [2, `node tests/harness/bin/small-packets.js ${XLATE} --check`]
}
// These hold a whole page or table to what they find, so they look at every version always.
const WHOLE = ['entities', 'refract_datagen', 'sounds', 'small-packets']
// How many machines share the tests of Calx, each file by itself. Windows compiles slower, so it gets more. A few files need only one, and
// so do more of the engine's in a pull request, which are one program there (tests/harness/bin/engine-tests.js).
const PARTS = { 'ubuntu-latest': 2, 'windows-latest': 3 }
const FEW = 8

/** The Node tests, which `node --test` finds by these patterns. */
export const NODE_TESTS = ['tests/harness/test/*.test.js', '.github/scripts/*.test.mjs', 'tools/textures/*.test.js', 'tools/registries/*.test.js', 'upstream/*.test.mjs']

// `all` in a list is what calx-ci.sh takes for every file there is.
const ALL = ['all']
const EVERYTHING = { all: true, why: [], calx: ALL, fmt: ALL, tests: ALL, sweeps: Object.keys(SWEEPS), versions: [], sweepSome: [], sweepWhole: [], itemTable: true, plugin: true, harness: true, node: NODE_TESTS, docs: true, packs: true }

/** The answer as it is, or why it can't be used. */
export function understood (answer) {
  const files = ['calx', 'fmt', 'tests', 'node']
  const versions = ['versions', 'sweepSome']
  for (const field of files.concat(versions, 'sweeps', 'sweepWhole', 'why')) {
    if (!Array.isArray(answer[field]) || answer[field].some(f => typeof f !== 'string' || !f || /[\r\n]/.test(f))) throw new Error(`${field} is not a list of names`)
  }
  for (const field of ['all', 'itemTable', 'plugin', 'harness', 'docs', 'packs']) if (typeof answer[field] !== 'boolean') throw new Error(`${field} is not true or false`)
  for (const field of files) {
    const wrong = answer[field].find(f => !/^[\w./-]+$/.test(f) || f.startsWith('-') || f.split('/').includes('..'))
    if (wrong) throw new Error(`${field} has ${wrong}, which is no path of ours`)
  }
  const strange = versions.flatMap(field => answer[field]).find(v => !/^\d+(\.\d+)+$/.test(v)) ?? answer.sweepSome.find(v => !answer.versions.includes(v))
  if (strange) throw new Error(`${strange} is no version a sweep is reached with`)
  const unknown = answer.sweeps.find(name => !Object.hasOwn(SWEEPS, name)) ?? answer.sweepWhole.find(name => name !== 'item-table' && !Object.hasOwn(SWEEPS, name))
  if (unknown) throw new Error(`nobody knows the sweep ${unknown}`)
  // `calx` has the files nobody else imports, as `calx check` of one checks all it imports.
  if (answer.fmt.length && !answer.calx.length) throw new Error('fmt has files, and calx has none')
  if (answer.harness !== answer.node.length > 0) throw new Error('harness and node don\'t agree')
  return answer.all ? { ...EVERYTHING, why: answer.why } : answer
}

// About how many versions there are, for how long some of them take.
const VERSIONS = 50

/**
 * The machine that runs these sweeps, the longest first, as the others then fill the processors beside it. With `some` versions each program
 * looks at those alone, but for the ones in `whole`.
 */
export function dealt (names, some = [], whole = []) {
  const sweeps = names.map(name => {
    const [seconds, command] = SWEEPS[name]
    const every = !some.length || WHOLE.includes(name) || whole.includes(name)
    return { name, seconds: every ? seconds : seconds * some.length / VERSIONS, command: every ? command : `${command} ${some.join(' ')}` }
  }).sort((a, b) => b.seconds - a.seconds)
  return !sweeps.length ? [] : [{
    programs: `${sweeps.length} program${sweeps.length === 1 ? '' : 's'}`,
    names: sweeps.map(s => s.name).join(', '),
    commands: sweeps.map(s => s.command).join('\n'),
    // The others only need the translator, which is mostly built already.
    calx: sweeps.some(s => s.command.startsWith('calx '))
  }]
}

/** The machine that sends every item, to all versions when it names none. */
function items (some, whole) {
  if (!some.length || whole.includes('item-table')) return [{ to: 'every version', versions: '' }]
  return [{ to: `${some.length} version${some.length === 1 ? '' : 's'}`, versions: some.join(' ') }]
}

/**
 * The outputs of the job, by name: the machines of each job, where an empty list means it doesn't run, and the files they take. Of a `draft` only what a
 * machine with Linux checks, without the packs, and with `rest` only what the draft left out.
 */
export function plan (reached, { draft = false, rest = false } = {}) {
  const systems = draft ? ['ubuntu-latest'] : rest ? ['windows-latest'] : BOTH
  const ofEngine = reached.tests.filter(f => f.startsWith('engine/'))
  const together = reached.all || reached.since || ofEngine.length <= FEW ? [] : ofEngine
  const tests = reached.tests.filter(f => !together.includes(f))
  // What Calx built for part 1 of main is the nearest there is to a few files from all parts.
  const parts = os => !together.length && (reached.all || tests.length > FEW)
    ? Array.from({ length: PARTS[os] }, (_, i) => `${i + 1}/${PARTS[os]}`).map(part => ({ os, part, builds: part }))
    : [{ os, part: '1/1', builds: `1/${PARTS[os]}` }]
  return {
    check: reached.calx.length ? systems : [],
    calx: reached.calx,
    fmt: reached.fmt,
    test: reached.tests.length ? systems.flatMap(parts) : [],
    together,
    tests,
    plugin: reached.plugin ? systems : [],
    sweeps: rest ? [] : dealt(reached.sweeps, reached.sweepSome, reached.sweepWhole),
    items: reached.itemTable && !rest ? items(reached.sweepSome, reached.sweepWhole) : [],
    harness: reached.harness || reached.docs ? systems : [],
    node: reached.node,
    docs: reached.docs,
    packs: reached.packs && !draft
  }
}

/** What the run says of it on its page. */
export function inWords (jobs, reached, since, { draft = false, rest = false } = {}) {
  if (rest) {
    const left = [[jobs.check, '`calx check`'], [jobs.test, '`calx test`'], [jobs.plugin, 'the plugin'], [jobs.harness, 'the Node tests']].filter(([on]) => on.length).map(([, what]) => `${what} on Windows`)
    if (jobs.packs) left.push('every resource pack')
    return [`**Runs what the draft left out:** ${left.join(', ') || 'nothing, as the change reaches none of it'}.`, 'All else was green on this commit while it was a draft.']
  }
  if (draft) return ['**A draft: Windows and the resource packs wait until it is marked as ready.**', ...inWords(jobs, { ...reached, packs: false }, since)]
  const count = (list, one) => `${list.length} ${one}${list.length === 1 ? '' : 's'}`
  if (reached.all) return ['**Everything runs.**', ...reached.why.slice(0, 20).map(w => `- ${w}`)]
  const whoRunsIt = since
    ? `What isn't run reads nothing that has changed since ${since}, the last commit of main where every check was green. The nightly runs everything.`
    : '`main` runs all of this on every version when this is merged, and the nightly everything.'
  const lines = [
    [jobs.check.length, `\`calx check\` of ${count(reached.calx, 'file')}, \`calx fmt\` of ${reached.fmt.length}`],
    [jobs.test.length, `\`calx test\` of ${count(reached.tests, 'file')}${jobs.together.length ? `, ${jobs.together.length} of them as one program` : ''}`],
    [jobs.plugin.length, 'the plugin'],
    [jobs.sweeps.length, `the sweeps ${reached.sweeps.join(', ')}`],
    [jobs.items.length, 'every item'],
    [reached.node.length, `${count(reached.node, 'file')} of Node tests`],
    [reached.docs, 'the compatibility chart'],
    [reached.packs, 'every resource pack']
  ]
  const runs = lines.filter(([n]) => n).map(([, what]) => what)
  const left = ['`calx check`', '`calx test`', 'the plugin', 'the sweeps', 'every item', 'the Node tests', 'the compatibility chart', 'the resource packs'].filter((_, i) => !lines[i][0])
  if (reached.sweeps.length) left.push(...Object.keys(SWEEPS).filter(name => !reached.sweeps.includes(name)).map(name => `the sweep ${name}`))
  const [some, reaches] = [reached.sweepSome, reached.versions]
  // These look at every version all the same.
  const whole = [...reached.sweeps, ...reached.itemTable ? ['item-table'] : []].filter(name => WHOLE.includes(name) || reached.sweepWhole.includes(name))
  const versions = some.length && jobs.sweeps.length + jobs.items.length
    ? [`**Versions the sweeps and items look at:** ${some.join(', ')}. ${some.length < reaches.length
      ? `They stand for the ${reaches.length} this change reaches, up to ${reaches.at(-1)}, one of each kind`
      : 'This change reaches no newer one'}. ${whole.length ? `Every version all the same: ${whole.join(', ')}.` : ''}`.trim()]
    : []
  return [`**Runs:** ${runs.join('; ') || 'nothing, as the change reaches no check'}.`,
    `**Not reached, so not run:** ${left.join(', ') || 'nothing'}.`, ...versions,
    whoRunsIt, ...reached.why.slice(0, 20).map(w => `- ${w}`)]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: { since, ...part }, positionals: [file] } = parseArgs({ allowPositionals: true, options: { since: { type: 'string' }, draft: { type: 'boolean' }, rest: { type: 'boolean' } } })
  if (since !== undefined && !/^[0-9a-f]{40}$/.test(since) || [since, part.draft, part.rest].filter(Boolean).length > 1) throw new Error('usage: ci-plan.mjs [reach.json [--since <commit> | --draft | --rest]]')
  let reached = { ...EVERYTHING, why: ['There is nothing to compare with, so everything was asked for.'] }
  if (file) {
    try {
      reached = understood(JSON.parse(fs.readFileSync(file, 'utf8')))
      if (since) reached = { ...reached, sweepSome: [], sweepWhole: [], since: true }
    } catch (e) {
      reached = { ...EVERYTHING, why: [`What the change reaches is not known: ${e.message}`] }
      console.error(`::warning::${reached.why[0].replace(/\s+/g, ' ')}`)
    }
  }
  const jobs = plan(reached, part)
  for (const [name, value] of Object.entries(jobs)) console.log(`${name}=${JSON.stringify(value)}`)
  const words = inWords(jobs, reached, since, part).join('\n') + '\n'
  process.stderr.write(words)
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, words)
}
