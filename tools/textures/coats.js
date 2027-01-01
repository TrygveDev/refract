// Blocks no state is left for that a client still gets to see as themselves: the client has the usual stand-in, which it bumps into,
// aims at and digs, and Refract lays a *coat* over it, items on display that draw the newer block (engine/steps/s777_778/coats.calx).
//
// A coat only hides a stand-in it covers whole: one stair another, a wall a wall. And it is as bright as the place it is in. A side that fills one of the block's, such as the
// lower one of stairs or any of a whole block, keeps the light from getting through. The game draws it as bright as the block beside it, so it is a model of its own that is
// shown from there: a ceiling of slabs would else be as bright from below as the roof is from above, and a whole block black.
//
// A block one sees through that only differs from its stand-in by some dots, as brittle ice does from ice by its cracks, has a coat of those dots and nothing else.
import { createHash } from 'node:crypto'
import { alike as same } from '../blocks/boxes.mjs'
import { gray, paint } from './blocks.js'
import { itemId } from './data.js'
import { leans as offBy } from './facts.js'
import { BRIGHT, FLAT_X, LEANS_BACK, ONE_SIDE, bare, lastOf, resolve, shaped, text, turnedBy } from './files.js'
import { bloom, brightens, wilted } from './flowers.js'
import { DEFINED, NAMED } from './items.js'
import { SHADERS } from './shaders.js'
import { dressMark, isMark, wrongMark } from './marks.js'
import { moved as shifted } from './shapes.js'
import { LID, MARK, TURNS, UPRIGHT, modelOf, packed, turnsOf, wayOf } from './shown.js'
import { AXIS, PLACES, UV, alphaOf, facing, leaning, lock, locks, strange, texture, turned } from './states.js'
import { COLORS, PAINTED, tintOf } from './tint.js'
import { wornModel } from './worn.js'

/** The first protocol that can have coats: 1.9, whose models can go by how worn an item is. */
export const COATS = 107

/** The first protocol whose items can say by a number which model they have. */
export const NUMBERED = 477

/** The first protocol with items on display. Before it an armor stand nobody sees wears the item on its head. */
export const DISPLAYS = 762

// What a small stand wears on its head has 0.7 * 0.625 of its size (`CustomHeadLayer`), and its middle is so high above the stand's feet: 1.501
// (`LivingEntityRenderer`) less the way down to the joint of its head, and up again by a quarter of a block (1.14.4, 1.16.5, 1.17.1 and 1.19.3 jars).
export const WORN = 0.7 * 0.625
export const MIDDLE = 1.501 - 0.03125 - 0.7 * 1.0625 + 0.7 * 0.25

/** How far above the floor of its place a stand is whose model is shown from `side`. Why is at `feet` in engine/steps/s777_778/coats.calx, which has the same. */
export const feet = (protocol, side) => protocol >= 735 || (protocol < NUMBERED && side === 1) ? 20 / 4096 : 0.5

/** The number of a coat's model, in `custom_model_data`, is this plus its place among those of its pack. */
export const COAT_NUMBERS = 14100000

// The items a coat goes as. The game looks through all the numbers of an item for each it draws, so they are shared out. All are whole blocks
// without holes, which the game draws without looking for what shines through.
// The one behind them is for what is see-through: from 1.15 on the game draws an item of any other block without that.
const ITEMS = ['stone', 'granite', 'polished_granite', 'diorite', 'polished_diorite', 'andesite', 'polished_andesite', 'cobblestone', 'bedrock', 'bricks', 'mossy_cobblestone', 'obsidian', 'netherrack', 'clay', 'end_stone', 'nether_bricks']
const CLEAR = 'ice'

// How much larger a coat is than what lies under it, on each side, in thousandths of a sixteenth of a block. That is enough for the game to tell which is
// in front where the player can reach, and so little that the frame around the block and the cracks in it still show. Farther off the engine moves
// the whole coat toward the player.
const GROW = 3
// From 1.15 on the game draws a skull nearer to the eye than it is, by 1/4096 of the way (`entityCutoutNoCullZOffset`, 1.16.5 jar), so that it shows on a wall. A head over one is that much larger, for the 16 blocks
// it is shown from.
const OVER_SKULL = 70
const NEARER = 573

// Up to 1.14.4 a game draws what a stand wears from behind too (`LivingEntityRenderer` turns culling off, 1.12.2 and 1.14.4 jars). A leaf has a picture on both sides, one the other's mirror image, so each
// filled the other's holes and a plant looked fuller than it is. There it has one of them, unless a stand-in lies under it, which that one alone wouldn't hide from the other side.
// And as those of a plant lean to neither side, the game gives them 0.74 of their light, where a block of leaves has all of it. So their pictures are as much brighter (`lit`).
const once = ({ protocol }, under) => protocol < NEARER && !!under?.carrier
// So it is from 1.15 on (`minecraft_mix_light` in `light.glsl`, 1.17.1 jar, and seen in 1.16.5 to 1.19.3).
const dims = protocol => protocol >= NEARER && protocol < DISPLAYS
const BACKS = { down: 'up', south: 'north', east: 'west' }

// The sides of an element that is turned by `turn` which it has only from behind, as `add_turned` in engine/textures/turned.calx has it.
function backs ({ from, to, faces }, turn) {
  return Object.keys(faces).filter(side => {
    const now = facing(side, turn)
    const front = Object.keys(faces).find(s => facing(s, turn) === BACKS[now])
    return front && from[AXIS[side]] === to[AXIS[side]] && faces[front].texture === faces[side].texture
  })
}

// Whether an element is a leaf that stands upright, turned by 45 degrees.
const isLeaf = ({ from, to, faces, shade, rotation: r }) => shade === false && r?.axis === 'y' && Math.abs(r.angle) === 45 && Object.keys(faces).every(s => AXIS[s] !== 1 && from[AXIS[s]] === to[AXIS[s]])

// Whether `part` has `picture` on leaves alone that stand upright, turned by 45 degrees. A pitcher plant's have edges too, without a width.
function leafy (jar, { model, x = 0 }, picture) {
  const { textures, elements = [] } = resolve(jar, model)
  const wide = ({ from, to }, side) => from.every((n, i) => i === AXIS[side] || n !== to[i])
  const its = elements.flatMap(e => Object.keys(e.faces).filter(s => wide(e, s) && texture(textures, e.faces[s].texture) === picture).map(s => [e, s]))
  return x % 180 === 0 && its.length > 0 && its.every(([{ from, to, shade, rotation: r }, s]) => shade === false && r?.axis === 'y' && Math.abs(r.angle) === 45 && AXIS[s] !== 1 && from[AXIS[s]] === to[AXIS[s]])
}

// Such a leaf looks as much to the north or south as to the east or west, and a game takes for its light the one that its rounding comes to (`FaceBakery.calculateFacing`). To the north
// and south that is 0.74 and to the others 0.5. So it lies the way that comes to the north or south, as the games' own classes say of all such planes of coats: from 1.15 on they all do then, on
// 1.14.4 all but one side of a lantern's ring, on 1.13 all but one of a calibrated sculk sensor. Up to 1.12.2 they do as they are, but for one side of that ring.
const flat = protocol => protocol < 393 || protocol >= DISPLAYS ? 0 : protocol < 477 ? LEANS_BACK : FLAT_X
// What `turnedBy` leaves out of the model of `parts`, or does to it.
const worn = (files, parts) => (parts.some(p => p.once) ? ONE_SIDE : 0) + (parts.some(p => resolve(files.newest, p.model).elements?.some(isLeaf)) ? flat(files.protocol) : 0)

// Whether `part` has `picture` only where a block draws it without shade, whichever way it looks: a leaf, a torch or a chain.
function shadeless (jar, { model }, picture) {
  const { textures, elements = [] } = resolve(jar, model)
  const its = elements.filter(e => Object.values(e.faces).some(f => texture(textures, f.texture) === picture))
  return its.length > 0 && its.every(e => e.shade === false)
}

// Whether the picture `name` moves. Beside one that doesn't may lie a file that says how it looks from afar.
const moves = (jar, name) => jar.has(`textures/${name}.png.mcmeta`) && !!jar.json(`textures/${name}.png.mcmeta`).animation

// How far a dot of the stand-in may be from one of the coat and still lie under it, in sixteenths of a block. A dot is one wide.
const NEAR = 0.75
const HAIR = 0.01

// Two upright planes from corner to corner (`models/block/cross.json`, and that of dripstone), such as a flower's, are as bright in a block as what looks up, and so are a torch and a chain. On an item every face has the light of where it
// looks, so that a crystal of ice was as dark as a wall in the shade. The game takes for that which side a face is nearest to in the model. So there they lie almost flat, `STRETCH` times as low as they are high, and look up,
// and the display draws the model so many times as high and then turns it (`STRETCH` in engine/steps/s777_778/coats.calx, `TURNS` in shown.js). They lean by 1/60 of a pixel then. With
// 8,192 the game's single precision puts a plane on a wall up to 3.5 thousandths of a pixel beside its place, more than `GROW`, so that dots of the stand-in show. What looks up in the model may look up to 45 degrees
// away from that in the world, and is as bright. So of two planes that lie each has a display of its own.
export const STRETCH = 2048
const TILT = 22.5
const CROSS = [[[0.8, 0, 8], [15.2, 16, 8]], [[8, 0, 0.8], [8, 16, 15.2]]]
// The most dots a face may have that stays dark because it looks down: the foot of a torch.
const DARK = 4
/** Of so many dots of the stand-in that show beside such planes each has the nearest dot of the block itself before it. More would be too many faces for a cave full of them. */
const FEW_DOTS = 4

