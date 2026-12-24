// How each block acts in an older client's hands: what the player bumps into, what they aim at, and what breaks too soon.
//
// All of it from tables in the repository, so it needs neither Minecraft nor a built Refract: the shapes of every version's
// blocks (`tools/blocks/shapes.mjs`), what each block state goes as, and what the pack shows it as.
import fs from 'node:fs'
import path from 'node:path'
import { blocks, states } from '../../../tools/textures/data.js'
import { above, below } from '../../../tools/textures/mappings.js'
import { shownOn } from '../../../tools/textures/shown.js'
import { DERIVED, outside } from '../../../tools/blocks/table.mjs'
import { shapesOf } from '../../../tools/blocks/shapes.mjs'
import { digTable } from './dig-table.js'
import { repoRoot } from './paths.js'

/** What can differ, in the order the page has it. */
export const ACTS = ['touch', 'open', 'closed', 'form', 'outline']

/** The stones with a silverfish in them that some clients get as the plain stone, from the engine (`sent_as`). */
function sentAs (protocol) {
  const text = fs.readFileSync(path.join(repoRoot(), 'engine/textures/alike.calx'), 'utf8')
  const [, first, last] = text.match(/if protocol < (\d+) or protocol > (\d+) \{/)?.map(Number) ?? []
  const stones = [...text.matchAll(/^ {4}\((\d+), (\d+), (\d+)\),/gm)].map(m => m.slice(1).map(Number))
  if (!last || !stones.length) throw new Error('engine/textures/alike.calx is no longer written the way this reads it')
  return protocol < first || protocol > last ? [] : stones.flatMap(([from, to, count]) => Array.from({ length: count }, (_, i) => [from + i, to + i]))
}

const packs = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools/textures/made.json'), 'utf8')).packs
/** Whether the pack for `protocol` shows blocks, and not items alone. */
const hasBlocks = protocol => packs.some(p => p.blocks && p.protocols.includes(protocol))

/** Whether a whole pixel of the boxes `a` lies in none of `b`: half a one is nothing a player hits or stands on. */
function sticksOut (a, b) {
  const parts = outside(a, b)
  if (parts.some(p => p[3] - p[0] >= 1 && p[4] - p[1] >= 1 && p[5] - p[2] >= 1)) return true
  // `outside` cuts along every edge, so a pixel can lie across several parts. The first that fits begins at a corner of theirs.
  const [X, Y, Z] = [0, 1, 2].map(k => [...new Set(parts.map(p => p[k]))])
  return X.some(x => Y.some(y => Z.some(z => !outside([[x, y, z, x + 1, y + 1, z + 1]], parts).length)))
}
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b) || (!sticksOut(a, b) && !sticksOut(b, a))
const known = new Map()
/** What differs between the server's kind of state and the client's. Few pairs of kinds make up all states. */
function differs (ours, theirs) {
  if (ours === theirs) return []
  if (!known.has(ours)) known.set(ours, new Map())
  const mine = known.get(ours)
  if (!mine.has(theirs)) {
    mine.set(theirs, [
      !same(ours.hit, theirs.hit) && (!theirs.hit.length ? 'open' : !ours.hit.length ? 'closed' : 'form'),
      !same(ours.aim, theirs.aim) && 'outline'
    ].filter(Boolean))
  }
  return mine.get(theirs)
}

/** What the server needs longer for than so many ticks the engine keeps until then (`SHORT` in `engine/dig_speed.calx`). */
const KEPT_FROM = 10
let quick
/** The states of 26.4.1 a player digs by hand in so few ticks that a game may break them at one click. */
function brief () {
  quick ??= new Set([...digTable().get(779)].flatMap(({ hardness, needsTool }, id) => hardness > 0 && hardness * (needsTool ? 100 : 30) <= KEPT_FROM + 0.01 ? [id] : []))
  return quick
}

/** The states of 26.4.1 a client of `protocol` is shown as another one: with the pack, if the version gets one without asking for it. */
function shownInstead (protocol, pack) {
  const shown = pack && hasBlocks(protocol) ? shownOn(protocol) : { looks: [], real: [], under: [] }
  // Nobody bumps into a block or digs one that is too far for a coat, so what lies under that is what counts.
  return new Map([...sentAs(protocol), ...shown.looks, ...shown.real, ...shown.under])
}

/**
 * The blocks that act otherwise on `protocol`, by name, each with what differs in any of its states: `touch` (breaks at one click,
 * and the server needs a moment), `open` (solid, and the client walks in), `closed` (the other way round), `form` (another shape to bump into) and `outline`
 * (another shape to aim at).
 */
export function actsOtherwise (protocol, pack = protocol > 47) {
  const [server, theirs, down] = [shapesOf(779), shapesOf(protocol), below(protocol)]
  const as = shownInstead(protocol, pack)
  const out = new Map()
  for (const block of blocks.values()) {
    const found = new Set()
    for (const [id, props] of states(block)) {
      if (protocol < 393 && DERIVED({ block, props })) continue
      const kind = theirs[down[as.get(id) ?? id]]
      if (!kind || !server[id]) throw new Error(`Protocol ${protocol} has no shape for ${block.name}`)
      // Nobody can click what there is nothing of to aim at, such as air.
      if (kind.touch && kind.aim.length && brief().has(id)) found.add('touch')
      for (const what of differs(server[id], kind)) {
        // Before 1.13 the one state of a wall that isn't left out has no post and no sides, which nobody can build. That a wall
        // has another outline is so on 1.13 too, where every state is compared.
        if (what === 'outline' || protocol >= 393 || !block.name.endsWith('_wall')) found.add(what)
      }
    }
    if (found.size) out.set(block.name, ACTS.filter(a => found.has(a)))
  }
  return out
}

/**
 * The blocks a player of 26.4.1 can aim at and one of `protocol` can't, in half of their states or more: they go as water, or are fire, which the older
 * game's crosshair passes. So nobody there can break one by hand. Each has the mark `outline` as well.
 */
export function outOfReach (protocol, pack = protocol > 47) {
  const [server, theirs, down, as] = [shapesOf(779), shapesOf(protocol), below(protocol), shownInstead(protocol, pack)]
  return [...blocks.values()].filter(block => {
    const all = [...states(block)]
    return all.filter(([id]) => server[id].aim.length && !theirs[down[as.get(id) ?? id]].aim.length).length * 2 >= all.length
  }).map(b => b.name)
}

const inOrder = [...blocks.values()].sort((a, b) => a.minStateId - b.minStateId)
/** The name of the block that has the state `id` of 26.4.1. */
const nameOf = id => inOrder.find(b => id <= b.maxStateId).name

/** As which block a client of `protocol` has `name` in most of its states, and just `name` if its game knows the block. */
export function goesAs (protocol, name, pack = protocol > 47) {
  const [down, up, as] = [below(protocol), above(protocol), shownInstead(protocol, pack)]
  const count = new Map()
  for (const [id] of states(blocks.get(name))) {
    if (up[down[id]] === id) return name
    const is = nameOf(up[down[as.get(id) ?? id]])
    count.set(is, (count.get(is) ?? 0) + 1)
  }
  return [...count].sort((a, b) => b[1] - a[1])[0][0]
}
