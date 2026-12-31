// Blocks the newest game draws by code, as models put together of boxes: chests, shulker boxes, statues, heads, the decorated pot, a conduit, what hangs in a bell and the book on a lectern. Mojang's files have
// pictures for those and no model. `withShapes` gives the game's jar with a model of ours for each, so that coats.js lays them over a stand-in as it does any other. It has
// them for the stand-ins that are drawn by code too, a chest and a skull, to tell whether they are hidden then.
//
// The boxes are those of the game's classes (26.4.1 jar), and a model has the front to the south before it is turned. A lid is shut (`hinge`), and what turns by less than a quarter goes by steps of 22.5 degrees, as
// the games up to 26.0 want it.
import { stateOf } from './data.js'
import { bare } from './files.js'
import { BUILD, box, moved } from './shapes.js'
import { hangingModels } from './signs.js'
import { PLACES, facing, leaning, partsOf, turned } from './states.js'

/** The first protocol (1.21.9) that has every block there are shapes for here. */
export const DRAWN = 773
export const TURN = { south: 0, west: 90, north: 180, east: 270 }

const round = n => Math.round(n * 1000) / 1000 + 0
const same = (one, other) => one.every((n, i) => Math.abs(n - other[i]) < 1e-3)
// Where the place [s, t] of a side is in a picture that is turned on it.
const on = (s, t, rotation = 0) => [[s, t], [1 - t, s], [1 - s, 1 - t], [t, 1 - s]][rotation / 90]

/** An element turned as a blockstates file turns its model: by quarters around x, then around y. */
export function quarters (e, by) {
  const ends = [turned(e.from, by), turned(e.to, by)]
  const [from, to] = [Math.min, Math.max].map(end => [0, 1, 2].map(i => round(end(ends[0][i], ends[1][i]))))
  const faces = Object.fromEntries(Object.entries(e.faces).map(([side, { rotation: was, ...face }]) => {
    const now = facing(side, by)
    const rotation = [0, 90, 180, 270].find(r => [[0, 0], [1, 0], [0, 1]].every(([s, t]) => same(PLACES[now]({ from, to }, ...on(s, t, r)), turned(PLACES[side](e, ...on(s, t, was)), by))))
    return [now, { ...face, ...(rotation && { rotation }) }]
  }))
  if (!e.rotation) return { from, to, faces }
  const [origin, axis, angle] = leaning(e.rotation, by)
  return { from, to, faces, rotation: { origin: origin.map(round), axis: 'xyz'[axis.indexOf(1)], angle } }
}

/** An element swung around `axis` at `origin` by about so many degrees, counted as an element's own rotation is: whole quarters, and the rest by steps of 22.5. */
export function swung (e, axis, degrees, origin) {
  const count = Math.round(degrees / 90)
  const angle = Math.round((degrees - count * 90) / 22.5) * 22.5
  const times = n => (n % 4 + 4) % 4 * 90
  // Around z it is turned around x, with z where x was.
  const ways = axis === 'z' ? [{ y: 90 }, { x: times(count) }, { y: 270 }] : [{ [axis]: times(-count) }]
  const [there, back] = [origin.map(n => 8 - n), origin.map(n => n - 8)]
  const [turnedNow] = moved(back, ways.reduce((all, by) => all.map(one => quarters(one, by)), moved(there, [e])))
  return { ...turnedNow, ...(angle && { rotation: { origin, axis, angle } }) }
}

// A limb of the golem as its class has it, with y down: a box at a joint, turned around one axis there by so many degrees.
function limb (uv, joint, at, size, axis, degrees = 0) {
  const e = box('all', 64, uv, at.map((n, i) => n + joint[i]), size, { turned: true })
  return axis ? swung(e, axis, axis === 'x' ? degrees : -degrees, [joint[0], -joint[1], -joint[2]]) : e
}
const golem = limbs => moved([8, 0, 8], limbs.map(l => limb(...l)))
const ARM = [3, 10, 4]
const LEG = [4, 5, 4]
// Its head with the nose and the rod on top, by where its joint is.
const head = (joint, [x, y, z]) => [
  [[0, 0], joint, [x, y, z], [8, 5, 10]],
  [[56, 0], joint, [x + 3, y + 3, z - 1], [2, 3, 2]],
  [[37, 8], joint, [x + 3, y - 4, z + 4], [2, 4, 2]],
  [[37, 0], joint, [x + 2, y - 8, z + 3], [4, 4, 4]]
]

