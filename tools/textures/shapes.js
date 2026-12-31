// Models of our own for the few items a game draws by code, for older games without that code:
// copper chests, golem statues, shulker boxes, the conduit, the piglin head, the decorated pot and the straw bed.
// They are put together of boxes, and show the newest client's own textures for them.
import { bare, copy, HELD, resolve, SINCE, text } from './files.js'

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']

/**
 * An element for a box as the game's own code has it: `at` and `size`, and the corner `uv` of its net
 * on a texture of `sheet` pixels. `turned`: it is drawn with y down, and gets turned the right way up
 * around the x axis, so that its front, to the north, comes to the south.
 */
export function box (texture, sheet, [u, v], at, size, { turned = false, grow = 0, sides = SIDES, turn } = {}) {
  const [w, h, d] = size
  // The net: where each side lies on the texture, as left, top, right, bottom.
  const net = {
    down: [u + d, v, u + d + w, v + d],
    up: [u + d + w, v + d, u + 2 * w + d, v],
    west: [u, v + d, u + d, v + d + h],
    north: [u + d, v + d, u + d + w, v + d + h],
    east: [u + d + w, v + d, u + 2 * d + w, v + d + h],
    south: [u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + h]
  }
  // The same as a block model counts, from the top left corner of a side as one looks at it. The net
  // has a side's first row at the lowest y.
  const upright = {
    down: ([l, t, r, b]) => [l, t, r, b],
    up: ([l, t, r, b]) => [l, t, r, b],
    west: ([l, t, r, b]) => [r, b, l, t],
    north: ([l, t, r, b]) => [r, b, l, t],
    east: ([l, t, r, b]) => [r, b, l, t],
    south: ([l, t, r, b]) => [r, b, l, t]
  }
  const over = { down: 'up', up: 'down', north: 'south', south: 'north', west: 'west', east: 'east' }
  const faces = {}
  for (const side of sides) {
    const from = turned ? over[side] : side
    let [l, t, r, b] = upright[from](net[from])
    // Turned around the x axis a side is seen upside down, and left and right change places too.
    if (turned) [l, t, r, b] = 'down up'.includes(side) ? [l, t, r, b] : [r, b, l, t]
    faces[side] = { uv: [l, t, r, b].map(n => round(n * 16 / sheet)), texture: `#${texture}` }
  }
  const low = turned ? [at[0], -at[1] - h, -at[2] - d] : at
  return {
    from: low.map(n => round(n - grow)),
    to: low.map((n, i) => round(n + size[i] + grow)),
    faces,
    ...(turn && { rotation: turn })
  }
}

const round = n => Math.round(n * 1000) / 1000
export const moved = (by, elements) => elements.map(e => ({
  ...e,
  from: e.from.map((n, i) => round(n + by[i])),
  to: e.to.map((n, i) => round(n + by[i])),
  ...(e.rotation && { rotation: { ...e.rotation, origin: e.rotation.origin.map((n, i) => n + by[i]) } })
}))

// How a thing with its front to the south is held and shown: `size` in the hand and on the ground,
// `up` for one that isn't centred in its block, and `y` its place in a slot if that isn't the middle.
const display = (gui, size, up = 0, y = up * gui) => ({
  gui: { rotation: [30, 45, 0], translation: [0, y, 0], scale: [gui, gui, gui] },
  ground: { translation: [0, 3, 0], scale: [size, size, size] },
  fixed: { rotation: [0, 180, 0], translation: [0, up / 2, 0], scale: [0.5, 0.5, 0.5] },
  thirdperson_righthand: { rotation: [75, 315, 0], translation: [0, 2.5, 0], scale: [size * 1.5, size * 1.5, size * 1.5] },
  firstperson_righthand: { rotation: [0, 315, 0], translation: [0, up / 2, 0], scale: [0.4, 0.4, 0.4] }
})