// Before 1.14 a model goes by how worn an item is (worn.js), so these are items that wear out, by their names in 26.4. Not a helmet, which would be worn and
// not shown, nor the two swords that most newer items go as (items.js). The game looks through all of an item's models for each it draws here
// too, so each has as many as the others, as far as its uses go.
const WORN_ITEMS = [
  ...['diamond', 'iron', 'golden', 'chainmail'].flatMap(kind => ['chestplate', 'leggings', 'boots'].map(part => `${kind}_${part}`)),
  ...['diamond', 'iron', 'stone', 'golden', 'wooden'].flatMap(kind => ['pickaxe', 'axe', 'shovel', 'hoe'].map(part => `${kind}_${part}`)),
  'iron_sword', 'shears'
]

const first = p => [p].flat()[0]
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// In the order the engine has them.
const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']

// Hundreds of looks have the same form and other pictures: all stairs of a kind. A form is worked out once for all games, with a number for each picture
// in its place, so that its thousands of dots are kept once too. How an element is turned is a number, 0 if it isn't.
const leans = new Map([['0', 0]])
// How an element is turned, by the number `leans` has for that. One that is stretched as well has none.
const turns = []
// The same with those that are stretched.
const ways = []
const masks = new Map()
const numbered = (all, name) => all.get(name) ?? all.set(name, all.size).get(name)

// Which dots of a picture show, as a number, or null if there is none.
const maskKnown = new WeakMap()
function maskOf (picture) {
  if (!picture) return null
  if (!maskKnown.has(picture)) {
    const { width, height, at } = picture
    maskKnown.set(picture, numbered(masks, `${width} ${height} ${createHash('sha1').update(Uint8Array.from(at, a => a < 128 ? 0 : 1)).digest('hex')}`))
  }
  return maskKnown.get(picture)
}

const PAINT = new RegExp(`^${PAINTED}$`)

// The elements of a model as a number. Most models are the same in many games, and so are their forms, whose dots are most of what a build has to keep.
const models = new Map()
const modelKnown = new WeakMap()
function numberOf (elements) {
  if (!modelKnown.has(elements)) modelKnown.set(elements, numbered(models, JSON.stringify(elements)))
  return modelKnown.get(elements)
}

const known = new Map()
/**
 * What a player sees of `parts`, with the models of `jar` and the pictures of `drawn`, as { form, pictures }, or null for what a game draws by itself. `form` has
 * the middle of each dot that shows, as { at, side, lean, of, dot }, and the boxes nothing is seen through, as [from, to]. `side` is where it faces, `lean` how its
 * element is turned, `of` which of `pictures` it is from and `dot` which column and row of that. Both are where they would be if their
 * element weren't turned, and a box has a third entry that says how it is. `how` is as `turnedBy` has it: whether a leaf has the picture on one of its sides only, and which way it lies.
 */
export function seen (jar, parts, drawn = jar, how = 0) {
  const list = parts.map(first).map(({ model, x = 0, y = 0, uvlock }) => {
    const { elements = [], textures } = resolve(jar, model)
    const faces = elements.flatMap(e => Object.values(e.faces).map(f => lastOf(textures, f.texture.slice(1))))
    const names = [...new Set(faces)]
    const pictures = names.map(name => texture(textures, `#${name}`)?.replace(PAINT, '$1'))
    return { elements, textures, turn: { x, y }, uvlock: !!uvlock, names, pictures, files: pictures.map(name => alphaOf(drawn, name)), of: faces.map(name => names.indexOf(name)) }
  })
  if (list.some(p => p.files.includes(null))) return null
  const key = JSON.stringify([how, ...list.map(p => [numberOf(p.elements), p.turn, p.uvlock, p.of, p.files.map(maskOf)])])
  if (!known.has(key)) known.set(key, formOf(list, how))
  return { form: known.get(key), pictures: list.flatMap(p => p.pictures) }
}

// How an element is turned in a model that is turned `by`, with its model and by itself, as `turn_of` in engine/textures/turned.calx has it: more than 45 degrees are
// a quarter and some back, and less than a hair is none. `how` says which way a leaf lies.
function turnOf (e, by, how) {
  const r = e.rotation
  let angle = r?.angle ?? 0
  let turn = by
  const back = angle < 0 !== (by.x === 180)
  const aside = () => by.x % 180 === 0 && isLeaf(e) && (how & LEANS_BACK ? !back : how & FLAT_X && (e.from[0] === e.to[0]) !== (by.y % 180 === 0))
  if ((Math.abs(angle) === 45 ? aside() : Math.abs(angle) > 45 && !by.x) && r.axis === 'y' && r.origin[0] === 8 && r.origin[2] === 8) {
    turn = { ...by, y: (by.y + (back ? 90 : 270)) % 360 }
    angle += angle < 0 ? 90 : -90
  }
  return [turn, Math.abs(angle) < 0.01 ? undefined : { ...r, angle }]
}

function formOf (list, how) {
  const spots = []
  const boxes = []
  let before = 0
  for (const { elements, textures, turn: by, uvlock, names, files } of list) {
    for (const e of elements) {
      const [turn, askew] = turnOf(e, by, how)
      let whole = !askew?.rescale
      const way = leaning(askew, turn)
      const lean = numbered(leans, JSON.stringify(way ?? 0))
      if (way && whole) turns[lean] = way
      const gone = how & ONE_SIDE ? backs(e, turn) : []
      if (way) ways[lean] = way
      for (const [side, face] of Object.entries(e.faces)) {
        if (gone.includes(side)) continue
        const which = names.indexOf(lastOf(textures, face.texture.slice(1)))
        const { width, height, at } = files[which]
        const uv = face.uv ?? UV[side](e)
        const size = width / 16
        const { on, back } = uvlock ? lock(side, by) : { on: p => p, back: p => p }
        const ends = [on([uv[0], uv[1]]), on([uv[2], uv[3]])]
        const [u, v] = [0, 1].map(i => [Math.min, Math.max].map(end => Math.round(end(ends[0][i], ends[1][i]) * size * 1e6) / 1e6))
        const to = SIDES.indexOf(facing(side, turn))
        for (let r = Math.floor(v[0]); r < Math.min(Math.ceil(v[1]), height); r++) {
          for (let c = Math.floor(u[0]); c < Math.ceil(u[1]); c++) {
            if (at[r * width + c] < 128) { whole = false; continue }
            const middle = back([[c, u], [r, v]].map(([n, [low, high]]) => (Math.max(n, low) + Math.min(n + 1, high)) / 2 / size))
            const [s, t] = middle.map((n, i) => (n - uv[i]) / (uv[i + 2] - uv[i]))
            const [a, b] = [[s, t], [1 - t, s], [1 - s, 1 - t], [t, 1 - s]][(face.rotation ?? 0) / 90]
            spots.push({ at: turned(PLACES[side](e, a, b), turn), side: to, lean, of: before + which, dot: c * 4096 + r })
          }
        }
      }
      if (whole) {
        const ends = [turned(e.from, turn), turned(e.to, turn)]
        boxes.push([...[Math.min, Math.max].map(end => [0, 1, 2].map(i => end(ends[0][i], ends[1][i]))), ...(way ? [way] : [])])
      }
    }
    before += names.length
  }
  const id = createHash('sha1').update(Float64Array.from(spots.flatMap(({ at: [x, y, z], side, lean }) => [x, y, z, side, lean]))).update(JSON.stringify(boxes)).digest('hex')
  return { id, spots, boxes }
}

// How much of a stand-in may show in the holes of its coat, of all its dots: a door's windows have some of the old one's wood in them, and leaves have leaves.
const THROUGH = 1 / 3
// Scaffolding goes as a ladder, and that lies wholly within its frame. All of it may show there: it is what one climbs in both. What creeps over a wall goes as a vine, whose green isn't theirs. Nor is
// the green of another sapling that of a pale oak's, or an amethyst's pink that of a crystal of ice. The top of a furnace would show where one looks down on the lava in a cauldron.
const mayShow = ({ name }) => ({ scaffolding: 1, lava_cauldron: 0.05, pale_oak_sapling: 0.05, sculk_vein: 0.05, resin_clump: 0.05, glow_lichen: 0.05, ice_crystal: 0.05 })[name] ?? THROUGH

/** Whether `coat` hides `under`, which lies in the same place, but for `most` of its dots in the holes. Both are forms. */
const covered = new Map()
export function covers (coat, under, most = THROUGH) {
  const key = `${coat.id} ${under.id}`
  if (!covered.has(key)) covered.set(key, bared(coat, under))
  const { holes, beyond } = covered.get(key)
  return !beyond && holes <= most
}

// A point after an element is turned as `leaning` gives that, or before it with `back`.
function swung (point, [origin, axis, angle], back = false) {
  const k = axis.indexOf(1)
  const [i, j] = [(k + 1) % 3, (k + 2) % 3]
  const [cos, sin] = [Math.cos, Math.sin].map(f => f((back ? -angle : angle) * Math.PI / 180))
  const [a, b] = [point[i] - origin[i], point[j] - origin[j]]
  const out = [...point]
  out[i] = origin[i] + a * cos - b * sin
  out[j] = origin[j] + a * sin + b * cos
  return out
}

