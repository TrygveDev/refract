// What an older game puts down by itself for who holds a newer plant with the pack, until the server has answered.
//
// Such a plant goes as the item of a block that stands where the plant does, and the item says which state of that it puts down (`block_state`, engine/steps/s777_778/items.calx). The pack draws
// the plant on that state, which nothing else is on. So the plant is there at the click. Where the game thinks that its block can't go, it leaves the click to the server, and the plant is there
// once that has answered, as without this. (`BlockItem.place`, `CactusBlock.canSurvive`, `BushBlock.mayPlaceOn` and `GrowingPlantBlock.canSurvive`, 1.16.1 to 1.21.4 jars.)
//
// From 1.19.4 on, where cacti and saplings have states to spare:
// - A cactus stands on cacti and on sand, and so do a cactus flower and dry grass. What they stand on besides, such as dirt, waits for the server.
// - A sapling stands on just what a firefly bush does.
//
// Before that a dried ghast is on the cacti and other saplings are on the saplings. The vines of the Nether have 25 states each to spare, from 1.16 on:
// - A weeping vine hangs from whatever has a whole side below, as pale moss, a spore blossom and hanging roots do. One tuft below another waits for the server.
// - A twisting vine stands on whatever has a whole side above. A spike stands there too, and hangs where nothing is below it, which waits for the server. So does a cactus flower on a cactus. Dry grass and a firefly bush need
//   sand or dirt, so a click on a stone shows one for a moment. That the server takes it back is nothing new to who plays there: it is the same with every newer block that goes as another.
// - A propagule of 1.19 stands on dirt and on clay, so the bush is one there.
//
// 1.14 to 1.15.2 have no such vines, and their saplings and canes have plants on them for good (blocks.js). Leaves go anywhere and sound like a plant when they are put down, so all plants are birch leaves there, in one of the states no birch
// ever has. A spike or dry grass with nothing below it shows for a moment until the server has answered, as above. A spike stands on a plate of iron, which needs a block below it, as it does itself: under a ceiling, where it hangs, the click waits.
//
// A big dripleaf turns to the player the other way around from a campfire (`getStateForPlacement` of both, 1.14.4 to 26.4.1 jars). Hay under a campfire that is out shows nothing. A lectern turns as the leaf does, but the game leaves out
// the side of the block below it, and one would look into the ground there. A small dripleaf is two blocks high. Only doors and tall flowers put down both, and every state of a door that is to spare shows a newer door (`twoHigh` in
// tests/harness/lib/item-acts.js). What makes light and is seen by nobody is a string with nothing on it, as that stops nobody either and goes in the air.
//
// Glow berries are eaten too, which a vine isn't, and what is both here grows in the ground. What turns to the side it is clicked on, as amethyst and ice crystals do, would show turned another way first. No block that these games have to spare turns like that.
// Wildflowers, leaf litter and resin have nothing like it. A second flower or leaf goes in the same place as the first, and a game that doesn't know so would show it in the place beside that for a moment,
// whenever a side is clicked. No block with a state to spare goes on each of the six sides that resin does.
//
// A shelf mushroom grows out of the wall that is clicked. So does an iron trapdoor from 1.19.3 on (`usedAs` in items.js), and before that nothing else goes on a hopper that a signal has locked. A hopper's foot points to the wall
// (`HopperBlock.getStateForPlacement`, 1.14.4 to 1.19.2 jars). At a click on a floor or a ceiling, where no mushroom grows, the foot points down, and the pack draws nothing there until the server has answered.
import { way } from './match.js'
import { unseen } from './under.js'

/** The first protocol whose items can say which state they put down (1.14), with vines of the Nether (1.16), with candles and dripleaves (1.17), with propagules (1.19) and with cacti and saplings to spare for this (1.19.4). */
const [SAID, VINES, LEAFY, PROPAGULES, SAPLINGS] = [477, 735, 755, 759, 762]
const twisting = (name, age, to, look) => ({ name, as: 'twisting_vines', props: { age: String(age) }, look, from: VINES, to })
const WALLS = [['north', 'south'], ['east', 'west'], ['south', 'north'], ['west', 'east']]
const weeping = (name, age, more) => ({ name, as: 'weeping_vines', props: { age: String(age) }, from: VINES, to: LEAFY - 1, ...more })
const FACING = ['north', 'east', 'south', 'west']
const BEHIND = { north: 'south', east: 'west', south: 'north', west: 'east' }
// Birch leaves in the n-th of the states that are to spare: those a player has put there, one to seven blocks from a trunk, and then those that grew two to seven from one.
const leaves = (name, n, look) => ({ name, as: 'birch_leaves', props: { distance: String(n < 7 ? n + 1 : n - 5), persistent: String(n < 7) }, look, from: SAID, to: VINES - 1 })
const plate = (name, power, look) => ({ name, as: 'heavy_weighted_pressure_plate', props: { power: String(power) }, look, from: SAID, to: VINES - 1 })
const STANDS = { vertical_direction: 'up', thickness: 'tip', attached: 'true', waterlogged: 'false' }

