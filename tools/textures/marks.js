// The mark of a block that is drawn as nothing. A player in creative who has a light block in the hand sees a picture in the place of each around them, with how bright it is
// (`ClientLevel.getMarkerParticleTarget` and `BlockMarker`, 26.4.1 jar). It is a block wide, turns to the player and has all of the light of its place.
//
// The game has it from 1.17 on. One from 1.14 on draws a snowball as whatever item it carries, and turned to the player. So there Refract puts one in the place of each such block, with an item that looks
// like the picture (engine/steps/s777_778/coats.calx).
//
// Before 1.14 a snowball is always a snowball, and nothing else that is turned to the player there has a look for each brightness. So from 1.9 on an armor stand has the picture on its head, as it has the coats, and the engine
// turns it to the player (`steps.s777_778.marks`).
import { bare, resolve, text } from './files.js'

/** The first and the last protocol whose game has no such blocks and can show their marks, and the first that draws a snowball as what it carries. */
export const MARKED = [107, 754]
export const SNOWBALLS = 477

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

// What a stand wears has the light of its place too, less by where a side looks: a game before 1.14 takes the nearest of six ways in the model for that, turned as the model is and as long as it was (`GL_RESCALE_NORMAL` in
// `RenderItem.renderItemModel`, 1.9.4 and 1.12.2 jars). So the same leaning side has all of the light there, whichever way the stand is turned. It has the picture on one side only: these games draw what a stand wears from behind
// too (`disableCull` in `RenderLivingBase`, 1.12.2 jar), and one on the other side would show through it as its mirror image.
//
// A model is drawn at most 4 times as large, and what a small stand wears has to be 2.3 times as large to fill its block.
const WORN_WIDE = 3 / 4

/** The model of all marks on a stand's head but for the picture, for a stand whose front is turned to the player. `head` is what turns and moves a model there so that it fills its block (`onHead` in coats.js). */
export const wornMark = ({ rotation: [, half], translation, scale }) => ({
  textures: MARK_MODEL.textures,
  elements: MARK_MODEL.elements.map(e => ({ ...e, from: [8 - 8 * WORN_WIDE, ...e.from.slice(1)], to: [8 + 8 * WORN_WIDE, ...e.to.slice(1)] })),
  // The half turn comes after this one for the game, so it goes the other way.
  display: { head: { rotation: [BACK, half, 0], translation, scale: [1 / WORN_WIDE, ...MARK_MODEL.display.ground.scale.slice(1)].map((n, i) => round(n * scale[i])) } }
})

/** Puts the model of a mark into the pack, and gives its name. `head` is for `wornMark`. */
export function dressMark (files, { model, picture }, head) {
  files.texture(picture)
  files.put('assets/refract/models/mark.json', text(files.protocol < SNOWBALLS ? wornMark(head) : MARK_MODEL))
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
