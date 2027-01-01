// Whole blocks on 1.8, which has neither a state to lend for them nor models that go by how worn an item is (coats.js): over each side of the
// stand-in that lies free an armor stand nobody sees holds up a *plate*, one picture of the newer block (engine/steps/s777_778/plates.calx).
//
// **What is worn on the head** is all that 1.8 lets a pack change of an armor stand: a model says for itself how large it is there and where (`display.head`).
// The game has no spare item with a look of its own, so an item it has carries a picture on the side: its model has the picture as well, a hair inside its
// own faces, where nobody sees it, and on a head all of it is pressed as flat as paper. Whatever is drawn last is on top then: the picture (`COPIES`). So the item looks as ever in
// the hand, in a window, on the ground and in a frame, but on no head. `HATS` has what is worn in its place there.
//
// **Light.** 1.8 lights what is worn by which way its faces look, and the size it gives those by is that of a model's third way alone (`GL_RESCALE_NORMAL`). So an item is lit right only if it
// is pressed along that one, from north to south. What lies flat, such as a slab, has a picture's room on its lower side. So its model stands on its edge in the pack, with that side to the north, and says
// for each place an item is seen in that it is turned back there (`upright`).
import { itemId } from './data.js'
import { PLACES, UV, alphaOf } from './states.js'
import { meanOf } from './far.js'
import { lastOf, resolve, text } from './files.js'
import { BLOCK, lids, onEdge, quarter, seen } from './coats.js'
import { modelOf, packed, wayOf } from './shown.js'

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']

/**
 * The items that carry a picture, by their names in 26.4, each under the one that is worn in its place (which one carries what: `alike`). Those above them carry none, as they are what
 * is worn most: a team's wool, a pumpkin, which snow golems have on too, and what shops and minigames put on show.
 *
 * The petrified oak slab can't be one. 1.8 names a model for it, `old_wood_slab`, and never loads that (`RenderItem.registerItems` and `ModelBakery.registerVariantNames`, 1.8 and 1.8.9 jars), so it is magenta and
 * black with any pack. It is the only item of that game like this.
 */
const HATS = {
  oak_planks: 'spruce_planks birch_planks jungle_planks acacia_planks dark_oak_planks oak_stairs spruce_stairs birch_stairs jungle_stairs acacia_stairs dark_oak_stairs oak_slab spruce_slab birch_slab jungle_slab acacia_slab dark_oak_slab oak_pressure_plate daylight_detector oak_fence spruce_fence birch_fence jungle_fence acacia_fence dark_oak_fence oak_button',
  crafting_table: 'note_block jukebox',
  oak_log: 'spruce_log birch_log jungle_log acacia_log dark_oak_log',
  stone: 'andesite polished_andesite cobblestone mossy_cobblestone gravel bedrock stone_bricks mossy_stone_bricks cracked_stone_bricks chiseled_stone_bricks coal_ore iron_ore gold_ore lapis_ore redstone_ore diamond_ore emerald_ore cobblestone_stairs stone_brick_stairs cobblestone_slab stone_brick_slab smooth_stone_slab stone_pressure_plate infested_stone infested_stone_bricks cobblestone_wall mossy_cobblestone_wall stone_button',
  furnace: 'dispenser dropper piston sticky_piston',
  sandstone: 'sand chiseled_sandstone cut_sandstone end_stone end_portal_frame sandstone_stairs sandstone_slab',
  bricks: 'granite polished_granite terracotta brick_stairs brick_slab',
  glowstone: 'redstone_lamp',
  white_wool: 'diorite polished_diorite snow_block quartz_block chiseled_quartz_block quartz_pillar sea_lantern white_terracotta quartz_stairs quartz_slab white_carpet snow',
  light_gray_wool: 'clay light_gray_terracotta light_gray_carpet infested_cracked_stone_bricks',
  gray_wool: 'mycelium gray_terracotta gray_carpet',
  black_wool: 'obsidian coal_block enchanting_table black_terracotta black_carpet dragon_egg',
  brown_wool: 'dirt coarse_dirt podzol soul_sand brown_mushroom_block nether_bricks brown_terracotta nether_brick_stairs nether_brick_slab brown_carpet nether_brick_fence',
  red_wool: 'red_mushroom_block netherrack nether_quartz_ore redstone_block red_terracotta red_carpet',
  orange_wool: 'red_sand red_sandstone chiseled_red_sandstone cut_red_sandstone command_block orange_terracotta red_sandstone_stairs red_sandstone_slab orange_carpet infested_chiseled_stone_bricks',
  yellow_wool: 'sponge wet_sponge yellow_terracotta yellow_carpet',
  lime_wool: 'lime_terracotta lime_carpet',
  green_wool: 'green_terracotta green_carpet infested_mossy_stone_bricks',
  cyan_wool: 'prismarine prismarine_bricks dark_prismarine cyan_terracotta cyan_carpet',
  light_blue_wool: 'packed_ice light_blue_terracotta light_blue_carpet',
  blue_wool: 'lapis_block blue_terracotta blue_carpet',
  purple_wool: 'purple_terracotta purple_carpet',
  magenta_wool: 'magenta_terracotta magenta_carpet',
  pink_wool: 'pink_terracotta pink_carpet',
  gold_block: 'light_weighted_pressure_plate',
  iron_block: 'heavy_weighted_pressure_plate'
}

/** What 1.8 calls the model of an item where that isn't its name now. */
const FILES = {
  polished_granite: 'granite_smooth', polished_diorite: 'diorite_smooth', polished_andesite: 'andesite_smooth', wet_sponge: 'sponge_wet', note_block: 'noteblock',
  cut_sandstone: 'smooth_sandstone', cut_red_sandstone: 'smooth_red_sandstone', snow_block: 'snow', nether_bricks: 'nether_brick', nether_quartz_ore: 'quartz_ore', quartz_pillar: 'quartz_column',
  stone_bricks: 'stonebrick', mossy_stone_bricks: 'mossy_stonebrick', cracked_stone_bricks: 'cracked_stonebrick', chiseled_stone_bricks: 'chiseled_stonebrick',
  terracotta: 'hardened_clay', light_gray_terracotta: 'silver_stained_hardened_clay', cobblestone_stairs: 'stone_stairs', smooth_stone_slab: 'stone_slab',
  light_gray_carpet: 'silver_carpet', snow: 'snow_layer', oak_pressure_plate: 'wooden_pressure_plate', oak_button: 'wooden_button',
  infested_stone: 'stone_monster_egg', infested_stone_bricks: 'stone_brick_monster_egg', infested_mossy_stone_bricks: 'mossy_brick_monster_egg',
  infested_cracked_stone_bricks: 'cracked_brick_monster_egg', infested_chiseled_stone_bricks: 'chiseled_brick_monster_egg'
}
export const fileOf = name => FILES[name] ?? (/_terracotta$/.test(name) ? name.replace(/_terracotta$/, '_stained_hardened_clay') : name)

/** The items that carry pictures, as { name, hat }. */
export const CARRIERS = Object.entries(HATS).flatMap(([hat, names]) => names.split(' ').map(name => ({ name, hat })))

// Those that are only large enough for a quarter of a picture, stones that go as newer blocks already (`dressStones` in old.js, `redressed`), and what hardly anybody ever has.
const QUARTERS = /^infested_|_(fence|wall|button)$|^dragon_egg$/
export const SMALLER = CARRIERS.filter(c => QUARTERS.test(c.name))
export const LARGER = CARRIERS.filter(c => !QUARTERS.test(c.name))

// How much larger an item is made in its model than it was, around its middle, as a picture on a side four dots wide would else have to be larger on a head than the game allows (`ItemTransformVec3f.Deserializer`). It is as much
// smaller wherever it is seen (`smaller`), but 1.8 and 1.8.1 know nothing of two of those places, and have it a sixth too large there.
const LARGE = 1.16
const large = n => Math.round((8 + (n - 8) * LARGE) * 1e4) / 1e4