/**
 * The item, the item it goes as, and the state of that one's block, for the clients `from` to `to`. `look` says which of its looks is there first, if that isn't the usual one. Where the game sets the rest of the state by the
 * side that is clicked, `sides` has each of those with its look, or null for none, which has crumbs of `bits` at most. `held` is the item where that isn't called as its block is. The engine has the same (`AT_THE_CLICK` in engine/steps/s777_778/items.calx).
 */
export const CLICKS = [
  { name: 'cactus_flower', as: 'cactus', props: { age: '15' }, from: SAPLINGS },
  { name: 'short_dry_grass', as: 'cactus', props: { age: '14' }, from: SAPLINGS },
  { name: 'tall_dry_grass', as: 'cactus', props: { age: '13' }, from: SAPLINGS },
  { name: 'firefly_bush', as: 'acacia_sapling', props: { stage: '1' }, from: SAPLINGS },
  weeping('pale_hanging_moss', 25, { look: { tip: 'true' }, to: undefined }),
  { name: 'firefly_bush', as: 'mangrove_propagule', props: { age: '3', hanging: 'false', stage: '1', waterlogged: 'false' }, from: PROPAGULES, to: SAPLINGS - 1 },
  twisting('firefly_bush', 25, PROPAGULES - 1),
  twisting('short_dry_grass', 24, SAPLINGS - 1),
  twisting('tall_dry_grass', 23, SAPLINGS - 1),
  twisting('cactus_flower', 22, SAPLINGS - 1),
  // A spike that stands on a block, and an icicle has a foot there.
  twisting('pointed_dripstone', 21, 754),
  twisting('sulfur_spike', 20, 754),
  twisting('icicle', 19, 754, STANDS),
  weeping('spore_blossom', 24),
  weeping('hanging_roots', 23),
  { name: 'shelf_mushroom', as: 'hopper', props: { enabled: 'false' }, sides: [...WALLS.map(([foot, facing]) => [{ facing: foot }, { facing, age: '0' }]), [{ facing: 'down' }, null]], bits: 'block/shelf_mushroom_particle', from: SAID, to: 760 },
  ...['short_dry_grass', 'tall_dry_grass', 'firefly_bush', 'warped_fungus', 'crimson_roots', 'warped_roots', 'nether_sprouts', 'twisting_vines', 'cactus_flower', 'weeping_vines', 'spore_blossom'].map((name, n) => leaves(name, n)),
  leaves('pale_hanging_moss', 11, { tip: 'true' }),
  leaves('hanging_roots', 12),
  plate('pointed_dripstone', 15),
  plate('sulfur_spike', 14),
  plate('icicle', 13, STANDS),
  {
    name: 'big_dripleaf',
    as: 'campfire',
    props: { lit: 'false', signal_fire: 'true' },
    sides: FACING.flatMap(facing => ['false', 'true'].map(waterlogged => [{ facing, waterlogged }, { facing: BEHIND[facing], tilt: 'none', waterlogged }])),
    from: SAID,
    to: LEAFY - 1
  },
  { name: 'light', as: 'tripwire', held: 'string', props: { attached: 'true', disarmed: 'true', east: 'true', north: 'true', powered: 'true', south: 'true', west: 'true' }, sides: [[{}, null]], from: SAID, to: LEAFY - 1 }
]

/** Those of CLICKS for a client of `protocol`. */
export const clicksOf = protocol => CLICKS.filter(({ from, to = Infinity }) => protocol >= from && protocol <= to)

/** What the item `name` goes as on a client that lacks it, or undefined. */
export const clickedAs = (name, protocol) => clicksOf(protocol).filter(c => c.name === name).map(({ as, held = as }) => held)[0]

/** The carriers of `spare` that are kept for this where these blocks are `missing`: [{ block, look, carrier }], without a look where nothing is to be seen. */
export function keptForClicks (spare, missing, protocol) {
  return clicksOf(protocol).flatMap(({ name, as, props, look, sides = [[{}, look]], bits }) => {
    const block = missing.find(b => b.name === name)
    if (!block) return []
    const is = (those, wanted) => Object.entries(wanted).every(([k, v]) => those[k] === v)
    return sides.map(([side, which]) => {
      const carrier = spare.find(c => c.block === as && is(c.props, { ...props, ...side }))
      if (!carrier) throw new Error(`no state of ${as} is left for ${name}`)
      return { block, look: which === null ? null : block.looks.find(l => which ? is(l.props, which) : l.usual), carrier, bits }
    })
  })
}

/** Those of `keptForClicks` as blocks.js has what it shows. No state of the server's goes as one, so the looks have none. */
export const putDown = (clicks, protocol) => clicks.map(({ block, look, carrier, bits }) => {
  if (!look) return unseen(carrier, bits)
  const how = way(look, carrier, protocol)
  if (how !== 'whole' && how !== 'pieces') throw new Error(`${carrier.block} can't show ${block.name}: ${how}`)
  return { block, looks: [{ look: { ...look, states: [] }, carrier, how }] }
})
