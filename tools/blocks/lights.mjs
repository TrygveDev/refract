#!/usr/bin/env node
// Which blocks some older client takes to give another light than the server has, for `engine/steps/s777_778/lights.calx`: a candle, say,
// which 1.16.5 is shown as a torch.
//
//   node tools/blocks/lights.mjs                      # engine/gen/lights.calx, out of lights.bin and what each block goes as
//   node tools/blocks/lights.mjs <facts folder>...    # lights.bin before that, out of the facts of the games themselves (README.md)
//
// The first needs no Minecraft. Run it again after a change of the mappings or the packs: a test compares it with the file.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { PROTOCOLS } from '../../tests/harness/lib/versions.js'
import { CLIENTS } from '../textures/clients.js'
import { blocks, states } from '../textures/data.js'
import { above, below } from '../textures/mappings.js'
import { shownOn } from '../textures/shown.js'
import { shapesOf } from './shapes.mjs'

/** The server's protocol, and the newest that the step isn't for. */
const [SERVER, ALIKE] = [779, 778]
/** The first whose game says what light a state gives. The older ones have none of the blocks whose light has changed up to then. */
const TELLS = 498
/** The last that has light only with its chunks (1.13.2). It turns up again by itself what it takes for a lamp, so only what it takes for dark can be mended. */
const WITH_CHUNKS = 404
/** A step of light more or less is nothing a player sees. */
const SEEN = 2
/** So much more is worth sending chunks for, again and again: a candle or a lightning rod that shines like a torch, but not a torch of the soul. */
const GLARING = 6
/** The Nether has them by the hundred, and only 1.9 without the pack takes them for lamps. */
const TOO_MANY = ['magma_block']

const BIN = new URL('lights.bin', import.meta.url)
/** Where it is written. */
export const FILE = new URL('../../engine/gen/lights.calx', import.meta.url)

let read
/** For `protocol` what light each block state gives, from 0 to 15. */
export function lightsOf (protocol) {
  read ??= JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(BIN)))
  if (protocol < TELLS) {
    const [up, down, then] = [above(protocol), below(TELLS), lightsOf(TELLS)]
    return up.map(state => then[down[state]])
  }
  const [, runs] = read.find(([p]) => p >= protocol)
  return runs.flatMap(([light, count]) => Array(count).fill(light))
}

/** The light of every state in the facts of `version`, as runs of [light, how many states]. */
function facts (folders, version) {
  const file = folders.map(f => path.join(f, `${version}.json`)).find(f => fs.existsSync(f))
  if (!file) throw new Error(`No facts of ${version}`)
  const runs = []
  let next = 0
  for (const b of Object.values(JSON.parse(fs.readFileSync(file, 'utf8')).blocks).sort((a, b) => a.first - b.first)) {
    if (b.first !== next) throw new Error(`${version}: no block at state ${next}`)
    for (const [count, [, , light]] of b.states) {
      next += count
      if (runs.at(-1)?.[0] === light) runs.at(-1)[1] += count
      else runs.push([light, count])
    }
  }
  return runs
}

/** The states nothing shines through. Two slabs in one place are among them, as stone is, but a spawner isn't. */
function opaque () {
  const shapes = shapesOf(SERVER)
  return new Set([...blocks.values()].filter(b => !b.transparent).flatMap(b => [...states(b)].map(([id]) => id)).filter(id => JSON.stringify(shapes[id].hit) === '[[0,0,0,16,16,16]]'))
}

/** By state: the first and the last of `protocols` that have another light for it, or with `dark` none for one that has, and how many blocks away that shows. */
function differing (protocols, dark) {
  const out = new Map()
  const server = lightsOf(SERVER)
  const solid = opaque()
  for (const protocol of protocols) {
    const [theirs, down, up, packed] = [lightsOf(protocol), below(protocol), above(protocol), shownOn(protocol)]
    for (const dressed of [new Map(), new Map([...packed.looks, ...packed.real, ...packed.under])]) {
      for (const block of blocks.values()) {
        const all = [...states(block)].map(([id]) => ({ id, ours: server[id], shown: down[dressed.get(id) ?? id] }))
        // A client that is shown something as bright as before doesn't look at the light again, so it is off by what it was before.
        const [most, least] = [new Map(), new Map()]
        for (const { ours, shown } of all) {
          const light = theirs[shown] ?? 0
          most.set(light, Math.max(ours, most.get(light) ?? 0))
          least.set(light, Math.min(ours, least.get(light) ?? 15))
        }
        // What is dark to both, such as a candle that is put down, needs none: the glow of what was there before goes with that (`staying`).
        const alone = all.every(({ ours, shown }) => (theirs[shown] ?? 0) || !ours || !solid.has(up[shown]))
        for (const { id, ours, shown } of all) {
          const light = theirs[shown] ?? 0
          if (alone && !ours && !light) continue
          const [high, low] = [Math.max(light, most.get(light)), Math.min(light, least.get(light))]
          const wrong = dark ? most.get(light) - light : high - low
          if (wrong >= SEEN) out.set(id, { since: out.get(id)?.since ?? protocol, until: protocol, reach: Math.max(high - 1, out.get(id)?.reach ?? 0) })
        }
      }
    }
  }
  return out
}