// Where a dot of an element that is turned is, and stretched if it is.
function placed (at, how) {
  if (!how) return at
  const [origin, axis, angle, rescale] = how
  const by = rescale ? 1 / Math.cos(angle * Math.PI / 180) : 1
  return swung(at.map((n, i) => axis[i] ? n : origin[i] + (n - origin[i]) * by), how)
}

// Whether an element is an upright plane from corner to corner, before its model is turned.
const crosses = ({ from, to, rotation: r, faces }) => r?.axis === 'y' && r.angle === 45 && r.rescale && equal(r.origin, [8, 8, 8]) && [0, 2].some(i => from[i] === 8 && to[i] === 8) && Object.values(faces).every(f => f.uv && !f.rotation)
// Those of a part, and what else there is in it: { planes, others }, or null if it has none.
function crossOf (jar, { model, uvlock }) {
  const { elements = [] } = resolve(jar, model)
  const planes = elements.filter(crosses)
  return uvlock || !planes.length ? null : { planes, others: elements.filter(e => !crosses(e)) }
}

// Whether a part is nothing but such planes, as high and wide as a flower's, with a whole picture of 16 by 16 on each.
function isCross (jar, part) {
  const { planes = [], others = [] } = crossOf(jar, part) ?? {}
  const { textures } = resolve(jar, part.model)
  return planes.length === 2 && !others.length && planes.every(({ from, to, faces }, i) => equal([from, to], CROSS[i]) && Object.values(faces).every(f => equal(f.uv, [0, 0, 16, 16]) && alphaOf(jar, texture(textures, f.texture))?.at.length === 256))
}

// Whether what a part of `one` has beside such planes is all that the game itself draws of the part `its`, but for planes of its own: the pot of a plant, over another plant's or an empty one. Then that one shows, as bright as it should be.
function sharesPot (newest, one, client, its) {
  const [a, b] = [[newest, one], [client, its]].map(([jar, part]) => {
    const { textures, elements = [] } = resolve(jar, part.model)
    const all = elements.filter(e => !crosses(e))
    return { turn: [part.x ?? 0, part.y ?? 0], pictures: all.flatMap(e => Object.values(e.faces).map(f => bare(texture(textures, f.texture)))), boxes: all.map(({ from, to, rotation, faces }) => [from, to, rotation, Object.entries(faces).map(([side, f]) => [side, f.uv ?? UV[side]({ from, to }), f.rotation])]) }
  })
  return !!crossOf(newest, one) && a.boxes.length > 0 && equal(a, b) && a.pictures.every(name => cracks(newest, name, client, name)?.length === 0)
}

