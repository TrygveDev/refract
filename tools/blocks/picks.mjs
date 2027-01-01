#!/usr/bin/env node
// What a middle click on each block gives, and which blocks nobody can aim past, for `engine/picks.calx`: an older game picks by
// itself, from the stand-in it is shown. Which items an older game uses up to 5 blocks away before the server has a say, for
// `engine/pours.calx`. And which blocks take every click and which items end one, for `engine/taken.calx`.
//
//   node tools/blocks/picks.mjs
//
// Writes engine/gen/picks.calx out of shapes.bin and the names of 26.4. It needs no Minecraft. Run it again after a change to
// either: a test compares it with the file.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { blocks, itemId, items, states } from '../textures/data.js'
import { shapesOf } from './shapes.mjs'

/** Where it is written. */
export const FILE = new URL('../../engine/gen/picks.calx', import.meta.url)

/**
 * The blocks that give another item than the one of their name (`getCloneItemStack` of 26.4.1's blocks, and `Item.BY_BLOCK`),
 * or none.
 */
const GIVES = {
  attached_melon_stem: 'melon_seeds',
  attached_pumpkin_stem: 'pumpkin_seeds',
  bamboo_sapling: 'bamboo',
  beetroots: 'beetroot_seeds',
  big_dripleaf_stem: 'big_dripleaf',
  carrots: 'carrot',
  cave_vines: 'glow_berries',
  cave_vines_plant: 'glow_berries',
  cocoa: 'cocoa_beans',
  frosted_ice: null,
  lava_cauldron: 'cauldron',
  melon_stem: 'melon_seeds',
  pitcher_crop: 'pitcher_pod',
  potatoes: 'potato',
  potted_azalea_bush: 'azalea',
  potted_flowering_azalea_bush: 'flowering_azalea',
  powder_snow: 'powder_snow_bucket',
  powder_snow_cauldron: 'cauldron',
  pumpkin_stem: 'pumpkin_seeds',
  redstone_wire: 'redstone',
  sweet_berry_bush: 'sweet_berries',
  tall_seagrass: 'seagrass',
  torchflower_crop: 'torchflower_seeds',
  tripwire: 'string',
  water_cauldron: 'cauldron',
  wheat: 'wheat_seeds'
}
/** What no middle click finds or gives. */
const NOTHING = new Set(['air', 'cave_air', 'void_air', 'water', 'lava', 'bubble_column', 'fire', 'soul_fire', 'moving_piston', 'nether_portal', 'end_portal', 'end_gateway'])

/** The name of the item that a middle click on block `name` in a state with `props` gives in 26.4.1, or none. */
export function given (name, props = {}) {
  if (NOTHING.has(name)) return null
  if (name in GIVES) return GIVES[name]
  if (name === 'piston_head') return props.type === 'sticky' ? 'sticky_piston' : 'piston'
  if (name.endsWith('candle_cake')) return 'cake'
  return [name, name.replace(/(^|_)wall_/, '$1'), name.replace(/^potted_/, ''), name.replace(/_plant$/, '')].find(n => items.has(n)) ?? null
}

/** The items that aim for themselves, and change a block or the stack at once on the game's own side (`Item.getPlayerPOVHitResult`). */
export const POURED = [...items.keys()].filter(name => /(?:^|_)(?:bucket|boat|raft)$|^(?:lily_pad|frogspawn|glass_bottle)$/.test(name) && name !== 'milk_bucket')

/** The items an old game places two blocks high by itself. The head of a bed it leaves to the server. */
export const TALL = [...items.keys()].filter(name => /_door$|^(?:sunflower|lilac|rose_bush|peony|tall_grass|large_fern|small_dripleaf|pitcher_plant)$/.test(name))

/**
 * The blocks that do something by themselves when somebody clicks them with a stack in the hand (the classes of 26.4.1 with a `useWithoutItem` or a
 * `useItemOn` of their own that needs no certain item).
 */
export const REACTING = [...blocks.keys()].filter(name => !/^(?:iron|metal)_/.test(name) && (
  /(?:^|_)(?:bed|door|trapdoor|fence_gate|button|chest|shulker_box|sign|anvil|furnace|cake|shelf|command_block)$/.test(name) ||
  /^(?:smoker|barrel|beacon|bell|brewing_stand|cartography_table|chiseled_bookshelf|comparator|composter|crafter|crafting_table|daylight_detector|decorated_pot|dispenser|dropper|dragon_egg|enchanting_table|grindstone|hopper|jigsaw|jukebox|lectern|lever|loom|note_block|redstone_wire|repeater|respawn_anchor|smithing_table|stonecutter|structure_block|sweet_berry_bush|cave_vines|cave_vines_plant)$/.test(name)))

/**
 * Those that take every click in the player's own game, whatever is in the hand, and stand for newer blocks (`clicks` in tools/textures/carriers.js, and a daylight detector for a sculk sensor without the pack). The game swings the arm
 * and sends nothing more, from 1.8 on (`Minecraft.startUseItem`).
 */
export const TAKING = ['note_block', 'dispenser', 'dropper', 'crafter', 'hopper', 'daylight_detector', ...[...blocks.keys()].filter(name => name.endsWith('_trapdoor') && !/iron|copper/.test(name))]

/**
 * The items that end a click on a block, done or not: 26.4.1's `Item.useOn` gives `SUCCESS` or `FAIL` for them and never `PASS`, so its game goes on to nothing else. Every block does too, but for what is laid on water.
 */
export const ENDING = [...items.keys()].filter(name => /_(?:minecart|spawn_egg|cushion)$|^(?:minecart|flint_and_steel|fire_charge|armor_stand|end_crystal|(?:glow_)?item_frame|painting|debug_stick|brush)$/.test(name))

