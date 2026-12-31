#!/usr/bin/env node
// Which blocks of each game do something by themselves, whatever the server says and the pack draws there: `does.json`. A cactus hurts what touches it, a sculk sensor hears who steps on it, leaves drip in the rain. A newer block that
// goes as one of those does it too, and `tests/harness/test/does.test.js` goes red when that is something nobody has looked at.
//
//   node tools/blocks/does.mjs            # writes it
//   node tools/blocks/does.mjs --check    # says whether it is up to date
//
// `Does.java` asks the games themselves, from 1.14 on: those before have no names for what they do. It needs Java 25 or newer and fetches the games from Mojang. Run it again for a new version of the game.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { CLIENTS } from '../textures/clients.js'
import { BRIEF, classes } from '../textures/facts/java.mjs'
import { clientOf } from '../textures/facts/mojang.mjs'
import { VERSION } from '../textures/jar.js'

const FILE = new URL('does.json', import.meta.url)
/** The first protocol whose game has names (1.14), and that of the newest game, which the server speaks. */
const [FIRST, NEWEST] = [477, 779]

const own = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-does-'))
process.on('exit', () => fs.rmSync(own, { recursive: true, force: true }))
const compiled = [own, classes()]
execFileSync('javac', ['--release', '25', '-cp', compiled[1], '-d', own, fileURLToPath(new URL('Does.java', import.meta.url))], { stdio: ['ignore', 'pipe', 'pipe'] })
async function asked (version) {
  const { jars, names } = await clientOf(version)
  // A game writes its log where it runs.
  const folder = fs.mkdtempSync(path.join(own, 'game-'))
  const out = path.join(folder, 'does.json')
  try {
    await promisify(execFile)('java', [...BRIEF, '-Xmx1500m', '-cp', [...jars, ...compiled].join(path.delimiter), 'refract.Does', out, ...names ? [names] : []], { cwd: folder, maxBuffer: 1 << 26 })
    return JSON.parse(fs.readFileSync(out, 'utf8'))
  } catch (e) {
    throw new Error(`${version}: ${`${e.stderr ?? e}\n${e.stdout ?? ''}`.split('\n').filter(l => !/^WARNING|main ERROR/.test(l)).slice(0, 8).join('\n')}`)
  }
}

const games = [...CLIENTS.filter(c => c.protocols[0] >= FIRST && c.protocols[0] < NEWEST).map(({ version, protocols: [from] }) => ({ version, from })), { version: VERSION, from: NEWEST }]
const waiting = [...games]
const said = new Map()
await Promise.all([1, 2, 3].map(async () => { for (let game; (game = waiting.shift());) said.set(game.from, await asked(game.version)) }))

// Each block with what it does from which protocol on, and those together that are the same.
const names = [...new Set([...said.values()].flatMap(Object.keys))].sort()
const steps = name => games.map(({ from }) => [from, said.get(from)[name] ?? {}]).filter(([, does], i, all) => JSON.stringify(does) !== JSON.stringify(all[i - 1]?.[1] ?? {}))
const alike = [...Map.groupBy(names, name => JSON.stringify(steps(name)))]
const text = `{\n  "made": "by tools/blocks/does.mjs from Minecraft ${games[0].version} to ${VERSION}",\n  "does": [\n${alike.map(([does, blocks]) => `    { "blocks": ${JSON.stringify(blocks)}, "from": ${does} }`).join(',\n')}\n  ]\n}\n`
if (!process.argv.includes('--check')) fs.writeFileSync(FILE, text)
else if (!fs.existsSync(FILE) || fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') !== text) {
  console.error('tools/blocks/does.json is not what tools/blocks/does.mjs writes: run it')
  process.exitCode = 1
}