export const BUILD = {
  chest: {
    textures: model => ({ all: `entity/chest/${bare(model.texture)}` }),
    elements: () => [
      box('all', 64, [0, 19], [1, 0, 1], [14, 10, 14]),
      box('all', 64, [0, 0], [1, 9, 1], [14, 5, 14]),
      box('all', 64, [0, 0], [7, 7, 15], [2, 4, 1])
    ],
    display: display(0.625, 0.25)
  },
  // Up to 1.12.2 a picture has to be square, which the one the game draws a conduit with isn't. The one for the pieces it
  // breaks in has four of the six sides, so the other two are as those across from them.
  conduit: {
    textures: () => ({ all: 'block/conduit' }),
    elements: () => {
      const [across, along] = [[8, 14, 2, 8], [14, 14, 8, 8]]
      const uv = { down: [2, 2, 8, 8], up: [8, 8, 14, 2], north: across, south: across, west: along, east: along }
      return [{ from: [5, 5, 5], to: [11, 11, 11], faces: Object.fromEntries(SIDES.map(s => [s, { uv: uv[s], texture: '#all' }])) }]
    },
    display: {
      gui: { rotation: [30, 45, 0], translation: [0, 0, 0], scale: [1, 1, 1] },
      ground: { translation: [0, 3, 0], scale: [0.5, 0.5, 0.5] },
      fixed: { rotation: [0, 180, 0], translation: [0, 0, 0], scale: [1, 1, 1] },
      thirdperson_righthand: { rotation: [75, 315, 0], translation: [0, 2.5, 0], scale: [0.5, 0.5, 0.5] },
      firstperson_righthand: { rotation: [0, 315, 0], translation: [0, 0, 0], scale: [0.8, 0.8, 0.8] }
    }
  },
  // The lid reaches down over the box, and the game draws the box on it.
  shulker_box: {
    textures: model => ({ all: `entity/shulker/${bare(model.texture)}` }),
    elements: () => moved([8, 24, 8], [
      box('all', 64, [0, 0], [-8, 8, -8], [16, 12, 16], { turned: true }),
      box('all', 64, [0, 28], [-8, 16, -8], [16, 8, 16], { turned: true, grow: 0.01 })
    ]),
    display: display(0.625, 0.25)
  },
  copper_golem_statue: {
    textures: model => ({ all: bare(model.texture).replace(/^textures\/|\.png$/g, '') }),
    elements: () => {
      const part = (uv, at, size) => box('all', 64, uv, at, size, { turned: true })
      return moved([8, 0, 8], [
        part([0, 15], [-4, -11, -3], [8, 6, 6]),
        part([0, 0], [-4, -16, -5], [8, 5, 10]),
        part([56, 0], [-1, -13, -6], [2, 3, 2]),
        part([37, 8], [-1, -20, -1], [2, 4, 2]),
        part([37, 0], [-2, -24, -2], [4, 4, 4]),
        part([36, 16], [-7, -12, -2], [3, 10, 4]),
        part([50, 16], [4, -12, -2], [3, 10, 4]),
        part([0, 27], [-4, -5, -2], [4, 5, 4]),
        part([16, 27], [0, -5, -2], [4, 5, 4])
      ])
    },
    display: display(0.55, 0.3, -4, -2)
  },
  head: {
    textures: model => ({ all: `entity/${model.kind}/${model.kind}` }),
    elements: model => {
      if (model.kind !== 'piglin') throw new Error(`no shape for the head of ${model.kind}`)
      const part = (uv, at, size, more) => box('all', 64, uv, at, size, { turned: true, ...more })
      const ear = angle => ({ turn: { origin: [Math.sign(angle) * 4.5, 6, 0], axis: 'z', angle } })
      return moved([8, 0, 8], [
        part([0, 0], [-5, -8, -4], [10, 8, 8]),
        part([31, 1], [-2, -4, -5], [4, 4, 1]),
        part([2, 4], [2, -2, -5], [1, 2, 1]),
        part([2, 0], [-3, -2, -5], [1, 2, 1]),
        // The game holds them out by 40 degrees. These games turn a box by steps of 22.5.
        part([51, 6], [4.5, -6, -2], [1, 5, 4], ear(45)),
        part([39, 6], [-5.5, -6, -2], [1, 5, 4], ear(-45))
      ])
    },
    display: display(1, 0.5, 4, 3)
  },
  decorated_pot: {
    textures: () => ({ base: 'entity/decorated_pot/decorated_pot_base', side: 'entity/decorated_pot/decorated_pot_side' }),
    elements: () => [
      {
        from: [1, 0, 1],
        to: [15, 16, 15],
        faces: {
          down: { uv: [0, 6.5, 7, 13.5], texture: '#base' },
          up: { uv: [7, 6.5, 14, 13.5], texture: '#base' },
          ...Object.fromEntries(['north', 'south', 'west', 'east'].map(s => [s, { uv: [1, 0, 15, 16], texture: '#side' }]))
        }
      },
      ...moved([0, 37, 16], [
        box('base', 32, [0, 0], [4, 17, 4], [8, 3, 8], { turned: true, grow: -0.1 }),
        box('base', 32, [0, 5], [5, 20, 5], [6, 1, 6], { turned: true, grow: 0.2, sides: SIDES.slice(2) })
      ])
    ],
    display: display(0.6, 0.25)
  }
}

