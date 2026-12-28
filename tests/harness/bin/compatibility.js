#!/usr/bin/env node
// Records results in docs/compatibility.json, and makes the pages that say how much works on each version. docs/dev/TESTING.md, "Recording compatibility".
import fs from 'node:fs'
import path from 'node:path'
import { cli, run } from '../lib/cli.js'
import { directResults, old, realClientResult, refresh } from '../lib/compatibility.js'
import { repoRoot } from '../lib/paths.js'

const USAGE = `usage: node tests/harness/bin/compatibility.js [<report.json>]... [options]

Records the reports, of a direct server run or of a tour in Mojang's own client (client-<version>/<version>/refract/report.json), and only
those. Then it makes COMPATIBILITY.md, BLOCKS.md, compatibility.svg and the table in both READMEs, to see that they can be made. They are
renewed in a pull request of their own, after a round of work and before a release, and no other brings them along.

  --out <folder>  puts them there, to look at. Records nothing
  --write         renews them in the repository
  --check         fails when the ones in the repository are old. Records nothing`

run(async () => {
  const { values, positionals } = cli(USAGE, { out: { type: 'string' }, write: { type: 'boolean' }, check: { type: 'boolean' } }, { allowPositionals: true })
  const looks = values.check || values.out !== undefined
  if ([values.out !== undefined, values.write, values.check].filter(Boolean).length > 1 || (looks && positionals.length)) throw new Error(USAGE)
  const updates = {}
  for (const file of positionals) {
    const report = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (report.version && report.checks) {
      for (const [id, result] of Object.entries(realClientResult(report))) updates[id] = { ...updates[id], ...result }
      continue
    }
    if (!report.plugin || !report.clients?.length) throw new Error('Expected a direct Refract report')
    if (report.mode === 'translations') throw new Error('A translation scan cannot record gameplay results')
    Object.assign(updates, directResults(report.clients, report.installation))
  }
  const pages = refresh(updates, looks)
  const stale = old(pages)
  if (values.check) {
    if (stale.length) throw new Error(`Old: ${stale.join(', ')}. Renew them in a pull request: node tests/harness/bin/compatibility.js --write`)
    return
  }
  const into = values.write ? repoRoot() : values.out
  for (const [name, text] of into === undefined ? [] : pages) {
    fs.mkdirSync(path.dirname(path.join(into, name)), { recursive: true })
    fs.writeFileSync(path.join(into, name), text)
  }
  // `merge-main.js` takes a line like this for a program that had nothing to write.
  if (into === undefined) console.log(`wrote 0 of ${pages.length} files${stale.length ? `. Old until they are renewed: ${stale.join(', ')}` : ', and none is old'}`)
})
