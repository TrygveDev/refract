// What an older game puts down by itself for who holds a newer plant with the pack, until the server has answered.
//
// Such a plant goes as the item of a block that stands where the plant does, and the item says which state of that it puts down (`block_state`, engine/steps/s777_778/items.calx). The pack draws
// the plant on that state, which nothing else is on. So the plant is there at the click. Where the game thinks that its block can't go, it leaves the click to the server, and the plant is there
// once that has answered, as without this. (`BlockItem.place`, `CactusBlock.canSurvive`, `BushBlock.mayPlaceOn` and `GrowingPlantBlock.canSurvive`, 1.19.4 to 1.21.4 jars.)
//
// - A cactus stands on cacti and on sand, and so do a cactus flower and dry grass. What they stand on besides, such as dirt, waits for the server.
// - A sapling stands on just what a firefly bush does.
// - A weeping vine hangs from what pale moss hangs from. One tuft below another waits for the server.
//
// Wildflowers, leaf litter and resin have nothing like it. A second flower or leaf goes in the same place as the first, and a game that doesn't know so would show it in the place beside that for a moment,
// whenever a side is clicked. No block with a state to spare goes on each of the six sides that resin does.
import { way } from './match.js'

/** The item, the item it goes as, and the state of that one's block. The engine has the same (`AT_THE_CLICK` in engine/steps/s777_778/items.calx). */
export const CLICKS = [
  { name: 'cactus_flower', as: 'cactus', props: { age: '15' } },
  { name: 'short_dry_grass', as: 'cactus', props: { age: '14' } },
  { name: 'tall_dry_grass', as: 'cactus', props: { age: '13' } },
  { name: 'firefly_bush', as: 'acacia_sapling', props: { stage: '1' } },
  { name: 'pale_hanging_moss', as: 'weeping_vines', props: { age: '25' }, look: { tip: 'true' } }
]

// The first protocol (1.19.4) that this is tried with.
const SINCE = 762

/** What the item `name` goes as on a client that lacks it, or undefined. */
export const clickedAs = (name, protocol) => protocol >= SINCE ? CLICKS.find(c => c.name === name)?.as : undefined

/** The carriers of `spare` that are kept for this where these blocks are `missing`: [{ block, look, carrier }]. */
export function keptForClicks (spare, missing, protocol) {
  return CLICKS.filter(({ name }) => clickedAs(name, protocol)).flatMap(({ name, as, props, look: which = {} }) => {
    const block = missing.find(b => b.name === name)
    if (!block) return []
    const is = (those, wanted) => Object.entries(wanted).every(([k, v]) => those[k] === v)
    const carrier = spare.find(c => c.block === as && is(c.props, props))
    if (!carrier) throw new Error(`no state of ${as} is left for ${name}`)
    return [{ block, look: block.looks.find(l => is(l.props, which)), carrier }]
  })
}

/** Those of `keptForClicks` as blocks.js has what it shows. No state of the server's goes as one, so the looks have none. */
export const putDown = (clicks, protocol) => clicks.map(({ block, look, carrier }) => {
  const how = way(look, carrier, protocol)
  if (how !== 'whole' && how !== 'pieces') throw new Error(`${carrier.block} can't show ${block.name}: ${how}`)
  return { block, looks: [{ look: { ...look, states: [] }, carrier, how }] }
})