// A lid, the back or the pages of a book: a box at a joint, turned around y there, with the front to the east then. What is as thin as paper gets a tenth of a dot behind it: an armor stand's things are
// drawn from both sides, and the outside of a lid would flicker through its inside.
const leaf = (uv, joint, at, size, degrees) => {
  const e = moved(joint, [swung(box('all', 64, uv, at, size), 'y', degrees, [0, 0, 0])])[0]
  return size[2] < 1 ? { ...e, from: [-0.1, ...e.from.slice(1)] } : e
}

const SHAPES = {
  chest_single: () => BUILD.chest.elements(),
  // Two halves, each open to the other.
  chest_left: () => half(0, 0, 'west'),
  chest_right: () => half(1, 15, 'east'),
  statue_standing: () => BUILD.copper_golem_statue.elements(),
  statue_running: () => golem([
    [[0, 15], [0, -5, 0], [-4, -6, -2.8], [8, 6, 6]],
    ...head([-0.364, -10.6, -1.8], [-4, -5.1, -5]),
    [[36, 16], [-4.364, -11.248, -1.62], [-3.052, -1.11, -2.036], ARM, 'x', 57.5],
    [[50, 16], [3.668, -11, 0], [0.032, -1.1, -2], ARM, 'x', -49.9],
    [[0, 27], [-2.016, -5, -0.9], [-1.856, -0.1, -1.09], LEG, 'x', -50],
    [[16, 27], [1.936, -5, 0], [-2.088, -0.1, -2], LEG, 'x', 45]
  ]),
  statue_sitting: () => golem([
    [[3, 19], [0, -3, 2.325], [-3, -4, -4.525], [6, 1, 6]],
    [[0, 15], [0, -3, 2.325], [-4, -3, -3.525], [8, 6, 6]],
    [[3, 18], [0, -4, -2], [-4, -3, -2.2], [8, 6, 3], 'z', 180],
    ...head([0, -9, 2.125], [-4, -3, -7.325]),
    [[36, 16], [-4, -8.55, 0.6], [-3.075, -0.973, -1.997], ARM, 'x', -35],
    [[50, 16], [4, -8.6, 0.55], [0.075, -1.044, -1.9], ARM, 'x', -35],
    [[0, 27], [-2.05, -4, -1], [-2, 0.975, 0], LEG, 'x', -90],
    [[16, 27], [2.05, -4, -1], [-2, 0.975, 0], LEG, 'x', -90]
  ]),
  statue_star: () => golem([
    [[0, 15], [0, -5, 0], [-4, -6, -3], [8, 6, 6]],
    ...head([0, -11, 0], [-4, -5, -5]),
    [[36, 16], [-3, -10, 0], [-1.5, -5, -2], ARM, 'z', 110],
    [[50, 16], [3, -10, 0], [-1.5, -5, -2], ARM, 'z', -110],
    [[0, 27], [-2.65, -3, 0], [-2, -2.5, -2], LEG, 'z', 15],
    [[16, 27], [2.65, -3, 0], [-2, -2.5, -2], LEG, 'z', -15]
  ]),
  pot: () => BUILD.decorated_pot.elements(),
  // As it is until it has its frame around it. The games that need it can't tell whether it has.
  conduit: () => BUILD.conduit.elements(),
  piglin: () => BUILD.head.elements({ kind: 'piglin' }),
  skull: () => moved([8, 0, 8], [box('all', 64, [0, 0], [-4, -8, -4], [8, 8, 8], { turned: true })]),
  shulker: () => BUILD.shulker_box.elements(),
  // As it lies open on a lectern, which has a model: its lids 86 degrees from shut, for which 90 stand here, and then all of it leans back. The two pages it is about to turn stand up a little in the game.
  // They would have to be turned around two axes, so they are left out, and one sees the same pages under them.
  book: () => moved([8, 17, 8], [
    leaf([0, 0], [0, 0, -1], [-6, -5, -0.005], [6, 10, 0.005], 270),
    leaf([16, 0], [0, 0, 1], [0, -5, -0.005], [6, 10, 0.005], -90),
    leaf([12, 0], [0, 0, 0], [-1, -5, 0], [2, 10, 0.005], 90),
    leaf([0, 10], [1, 0, 0], [0, -4, -0.99], [5, 8, 1], 90),
    leaf([12, 10], [1, 0, 0], [0, -4, -0.01], [5, 8, 1], -90)
  ].map(e => swung(moved([0, -2, 0], [e])[0], 'z', 67.5, [0, 0, 0]))),
  // It hangs in a frame that has a model.
  bell: () => [box('all', 32, [0, 0], [5, 6, 5], [6, 7, 6]), box('all', 32, [0, 13], [4, 4, 4], [8, 2, 8])]
}

