// Signs that hang, for the games from 1.14 to 1.19.2, which have none, and those of newer woods for 1.19.3 and 1.19.4. An armor stand or a display shows the sign (coats.js), and the words are
// those of a sign under it, as nothing else such a game draws can be read from both near and far, turned any way and lit as the block is.
//
// That sign must not be seen itself. A game draws a sign by the picture of its wood, whatever its state says, so one wood is *lent*: the pack has nothing on its picture, and the real signs
// of that wood go as those of oak, which look most like it, with a coat of their own over them.
//
// 1.19.3 and 1.19.4 have signs that hang, so there it is one of those that is lent, and its words are right as they are. Those games write so near the board that a coat over a sign which is drawn would
// have to be moved toward the player from ten blocks away on, and over the words. But they take shorter lines than the newest game does, so the pack has a letter without a picture that
// leads back, for the ones that are too wide.
//
// On the older ones it is a sign that stands. Its words stand 4.5 pixels too high for a sign that hangs, are three quarters as large and lie nearer to the middle.
// So they have a font of their own for each of the four lines, whose letters are larger and lie lower, and the board is as thin as that of a sign that stands. Before 1.16 a text can't name
// a font, so the letters of all four are in the game's one, under numbers that no language has.
//
// engine/steps/s777_778/hanging.calx has the engine's part: it puts the words in these fonts, and leaves the stand-in where that can't be done.
import { idle } from './carriers.js'
import { quarters, swung } from './code.js'
import { blocks, states } from './data.js'
import { edit, resolve, text } from './files.js'
import { alpha } from './states.js'
import { rowsOf } from './texts.js'
import { looked } from './wanted.js'

/** The first and the last protocol this is for: 1.14 is the first with a sign for each wood, and 1.20 writes a hundredth of a block off the board of a sign that hangs, which is enough for a coat (coats.js). */
export const HANGS = [477, 762]
/** The first (1.19.3) that has signs which hang. It and the next write twenty times nearer (`HangingSignRenderer`, 1.19.4 jar). */
const OWN = 761
/** The first (1.16) that knows a font by its name. */
const NAMED = 735

/** The wood whose signs are lent, and the one its real signs go as. */
const LENT = 'jungle'
const AS = 'oak'
const kindOf = protocol => protocol < OWN ? 'sign' : 'hanging_sign'
const boardOf = kind => `assets/minecraft/textures/entity/signs/${kind === 'sign' ? '' : 'hanging/'}${LENT}.png`
/** The picture of block `name`, as these games call it, if its signs are lent on some. */
export const lentBy = name => { const kind = name.match(new RegExp(`^${LENT}_(?:wall_)?((?:hanging_)?sign)$`))?.[1]; return kind && boardOf(kind) }

const HANGING = /_hanging_sign$/
/**
 * How far from the middle the face of the board is in 26.4's model, and here. The words of a sign that stands are 0.7467 from it, and those of one that hangs 1.008 on 1.19.3 and 1.19.4. There the board is
 * thinner by what a coat is larger on each side (`GROW` in coats.js), so that they are as far from it as on the game's own.
 */
const FACE = 1
const THIN = { code: 2 / 3, near: FACE - 0.003 }
const thinOf = protocol => protocol < OWN ? 'code' : 'near'

const nameOf = (model, y, thin) => `refract:code/${thin === 'code' ? '' : `${thin}/`}${model.replace(/^(minecraft:)?block\//, '')}${y ? `_${y}` : ''}`

/** The models that signs which hang have here, for `jar`, the newest game's: [name, model]. */
export function hangingModels (jar) {
  const out = new Map()
  for (const [thin, face] of Object.entries(THIN)) for (const name of blocks.keys()) {
    if (!HANGING.test(name) || !jar.has(`blockstates/${name}.json`)) continue
    for (const { model, y = 0 } of Object.values(jar.json(`blockstates/${name}.json`).variants)) {
      const { elements, textures } = resolve(jar, model)
      const all = elements.map(({ rotation: r, ...e }) => {
        const thin = e.from[2] === 8 - FACE && e.to[2] === 8 + FACE ? { ...e, from: [...e.from.slice(0, 2), 8 - face], to: [...e.to.slice(0, 2), 8 + face] } : e
        return quarters(r?.angle ? swung(thin, r.axis, r.angle, r.origin) : thin, { x: 0, y })
      })
      out.set(nameOf(model, y, thin), { textures: { all: textures.all }, elements: all })
    }
  }
  return out
}

/** `block` of blocks.js with those models for a game of `protocol`, if it is a sign that hangs. */
export function thinned (block, protocol) {
  if (!HANGING.test(block.name)) return block
  return { ...block, looks: block.looks.map(look => { const parts = look.parts.map(({ model, y }) => ({ model: nameOf(model, y, thinOf(protocol)) })); return { ...look, parts, drawn: JSON.stringify(parts) } }) }
}