// The shape of each item in 1.8, by the model it has in the pack: what of its north side the picture covers, as [left, lower, right, upper], which has to be all of the item, or else one sees the rest
// beside it on a head. `behind` has the sides that look the other way, each as [how deep in the model, left, right, and if it isn't as high as the picture, lower, upper]: on a head they are as near as the picture.
// The first is the nearest behind the north side. `fronts` are what else looks north, the same way. `near` is how deep the north side itself is.
// `flat` are those whose model lies in 1.8, and so stands here (`upright`). `inset`, `copies` and `thick` are `INSET`, `COPIES` and `THICK` for that shape alone, and `turn` is when it is its turn for a picture (`alike`). `small` has the same for a quarter of a side, and with it in how many of 100 near views a patch of the item `shines` through it (`paintOf`). `own` has the boxes of the game's own item, and `large` has them larger (`LARGE`).
// Most blocks go on what is as deep as a block or half of one, so those are cheaper to draw. They can be thicker on a head than a carpet before one sees the item itself, and then need fewer smaller pictures.
const WHOLE = { copies: 8, thick: 1.6e-5, turn: 0 }
const HALF = { copies: 8, thick: 1.2e-5, turn: 1 }
const SHAPES = {
  cube: { ...WHOLE, over: [0, 0, 16, 16], near: 0, behind: [[16, 0, 16]], small: { thick: 1e-5, shines: 1 } },
  enchanting_table: { over: [0, 0, 16, 12], near: 0, behind: [[16, 0, 16]] },
  end_portal_frame: { ...WHOLE, over: [0, 0, 16, 13], near: 0, behind: [[16, 0, 16]] },
  stairs: { ...HALF, flat: true, over: [0, 0, 16, 16], near: 0, behind: [[8, 0, 16], [16, 8, 16]] },
  slab: { ...HALF, flat: true, over: [0, 0, 16, 16], near: 0, behind: [[8, 0, 16]] },
  daylight_detector: { flat: true, over: [0, 0, 16, 16], near: 0, behind: [[6, 0, 16]] },
  pressure_plate: { flat: true, over: [1, 1, 15, 15], near: 6, behind: [[10, 1, 15]], inset: 0.0025 },
  snow: { flat: true, over: [0, 0, 16, 16], near: 0, behind: [[2, 0, 16]], inset: 0.0025 },
  carpet: { flat: true, over: [0, 0, 16, 16], near: 0, behind: [[1, 0, 16]], inset: 0.0025 },
  dragon_egg: {
    small: { shines: 10 }, flat: true, over: [1, 1, 15, 15], near: 3, fronts: [[0, 3, 13, 3, 13], [1, 2, 14, 2, 14]],
    behind: [[8, 1, 15], [11, 2, 14, 2, 14], [13, 3, 13, 3, 13], [14, 5, 11, 5, 11], [15, 5, 11, 5, 11], [16, 6, 10, 6, 10]]
  },
  wall: { small: { shines: 8 }, own: true, over: [4, 0, 12, 16], near: 4, fronts: [[0, 5, 11, 0, 13]], behind: [[12, 4, 12], [16, 5, 11, 0, 13]] },
  fence: {
    small: { thick: 6e-6, shines: 11 }, own: true, large: true, over: [6, 0, 10, 16].map(large), near: large(0), fronts: [[12, 6, 10, 0, 16], [-2, 7, 9, 13, 15], [-2, 7, 9, 5, 7]].map(a => a.map(large)),
    behind: [[4, 6, 10, 0, 16], [16, 6, 10, 0, 16], [18, 7, 9, 13, 15], [18, 7, 9, 5, 7]].map(a => a.map(large))
  },
  button: { small: { shines: 13 }, own: true, large: true, over: [5, 6, 11, 10].map(large), near: large(6), behind: [[10, 5, 11, 6, 10].map(large)] }
}
export const shapeOf = name => SHAPES[name] ? name : /_(stairs|slab|pressure_plate|carpet|wall|fence|button)$/.exec(name)?.[1] ?? 'cube'

// Where a point of a model that lies is once it stands with its lower side to the north, and which side each of its sides is then.
const stood = ([x, y, z]) => [x, 16 - z, y]
const STOOD = { down: 'north', up: 'south', north: 'up', south: 'down', west: 'west', east: 'east' }
const same = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 1e-6)

/** `elements` without the lower side of a box that lies whole on another, and the upper one of what lies whole under one: nobody ever sees it, but on a head it is as near as all the rest. The newest game's stairs go without it too. */
export function outside (elements) {
  const on = (e, o) => e.from[1] === o.to[1] && [0, 2].every(i => e.from[i] >= o.from[i] && e.to[i] <= o.to[i])
  const under = (e, o) => e.to[1] === o.from[1] && [0, 2].every(i => e.from[i] >= o.from[i] && e.to[i] <= o.to[i])
  return elements.map(e => {
    const gone = [...elements.some(o => on(e, o)) ? ['down'] : [], ...elements.some(o => under(e, o)) ? ['up'] : []]
    return gone.length ? { ...e, faces: Object.fromEntries(Object.entries(e.faces).filter(([side]) => !gone.includes(side))) } : e
  })
}

/** The same boxes `LARGE` times as large around the middle, with the same pictures on them. */
export const larger = elements => elements.map(({ from, to, faces, __comment, ...more }) => {
  if (Object.keys(more).length) throw new Error(`a box with ${Object.keys(more)} can't be made larger`)
  return { from: from.map(large), to: to.map(large), faces: Object.fromEntries(Object.entries(faces).map(([side, { cullface, ...f }]) => [side, { ...f, uv: f.uv ?? UV[side]({ from, to }) }])) }
})

/** And how such a model is shown wherever an item is seen, so that it looks as it did with `display`. */
export const smaller = display => Object.fromEntries(SEEN.map(where => {
  const { scale: s = [1, 1, 1], ...rest } = display[where] ?? {}
  return [where, { ...rest, scale: s.map(n => Math.round(n / LARGE * 1e6) / 1e6) }]
}))

/** What `elements` of a model that lies are when it stands: the same boxes with the same pictures the same way round on them. */
export function standing (elements) {
  return elements.map(({ from, to, faces, __comment, ...more }) => {
    if (Object.keys(more).length) throw new Error(`a box with ${Object.keys(more)} can't be stood up`)
    const [a, b] = [stood(from), stood(to)]
    const box = { from: a.map((n, i) => Math.min(n, b[i])), to: a.map((n, i) => Math.max(n, b[i])) }
    return {
      ...box,
      faces: Object.fromEntries(Object.entries(faces).map(([side, { uv, texture, rotation = 0, cullface, ...rest }]) => {
        if (rotation || Object.keys(rest).length) throw new Error(`a side with ${rotation || Object.keys(rest)} can't be stood up`)
        const turn = [0, 1, 2, 3].find(n => [[0, 0], [1, 0], [0, 1]].every(([u, v]) => same(PLACES[STOOD[side]](box, ...quarter(n, u, v)), stood(PLACES[side]({ from, to }, u, v)))))
        return [STOOD[side], { uv: uv ?? UV[side]({ from, to }), texture, ...(turn && { rotation: turn * 90 }) }]
      }))
    }
  })
}

// Every place 1.8.2 and newer have an item in but for a head, by the names 1.8 has for them. 1.8 and 1.8.1 know nothing of the last two.
const SEEN = ['thirdperson', 'firstperson', 'gui', 'ground', 'fixed']