// A box with its net laid out as in the newest client's block models, which is another way round.
function block (texture, sheet, [u, v], from, [w, h, d]) {
  const net = {
    down: [u + d + 2 * w, v, u + d + w, v + d],
    up: [u + d + w, v + d, u + d, v],
    north: [u + d, v + d, u + d + w, v + d + h],
    south: [u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + h],
    west: [u + d + w, v + d, u + 2 * d + w, v + d + h],
    east: [u, v + d, u + d, v + d + h]
  }
  const faces = Object.fromEntries(SIDES.map(s => [s, { uv: net[s].map(n => n * 16 / sheet), texture: `#${texture}` }]))
  return { from, to: [from[0] + w, from[1] + h, from[2] + d], faces }
}

// Loose straws: a flat piece without thickness, with the picture of either side in pixels.
const straws = (from, to, sides) => ({
  from,
  to,
  faces: Object.fromEntries(Object.entries(sides).map(([side, uv]) => [side, { uv: uv.map(n => n / 4), texture: '#all' }]))
})

// The straw bed is two block models, and only games from 26.1 on can move one behind the other. A model
// ends at -16, and the straws at the foot reach further, so the bed is moved by BACK. The newest one turns the
// pictures of the foot's straws by half, which here is said by their corners.
const BACK = 3
const STRAW_BED = {
  textures: { all: 'block/straw_bed', particle: 'block/straw_bed_particle' },
  elements: moved([0, 0, BACK], [
    block('all', 64, [0, 25], [0, 0, -16], [16, 4, 16]),
    straws([0, 0.125, -19], [16, 0.125, -16], { up: [16, 48, 0, 45], down: [16, 48, 0, 51] }),
    straws([16, 0.105, -16], [19, 0.105, 0], { up: [51, 41, 48, 25], down: [54, 25, 51, 41] }),
    straws([-3, 0.115, -16], [0, 0.115, 0], { up: [57, 25, 54, 41], down: [60, 41, 57, 25] }),
    block('all', 64, [0, 13], [0, 0, 0], [16, 4, 8]),
    straws([16, 0.05, 0], [19, 0.05, 8], { up: [51, 25, 48, 17], down: [54, 17, 51, 25] }),
    straws([-3, 0.065, 0], [0, 0.065, 8], { up: [57, 25, 54, 17], down: [60, 17, 57, 25] }),
    block('all', 64, [0, 0], [0, 0, 8], [16, 5, 8]),
    straws([-2, 0.065, 8], [0, 0.065, 16], { up: [6, 33, 4, 25], down: [8, 25, 6, 33] }),
    straws([-2, 4.96, 8], [0, 4.96, 16], { up: [42, 8, 40, 0], down: [44, 0, 42, 8] }),
    straws([-2, 0.065, 8.025], [0, 4.95, 8.025], { north: [4, 33, 6, 38], south: [8, 33, 6, 38] }),
    straws([-2, 0.065, 15.985], [0, 4.95, 15.985], { north: [40, 13, 42, 18], south: [42, 13, 44, 18] }),
    straws([16, 0.05, 8], [18, 0.05, 16], { up: [2, 33, 0, 25], down: [2, 25, 4, 33] }),
    straws([16, 4.975, 8], [18, 4.975, 16], { up: [2, 8, 0, 0], down: [2, 0, 4, 8] }),
    straws([16, 0.05, 8], [18, 4.975, 8], { north: [0, 33, 2, 38], south: [4, 33, 2, 38] }),
    straws([16, 0.05, 15.975], [18, 4.975, 15.975], { north: [0, 13, 2, 18], south: [4, 13, 2, 18] })
  ]),
  display: Object.fromEntries(Object.entries({
    gui: { rotation: [30, 160, 0], translation: [2, 3, 0], scale: [0.5325, 0.5325, 0.5325] },
    ground: { rotation: [0, 0, 0], translation: [0, 1, 2], scale: [0.25, 0.25, 0.25] },
    fixed: { rotation: [270, 0, 0], translation: [0, 4, -3], scale: [0.5, 0.5, 0.5] },
    thirdperson_righthand: { rotation: [30, 160, 0], translation: [0, 3, -2], scale: [0.23, 0.23, 0.23] },
    firstperson_righthand: { rotation: [30, 160, 0], translation: [0, 3, 0], scale: [0.375, 0.375, 0.375] }
  }).map(([where, held]) => [where, forward(held, BACK)]))
}

