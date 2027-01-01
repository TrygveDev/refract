// Chooses which carrier shows which look, for one version.
//
// What a look must have is asked first: it fits the carrier's way of being drawn, and nothing the
// player bumps into, swims in, slides on or sees by gets worse than it is with the stand-in the block
// has today. Of the carriers that pass, the one that costs least is taken: digging time and sound,
// then what a click does, then what is aimed at. Blocks come in the order of wanted.js, and one that
// can't have all of its looks gets none.
import { DISPLAYS } from './coats.js'
import { apart, atRest, besideMiddle, missed } from './facts.js'
import { fewer } from './fewer.js'
import { FLAT } from './old.js'
import { reach } from './states.js'
import { tintOf } from './tint.js'
import { LAST, worth } from './wanted.js'

/** Why a block has no look, as the report counts them. */
export const WHY = {
  same: 'looks right as it is',
  code: 'drawn by the game\'s code, not by a model',
  nothing: 'nothing to see',
  unread: 'its model has a form the game can\'t read',
  shape: 'no spare state of its shape',
  clear: 'no spare state that lets light through',
  light: 'it gives light, and no spare state does',
  quick: 'the spare states of its shape break at a touch',
  room: 'the spare states of its shape are taken',
  acts: 'it would act otherwise on a spare state'
}

const DRAWS = { solid: 0, cutout: 1, translucent: 2, tripwire: 2, undefined: 2 }

/** The most of what is behind it a carrier can show, as `veil` of states.js counts it. */
export const draws = carrier => about(carrier.block, carrier.facts).draws

// How fast a tool digs: of stone, of iron, and a good one of diamond with a spell on it.
const SPEEDS = [4, 6, 18]

// The first protocol whose client asks the server about each dig and puts back what it wasn't granted. A block that
// breaks at a touch comes back until the server is through, which the engine has told it to be on its own time
// (`clicked` in engine/dig_speed.calx). Older clients are shown it again only if that takes long.
export const ASKS = 759

// How many ticks a block may flicker like that, by hand or with a tool that is meant for it, of netherite with every spell
// and with a beacon near as well.
const FLICKERS = 20
const BEST = [35, 49]

// Ticks to dig a state with `tool`, or by hand without one. One that takes less than a tick breaks at a touch.
function ticks (is, facts, tool, speed) {
  return is.hard * (tool && facts.dug.includes(tool) ? 30 / speed : facts.tool ? 100 : 30)
}

const digging = (...args) => Math.max(ticks(...args), 1)

// What a wrong digging time costs. The engine gives the client the server's speed (engine/dig_speed.calx), but only once
// the dig has begun, so the right time is still the best. Too fast is worse than too slow: from under 0.7 of the time on
// the block comes back if the help is late, and one that breaks at a touch sends no finish. 'slow' for one that takes over
// three seconds by itself, and four times as long as it should, with every tool, unless `slowly`.
function pace (real, facts, is, by, protocol, slowly) {
  if (real.hard < 0 || is.hard < 0) return real.hard === is.hard ? 0 : 3
  const tool = facts.dug[0]
  if (protocol >= ASKS && real.hard > 0) {
    if ([...facts.dug, null].some(t => [...SPEEDS, ...BEST].some(speed => ticks(is, by, t, speed) <= 1 && ticks(real, facts, t, speed) > FLICKERS))) return 'quick'
  }
  // By hand as well what is dug by hand.
  let slow = true
  const each = [...tool ? SPEEDS : [], ...facts.tool ? [] : [0]].map(speed => {
    const [wanted, given] = [digging(real, facts, speed && tool, speed), digging(is, by, speed && tool, speed)]
    const ratio = given / wanted
    slow &&= ratio > 4 && given > 60
    return ratio >= 0.7 ? Math.abs(Math.log2(ratio)) : 0.7 - Math.log2(ratio) + (given === 1 ? 1 : 0)
  })
  return slow && !slowly ? 'slow' : each.reduce((a, b) => a + b) / each.length
}

const volume = ([missing, extra]) => missing * 4 + extra

// The first protocol for which a block may be given more room than there is by itself: older ones have so little that what
// goes where is a matter of its own.
export const OWN = 477

// The first protocol (1.14) where a crop that lends an age costs more than that, so that carrots, potatoes and nether wart keep theirs as long as there is anything else. Before it nothing else is left.
const KEEPS = 477
// How much worse it may be for others that a crop gets an age back.
const KEPT = 9

// A flat carpet of moss is a carpet for who can reach it, on an armor stand (`few` in version.js, `Kind.last` in engine/steps/s777_778/laid.calx). So all one notices of what it is lent is its frame, until the stand is there
// after a quick turn: that may not be higher than the carpet.
const atHand = (block, look, protocol) => protocol >= OWN && protocol < DISPLAYS && /^(pale_)?moss_carpet$/.test(block.name) && look.is.outline.every(b => b[4] <= 1)

// Whether a player on the ground beside it hardly notices going up on it.
const low = boxes => boxes.every(b => b[1] === 0 && b[4] <= 2)

// How much thinner than a post a carrier may be on each side, how much wider, and how much lower, in sixteenths. Where it is thinner the client walks that far into what it sees, and where it
// is lower the player stands in it, and the server is told of a place beside the post or on top of it all the while (engine/steps/s777_778/obstacles.calx).
const [THINNER, WIDER, LOWER] = [4.5, 2, 1]

/**
 * What `its` has above and below `real`, as part of a block, if that is a post with room on each side and this one is in its middle, about as high and not much thinner or wider.
 * Else nothing. Both are what one bumps into.
 */
export function posts (real, its) {
  if (real.length !== 1 || its.length !== 1) return
  const [[a], [b]] = [real, its]
  if ([0, 2].some(i => a[i] < 2 || a[i + 3] > 14) || b[1] > a[1] || b[4] < a[4] - LOWER) return
  if ([0, 2].some(i => [b[i] - a[i], a[i + 3] - b[i + 3]].some(n => n < -WIDER || n > THINNER))) return
  return (a[1] - b[1] + Math.max(0, b[4] - a[4])) * (b[3] - b[0]) * (b[5] - b[2]) / 4096
}