/** How a model that stands is turned wherever an item is seen, so that it looks as the one that lies does with `display`. */
export function upright (display) {
  return Object.fromEntries(SEEN.map(where => {
    const { rotation: r = [0, 0, 0], translation, scale: s = [1, 1, 1] } = display[where] ?? {}
    if (s.some(n => n !== s[0])) throw new Error(`an item that is stretched as ${where} can't be stood up`)
    // `ItemTransformVec3f` turns around y, then x, then z, and before all that the model is laid down again.
    const m = [turn(r[1], 'y'), turn(r[0], 'x'), turn(r[2], 'z'), turn(-90, 'x')].reduce(times)
    const x = Math.asin(Math.max(-1, Math.min(1, -m[1][2])))
    const level = Math.abs(m[1][2]) > 1 - 1e-9
    const [y, z] = level ? [Math.atan2(-m[2][0], m[0][0]), 0] : [Math.atan2(m[0][2], m[2][2]), Math.atan2(m[1][0], m[1][1])]
    return [where, { rotation: [x, y, z].map(n => Math.round(n * 180 / Math.PI * 1e5) / 1e5 + 0), ...(translation && { translation }), scale: s }]
  }))
}

// **Which of them one sees.** Pressed flat, all of the item lies at one depth but for a hair, and what is drawn last is seen where nothing is nearer. But a game works a depth out from the corners of
// what it draws, so two sides in one place differ by a step or two if their corners do, and 1.8 draws the back of what is worn as well (`RendererLivingEntity` turns culling off, 1.8.9 jar).
// So each side of the item that looks to the front or the back has a picture with its very corners, which is never farther than that side. The picture for a back is lit as one, which
// is the same for a wall, but not for a floor. So that it is seldom seen there, the front has the picture `COPIES` times more, each a little smaller than the one before, by so much of a sixteenth of a
// block on each side in turn: one of so many is nearly always nearest. How often something else than the picture was seen, worked out for floors and walls 2 to 16 blocks away: 1 to 2 % of it with
// the smaller ones alone, as it was in Mojang's 1.8.9 too, and hardly any like this, drawn by a graphics card the way 1.8 does (`THICK`, and docs/dev/LEGACY_TEXTURES.md).
// Each picture costs the player time to paint, so there are only as many as it takes. More of them help little: what the item's own side gets wrong it gets wrong against all of them at once. What counts
// is that the picture with its very corners is no farther than that side, and for that it has to lie close to it (`INSET`).
const COPIES = 16
const LESS = 0.05
const SHRINKS = [[1, 0.3, 0.6, 0.1], [0.1, 1, 0.3, 0.6], [0.6, 0.1, 1, 0.3], [0.3, 0.6, 0.1, 1]]
// How far inside the item's own faces, in sixteenths of a block, so that they are what one sees of it in a hand, in a frame or on the ground: that of the pictures with the corners of a side, and how many
// times that the smaller ones are. And how thick all of an item is on a head, in blocks, a cube as well as a carpet. Thinner, a floor shows more of the picture for the back, which is darker there. A side has
// the very numbers of its picture as long as the two are less apart than a number of 32 bits can tell, some 0.0000002 blocks. The farther apart they are once all is pressed, which is by the one times the other, the
// more often they have not, and then the item itself is seen on a whole corner of a block. A player sees that best low over a block they stand before.
//
// In 600 views of a floor from there, on a graphics card, so many of 100 had a patch of the item itself, and of the picture for the back, that fills a fifth of a square of 24 dots or more:
//
//   |                                       | the item | the back's picture |
//   | 16 smaller ones, 0.015, 0.000006      | 3        | 18                 |
//   | 8 smaller ones, 0.015, 0.000018       | 14       | 0                  |
//   | 8 smaller ones, 0.004, 0.000016       | 3        | 1                  |
//
// What that costs is that dots of the picture show on the item itself from some 8 blocks away in another's hand and from 6 on the ground, where it was 12 for both with 0.015. With 0.002 they would from 6 and 4.
const INSET = 0.004
const DEEPER = 4
const THICK = 6e-6
// A quarter of a side takes a fourth of the time to paint, and with fewer pictures it had twice the specks. So it has as many as what is thin. Most of these items are thin themselves, and the picture lies closer to
// them for it: drawn like the 600 views above, 1 of 100 had a patch of a cube, 8 of a wall, 10 of the dragon egg, 11 of a fence and 13 of a button, where it was 6, 37, 48, 53 and 46 with 0.015 and 0.000006.
const paintOf = (shape, part) => {
  const { inset = INSET, copies = COPIES, thick = THICK, small } = SHAPES[shape]
  return part < 1 ? { inset: 0.002, copies: COPIES, thick: 8e-6, ...small } : { inset, copies, thick }
}
// How much larger the picture is than the side of its block, on each edge, in blocks, so that two meet at an edge of it: each is in front of its side (`MIDDLE`), and 1.8 has a stand only at every 32nd of a block.
const GROW = 0.0018

/**
 * Where the middle of a plate is from the joint of the head of a stand that faces north and looks straight on, in blocks. Across it is that far so that a stand's place is one that 1.8
 * has, whichever way it is turned, and that its feet are inside the place beside the block, where the light is taken from. Down and away from the stand it is that far so that
 * the feet are on the very ground of that place, for a side and for the upper one. A game puts no solid block where a living thing is, but one that only touches the block isn't in
 * its way (`AxisAlignedBB.intersectsWith`, 1.8.9 jar). Only for the lower side, and for a picture that lies on its side, they are inside the place. 0.001 less
 * brings the picture that much in front of the side it covers: a game's depths are farther apart than less from 14 blocks on, and one edge of the picture can't lean out (`LEANS` in plates.calx).
 */
export const MIDDLE = [-0.46953, -0.0633, 0.5625 - 0.001]

const SMALL = 0.7
const HEAD = 0.625
const round = n => Math.round(n * 1e6) / 1e6

// The game's own steps to draw what is on the head of a small armor stand, as matrices: `RendererLivingEntity.doRender`, `LayerCustomHead`, `ItemRenderer.renderItem`, which makes it twice as large,
// `ItemTransformVec3f`, and `RenderItem.renderItem`, which makes it half as large again (1.8.9 jar). So a model's translation goes twice as far as its size would have it.
const times = (a, b) => a.map(row => [0, 1, 2, 3].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j] + (j === 3 ? row[3] : 0)))
const move = (x, y, z) => [[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z]]
const scale = (x, y, z) => [[x, 0, 0, 0], [0, y, 0, 0], [0, 0, z, 0]]
function turn (degrees, axis) {
  const [c, s] = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)]
  if (axis === 'x') return [[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0]]
  return axis === 'y' ? [[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0]] : [[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, 0]]
}

/** How high the joint of a small stand's head is above its feet, in blocks, and of one that sneaks. */
export const JOINT = 1.5078125 - SMALL * 1.0625
export const SNEAKS = 0.2

/** Where `point` of a model, in sixteenths, is from the feet of a small stand that wears it, in blocks. `pose` is that of its head, and `head` what the model says for one. */
export function worn (point, { yaw = 180, pose = [0, 0, 0], sneaks = false }, { rotation: r = [0, 0, 0], translation: t = [0, 0, 0], scale: s = [1, 1, 1] } = {}) {
  const all = [
    turn(180 - yaw, 'y'), scale(-1, -1, 1), move(0, -1.5078125, 0), ...sneaks ? [move(0, SNEAKS, 0)] : [], scale(SMALL, SMALL, SMALL), move(0, 1, 0), move(0, 0.0625, 0),
    turn(pose[2], 'z'), turn(pose[1], 'y'), turn(pose[0], 'x'), move(0, -0.25, 0), turn(180, 'y'), scale(HEAD, -HEAD, -HEAD),
    scale(2, 2, 2), move(...t.map(n => n / 16)), turn(r[1], 'y'), turn(r[0], 'x'), turn(r[2], 'z'), scale(...s), scale(0.5, 0.5, 0.5), move(-0.5, -0.5, -0.5)
  ].reduce(times)
  return all.map(([a, b, c, d]) => a * point[0] / 16 + b * point[1] / 16 + c * point[2] / 16 + d)
}

/**
 * What a model of `shape` says for a head, so that its picture is where `MIDDLE` has it, or `over`, upside down there. `part` is how much of the picture's width and height it has: a half, for the
 * left lower quarter of it, is where that quarter of a whole one is.
 */
