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
      // From 1.9 to 1.12.2 the game sees for itself that a gate is between walls, and lowers it. 1.8 lowers none.
      if (protocol >= 107 && protocol < 393 && props.in_wall === 'true') continue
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