// The first protocol whose client leaves out the dots of a hole where it draws what is see-through. Older ones
// draw nothing there, but nothing behind it either: of two crossed planes half of one is gone.
const LEAVES_OUT = 755

/**
 * How `look` goes on `carrier`: 'whole', as its model is; 'pieces', cut along the holes in its pictures; or the
 * reason (a key of WHY) why it can't.
 */
export function way (look, carrier, protocol) {
  const { is, only } = carrier
  const { shape, veil, still, covers } = look.shape
  if (is.solid && !look.opaque) return shape === 'cube' ? 'clear' : 'shape'
  if (carrier.whole && !/cube$/.test(shape)) return 'shape'
  const can = draws(carrier)
  const cut = veil === 1 && (can === 0 || (can === 2 && protocol < LEAVES_OUT))
  if (cut ? !still && !look.settles : veil > can) return 'clear'
  if (!is.solid && !only && !lies(look, carrier) && opened(is, covers).length) return 'shape'
  return cut ? 'pieces' : 'whole'
}

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']
const LINE = Array.from({ length: 16 }, (_, i) => 1n << BigInt(i))
const ACROSS = LINE.reduce((a, b) => a | b)
const DOWN = LINE.reduce((a, _, i) => a | 1n << BigInt(i * 16), 0n)
const WHOLE = (1n << 256n) - 1n
const EDGES = [ACROSS, ACROSS << 240n, DOWN, DOWN << 15n]

// What of a neighbor's side a carrier hides, as `reach` counts it. The game leaves a side out if all of it is
// covered. Those of blocks, slabs, stairs and snow go from edge to edge, so a carrier that has none of the edges
// to itself, such as a cactus, hides nothing that shows.
const sides = new Map()
function hidden (outline, side) {
  if (!sides.has(outline)) {
    const boxes = outline.map(b => [b.slice(0, 3), b.slice(3)])
    sides.set(outline, Object.fromEntries(SIDES.map(s => {
      const all = reach(boxes, s)
      return [s, EDGES.some(e => (all & e) === e) ? all : 0n]
    })))
  }
  return sides.get(outline)[side]
}

/**
 * The sides at which one sees through the world if a look that covers so much of each goes as a state that `is` such: a block next to that isn't drawn on the side the
 * state covers. With `blocks` only those where whole blocks go missing, not just slabs.
 */
export function opened (is, covers, blocks = false) {
  if (!is.hides) return []
  return SIDES.filter(side => {
    const all = hidden(is.outline, side)
    return all & ~covers[side] && (!blocks || all === WHOLE)
  })
}

// Which sides of its place a body reaches.
const touches = boxes => SIDES.filter((_, i) => boxes.some(b => i === 0 ? b[1] <= 0 : i === 1 ? b[4] >= 16 : i === 2 ? b[2] <= 0 : i === 3 ? b[5] >= 16 : i === 4 ? b[0] <= 0 : b[3] >= 16))

/**
 * Whether `look` juts out from the wall that `carrier` lies flat on, as a shelf mushroom does. Such a carrier takes room where that has none, but only right at the wall, where nobody walks.
 * One that sticks out as far as the look, such as a rod, would be in the way where there is nothing to see.
 */
const juts = (look, carrier) => {
  if (!carrier.hangs) return false
  const [wall, ...more] = touches(look.is.collision)
  return !!wall && !more.length && !touches(carrier.is.collision).includes(SIDES[SIDES.indexOf(wall) ^ 1])
}

// How high such a thing may be, and how much higher or lower its carrier, in sixteenths.
const [LIES, NEAR] = [[3, 6], 2]
const flat = boxes => boxes.some(b => b[0] <= 0 && b[1] <= 0 && b[2] <= 0 && b[3] >= 16 && b[4] >= LIES[0] && b[5] >= 16) && boxes.every(b => b[4] <= LIES[1])
/**
 * Whether `look` fills its place from edge to edge and is about as low as `carrier`, a daylight detector, as a straw bed is. That one hides the ground under it and what is as low beside it, and nobody sees
 * those through a bed. The game leaves a click on it to the server, as it does one on a bed.
 */
const lies = (look, carrier) => about(carrier.block, carrier.facts).type === 'DaylightDetectorBlock' && [look, carrier].every(({ is }) => flat(is.collision)) &&
  apart(look.is.collision, carrier.is.collision).every(v => v <= NEAR / 16 + 1e-6)

/**
 * Makes room for what juts out from a wall in `found`, which `match` gave: a newer trapdoor that goes as one of iron moves to another one with all of its looks, so that a click still shuts what it
 * opens. Not to one that a shelf needs (`lending` in under.js), which has to sound like the shelf's own and takes half of one.
 */
