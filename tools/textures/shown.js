// What a client with the pack gets in place of what, read back from the table the engine has.
import fs from 'node:fs'
import { LYING, items as newest, stateOf } from './data.js'

const TABLE = new URL('../../engine/gen/looks.bin', import.meta.url)
/** `How.Swap` and `How.Worn` of the engine. A table of the second says more of each item, and what the items go as. */
const SWAP = 0
const WORN = 3
/** What stands in place of a side for the lid of a chest, which a display turns, and from the second on for what one stretches and then turns (coats.js, and `Model` in engine/textures/looks.calx). */
export const LID = 7
export const UPRIGHT = 8
/** How many bits of a number say that. The engine has all three too. */
export const WAY_BITS = 5
/** How it turns that, each as [axis, degrees], one after the other: crossed planes, a torch, a torch on a wall to the east, south, west and north, and one plane of two that lie along x or z. */
export const TURNS = [
  [['y', 45]], [], ...[0, 270, 180, 90].map(y => [['z', -22.5], ['y', y]]),
  ...[0, 90].flatMap(y => [45, -45].map(x => [['x', x], ['y', y]]))
]
/** And for the mark of a block that is drawn as nothing, and behind it for one in water where a snowball shows it (marks.js). */
export const MARK = UPRIGHT + TURNS.length
/** The turns of what is stretched, or nothing for all else. */
export const turnsOf = n => TURNS[wayOf(n) - UPRIGHT]
/** One number for a model, by its place among those of its block, and the side of the block it is shown from: 0 for the block's own place and 1 to 6 for those beside it, or one of those above. */
export const packed = (model, way) => (model << WAY_BITS) + way
export const modelOf = n => n >> WAY_BITS
export const wayOf = n => n & ((1 << WAY_BITS) - 1)
/** The side alone. A lid, crossed planes and a mark are shown from the block's own place. */
export const sideOf = n => wayOf(n) < LID ? wayOf(n) : 0
/** More than any item can be used. */
export const MOST_USES = 2048

let names
/** What the item `id` of 26.4 is called. */
export const named = id => (names ??= new Map([...newest].map(([name, i]) => [i.id, name]))).get(id)

/**
 * The block states of the pack for `protocol`, as pairs of 26.4's IDs: `looks` are newer blocks, each with
 * the state it borrows, and `real` are states that lent theirs, each with the one that looks the same. `items` are the
 * names of the items that go as another one because of the pack, name => name. `coats` are the newer blocks that stay their stand-in and
 * have displays over it (coats.js): for each block which models each of its states has, { first, model, states: [[`packed`]], pattern }, where blocks
 * with the same `pattern` have the same. `under` has for each state the one the client gets in place of its stand-in while the displays are there, as a state of 26.4, or 0, and `near` whether
 * they are only shown to who is near (under.js). `asides` has for each state of a shelf the one that is there while the player looks at another side than its front. `marks` are those blocks that are drawn as nothing and have a mark for who holds one (marks.js), in the same form.
 * From 1.9 to 1.13.2 a model is an item and how worn it is. There `wears` are those items, by 26.4's IDs, and the
 * `model` of a block is `MOST_USES` times the place of its item among them, plus the wear less 1. On 1.8 a model is a picture that an item carries, times 4, plus how
 * far it is turned (plates.js). There `carriers` are those items, and behind them, as many again, what is worn on a head in place of each.
 */
export function shownOn (protocol, table = fs.readFileSync(TABLE)) {
  let at = 9
  const varint = () => { let n = 0; for (let i = 0; ; i += 7) { const b = table[at++]; n |= (b & 127) << i; if (b < 128) return n } }
  for (let packs = varint(); packs > 0; packs--) {
    const length = varint()
    const next = at + length
    const protocols = Array.from({ length: varint() }, varint)
    if (!protocols.includes(protocol)) { at = next; continue }
    // The SHA-1 of the pack, and of the one that leaves the game its clouds.
    at += 40
    varint()
    for (let turns = varint(); turns > 0; turns--) { varint(); varint() }
    const how = table[at]
    const worn = how === WORN
    at += 5
    const skip = (rows, numbers) => { for (let n = rows * numbers; n > 0; n--) varint() }
    const items = new Map()
    let item = 0
    for (let rows = varint(); rows > 0; rows--) {
      item += varint()
      const as = varint()
      // A further look of one (`LYING` in items.js) isn't an item.
      if (as && item < LYING) items.set(named(item), named(as - 1))
      if (worn) skip(1, 2)
    }
    if (worn) skip(varint(), 4)
    const pairs = []
    let first = 0
    for (let runs = varint(); runs > 0; runs--) {
      first += varint()
      const [count, target, step] = [varint(), varint(), varint()]
      for (let i = 0; i < count; i++) pairs.push([first + i, target + i * step])
    }
    const lent = new Set(pairs.map(p => p[0]))
    const list = one => Array.from({ length: varint() }, one)
    const wears = list(varint)
    const unders = list(varint)
    const patterns = list(() => list(() => ({ code: varint(), models: list(varint) })))
    let block = 0
    const laid = list(() => {
      block += varint()
      const pattern = varint()
      const model = varint()
      const item = varint()
      const states = patterns[pattern]
      return {
        first: block, pattern, model: worn ? item * MOST_USES + model : model, states: states.map(s => s.models),
        // Under a chest there is its stand-in, and something else only while its lid is up.
        under: states.map(({ code, models }) => models.some(n => wayOf(n) === LID) ? 0 : unders[(code >> 5) - 1] ?? 0), near: states.map(({ code }) => (code & 1) === 1)
      }
    })
    const { marks = [], coats = [] } = Object.groupBy(laid, c => c.states.some(models => models.some(n => wayOf(n) >= MARK)) ? 'marks' : 'coats')
    const under = coats.flatMap(c => c.under.map((as, i) => [c.first + i, as])).filter(p => p[1])
    // The table has those among the rest that lies under something, and the engine finds each by the way the shelf faces (`iron_under` in engine/steps/s777_778/aside.calx).
    const spare = new Map(unders.filter(as => !under.some(p => p[1] === as)).map(as => [stands(as), as]))
    const shelves = coats.flatMap(c => stateOf(c.first)[0].endsWith('_shelf') ? c.states.map((_, i) => c.first + i) : [])
    const asides = shelves.flatMap(id => spare.has(stands(id)) ? [[id, spare.get(stands(id))]] : [])
    return { looks: pairs.filter(p => lent.has(p[1])), real: pairs.filter(p => !lent.has(p[1])), items, coats, marks, under, asides, wears: worn ? wears : [], carriers: how === SWAP ? wears : [] }
  }
  return { looks: [], real: [], items: new Map(), coats: [], marks: [], under: [], asides: [], wears: [], carriers: [] }
}

/** The way state `id` of 26.4 faces, and whether it is in water. */
const stands = id => { const [, { facing, waterlogged }] = stateOf(id); return `${facing} ${waterlogged}` }

/** State `id` of 26.4 as a command has it: `oak_log[axis=x]`. */
export function stateText (id) {
  const [name, props] = stateOf(id)
  const list = Object.entries(props).map(p => p.join('='))
  return list.length ? `${name}[${list}]` : name
}