/** The tools that do nothing in the air (no `Item.use` of their own in 26.4.1), so the other hand has its turn in the same click. */
export const IDLE = [...items.keys()].filter(name => /_(?:sword|pickaxe|axe|shovel|hoe)$/.test(name))

/**
 * The items that do their work at once in the air (`Item.use` of 26.4.1 and those that have their own, and an `equippable` that swaps places with what is worn). The server never says that the player uses one, so nothing tells whether it was taken.
 */
export const AT_ONCE = [...items.keys()].filter(name => /_(?:boat|raft|bucket|helmet|chestplate|leggings|boots)$|^(?:(?:brown_|blue_)?egg|snowball|ice_ball|ender_pearl|ender_eye|experience_bottle|splash_potion|lingering_potion|wind_charge|fishing_rod|map|knowledge_book|writable_book|written_book|elytra|firework_rocket)$/.test(name) && !/^(?:milk|powder_snow)_bucket$/.test(name))

/** The runs of the states of the blocks `names`: the first and the last of each, in order. */
function runsOf (names) {
  const out = []
  const all = names.map(name => [...states(blocks.get(name))].map(([id]) => id)).map(ids => [Math.min(...ids), Math.max(...ids)])
  for (const [first, last] of all.sort((a, b) => a[0] - b[0])) {
    if (out.at(-1)?.[1] === first - 1) out.at(-1)[1] = last
    else out.push([first, last])
  }
  return out
}
const [reacting, taking] = [runsOf(REACTING), runsOf(TAKING)]

const whole = '[[0,0,0,16,16,16]]'
const shapes = shapesOf(779)
const runs = []
for (const [name, block] of blocks) {
  for (const [id, props] of states(block)) {
    const item = given(name, props)
    const says = (item ? itemId(item) : 0) * 2 + (JSON.stringify(shapes[id].aim) === whole ? 1 : 0)
    if (runs.at(-1)?.says !== says) runs.push({ first: id, says, name })
  }
}
if (Math.max(...runs.map(r => Math.max(r.says, r.first))) > 0xffff) throw new Error('it no longer fits')

const lines = ids => Array.from({ length: Math.ceil(ids.length / 24) }, (_, i) => `    ${ids.slice(i * 24, i * 24 + 24).join(', ')},`).join('\n')

/** The whole file. */
export const SOURCE = `// GENERATED by tools/blocks/picks.mjs from tools/blocks/shapes.bin and the names of 26.4. Do not edit: run it again.

/// What a middle click on each block of 26.4 gives, for \`picks\`, which items aim for themselves, for \`pours\`, which are two blocks high, for \`halves\`,
/// which blocks react to a click, for \`refused\`, and which blocks and items end one, for \`taken\`.
module gen.picks

/// Runs of block states in order: the first times 65536, and the item twice, or 0 for none, and 1 more if the block fills its place
/// for who aims at it.
pub const PICKS: [u32; ${runs.length}] = [
${Array.from({ length: Math.ceil(runs.length / 12) }, (_, i) => `    ${runs.slice(i * 12, i * 12 + 12).map(r => r.first * 65536 + r.says).join(', ')},`).join('\n')}
]

/// The buckets, but for milk, the glass bottle, boats and what is laid on water.
pub const POURED: [i32; ${POURED.length}] = [${POURED.map(itemId).join(', ')}]

/// The doors and tall plants, whose other half is above.
pub const TALL: [i32; ${TALL.length}] = [${TALL.map(itemId).join(', ')}]

/// The states of blocks that do something by themselves when they are clicked: the first and the last of each run, in order.
pub const REACTING: [(i32, i32); ${reacting.length}] = [
${Array.from({ length: Math.ceil(reacting.length / 8) }, (_, i) => `    ${reacting.slice(i * 8, i * 8 + 8).map(([a, b]) => `(${a}, ${b})`).join(', ')},`).join('\n')}
]

/// Those of the blocks that take every click in the player's own game and stand for newer ones there, just as \`REACTING\`.
pub const TAKING: [(i32, i32); ${taking.length}] = [${taking.map(([a, b]) => `(${a}, ${b})`).join(', ')}]

/// The first state of a chiseled bookshelf, whose front alone reacts: 64 for each way it faces, north, south, west and east. And of a respawn anchor, which has one for each charge.
pub const BOOKSHELF: i32 = ${blocks.get('chiseled_bookshelf').minStateId}
pub const ANCHOR: i32 = ${blocks.get('respawn_anchor').minStateId}

/// The items that end a click on a block, done or not, beside those that are one. In order.
pub const ENDING: [i32; ${ENDING.length}] = [
${lines(ENDING.map(itemId).sort((a, b) => a - b))}
]

/// Those that do their work at once in the air, in order. The server never says that the player uses one.
pub const AT_ONCE: [i32; ${AT_ONCE.length}] = [
${lines(AT_ONCE.map(itemId).sort((a, b) => a - b))}
]

/// What is laid on water, which passes a click on a block on, and a rocket, which does so for one who glides.
pub const ON_WATER: [i32; 2] = [${['lily_pad', 'frogspawn'].map(itemId).join(', ')}]
pub const ROCKET: i32 = ${itemId('firework_rocket')}

/// The tools that do nothing in the air, in order.
pub const IDLE: [i32; ${IDLE.length}] = [
${lines(IDLE.map(itemId).sort((a, b) => a - b))}
]
`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(FILE, SOURCE)
  console.log(`${blocks.size} blocks in ${runs.length} runs`)
}