export function hung (found, spare, now, protocol) {
  const { shown, left, free } = found
  const last = shown.find(s => s.block.name === LAST)
  if (!last || last.looks.every(l => l.carrier.hangs)) return found
  const on = shown.filter(s => s !== last && s.looks.some(l => l.carrier.hangs))
  const taken = [...new Set(on.flatMap(s => s.looks.map(l => l.carrier)))]
  const sort = c => JSON.stringify([c.props.facing, c.props.half, c.props.open, c.wet])
  // Those with all it needs, by what they sound like, and how many shelves want one that does. Two shelves share a kind.
  const kinds = [...Map.groupBy(free.filter(c => c.only && c.facts.class === taken[0]?.facts.class), c => c.block).values()].filter(its => taken.every(c => its.some(o => sort(o) === sort(c))))
  const shelves = sound => left.filter(({ block }) => block.facts.class === 'ShelfBlock' && now(block.looks[0]).facts.sound === sound).length
  const to = kinds.findLast(([{ facts: { sound } }]) => (kinds.filter(([c]) => c.facts.sound === sound).length - 1) * 2 >= shelves(sound))
  if (taken.length && !to) return found
  const moved = new Map(taken.map(c => [c, to.find(o => sort(o) === sort(c))]))
  const costs = new Map(on.flatMap(({ block, looks }) => looks.map(l => [l, cost(block, l.look, moved.get(l.carrier), now(l.look), protocol, true)])))
  if ([...costs.values()].some(c => typeof c !== 'number')) return found
  // Those of the mushroom, one for each of its looks, as they are free now.
  const open = spare.filter(c => c.hangs && (taken.includes(c) || free.includes(c)))
  const its = []
  for (const { look } of last.looks) {
    const at = open.findIndex(c => typeof cost(last.block, look, c, now(look), protocol) === 'number')
    if (at < 0) return found
    its.push({ look, carrier: open[at], cost: cost(last.block, look, open[at], now(look), protocol), how: way(look, open[at], protocol) })
    open.splice(at, 1)
  }
  const back = last.looks.map(l => l.carrier)
  for (const [l, sum] of costs) Object.assign(l, { carrier: moved.get(l.carrier), cost: sum, how: way(l.look, moved.get(l.carrier), protocol) })
  Object.assign(last, { looks: its, cost: its.reduce((n, l) => n + l.cost, 0) / its.length })
  const gone = new Set([...moved.values(), ...its.map(l => l.carrier)])
  const others = new Set(shown.flatMap(s => s.looks.map(l => l.carrier)))
  return { ...found, free: [...new Set([...free, ...taken, ...back])].filter(c => !gone.has(c) && !others.has(c)) }
}

/**
 * A shelf mushroom in `found`, for a game without a trapdoor to spare that `hung` gives it, and with lightning rods (1.17 to 1.19.2). `states` are all of that game's, and `newest` gives the newest game's number for one. A rod that
 * lies and was just struck looks as one that wasn't but for a moment, so it is shown as that, as under an icicle (`struckRod` in under.js). A mushroom has eight looks and only four such rods are dry, so the young ones go on those. A
 * rod goes on to the other end of its place, but one can aim at it and stand on it where the mushroom is, and a tripwire is on the ground. Under a grown one that is near by lies the rod of the young one, which it hides (`rodUnder`).
 */
export function onRods (found, states, newest, protocol) {
  const last = found.shown.find(s => s.block.name === LAST)
  if (!last || last.looks.some(l => l.carrier.hangs)) return found
  const rod = (facing, powered) => states.find(s => s?.block === 'lightning_rod' && s.props.facing === facing && s.props.powered === powered && !s.wet)
  const looks = last.looks.map(l => {
    const [struck, idle] = l.look.props.age === '0' ? ['true', 'false'].map(powered => rod(l.look.props.facing, powered)) : []
    return struck ? { ...l, carrier: { ...struck, to: idle.id, as: newest(struck.id), by: ROD }, how: way(l.look, struck, protocol) } : l
  })
  const back = last.looks.filter((l, i) => l !== looks[i]).map(l => l.carrier)
  if (back.length) Object.assign(last, { looks })
  return { ...found, free: [...found.free, ...back] }
}
const ROD = 'struck rod'

/** What lies under `look` of `block` for who is near, if that is a grown mushroom and `shown` has the young one that grows the same way on a rod. */
export function rodUnder (shown, block, look) {
  const rod = block.name === LAST && look.props.age !== '0' && shown.find(s => s.block === block).looks.find(l => l.carrier.by === ROD && l.look.props.facing === look.props.facing)
  return rod ? { as: rod.carrier.as } : undefined
}

/**
 * Gives a shelf mushroom in `found`, which `match` gave, those of `heads` that come closer to one of its looks than what it has, where they gain the most first. None where more clicks would go past.
 * What it had before stays its own, as `shown` has it (`besides`): a game draws the face of a head that isn't in the world whatever its pack says, as in a block display.
 */
export function closer (found, heads, now, protocol) {
  const last = found.shown.find(s => s.block.name === LAST)
  if (!last) return found
  const past = ({ look, carrier }) => missed(atRest(look.is), atRest(carrier.is))
  const ways = last.looks.flatMap(l => heads.map(carrier => ({ was: l, look: l.look, carrier, cost: cost(last.block, l.look, carrier, now(l.look), protocol) })))
    .filter(o => o.cost < o.was.cost && past(o) <= past(o.was)).sort((a, b) => (b.was.cost - b.cost) - (a.was.cost - a.cost))
  const [goes, taken] = [new Map(), new Set()]
  for (const { was, look, carrier, cost } of ways) {
    if (goes.has(was) || taken.has(carrier)) continue
    goes.set(was, { look, carrier, cost, how: way(look, carrier, protocol) })
    taken.add(carrier)
  }
  if (!goes.size) return found
  const looks = last.looks.map(l => goes.get(l) ?? l)
  Object.assign(last, { looks, cost: looks.reduce((n, l) => n + l.cost, 0) / looks.length })
  return { ...found, besides: [...goes.keys()].map(l => ({ block: last.block, looks: [{ ...l, look: { ...l.look, states: [] } }] })) }
}

/** How often a click on a look may go past its carrier. */
export const PAST = 0.5
// A button is there to be clicked, and the wall beside it opens no door.
export const PRESSED = 0.15
// The same for a click right on the middle of the look, from 1.14 on.
const MIDDLE = 0.45