// The few dots of a stand-in of crossed planes that show beside a block that has them too, as dots of the block: those nearest to them. Empty if there are none, or too many.
function filled (coat, under) {
  const place = s => `${s.side} ${s.lean} ${s.at.map(n => n.toFixed(2))}`
  const there = new Set(coat.spots.map(place))
  const out = under.spots.filter(s => !there.has(place(s)))
  // Each is on both sides of both planes.
  if (out.length > FEW_DOTS * 4) return []
  return out.map(({ at, side, lean }) => {
    const near = coat.spots.filter(s => s.side === side && s.lean === lean).map(s => [Math.hypot(...s.at.map((n, i) => n - at[i])), s.dot]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    return near.length ? { at, side, lean, of: 0, dot: near[0][1] } : null
  }).filter(Boolean)
}

// A cube of one by one, as a number. Two far apart may have the same, so whoever looks one up still has to compare.
const cellOf = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512
const grids = new WeakMap()
// The dots of a coat by the way they face and by cube, and how far they reach. A coat is held to hundreds of stand-ins, each with thousands of dots.
function gridOf (coat) {
  if (!grids.has(coat)) {
    const near = new Map()
    const low = [Infinity, Infinity, Infinity]
    const high = [-Infinity, -Infinity, -Infinity]
    for (const { at, side, lean } of coat.spots) {
      const way = lean * 8 + side
      if (!near.has(way)) near.set(way, new Map())
      const cells = near.get(way)
      const cell = cellOf(Math.floor(at[0]), Math.floor(at[1]), Math.floor(at[2]))
      if (cells.has(cell)) cells.get(cell).push(at)
      else cells.set(cell, [at])
      for (let i = 0; i < 3; i++) { low[i] = Math.min(low[i], at[i]); high[i] = Math.max(high[i], at[i]) }
    }
    grids.set(coat, { near, low, high })
  }
  return grids.get(coat)
}

// Whether one of the dots in `cells` is less than NEAR from `at` along each axis. NEAR is less than one, so it is in the same cube or one beside it.
function besides (cells, at) {
  const [x, y, z] = at.map(Math.floor)
  for (let i = x - 1; i <= x + 1; i++) {
    for (let j = y - 1; j <= y + 1; j++) {
      for (let k = z - 1; k <= z + 1; k++) {
        const there = cells.get(cellOf(i, j, k))
        if (there) for (const p of there) if (Math.abs(p[0] - at[0]) < NEAR && Math.abs(p[1] - at[1]) < NEAR && Math.abs(p[2] - at[2]) < NEAR) return true
      }
    }
  }
  return false
}

// Which part of the dots of `under` shows through `coat`, and which beside it.
export function bared (coat, under) {
  const { near, low, high } = gridOf(coat)
  const bare = under.spots.filter(({ at, side, lean }) => !hidden(at, side, lean))
  // A dot may stick out by one: a torch is as much higher than the lantern over it.
  const beyond = bare.filter(({ at }) => at.some((n, i) => n < low[i] - 1.1 || n > high[i] + 1.1)).length
  return { holes: (bare.length - beyond) / under.spots.length, beyond: beyond / under.spots.length }

  function hidden (at, side, lean) {
    const own = turns[lean]
    const there = own ? swung(at, own) : at
    for (const [from, to, askew] of coat.boxes) {
      const [x, y, z] = askew ? swung(there, askew, true) : there
      if (x > from[0] - HAIR && x < to[0] + HAIR && y > from[1] - HAIR && y < to[1] + HAIR && z > from[2] - HAIR && z < to[2] + HAIR) return true
    }
    const cells = near.get(lean * 8 + side)
    return !!cells && besides(cells, at)
  }
}

// Whether the client can read the elements of a model, as blocks.js has it for looks: turned around one axis.
const plain = (jar, parts) => parts.every(p => (resolve(jar, first(p).model).elements ?? []).every(({ rotation: r }) => !r || r.axis))

// Which dots of picture `name` of the newest game aren't those of the client's `under`.
const cracksKnown = new WeakMap()
function cracks (newest, name, client, under) {
  if (!cracksKnown.has(client)) cracksKnown.set(client, new Map())
  const [known, key] = [cracksKnown.get(client), `${name} ${under}`]
  if (!known.has(key)) known.set(key, strange(newest.read(`textures/${bare(name)}.png`), client.read(`textures/${bare(under)}.png`)))
  return known.get(key)
}

// Of a look that is a whole block: the picture of its stand-in, if that is such a block too and most of its dots are those of the look, false if all are, or null.
function cracked (newest, client, parts, theirs) {
  if (parts.length !== 1 || theirs?.length !== 1) return null
  const [real, its] = [lids(newest, first(parts[0])), lids(client, first(theirs[0]))]
  const pictures = [real, its].map(l => [...new Set(Object.values(l).map(([picture, turn]) => turn ? null : picture))])
  if ([real, its].some(l => Object.keys(l).length !== 6) || pictures.some(p => p.length !== 1 || !p[0])) return null
  const apart = cracks(newest, pictures[0][0], client, pictures[1][0])
  return apart && !apart.length ? false : apart?.length < 171 ? pictures[1][0] : null
}

// Whether a look acts on a state of the client's as in the newest game: the same to bump into and to aim at, but for less than a pixel.
export const acts = (look, is) => same(look.is.collision, is.collision) && same(look.is.outline, is.outline)

// How many states some looks are for.
const many = looks => looks.reduce((n, { states }) => n + states.length, 0)

/**
 * Which of the blocks `left` a coat can show, as [{ block, bare, some, unders, overs }], and why the others can't. `under` gives what the client draws for a
 * state of the newest game, as `partsOf` does, or null. `code` gives for one that goes as what an older game draws by code, such as a sign or a chest, what the newest game has for that, or
 * null: it has the same shape. `bare` are the looks that go without one: up to half of the states where the stand-in lies another way than the block, as a button on the ground does up to
 * 1.12.2 (`some`). A whole block gets one too: up to 1.12.2 there is hardly a state to lend, so that most whole blocks are left, and later those that shine, for which there never is one. But on a
 * display one that is seen through has only the dots its stand-in lacks (`cracked`), and none has one if the client shows it right without: its stand-in has the same picture, or `right` says so of
 * the state. `stands` says that armor stands show the coats. `moved` says whether the client draws a state off its place, by where in the
 * world it is, as flowers and grass are. A coat stands still, and such a stand-in would stick out beside it. But `along` gives for a state and its look how many eighths of a block the client
 * may put the one off that the other is too: there the coat goes along (`leaning`). So it does over one drawn as nothing, which an armor stand gets there too if there is one: no dot of the poppy shows in the holes of a torchflower then.
 *
 * `beneath` (under.js) finds what the client gets in place of a stand-in that would show, and `unders` has what it found for each look. For a chest that is only while its lid is up. Not for a sign: what is written on
 * it is drawn by the block. It is asked too where the stand-in is hidden but acts otherwise than the block (`at` gives what the client has for a state), and what it finds is taken
 * if it is drawn as nothing and acts just as the block does: a sensor lies on a slab, which is as high, and not on a daylight detector. `overs` has the picture of the stand-in for each look of which
 * only the other dots are shown (`cracked`), `fills` the dots that are added to one (`filled`), and `pots` has the looks of which only the plant has to be shown (`sharesPot`). With `most` no more
 * than that part of any stand-in may show.
 * `lent` gives what lies under a look whose stand-in needn't be asked about (signs.js).
 */
export function coated ({ newest, client, left, under: now, at, code = () => null, moved = () => false, along = () => 0, right = () => false, stands = false, beneath = () => null, lent = () => null, most }) {
  const drawn = ([parts, theirs]) => theirs ? seen(newest, theirs) : parts && seen(client, parts)
  const out = []
  const not = []
  for (const { block } of left) {
    const bare = []
    const shows = []
    const unders = new Map()
    const overs = new Map()
    const leaning = new Map()
    const fills = new Map()
    const pots = new Set()
    // Flames have other holes from one moment to the next, and only those of campfires the same as their stand-in's. So they need something else under them.
    let why = /^(soul_)?fire$/.test(block.name) && !block.looks.every(look => beneath(block, look, null)?.meant) ? 'shows' : null
    for (const look of block.looks) {
      const own = lent(block, look)
      if (own) {
        unders.set(look, own)
        continue
      }
      if (why) break
      if (!look.parts.length) continue
      // Nothing, and the client has air there.
      if (at && look.shape.shape === 'none' && look.states.every(id => at(id)?.block === 'air')) { bare.push(look); continue }
      if (!stands && /cube$/.test(look.shape.shape)) {
        const [under, ...others] = new Set(look.states.map(id => right(id) ? false : cracked(newest, client, look.parts, now(id))))
        if (under && !others.length) { overs.set(look, under); continue }
        if ((under === false && !others.length) || look.shape.shape === 'clear cube') { bare.push(look); continue }
      }
      if (look.shape.tinted && block.facts.tinted && !COLORS[tintOf(block.name, block.facts)]) { why = 'color'; continue }
      if (!plain(newest, look.parts)) { why = 'unread'; continue }
      const coat = seen(newest, look.parts)
      const below = [...new Set(look.states.map(id => JSON.stringify([now(id), code(id)])))].map(s => drawn(JSON.parse(s)))
      if (!coat) { why = 'code'; continue }
      const byCode = below.some(b => !b?.form.spots.length)
      const fill = theirs => {
        const all = [look.parts, ...theirs]
        if (all.some(t => t?.length !== 1)) return
        const [one, ...its] = all.map(t => first(t[0]))
        if (its.every(t => sharesPot(newest, one, client, t))) pots.add(look)
        if (!isCross(newest, one) || !its.every(t => isCross(client, t))) return
        const dots = new Map(theirs.flatMap(t => filled(coat.form, seen(client, t).form)).map(s => [JSON.stringify([s.at, s.side, s.lean]), s]))
        if (dots.size) fills.set(look, [...dots.values()])
      }
      const by = new Set(look.states.map(id => along(id, look)))
      const goes = by.size === 1 && [...by][0]
      const hidden = !byCode && (goes || !look.states.some(moved)) && below.every(b => covers(coat.form, b.form, most ?? mayShow(block)))
      if (hidden && goes) leaning.set(look, goes)
      if (hidden) fill(look.states.map(now))
      // What is hidden under a chest shows once its lid is up, and under a shelf once the player clicks it (under.js).
      const hinged = look.parts.some(p => hingeOf(newest, first(p)))
      const lid = hidden && !stands && hinged
      if (hidden && !lid && block.facts?.class !== 'ShelfBlock') {
        // What one bumps into keeps a stand-in that acts just as it does, though a few dots of that show at its edges: dripstone under a sulfur spike, where the rod for icicles is thinner.
        const kept = goes && look.is.collision.length && at && look.states.every(id => acts(look, at(id).is))
        if (goes ? stands && !kept : !hinged && at && !look.states.every(id => acts(look, at(id).is))) {
          const one = beneath(block, look, coat)
          if (one?.carrier && (one.meant || goes || acts(look, one.carrier.is))) unders.set(look, one)
          // The coat goes along with what a game puts off its place, and what is meant for it doesn't show wherever that is.
          if (one?.meant) leaning.set(look, offBy(look.is))
        }
        continue
      }
      const one = coat.form.spots.length && !/_sign$/.test(block.name) ? beneath(block, look, coat, lid) : null
      if (one) {
        unders.set(look, one)
        if (one.carrier) leaning.set(look, offBy(look.is))
        if (one.as !== undefined && !one.carrier) fill([now(one.as)])
      } else if (hidden) continue
      else if (byCode) why = 'code'
      else { bare.push(look); shows.push(look) }
    }
    if (!why && many(shows) > many(block.looks) / 2) why = 'shows'
    if (!why && bare.length === block.looks.length) why = 'cube'
    if (why) not.push({ block, why })
    else out.push({ block, bare, some: shows.length > 0, unders, overs, leaning, fills, pots })
  }
  return { coats: out, not }
}

/**
 * Which of the blocks `shown` on carriers are better off with a coat, by name: they act otherwise than they should on a carrier, by a whole pixel, and not on what lies under the coat. A button of a
 * newer wood is an oak button to who aims at it then, and no pressure plate. `lay` gives the coats for some blocks, and `at` the state the client has for one of the newest game's.
 */
export function betterUnder (shown, lay, at) {
  const off = shown.filter(({ looks }) => looks.some(({ look, carrier }) => !acts(look, carrier.is)))
  return lay(off).filter(({ block, bare, unders }) => !bare.length && block.looks.every(look => {
    const one = unders.get(look)
    return one?.carrier ? acts(look, one.carrier.is) : (one?.as === undefined ? look.states : [one.as]).every(id => acts(look, at(id).is))
  })).map(c => c.block.name)
}

/**
 * Coats for who is near (`close`), over some looks of `shown`. Farther off those are as before, on what they are lent. There are two kinds:
 *
 * - States that show fewer of their sides than they have (fewer.js), as a pale moss carpet that climbs a wall. All sides are on a display in front of what the block is lent.
 * - What acts otherwise on what it is lent, where the game has a block of its own that acts just as it should and doesn't show under the coat: a carpet of moss under a pale one that lies flat, or a pink petal
 *   under one wildflower. `twin` gives that one, for a block, its look and what the coat shows (`beneath` in under.js).
 *
 * What the game puts off its place has none, unless `along` says how far off a coat goes with it, as in `coated`.
 */
export function closeUp (newest, shown, twin, along = () => 0) {
  return shown.map(({ block, looks, fewer }) => {
    const lent = new Map(looks.flatMap(({ look, carrier }) => look.states.map(id => [id, { parts: JSON.stringify(look.parts), is: carrier.is }])))
    const goes = new Map(block.looks.filter(look => look.is.moved).map(look => [look, Math.min(...look.states.map(id => along(id, look)))]))
    const unders = new Map(block.looks.filter(look => look.is.outline.length && goes.get(look) !== 0 && look.states.some(id => !acts(look, lent.get(id).is)) && plain(newest, look.parts))
      .map(look => [look, twin(block, look, seen(newest, look.parts), look.states.map(id => lent.get(id).is))]).filter(([, one]) => one))
    const whole = ({ states, parts }) => !fewer || states.every(id => lent.get(id).parts === JSON.stringify(parts))
    return { block, bare: block.looks.filter(look => !unders.has(look) && whole(look)), unders, leaning: goes, close: true }
  }).filter(({ block, bare }) => bare.length < block.looks.length)
}

export const BLOCK = { from: [0, 0, 0], to: [16, 16, 16] }
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }
const FACES = { down: [1, 0], up: [1, 16], north: [2, 0], south: [2, 16], west: [0, 0], east: [0, 16] }
/** Where on a side the place `a`, `b` of a picture is that is turned by `n` quarters, all from 0 to 1. */
export const quarter = (n, a, b) => [[a, b], [1 - b, a], [1 - a, 1 - b], [b, 1 - a]][n]

// The sides of its block that `part` fills with the whole of one picture: { side: [picture, quarters it is turned] }.
export function lids (newest, part) {
  const { form, pictures } = seen(newest, [part])
  form.lids ??= lidsOf(form)
  return Object.fromEntries(Object.entries(form.lids).map(([side, [of, turn]]) => [side, [pictures[of], turn]]))
}

function lidsOf ({ spots }) {
  const out = {}
  for (const [side, [axis, edge]] of Object.entries(FACES)) {
    const there = spots.filter(s => !s.lean && SIDES[s.side] === side && s.at[axis] === edge)
    if (there.length !== 256 || there.some(s => s.of !== there[0].of)) continue
    const turn = [0, 1, 2, 3].find(n => there.every(({ at, dot }) => PLACES[side](BLOCK, ...quarter(n, (Math.floor(dot / 4096) + 0.5) / 16, (dot % 4096 + 0.5) / 16)).every((p, i) => Math.abs(p - at[i]) < 0.01)))
    if (turn !== undefined) out[side] = [there[0].of, turn]
  }
  return out
}

