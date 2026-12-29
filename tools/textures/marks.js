// The mark of a block that is drawn as nothing. A player in creative who has a light block in the hand sees a picture in the place of each around them, with how bright it is
// (`ClientLevel.getMarkerParticleTarget` and `BlockMarker`, 26.4.1 jar). It is a block wide, turns to the player and has all of the light of its place.
//
// The game has it from 1.17 on. One from 1.14 on draws a snowball as whatever item it carries, and turned to the player. So there Refract puts one in the place of each such block, with an item that looks
// like the picture (engine/steps/s777_778/coats.calx).
//
// Before 1.14 a snowball is always a snowball, and nothing else that is turned to the player there has a look for each brightness. So from 1.9 on an armor stand has the picture on its head, as it has the coats. That doesn't turn,
// and to turn each one with the player would take a packet for every one of them at each step. So it has the picture twice, one across the other, as a flower has. The stand is turned so that one of them faces who looks along x or z.
import { bare, resolve, text } from './files.js'

/** The first and the last protocol whose game has no such blocks and can show their marks, and the first that draws a snowball as what it carries. */
export const MARKED = [107, 754]
export const SNOWBALLS = 477

const NAMES = ['light']
const MARKS = 'refract:mark/'

/** Whether a part of a look is such a picture. */
export const isMark = part => !!part.model?.startsWith(MARKS)

// The picture of a mark, which the newest game's model of the block has for what flies off it.
const pictureOf = (newest, part) => bare(resolve(newest, [part].flat()[0].model).textures.particle)
const nameOf = picture => picture.replace(/^.*\//, '')

/** The block as this game gets to see it: one that has a mark looks like that, and any other as it does. */
export function marked (block, newest, protocol) {
  if (protocol < MARKED[0] || protocol > MARKED[1] || !NAMES.includes(block.name)) return block
  return { ...block, looks: block.looks.map(look => ({ ...look, parts: look.parts.map(p => pictureOf(newest, p)).map(picture => ({ model: MARKS + nameOf(picture), picture, wet: protocol >= SNOWBALLS && look.props.waterlogged === 'true' })) })) }
}

/** What such a block gets, as `coated` of coats.js gives it for others. */
export const markOf = block => block.looks.every(look => look.parts.some(isMark)) ? [{ block, bare: [], some: false, unders: new Map() }] : []

// A snowball's item has the light of its place, less by where its side looks: one that faces the player has some three quarters of it. A game takes for that which of six ways the side is nearest to in the model,
// before the model is turned. So this one leans down by nearly half a right angle there, which still counts as level, and is turned back up. For the game it looks up by `BACK` degrees then. A model may turn a side by
// 22.5 degrees and no more that is still nearest to that way, and the rest is from drawing it lower than it is deep.
//
// It turns with the player's view, and so does the way it looks for the game. At 75 degrees it has all of its light, or nearly, for who looks between 60 degrees down and 30 up, eight tenths at 45 up and seven at 60. With less it is
// darker from below, and with more from above.
const [LEAN, BACK] = [22.5, 75]
const [[SIN, COS], [HIGHER, LOWER]] = [LEAN, BACK].map(angle => [Math.sin, Math.cos].map(f => f(angle * Math.PI / 180)))
// So much larger than a block it is in the model, and that much smaller it is drawn. From 1.15 on a side is the brighter the more it is made smaller that way and larger another (`PoseStack.scale`, 1.16.5 jar): a quarter as wide, and
// three times as high, which is as far as a model goes.
const [WIDE, HIGH] = [1 / 4, 3]
const round = n => Math.round(n * 1e6) / 1e6

/** The model all marks have, but for the picture. */
export const MARK_MODEL = {
  textures: { particle: '#all' },
  elements: [{
    from: [8 - 8 * WIDE, 8 - 8 * HIGH, 8], to: [8 + 8 * WIDE, 8 + 8 * HIGH, 8], rotation: { origin: [8, 8, 8], axis: 'x', angle: LEAN },
    faces: { south: { uv: [0, 0, 16, 16], texture: '#all' } }
  }],
  display: { ground: { rotation: [-BACK, 0, 0], translation: [0, 0, 0], scale: [1 / WIDE, LOWER / COS / HIGH, HIGHER / SIN / HIGH].map(round) } }
}

// What a stand wears has the light of its place too, less by where a side looks: a game before 1.14 takes the nearest of six ways in the model for that, turns it as the model is turned, and makes it longer or shorter by how much larger
// the picture is drawn along the model's z than along that way (`GL_RESCALE_NORMAL` in `RenderItem.renderItemModel`, 1.9.4 and 1.12.2 jars). A side that looks north or south has 0.74 of its light. So here both pictures lie nearly flat in
// the model, the way they look counts as up for that, and what is up in the world is z: twice as large along z as along y, they look so far north or south that all of the light is there.
const [NARROW, FLAT, TALL] = [0.8 * Math.tan(Math.PI / 8), 0.8, 1.6]
// Half of how wide a picture is in the model, so that it is a block wide and across the other once it is drawn.
const HALF = 8 * Math.SQRT1_2 / Math.sin(Math.PI / 8) / FLAT

/** The model of all marks on a stand's head but for the picture. `head` is what turns and moves a model there so that it fills its block (`onHead` in coats.js). */
export const crossedMark = ({ rotation: [, half], translation, scale }) => ({
  textures: { particle: '#all' },
  elements: [-LEAN, LEAN].map(angle => ({
    from: [8 - HALF, 8, 8 - 8 / TALL].map(round), to: [8 + HALF, 8, 8 + 8 / TALL].map(round), rotation: { origin: [8, 8, 8], axis: 'z', angle },
    faces: { up: { uv: [16, 16, 0, 0], texture: '#all' }, down: { uv: [0, 0, 16, 16], texture: '#all' } }
  })),
  display: { head: { rotation: [90, half, 0], translation, scale: [NARROW, FLAT, TALL].map((n, i) => round(n * scale[i])) } }
})

/** Puts the model of a mark into the pack, and gives its name. `head` is for `crossedMark`. */
export function dressMark (files, { model, picture }, head) {
  files.texture(picture)
  files.put('assets/refract/models/mark.json', text(files.protocol < SNOWBALLS ? crossedMark(head) : MARK_MODEL))
  files.put(`assets/refract/models/${model.replace('refract:', '')}.json`, text({ parent: 'refract:mark', textures: { all: picture } }))
  return model
}

/** What is wrong with the models `given` for the marks `parts` in a finished pack, or nothing. */
export function wrongMark (files, parts, given) {
  if (given.length !== parts.length) return `has ${given.length} marks`
  const wrong = parts.findIndex(({ picture }, i) => {
    const { textures, display } = resolve(files, given[i])
    return textures.all !== picture || !(display.ground ?? display.head)
  })
  return wrong < 0 ? null : `isn't shown by ${given[wrong]}`
}