// Why `look` can't go on `carrier` by the space the two take, or nothing. It is the same for all carriers of one likeness.
const likeness = c => [c.is.key, draws(c), !!c.only, !!c.hangs, !!c.whole, about(c.block, c.facts).type === 'FireBlock'].join()
function unlike (block, look, carrier, now, protocol) {
  const how = way(look, carrier, protocol)
  if (how !== 'whole' && how !== 'pieces') return how
  const [real, is] = [look.is, carrier.is]
  // Where the server has something and the client nothing, a step ends with a jerk back. Not on what is as low as a carpet:
  // the server is told that the player walks on top of it (engine/steps/s777_778/obstacles.calx). Nor on a post that is a little thinner.
  const [bump, before] = [apart(real.collision, is.collision), apart(real.collision, now.is.collision)]
  const post = protocol >= OWN ? posts(real.collision, is.collision) : undefined
  if ((bump[0] > before[0] + 1e-6 && post === undefined && !(protocol >= OWN && low(real.collision)) && !(look.settles && bump[0] <= LOWER / 16 + 1e-6)) || (!juts(look, carrier) && (post ?? bump[1]) > Math.max(before[1], 0.05) + 1e-6)) return 'shape'
  // A player clicks what they see. What goes past the carrier hits the block behind it, and digs that. How the stand-in
  // does is no excuse, because that one looks like what it is. But for fire: up to 1.15.2 no game aims at one.
  const past = missed(atRest(real), atRest(is))
  const fire = about(carrier.block, carrier.facts).type === 'FireBlock'
  if (past > (about(block.name, block.facts).type === 'ButtonBlock' ? PRESSED : PAST) && !fire) return 'shape'
  if (protocol >= OWN && !fire && besideMiddle(atRest(real), atRest(is)) > MIDDLE) return 'shape'
}

/**
 * What it costs to show `look` of `block` on `carrier`, or the reason (a key of WHY) why it can't be.
 * `now` is the state the version shows for it today, as an entry of `carriers().states`, and `protocol`
 * the version's. `slowly`: also one that is far too slow to dig by itself, which is 'slow' otherwise.
 */
export function cost (block, look, carrier, now, protocol, slowly = false) {
  const { is, facts } = carrier
  const real = look.is
  const [mine, its] = [about(block.name, block.facts), about(carrier.block, facts)]
  const no = unlike(block, look, carrier, now, protocol)
  if (no) return no
  const out = juts(look, carrier)
  if (carrier.only && !out && !(mine.type === its.type && Object.entries(carrier.props).every(([k, v]) => carrier.free?.includes(k) || (look.props[k] ?? v) === v))) return 'shape'
  if (carrier.alone && mine.sound !== its.sound) return 'acts'
  if (carrier.wet !== look.wet && carrier.wet !== now.wet) return 'shape'
  // What the biome colors can't go on what is colored by something else.
  const tint = look.shape.tinted ? mine.tint : null
  if (tint && tint !== its.tint && (its.tint || tint === 'own')) return 'shape'
  if (mine.climbs !== its.climbs) return 'shape'
  // Up to 1.12.2 no block slides quite as blue ice does, so what counts is how near each comes to it.
  const slides = f => Math.abs(f.friction - block.facts.friction)
  if (slides(facts) > slides(now.facts) + 1e-6) return 'shape'
  // Redstone ore that is lit gives 9, and nobody lights a room with it.
  if (real.light > 9 && Math.abs(real.light - is.light) > Math.abs(real.light - now.is.light)) return 'light'
  // Nor may one shine that is dark. The game works out light by itself when a block changes.
  if (is.light > 9 && is.light - real.light > Math.abs(real.light - now.is.light)) return 'light'

  if (atHand(block, look, protocol)) return 4 * apart(real.outline, is.outline)[1]

  let sum = 0
  // The server breaks what is as soft as a mushroom at the first hit, whatever the client makes of it, and Refract plays its end (`dig_speed`). So it is only a moment late.
  const digs = out && real.hard === 0 ? 1 : pace(real, block.facts, is, facts, protocol, slowly)
  if (typeof digs === 'string') return digs
  sum += digs
  // Gone at the click, back when the server has answered, and gone again when it is through.
  if (protocol >= ASKS && is.hard === 0 && ticks(real, block.facts) > 1) sum += 1
  if (facts.sound !== block.facts.sound) sum += mine.sound === its.sound ? 0.2 : 1
  // A player grows saplings and aims at them more than at any flower, so before 1.13 those of the game are for them first.
  if (protocol < FLAT && mine.type === 'SaplingBlock' && its.type !== 'SaplingBlock') sum += 0.5
  if (protocol < TAKES) sum += carrier.clicks && !mine.clicked ? CLICK : 0
  else if (!out && (!!carrier.clicks || (!!carrier.only && its.clicked && carrier.block !== 'iron_door')) !== (mine.clicked && !/^test_/.test(block.name))) sum += carrier.only ? 2 * CLICK : CLICK
  if (carrier.by === 'two slabs') sum += 0.25
  if (carrier.turns) sum += 0.1
  if (is.moved) sum += real.moved ? 0 : 3
  const bump = apart(real.collision, is.collision)
  sum += 4 * Math.min(1, missed(atRest(real), atRest(is)) + apart(real.outline, is.outline)[1]) + 8 * (out ? bump[0] * 4 : protocol >= OWN && posts(real.collision, is.collision) !== undefined ? bump[0] + bump[1] : volume(bump))
  // A crop that lends an age is aimed at like a younger one from then on.
  if (carrier.goes && protocol >= KEEPS) sum += 1.5 + 4 * Math.min(1, missed(atRest(is), atRest(carrier.goes)) + apart(is.outline, carrier.goes.outline)[1])
  // One color in every biome.
  if (tint && !its.tint) sum += 0.5
  sum += Math.abs(real.light - is.light) / 15
  // More to draw than a model has.
  if (way(look, carrier, protocol) === 'pieces') sum += 0.3
  // Leaves and the like are few, and the only ones for what light gets through.
  if (!is.solid && look.opaque) sum += 2.5
  return sum > MOST ? 'shape' : sum
}