// The models that draw one part of a coat, as [name in the pack, the side it is shown from or 0]: those of `lids`, and what is left. Or `LID` for a lid.
const made = new WeakMap()
function dressed (files, part) {
  if (!made.has(files)) made.set(files, new Map())
  const all = made.get(files)
  const key = JSON.stringify(part)
  if (!all.has(key)) all.set(key, dress(files, part))
  return all.get(key)
}

const round = n => Math.round(n * 1e6) / 1e6

// What a model says for a head, so that it fills the block it is for: the one whose `side` the stand is beside, or its own. In sixteenths of a block. A stand
// is drawn facing south until its game's first tick with it, whatever it was told, so it does face south, and the model is turned by half, and by `spin` degrees more.
export function onHead ({ protocol }, side = 0, spin = 0) {
  if (protocol >= DISPLAYS) return {}
  const [axis, end] = FACES[SIDES[side - 1]] ?? [0, 8]
  const by = [0, 0.5 - feet(protocol, side) - MIDDLE, 0]
  by[axis] += (axis === 1 ? 8 - end : end - 8) / 8
  return { display: { head: { rotation: [0, 180 + spin, 0], translation: by.map(n => round(n / WORN * 16)), scale: [1, 1, 1].map(n => round(n / WORN)) } } }
}

// A picture in the pack, painted if it is one the game colors by the biome: a display has no biome.
function picked (files, part, picture) {
  const { model, paint: color, once } = part
  const { textures, ...rest } = resolve(files.newest, model)
  const painted = color && [...gray({ textures, ...rest })].some(key => texture(textures, `#${key}`) === picture)
  // From 1.17 on the pack says which pictures have no shade (shaders.js). Before that, and for one that is painted, a leaf gets a brighter one.
  const lights = !painted && files.protocol >= SHADERS && files.protocol < DISPLAYS ? shadeless : (once || dims(files.protocol)) && leafy
  const bright = lights && lights(files.newest, part, picture) && !moves(files.newest, bare(picture))
  if (painted || bright) return paint(files, bare(picture), painted && color, bright)
  // Farther off the same block is drawn by the game, so it has the same light near by.
  if (part.near && files.protocol >= SHADERS && files.protocol < DISPLAYS && !moves(files.newest, bare(picture))) return paint(files, bare(picture), false, false, true)
  files.texture(picture)
  return picture
}

// The faces that a display is to show as bright as what looks up, those of `elements`: where in the world the picture of each begins and how far it goes to the right and down.
function facesOf (newest, part, elements) {
  const turn = { x: part.x ?? 0, y: part.y ?? 0 }
  const { textures } = resolve(newest, part.model)
  const out = elements.flatMap(e => Object.entries(e.faces).map(([side, { uv = UV[side](e), texture: name }]) => {
    const [at, right, down] = [[0, 0], [1, 0], [0, 1]].map(([a, b]) => placed(turned(PLACES[side](e, a, b), turn), leaning(e.rotation, turn)))
    return { at, right: less(right, at), down: less(down, at), uv, name: lastOf(textures, name.slice(1)) }
  }))
  // A dot is as high as one of the picture, and as wide as 14.4 pixels in 16.
  for (const { at, side, lean, dot } of part.fill ?? []) {
    const how = ways[lean]
    const half = [0, 1, 2].map(i => i === FACES[SIDES[side]][0] ? 0 : how[1][i] ? 0.5 : 0.45)
    const box = { from: at.map((n, i) => n - half[i]), to: at.map((n, i) => n + half[i]) }
    const [from, right, down] = [[0, 0], [1, 0], [0, 1]].map(([a, b]) => placed(PLACES[SIDES[side]](box, a, b), how))
    const [c, r] = [Math.floor(dot / 4096), dot % 4096]
    out.push({ at: from, right: less(right, from), down: less(down, from), uv: [c, r, c + 1, r + 1], name: out[0].name })
  }
  return out
}

const less = (a, b) => a.map((n, i) => n - b[i])
const fine = n => Math.round(n * 1e9) / 1e9
const middleOf = [8, 8, 8]
const swings = (point, turns, middle = middleOf) => turns.reduce((p, [axis, angle]) => swung(p, [middle, AXES[axis], angle]), point)
const back = turns => turns.map(([axis, angle]) => [axis, -angle]).reverse()

// Where a face is before a display turns it by `turns`, as { side, from, to, by, uv, name }, with `by` how many quarters its picture is turned there. Null if it looks to no side then.
function before ({ at, right, down, uv, name }, turns) {
  const start = swings(at, back(turns)).map(fine)
  const [a, b] = [right, down].map(p => swings(p, back(turns), [0, 0, 0]).map(round))
  const ahead = [0, 1, 2].map(i => b[(i + 1) % 3] * a[(i + 2) % 3] - b[(i + 2) % 3] * a[(i + 1) % 3])
  const axis = ahead.findIndex(n => Math.abs(n) > HAIR)
  if (ahead.some((n, i) => i !== axis && Math.abs(n) > HAIR)) return null
  const side = Object.keys(FACES).find(s => FACES[s][0] === axis && !FACES[s][1] === ahead[axis] < 0)
  const end = start.map((n, i) => n + a[i] + b[i])
  const [from, to] = [Math.min, Math.max].map(which => start.map((n, i) => fine(which(n, end[i]))))
  const near = (p, q) => p.every((n, i) => Math.abs(n - q[i]) < HAIR)
  const by = [0, 1, 2, 3].find(n => near(PLACES[side]({ from, to }, ...quarter(n, 0, 0)), start) && near(PLACES[side]({ from, to }, ...quarter(n, 1, 0)), start.map((p, i) => p + a[i])))
  return by === undefined ? null : { side, from, to, by, uv, name }
}

// How few displays show all of `faces` so that none of them looks down but one as small as a torch's foot, as [[place in `TURNS`, faces before that turn]]. Null if two can't.
function stretched (faces) {
  const size = ({ right, down }) => Math.hypot(...right) * Math.hypot(...down)
  const laid = TURNS.map(turns => faces.map(face => before(face, turns)))
  const good = laid.map(all => all.map((f, i) => f && (f.side !== 'down' || size(faces[i]) <= DARK + HAIR)))
  for (const [i, one] of good.entries()) if (one.every(Boolean)) return [[i, laid[i]]]
  for (const [i, one] of good.entries()) {
    const other = good.findIndex((two, j) => j > i && one.some(Boolean) && two.every((is, n) => is || one[n]))
    if (other < 0) continue
    const up = (at, n) => laid[at][n] && laid[at][n].side !== 'down'
    const first = one.map((is, n) => is && (up(i, n) || !up(other, n)))
    return [[i, laid[i].filter((f, n) => first[n])], [other, laid[other].filter((f, n) => !first[n])]]
  }
  return null
}

// On which side each upright plane is seen, how it is tilted for that around which axis, and how many quarters its picture turns.
const TILTS = { south: ['x', 1, 0], north: ['x', -1, 2], east: ['z', -1, 3], west: ['z', 1, 1] }

// A face as it lies almost flat in a model that is stretched and then turned.
function laidDown ({ side, from, to, uv, by, name }) {
  const g = GROW / 1000
  const low = n => fine(8 + (n - 8) / STRETCH)
  if (!TILTS[side]) {
    const at = low(from[1] + (side === 'up' ? g : -g))
    return { from: [round(from[0] - g), at, round(from[2] - g)], to: [round(to[0] + g), at, round(to[2] + g)], faces: { [side]: { uv, texture: `#${name}`, ...(by && { rotation: by * 90 }) } } }
  }
  const [axis, sign, quarters] = TILTS[side]
  const [across, along] = axis === 'x' ? [2, 0] : [0, 2]
  const middle = low((from[1] + to[1]) / 2)
  const half = (to[1] - from[1] + 2 * g) / 2 / STRETCH / Math.sin(TILT * Math.PI / 180)
  // All of it is in front of what it lies over.
  const ahead = side === 'south' || side === 'east' ? 1 : -1
  const at = fine(from[across] + ahead * (g + half * Math.cos(TILT * Math.PI / 180)))
  const box = [-1, 1].map(end => [0, 1, 2].map(i => i === 1 ? middle : i === across ? fine(at + end * half) : fine((end < 0 ? from : to)[along] + end * g)))
  const turn = (quarters + by) % 4
  return {
    from: box[0], to: box[1], rotation: { origin: [0, 1, 2].map(i => i === 1 ? middle : i === across ? at : 8), axis, angle: sign * TILT },
    faces: { up: { uv, texture: `#${name}`, ...(turn && { rotation: turn * 90 }) } }
  }
}

