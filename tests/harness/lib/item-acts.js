// Which items of 26.4.1 no item of an older game is used like, whatever a server sends and whatever pack it takes. A pack changes how an item looks, and up to 1.20.4 a stack can't say how many go in a slot or how
// long it lasts. So what the player's game does by itself with an item is what one of its own items does, and here is asked of each of those.
//
// A block that an item puts down at the click has to look like the newer one, and a pack can only draw something else on a state that is to spare (`tools/blocks/again.json`, asked of the games themselves). Of what goes
// in the same place several times, as petals do, the first and the second have to be right by the same stack: the next click can come before the server has answered the last. The game puts a second one only into its own block, so
// that has to be what stands there for good as well. What turns to the side that is clicked needs a look for each side of a block that turns like that, and what hangs from a ceiling a block that goes there. What is two blocks
// high needs one that is put down two blocks high too, which only a door and a tall flower are, with a state to spare that no newer block has for good.
import fs from 'node:fs'
import { blocks, items, states } from '../../../tools/textures/data.js'
import { restsFor, staysFor } from '../../../tools/textures/items.js'
import { lackedWorn } from '../../../tools/textures/version.js'
import { load } from '../../../tools/registries/lists.mjs'
import { goesAs, lentOut, nearerOnes } from './block-acts.js'
import { FACTS, HELD, itemName, kind, places, use } from './item-kinds.js'
import { differences } from './item-sweep.js'

const { again: AGAIN, turns: TURNS, hangs: HANGS, falls: FALLS, spare: SPARE, puts: PUTS } = JSON.parse(fs.readFileSync(new URL('../../../tools/blocks/again.json', import.meta.url), 'utf8'))

/** What a player notices of an item in the hand or in a slot, of the classes of `differences`. */
export const IN_USE = ['places', 'held back', 'use', 'stack', 'wear']
/** Those that leave what the item does as it is. */
const COUNTS = ['stack', 'wear']
// From 1.20.5 on a stack says how many go in a slot and how long it lasts, and from 1.21.2 on whether it is eaten, drunk or held up.
const SAID = [[766, COUNTS], [768, ['use']]]
/**
 * An item that a game from 1.9 on holds up while the button is down, and that does nothing by itself meanwhile. With another look it does for a horn, a bundle and a brush (`GUARD` in tools/textures/items.js). A shield
 * goes up in the air too, where a brush does nothing: the client hears then that it uses nothing, and the brush goes down again (`Turns.Aimed` in engine/steps/s777_778/items.calx).
 */
const HELD_UP = 'shield'

/** The block an item puts down. */
export const blockOf = item => PUTS[item] ?? item
/** Whether the block `name` takes another of the same item where it stands: on `protocol`, or without one in any game that has it. */
const goesAgain = (name, protocol) => name in AGAIN && (!protocol || (protocol >= AGAIN[name][0] && protocol <= AGAIN[name][1]))
/** How many states of the block `name` are to spare on `protocol`. */
const toSpare = (name, protocol) => (SPARE[name] ?? []).findLast(([from]) => protocol >= from)?.[1] ?? 0

/** Blocks that turn to the side that is clicked and are newer than the games that were asked, by an older one with the same code (`AbstractCrystalClusterBlock.getStateForPlacement`, 26.4.1 jar). */
const ALIKE = { ice_crystal: 'amethyst_cluster' }
const within = (table, name, protocol) => (table[ALIKE[name] ?? name] ?? []).some(([from, to]) => !protocol || (protocol >= from && protocol <= to))
/** Whether the block `name` turns to each of the six sides that can be clicked: on `protocol`, or without one in any game that has it. */
export const turnsToSide = (name, protocol) => within(TURNS, name, protocol)
/** Whether it only goes below another block. */
export const onlyHangs = name => within(HANGS, name)

/** Whether the block `name` is put down two blocks high, as a door and a tall flower are. A pitcher crop grows that high, and is one block when it is put down. */
export const twoHigh = name => {
  const all = [...states(blocks.get(name))].map(([, props]) => props)
  return all.some(({ half }) => half === 'upper') && !('age' in all[0])
}