// One that takes a click for its own keeps the player from using what they hold, and one that takes none has them use it as well, where the newest game does the other. What is only for its own kind has a kind that does right:
// a door of iron opens for no hand. Neither does a trapdoor of iron, but `hung` has the newer ones off those, and off what a shelf needs. A test block opens for operators in creative mode alone (`TestBlock.useWithoutItem`, 26.4.1 jar), so it counts as one that takes none.
const CLICK = 1.5
// From 1.19.4 on. Before, only the first of the two counts.
const TAKES = 762

// From here on what a player feels and aims at has little to do with what they see.
const MOST = 14
// How much worse a carrier may be that a block moves to, to make room for another.
const WORSE = 2
// The games before 1.13 have so little to lend that two things wait there until everything else has had its turn: what has
// a stand-in of its own kind, as a jungle button is a button already and a cornflower a flower, and what fits badly.
const BADLY = 9
const kindred = (block, now) => block.looks.every(l => {
  const { is, facts } = now(l)
  return !is.solid && facts.class.replace(/^(Wood|Stone)(?=Button)/, '') === block.facts.class
})

// Sounds that pass for each other, by the names of their kinds.
const SOUNDS = [
  /wood|stem|sign|shelf|ladder|scaffold|creaking/,
  /stone|slate|tuff|basalt|brick|ore|copper|iron|metal|chain|anvil|calcite|sulfur|cinnabar|netherr|netherite|debris|bone|amethyst|coral|soulshale|vault|spawner|core/,
  /glass|ice$|ice_crystal|icicle|froglight|shroomlight|lantern/,
  /gravel|sand|mud|soul_soil|dirt|snow|sculk|nylium/,
  /wool|bed|slime|honey|sponge|ghast/
]

const clicked = block => about(block.name, block.facts).clicked
const sounds = (block, carrier) => about(block.name, block.facts).sound === about(carrier.block, carrier.facts).sound

const abouts = new WeakMap()
function about (name, facts) {
  if (!abouts.has(facts)) {
    abouts.set(facts, {
      draws: /Leaves/.test(facts.class) ? 1 : DRAWS[facts.layer],
      type: facts.class.replace(/^(WeatheringCopper|Soul(?=Fire))/, ''),
      tint: tintOf(name, facts),
      climbs: /Ladder|Vine|Scaffolding/.test(facts.class),
      clicked: ['use', 'useWithoutItem', 'useItemOn'].some(k => k in facts.does),
      sound: SOUNDS.findIndex(s => s.test(facts.sound))
    })
  }
  return abouts.get(facts)
}

// Carriers that cost the same, and those of one block, which a block's looks are better all from.
// Each kind has a number, since it is asked for millions of times.
const numbers = new Map()
const kindsKnown = new WeakMap()
const kindOf = c => {
  const known = kindsKnown.get(c)
  if (known !== undefined) return known
  const name = [c.block, c.by, c.is.key, c.wet, c.only && JSON.stringify(c.props)].join()
  if (!numbers.has(name)) numbers.set(name, numbers.size)
  kindsKnown.set(c, numbers.get(name))
  return numbers.get(name)
}
const familyOf = c => [c.block, c.by].join()

/**
 * { shown: [{ block, looks: [{ look, carrier, cost }], cost }], left: [{ block, why }], doubles: [{ look, carrier }], free }
 * for `blocks` in their order. `now(look)` is the state the version shows for a look today.
 */
