// Signs that hang, for the games from 1.14 to 1.19.2, which have none. An armor stand shows the sign (coats.js), and the words are those of a sign under it, as nothing else such a game
// draws can be read from both near and far, turned any way and lit as the block is.
//
// That sign must not be seen itself. A game draws a sign by the picture of its wood, whatever its state says, so one wood is *lent*: the pack has nothing on its picture, and the real signs
// of that wood go as those of oak, which look most like it, with a coat of their own over them. The words stand 4.5 pixels too high for a sign that hangs, are three quarters as large and lie nearer to the middle.
// So they have a font of their own for each of the four lines, whose letters are larger and lie lower, and the board is as thin as that of a sign that stands. Before 1.16 a text can't name
// a font, so the letters of all four are in the game's one, under numbers that no language has.
//
// engine/steps/s777_778/hanging.calx has the engine's part: it puts the words in these fonts, and leaves the stand-in where that can't be done.
import { idle } from './carriers.js'
import { quarters, swung } from './code.js'
import { blocks, states } from './data.js'
import { edit, resolve, text } from './files.js'
import { looked } from './wanted.js'

/** The first and the last protocol this is for: 1.14 is the first with a sign for each wood, and 1.19.3 has signs that hang. */
export const HANGS = [477, 760]
/** The first (1.16) that knows a font by its name. */
const NAMED = 735

/** The wood whose signs are lent, and the one its real signs go as. */
const LENT = 'jungle'
const AS = 'oak'
/** Whether block `name` is one of those. */
export const isLent = name => name === `${LENT}_sign` || name === `${LENT}_wall_sign`
/** The picture they all have, as these games call it. */
export const BOARD = `assets/minecraft/textures/entity/signs/${LENT}.png`

const HANGING = /_hanging_sign$/
/** How far from the middle the face of the board is in 26.4's model, and here: the words of a sign that stands are 0.7467 from it. */
const FACE = 1
const THIN = 2 / 3

const nameOf = (model, y) => `refract:code/${model.replace(/^(minecraft:)?block\//, '')}${y ? `_${y}` : ''}`

/** The models that signs which hang have here, for `jar`, the newest game's: [name, model]. */
export function hangingModels (jar) {
  const out = new Map()
  for (const name of blocks.keys()) {
    if (!HANGING.test(name) || !jar.has(`blockstates/${name}.json`)) continue
    for (const { model, y = 0 } of Object.values(jar.json(`blockstates/${name}.json`).variants)) {
      const { elements, textures } = resolve(jar, model)
      const all = elements.map(({ rotation: r, ...e }) => {
        const thin = e.from[2] === 8 - FACE && e.to[2] === 8 + FACE ? { ...e, from: [...e.from.slice(0, 2), 8 - THIN], to: [...e.to.slice(0, 2), 8 + THIN] } : e
        return quarters(r?.angle ? swung(thin, r.axis, r.angle, r.origin) : thin, { x: 0, y })
      })
      out.set(nameOf(model, y), { textures: { all: textures.all }, elements: all })
    }
  }
  return out
}

/** `block` of blocks.js with those models, if it is a sign that hangs. */
export function thinned (block) {
  if (!HANGING.test(block.name)) return block
  return { ...block, looks: block.looks.map(look => { const parts = look.parts.map(({ model, y }) => ({ model: nameOf(model, y) })); return { ...look, parts, drawn: JSON.stringify(parts) } }) }
}

const byProps = name => new Map([...states(blocks.get(name))].map(([id, props]) => [JSON.stringify(Object.entries(props).sort()), id]))
const find = (all, props) => all.get(JSON.stringify(Object.entries(props).sort()))

// Which way a sign that stands is turned that looks as one on a wall does.
const TURNED = { south: '0', west: '4', north: '8', east: '12' }
let lent
/** The state of the lent sign under a look of a sign that hangs, for coats.js, or null for any other block. */
export function under (block, { props }) {
  if (!HANGING.test(block.name)) return null
  lent ??= byProps(`${LENT}_sign`)
  const as = find(lent, { rotation: props.rotation ?? TURNED[props.facing], waterlogged: props.waterlogged })
  if (as === undefined) throw new Error(`no ${LENT} sign is turned as ${block.name} ${JSON.stringify(props)}`)
  // Hundreds of candles can be in a room, and signs one reads from farther off.
  return { as, unseen: true, far: true }
}

/** The real signs of the lent wood, which have a coat too, and what their states go as: [[state, state]]. */
export function real (jar, facts) {
  const names = ['sign', 'wall_sign']
  return {
    signs: names.map(kind => ({ block: looked(jar, blocks.get(`${LENT}_${kind}`), facts, idle) })),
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
/** The first protocol that is told by the font how wide a space is, and can be told so. Before it a space is 4 wide in any. */
const SPACED = 759

/** Puts the font for each line in the pack, and takes the picture of the lent sign away. */
export function dressSigns (files) {
  const { newest, client, protocol } = files
  const fonts = newest.json(FONT).providers
  for (const { type, file } of fonts) {
    if (type !== 'bitmap') throw new Error(`${FONT} has a font of the kind ${type}`)
    const picture = file.replace('minecraft:', 'textures/')
    files.put(`assets/refract/${picture}`, files.readable(picture))
  }
  files.files.set(BOARD, files.readable('textures/block/redstone_dust_overlay.png'))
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