const AMOUNTS = ['flower_amount', 'segment_amount', 'candles', 'pickles', 'eggs', 'layers']
const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']
/** How many looks a click with `item` has to put down: one at the least, and of what goes several times in one place each that the first and the second can have. */
export function looksAtTheClick (item) {
  const name = blockOf(item)
  if (turnsToSide(name)) return SIDES.length
  if (!goesAgain(name)) return 1
  return [...states(blocks.get(name))].filter(([, props]) => {
    if (props.waterlogged === 'true' || props.lit === 'true' || Number(props.hatch) > 0) return false
    const many = Number(AMOUNTS.map(k => props[k]).find(Boolean) ?? SIDES.filter(side => props[side] === 'true').length)
    return many === 1 || many === 2
  }).length
}

/** Whether the block `name` goes as `as` for good on `protocol`, or could without a worse form. */
const standsAs = (protocol, name, as) => goesAs(protocol, name) === as || nearerOnes(protocol, name).nearer.has(as)

/** Whether what the item `shown` puts down on `protocol` can look like the block of `item` at each click. */
function putsDown (protocol, item, shown) {
  const [name, as] = [blockOf(item), blockOf(shown)]
  if (toSpare(as, protocol) < looksAtTheClick(item)) return false
  if (turnsToSide(name) && !turnsToSide(as, protocol)) return false
  if (onlyHangs(name) && within(FALLS, as, protocol)) return false
  if (twoHigh(name) && !(twoHigh(as) && toSpare(as, protocol) > lentOut(protocol, as))) return false
  return !goesAgain(name) || (goesAgain(as, protocol) && standsAs(protocol, name, as))
}

/** The items of `protocol`'s own game that are used like `item`, but for what `apart` names of `IN_USE`. */
export function usedLike (protocol, item, apart = []) {
  const said = [...apart, ...SAID.filter(([from]) => protocol >= from).flatMap(([, what]) => what)]
  const own = new Set(load('item').get(protocol).list.map(name => itemName(name, protocol)).filter(name => name !== 'air' && name !== item && FACTS[name]))
  return [...own].filter(shown => !differences(item, shown, protocol).some(([what]) => IN_USE.includes(what) && !said.includes(what)) && (!places(item) || putsDown(protocol, item, shown)))
}

// Before 1.14 there are no measurements of spare looks at placement in again.json. An empty table is no proof.
// In the 1.13 jars only wear can select a separate model for one stack, and a durability sets its limit to one.
// Count the use only if nothing else differs. If the hand changes to a stand-in, check its action separately.
function stacksByUse (protocol, left) {
  const own = load('item').get(protocol).list.filter(Boolean).map(name => itemName(name, protocol))
  return lackedWorn(protocol).filter(item => {
    const { name } = item
    const what = left.get(name)
    const size = items.get(name).stackSize
    if (what?.length !== 1 || what[0] !== 'stack' || size <= 1 || staysFor(item)) return false
    if (!restsFor(item, items)) return !places(name) && !use(name)
    // Milk and potions are the only drinks. Only a bed puts down both halves of a bed at the click.
    if (use(name) === 'drink') return !own.some(n => use(n) === 'drink' && (FACTS[n].stack ?? 64) === size)
    return kind(name) === 'bed' && !own.some(n => kind(n) === 'bed' && (FACTS[n].stack ?? 64) === size)
  }).map(item => item.name)
}

/**
 * Of `left`, the items that `protocol` doesn't use like the real ones with the pack, each with what differs (`IN_USE`): `gone` are those that no item of its game does the work of, and `part` those that do theirs, and only
 * more or fewer go in a slot, or no bar shows how worn one is. Whatever another item of the game would do is in neither, and nor is what is held while the button is down, as a shield is too (`HELD_UP`).
 */
export function beyond (protocol, left) {
  if (!left.size) return { part: [], gone: [] }
  if (protocol < 477) return { part: stacksByUse(protocol, left), gone: [] }
  const held = load('item').get(protocol).list.includes(HELD_UP)
  const never = [...left].filter(([item, what]) => !(held && what.includes('use') && HELD.has(use(item))) && !usedLike(protocol, item).length)
  const part = never.filter(([, what]) => what.every(w => COUNTS.includes(w))).map(([item]) => item)
  return { part, gone: never.map(([item]) => item).filter(item => !part.includes(item) && !usedLike(protocol, item, COUNTS).length) }
}