export function match (blocks, spare, now, protocol) {
  // Kind of carrier => those of it nothing is on yet.
  const free = new Map()
  for (const c of spare) {
    const kind = kindOf(c)
    if (!free.has(kind)) free.set(kind, [])
    free.get(kind).push(c)
  }
  // Those kinds by likeness, so that what a look can't go on is asked once for all that are alike.
  const kinds = new Map()
  let at = 0
  for (const [kind, [one]] of free) {
    const alike = likeness(one)
    if (!kinds.has(alike)) kinds.set(alike, [])
    kinds.get(alike).push({ kind, one, at: at++ })
  }
  const shared = new Map()
  const [shown, left, later] = [[], [], []]
  // The kinds of carrier a look can go on, the best first, what each costs, and what the others lack. That is asked again and
  // again while others make room.
  const asked = [new Map(), new Map()]
  const offers = (block, look, slowly) => {
    const before = asked[slowly ? 1 : 0].get(look)
    if (before) return before
    const [state, fits, said] = [now(look), [], new Set()]
    for (const all of kinds.values()) {
      const no = unlike(block, look, all[0].one, state, protocol)
      if (no) {
        said.add(no)
        continue
      }
      for (const { kind, one, at } of all) {
        const sum = cost(block, look, one, state, protocol, slowly)
        if (typeof sum === 'number') fits.push({ kind, one, at, cost: sum })
        else said.add(sum)
      }
    }
    fits.sort((a, b) => a.cost - b.cost || a.at - b.at)
    const made = { said, fits, known: new Map(fits.map(o => [o.kind, o.cost])), flat: atHand(block, look, protocol) }
    asked[slowly ? 1 : 0].set(look, made)
    return made
  }
  const pick = (block, slowly) => choose(block, free, shared, offers, slowly)
  const give = (block, last) => {
    if (!last && block.name === LAST) return later.push({ block })
    // One that can do with fewer looks begins with the fewest.
    const less = protocol >= OWN && !block.why ? fewer(block).at(-1) : null
    let found = block.why ? block : pick(less ?? block, last)
    if (found.why === 'room' && last && protocol >= OWN) found = squeezed(less ?? block) ?? found
    if (found.why) return (last || block.why ? left : later).push({ block, why: found.why })
    if (!last && protocol < FLAT && (found.cost > BADLY || kindred(block, now))) return later.push({ block })
    take(found.looks)
    shown.push({ block, ...found, ...less && { fewer: true } })
  }
  const take = looks => {
    for (const l of looks) {
      const list = free.get(kindOf(l.carrier))
      if (list.includes(l.carrier)) list.splice(list.indexOf(l.carrier), 1)
      const key = sameness(l.look)
      if (!shared.has(key)) shared.set(key, new Set())
      shared.get(key).add(l.carrier)
      l.how = way(l.look, l.carrier, protocol)
    }
  }

  // A block there is no room for: others move to carriers that do for them too. What one of them has left stays for the block, or two looks that want each other's would send others to and fro without an end.
  const squeezed = block => {
    const moved = []
    const left = new Set()
    for (;;) {
      const found = pick(block, true)
      if (!found.why) return found
      const back = found.lacks && moves(found.lacks, left)
      if (!back) break
      moved.push(back)
    }
    for (const back of moved.reverse()) back()
    return null
  }

  // What nobody else wants goes to those that began with fewer looks than they have. A crop keeps its ages all the same, as more people aim at one than count the sides of a clump.
  const more = entry => {
    const others = new Set(shown.filter(s => s !== entry).flatMap(s => s.looks.map(l => l.carrier)))
    const before = entry.looks
    for (const { look, carrier } of before) {
      if (others.has(carrier)) continue
      shared.get(sameness(look))?.delete(carrier)
      const list = free.get(kindOf(carrier))
      if (!list.includes(carrier)) list.push(carrier)
    }
    const aged = [...free].filter(([, list]) => protocol >= KEEPS && list[0]?.goes)
    for (const [kind] of aged) free.set(kind, [])
    let [found, n] = [null, 0]
    for (const [i, b] of [entry.block, ...fewer(entry.block).slice(0, -1)].entries()) {
      [found, n] = [pick(b, true), i]
      if (!found.why) break
    }
    for (const [kind, list] of aged) free.set(kind, list)
    if (!found.why) Object.assign(entry, found, { fewer: n > 0 })
    take(found.why ? before : found.looks)
  }

  // Frees a carrier for the look of `option`, puts it in `left` and gives what undoes that, or null if nobody can move. Nobody goes to one of `left`.
  const moves = ({ known: its }, left) => {
    let best = null
    const held = new Map()
    for (const { block, looks } of shown) {
      for (const l of looks) {
        if (!its.has(kindOf(l.carrier))) continue
        if (!held.has(l.carrier)) held.set(l.carrier, [])
        held.get(l.carrier).push({ block, l })
      }
    }
    const open = [...free].filter(([kind]) => !its.has(kind)).map(([, list]) => list.find(c => !left.has(c))).filter(Boolean)
    for (const [carrier, those] of held) {
      for (const to of open) {
        let more = -Infinity
        for (const { block, l } of those) {
          // Nobody is to bump into powder snow so that a pitcher plant has room.
          const bumps = [to, carrier].map(c => volume(apart(l.look.is.collision, c.is.collision)))
          more = Math.max(more, bumps[0] > bumps[1] + 1e-6 ? Infinity : (offers(block, l.look, true).known.get(kindOf(to)) ?? Infinity) - l.cost)
          if (more > WORSE) break
        }
        more += its.get(kindOf(carrier)) / 100
        if (more <= WORSE && (!best || more < best.more)) best = { more, carrier, those, to }
      }
    }
    if (!best) return null
    const { carrier, those, to } = best
    const key = sameness(those[0].l.look)
    const costs = those.map(({ block, l }) => offers(block, l.look, true).known.get(kindOf(to)))
    const before = those.map(({ l }) => ({ ...l }))
    const swap = (from, on) => {
      shared.get(key).delete(from)
      shared.get(key).add(on)
      free.get(kindOf(on)).splice(free.get(kindOf(on)).indexOf(on), 1)
      free.get(kindOf(from)).push(from)
    }
    swap(carrier, to)
    left.add(carrier)
    those.forEach(({ l }, i) => Object.assign(l, { carrier: to, cost: costs[i], how: way(l.look, to, protocol) }))
    return () => {
      swap(to, carrier)
      those.forEach(({ l }, i) => Object.assign(l, before[i]))
    }
  }

  // Who waits finds the carriers that fit best taken, a sapling those of saplings. So two change places where both together
  // do better for it. True if any did.
  const traded = () => {
    const held = new Map()
    for (const { block, looks } of shown) for (const l of looks) held.set(l.carrier, [...held.get(l.carrier) ?? [], { block, l }])
    const on = (those, to) => those.reduce((sum, { block, l }) => sum + (offers(block, l.look, true).known.get(kindOf(to)) ?? Infinity), 0)
    const own = those => those.reduce((sum, { l }) => sum + l.cost, 0)
    let best = null
    const all = [...held]
    for (const [i, [a, those]] of all.entries()) {
      for (const [b, others] of all.slice(i + 1)) {
        if (kindOf(a) === kindOf(b)) continue
        const less = own(those) + own(others) - on(those, b) - on(others, a)
        if (less > (best?.less ?? 0.05)) best = { less, moves: [[those, a, b], [others, b, a]] }
      }
    }
    if (best) change(best.moves)
    return !!best
  }

  const change = moves => {
    const moved = moves.map(([those, from, to]) => ({ those, from, to, key: sameness(those[0].l.look) }))
    for (const { key, from } of moved) shared.get(key).delete(from)
    for (const { those, to, key } of moved) {
      shared.get(key).add(to)
      for (const { block, l } of those) Object.assign(l, { carrier: to, cost: offers(block, l.look, true).known.get(kindOf(to)), how: way(l.look, to, protocol) })
    }
  }

  // Few whole blocks can be lent that leave a click alone, and they go to what players click on most with something in their hands (`worth` in wanted.js). So those change places with the others, as long as that
  // makes it better for both together. What a block sounds like counts for more than the click: that one still works, a moment later, and every step and every hit is heard. True if any did.
  const freed = () => {
    const held = new Map()
    for (const [i, { block, looks }] of shown.entries()) for (const l of looks) held.set(l.carrier, [...held.get(l.carrier) ?? [], { block, l, i }])
    const all = [...held].filter(([c]) => c.is.solid).map(([c, those]) => {
      const known = those.map(({ block, l, i }) => [block, offers(block, l.look, true).known, worth(block.name) * (1 - i / 2000)])
      const costs = new Map()
      const on = to => {
        const kind = kindOf(to)
        if (!costs.has(kind)) {
          costs.set(kind, known.reduce((sum, [block, its, much]) => {
            const takes = to.clicks && !clicked(block)
            return sum + much * ((takes ? 1 : 0) + ((its.get(kind) ?? Infinity) - (takes ? CLICK : 0)) / 3 + (sounds(block, to) ? 0 : 1))
          }, 0))
        }
        return costs.get(kind)
      }
      return { c, on, now: on(c), those }
    })
    const better = []
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1)) {
        if (kindOf(a.c) === kindOf(b.c)) continue
        const less = a.now + b.now - a.on(b.c) - b.on(a.c)
        if (less > 0.05) better.push({ less, a, b })
      }
    }
    const moved = new Set()
    for (const { a, b } of better.sort((x, y) => y.less - x.less)) {
      if (moved.has(a) || moved.has(b)) continue
      change([[a.those, a.c, b.c], [b.those, b.c, a.c]])
      moved.add(a).add(b)
    }
    return moved.size > 0
  }

  // An age of a crop goes back to its crop where what is on it can go elsewhere, also if others have to move one after the other for it. True if one did. What is flat ends up on a plate that way, which nobody took before.
  const kept = () => {
    const held = new Map()
    for (const { block, looks } of shown) for (const l of looks) held.set(l.carrier, [...held.get(l.carrier) ?? [], { block, l }])
    const on = new Map()
    for (const c of held.keys()) if (!c.goes) on.set(kindOf(c), [...on.get(kindOf(c)) ?? [], c])
    // How much worse each of those is on carriers it could go on, by their kind. Nobody is to bump into more there.
    const others = (from, those) => {
      const [first, ...rest] = those.map(({ block, l }) => ({ l, known: offers(block, l.look, true).known }))
      const out = []
      for (const kind of first.known.keys()) {
        const to = on.get(kind)?.[0] ?? free.get(kind)?.[0]
        if (!to || to.goes || kind === kindOf(from) || !rest.every(({ known }) => known.has(kind))) continue
        if (those.some(({ l }) => volume(apart(l.look.is.collision, to.is.collision)) > volume(apart(l.look.is.collision, from.is.collision)) + 1e-6)) continue
        out.push([kind, [first, ...rest].reduce((sum, { l, known }) => sum + known.get(kind) - l.cost, 0) / those.length])
      }
      return out
    }
    // The way that costs least from the ages to a carrier nothing is on.
    const [cost, from, done] = [new Map(), new Map(), new Set()]
    for (const c of held.keys()) if (c.goes) cost.set(c, 0)
    for (;;) {
      let [at, least] = [null, KEPT]
      for (const [c, sum] of cost) if (!done.has(c) && sum <= least && (sum < least || !at)) [at, least] = [c, sum]
      if (!at) return false
      done.add(at)
      if (!held.has(at)) {
        for (let to = at; from.has(to); to = from.get(to)) {
          const [before, those] = [from.get(to), held.get(from.get(to))]
          const key = sameness(those[0].l.look)
          shared.get(key).delete(before)
          shared.get(key).add(to)
          for (const { block, l } of those) Object.assign(l, { carrier: to, cost: offers(block, l.look, true).known.get(kindOf(to)), how: way(l.look, to, protocol) })
          if (!from.has(before)) free.get(kindOf(before)).push(before)
        }
        free.get(kindOf(at)).splice(free.get(kindOf(at)).indexOf(at), 1)
        return true
      }
      for (const [kind, more] of others(at, held.get(at))) {
        for (const to of free.get(kind)?.length ? [free.get(kind)[0]] : on.get(kind) ?? []) {
          const sum = least + Math.max(0, more)
          if (!done.has(to) && sum < (cost.get(to) ?? Infinity)) {
            cost.set(to, sum)
            from.set(to, at)
          }
        }
      }
    }
  }

  // A sapling belongs on another one, which sounds, digs and is aimed at as it does. True if one took the place of something else there that does about as well elsewhere.
  const kin = () => {
    const held = new Map()
    for (const { block, looks } of shown) for (const l of looks) held.set(l.carrier, [...held.get(l.carrier) ?? [], { block, l }])
    const own = ({ block }, c) => c.facts.class === block.facts.class
    const on = (those, to) => those.reduce((sum, { block, l }) => sum + (offers(block, l.look, true).known.get(kindOf(to)) ?? Infinity) - l.cost, 0)
    let best = null
    for (const [a, those] of held) {
      if (a.is.solid || those.some(one => own(one, a))) continue
      for (const [b, others] of held) {
        if (b.is.solid || !those.every(one => own(one, b)) || others.some(one => own(one, b))) continue
        const more = on(those, b) + on(others, a)
        if (more < (best?.more ?? 0.5)) best = { more, moves: [[those, a, b], [others, b, a]] }
      }
    }
    if (best) change(best.moves)
    return !!best
  }

  const lent = () => shown.some(({ looks }) => looks.some(l => l.carrier.goes))

  // How everything stands now, as what brings it back.
  const remembered = () => {
    const [carriers, both, n] = [[...free].map(([kind, list]) => [kind, [...list]]), [...shared].map(([key, on]) => [key, new Set(on)]), left.length]
    const before = shown.map(entry => [entry, { ...entry, looks: entry.looks.map(l => ({ ...l })) }])
    return () => {
      for (const [kind, list] of carriers) free.set(kind, list)
      shared.clear()
      for (const [key, on] of both) shared.set(key, on)
      shown.length = before.length
      left.length = n
      for (const [entry, was] of before) Object.assign(entry, was)
    }
  }

  // What only a carrier can show that is far too slow to dig by itself waits until the others have had their turn, and on
  // the oldest games what BADLY says.
  for (const block of blocks) give(block, false)
  // From 1.14 on a crop has its ages back before that, and what only gets in by keeping one of them stays out.
  if (protocol >= KEEPS) while (kept());
  for (const { block } of later) {
    const back = protocol >= KEEPS && !lent() ? remembered() : null
    give(block, true)
    if (!back || !lent()) continue
    while (kept());
    if (!lent()) continue
    back()
    left.push({ block, why: 'room' })
  }
  if (protocol < FLAT) while (traded());
  // Where there is room for all of those nothing moves.
  else if (shown.some(({ block, looks }) => !clicked(block) && worth(block.name) >= 1 && looks.some(l => l.carrier.clicks))) while (freed());
  for (const entry of shown.filter(s => s.fewer)) more(entry)
  if (protocol >= KEEPS) while (kept());
  if (protocol >= FLAT) while (kin());
  return { shown, left, doubles: left.flatMap(({ block }) => doubled(block, shared, now, protocol)), free: [...free.values()].flat() }
}