function half (x, lock, open) {
  const all = [box('all', 64, [0, 19], [x, 0, 1], [15, 10, 14]), box('all', 64, [0, 0], [x, 9, 1], [15, 5, 14]), box('all', 64, [0, 0], [lock, 7, 15], [1, 4, 1])]
  for (const { faces } of all) delete faces[open]
  return all
}

// Each block's states, as [what of the state it goes by, shape, pictures, degrees to turn it by around y, whether it hangs on a wall, degrees to turn it by around x before].
const facings = tell => Object.entries(TURN).flatMap(([side, y]) => tell(y).map(([when, ...rest]) => [[`facing=${side}`, ...when].join(), ...rest]))
const chest = picture => facings(y => ['single', 'left', 'right'].map(type => [[`type=${type}`], `chest_${type}`, { all: `entity/chest/${picture}${type === 'single' ? '' : `_${type}`}` }, y]))
const skull = (shape, picture) => Array.from({ length: 16 }, (_, n) => [`rotation=${n}`, shape, { all: picture }, (180 + n * 22.5) % 360])
// The lid is up in the model.
const shulker = picture => [['up', 0, 0], ['down', 180, 0], ['north', 270, 180], ['south', 270, 0], ['west', 270, 90], ['east', 270, 270]].map(([side, x, y]) => [`facing=${side}`, 'shulker', { all: picture }, y, false, x])
const onWall = (shape, picture) => facings(y => [[[], shape, { all: picture }, y, true]])

const COLORS = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
const AGES = ['', 'exposed_', 'weathered_', 'oxidized_']
const BLOCKS = new Map([
  ['chest', chest('normal')],
  ['skeleton_skull', skull('skull', 'entity/skeleton/skeleton')],
  ['skeleton_wall_skull', onWall('skull', 'entity/skeleton/skeleton')],
  ['piglin_head', skull('piglin', 'entity/piglin/piglin')],
  ['piglin_wall_head', onWall('piglin', 'entity/piglin/piglin')],
  ['decorated_pot', facings(y => [[[], 'pot', { base: 'entity/decorated_pot/decorated_pot_base', side: 'entity/decorated_pot/decorated_pot_side' }, y]])],
  ['conduit', [['', 'conduit', { all: 'block/conduit' }, 0]]],
  ['shulker_box', shulker('entity/shulker/shulker')],
  ...COLORS.map(color => [`${color}_shulker_box`, shulker(`entity/shulker/shulker_${color}`)]),
  ...['', 'waxed_'].flatMap(wax => AGES.flatMap(age => {
    const end = age && `_${age.slice(0, -1)}`
    const poses = facings(y => ['standing', 'sitting', 'running', 'star'].map(pose => [[`copper_golem_pose=${pose}`], `statue_${pose}`, { all: `entity/copper_golem/copper_golem${end}` }, y]))
    return [[`${wax}${age}copper_chest`, chest(`copper${end}`)], [`${wax}${age}copper_golem_statue`, poses]]
  }))
])

/** Where a chest's lid turns, before the chest is turned itself: that of one which looks south. */
export const HINGE = [8, 9, 1]

