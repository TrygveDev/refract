#!/usr/bin/env node
// What 26.4 calls each block, which states it has and what they tell apart, what older games called it, and what they have in the place of one they lack, for
// `engine/types/rules.calx`: up to 1.20.4 what a tool may break is a list of names.
//
//   node tools/blocks/names.mjs
//
// Writes engine/gen/blocks.calx out of the blocks of 26.4, data/registries/block.txt and the mappings. It needs no Minecraft. A test compares it with the file.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { PROTOCOLS } from '../../tests/harness/lib/versions.js'
import { load } from '../registries/lists.mjs'
import { blocks } from '../textures/data.js'
import { above, below } from '../textures/mappings.js'

/** Where it is written. */
export const FILE = new URL('../../engine/gen/blocks.calx', import.meta.url)

const all = [...blocks.values()].sort((a, b) => a.id - b.id)
all.forEach((b, i) => {
  if (b.id !== i) throw new Error(`no block ${i}`)
  if (b.minStateId !== (i ? all[i - 1].maxStateId + 1 : 0)) throw new Error(`the states of ${b.name} don't follow those of the block before it`)
})
const firsts = [...all.map(b => b.minStateId), all.at(-1).maxStateId + 1]
if (firsts.at(-1) > 0xffff) throw new Error('it no longer fits')

/** The versions whose items name blocks: before 1.13 a block has a number, and from 1.20.5 on again. */
const NAMING = [...load('block')].filter(([protocol]) => protocol >= 393 && protocol <= 765)

/** Which blocks have an older name: the last protocol with it, the block's number in 26.4 and that name. */
export const RENAMED = []
for (const [protocol, { list }] of NAMING) {
  const up = above(protocol, 'block')
  list.forEach((entry, id) => {
    const name = entry.split('[')[0]
    if (name === all[up[id]].name) return
    const row = RENAMED.find(([, block, older]) => block === up[id] && older === name)
    if (row) row[0] = protocol
    else RENAMED.push([protocol, up[id], name])
  })
}

/** The versions, the oldest first, up to the one that has all the blocks. */
const HAS_ALL = 778
export const VERSIONS = PROTOCOLS.filter(p => p <= HAS_ALL).sort((a, b) => a - b)
/** The first with a name for every block. The blocks of the older ones are numbers, here behind those of 26.4. */
const FLAT = VERSIONS.indexOf(393)

const blockOf = all.flatMap((b, i) => Array(b.maxStateId - b.minStateId + 1).fill(i))
/** By version and state of 26.4: the block that is there, by the tables of states. */
export const PLACED = VERSIONS.map((protocol, v) => {
  if (protocol === HAS_ALL) return blockOf
  const [down, up] = [below(protocol), above(protocol)]
  return down.map(state => v < FLAT ? all.length + (state >> 4) : blockOf[up[state]])
})

/**
 * What stands in the place of what: rows of a block, the first version that has it, and the rows of what is there one version before that.
 * A game shows a wool slab as a stone slab where it lies alone and as wool where two lie on each other, and the game before that has another stone slab,
 * which two of are a block of their own. So a row is for some states of a block, and the first ones are for all states of each.
 */
const found = []
const byKey = new Map()
function row (states, from) {
  const block = PLACED[from][states[0]]
  let v = from
  while (v > 0 && states.every(s => PLACED[v - 1][s] === block)) v--
  const next = v > 0 ? Map.groupBy(states, s => PLACED[v - 1][s]) : new Map()
  const to = [...next.values()].map(some => row(some, v - 1)).sort((a, b) => a - b)
  const key = `${block} ${v} ${to}`
  if (!byKey.has(key)) byKey.set(key, found.push({ block, since: VERSIONS[v], to }) - 1)
  return byKey.get(key)
}
const whole = all.map((b, i) => row(Array.from({ length: firsts[i + 1] - firsts[i] }, (_, n) => firsts[i] + n), VERSIONS.length - 1))
const order = [...whole, ...found.keys().filter(at => !whole.includes(at))]
if (new Set(order).size !== order.length) throw new Error('two blocks have one row')
export const ROWS = order.map(at => ({ ...found[at], to: found[at].to.map(n => order.indexOf(n)) }))
let end = 0
const ends = ROWS.map(r => (end += r.to.length))

/** The block of 26.4 that goes down to each of the numbers blocks had before 1.13, or air. */
export const NUMBERED = Array.from({ length: 256 }, (_, n) => above(VERSIONS[FLAT - 1], 'block')[n] ?? 0)

const valuesOf = p => p.type === 'bool' ? ['true', 'false'] : (p.values ?? Array.from({ length: p.num_values }, (_, i) => i)).map(String)
/** What the states of blocks tell apart: each property with what it can be, the one that changes from one state to the next last. Then by block which of these it is. */
export const KINDS = []
export const KIND = all.map(b => {
  const text = b.states.map(p => `${p.name}=${valuesOf(p)}`).join(';')
  if (!KINDS.includes(text)) KINDS.push(text)
  return KINDS.indexOf(text)
})
if (KINDS.length > 0xff) throw new Error('it no longer fits')

const rows = (list, each) => Array.from({ length: Math.ceil(list.length / each) }, (_, i) => `    ${list.slice(i * each, i * each + each).join(', ')},`).join('\n')

/** The whole file. */
export const SOURCE = `// GENERATED by tools/blocks/names.mjs from the blocks of 26.4. Do not edit: run it again.

/// The blocks of 26.4 by their numbers, for \`types.rules\`.
module gen.blocks

/// The first state of each block, and behind the last one how many states there are.
pub const FIRSTS: [u16; ${firsts.length}] = [
${rows(firsts, 20)}
]

/// What each block is called, without \`minecraft:\`.
pub const NAMES: [str; ${all.length}] = [
${rows(all.map(b => `"${b.name}"`), 6)}
]

/// The blocks that had another name in a game from 1.13 to 1.20.4: the last protocol with it, the block and that name.
pub const RENAMED: [(i32, i32, str); ${RENAMED.length}] = [
${rows(RENAMED.map(([last, block, name]) => `(${last}, ${block}, "${name}")`), 6)}
]

/// What older games have in the place of a block, row by row: the first protocol that has the block of this row. The first rows are for the
/// blocks themselves, by their numbers. A game that shows only some states of a newer block as this one has a row behind them.
pub const SINCE: [u16; ${ROWS.length}] = [
${rows(ROWS.map(r => r.since), 20)}
]

/// Where the rows of what is there in the version before that end in \`INSTEAD\`. They begin where those of the row before end.
pub const ENDS: [u16; ${ROWS.length}] = [
${rows(ends, 20)}
]

/// Those rows.
pub const INSTEAD: [u16; ${end}] = [
${rows(ROWS.flatMap(r => r.to), 20)}
]

/// Which block the rows behind the blocks' own are for. From ${all.length} on it is a number from before 1.13, ${all.length} more than that.
pub const PARTS: [u16; ${ROWS.length - all.length}] = [
${rows(ROWS.slice(all.length).map(r => r.block), 20)}
]

/// The block that goes down to each of the numbers from before 1.13, or air.
pub const NUMBERED: [u16; 256] = [
${rows(NUMBERED, 20)}
]

/// What the states of a block tell apart: its properties with what each can be. The last one changes from one state to the next.
pub const KINDS: [str; ${KINDS.length}] = [
${KINDS.map(text => `    "${text}",`).join('\n')}
]

/// Which of these each block is.
pub const KIND: [u8; ${KIND.length}] = [
${rows(KIND, 30)}
]
`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(FILE, SOURCE)
  console.log(`${all.length} blocks`)
}
