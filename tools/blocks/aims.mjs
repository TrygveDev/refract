#!/usr/bin/env node
// What a player of 1.8 points at, in whichever block of the server's, for `engine/in_the_way.calx`: when that game refuses to put a block down, it doesn't
// say where.
//
//   node tools/blocks/aims.mjs
//
// Writes engine/gen/aims.calx out of shapes.bin and what each block goes as with the texture pack. It needs no Minecraft. Run it again after a change to
// either: a test compares it with the file.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { blocks, states } from '../textures/data.js'
import { below } from '../textures/mappings.js'
import { shownOn } from '../textures/shown.js'
import { shapesOf } from './shapes.mjs'

/** Where it is written. */
export const FILE = new URL('../../engine/gen/aims.calx', import.meta.url)

const [CLIENT, SERVER] = [47, 779]
/** The grid the boxes are on, in parts of a sixteenth: grass begins a tenth of a block in. */
const FINE = 10

/** The blocks of 1.8 that a placed one takes the place of, by their number: tall grass, a dead bush and vines (`Block.isReplaceable`, 1.8.9 jar). */
const GIVES_WAY = [31, 32, 106]
/** Snow only with one layer, and of the tall plants grass and ferns, by their data. */
const [SNOW, TALL] = [78, 175]
const TALL_GRASS = [2, 3]

// What shapes.bin doesn't have as the player meets it, by the number of 1.8's block (read in the 1.8.9 jar).
/** Posts that reach to what is beside them, how wide each is, and those that are whole with nothing beside them (`BlockFence`, `BlockWall`, `BlockPane`). */
const POSTS = [{ of: [85, 113, 188, 189, 190, 191, 192], from: 6 }, { of: [139], from: 4, straight: 5 }, { of: [101, 102, 160], from: 7, alone: true }]
/** Torches, which get their box during the look (`BlockTorch.collisionRayTrace`), by the block's data. */
const TORCHES = [50, 75, 76]
const TORCH = { 1: [0, 3.2, 5.6, 4.8, 12.8, 10.4], 2: [11.2, 3.2, 5.6, 16, 12.8, 10.4], 3: [5.6, 3.2, 0, 10.4, 12.8, 4.8], 4: [5.6, 3.2, 11.2, 10.4, 12.8, 16] }
const STANDING = [6.4, 0, 6.4, 9.6, 9.6, 9.6]
/** Doors have it from both halves, and chests from the one beside them. These are as large on the server. */
const AS_THE_SERVER = [54, 64, 71, 146, 193, 194, 195, 196, 197]
/** A brewing stand has one of two, by what was asked for last. */
const EITHER = 117
/** The step of stairs that go up to the east, west, south and north, by the block's data, as its least and most along x and z. A look goes by that of straight ones round a corner too (`BlockStairs.collisionRayTrace`). */
const STEPS = [[8, 0, 16, 16], [0, 0, 8, 16], [0, 8, 16, 16], [0, 0, 16, 8]]
const UPSIDE_DOWN = 4

/** The box of a post that is joined to what lies where `props` says. */
function joined ({ from, straight, alone }, props) {
  const [north, south, west, east] = ['north', 'south', 'west', 'east'].map(side => !['false', 'none', undefined].includes(props[side]))
  if (alone && !north && !south && !west && !east) return [0, 0, 0, 16, 16, 16]
  const box = [west ? 0 : from, 0, north ? 0 : from, east ? 16 : 16 - from, 16, south ? 16 : 16 - from]
  if (straight && north && south && !west && !east) return [straight, 0, 0, 16 - straight, 13, 16]
  if (straight && west && east && !north && !south) return [0, 0, straight, 16, 13, 16 - straight]
  return box
}

const server = shapesOf(SERVER)
const [shapes, down, packed] = [shapesOf(CLIENT), below(CLIENT), shownOn(CLIENT)]
const dressed = new Map([...packed.looks, ...packed.real, ...packed.under])
/** Boxes by their number. */
const boxes = []
const numberOf = box => { const key = box.join(); const at = boxes.findIndex(b => b.join() === key); return at < 0 ? boxes.push(box) - 1 : at }
const fine = box => box.map(n => Math.round(n * FINE))
// One of two boxes has the number of the other, plus 1, at its end.
const written = ({ box, step }) => numberOf([...fine(box), step ? numberOf([...fine(step), 0]) + 1 : 0])