// How to hold a model that was moved back by `by`, so that it is seen where it was.
function forward ({ rotation, translation, scale }, by) {
  const [x, y] = rotation.map(n => n * Math.PI / 180)
  const moves = [Math.sin(y), -Math.sin(x) * Math.cos(y), Math.cos(x) * Math.cos(y)]
  return { rotation, translation: translation.map((n, i) => round(n - by * scale[i] * moves[i])), scale }
}

// Games before 1.15 draw what is hidden behind the edge of a block last, and then don't see it through
// the honey around it. Here both cubes stand free, the inner one first.
const HONEY = {
  parent: 'minecraft:block/block',
  textures: { particle: 'block/honey_block_top', down: 'block/honey_block_bottom', up: 'block/honey_block_top', side: 'block/honey_block_side' },
  elements: [
    { from: [1, 1, 1], to: [15, 15, 15], faces: Object.fromEntries(SIDES.map(s => [s, { texture: { down: '#down', up: '#up' }[s] ?? '#side' }])) },
    { from: [0, 0, 0], to: [16, 16, 16], faces: Object.fromEntries(SIDES.map(s => [s, { texture: '#down' }])) }
  ]
}

/**
 * A spear for games that have one model for an item wherever it is, while it has two pictures: one for a slot and a longer, thinner one for the hand. This has
 * both, across from each other. In a slot, in a frame and on the ground the spear is looked at from its tip and next to nothing long, so that only the
 * picture for the slot is seen, which is small and grows four times. In the hand it is that one which is next to nothing, inside of the spear's head
 * (`spear` in files.js). The spear stands upright, with its tip at the top.
 *
 * The picture for the hand is as thick as the game makes one of its own, by copies of it that lie one behind another: a real side would face whoever looks at
 * the tip, and be all over the slot. A copy is a line without any width there. In the hand the light on a side is that on the front, so nobody sees a difference.
 */