// What a part has that a block draws without shade, as models that a display stretches: each as bright as in a block. Null if it has nothing of that kind. What else it has, such as
// a lantern below its ring, is a model as any other, unless its stand-in shows it.
function bright (files, part) {
  const { model, x = 0, y = 0 } = part
  const { elements = [], textures } = resolve(files.newest, model)
  const its = part.pot ? elements.filter(crosses) : part.fill ? elements : elements.filter(e => e.shade === false)
  if (part.uvlock && (x || y) || !its.length || its.some(e => Object.values(e.faces).some(f => f.rotation))) return null
  const shaded = !part.pot && its.length < elements.length
  const all = facesOf(files.newest, part, its)
  const shown = stretched(all)
  if (!shown || shaded && shown.length > 1) return null
  const lit = shown.map(([way, faces], i) => {
    const name = `coat/bright${x ? `_x${x}` : ''}${y ? `_y${y}` : ''}${i ? '_2' : ''}/${bare(model).replace(/^block\//, '')}`
    files.put(`assets/refract/models/${name}.json`, text({ textures: { particle: `#${all[0].name}`, ...Object.fromEntries(faces.map(f => [f.name, picked(files, part, textures[f.name])])) }, elements: faces.map(laidDown) }))
    return [`refract:${name}`, UPRIGHT + way]
  })
  return { shaded, lit }
}

// Where the lid of a chest that code.js made is joined, or nothing for all else.
const hingeOf = (newest, part) => ours(part) ? newest.json(`models/${part.model}.json`).hinge : undefined

// Whether a part is a flower over one of the game's own on a stand of 1.14 to 1.16.5, whose planes would lose some of their light there, and what flowers.js needs of it.
const blooms = (protocol, newest, part, close) => close && brightens(protocol) && !ours(part) && isCross(newest, part)
function planesOf (newest, part) {
  const { elements, textures } = resolve(newest, part.model)
  const faces = facesOf(newest, part, elements)
  return { textures, faces, shows: (name, c, r) => alphaOf(newest, texture(textures, `#${name}`)).at[r * 16 + c] > 0 }
}

function dressBloom (files, part) {
  const { textures, faces, shows } = planesOf(files.newest, part)
  const { head } = onHead(files).display
  const pictures = Object.fromEntries(faces.map(({ name }) => [name, textures[name]]))
  Object.values(pictures).forEach(picture => files.texture(picture))
  return bloom(files.protocol, faces, shows, GROW / 1000, WORN).map(({ elements, display }, i) => {
    const name = `coat/bloom${i ? `_${i + 1}` : ''}/${bare(part.model).replace(/^block\//, '')}`
    files.put(`assets/refract/models/${name}.json`, text({ textures: { particle: pictures[faces[0].name], ...pictures }, elements, display: { head: { ...head, ...display, scale: display.scale.map(round) } } }))
    return [`refract:${name}`, 0]
  })
}

function dress (files, part) {
  if (blooms(files.protocol, files.newest, part, part.near)) return dressBloom(files, part)
  if (isMark(part)) return [[dressMark(files, part, onHead(files).display?.head), part.wet ? MARK + 1 : MARK]]
  const out = []
  const { newest } = files
  const { shaded, lit = [] } = (files.protocol >= DISPLAYS && !ours(part) && bright(files, part)) || {}
  if (lit.length && !shaded) return lit
  if (ours(part)) {
    const spun = spunOf(files.protocol, newest, part)
    const { elements, textures } = resolve(newest, spun?.model ?? part.model)
    const by = grows(files, [part]) / 1000
    const grown = elements.map(e => ({ ...e, from: e.from.map(n => round(n - by)), to: e.to.map(n => round(n + by)) }))
    const name = part.model.replace('refract:', 'coat/')
    for (const t of Object.values(textures)) files.onSheet(t)
    if (HANGING.test(part.model)) {
      // All woods have the same boards.
      const [own, shape] = [name, name.replace(HANGING, 'coat/code/')]
      files.put(`assets/refract/models/${shape}.json`, text({ textures: { particle: '#all' }, elements: grown, ...onHead(files) }))
      files.put(`assets/refract/models/${own}.json`, text({ parent: `refract:${shape}`, textures: { all: textures.all } }))
      return [[`refract:${own}`, 0]]
    }
    const hinge = files.protocol >= DISPLAYS && hingeOf(newest, part)
    files.put(`assets/refract/models/${name}.json`, text({ textures, elements: hinge ? grown.slice(0, 1) : grown, ...onHead(files, 0, spun?.by) }))
    if (!hinge) return [[`refract:${name}`, 0]]
    // A display turns what it shows about its middle, so that is where the hinge is.
    files.put(`assets/refract/models/${name}_lid.json`, text({ textures, elements: shifted(hinge.map(n => 8 - n), grown.slice(1)) }))
    return [[`refract:${name}`, 0], [`refract:${name}_lid`, LID]]
  }
  const own = lids(newest, part)
  if (part.over) {
    return Object.entries(own).map(([side, [picture]]) => {
      const name = `coat/${side}/cracks_${bare(picture).replace(/^block\//, '')}`
      files.texture(picture)
      files.put(`assets/refract/models/${name}.json`, text({ textures: { particle: picture, all: picture }, elements: pieces(cracks(newest, picture, files.client, part.over)).map(p => dotted(side, p)) }))
      return [`refract:${name}`, SIDES.indexOf(side) + 1]
    })
  }
  for (const [side, [picture, turn]] of Object.entries(own)) {
    const shape = `coat/${side}${turn ? turn * 90 : ''}`
    const g = GROW / 1000
    files.put(`assets/refract/models/${shape}.json`, text({ textures: { particle: '#all' }, elements: [{ from: BLOCK.from.map(n => n - g), to: BLOCK.to.map(n => n + g), faces: { [side]: { uv: [0, 0, 16, 16], texture: '#all', ...(turn && { rotation: turn * 90 }) } } }], ...onHead(files, SIDES.indexOf(side) + 1) }))
    const all = picked(files, part, picture)
    const name = `coat/${side}${turn ? turn * 90 : ''}/${bare(all).replace(/^(refract:)?block\//, '')}`
    files.put(`assets/refract/models/${name}.json`, text({ parent: `refract:${shape}`, textures: { all } }))
    out.push([`refract:${name}`, SIDES.indexOf(side) + 1])
  }
  const left = seen(newest, [part]).form.spots.filter(s => !own[SIDES[s.side]] || !onEdge(s))
  if (!left.length) return out
  // Before 1.19.4 whole blocks have coats, and it's dark in those. So the books in a chiseled bookshelf are shown from the place beside it, as a whole side is, and so
  // are the two sides of mud bricks that have their picture mirrored.
  if (files.protocol < DISPLAYS && left.every(onEdge)) {
    for (const side of SIDES.keys()) if (left.some(s => s.side === side)) out.push(rest(files, part, 63 & ~(1 << side), side + 1))
  } else out.push(rest(files, part, SIDES.reduce((all, side, i) => all | (own[side] ? 1 << i : 0), worn(files, [part]) | (shaded ? BRIGHT : 0)), 0))
  return [...out, ...lit]
}

// Some dots of a picture of 16 by 16 as few boxes: [first column, first row, and the column and row after the last].
function pieces (dots) {
  const out = []
  const open = new Map()
  for (const at of dots) {
    const [c, r] = [at % 16, at >> 4]
    const last = out.at(-1)
    if (last && last[1] === r && last[2] === c) last[2]++
    else out.push([c, r, c + 1, r + 1])
  }
  return out.filter(p => {
    const [key, above] = [`${p[0]} ${p[2]}`, open.get(`${p[0]} ${p[2]}`)]
    if (above?.[3] === p[1]) { above[3]++; return false }
    open.set(key, p)
    return true
  })
}

// The part [first column, first row, and those after the last] of the picture on `side` of a whole block, as an element of a model that is a little in front of it.
function dotted (side, uv) {
  const [axis, edge] = FACES[side]
  const ends = [uv.slice(0, 2), uv.slice(2)].map(([c, r]) => PLACES[side](BLOCK, c / 16, r / 16))
  const [from, to] = [Math.min, Math.max].map(end => [0, 1, 2].map(i => i === axis ? edge + (edge ? GROW : -GROW) / 1000 : round(end(ends[0][i], ends[1][i]))))
  return { from, to, faces: { [side]: { uv, texture: '#all' } } }
}

// Whether a dot lies on the side of the block that it faces.
export function onEdge ({ at, side, lean }) {
  const [axis, edge] = FACES[SIDES[side]]
  return !lean && at[axis] === edge
}

// The file with the shape of a part, how its pictures are turned first, and the pictures by the names they have there, which are in the pack then.
function drawn (files, part) {
  const { newest } = files
  const { model, x = 0, y = 0, uvlock } = part
  const turn = uvlock && (x || y) ? locks({ x, y }) : {}
  const { elements, textures } = resolve(newest, model)
  const keys = [...new Set(elements.flatMap(e => Object.values(e.faces).map(f => f.texture.slice(1))))]
  return {
    file: shaped(newest, model), how: SIDES.reduce((all, side, i) => all + ((turn[side] ?? 0) << i * 2), 0), x, y,
    pictures: Object.fromEntries(keys.map(key => [key, picked(files, part, textures[lastOf(textures, key)])]))
  }
}

// A fence has 16 looks, each of up to five parts, and each part would take a display of its own. So a block with no more looks than that has a model
// for each. A wall has 162, and there are thirty kinds: there only two arms that lie opposite each other are one.
const FEW = 16