export function headOf (shape, over = false, part = 1) {
  const { over: [x0, y0, x1, y1], near, behind } = SHAPES[shape]
  const { inset, thick } = paintOf(shape, part)
  const grown = (part + 2 * GROW) / (HEAD * SMALL)
  // As far from its front as that of a cube is the first side that looks the other way.
  const press = Number((thick * 16 / (behind[0][0] - near) / (HEAD * SMALL)).toPrecision(4))
  const head = { rotation: [0, 0, over ? 180 : 0], translation: [0, 0, 0], scale: [round(grown * 16 / (x1 - x0)), round(grown * 16 / (y1 - y0)), press] }
  const middle = [(x0 + x1) / 2, (y0 + y1) / 2, near + inset]
  const at = worn(middle, {}, head)
  // The translation is taken before what the stand does to it, which is a mirror and a size.
  const by = [0, 1, 2].map(i => { const t = [0, 0, 0]; t[i] = 1; const to = worn(middle, {}, { ...head, translation: t }); return to.map((n, j) => n - at[j]) })
  // Who looks at the picture has the stand's right to their left.
  const wants = [MIDDLE[0] + (1 - part) / 2, MIDDLE[1] + JOINT - (1 - part) / 2, MIDDLE[2]]
  head.translation = [0, 1, 2].map(i => { const j = by[i].findIndex(n => Math.abs(n) > 1e-6); return round((wants[j] - at[j]) / by[i][j]) })
  return head
}

/**
 * A lantern is no cube, and pressed flat inside one it would never be seen. It needs an item that nobody knows by its own look. The one is the minecart with a command block, which only operators get, and which goes
 * as `as` then. A stand has it in its hand, as the game puts only blocks on a head (`LayerCustomHead`, 1.8.9 jar). So there is one model for all lanterns, and it is the iron one as it hangs: of 360 in
 * Mojang's structures 308 do. One that stands has the same chain on it, so none of them counts as shown. The torch that is a lantern's stand-in stays under it, as this game works the light of a block out by itself.
 */
export const LAMP = { name: 'command_block_minecart', as: 'minecart', model: 'block/lantern_hanging' }
const isLamp = block => /Lantern/.test(block.facts.class)
/** How a stand is that has one, as the engine puts it there (`standing` in plates.calx): a large one with its arm straight down, its feet in the middle of the lantern's own place, and for one that stands a sixteenth lower. */
export const LAMP_STAND = { yaw: 0, feet: [16, 16, 16], lower: 2 }

/** Where `point` of a model, in sixteenths, is from the feet of a large stand that holds it, in blocks. `hand` is what the model says for a hand (`LayerHeldItem`, and the arm in `ModelArmorStand`, 1.8.9 jar). */
export function held (point, { yaw }, { rotation: r, translation: t, scale: s }) {
  const all = [
    turn(180 - yaw, 'y'), scale(-1, -1, 1), move(0, -1.5078125, 0), move(-5 / 16, 2 / 16, 0), move(-1 / 16, 7 / 16, 1 / 16),
    scale(2, 2, 2), move(...t.map(n => n / 16)), turn(r[1], 'y'), turn(r[0], 'x'), turn(r[2], 'z'), scale(...s), scale(0.5, 0.5, 0.5), move(-0.5, -0.5, -0.5)
  ].reduce(times)
  return all.map(([a, b, c, d]) => a * point[0] / 16 + b * point[1] / 16 + c * point[2] / 16 + d)
}

/** What its model says for a hand, so that it is upright there, as large as a block and in the place its stand is in. */
export function lampHand () {
  const hand = { rotation: [180, 0, 0], translation: [0, 0, 0], scale: [1, 1, 1] }
  const at = held([8, 8, 8], LAMP_STAND, hand)
  const by = [0, 1, 2].map(i => { const t = [0, 0, 0]; t[i] = 1; return held([8, 8, 8], LAMP_STAND, { ...hand, translation: t })[i] - at[i] })
  hand.translation = by.map((n, i) => round(-at[i] / n))
  return hand
}

/**
 * The picture in a model of `shape`: for each side that looks the other way and each further one that doesn't, then smaller and smaller on its front, and last as large as that. `part` is how much of the picture's width
 * and height that is, from its left lower corner on.
 */
export function quadsOf (shape, part = 1) {
  const { over: [left, low, right, high], near, behind, fronts = [] } = SHAPES[shape]
  const { inset, copies } = paintOf(shape, part)
  const [wide, tall] = [(right - left) / 16, (high - low) / 16]
  // How much of the picture is left out to the left, below, to the right and above, in sixteenths of it.
  const one = (side, [a, b, c, d], at) => ({
    from: [left + a * wide, low + b * tall, at].map(round),
    to: [right - c * wide, high - d * tall, at].map(round),
    // What of the picture is there.
    faces: { [side]: { uv: (side === 'north' ? [c, d, 16 - a, 16 - b] : [16 - a, d, c, 16 - b]).map((n, i) => round(i % 2 ? 16 - (16 - n) * part : n * part)), texture: '#new' } }
  })
  const on = ([, x0, x1, y0 = low, y1 = high]) => [(x0 - left) / wide, (y0 - low) / tall, (right - x1) / wide, (high - y1) / tall]
  return [
    ...behind.map(back => one('south', on(back), round(back[0] - inset))),
    ...fronts.map(other => one('north', on(other), round(other[0] + inset))),
    ...Array.from({ length: copies }, (_, n) => one('north', SHRINKS[n % 4].map(m => m * (n + 1) * LESS), round(near + inset * DEEPER))),
    one('north', [0, 0, 0, 0], round(near + inset))
  ]
}

const axisOf = side => [1, 2, 0][side >> 1]

/**
 * The stand that shows a plate on `side` of a block, 0 to 5, with its picture turned by `turn` quarters, as the engine puts it there: which way it faces, the pose of its head, whether it
 * sneaks, which is what makes it lower, and where its feet are from the lowest corner of the block, in 32nds. Of a side that stands only the first two turns are there. The others are for
 * a picture that lies in its item upside down.
 */
export function standFor (side, turn) {
  const stand = side === 0 ? { yaw: (360 - 90 * turn) % 360, pose: [90, 0, 0], sneaks: false }
    : side === 1 ? { yaw: 90 * turn, pose: [-90, 0, 0], sneaks: true }
      : { yaw: [180, 0, 90, 270][side - 2], pose: [0, 0, 90 * turn], sneaks: true }
  const middle = PLACES[SIDES[side]](BLOCK, 0.5, 0.5).map(n => n / 16)
  // The picture of an item is where that of every other is.
  const at = worn([8, 8, INSET], stand, headOf('cube'))
  // Never inside the block: up and down it is the next 32nd away from it.
  return { ...stand, feet: middle.map((n, i) => { const by = (n - at[i]) * 32; return i === axisOf(side) && side < 2 ? (side ? Math.ceil(by) : Math.floor(by)) : Math.round(by) }) }
}

/**
 * How far the corners of the picture that `quad` shows are from where `side` has it when it is turned by `turn` quarters: along the side at most, and out of the block at least, in
 * blocks. The stand is the one for `as` quarters.
 */
export function amiss (quad, head, side, turn, as = turn) {
  const [[of, { uv }]] = Object.entries(quad.faces)
  const stand = standFor(side, as)
  const axis = axisOf(side)
  const out = [0, Infinity]
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const at = worn(PLACES[of](quad, a, b), stand, head).map((n, i) => n + stand.feet[i] / 32)
    const [u, v] = [uv[0] + a * (uv[2] - uv[0]), uv[1] + b * (uv[3] - uv[1])].map(n => n / 16)
    const wants = PLACES[SIDES[side]](BLOCK, ...quarter(turn, u, v)).map(n => n / 16)
    for (const i of [0, 1, 2]) {
      if (i === axis) out[1] = Math.min(out[1], (at[i] - wants[i]) * (side % 2 ? 1 : -1))
      else out[0] = Math.max(out[0], Math.abs(at[i] - wants[i]))
    }
  }
  return out
}

