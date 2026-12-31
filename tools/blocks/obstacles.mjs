#!/usr/bin/env node
// Which blocks the server has more of to bump into than some older client, for `engine/steps/s777_778/obstacles.calx`:
// a lantern, say, which 1.13.2 is shown as a torch and walks through. And which it breaks at the first hit while the client needs longer.
//
//   node tools/blocks/obstacles.mjs
//
// Writes engine/gen/obstacles.calx out of shapes.bin and what each block goes as, by the mappings and `sent_as` of the engine, with
// the texture pack and without. It needs no Minecraft. Run it again after a change to any of these: a test compares it with the file.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { sentAs } from '../../tests/harness/lib/block-acts.js'
import { digTable } from '../../tests/harness/lib/dig-table.js'
import { PROTOCOLS } from '../../tests/harness/lib/versions.js'
import { blocks, stateOf, states } from '../textures/data.js'
import { below } from '../textures/mappings.js'
import { shownOn } from '../textures/shown.js'
import { shapesOf } from './shapes.mjs'
import { outside } from './boxes.mjs'
import { DERIVED } from './table.mjs'

/** The server's protocol, and the newest that the step isn't for. */
const [SERVER, ALIKE] = [779, 778]
/**
 * How far a block can stand from the middle of its place, in sixteenths (`getMaxHorizontalOffset`, 26.4.1 jar). The shapes
 * were read at 0 0, where each stands as far to the north-west as it can.
 */
const LEANS = { bamboo: 4, pointed_dripstone: 2, sulfur_spike: 2 }

/**
 * Blocks that are solid only to who stands on them (`ScaffoldingBlock.getCollisionShape`, 26.4.1 jar), and were read as if
 * somebody did. A player walks into one and climbs it.
 */
const FROM_ABOVE = new Set(['scaffolding'])

/**
 * Breaks at the first hit too, and isn't told of: a forest of pale oaks has so many of these that remembering where each hangs costs more than its crumbs are worth. Only 1.21.2 and 1.21.3 are slower with it, by a
 * tenth of a second. So it is with the vines of the Nether and of caves and with what grows under water, for which only games before this protocol need longer.
 */
const TOO_MANY = 'pale_hanging_moss'
const NEW = 754

/** Where it is written. */
export const FILE = new URL('../../engine/gen/obstacles.calx', import.meta.url)

const server = shapesOf(SERVER)
/** Whether the server's shape has a part the client's lacks. The same two come again and again. */
const asked = new Map()
function less (ours, theirs) {
  if (!asked.has(ours)) asked.set(ours, new Map())
  const known = asked.get(ours)
  if (!known.has(theirs)) known.set(theirs, outside(ours.hit, theirs.hit).length > 0)
  return known.get(theirs)
}

/** By state, the newest client that has less of it, and by block the newest that needs more than a hit for any of its states. */
const until = new Map()
const soft = new Map()
const digs = digTable()
/** How each state is dug on `protocol`. One that isn't in the table has the blocks of the next. */
const dugOn = protocol => digs.get(Math.min(...[...digs.keys()].filter(p => p >= protocol)))
for (const protocol of PROTOCOLS.filter(p => p < ALIKE)) {
  const [theirs, dug, down, packed] = [shapesOf(protocol), dugOn(protocol), below(protocol), shownOn(protocol)]
  const alike = new Map(sentAs(protocol))
  const dressed = new Map([...packed.looks, ...packed.real, ...packed.under])
  for (const [name, block] of blocks) {
    if (FROM_ABOVE.has(name)) continue
    for (const [id, props] of states(block)) {
      // Before 1.13 the client works these out from the blocks around.
      if (protocol < 393 && DERIVED({ block, props })) continue
      const lacks = as => less(server[id], theirs[down[as]])
      if (lacks(alike.get(id) ?? id) || (dressed.has(id) && lacks(dressed.get(id)))) until.set(id, protocol)
      const slower = as => dug[down[as]].hardness > 0
      if (dugOn(SERVER)[id].hardness === 0 && name !== TOO_MANY && (slower(alike.get(id) ?? id) || (dressed.has(id) && slower(dressed.get(id))))) soft.set(name, protocol)
    }
  }
}

