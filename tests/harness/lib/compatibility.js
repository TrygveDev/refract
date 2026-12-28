// One record per wire protocol.
import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from './paths.js'
import { RELEASES, PROTOCOLS, gameVersionOf } from './versions.js'
import { howMuch } from './how-much.js'
import { notCounted } from './not-counted.js'
import { blocksPage, everyBlock, withoutForm } from './block-acts-page.js'
import { bots, familyRows, holds, inShort, page, shortTable, whatDiffers, withTable } from './compatibility-page.js'
import { chart } from './compatibility-chart.js'

const file = name => path.join(repoRoot(), name)
const unix = text => text.replaceAll('\r\n', '\n')
const resultsFile = file('docs/compatibility.json')
export const minimum = Number(fs.readFileSync(file('plugin/translate.calx'), 'utf8').match(/const MIN_CLIENT: i32 = (\d+)/)[1])
const columns = ['join', 'play', 'online']
// Beside those: the release of Mojang's own client that played a whole visit, or false if it failed.
const fields = [...columns, 'client']
const stages = 'login spawn chunks move chat blocks inventory entities container weather sign tablist damage death dimension explore stay leave'.split(' ')

// The runner dispatches 776 through 779 to the modern client, and older
// versions to Mineflayer. Keep the native release in the same regression run.
export function directClients () {
  return PROTOCOLS.filter(id => id >= minimum && id <= 779).reverse().map(gameVersionOf)
}

export function directResult (client) {
  if (!RELEASES.has(client.protocol) || !Array.isArray(client.stages) || typeof client.ok !== 'boolean') {
    throw new Error('Expected a direct client result with a known protocol')
  }
  if (client.announced !== client.protocol) {
    throw new Error(`Cannot record protocol ${client.protocol} without its matching handshake. Rerun the direct client.`)
  }
  const passed = name => client.stages.includes(name + ':pass')
  const join = !client.translations?.issues?.length && ['login', 'spawn', 'chunks'].every(passed)
  const play = join && client.ok && client.leftCleanly && stages.every(passed)
  return { join, play: Boolean(play) }
}

// A repeated client must pass every attempt in the same report.
export function directResults (clients, installation) {
  // Older summaries predate the installation field. Never certify a debug
  // policy just because the importing shell has since cleared its override.
  if (installation !== undefined && installation !== 'drop-in') {
    throw new Error('Record results using the default one-file installation')
  }
  const updates = {}
  for (const c of clients) {
    const result = directResult(c)
    const prior = updates[c.protocol]
    updates[c.protocol] = prior
      ? { join: prior.join && result.join, play: prior.play && result.play }
      : result
  }
  return updates
}

// The last check of the tour in `real-client.js`, so a report without it is of something shorter.
const LAST_OF_TOUR = 'play on after joining again'

/** What the report of a tour in Mojang's own client says of its protocol. */
export function realClientResult (report) {
  const [protocol] = [...RELEASES].find(([, versions]) => versions.includes(report.version)) ?? []
  if (!protocol || report.server !== 'calcite' || !Array.isArray(report.checks) || typeof report.ok !== 'boolean') {
    throw new Error('Expected the report of a real client on Calcite')
  }
  if (report.ok && !report.checks.some(c => c.name === LAST_OF_TOUR)) throw new Error(`The client of ${report.version} did not play the whole tour`)
  return { [protocol]: { client: report.ok ? report.version : false } }
}

/**
 * Writes `updates` into docs/compatibility.json, and gives the pages that are made from that and the tables, each as `[file, text]`. It writes none
 * of those: they are renewed by themselves (docs/dev/CI.md, "The compatibility pages"). Stops at a record that can't be, a sentence the tables no
 * longer say and a number it can't count. With `check` the records have to be as this writes them already.
 */
export function refresh (updates = {}, check = false) {
  if (!check && process.env.REFRACT_EXPLICIT_GRANT === '1' && Object.keys(updates).length) {
    throw new Error('Record results using the default one-file installation')
  }
  const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'))
  for (const [id, changes] of Object.entries(updates)) results[id] = { ...results[id], ...changes }
  const rows = []
  for (const [id, record] of Object.entries(results)) {
    if (!RELEASES.has(Number(id)) || String(Number(id)) !== id ||
        Object.entries(record).some(([key, value]) => !fields.includes(key) || (typeof value !== 'boolean' && !(key === 'client' && RELEASES.get(Number(id)).includes(value)))) || record.client === true ||
        (record.play && !record.join) || (record.join && Number(id) < minimum)) throw new Error(`Invalid compatibility result for ${id}`)
    rows.push(`  "${id}": ${JSON.stringify(Object.fromEntries(fields.filter(k => k in record).map(k => [k, record[k]])))}`)
  }
  const acts = everyBlock()
  const except = notCounted(acts)
  const numbers = howMuch(acts, except)
  const facts = holds(whatDiffers(), acts)
  const families = familyRows(results, numbers, inShort())
  const none = withoutForm(acts)
  const pages = [
    ['assets/compatibility.svg', chart(families, PROTOCOLS.filter(id => bots(results[id]) === '✅').length, PROTOCOLS.length)],
    ['docs/BLOCKS.md', blocksPage(acts, none)],
    ['docs/COMPATIBILITY.md', page(results, numbers, facts, none, except)],
    ...[['README.md', 'docs/'], ['plugin/README.md', '../docs/']].map(([name, docs]) => [name, withTable(unix(fs.readFileSync(file(name), 'utf8')), shortTable(families, none, docs))])
  ]
  const records = '{\n' + rows.join(',\n') + '\n}\n'
  if (!check) fs.writeFileSync(resultsFile, records)
  else if (unix(fs.readFileSync(resultsFile, 'utf8')) !== records) throw new Error('docs/compatibility.json isn\'t as the script writes it. Run node tests/harness/bin/compatibility.js')
  return pages
}

/** Those of `pages` whose copy in the repository is another. */
export const old = (pages) => pages.filter(([name, text]) => !fs.existsSync(file(name)) || unix(fs.readFileSync(file(name), 'utf8')) !== unix(text)).map(([name]) => name)
