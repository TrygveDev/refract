// A town of newer blocks, away from the village: streets between rows of stairs, slabs, walls and bars that older games have only
// stand-ins for. From 1.9 on the ones nearest to a player have armor stands over them, up to 512, and from 1.19.4 on displays, up to 1,024
// (docs/dev/LEGACY_TEXTURES.md). The floor is there for 1.8, which has armor stands over whole blocks alone, up to 256.
import { FLOOR } from './player.js'

const HALF = 47
/** Its middle, farther from the village than anybody sees. */
export const TOWN = { x: 400, z: 0 }
const ROW = 4
/** How far a player runs along a street, and back. */
export const WALK = 60
const KINDS = ['lime_wool_stairs', 'calcite_wall', 'cinnabar_brick_stairs', 'copper_bars', 'sulfur_brick_slab[type=top]', 'polished_calcite_stairs[facing=south]', 'poplar_fence', 'snow_brick_stairs[half=top]',
  'yellow_concrete_stairs[facing=west]', 'cinnabar_wall', 'oxidized_copper_bars', 'polished_sulfur_stairs[facing=east]', 'light_blue_wool_slab', 'snow_brick_wall', 'poplar_stairs[facing=south]', 'copper_lantern']
const ROWS = Math.floor(2 * HALF / ROW)
/** What a forest of flowers has on a quarter of its ground: newer ones, and the one that lends them its form (docs/dev/LEGACY_TEXTURES.md, "Within reach"). */
const FLOWERS = ['cornflower', 'blue_orchid', 'lily_of_the_valley', 'torchflower', 'blue_orchid', 'wither_rose', 'golden_dandelion', 'closed_eyeblossom']

/** Where the street of player `n` begins. */
export const streetOf = n => ({ x: TOWN.x - WALK / 2 + 0.5, y: FLOOR + 1, z: TOWN.z - HALF + ROW * (n * 7 % ROWS) + 2.5 })

/** The commands that build it: a floor, and rows three blocks high of a kind for each eight blocks. Or a meadow in its place, with the rows one flower high. */
export function townCommands (meadow = false) {
  const [west, east, north, south] = [TOWN.x - HALF, TOWN.x + HALF, TOWN.z - HALF, TOWN.z + HALF]
  const all = [`fill ${west} ${FLOOR} ${north} ${east} ${FLOOR} ${south} minecraft:${meadow ? 'grass_block' : 'polished_blackstone_bricks'}`]
  for (let row = 0; row < ROWS; row++) {
    const z = north + row * ROW
    for (let i = 0, x = west; x + 7 <= east; i++, x += 8) all.push(`fill ${x} ${FLOOR + 1} ${z} ${x + 7} ${FLOOR + (meadow ? 1 : 3)} ${z} minecraft:${meadow ? FLOWERS[(i * 3 + row) % FLOWERS.length] : KINDS[(i * 5 + row * 3) % KINDS.length]}`)
  }
  return all
}