// Whether a part is a model of code.js, which is in none of Mojang's files.
const ours = ({ model }) => model.startsWith('refract:')
// A sign that hangs (signs.js), with its wood.
const HANGING = /^(refract:|coat\/)code\/(near\/)?\w+?_(?=(wall_)?hanging_sign)/
const overSkull = ({ model, skull }) => skull || model.startsWith('refract:code/piglin_')
const grows = (files, parts) => files.protocol >= NEARER && parts.some(overSkull) ? OVER_SKULL : GROW
// How an armor stand has such a model on that it turns itself (`spun` in code.js), or nothing.
const spunOf = (protocol, newest, part) => protocol < DISPLAYS && ours(part) ? newest.json(`models/${part.model}.json`).spun : undefined

// The parts of a look as lists of those that are drawn by one model. One that fills a side of the block has models of its own, and so has one of ours.
function grouped (newest, parts, whole) {
  const alone = parts.filter(p => ours(p) || Object.keys(lids(newest, p)).length)
  const left = parts.filter(p => !alone.includes(p))
  const out = alone.map(p => [p])
  if (whole) return left.length ? [...out, left] : out
  while (left.length) {
    const p = left.shift()
    const at = left.findIndex(q => q.model === p.model && (q.x ?? 0) === (p.x ?? 0) && !q.uvlock === !p.uvlock && Math.abs((q.y ?? 0) - (p.y ?? 0)) === 180)
    out.push(at < 0 ? [p] : [p, ...left.splice(at, 1)])
  }
  return out
}

// The models that draw `parts` together, as `dressed` gives them.
function together (files, parts) {
  if (parts.length === 1) return dressed(files, parts[0])
  const all = parts.map(p => drawn(files, p))
  const pictures = Object.assign({}, ...all.map(d => d.pictures))
  // Two that call different pictures the same can't be one.
  if (all.some(d => Object.entries(d.pictures).some(([key, picture]) => pictures[key] !== picture))) return parts.flatMap(p => dressed(files, p))
  const [one, ...more] = all.map(({ file, how, x, y }) => ({ file, how, x, y }))
  const without = worn(files, parts)
  const grow = grows(files, parts)
  const mark = createHash('sha1').update(JSON.stringify([one, ...more, ...without ? [without] : [], ...grow === GROW ? [] : [grow]])).digest('hex').slice(0, 7)
  files.put(`assets/refract/models/coat/${mark}.json`, turnedBy(one.file, one.how, one.x, one.y, grow, without, more))
  const own = `coat/${bare(parts[0].model).replace(/^block\//, '')}_${mark}`
  files.put(`assets/refract/models/${own}.json`, text({ parent: `refract:coat/${mark}`, textures: pictures, ...onHead(files) }))
  return [[`refract:${own}`, 0]]
}

// The shape, turned and a little larger, once for all blocks that have it, and the pictures of this one: [name in the pack, the side it is shown from or 0].
function rest (files, part, without, side) {
  const { model, x = 0, y = 0, uvlock } = part
  const grow = grows(files, [part])
  const mark = `${x ? `_x${x}` : ''}${y ? `_y${y}` : ''}${uvlock && (x || y) ? '_l' : ''}${without ? `_${without}` : ''}${grow === GROW ? '' : '_skull'}`
  const { file, how, pictures } = drawn(files, part)
  const shape = `coat/${bare(file).replace(/^models\/|\.json$/g, '').replace('/', '_')}${mark}`
  files.put(`assets/refract/models/${shape}.json`, turnedBy(file, how, x, y, grow, without))
  const own = `coat/${bare(model).replace(/^block\//, '')}${mark}`
  files.put(`assets/refract/models/${own}.json`, text({ parent: `refract:${shape}`, textures: pictures, ...onHead(files, side) }))
  return [`refract:${own}`, side]
}

/**
 * Puts the models of `coats` in the pack. Returns what the engine must know, { items, unders, patterns, blocks }: the items they go as, by their IDs, a block's always as
 * the same one; the states of the newest game that lie under some; a list for each state of a block, the same for all stairs, with what lies under it (`codeOf`) and then which
 * of the block's models it has with what `dressed` says of it (`packed`); and [first state, pattern, first model, item] for each block. `numbers` is for dressItems, and `models` has the name of each.
 *
 * Before 1.14 `wears` is { named, uses, bases }: the client's name for an item of 26.4, how often it can be used, and what dressWorn returned, to which the
 * models of coats are added. There a block's first model is counted within its item, and `worn` has each item's name in the client and its uses.
 *
 * `asides` are more states that lie under some, now and then (`asides` in under.js).
 */
export function dressCoats (files, coats, wears, asides = []) {
  const clear = block => !wears && block.looks.some(l => l.shape?.veil > 1)
  const on = wears ? WORN_ITEMS.filter(wears.uses) : coats.some(c => clear(c.block)) ? [...ITEMS, CLEAR] : ITEMS
  const bases = new Map(wears?.bases.map(b => [b.name, { ...b, models: [...b.models] }]))
  const models = []
  const known = new Map()
  const blocks = []
  const unders = []
  const numbers = new Map()
  const all = [...coats].map(c => ({ ...c, from: Math.min(...c.block.looks.flatMap(l => l.states)) })).sort((a, b) => a.from - b.from)
  for (const [i, { block, bare: none, from, unders: its = new Map(), overs = new Map(), leaning = new Map(), fills = new Map(), pots = new Set(), close = false }] of all.entries()) {
    const color = block.facts.tinted && tintOf(block.name, block.facts)
    const parts = new Map(block.looks.flatMap(look => look.states.map(id => [id, none.includes(look) ? [] : look.parts.map(p => ({ ...first(p), ...color && { paint: color }, ...overs.has(look) && { over: overs.get(look) }, ...fills.has(look) && { fill: fills.get(look) }, ...pots.has(look) && { pot: true }, ...once(files, its.get(look)) && { once: true }, ...its.get(look)?.skull && { skull: true }, ...close && files.protocol < DISPLAYS && { near: true } }))])))
    const local = []
    const whole = new Set([...parts.values()].filter(l => l.length > 1).map(l => JSON.stringify(l))).size <= FEW
    const codes = new Map(block.looks.flatMap(look => look.states.map(id => [id, none.includes(look) ? 0 : (leaning.get(look) ?? 0) * 4 + codeOf(its.get(look), look, unders, files.protocol, close)])))
    // The engine takes the states of a block in a row. One that no look is for, as the pillow somebody sleeps on, stays as it is.
    for (let id = Math.max(...parts.keys()); id > from; id--) if (!parts.has(id)) parts.set(id, [])
    const pattern = [...parts].sort((a, b) => a[0] - b[0]).map(([id, list]) => [codes.get(id) ?? 0, ...grouped(files.newest, list, whole).flatMap(those => together(files, those)).map(([name, from]) => {
      if (!local.includes(name)) local.push(name)
      return packed(local.indexOf(name), from)
    })])
    const key = JSON.stringify(pattern)
    if (!known.has(key)) known.set(key, known.size)
    if (wears) {
      const has = name => bases.get(name)?.looks ?? 0
      const item = emptiest(on.map(name => [has(name), wears.uses(name) - 1]), local.length)
      const name = on[item]
      if (!bases.has(name)) bases.set(name, { id: itemId(name), name, uses: wears.uses(name), looks: 0, worn: 0, models: [] })
      const base = bases.get(name)
      blocks.push([from, known.get(key), base.looks, item])
      base.models.push(...local)
      base.looks += local.length
    } else {
      const item = clear(block) ? ITEMS.length : i % ITEMS.length
      if (!numbers.has(on[item])) numbers.set(on[item], [])
      numbers.get(on[item]).push(...local.map((name, n) => [COAT_NUMBERS + models.length + n, name]))
      blocks.push([from, known.get(key), models.length, item])
    }
    models.push(...local)
  }
  for (const { name, uses, models, worn } of bases.values()) {
    files.files.set(`assets/minecraft/models/item/${wears.named(name)}.json`, wornModel(files, wears.named(name), uses, models, worn))
  }
  if (files.protocol >= NAMED) {
    for (const [i, base] of on.entries()) if (numbers.has(base)) files.put(...named(files, i, numbers.get(base)))
    numbers.clear()
  }
  // The engine finds these by what they are.
  unders.push(...asides)
  return { items: on.map(itemId), unders, patterns: [...known.keys()].map(k => JSON.parse(k)), blocks, models, numbers, bases: [...bases.values()].sort((a, b) => a.id - b.id), worn: wears && on.map(name => [wears.named(name), wears.uses(name)]) }
}

// What lies under a look: 0 for the stand-in, or its place in `unders` from 1 on, times 32, and 16 more if what flies off it is the block's own (`own` in under.js), 2 more if nothing of it is seen, so that its coat needn't be in front of it, and 1 more
// if the block is only shown to who is near (`CLOSE` in engine/steps/s777_778/laid.calx): what nobody bumps into is small, and there can be hundreds of it in a meadow or a sea. `far` is for what is shown farther off all the same.
// With displays only what `closeUp` gives is. An armor stand is one that lies over a block of the game's own only to who can reach it, and after all others, as it has a look without it too (`Kind.last` there).
// Where the coat goes along with what the game puts off its place, that comes on top: by how many eighths of a block, times 4.
function codeOf (one, look, unders, protocol, close) {
  if (!one) return close ? 1 : 0
  if (one.as !== undefined && !unders.includes(one.as)) unders.push(one.as)
  const near = close || (protocol < DISPLAYS && !look.is.collision.length && !one.far)
  return (one.as === undefined ? 0 : unders.indexOf(one.as) + 1) * 32 + (one.own ? 16 : 0) + (one.as === undefined || one.carrier || one.unseen ? 2 : 0) + (near ? 1 : 0)
}