export const SPEAR = (() => {
  const [DOTS, COPIES] = [32, 24]
  const [side, thick] = [16 / HELD.scale[0], 1 / HELD.scale[2]]
  const dot = side / DOTS
  const [lo, hi] = [8 - side / 2, 8 + side / 2].map(round)
  // Each has a front and a back that aren't at the same place, with as much between two copies as in one: some games draw the back of what faces away.
  const step = thick / (2 * COPIES - 1)
  const copy = n => {
    const [near, far] = [2 * n, 2 * n + 1].map(k => round(8 - thick / 2 + k * step))
    const faces = Object.fromEntries(Object.entries({ south: [0, 0, 16, 16], north: [16, 0, 0, 16] }).map(([face, uv]) => [face, { uv, texture: '#hand' }]))
    return { from: [lo, lo, near], to: [hi, hi, far], rotation: { origin: [8, 8, 8], axis: 'z', angle: -HELD.turn }, faces }
  }
  // Where the head is widest, ten dots down from the tip and ten from the side.
  const head = round(8 + 22 * dot * Math.SQRT1_2)
  // So flat that nobody sees the rest from the side.
  const seen = (rotation, size, more) => ({ rotation, ...more, scale: [size, 0.000001, size] })
  return {
    elements: [
      ...[...Array(COPIES).keys()].map(copy),
      { from: [6, head, 6], to: [10, head, 10], faces: { up: { uv: [0, 0, 16, 16], texture: '#slot' }, down: { uv: [0, 16, 16, 0], texture: '#slot' } } }
    ],
    display: {
      gui: seen([90, 0, 0], 4),
      // It hangs lower than another item by an eighth of a block, since a game goes by how high it makes the model.
      ground: seen([90, 0, 0], 2, { translation: [0, 4, 0] }),
      fixed: seen([-90, 180, 0], 4),
      head: seen([-90, 180, 0], 4, { translation: [0, 13, 7] })
    }
  }
})()

/**
 * A trident for 1.9 to 1.12.2, which has it as boxes in the hand and as a picture in a slot, like `SPEAR`. The boxes are those of `TridentModel` (26.4.1 jar), `THICK` times
 * as wide and as deep, and the hand makes them as thin as they are. The picture for the slot becomes as thin there, less than half a dot, and lies inside of the base. In a slot
 * the boxes are looked at from the tip and would hide it, so the tips are open. `held` is for a hand that has no slot, that of somebody else, and has them closed.
 *
 * The places in the hands do to it what `trident_in_hand` and, for the two others, `trident_throwing` do to those boxes in the newest game. Where a game doesn't lift the arm over the head, the trident
 * points where it does there, and its pole goes through the fist where it goes through the raised one. `charged` is for an arm that holds up a shield, and `own` for one at rest. Before the player's
 * own eyes it is where `ItemInHandRenderer` has it when it is ready to be thrown. The test in textures.test.js works all of them out again.
 */
export const TRIDENT = (() => {
  const [THICK, TOP] = [9, 20]
  const wide = n => 8 + n * THICK
  const part = sides => (uv, at, size, mirrored = false) => {
    const { from, to, faces } = box('all', 32, uv, at, size, { turned: true, sides })
    const over = { west: 'east', east: 'west' }
    const turnedOver = side => { const { uv: [l, t, r, b], texture } = faces[over[side] ?? side]; return { uv: [r, t, l, b], texture } }
    return {
      from: [wide(from[0]), TOP + from[1], wide(from[2])],
      to: [wide(to[0]), TOP + to[1], wide(to[2])],
      faces: mirrored ? Object.fromEntries(Object.keys(faces).map(side => [side, turnedOver(side)])) : faces
    }
  }
  const boxes = part => [
    part([0, 6], [-0.5, 2, -0.5], [1, 25, 1]),
    part([4, 0], [-1.5, 0, -0.5], [3, 2, 1]),
    part([4, 3], [-2.5, -3, -0.5], [1, 4, 1]),
    part([0, 0], [-0.5, -4, -0.5], [1, 4, 1]),
    part([4, 3], [1.5, -3, -0.5], [1, 4, 1], true)
  ]
  const held = (rotation, translation, thin = [1 / THICK, 1, 1 / THICK]) => ({ rotation, translation, scale: thin.map(n => Math.round(n * 1e4) / 1e4) })
  const hands = (first, third) => ({ firstperson_righthand: first[0], firstperson_lefthand: first[1], thirdperson_righthand: third[0], thirdperson_lefthand: third[1] })
  const eyes = [held([0, -90, 25], [5, -4.507, 2.202]), held([0, 90, -25], [5, -4.507, 2.202])]
  const aimed = [0.1207, 1.0195, 0.1227]
  return {
    textures: { all: 'entity/trident/trident', slot: 'item/trident' },
    elements: [
      ...boxes(part(SIDES.filter(side => side !== 'up'))),
      { from: [6, TOP - 1, 6], to: [10, TOP - 1, 10], faces: { up: { uv: [0, 0, 16, 16], texture: '#slot' }, down: { uv: [0, 16, 16, 0], texture: '#slot' } } }
    ],
    held: boxes(part(SIDES)),
    display: { ...SPEAR.display, ...hands(eyes, [held([0, 60, 0], [0.072, -3, 0.928]), held([0, 60, 0], [0.072, -3, 1.072])]) },
    charged: hands(eyes, [held([36, 60, -90], [-2.5, -4.545, 4.503]), held([36, 60, -90], [-2.5, -4.545, 4.503])]),
    own: hands(
      [held([-178.07, -81.037, -89.842], [-1.653, 14.124, 9.48], aimed), held([1.93, 81.037, -90.158], [-1.653, 14.124, 9.48], aimed)],
      [held([169.186, 90, 172.814], [0, -6.755, 2.545]), held([-5.978, 90, -12.022], [0, -6.755, 2.545])]
    )
  }
})()