/** How many bits up a plate's number has the place of its item (`PLATE` in engine/textures/looks.calx). */
export const PLATE = 10
/** The side a lantern has there, as it is on none. */
export const LAMP_SIDE = 6

/**
 * The number of the plate that the item at place `item` carries: by how many quarters its picture is turned, on which side it lies, whether that is in the middle of the block (`deep`), and if it is a quarter of a side, which
 * eighth of the block it lies on, from 0 or 1 along each axis. The engine takes it apart again (`plates.calx`).
 */
export const numbered = (item, { side, turn, deep = 0, at = null }) => (item << PLATE) + (at ? 64 + ((at[0] + 2 * at[1] + 4 * at[2]) << 7) : 0) + (deep << 5) + (side << 2) + turn
export function plateOf (number) {
  const [side, turn, deep] = [(number >> 2) & 7, number & 3, (number >> 5) & 1]
  const at = number & 64 ? [7, 8, 9].map(bit => (number >> bit) & 1) : null
  return { item: number >> PLATE, side, turn, deep, at }
}

/** The eighth of a block that a quarter lies on whose stand is where that for the whole side is, turned as often. */
export const lowest = (side, turn) => PLACES[SIDES[side]](BLOCK, ...quarter(turn, 0.25, 0.75)).map((n, i) => i === axisOf(side) ? side % 2 : n > 8 ? 1 : 0)

// How far a plate is from where a whole one is on that side, in halves of a block.
const away = ({ side, turn, deep, at }) => lowest(side, turn).map((n, i) => i === axisOf(side) ? deep * (side % 2 ? -1 : 1) : at ? at[i] - n : 0)

/** The stand for the plate with that number, as `standFor` says it, or as `LAMP_STAND` does. */
export function standOf (number) {
  const plate = plateOf(number)
  if (plate.side === LAMP_SIDE) return { yaw: LAMP_STAND.yaw, pose: [0, 0, 0], sneaks: false, feet: LAMP_STAND.feet.map((n, i) => n - (i === 1 ? LAMP_STAND.lower * plate.turn : 0)) }
  const stand = standFor(plate.side, plate.turn)
  return { ...stand, feet: away(plate).map((n, i) => stand.feet[i] + 16 * n) }
}

// The feet of the stand for a quarter would be a sixteenth of a block outside of its place where that lies on one half of a floor or a ceiling, and the picture as dark as a wall there. So the picture is turned by half on that half, where they are
// inside. The engine can't do so only where there is a wall: of a block that someone puts down it knows nothing but what has pictures around it.
const lit = plate => plate.side < 2 && plate.turn === 0 && plate.at[2] === 1 - plate.side ? { ...plate, turn: 2 } : plate

// How much a player has of a block that looks like itself: how much of a 26.4 world is made of it, and how much is built of it. The first line with a block's name counts, and none is as `USUAL`.
// What is never met without commands gets none.
const WORTH = [
  [0, /^(jigsaw|structure_block|.*command_block|test_.*|dead_.*)$/],
  [20, /^barrel$/],
  [14, /^(crimson|warped)_stem$|^(cherry|mangrove|pale_oak|poplar)_log$/],
  [10, /_planks$|^(white|light_gray|gray|black)_concrete$|^(cobbled_deepslate|deepslate_bricks|deepslate_tiles|polished_blackstone_bricks)$|^stripped_(oak|spruce)_log$/],
  [9, /_concrete$|^(polished_deepslate|tuff_bricks|blast_furnace|smoker)$|^waxed_copper_bulb$/],
  [8, /^stripped_.*_(log|stem)$|^(polished_blackstone|polished_tuff|chiseled_tuff_bricks|chiseled_tuff)$/],
  [7, /^(copper_block|cut_copper|oxidized_copper|oxidized_cut_copper|chiseled_copper|smooth_basalt|shroomlight|crying_obsidian|netherite_block|amethyst_block)$/],
  [6, /copper(_block)?$|^(quartz_bricks|end_stone_bricks|purpur_.*|bone_block|raw_gold_block|bamboo_.*|polished_basalt|nether_gold_ore|deepslate_.*|cracked_.*blackstone.*|chiseled_deepslate|beehive|bee_nest)$|froglight$/],
  [4, /_wood$|_hyphae$|coral_block$|copper_bulb$|_glazed_terracotta$/],
  [2, /_concrete_powder$/],
  [3, /^(chiseled_(resin|nether|sulfur|cinnabar|soulshale|packed).*|cracked_nether.*|suspicious_.*|creaking_heart|crafter)$/]
]
const USUAL = 5
const worthOf = name => (WORTH.find(([, names]) => names.test(name)) ?? [USUAL])[0]

/**
 * The pictures of slabs and stairs, those first that players have most of. Of what is in Mojang's structures the first are those with the most slabs and stairs, counted: deepslate tiles 3,713, purpur 924, oxidized cut copper 804,
 * polished blackstone bricks 751 and deepslate bricks 655. Copper is four blocks for each picture, as what is waxed looks the same. No structure is built of the newer woods. Those are what a player has by the hundred wherever such trees grow.
 */
const PARTS = `deepslate_tiles purpur_block oxidized_cut_copper cut_copper polished_blackstone_bricks deepslate_bricks polished_deepslate cobbled_deepslate weathered_cut_copper exposed_cut_copper
  cherry_planks mangrove_planks pale_oak_planks crimson_planks warped_planks bamboo_planks tuff_bricks polished_tuff poplar_planks white_concrete end_stone_bricks polished_blackstone gray_concrete`.split(/\s+/).map(name => `block/${name}`)

/** Which slabs and stairs of `all` are shown (`parted`), with a quarter of `most` pictures at most, each of which an item carries whole for a block already: { blocks, pictures }. */
export function chooseParts (all, whole, most = SMALLER.length) {
  const pictures = PARTS.filter(p => whole.includes(p) && all.some(one => one.picture === p)).slice(0, most)
  return { pictures, blocks: pictures.flatMap(p => all.filter(one => one.picture === p)) }
}

// What has no upper end, or shows it to hardly anybody: on two sides of one that lies its picture may be upside down, which saves an item for each.
const EITHER_WAY = /(_log|_wood|_stem|_hyphae|bamboo_block|basalt|_pillar|bone_block|froglight|creaking_heart|barrel)$/

/** Which of the blocks `left` are whole ones that plates can show, as [{ block, states }]: `states` has for each the pictures of its six sides, as [name, turn]. */
export function whole (newest, left) {
  const out = []
  for (const { block } of left) {
    const states = new Map()
    const opaque = name => !!alphaOf(newest, name)?.at.every(a => a === 255)
    const fits = block.looks.every(look => {
      if (look.shape.shape !== 'cube' || look.shape.tinted || look.parts.length !== 1) return false
      const part = [look.parts[0]].flat()[0]
      const own = lids(newest, part)
      const all = SIDES.map(side => own[side])
      if (!all.every(Boolean) || !seen(newest, [part]).form.spots.every(onEdge) || !all.every(([name]) => opaque(name))) return false
      for (const id of look.states) states.set(id, all)
      return true
    })
    if (fits && block.looks.length) out.push({ block, states })
  }
  return out
}

/**
 * What a slab or stairs are made of, in halves of a block along each axis: { solid, cells }. `solid` says of [x, y, z] whether that eighth is there. `cells` are the quarters of a side one can see, each as { side, deep, at, of, turn }: `deep`
 * is 1 for one in the middle of the block, `at` is the eighth behind it, `of` its picture's place among those of the model and `turn` how often that is turned there. Null for what is of another shape.
 */
