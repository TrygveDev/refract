#!/usr/bin/env node
// Which blocks of each game take another of the same where they stand, as a candle does (`again`), which turn to the side that is clicked, as amethyst does (`turns`), which stay below a block that is all there is around them
// (`hang`), and how many states of each block are to spare there: `again.json`. A pack can only give a block another look in a state that is to spare, and what a click puts down is up to the game, so
// tests/harness/lib/item-acts.js knows from it which newer block no older game can put down as it is.
//
//   node tools/blocks/again.mjs            # writes it
//   node tools/blocks/again.mjs --check    # says whether it is up to date
//
// `PlacedAgain.java` asks the games themselves, and what is to spare is what the packs are made with (`tools/textures/carriers.js`). It needs Java 25 or newer and fetches
// the games from Mojang. Run it again for a new version of the game, and after a change of carriers.js.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { carriers } from '../textures/carriers.js'
import { CLIENTS } from '../textures/clients.js'
import { dataFile } from '../textures/data.js'
import { facts, FACTS } from '../textures/facts/all.mjs'
import { factsOf } from '../textures/facts.js'
import { BRIEF, classes } from '../textures/facts/java.mjs'
import { clientOf } from '../textures/facts/mojang.mjs'
import { fetchJar } from '../textures/jar.js'
import { MINECRAFT_DATA } from '../textures/places.js'

const FILE = new URL('again.json', import.meta.url)
/** The first and the last protocol whose games are asked. A stack can't be made in 26.1 and newer before a world is there. */
const [FIRST, LAST] = [477, 774]

// Our program beside those of the packs, which it uses.
const own = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-again-'))
process.on('exit', () => fs.rmSync(own, { recursive: true, force: true }))
const compiled = [own, classes()]
execFileSync('javac', ['--release', '25', '-cp', compiled[1], '-d', own, fileURLToPath(new URL('PlacedAgain.java', import.meta.url))], { stdio: ['ignore', 'pipe', 'pipe'] })
async function placed (version) {
  const { jars, names } = await clientOf(version)
  // A game writes its log where it runs.
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-placed-'))
  const out = path.join(folder, 'placed.json')
  try {
    await promisify(execFile)('java', [...BRIEF, '-Xmx1500m', '-cp', [...jars, ...compiled].join(path.delimiter), 'refract.PlacedAgain', out, ...names ? [names] : []], { cwd: folder, maxBuffer: 1 << 26 })
    return JSON.parse(fs.readFileSync(out, 'utf8'))
  } catch (e) {
    throw new Error(`${version}: ${`${e.stderr ?? e}\n${e.stdout ?? ''}`.split('\n').filter(l => !/^WARNING|main ERROR/.test(l)).slice(0, 8).join('\n')}`)
  } finally {
    fs.rmSync(folder, { recursive: true, force: true })
  }
}

/** How many states of each block of `version` are to spare. */
async function spare (version) {
  const jar = await fetchJar(version)
  const { spare } = carriers(jar, factsOf(FACTS, version, jar), dataFile(MINECRAFT_DATA, version, 'blocks'))
  return new Map([...Map.groupBy(spare, s => s.block)].map(([name, all]) => [name, all.length]))
}

const games = CLIENTS.filter(c => c.protocols[0] >= FIRST && c.protocols[0] <= LAST)
await facts(games.map(c => c.version))
const waiting = games.map(({ version, protocols: [from] }) => ({ version, from }))
const [kinds, lent, puts] = [{ again: new Map(), turns: new Map(), hangs: new Map(), falls: new Map() }, new Map(), {}]
await Promise.all([1, 2, 3].map(async () => {
  for (let game; (game = waiting.shift());) {
    const { version, from } = game
    const said = await placed(version)
    for (const [item, block] of Object.entries(said.puts)) if (item !== block) puts[item] = block
    // Most blocks stay below another, so of those the others are written down.
    const below = new Set(said.hangs)
    const falls = [...new Set(Object.values(said.puts))].filter(name => !below.has(name))
    for (const [kind, names] of Object.entries({ again: said.again, turns: said.turns, hangs: said.hangs.filter(name => !said.stands.includes(name)), falls })) {
      for (const name of names) kinds[kind].set(name, [...kinds[kind].get(name) ?? [], from])
    }
    for (const [name, many] of await spare(version)) lent.set(name, [...lent.get(name) ?? [], [from, many]])
  }
}))

const from = games.map(c => c.protocols[0])
const inOrder = map => [...map].sort(([a], [b]) => a < b ? -1 : 1)
// Each from its first protocol to its last, as no game forgets a block again.
const span = list => {
  const [first, last] = [Math.min(...list), Math.max(...list)]
  if (from.filter(p => p >= first && p <= last).length !== list.length) throw new Error(`not in between: ${list}`)
  return [first, last]
}
// The same for what one game does and the next may not, as a bell turned to its wall up to 1.15.2 and again from 1.17 on: the first and the last of each run of them.
const runs = list => {
  const has = new Set(list)
  return from.flatMap((p, i) => has.has(p) && !has.has(from[i - 1]) ? [[p, from.slice(i).find((q, n, all) => has.has(q) && !has.has(all[n + 1]))]] : [])
}
// From which protocol on so many are to spare.
const steps = list => {
  const many = new Map(list)
  return from.map(p => [p, many.get(p) ?? 0]).filter(([, n], i, all) => n !== (all[i - 1]?.[1] ?? 0))
}
const rows = (map, value) => inOrder(map).map(([name, of]) => `    "${name}": ${JSON.stringify(value(of))}`).join(',\n')
const text = `{\n  "made": "by tools/blocks/again.mjs from Minecraft ${games[0].version} to ${games.at(-1).version}",\n  "again": {\n${rows(kinds.again, span)}\n  },\n${['turns', 'hangs', 'falls'].map(kind => `  "${kind}": {\n${rows(kinds[kind], runs)}\n  },\n`).join('')}  "spare": {\n${rows(lent, steps)}\n  },\n  "puts": {\n${rows(Object.entries(puts), block => block)}\n  }\n}\n`
if (!process.argv.includes('--check')) fs.writeFileSync(FILE, text)
else if (!fs.existsSync(FILE) || fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') !== text) {
  console.error('tools/blocks/again.json is not what tools/blocks/again.mjs writes: run it')
  process.exitCode = 1
}
