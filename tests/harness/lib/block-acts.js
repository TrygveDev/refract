// How each block acts in an older client's hands: what the player bumps into, what they aim at, and what breaks too soon.
//
// All of it from tables in the repository, so it needs neither Minecraft nor a built Refract: the shapes of every version's
// blocks (`tools/blocks/shapes.mjs`), what each block state goes as, and what the pack shows it as.
import fs from 'node:fs'
import path from 'node:path'
import { blocks, states } from '../../../tools/textures/data.js'
import { above, below } from '../../../tools/textures/mappings.js'
import { shownOn } from '../../../tools/textures/shown.js'
import { alike } from '../../../tools/blocks/boxes.mjs'
import { DERIVED } from '../../../tools/blocks/table.mjs'
import { shapesOf } from '../../../tools/blocks/shapes.mjs'
import { digTable } from './dig-table.js'
import { repoRoot } from './paths.js'

/** What can differ, in the order the page has it. */
export const ACTS = ['touch', 'open', 'closed', 'form', 'outline']

/** What some clients get as another block than the mappings say, from the engine (`sent_as`): pairs of states, the real one first. */
export function sentAs (protocol) {
  const text = fs.readFileSync(path.join(repoRoot(), 'engine/textures/alike.calx'), 'utf8')
  const [stoned, chained, spiked] = [...text.matchAll(/if protocol >= (\d+) and protocol <= (\d+) \{/g)].map(([, first, last]) => protocol >= first && protocol <= last)
  const stones = [...text.matchAll(/^ {4}\((\d+), (\d+), (\d+)\),/gm)].map(m => m.slice(1).map(Number))
  const spikes = [...text.matchAll(/^ {4}\((\d+), (\d+), (\d+), (\d+)\),/gm)].map(m => m.slice(1).map(Number))
  const [chain, chains] = ['CHAIN', 'CHAINS'].map(name => Number(text.match(new RegExp(`^const ${name}: i32 = (\\d+)$`, 'm'))?.[1]))
  const bars = text.match(/^const BARS: \[i32; 6\] = \[(.+)\]$/m)?.[1].split(', ').map(Number)
  if (spiked === undefined || !stones.length || !spikes.length || !chain || !chains || !bars) throw new Error('engine/textures/alike.calx is no longer written the way this reads it')
  return [
    ...stoned ? stones.flatMap(([from, to, count]) => Array.from({ length: count }, (_, i) => [from + i, to + i])) : [],
    ...chained ? Array.from({ length: chains * 6 }, (_, i) => [chain + i, bars[i % 6]]) : [],
    ...spiked ? spikes.flatMap(([first, count, ...walls]) => Array.from({ length: count }, (_, i) => [first + i, walls[i % 2]])) : []
  ]
}

const packs = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools/textures/made.json'), 'utf8')).packs
/** Whether the pack for `protocol` shows blocks, and not items alone. */
const hasBlocks = protocol => packs.some(p => p.blocks && p.protocols.includes(protocol))

const known = new Map()
/** What differs between the server's kind of state and the client's. Few pairs of kinds make up all states. */
function differs (ours, theirs) {
  if (ours === theirs) return []
  if (!known.has(ours)) known.set(ours, new Map())
  const mine = known.get(ours)
  if (!mine.has(theirs)) {
    mine.set(theirs, [
      !alike(ours.hit, theirs.hit) && (!theirs.hit.length ? 'open' : !ours.hit.length ? 'closed' : 'form'),
      !alike(ours.aim, theirs.aim) && 'outline'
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

/** The states of `block` that count on `protocol`. What a game works out by itself from the blocks around is left out. */
function * counted (block, protocol) {
  for (const [id, props] of states(block)) {
    if (protocol < 393 && DERIVED({ block, props })) continue
    // From 1.9 to 1.12.2 the game sees for itself that a gate is between walls, and lowers it. 1.8 lowers none.
    if (protocol >= 107 && protocol < 393 && props.in_wall === 'true') continue
    yield id
  }
}

/** What of `differs` counts for `block`. */
function unlike (block, protocol, ours, theirs) {
  // Before 1.13 the one state of a wall that isn't left out has no post and no sides, which nobody can build. That a wall
  // has another outline is so on 1.13 too, where every state is compared.
  return differs(ours, theirs).filter(what => what === 'outline' || protocol >= 393 || !block.name.endsWith('_wall'))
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
    for (const id of counted(block, protocol)) {
      const kind = theirs[down[as.get(id) ?? id]]
      if (!kind || !server[id]) throw new Error(`Protocol ${protocol} has no shape for ${block.name}`)
      // Nobody can click what there is nothing of to aim at, such as air.
      if (kind.touch && kind.aim.length && brief().has(id)) found.add('touch')
      for (const what of unlike(block, protocol, server[id], kind)) found.add(what)
    }
    if (found.size) out.set(block.name, ACTS.filter(a => found.has(a)))
  }
  return out
}

/** Each of the shapes the states of the block `name` have in 26.4.1. */
function shapesTo (name, protocol) {
  const server = shapesOf(779)
  return [...new Set([...counted(blocks.get(name), protocol)].map(id => server[id]))]
}

const grids = new WeakMap()
/** For the 4,096 pixels of a block, as bits: which of them one of `boxes` fills whole, and which any of them touches. */
function grid (boxes) {
  if (grids.has(boxes)) return grids.get(boxes)
  const [whole, touched] = [new Uint32Array(128), new Uint32Array(128)]
  const mark = (bits, from, to) => {
    const [[x0, y0, z0], [x1, y1, z1]] = [from.map(n => Math.max(n, 0)), to.map(n => Math.min(n, 16))]
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) bits[x * 8 + (y >> 1)] |= 1 << ((y & 1) * 16 + z)
  }
  for (const box of boxes) {
    const [from, to] = [box.slice(0, 3), box.slice(3)]
    mark(whole, from.map(Math.ceil), to.map(Math.floor))
    mark(touched, from.map(Math.floor), to.map(Math.ceil))
  }
  const made = { whole, touched }
  grids.set(boxes, made)
  return made
}

/** Whether a pixel is all of the one and nothing of the other, so that they aren't `alike`. That is seen at once, and settles nearly every pair that isn't. */
function apart (a, b) {
  const [one, other] = [grid(a), grid(b)]
  return one.whole.some((bits, i) => bits & ~other.touched[i] || other.whole[i] & ~one.touched[i])
}

/** Whether a state of the older game with the form `theirs` acts as one of the block `name` that has the form `ours`, but for breaking at a click. */
const fits = (name, protocol, ours, theirs) => !apart(ours.aim, theirs.aim) && !unlike(blocks.get(name), protocol, ours, theirs).length

/**
 * What the blocks of `protocol` have in the way of the form the block `name` of 26.4.1 has: for each of its shapes, in the order of its states, the older
 * game's states that are the same to bump into and to aim at, whatever they look like or are used for.
 */
export function formsFor (protocol, name) {
  const theirs = shapesOf(protocol)
  const kinds = [...new Set(theirs)].filter(Boolean) // the states share them
  return shapesTo(name, protocol).map(ours => {
    const same = new Set(kinds.filter(kind => fits(name, protocol, ours, kind)))
    return [...theirs.keys()].filter(id => same.has(theirs[id]))
  })
}

/**
 * Those of `names` that can't act as they do in 26.4.1 on `protocol`, because its game has no block of the form of one of their states. A game works out
 * what is bumped into and aimed at by the block it is shown, and nothing else the server sends can be dug: digging goes on only while the crosshair is
 * on a block (`Minecraft.continueAttack`), so an entity of the right size would take the click and stay.
 */
export function formless (protocol, names = [...blocks.keys()]) {
  const kinds = [...new Set(shapesOf(protocol))].filter(Boolean)
  const form = ({ hit, aim }) => JSON.stringify([hit, aim])
  const same = new Set(kinds.map(form)) // nearly every block has its very own shape there
  return names.filter(name => shapesTo(name, protocol).some(ours => !same.has(form(ours)) && !kinds.some(kind => fits(name, protocol, ours, kind))))
}

/**
 * How far the form `theirs` is from `ours`, to bump into and to aim at: 0 is the same to the pixel, 1 another form, and 2 there in the one game and not in
 * the other.
 */
function farOff (block, protocol, ours, theirs) {
  const what = unlike(block, protocol, ours, theirs)
  const some = [ours, theirs].every(({ aim }) => aim.length)
  return [what.includes('form') ? 1 : what.includes('open') || what.includes('closed') ? 2 : 0, what.includes('outline') ? some ? 1 : 2 : 0]
}

/**
 * Those of `names` that are all on `protocol` that its game can have, though they act otherwise. Each has `{ body, outline, both, of }`: in how many of its states that game can't
 * have what is bumped into, what is aimed at, and neither of them, of how many states. A block isn't here as long as
 *
 * - one of its states goes as a block while another one of that game is nearer to it: right in more, and not worse in the rest;
 * - one breaks at one click, isn't solid or can't be aimed at where the server's is, or the other way round. A game has blocks for that, though of another form.
 *
 * What stands in the way of a nearer one doesn't matter, such as that players meet it everywhere. That could be mended, at a price.
 */
export function allItCan (protocol, names, pack = protocol > 47) {
  const [server, theirs, down, as] = [shapesOf(779), shapesOf(protocol), below(protocol), shownInstead(protocol, pack)]
  const kinds = [...new Set(theirs)].filter(Boolean)
  const out = new Map()
  for (const name of names) {
    const [block, seen, lacks] = [blocks.get(name), new Map(), { body: 0, outline: 0, both: 0, of: 0 }]
    const all = [...counted(block, protocol)].every(id => {
      const [ours, is] = [server[id], theirs[down[as.get(id) ?? id]]]
      if (is.touch && is.aim.length && brief().has(id)) return false
      const [body, outline] = farOff(block, protocol, ours, is)
      if (body > 1 || outline > 1) return false
      lacks.body += body
      lacks.outline += outline
      lacks.both += body && outline
      lacks.of++
      if (!body && !outline) return true
      const pair = `${kinds.indexOf(is)} ${JSON.stringify([ours.hit, ours.aim])}`
      if (!seen.has(pair)) {
        seen.set(pair, !kinds.some(kind => {
          const [b, o] = farOff(block, protocol, ours, kind)
          return (b <= body && o <= outline && b + o < body + outline) || (body && outline && (!b || !o))
        }))
      }
      return seen.get(pair)
    })
    if (all) out.set(name, lacks)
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