const byProps = name => new Map([...states(blocks.get(name))].map(([id, props]) => [JSON.stringify(Object.entries(props).sort()), id]))
const find = (all, props) => all.get(JSON.stringify(Object.entries(props).sort()))

// Which way a sign that stands is turned that looks as one on a wall does.
const TURNED = { south: '0', west: '4', north: '8', east: '12' }
const known = new Map()
/** The state of the lent sign under a look of a sign that hangs, for coats.js and a game of `protocol`, or null for any other block. */
export function under (protocol, block, { props }) {
  if (!HANGING.test(block.name)) return null
  const [name, wanted] = protocol < OWN
    ? [`${LENT}_sign`, { rotation: props.rotation ?? TURNED[props.facing], waterlogged: props.waterlogged }]
    : [`${LENT}_${props.facing ? 'wall_' : ''}hanging_sign`, props]
  if (!known.has(name)) known.set(name, byProps(name))
  const as = find(known.get(name), wanted)
  if (as === undefined) throw new Error(`no ${name} is turned as ${block.name} ${JSON.stringify(props)}`)
  // Hundreds of candles can be in a room, and signs one reads from farther off.
  return { as, unseen: true, far: true }
}

/** The real signs of the lent wood, which have a coat too, for a game of `protocol`, and what their states go as: [[state, state]]. */
export function real (jar, facts, protocol) {
  const names = [kindOf(protocol), `wall_${kindOf(protocol)}`]
  return {
    left: names.map(kind => ({ block: looked(jar, blocks.get(`${LENT}_${kind}`), facts, idle) })),
    pairs: names.flatMap(kind => { const as = byProps(`${AS}_${kind}`); return [...states(blocks.get(`${LENT}_${kind}`))].map(([id, props]) => [id, find(as, props)]) })
  }
}

// How the words are drawn on a sign that stands in these games (`SignRenderer`, 1.16.5 and 1.19.2 jars), and on one that hangs (`HangingSignRenderer`, 26.4.1 jar): how high the middle is in the
// block, how large a pixel of a letter is there, and how many of those a line takes.
const STANDS = { middle: 0.5 + 0.33333334, pixel: 0.010416667, line: 10 }
const HANG = { middle: 0.305, pixel: 0.0140625, line: 9 }
const LINES = 4
const LARGER = HANG.pixel / STANDS.pixel

// What nearly every letter has in 26.4: 8 high, and 7 of that above the line.
const [USUAL, ABOVE] = [8, 7]

/** How high and how far up the letters of a picture are that has `height` and `ascent` in 26.4, on line `n` of a sign that hangs. All stand on the same line, whichever picture they are from. */
export function lowered (n, height, ascent) {
  // Where the top of the usual letters has to be, in pixels of the sign that stands. What they are too large by the rounding goes half to each side.
  const wanted = (STANDS.middle - HANG.middle) / STANDS.pixel + (n - LINES / 2) * HANG.line * LARGER - (Math.round(USUAL * LARGER) - USUAL * LARGER) / 2
  const usual = Math.round((n - LINES / 2) * STANDS.line + ABOVE - wanted)
  return { height: Math.round(height * LARGER), ascent: usual + Math.round((ascent - ABOVE) * LARGER) }
}

const FONT = 'font/include/default.json'
/** The font of the games before 1.16, to which a pack's of that name is added. */
const ONE = 'font/default.json'
/** The numbers no language has, which are free for anybody's letters: the first and how many. */
const FREE = [0xE000, 0x1900]
/**
 * How wide a line of a sign that hangs may be on 1.19.3 and 1.19.4, and from 1.20 on (`HangingSignBlockEntity.getMaxTextLineWidth`, 1.19.4 and 1.20.1 jars). The first two leave out the last word of a line
 * between the two. So the pack has a letter that is as much less than nothing wide, and the engine puts one before such a line and one behind it: it is narrow enough then, and still in the middle.
 */
const ROOM = [50, 60]
const BACK = 'assets/refract/font/back.json'
/** The first protocol that is told by the font how wide a space is, and can be told so. Before it a space is 4 wide in any. */
const SPACED = 759