// Two slabs on each other are drawn as the whole block of their material. Slabs have no carriers of their own, but where the
// whole block has one, two of them go on it. That takes nothing from anyone, and a single slab stays the stand-in it is.
function doubled (block, shared, now, protocol) {
  if (block.facts.class !== 'SlabBlock' && !/CopperSlab/.test(block.facts.class)) return []
  return block.looks.filter(l => l.props.type === 'double' && !l.wet).flatMap(look => {
    const fits = [...shared.get(sameness(look)) ?? []].map(carrier => ({ look, carrier, cost: cost(block, look, carrier, now(look), protocol, true) }))
    return fits.filter(f => typeof f.cost === 'number').sort((a, b) => a.cost - b.cost).slice(0, 1)
  })
}

// Two blocks may share a carrier when it shows both of them right: copper with wax and without.
const sameness = look => look.drawn

function choose (block, free, shared, offers, slowly) {
  const options = block.looks.map(look => {
    const { said, fits, known, flat } = offers(block, look, slowly)
    const both = [...shared.get(sameness(look)) ?? []].filter(c => known.has(kindOf(c)))
    return { look, said, known, flat, fits: fits.filter(o => free.get(o.kind).length), both }
  })
  const none = options.filter(o => !o.fits.length && !o.both.length)
  const bare = none.find(o => !o.known.size) ?? none[0]
  if (bare) return bare.known.size ? { why: 'room', lacks: bare } : { why: ['light', 'quick', 'clear', 'shape'].find(w => bare.said.has(w)) }
  // One kind of block for all of them if there is one, so that every side of a log digs alike.
  // What is lent already and shows the same comes first, so that copper with wax and without take one between them.
  const families = new Set([...options.flatMap(o => o.both), ...options.flatMap(o => o.fits.map(f => f.one))].map(familyOf))
  let [best, lacks] = [null, null]
  for (const family of block.alike ? families : [...families, null]) {
    const found = assign(options, free, family, block.fewer)
    if (found.lacks) { lacks = found.lacks; continue }
    // How the block mostly stands, a log upright, counts as much as all its other looks.
    const weight = x => x.look.usual ? Math.max(1, found.length - 1) : 1
    const sum = found.reduce((n, x) => n + x.cost * weight(x), 0) / found.reduce((n, x) => n + weight(x), 0) + (family === null ? 0.2 : 0)
    if (!best || sum < best.cost - 1e-9) best = { looks: found, cost: sum }
  }
  return best ?? { why: 'room', lacks }
}

