// The looks a block display can have that no item has: what hangs, burns or is joined to what is beside it. Before 1.19.4 a stand shows a block by its item (tools/displays/worn.mjs), which is one look of it. These get a model of their
// own in the pack (full.js), and the engine finds it by the state (`SHAPED` and `FORMS` in engine/steps/s761_762/worn.calx). One that is only turned another way is no look of its own: the stand turns it.
import { states } from './data.js'
import { bare } from './files.js'
import { partsOf } from './states.js'

/** The blocks with such looks, what people build with most first. Those with many looks for what they bring aren't there: walls, doors and the corners of stairs. */
const SHAPED = [
  /^(soul_)?lantern$/, /^chain$/, /^(soul_|redstone_)?(wall_)?torch$/, /^(soul_)?campfire$/, /^(redstone_lamp|furnace|smoker|blast_furnace)$/,
  /(^|_)glass_pane$/, /^iron_bars$/, /_fence$/, /(^|_)candle$/
]
const SIDES = ['north', 'east', 'south', 'west']

/** What draws the state with `props` of a block that `definition` has the looks of: `key` is the same for two that are only turned, `turn` is four times the quarter turns about x and those about y, and `props` are those of the one that isn't turned. */
export function lookOf (definition, props) {
  if (definition.multipart) {
    const sides = SIDES.map(side => props[side])
    const ways = [0, 1, 2, 3].map(turn => ({ turn, all: sides.map((_, i) => sides[(i + turn) % 4]) })).map(way => ({ ...way, key: way.all.join() }))
    const { key, turn, all } = ways.reduce((best, way) => way.key < best.key ? way : best)
    return { key, turn, props: { ...props, ...Object.fromEntries(SIDES.map((side, i) => [side, all[i]])) } }
  }
  const [part] = [partsOf(definition, props)[0]].flat()
  return { key: bare(part.model), turn: (part.x ?? 0) / 90 * 4 + (part.y ?? 0) / 90, props }
}

/**
 * The looks of `blocks`, those of a game, whose items `itemOf` gives by the block's name, as { id, name }, and whose files are in `jar`. `looks` has each by its number: [{ block, item, props }], with the item's ID. `words` has a word for each block: its first state and how many
 * it has, its place in `forms`, and the number of its first look. A form has two letters for each state: which look it is, to the base of 36, and as a hexadecimal digit how that is turned. It begins again when there are more states, and has `--`
 * for a state that the item shows.
 */
export function looksOf (blocks, itemOf, jar) {
  const [looks, words, forms] = [[], [], []]
  const which = name => SHAPED.findIndex(one => one.test(name))
  for (const block of blocks.filter(b => which(b.name) >= 0).toSorted((a, b) => which(a.name) - which(b.name) || a.minStateId - b.minStateId)) {
    const definition = jar.json(`blockstates/${block.name}.json`)
    const item = itemOf(block.name)
    const own = bare(jar.json(`models/item/${item.name}.json`).parent ?? '')
    const first = looks.length
    const known = new Map()
    let form = [...states(block)].map(([, props]) => {
      const look = lookOf(definition, props)
      if (look.key === own) return '--'
      if (!known.has(look.key)) {
        known.set(look.key, known.size)
        looks.push({ block: block.name, item: item.id, props: look.props })
      }
      return known.get(look.key).toString(36) + look.turn.toString(16)
    }).join('')
    for (let n = 2; n < form.length; n += 2) if (form.length % n === 0 && form.slice(0, n).repeat(form.length / n) === form) form = form.slice(0, n)
    if (known.size > 36) throw new Error(`${block.name} has ${known.size} looks`)
    if (!forms.includes(form)) forms.push(form)
    words.push([block.minStateId, block.maxStateId - block.minStateId + 1, forms.indexOf(form), first])
  }
  return { looks, words: words.toSorted((a, b) => a[0] - b[0]).map(([from, count, form, first]) => `${from}+${count}/${form}/${first}`), forms }
}