// Which of `all`, as [how many models it has, how many fit], has the fewest and room for so many more.
function emptiest (all, more) {
  const [[at] = []] = all.map(([has, most], i) => [i, has, most]).filter(([, has, most]) => has + more <= most).sort((a, b) => a[1] - b[1])
  if (at === undefined) throw new Error(`no item has room for ${more} more models of coats`)
  return at
}

// What stands for all models of item number `i` where a stack names its own model: [path, file].
function named ({ protocol }, i, list) {
  const usual = 'minecraft:block/stone'
  if (protocol < DEFINED) return [`assets/refract/models/item/coat_${i}.json`, text({ parent: usual, overrides: list.map(([n, model]) => ({ predicate: { custom_model_data: n }, model })) })]
  const model = name => ({ type: 'minecraft:model', model: name })
  return [`assets/refract/items/coat_${i}.json`, text({ model: { type: 'minecraft:range_dispatch', property: 'minecraft:custom_model_data', entries: list.map(([n, name]) => ({ threshold: n, model: model(name) })), fallback: model(usual) } })]
}

/** What is wrong with the coats of a finished pack: each must show, dot for dot, what the newest game does. `files` has the pack's and the client's. */
export function torn (files, newest, coats, { patterns, blocks, worn }, protocol) {
  const out = []
  const tables = new Map()
  const model = (item, n) => {
    if (worn) {
      const [name, uses] = worn[item]
      if (!tables.has(item)) tables.set(item, files.json(`models/item/${name}.json`).overrides)
      const is = { damaged: 0, damage: (n - COAT_NUMBERS + 1) / uses }
      return tables.get(item).findLast(o => Object.entries(o.predicate).every(([key, from]) => is[key] >= from))?.model
    }
    if (!tables.has(item)) {
      const said = protocol < NAMED ? files.json(`models/item/${ITEMS[item] ?? CLEAR}.json`).overrides : protocol < DEFINED ? files.json(`models/refract:item/coat_${item}.json`).overrides : files.json(`items/refract:coat_${item}.json`).model.entries
      tables.set(item, said.filter(o => o.threshold ?? o.predicate.custom_model_data !== undefined).map(o => o.threshold === undefined ? [o.predicate.custom_model_data, o.model] : [o.threshold, o.model.model]))
    }
    // The last one that isn't above the number.
    return tables.get(item).findLast(([from]) => from <= n)?.[1]
  }
  // Many states have the same few models.
  const models = new Map()
  const modelFor = (item, n) => {
    const key = `${item} ${n}`
    if (!models.has(key)) models.set(key, model(item, n))
    return models.get(key)
  }
  // What is seen of the newest game's look but for the dots it has from the client's picture `under`.
  const only = (real, under) => under ? { ...real, form: { spots: real.form.spots.filter(({ of, dot }) => cracks(newest, real.pictures[of], files.client, under).includes((dot % 4096) * 16 + Math.floor(dot / 4096))) } } : real
  // Without the pot that the client has itself.
  const plant = (real, part) => {
    const { textures } = resolve(newest, part.model)
    const its = new Set(crossOf(newest, part).planes.flatMap(e => Object.values(e.faces).map(f => bare(texture(textures, f.texture)))))
    return { ...real, form: { spots: real.form.spots.filter(({ of }) => its.has(bare(real.pictures[of]))) } }
  }
  // And with the dots that are added to it.
  const filledIn = (real, dots) => dots ? { ...real, form: { spots: [...real.form.spots, ...dots] } } : real
  const same = new Map()
  // The pack with each lid where its chest has it.
  const hinges = new Map()
  const shut = { has: file => files.has(file), json: file => hinges.has(file) ? { ...files.json(file), elements: shifted(hinges.get(file).map(n => n - 8), files.json(file).elements) } : files.json(file) }
  for (const [from, pattern, base, item] of blocks) {
    const { block, bare: none, overs, unders, fills, pots, close } = coats.find(c => c.block.looks.some(l => l.states.includes(from)))
    for (const look of block.looks) {
      for (const id of look.states) {
        const its = patterns[pattern][id - from].slice(1)
        const given = its.map(n => modelFor(item, COAT_NUMBERS + base + modelOf(n)))
        if (look.parts.some(isMark)) {
          const wrong = wrongMark(files, look.parts, given)
          if (wrong) out.push(`${block.name} ${JSON.stringify(look.props)}: ${wrong}`)
          break
        }
        if (given.length && blooms(protocol, newest, first(look.parts[0]), close)) {
          const { faces, shows } = planesOf(newest, first(look.parts[0]))
          const wrong = wilted(protocol, given.map(m => { const { elements, display } = files.json(`models/${m}.json`); return { elements, display: display.head } }), faces, shows, WORN)
          if (wrong) { out.push(`${block.name} ${JSON.stringify(look.props)}: ${wrong}`); break }
          continue
        }
        const upright = its.map(turnsOf)
        const stands = upright.some(Boolean)
        for (const [i, n] of its.entries()) if (wayOf(n) === LID) hinges.set(`models/${given[i]}.json`, newest.json(`models/${first(look.parts[0]).model}.json`).hinge)
        const one = (once({ protocol }, unders?.get(look)) ? ONE_SIDE : 0) + flat(protocol)
        const key = JSON.stringify([given, upright, one, none.includes(look) ? [] : look.parts])
        const spun = look.parts.map(p => spunOf(protocol, newest, first(p)))
        const turned = () => spun.every((s, i) => !s || files.json(`models/${given[i]}.json`).display.head.rotation[1] === 180 + s.by)
        const shows = () => {
          const all = only(seen(newest, look.parts.map((p, i) => spun[i] ?? p), newest, one), overs?.get(look))
          const real = filledIn(stands && pots?.has(look) ? plant(all, first(look.parts[0])) : all, protocol >= DISPLAYS ? fills?.get(look) : undefined)
          return stands ? alike(inWorld(files, given, newest, upright), inWorld(newest, look.parts, newest, [], real)) : alike(seen(shut, given.map(m => ({ model: m })), newest), real)
        }
        if (!same.has(key)) same.set(key, none.includes(look) ? !given.length : shows() && turned())
        if (!same.get(key)) { out.push(`${block.name} ${JSON.stringify(look.props)} isn't shown by ${given}`); break }
      }
    }
  }
  return out
}

// What a player sees of some models or of `all`, with each dot where it is in the world and where that faces in place of its side. `upright` says how a display turns those models that it stretches.
const facings = new Map()
function inWorld (jar, models, drawn, upright, all) {
  const out = { form: { spots: [] }, pictures: [] }
  for (const [i, { form, pictures }] of (all ? [all] : models.map(model => seen(jar, [{ model }], drawn))).entries()) {
    const up = upright[i]
    const stands = at => up ? swings(at.map((n, axis) => axis === 1 ? 8 + (n - 8) * STRETCH : n), up) : at
    for (const { at, side, lean, of, dot } of form.spots) {
      const [axis, edge] = FACES[SIDES[side]]
      const [here, ahead] = [at, at.map((n, i) => i === axis ? n + (edge ? 1 : -1) : n)].map(p => placed(p, ways[lean]))
      // What a side looks away from is turned the other way than it when it is stretched.
      const faces = stands(ahead.map((n, i) => 8 + (n - here[i]) / (up && i === 1 ? STRETCH ** 2 : 1))).map(n => n - 8)
      const length = Math.hypot(...faces)
      out.form.spots.push({ at: stands(here), side: 0, lean: numbered(facings, `${faces.map(n => Math.round(n / length * 10) + 0)}`), of: out.pictures.length + of, dot })
    }
    out.pictures.push(...pictures)
  }
  return out
}

// Whether two show the same: each dot of the one is where the other has the same dot of the same picture.
function alike (one, other) {
  if (!one || !other || one.form.spots.length !== other.form.spots.length) return false
  const needs = needed(one.form, other.form)
  return !!needs && [[needs[0], one, other], [needs[1], other, one]].every(([list, a, b]) => list.every(([of, those]) => those.some(o => bare(a.pictures[of]) === bare(b.pictures[o]))))
}

// Which pictures of two forms must be the same for that, as [one of the one's, those of the other that will do], both ways. Null if the forms differ.
const compared = new WeakMap()
function needed (one, other) {
  if (!compared.has(one)) compared.set(one, new Map())
  const all = compared.get(one)
  if (!all.has(other)) {
    const [there, back] = [matches(one, other), matches(other, one)]
    all.set(other, there && back && [there, back])
  }
  return all.get(other)
}

function matches (one, other) {
  const key = s => (s.dot * 512 + s.lean) * 8 + s.side
  const those = Map.groupBy(other.spots, key)
  const out = new Map()
  for (const spot of one.spots) {
    const found = [...new Set((those.get(key(spot)) ?? []).filter(s => s.at.every((n, i) => Math.abs(n - spot.at[i]) < 0.1)).map(s => s.of))]
    if (!found.length) return null
    out.set(`${spot.of} ${found}`, [spot.of, found])
  }
  return [...out.values()]
}