/** What the client aims at in state `id`: `through`, or { box, gives } and for stairs the box of their `step`, or null where that isn't known. */
export function aimOf (name, id, props) {
  const client = down[dressed.get(id) ?? id]
  const [block, data] = [client >> 4, client & 15]
  const aim = shapes[client]?.aim
  if (!aim || block === EITHER) return null
  if (!aim.length) return 'through'
  const is = (box, gives = false) => ({ box, gives })
  if (/_stairs$/.test(name)) {
    const [[x0, z0, x1, z1], over] = [STEPS[data & 3], data & UPSIDE_DOWN]
    return { ...is([0, over ? 8 : 0, 0, 16, over ? 16 : 8, 16]), step: [x0, over ? 0 : 8, z0, x1, over ? 8 : 16, z1] }
  }
  // The upper half has no kind of its own there.
  if (block === TALL) return is([0, 0, 0, 16, 16, 16], TALL_GRASS.includes(data) || (props.half === 'upper' && /^(tall_grass|large_fern)$/.test(name)))
  if (TORCHES.includes(block)) return is(TORCH[data] ?? STANDING)
  const post = POSTS.find(p => p.of.includes(block))
  if (post) return is(joined(post, props))
  if (AS_THE_SERVER.includes(block) && server[id].aim.length === 1) return is(server[id].aim[0])
  return aim.length === 1 ? is(aim[0], GIVES_WAY.includes(block) || (block === SNOW && data === 0)) : null
}

/** Set in a run of a whole block that is as an earlier one: the rest is the number of that one's first run. */
const LIKE = 0x8000
const runs = []
const firsts = new Map()
for (const [name, block] of blocks) {
  const its = [...states(block)].map(([id, props]) => {
    const aim = aimOf(name, id, props)
    const says = !aim ? 0 : aim === 'through' ? 1 : 2 + written(aim) * 2 + (aim.gives ? 1 : 0)
    return { first: id, says }
  })
  const key = its.map(r => r.says).join()
  const several = its.some(r => r.says !== its[0].says)
  if (firsts.has(key)) {
    runs.push({ first: its[0].first, says: LIKE + firsts.get(key) })
    continue
  }
  if (several) firsts.set(key, runs.length)
  for (const [i, run] of its.entries()) if (runs.at(-1)?.says !== run.says || (several && i === 0)) runs.push(run)
}
if (runs.length > LIKE || boxes.length * 2 + 2 > LIKE || runs.at(-1).first > 0xffff) throw new Error('it no longer fits')

/** The whole file. */
export const SOURCE = `// GENERATED by tools/blocks/aims.mjs from tools/blocks/shapes.bin and the mappings. Do not edit: run it again.

/// What a player of 1.8 with the texture pack aims at in each block of 26.4, for \`in_the_way\`.
module gen.aims

/// Runs of block states in order: the first times 65536, and 0 for what isn't known, 1 for what one aims through, and else 2 and twice the number of the box in
/// \`BOXES\`, and 1 more if a placed block takes the place of this one. From 32768 on it is a block that is as an earlier one, whose first run has the number that is left.
pub const AIMS: [u32; ${runs.length}] = [
${Array.from({ length: Math.ceil(runs.length / 12) }, (_, i) => `    ${runs.slice(i * 12, i * 12 + 12).map(r => r.first * 65536 + r.says).join(', ')},`).join('\n')}
]

/// Boxes in ${16 * FINE}ths of a block: the least x, y and z, the most, and for the lower half of stairs the number of the box of their step, from 1 on.
pub const BOXES: [[i32; 7]; ${boxes.length}] = [
${boxes.map(b => `    [${b.join(', ')}],`).join('\n')}
]
`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(FILE, SOURCE)
  console.log(`${runs.length} runs, ${boxes.length} boxes`)
}