function eighths ({ spots }) {
  const cells = new Map()
  for (const { at, side, lean, of, dot } of spots) {
    const axis = axisOf(side)
    const deep = [side % 2 ? 16 : 0, 8].indexOf(at[axis])
    if (lean || deep < 0) return null
    const eighth = at.map((n, i) => i === axis ? (side % 2) ^ deep : n > 8 ? 1 : 0)
    const key = [side, deep, ...eighth].join()
    if (!cells.has(key)) cells.set(key, { side, deep, at: eighth, of, turns: [0, 1, 2, 3], dots: 0 })
    const cell = cells.get(key)
    if (cell.of !== of) return null
    cell.dots++
    const dotted = [dot >> 12, dot & 4095].map(n => (n + 0.5) / 16)
    cell.turns = cell.turns.filter(turn => PLACES[SIDES[side]](BLOCK, ...quarter(turn, ...dotted)).every((n, i) => i === axis || Math.abs(n - at[i]) < 1e-6))
  }
  const all = [...cells.values()]
  if (!all.length || all.some(c => c.dots !== 64 || !c.turns.length)) return null
  return { solid: ([x, y, z]) => cells.has([y, 0, x, y, z].join()), cells: all.map(({ side, deep, at, of, turns }) => ({ side, deep, at, of, turn: turns[0] })) }
}

/** Which of the blocks `left` are slabs and stairs that plates can show, as [{ block, picture, states }]: all of one is of `picture`, and `states` has the `eighths` of each. */
export function parted (newest, left) {
  const out = []
  for (const { block } of left) {
    if (!/(Slab|Stair)Block$/.test(block.facts.class)) continue
    const states = new Map()
    const of = new Set()
    const fits = block.looks.every(look => {
      if (look.shape.tinted || look.parts.length !== 1) return false
      const { form, pictures } = seen(newest, [[look.parts[0]].flat()[0]])
      form.eighths ??= eighths(form)
      if (!form.eighths) return false
      for (const cell of form.eighths.cells) of.add(pictures[cell.of])
      for (const id of look.states) states.set(id, form.eighths)
      return true
    })
    if (fits && of.size === 1) out.push({ block, picture: [...of][0], states })
  }
  return out
}

/**
 * The plates for `eighths`, as `numbered` has them: one with the whole picture where all of it is seen or hidden behind something, and else one with a quarter for each quarter of a side. On a side in the middle of
 * the block what isn't seen is hidden if the block goes on in front of it.
 */
export function tiles ({ solid, cells }) {
  return [...Map.groupBy(cells, c => `${c.side} ${c.deep} ${c.of} ${c.turn}`).values()].flatMap(those => {
    const [{ side, deep, turn }] = those
    const axis = axisOf(side)
    const before = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => { const at = [a, b]; at.splice(axis, 0, side % 2); return at })
    const whole = before.every(at => (deep && solid(at)) || those.some(c => c.at.every((n, i) => i === axis || n === at[i])))
    if (whole) return [{ side, turn, deep }]
    return those.map(({ at }) => lit({ side, turn, deep, at }))
  })
}

// From which side of the block a plate is shown, as `Model.side` in looks.calx has it. One that lies on a step is always, as its stand is in the block's own place. The others in the middle of a block are as bright as the place beside it too.
const shownFrom = ({ side, deep }) => deep && side === 1 ? 0 : side + 1

// How often the stand for a side turns its picture: one that stands has two of them (`standFor`).
const turnAt = (side, turn) => side > 1 ? turn % 2 : turn

// What a picture is called among those that items carry. Upside down it is another one.
const nameOf = ([picture, turn], side, block) => side > 1 && turn > 1 && !EITHER_WAY.test(block.name) ? `${picture} over` : picture

/**
 * The blocks to show, as many as there are items for, and the pictures `most` items are to carry for them: { blocks, pictures }. The next is always the one a player has most of for each item it
 * still takes, as many blocks have pictures in common: what is waxed looks like what isn't.
 */
export function choose (all, most = LARGER.length) {
  const pictures = new Set()
  // An item that carries a picture for one side does for any, as one on the ground may be turned any way.
  let left = all.map(one => ({ ...one, own: new Set([...one.states.values()].flatMap(sides => sides.map((p, i) => nameOf(p, i, one.block)))), worth: worthOf(one.block.name) })).filter(one => one.worth)
  const blocks = []
  for (;;) {
    const next = left.map(one => ({ one, more: one.own.difference(pictures) })).filter(n => pictures.size + n.more.size <= most)
      .map(n => ({ ...n, value: n.one.worth / (n.more.size + 0.05) })).reduce((a, b) => a && a.value >= b.value ? a : b, null)
    if (!next) break
    for (const name of next.more) pictures.add(name)
    blocks.push(next.one)
    left = left.filter(one => one !== next.one)
  }
  return { blocks, pictures: [...pictures] }
}

/**
 * What goes to what for the least in all, by the least costly ways one after another (Kuhn and Munkres): for each line of `costs` the place of what it gets. No line is longer than another, or shorter than there are lines.
 */
export function cheapest (costs) {
  const [n, m] = [costs.length, costs[0]?.length ?? 0]
  // Counted from 1, with 0 for none. `has` says which line each column is for.
  const [u, v, has, way] = [Array(n + 1).fill(0), Array(m + 1).fill(0), Array(m + 1).fill(0), Array(m + 1).fill(0)]
  for (let i = 1; i <= n; i++) {
    has[0] = i
    const [least, used] = [Array(m + 1).fill(Infinity), Array(m + 1).fill(false)]
    let at = 0
    do {
      used[at] = true
      let [by, next] = [Infinity, 0]
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const cost = costs[has[at] - 1][j - 1] - u[has[at]] - v[j]
        if (cost < least[j]) { least[j] = cost; way[j] = at }
        if (least[j] < by) { by = least[j]; next = j }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[has[j]] += by; v[j] -= by } else least[j] -= by
      }
      at = next
    } while (has[at])
    for (; at; at = way[at]) has[at] = has[way[at]]
  }
  const out = Array(n)
  for (let j = 1; j <= m; j++) if (has[j]) out[has[j] - 1] = j - 1
  return out
}

/** `costs` as `cheapest` takes them, so that the columns are given out by their `turns`: the first lines get those of turn 0, the next ones those of turn 1, and so on. */
export function inTurn (costs, turns) {
  const upTo = turn => turns.filter(t => t <= turn).length
  // More than all the colors together can be apart.
  return costs.map((line, i) => line.map((cost, to) => cost + (turns[to] > 0 && i < upTo(turns[to] - 1) ? 1e9 : 0)))
}

// Which item carries which of `pictures`, as [{ name, hat, picture }]: each is on the one that looks most like it, so that what is seen of the item for once (`COPIES`) is hardly seen as such.
// `choose` has first what a player meets most. Those go on whole blocks, which are cheap to paint and show the item least, then on stairs and slabs, and the last on what still takes `COPIES` (`turn` in `SHAPES`).
// Quarters of a side all cost the same to paint. What they are on shines through more often the thinner it is, so a fence gets a picture of nearly its own color, and what has none goes on an infested stone: pale oak, purpur and warped planks.
function alike ({ newest, client }, pictures, carriers, part = 1) {
  const ofItem = ({ name }) => {
    const { elements, textures } = resolve(client, `item/${fileOf(name)}`)
    const faces = elements.flatMap(e => (SHAPES[shapeOf(name)].flat ? ['down', 'up'] : ['north', 'south']).map(s => e.faces[s]).filter(Boolean))
    return [...new Set(faces.map(f => textures[lastOf(textures, f.texture.slice(1))]))].map(picture => meanOf(client, picture))
  }
  const far = (a, b) => a.reduce((sum, n, i) => sum + (n - b[i]) ** 2, 0)
  const colors = carriers.map(ofItem)
  const costs = pictures.map(picture => { const wants = meanOf(newest, picture.split(' over')[0]); return colors.map(own => Math.max(...own.map(color => far(color, wants)))) })
  const shapes = carriers.map(({ name }) => SHAPES[shapeOf(name)])
  const dealt = part < 1 ? costs.map(line => line.map((cost, i) => cost * shapes[i].small.shines)) : inTurn(costs, shapes.map(({ turn = 2 }) => turn))
  return cheapest(dealt).map((to, i) => ({ ...carriers[to], picture: pictures[i] }))
}