const BELL = 'refract:code/bell'
const models = new Map()
/** The model for one line of BLOCKS, and its name. Up to 1.13.2 a game draws a skull on a wall 0.16 of a dot farther out than the block is, so a head over it is a little farther out still. */
function modelOf (shape, textures, y, wall, x = 0) {
  const name = `refract:code/${shape}${wall ? '_wall' : ''}_${bare(Object.values(textures)[0]).split('/').at(-1)}${x ? `_x${x}` : ''}${y ? `_${y}` : ''}`
  if (!models.has(name)) {
    const built = SHAPES[shape]()
    const quarter = Math.round(y / 90)
    const angle = quarter * 90 - y
    // These games turn an element around one axis only, so the ears of a head that is turned halfway would be straight. An armor stand can turn all of what it wears, by any angle: `spun` says which model
    // it wears for that, and by how much it is turned.
    const straight = angle ? built.map(({ rotation, ...e }) => ({ ...e, rotation: { origin: [8, 8, 8], axis: 'y', angle } })) : built
    const put = (its, elements, more) => models.set(its, { textures, elements: (wall ? moved([0, 4, shape === 'skull' ? -3.84 : -3.8], elements) : elements).map(e => quarters(e, { x, y: quarter % 4 * 90 })), ...more })
    const leans = angle && built.some(e => e.rotation)
    put(name, straight, leans ? { spun: { model: `${name}_still`, by: angle } } : shape.startsWith('chest') && { hinge: turned(HINGE, { x, y }) })
    if (leans) put(`${name}_still`, built)
  }
  return name
}
models.set(BELL, { textures: { all: 'entity/bell/bell_body' }, elements: SHAPES.bell() })
const BOOKS = ['east', 'south', 'west', 'north'].map((facing, i) => ({ when: { facing, has_book: 'true' }, apply: { model: modelOf('book', { all: 'entity/enchantment/enchanting_table_book' }, i * 90) } }))
/** What the game draws beside the model of a block: a bell in its frame, and the book on a lectern. */
const BESIDE = new Map([['bell', [{ apply: { model: BELL } }]], ['lectern', BOOKS]])

/** Whether the newest game draws block `name` by code alone and there are shapes for it here. */
export const hasShape = name => BLOCKS.has(name)

const known = new WeakMap()
/** `jar`, the newest game's, with a model for what it draws by code, and those of signs.js. */
export function withShapes (jar) {
  if (!known.has(jar)) {
    const files = new Map([...BLOCKS].map(([name, states]) => [`blockstates/${name}.json`, { variants: Object.fromEntries(states.map(([when, ...how]) => [when, { model: modelOf(...how) }])) }]))
    for (const [name, model] of [...models, ...hangingModels(jar)]) files.set(`models/${name}.json`, model)
    for (const [name, parts] of BESIDE) files.set(`blockstates/${name}.json`, beside(jar.json(`blockstates/${name}.json`), parts))
    known.set(jar, { has: file => files.has(file) || jar.has(file), json: file => files.get(file) ?? jar.json(file), read: file => jar.read(file), list: folder => jar.list(folder) })
  }
  return known.get(jar)
}

// What the file of a block says, with `parts` beside it.
const beside = ({ variants }, parts) => ({ multipart: [...Object.entries(variants).map(([when, apply]) => ({ when: Object.fromEntries(when.split(',').map(p => p.split('='))), apply })), ...parts] })

/** `block` of blocks.js with a look for each way `jar`, which is one of `withShapes`, draws it. */
export function reshaped (block, jar) {
  if (!hasShape(block.name) && !BESIDE.has(block.name)) return block
  const definition = jar.json(`blockstates/${block.name}.json`)
  const looks = block.looks.flatMap(look => [...Map.groupBy(look.states, id => JSON.stringify(partsOf(definition, stateOf(id)[1])))].map(([drawn, states]) => ({
    ...look, drawn, parts: JSON.parse(drawn), states, props: stateOf(states[0])[1], shape: { ...look.shape, shape: 'model' }
  })))
  return { ...block, looks }
}

/** On 1.13 a block already shows the lectern. Only a book needs a stand. Older games show both together on one. */
export function bookOn (shown, jar) {
  const lectern = shown.find(s => s.block.name === 'lectern')
  if (!lectern) return []
  const block = reshaped(lectern.block, jar)
  // beside() adds the book after the lectern's own model.
  block.looks = block.looks.filter(l => l.props.has_book === 'true').map(l => ({ ...l, parts: l.parts.slice(1) }))
  return [{ block, bare: [], unders: new Map() }]
}