/** Takes the picture of the lent sign away, and puts the font for each line in the pack where it stands. */
export function dressSigns (files) {
  const { newest, client, protocol } = files
  files.files.set(boardOf(kindOf(protocol)), files.readable('textures/block/redstone_dust_overlay.png'))
  if (protocol >= OWN) return files.put(BACK, text({ providers: [{ type: 'space', advances: { [String.fromCodePoint(FREE[0])]: ROOM[0] - ROOM[1] } }] }))
  const fonts = newest.json(FONT).providers
  for (const { type, file } of fonts) {
    if (type !== 'bitmap') throw new Error(`${FONT} has a font of the kind ${type}`)
    const picture = file.replace('minecraft:', 'textures/')
    files.put(`assets/refract/${picture}`, files.readable(picture))
  }
  if (protocol < NAMED) return files.put(`assets/minecraft/${ONE}`, text({ providers: numbered(fonts, own(client, newest)) }))
  const s = newest.read(FONT).toString('utf8')
  for (let n = 0; n < LINES; n++) {
    let which = -1
    const edits = []
    if (protocol >= SPACED) edits.push([s.indexOf('[') + 1, 0, `{"type":"space","advances":{" ":${4 * LARGER}}},`])
    for (const m of s.matchAll(/"file"\s*:\s*"(minecraft):|"height"\s*:\s*\d+\s*,|"ascent"\s*:\s*(\d+)/g)) {
      if (m[1]) {
        which++
        edits.push([m.index + m[0].length - 'minecraft:'.length, 'minecraft'.length, 'refract'])
      } else if (m[2]) {
        const { height, ascent } = lowered(n, fonts[which].height ?? USUAL, fonts[which].ascent)
        edits.push([m.index, m[0].length, `"height":${height},"ascent":${ascent}`])
      } else edits.push([m.index, m[0].length, ''])
    }
    files.put(`assets/refract/font/hanging_${n}.json`, edit(FONT, edits))
  }
}

// The letters `all` of `fonts`, once for each line: the n-th of them on line m has the number n + m * all.length of the free ones.
function numbered (fonts, all) {
  if (LINES * all.length > FREE[1]) throw new Error(`${LINES} times ${all.length} letters are more than there are free numbers`)
  const nth = new Map(all.map((c, i) => [c, i]))
  return Array.from({ length: LINES }, (_, n) => fonts.map(({ file, height = USUAL, ascent, chars }) => ({
    type: 'bitmap',
    file: file.replace('minecraft:', 'refract:'),
    ...lowered(n, height, ascent),
    chars: chars.map(row => [...row].map(c => String.fromCodePoint(nth.has(c.codePointAt(0)) ? FREE[0] + n * all.length + nth.get(c.codePointAt(0)) : 0)).join(''))
  }))).flat()
}

const lettersIn = (jar, file) => new Set([32, ...jar.json(file).providers.flatMap(p => (p.chars ?? []).flatMap(row => [...row].map(c => c.codePointAt(0))))].filter(c => c !== 0))
const sorted = all => [...all].sort((a, b) => a - b)
/** What the newest game and `client`, one before 1.16, both have a picture of. There aren't free numbers enough for the rest, which that game draws in another way than most letters. */
const own = (client, newest) => { const there = lettersIn(newest, FONT); return sorted([...lettersIn(client, ONE)].filter(c => there.has(c))) }

// As [first, last, how many are before them].
function runs (all) {
  const out = []
  all.forEach((c, i) => { if (out.at(-1)?.[1] === c - 1) out.at(-1)[1] = c; else out.push([c, c, i]) })
  return out
}

/** The letters these fonts have, as [first, last, how many are before them], for the engine. */
export const letters = jar => runs(sorted(lettersIn(jar, FONT)))
/** The same for `client` of `protocol`, if it is one that has them under free numbers. */
export const fewer = (client, newest, protocol) => protocol >= HANGS[0] && protocol < NAMED ? runs(own(client, newest)) : undefined

/**
 * How wide each of these letters is, in their order, with the dot behind it, as the game works it out from the picture (`BitmapProvider`, 1.19.4 jar). A space is 4 wide. What a map can show of it is in the same number (texts.js): 16 more for one that is
 * higher than the usual ones, 32 more for one that has no bold one there, and 64 more for one that isn't there at all.
 */
export function widths (jar) {
  const out = new Map([[32, 4]])
  for (const { file, height = USUAL, ascent, chars } of jar.json(FONT).providers) {
    const [plain, bold] = rowsOf(file)
    const picture = alpha(jar.read(file.replace('minecraft:', 'textures/')))
    const high = picture.height / chars.length
    chars.forEach((row, y) => {
      const letters = [...row]
      const wide = picture.width / letters.length
      letters.forEach((c, x) => {
        if (c === '\0' || out.has(c.codePointAt(0))) return
        const shows = i => Array.from({ length: high }, (_, j) => picture.at[(y * high + j) * picture.width + x * wide + i]).some(Boolean)
        const last = Array.from({ length: wide }, (_, i) => i).findLastIndex(shows)
        out.set(c.codePointAt(0), Math.floor(0.5 + (last + 1) * height / high) + 1 + (ascent > 7 ? 16 : 0) + (y < bold ? 0 : 32) + (y < plain ? 0 : 64))
      })
    })
  }
  return sorted(lettersIn(jar, FONT)).map(c => out.get(c))
}