/**
 * A brush at work for games up to 1.19.3, which know of no such use and hold it up as a shield. The newest game turns the brush in the hand by -15 degrees and 75 more or less, all in ten ticks (`applyBrushTransform` in
 * `FirstPersonHandsAndItemsRenderer`, 26.4.1 jar). A model of an item stands still, but its pictures may move. So this is the brush six times, each turned another way, and the picture of each is empty but
 * for the ticks when it is its turn (`shows`). A model turns by steps of 22.5 degrees, so the brush is up to 9 degrees beside its place.
 *
 * It is as thick as a brush by copies, as a spear is (`SPEAR`), and as long as the button is down a slot has this model too, where only its last piece is seen, a brush at rest.
 *
 * The hands hold it so that it turns about the place it does in the right hand. The test in textures.test.js works all of them out again.
 */
export const BRUSH = (() => {
  const [COPIES, NEAR, FAR] = [8, -16, 32]
  const [x, y] = [4.505, 4.437]
  const step = (FAR - NEAR) / (2 * COPIES - 1)
  // How many steps each of the six is turned, and which of them shows in each tick.
  const steps = [3, 2, 1, -1, -3, -4]
  const shows = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1]
  const faces = (texture, turned) => ({
    south: { uv: [0, 0, 16, 16], texture, ...turned && { rotation: turned > 0 ? 270 : 90 } },
    north: { uv: [16, 0, 0, 16], texture, ...turned && { rotation: turned > 0 ? 90 : 270 } }
  })
  // An element turns by 45 degrees at most, so one that has to go farther lies a quarter turn on already.
  const one = (by, i) => {
    const quarter = Math.abs(by) > 45 ? Math.sign(by) : 0
    const [left, low] = [[x - y, x + y - 16], [0, 0], [x + y - 16, y - x]][quarter + 1].map(round)
    const angle = by - quarter * 90
    return [...Array(COPIES).keys()].map(n => {
      const [near, far] = [2 * n, 2 * n + 1].map(k => round(NEAR + k * step))
      return { from: [left, low, near], to: [round(left + 16), round(low + 16), far], ...angle && { rotation: { origin: [x, y, 8], axis: 'z', angle } }, faces: faces(`#${i}`, quarter) }
    })
  }
  const held = (rotation, translation, size) => ({ rotation, translation, scale: [size, size, Math.round(size / (FAR - NEAR) * 1e4) / 1e4] })
  return {
    turns: steps.length,
    shows,
    elements: [
      ...steps.flatMap((n, i) => one(-22.5 * n, i)),
      { from: [6, 8, 6], to: [10, 8, 10], faces: { up: { uv: [0, 0, 16, 16], texture: '#slot' }, down: { uv: [0, 16, 16, 0], texture: '#slot' } } }
    ],
    display: {
      gui: { rotation: [90, 0, 0], scale: [4, 0.000001, 4] },
      firstperson_righthand: held([-80, 0, 32.5], [-3.297, 2.984, 2.134], 0.68),
      firstperson_lefthand: held([-78.115, 2.126, -32.185], [-2.825, 1.48, -0.72], 1),
      thirdperson_righthand: held([-21.822, -17.091, 13.308], [5.927, 0.109, 0.18], 0.9),
      thirdperson_lefthand: held([-21.822, -17.091, -63.381], [5.223, 0.348, -0.149], 0.9)
    }
  }
})()

