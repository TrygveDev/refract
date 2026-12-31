// Blocks at their full size on the head of an armor stand, for the games from 1.14 to 1.19.3. Those have no displays, and show the blocks that a plugin or a map puts up on the heads of stands
// (engine/steps/s761_762/displays.calx). A head has a block at five eighths of its size. So every item that is a block there gets one number more, whose model is as large as the block and has its middle in the same place.
import fs from 'node:fs'
import { items } from './data.js'
import { bare, resolve, text } from './files.js'
import { above, below } from './mappings.js'

/** The first (1.14) and the last protocol (1.19.3) this is for. */
export const FULL = [477, 761]
/** The first with displays, whose items the step below it counts (1.19.4). */
const DISPLAYS = 762
/** What is added to the number of a newer item for its model at full size, and where those of the client's own items begin, each at the ID it has in 1.19.4 (`FULLER` and `OWN_FULL` in engine/textures/looks.calx). */
export const FULLER = 500000
export const OWN_FULL = 600000
/** How many IDs there may be of either. What comes behind the newer items are other looks of theirs. */
const IDS = 10000

/** How much larger the model is than what a head makes of any (`CustomHeadLayer`, 1.14.4 to 1.19.3 jars): 0.625 times this is one. */
const TIMES = 1.6

// How far a head turns each kind of block about the vertical, because the models of stairs and chests say so (tools/displays/worn.mjs). The engine undoes it, for both sizes.
const TURNS = { b: 0, r: 90, t: 180, l: 270 }

/** The items of 1.19.4 that a head shows as a block, by the engine's own table: from the ID to one of `TURNS`. */
export function shownAsBlocks (source = fs.readFileSync(new URL('../../engine/steps/s761_762/worn.calx', import.meta.url), 'utf8')) {
  const out = new Map()
  let last = -1
  for (const word of source.match(/WORN: str = "([^"]+)"/)[1].split(' ')) {
    const [, kind, item] = /^\d*([-a-z])(\d*)/.exec(word)
    if (kind === '-') continue
    last = item ? Number(item) : last + 1
    if (kind in TURNS && !out.has(last)) out.set(last, kind)
  }
  return out
}

/**
 * Puts the models in the pack of `files` and adds their numbers to `numbers`, by the name of the item in the client: [number, model]. `named` gives that name for an item of 26.4, and `base` is what those numbers begin at.
 * Returns the numbers there are, without `base`.
 */
export function dressFull (files, numbers, named, base) {
  const { newest, client, protocol } = files
  if (protocol < FULL[0] || protocol > FULL[1]) return []
  const all = [...items.values()]
  const [from, down, up] = [above(DISPLAYS, 'item'), below(protocol, 'item'), above(protocol, 'item')]
  const out = []
  for (const [id, kind] of shownAsBlocks()) {
    const item = from[id]
    if (up[down[item]] !== item) continue
    const name = named(all[item].name)
    const list = numbers.get(name) ?? []
    const put = (number, as, model) => {
      files.put(`assets/refract/models/full/${as}.json`, text({ parent: model, display: { head: { rotation: [0, TURNS[kind], 0], scale: [TIMES, TIMES, TIMES] } } }))
      list.push([base + number, `refract:full/${as}`])
      out.push(number)
    }
    const { builtin = '' } = resolve(client, `item/${name}`)
    if (/generated$/.test(builtin)) throw new Error(`${name} is no block on a head`)
    // The newer items that go as this one. Those that go by more than their number are no blocks.
    for (const [number, model, more] of [...list]) {
      const its = number - base
      if (its > 0 && its < IDS && !more) put(its + FULLER, all[its].name, bare(model))
    }
    put(OWN_FULL + id, name, `item/${name}`)
    if (id >= IDS) throw new Error('there are more items than numbers')
    numbers.set(name, list)
  }
  return out.sort((a, b) => a - b)
}