// The names of an item's pictures as the newest game's model of its shape has them. The two have the same faces, but that the newer one leaves out some that lie against others.
function named (name, { elements, textures }, newer) {
  const out = {}
  const same = elements.length === newer.elements.length && elements.every((e, i) => {
    const other = newer.elements[i]
    return e.from.join() === other.from.join() && e.to.join() === other.to.join() && Object.entries(other.faces).every(([side, face]) => {
      const own = e.faces[side]
      const uv = f => (f.uv ?? UV[side](e)).join()
      if (!own || uv(own) !== uv(face) || own.rotation !== face.rotation || own.tintindex !== face.tintindex) return false
      const picture = textures[lastOf(textures, own.texture.slice(1))]
      const key = face.texture.slice(1)
      if ((out[key] ?? picture) !== picture) return false
      out[key] = picture
      return true
    })
  })
  if (!same) throw new Error(`the item ${name} isn't what the newest game has for its shape`)
  return { ...out, particle: textures[lastOf(textures, 'particle')] }
}

/**
 * Puts the plates for the blocks `left` in the pack. Returns what `dressCoats` of coats.js does, for the engine's table. There `items` are those that carry pictures and behind them, as many again, what is
 * worn in the place of each. What a model's number says is in `numbered`. The last item is `LAMP`, whose models are on no side.
 *
 * The pictures that slabs and stairs have come first, and the quarters of them behind those in the same order, so all stairs have one pattern in the table, and all slabs.
 */
export function dressPlates (files, left) {
  const { newest, client } = files
  const { blocks: chosen, pictures } = choose(whole(newest, left))
  if (!chosen.length) return null
  const { blocks: parts, pictures: quarters } = chooseParts(parted(newest, left), pictures)
  const carries = [
    ...alike(files, [...quarters, ...pictures.filter(p => !quarters.includes(p))], LARGER).map(c => ({ ...c, part: 1 })),
    ...alike(files, quarters, SMALLER, 0.5).map(c => ({ ...c, part: 0.5 }))
  ]
  carries.splice(quarters.length, 0, ...carries.splice(pictures.length))
  const numbers = new Map()
  for (const [i, { name, picture, part }] of carries.entries()) {
    const shape = shapeOf(name)
    const { flat, own: boxes, large: grown } = SHAPES[shape]
    const file = fileOf(name)
    const own = resolve(client, `item/${file}`)
    const [real] = picture.split(' over')
    const plate = `plate/${shape}${part < 1 ? '_quarter' : ''}`
    if (flat || boxes) files.put(`assets/refract/models/${plate}.json`, text({ elements: [...flat ? standing(outside(own.elements)) : grown ? larger(own.elements) : own.elements, ...quadsOf(shape, part)] }))
    else files.carried(`block/${shape}`, plate, quadsOf(shape, part))
    files.texture(real)
    files.put(`assets/minecraft/models/item/${file}.json`, text({
      parent: `refract:${plate}`,
      textures: { ...flat || boxes ? Object.fromEntries(Object.keys(own.textures).map(key => [key, own.textures[lastOf(own.textures, key)]])) : named(name, own, resolve(newest, `block/${shape}`)), new: real },
      display: { ...flat ? upright(own.display) : grown ? smaller(own.display) : own.display, head: headOf(shape, picture !== real, part) }
    }))
    numbers.set(`${picture} ${part}`, i)
  }
  const lamps = left.filter(({ block }) => isLamp(block)).map(({ block }) => ({ block, states: new Map(block.looks.flatMap(l => l.states.map(id => [id, l.props.hanging === 'true']))) }))
  files.put(`assets/minecraft/models/item/${LAMP.name}.json`, text({ parent: files.named(LAMP.model), display: { thirdperson: lampHand() } }))
  const patterns = new Map()
  const blocks = []
  const put = (block, states, models) => {
    const ids = [...states.keys()].sort((a, b) => a - b)
    if (ids.at(-1) - ids[0] !== ids.length - 1) throw new Error(`${block.name} has states between those of its looks`)
    const lists = ids.map(id => models(states.get(id)))
    const first = Math.min(...lists.flat().map(n => modelOf(n) >> PLATE)) << PLATE
    const key = JSON.stringify(lists.map(list => [0, ...list.map(n => n - packed(first, 0))]))
    if (!patterns.has(key)) patterns.set(key, patterns.size)
    blocks.push([ids[0], patterns.get(key), first, 0])
  }
  for (const { block, states } of lamps) put(block, states, hangs => [packed(numbered(carries.length, { side: LAMP_SIDE, turn: hangs ? 0 : 1 }), 0)])
  for (const { block, states } of chosen) {
    put(block, states, sides => sides.map((p, side) => packed(numbered(numbers.get(`${nameOf(p, side, block)} 1`), { side, turn: turnAt(side, p[1]) }), side + 1)))
  }
  for (const { block, picture, states } of parts) {
    put(block, states, one => {
      one.plates ??= tiles(one)
      if (one.plates.length > MOST) throw new Error(`${block.name} takes ${one.plates.length} plates`)
      return one.plates.map(plate => packed(numbered(numbers.get(`${picture} ${plate.at ? 0.5 : 1}`), plate), shownFrom(plate)))
    })
  }
  return {
    all: [...chosen, ...parts, ...lamps].map(({ block }) => ({ block, bare: [], some: isLamp(block) })),
    items: [...carries.map(c => itemId(c.name)), itemId(LAMP.name), ...carries.map(c => itemId(c.hat)), itemId(LAMP.as)],
    unders: [],
    patterns: [...patterns.keys()].map(k => JSON.parse(k)),
    blocks: blocks.sort((a, b) => a[0] - b[0]),
    models: carries.map(c => c.name),
    carries
  }
}

// How many plates a block has at most (`PLACES` in laid.calx).
const MOST = 16

/** What the model `item/<file>` is, if the item is to look as `model` says from now on: the same, but one that carries a picture goes on doing so. */
export function redressed (files, file, model) {
  const path = `assets/minecraft/models/item/${file}.json`
  if (!files.files.has(path)) return model
  const { parent, textures, display } = files.files.get(path).json
  files.files.delete(path)
  const { elements, textures: older } = resolve(files.client, model.parent)
  return { parent, textures: { ...named(file, { elements, textures: { ...older, ...model.textures } }, resolve(files.newest, 'block/cube')), new: textures.new }, display }
}

// So that what is right between two numbers of four digits, as many corners are, goes the same way however it was worked out.
const NUDGE = 1.3e-5

/** Where each corner of each picture of a model is as 1.8 shows it in `where`, in blocks. */
export function spots ({ elements, textures, display }, where) {
  const { rotation: r = [0, 0, 0], translation: t = [0, 0, 0], scale: s = [1, 1, 1] } = display[where] ?? {}
  const m = [move(...t.map(n => n / 16)), turn(r[1], 'y'), turn(r[0], 'x'), turn(r[2], 'z'), scale(...s), move(-0.5, -0.5, -0.5)].reduce(times)
  return elements.flatMap(e => Object.entries(e.faces).flatMap(([side, { uv = UV[side](e), texture, rotation = 0 }]) => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => {
    const at = PLACES[side](e, ...quarter(rotation / 90, a, b)).map(n => n / 16)
    const spot = m.map(row => (row[0] * at[0] + row[1] * at[1] + row[2] * at[2] + row[3] + NUDGE).toFixed(4).replace(/^-(0\.0+)$/, '$1'))
    return [textures[lastOf(textures, texture.slice(1))], uv[0] + a * (uv[2] - uv[0]), uv[1] + b * (uv[3] - uv[1]), ...spot].join(' ')
  }))).sort()
}