// Gives each look the cheapest carrier that is left, of one family or of any: the look with the fewest to
// choose from first. Looks that are drawn alike may take the same. `{ lacks }`: the look there is none for.
// `sparing`: they take the same where they can, even if another did better, but for a flat carpet (`atHand`), as those that climb a wall go on what is higher than that.
function assign (options, free, family, sparing) {
  const may = o => family === null || familyOf(o) === family
  const lists = options.map((o, i) => ({ ...o, i, fits: o.fits.filter(f => may(f.one)), both: o.both.filter(may) }))
  const choice = new Map(lists.map(l => [l, l.both.length + l.fits.reduce((n, f) => n + free.get(f.kind).length, 0)]))
  const used = new Map()
  const own = new Map()
  const out = []
  for (const l of [...lists].sort((a, b) => choice.get(a) - choice.get(b) || a.i - b.i)) {
    const key = sameness(l.look)
    const same = [...l.both, ...own.get(key) ?? []].filter(c => l.known.has(kindOf(c))).map(c => [l.known.get(kindOf(c)), c]).sort((a, b) => a[0] - b[0])[0]
    const next = l.fits.find(f => (used.get(f.kind) ?? 0) < free.get(f.kind).length)
    if (!same && !next) return { lacks: l }
    let carrier = same?.[1]
    if (!same || ((!sparing || l.flat) && next && next.cost < same[0])) {
      const n = used.get(next.kind) ?? 0
      carrier = free.get(next.kind)[n]
      used.set(next.kind, n + 1)
      own.set(key, [...own.get(key) ?? [], carrier])
    }
    out[l.i] = { look: l.look, carrier, cost: l.known.get(kindOf(carrier)) }
  }
  return out
}

// Blocks the game draws more of than their models: what is written on a sign or lies on a shelf.
const BY_CODE = /Sign|Shelf$|Skull|Head|Chest|Banner|Pot$|Statue|DecoratedPot|EndPortal|EndGateway/

/** Says of each block of wanted.js what the choice goes by, and why it can't have a look if it can't. */
export function prepare (block) {
  for (const look of block.looks) look.opaque = look.shape.wrapped
  const bare = block.looks.filter(l => l.shape.shape === 'none')
  if (bare.length === block.looks.length) block.why = bare.some(l => l.is.outline.length && l.parts.length) ? 'code' : 'nothing'
  if (BY_CODE.test(block.facts.class.replace(/Block$/, '')) && !/^(Bookshelf|ChiseledBookShelf|FlowerPot)/.test(block.facts.class)) block.why = 'code'
  return block
}
