// The mark of a block that is drawn as nothing. A player in creative who has a light block in the hand sees a picture in the place of each around them, with how bright it is
// (`ClientLevel.getMarkerParticleTarget` and `BlockMarker`, 26.4.1 jar). It is a block wide, turns to the player and has all of the light of its place.
//
// The game has it from 1.17 on. One from 1.14 on draws a snowball as whatever item it carries, and turned to the player. So there Refract puts one in the place of each such block, with an item that looks
// like the picture (engine/steps/s777_778/coats.calx). Before 1.14 a snowball is always a snowball.
import { bare, resolve, text } from './files.js'

/** The first and the last protocol whose game has no such blocks and draws a snowball as what it carries. */
export const MARKED = [477, 754]

const NAMES = ['light']
const MARKS = 'refract:mark/'

/** Whether the newest game marks block `name` for who holds one. */
export const hasMark = name => NAMES.includes(name)

/** Whether a part of a look is such a picture. */
export const isMark = part => !!part.model?.startsWith(MARKS)

// The picture of a mark, which the newest game's model of the block has for what flies off it.
const pictureOf = (newest, part) => bare(resolve(newest, [part].flat()[0].model).textures.particle)
const nameOf = picture => picture.replace(/^.*\//, '')

/** The block as this game gets to see it: one that has a mark looks like that, and any other as it does. */
export function marked (block, newest, protocol) {
  if (protocol < MARKED[0] || protocol > MARKED[1] || !hasMark(block.name)) return block
  return { ...block, looks: block.looks.map(look => ({ ...look, parts: look.parts.map(p => pictureOf(newest, p)).map(picture => ({ model: MARKS + nameOf(picture), picture, wet: look.props.waterlogged === 'true' })) })) }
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

/** Puts the model of a mark into the pack, and gives its name. */
export function dressMark (files, { model, picture }) {
  files.texture(picture)
  files.put('assets/refract/models/mark.json', text(MARK_MODEL))
  files.put(`assets/refract/models/${model.replace('refract:', '')}.json`, text({ parent: 'refract:mark', textures: { all: picture } }))
  return model
}

/** What is wrong with the models `given` for the marks `parts` in a finished pack, or nothing. */
export function wrongMark (files, parts, given) {
  if (given.length !== parts.length) return `has ${given.length} marks`
  const wrong = parts.findIndex(({ picture }, i) => {
    const { textures, display } = resolve(files, given[i])
    return textures.all !== picture || !display.ground
  })
  return wrong < 0 ? null : `isn't shown by ${given[wrong]}`
}