/** By state, as `differing`: those the client has as a lamp until their coat is there, and then as something dark (`packed.under`). */
function goingOut (protocols) {
  const out = new Map()
  const server = lightsOf(SERVER)
  for (const protocol of protocols) {
    const [theirs, down] = [lightsOf(protocol), below(protocol)]
    for (const [id, under] of shownOn(protocol).under) {
      const lost = Math.min(server[id], theirs[down[id]] ?? 0) - (theirs[down[under]] ?? 0)
      if (lost >= SEEN) out.set(id, { since: out.get(id)?.since ?? protocol, until: protocol, reach: server[id] - 1 })
    }
  }
  return out
}

/**
 * By state, as `differing`: those the client has as something that is dark and lets light through. When one goes, neither changes for the client, so it doesn't look at the light there again
 * (`World.setBlockState`, 1.12.2 jar), and the glow stays.
 */
function staying (protocols) {
  const out = new Map()
  const server = lightsOf(SERVER)
  const solid = opaque()
  for (const protocol of protocols) {
    const [theirs, down, up, packed] = [lightsOf(protocol), below(protocol), above(protocol), shownOn(protocol)]
    for (const dressed of [new Map(), new Map([...packed.looks, ...packed.real, ...packed.under])]) {
      for (const [id, light] of server.entries()) {
        const shown = down[dressed.get(id) ?? id]
        if (light - (theirs[shown] ?? 0) >= SEEN && !solid.has(up[shown])) out.set(id, { since: out.get(id)?.since ?? protocol, until: protocol, reach: light - 1 })
      }
    }
  }
  return out
}

/** By state, as `differing`: those the client has as a lamp, and the server as something far darker. */
function glaring (protocols) {
  const out = new Map()
  const server = lightsOf(SERVER)
  const left = new Set(TOO_MANY.flatMap(name => [...states(blocks.get(name))].map(([id]) => id)))
  for (const protocol of protocols) {
    const [theirs, down, packed] = [lightsOf(protocol), below(protocol), shownOn(protocol)]
    for (const dressed of [new Map(), new Map([...packed.looks, ...packed.real, ...packed.under])]) {
      for (const [id, light] of server.entries()) {
        const shown = theirs[down[dressed.get(id) ?? id]] ?? 0
        if (shown - light >= GLARING && !left.has(id)) out.set(id, { since: out.get(id)?.since ?? protocol, until: protocol, reach: shown - 1 })
      }
    }
  }
  return out
}

/** By state, as `differing`: all that shine. */
function shining (protocols) {
  return new Map([...lightsOf(SERVER).entries()].filter(([, light]) => light >= SEEN).map(([id, light]) => [id, { since: protocols[0], until: protocols.at(-1), reach: light - 1 }]))
}

function runsOf (found) {
  const runs = []
  for (const [id, one] of [...found].sort((a, b) => a[0] - b[0])) {
    const last = runs.at(-1)
    if (last && last.first + last.count === id && ['since', 'until', 'reach'].every(k => last[k] === one[k])) last.count++
    else runs.push({ first: id, count: 1, ...one })
  }
  return runs
}

/** The whole file. */
export function source () {
  const all = PROTOCOLS.filter(p => p < ALIKE)
  const old = all.filter(p => p <= WITH_CHUNKS)
  const tables = [
    ['DARK', differing(old, true), 'For clients up to 1.13.2, only of blocks they take for dark'],
    ['LIGHTS', differing(all.filter(p => p > WITH_CHUNKS), false), 'For clients from 1.14 on'],
    ['OUT', goingOut(all), 'Blocks that go from a lamp to something dark when their coat comes'],
    ['STAYS', staying(all), 'Blocks whose glow stays when they go'],
    ['GLARES', glaring(old), 'For clients up to 1.13.2, of blocks they take for a lamp'],
    ['LAMPS', shining(old), 'For clients up to 1.13.2, of all blocks that shine']
  ]
  const marks = Array.from({ length: Math.ceil(lightsOf(SERVER).length / 64) }, () => 0n)
  for (const [, found] of tables) for (const id of found.keys()) marks[id >> 6] |= 1n << BigInt(id & 63)
  const rows = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => `    ${list.slice(i * n, i * n + n).join(', ')},`).join('\n')
  return `// GENERATED by tools/blocks/lights.mjs from tools/blocks/lights.bin and the mappings. Do not edit: run it again.

/// The block states (26.4) some older client takes to give another light, for \`steps.s777_778.lights\`.
module gen.lights

/// A bit for each state, 64 to a number and the lowest first: whether it is in one of the runs.
pub const MARKED: [u64; ${marks.length}] = [
${rows(marks.map(m => m ? `0x${m.toString(16)}` : '0'), 8)}
]
${tables.map(([name, found, whose]) => [name, runsOf(found), whose]).map(([name, runs, whose]) => `
/// ${whose}, runs of states: the first, how many there are, the oldest and the newest client that this is so for, and how many blocks away their light shows at most.
pub const ${name}: [(i32, i32, i32, i32, i32); ${runs.length}] = [
${rows(runs.map(r => `(${r.first}, ${r.count}, ${r.since}, ${r.until}, ${r.reach})`), 6)}
]
`).join('')}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folders = process.argv.slice(2)
  if (folders.length) {
    const sets = [...CLIENTS.filter(c => c.protocols.at(-1) >= TELLS).map(c => [c.protocols.at(-1), facts(folders, c.version)]), [SERVER, facts(folders, '26.4.1')]]
    const packed = zlib.brotliCompressSync(JSON.stringify(sets), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } })
    fs.writeFileSync(BIN, packed)
    console.log(`${sets.length} versions, ${packed.length} bytes`)
  }
  fs.writeFileSync(FILE, source())
}