/**
 * The places `display` of a model of ours as the client of `files` needs them. Up to 1.10.2 a game turns an item in a frame around by itself when the item
 * it goes by is flat (`RenderItemFrame`, 1.9.4 and 1.10.2 jars), and those are: tools and swords (worn.js). So a model is turned around there once more.
 */
export function placed ({ protocol }, display) {
  // One without places has those of its parent, a block, which looks alike from both sides.
  if (protocol >= SINCE.frames || !display) return display
  const { rotation: [x, y, z], translation: [a, b, c] = [0, 0, 0], ...more } = display.fixed
  return { ...display, fixed: { ...more, rotation: [-x + 0, (y + 180) % 360, z], translation: [-a + 0, b, -c + 0] } }
}

function whole (files, name, model) {
  for (const t of Object.values(model.textures)) files.texture(t)
  files.put(`assets/refract/models/item/${name}.json`, text({ ...model, display: placed(files, model.display) }))
  return `refract:item/${name}`
}

// A bed as one model. In the newest game it is two of a block, and the foot is moved behind the head, which older games can't do. A model may reach as far as both do.
function bed (files, name, { models }) {
  const halves = models.map(({ model, transformation: { left_rotation: left, right_rotation: right, scale, translation } = { translation: [0, 0, 0] } }, half) => {
    if ([left, right].some(turn => turn?.[3] < 1) || scale?.some(n => n !== 1)) throw new Error(`${name} is more than moved now`)
    const by = translation.map(n => n * 16)
    const { elements, textures, display } = resolve(files.newest, model)
    const own = key => `${half ? 'foot' : 'head'}_${key}`
    return {
      textures: Object.fromEntries(Object.entries(textures).map(([key, file]) => [own(key), file])),
      elements: elements.map(({ from, to, faces, ...more }) => ({
        ...more,
        from: from.map((n, i) => n + by[i]),
        to: to.map((n, i) => n + by[i]),
        faces: Object.fromEntries(Object.entries(faces).map(([side, { cullface, texture, ...face }]) => [side, { ...face, texture: `#${own(texture.slice(1))}` }]))
      })),
      display
    }
  })
  const { on_shelf: shelf, ...display } = halves[0].display
  const { head_particle: particle, foot_particle: same, ...textures } = Object.assign({}, ...halves.map(half => half.textures))
  return whole(files, name, { textures: { ...textures, particle }, elements: halves.flatMap(half => half.elements), display })
}

/** The name of a model of ours for item `name`, which the client can't draw by the newest one's, or null. */
export function shape (files, name, model) {
  if (name === 'straw_bed') return whole(files, name, STRAW_BED)
  if (name === 'honey_block') return whole(files, name, HONEY)
  if (name.endsWith('_bed')) return bed(files, name, model)
  if (model.type === 'minecraft:select') return shape(files, name, model.fallback)
  if (model.type !== 'minecraft:special') return null
  const kind = bare(model.model.type)
  const build = BUILD[kind]
  if (!build) throw new Error(`${name} is drawn by code (${kind}) and has no shape in shapes.js`)
  const textures = Object.entries(build.textures(model.model)).map(([key, file]) => [key, file, file.split('/').slice(1).join('_')])
  for (const [, file, own] of textures) files.put(`assets/refract/textures/item/${own}.png`, copy(`textures/${file}.png`))
  const own = textures[0][2]
  const { light } = resolve(files.newest, model.base)
  files.put(`assets/refract/models/item/${own}.json`, text({
    ...(light && files.protocol >= SINCE.front && { gui_light: light }),
    textures: Object.fromEntries([...textures.map(([key,, t]) => [key, `refract:item/${t}`]), ['particle', `refract:item/${textures[0][2]}`]]),
    elements: build.elements(model.model),
    display: placed(files, build.display)
  }))
  return `refract:item/${own}`
}