/** The sides of the item itself in `elements` that would be seen on a head: those along the plate that have no picture with their corners, and any that reach out beside it. */
export function uncovered (elements) {
  const pictures = elements.filter(e => Object.values(e.faces).some(f => f.texture === '#new'))
  const corners = e => [0, 1].map(i => [e.from[i], e.to[i]].join()).join()
  const all = [0, 1].map(i => [pictures.at(-1).from[i], pictures.at(-1).to[i]])
  return elements.filter(e => !pictures.includes(e)).flatMap(e => [
    ...['north', 'south'].filter(side => e.faces[side] && !pictures.some(p => p.faces[side] && corners(p) === corners(e))),
    ...[0, 1].filter(i => e.from[i] < all[i][0] || e.to[i] > all[i][1]).map(i => 'xy'[i])
  ])
}

/**
 * The eighths of its block that the plate with `number` lies on as a stand holds it, whose model has the last picture `quad` and says `head` for a head. Null if it isn't where it should be, or its picture isn't the way round it has
 * there.
 */
export function placed (number, quad, head) {
  const plate = plateOf(number)
  const { side, turn, deep } = plate
  const [stand, axis, by] = [standOf(number), axisOf(side), away(plate)]
  const [[of, { uv }]] = Object.entries(quad.faces)
  const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => {
    const at = worn(PLACES[of](quad, a, b), stand, head).map((n, i) => n + stand.feet[i] / 32)
    const wants = PLACES[SIDES[side]](BLOCK, ...quarter(turn, ...[uv[0] + a * (uv[2] - uv[0]), uv[1] + b * (uv[3] - uv[1])].map(n => n / 16))).map(n => n / 16)
    return { at, off: at.map((n, i) => n - wants[i] - by[i] / 2) }
  })
  if (corners.some(({ off }) => off.some((n, i) => i === axis ? n * (side % 2 ? 1 : -1) < 0.0009 || n * (side % 2 ? 1 : -1) > 0.02 : Math.abs(n) > 0.0031))) return null
  const all = [0, 1].map(a => [0, 1].map(b => [0, 1].map(c => [a, b, c]))).flat(2)
  const [low, high] = [Math.min, Math.max].map(end => [0, 1, 2].map(i => end(...corners.map(c => c.at[i]))))
  return all.filter(at => at[axis] === ((side % 2) ^ deep) && at.every((n, i) => i === axis || (n / 2 + 0.25 > low[i] && n / 2 + 0.25 < high[i])))
}

/**
 * What is wrong with the plates of a finished pack: each must be where its side of the block is, with the picture the newest game has there, and each item that carries one must look as it does without, but on a
 * head. `files` has the pack's and the client's.
 */
export function loose (files, client, newest, { all, items, patterns, blocks, carries }) {
  const out = []
  const models = carries.map(({ name }) => files.json(`models/item/${fileOf(name)}.json`))
  const shapes = models.map(m => files.json(`models/${m.parent}.json`).elements)
  for (const [i, { name, hat }] of carries.entries()) {
    const own = resolve(client, `item/${fileOf(name)}`)
    const { head, ...held } = models[i].display
    const bare = shapes[i].filter(e => !Object.values(e.faces).some(f => f.texture === '#new'))
    const { flat, own: boxes } = SHAPES[shapeOf(name)]
    if (flat || boxes) {
      const its = { elements: bare, textures: models[i].textures, display: held }
      for (const where of SEEN) if (spots(its, where).join() !== spots({ ...own, elements: flat ? outside(own.elements) : own.elements }, where).join()) out.push(`${name} looks another way in ${where}`)
    } else {
      try { named(name, own, { elements: bare }) } catch (error) { out.push(error.message) }
      if (Object.keys(own.display).length !== Object.keys(held).length || Object.entries(own.display).some(([key, value]) => JSON.stringify(held[key]) !== JSON.stringify(value))) out.push(`${name} is held another way`)
    }
    if (carries.some(c => c.name === hat) || items[i] !== itemId(name) || items[items.length / 2 + i] !== itemId(hat)) out.push(`${name} can't be ${hat} on a head`)
  }
  if (items.length !== 2 * carries.length + 2 || items[carries.length] !== itemId(LAMP.name) || items.at(-1) !== itemId(LAMP.as)) out.push('the lantern has no item')
  const known = new Map()
  const lies = (i, side, turn, as) => {
    const key = [i, side, turn, as].join()
    if (!known.has(key)) {
      const quads = shapes[i].filter(e => Object.values(e.faces).some(f => f.texture === '#new'))
      known.set(key, carries[i].part === 1 && quads.length === quadsOf(shapeOf(carries[i].name)).length && quads.every(quad => {
        const [along, off] = amiss(quad, models[i].display.head, side, turn, as)
        // A twentieth of a dot, for how much larger it is (`GROW`) and what a 32nd of a block is off.
        return along < 0.0031 && off > 0.0009 && off < 0.02
      }) && uncovered(shapes[i]).length === 0)
    }
    return known.get(key)
  }
  const wants = new Map(whole(newest, all).map(({ block, states }) => [block, states]))
  // Each quarter of a side one can see has its picture once, and what else a plate covers has the block in front of it.
  const parts = new Map(parted(newest, all).map(one => [one.block, one]))
  let base = 0
  const covered = ({ solid, cells }, picture, list) => {
    const left = new Set(cells.map(({ side, deep, at }) => [side, deep, ...at].join()))
    return list.every(n => {
      const plate = plateOf(base + modelOf(n))
      const { item, side, turn, deep, at } = plate
      if (models[item].textures.new !== picture || uncovered(shapes[item]).length || (carries[item].part < 1) !== !!at || wayOf(n) !== shownFrom(plate)) return false
      const inside = standOf(base + modelOf(n)).feet.every((v, i) => v >> 5 === (i !== axisOf(side) ? 0 : side === 0 ? deep - 2 : side === 1 ? 1 - deep : side % 2 ? 1 : -1))
      return inside && placed(numbered(item, plate), shapes[item].at(-1), models[item].display.head)?.every(eighth => {
        const cell = cells.find(c => c.side === side && c.deep === deep && c.at.join() === eighth.join())
        if (cell) return (cell.turn === turn || (at && side < 2 && cell.turn === (turn + 2) % 4)) && left.delete([side, deep, ...eighth].join())
        return deep && solid(eighth.map((v, i) => i === axisOf(side) ? side % 2 : v))
      })
    }) && !left.size
  }
  for (const [from, pattern, first] of blocks) {
    const { block } = all.find(c => c.block.looks.some(l => l.states.includes(from)))
    if (isLamp(block)) {
      const wrong = block.looks.find(l => l.states.some(id => patterns[pattern][id - from].slice(1).join() !== `${packed(numbered(carries.length, { side: LAMP_SIDE, turn: l.props.hanging === 'true' ? 0 : 1 }) - first, 0)}`))
      if (wrong) out.push(`${block.name} isn't a lantern as ${JSON.stringify(wrong.props)}`)
      continue
    }
    if (parts.has(block)) {
      const { picture, states } = parts.get(block)
      base = first
      const wrong = [...states].find(([id, one]) => !covered(one, picture, patterns[pattern][id - from].slice(1)))
      if (wrong) out.push(`${block.name} isn't covered as it should be in state ${wrong[0]}`)
      continue
    }
    for (const [id, own] of wants.get(block)) {
      const wrong = own.find(([picture, turn], side) => {
        const its = patterns[pattern][id - from][side + 1]
        const { item, side: on, turn: as, deep, at } = plateOf(first + modelOf(its))
        return wayOf(its) !== side + 1 || on !== side || deep || at || models[item].textures.new !== picture || !lies(item, side, turn, as) && !(EITHER_WAY.test(block.name) && side > 1 && lies(item, side, (turn + 2) % 4, as))
      })
      if (wrong) { out.push(`${block.name} has a side in state ${id} that isn't shown as ${wrong}`); break }
    }
  }
  return out
}