const shapes = []
const numbers = new Map()
/** The number of a shape, in 64ths of a block, as it stands in the middle. */
function shape (hit, lean) {
  const boxes = hit.map(b => b.map((v, i) => Math.round((v + (i % 3 === 1 ? 0 : lean)) * 4)))
  const key = JSON.stringify([lean, boxes])
  if (!numbers.has(key)) numbers.set(key, shapes.push({ lean: lean * 4, boxes }) - 1)
  return numbers.get(key)
}

const runs = []
for (const [id, protocol] of [...until].sort((a, b) => a[0] - b[0])) {
  const [name] = stateOf(id)
  const kind = shape(server[id].hit, LEANS[name] ?? 0)
  const last = runs.at(-1)
  if (last && last.first + last.count === id && last.shape === kind && last.protocol === protocol) last.count++
  else runs.push({ first: id, count: 1, shape: kind, protocol, name })
}
/** A bit for each state, so that all others, nearly every one there is, are told apart without a search. */
const marks = Array.from({ length: Math.ceil(server.length / 64) }, () => 0n)
for (const id of until.keys()) marks[id >> 6] |= 1n << BigInt(id & 63)
if (shapes.length > 255) throw new Error(`${shapes.length} shapes don't fit a byte`)

// The young and the grown shelf mushrooms apart, as only the grown ones go as a head (`steps.s777_778.heads`).
const AGES = { shelf_mushroom: 2 }
const softs = [...soft].filter(([, protocol]) => protocol >= NEW).flatMap(([name, protocol]) => {
  const { minStateId: first, maxStateId: last } = blocks.get(name)
  const [ages, count] = [AGES[name] ?? 1, (last - first + 1) / (AGES[name] ?? 1)]
  return Array.from({ length: ages }, (_, age) => ({ name, first: first + age * count, count, protocol }))
}).sort((a, b) => a.first - b.first)
if (softs.length > 15) throw new Error(`${softs.length} kinds don't fit four bits`)

const firsts = []
const boxes = shapes.flatMap(s => { firsts.push(firsts.length ? firsts.at(-1) + shapes[firsts.length - 1].boxes.length : 0); return s.boxes })
/** The whole file. */
export const SOURCE = `// GENERATED by tools/blocks/obstacles.mjs from tools/blocks/shapes.bin and the mappings. Do not edit: run it again.

/// The block states (26.4) the server has more of to bump into than some older client, and the blocks it breaks sooner, for \`steps.s777_778.obstacles\`.
module gen.obstacles

/// A bit for each state, 64 to a number and the lowest first: whether it is in one of the runs.
pub const MARKED: [u64; ${marks.length}] = [
${Array.from({ length: Math.ceil(marks.length / 8) }, (_, i) => `    ${marks.slice(i * 8, i * 8 + 8).map(m => m ? `0x${m.toString(16)}` : '0').join(', ')},`).join('\n')}
]

/// Runs of states in order: the first, how many, the number of their shape, and the newest protocol that has less of them.
pub const OBSTACLES: [(i32, i32, i32, i32); ${runs.length}] = [
${runs.map((r, i) => `    (${r.first}, ${r.count}, ${r.shape}, ${r.protocol}),${r.name === runs[i - 1]?.name ? '' : ` // ${r.name}`}`).join('\n')}
]

/// The blocks the server breaks at the first hit and some older client doesn't: the first state, how many, and the newest such protocol.
pub const SOFT: [(i32, i32, i32); ${softs.length}] = [
${softs.map(s => `    (${s.first}, ${s.count}, ${s.protocol}), // ${s.name}`).join('\n')}
]

/// Each shape: its first box in \`BOXES\`, how many it has, and how far it can stand from the middle of its place, in 64ths of a block.
pub const SHAPES: [(i32, i32, i32); ${shapes.length}] = [
${shapes.map((s, i) => `    (${firsts[i]}, ${s.boxes.length}, ${s.lean}),`).join('\n')}
]

/// Boxes in 64ths of a block: the least x, y and z, and the most.
pub const BOXES: [[i32; 6]; ${boxes.length}] = [
${boxes.map(b => `    [${b.join(', ')}],`).join('\n')}
]
`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(FILE, SOURCE)
  console.log(`${until.size} states in ${runs.length} runs, ${shapes.length} shapes, ${boxes.length} boxes`)
}
