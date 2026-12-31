// The sizes, boxes and shadows of floating texts, for the games from 1.16 to 1.19.3. Those have no text displays, and show the name of an armor stand (engine/steps/s761_762/displays.calx). A name has one size, always
// the same box behind it and no shadow. But from 1.16 on a text can name a font, and a font says how high its letters are and how far up they stand.
//
// - **Sizes**: a font for each, with the game's own letters. A game gives a letter a whole number of dots and one more behind it, whatever its size. So each font has letters without a picture that
//   only lead on or back, and the engine puts them between the others.
// - **Shadows**: the same letters once more, as much lower as a shadow is. The engine writes the text in them first, in a darker color, leads back and writes it again.
// - **Boxes**: plain rectangles, 1 to 32 dots wide, which the engine puts beside each other. A line of text that leads back to less than nothing has no box of the game's own.
// - **Lines under and through words**: low ones of those. A game draws its own a little behind the letters, so a box of ours hides them.
// - **Text that hangs still**: what a mark on a map says under it, in an item frame nobody sees (engine/steps/s761_762/frames.calx). A dot is a fifth as large there, so those letters are larger. The mark has a picture nobody sees.
//   All of that lies in one plane, and two things in one plane fight for which is in front, unless their corners are the same ones. So there every letter has its shadow in its own picture, and what is behind it of the box and
//   before it of a line is a picture of just that size: a *cell*, ten dots wide.
//
// Letters before 1.19 that lead anywhere are ones of a picture that has less than no height. From 1.19 on a font can say it.
import { crc32, deflateSync } from 'node:zlib'
import { bytes, celled, sheet, text } from './files.js'

/** The first (1.16) and the last protocol (1.19.3) this is for. */
export const TEXTS = [735, 761]
/** The first (1.19) whose fonts say how far a letter leads, which is also the first that has no space in a font unless it says so. */
const SPACED = 759

/** The sizes of letters, in eighths of the usual one. That one is the game's own font. */
const USUAL = 8
export const SIZES = [3, 4, 5, 6, 7, 9, 10, 12, 14, 16, 20, 24, 32, 40, 64]
/** Those that have a shadow. */
export const SHADED = [6, 8, 10, 12, 16, 24]
/** What has a box: every size, and the usual one. */
export const BOXED = [...SIZES, USUAL].sort((a, b) => a - b)

/** The same for text on a map, where one 38 eighths large is as large as one of the usual size is on a display. A cell is a whole number of dots high in each of these. */
export const ON_MAPS = [12, 20, 28, 40, 48, 56, 80, 120, 152]
export const SHADED_ON_MAPS = ON_MAPS.slice(1, -1)
/** How many dots lower those stand. The game has a bar of two by ten dots behind the words of a mark, and one stroke of a letter hides it then. */
export const LOWER = 3
/** The two kinds of cells, for the usual letters and for the higher ones with something over them: how high, how far above the foot of the letters they begin, how far from their top a picture of the game's own goes, and in which row a box begins. */
export const CELLS = [{ high: 10, above: 8, top: 1, box: 0 }, { high: 14, above: 10, top: 0, box: 2 }]
export const CELL = 10
/** The cells of a size. What is behind a letter only has the same corners if a game's own sum comes to a whole number, and in this one 14 dots don't (`texts.test.js`). */
export const cellsOf = size => size === 28 ? [CELLS[0], { ...CELLS[1], high: 20 }] : CELLS
/**
 * How many rows of a picture of letters are on maps, and how many as bold ones too: all that any language needs, and the signs and small capitals people write with. Behind those are letters in circles and with two marks, and runes. Each font has a
 * picture of its own in a game's memory, so these take up half as much.
 */
const ROWS = { accented: [25, 25], nonlatin_european: [67, 16], ascii: [16, 16] }
export const rowsOf = file => ROWS[file.match(/(\w+)\.png$/)[1]] ?? [Infinity, Infinity]
/** What a letter in its cell has beside itself. */
export const SHADOW = 1
export const BOLD = 2

/** The marks on a map by their number up to 1.19.3 (`MapDecoration.Type`), of which the last is a red cross, and the one whose picture is left out. The engine makes that a red cross on every map of the server's own. */
export const MARKS = ['player', 'frame', 'red_marker', 'blue_marker', 'target_x', 'target_point', 'player_off_map', 'player_off_limits', 'woodland_mansion', 'ocean_monument',
  ...['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'].map(color => `${color}_banner`), 'red_x']
export const UNSEEN_MARK = 'target_point'

/** The first letter that leads, and by how many dots: in `refract:text`, and in each font of letters. */
export const LEADS = 0xE000
export const FAR = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024].flatMap(n => [-n, n])
export const NEAR = [-2, -1, 0, 1, 2, 3, 4, 8, 16]

/** The first letter of a box, how opaque they are of 255, and how wide. */
export const BOXES = 0xE100
export const OPAQUE = [32, 64, 128, 255]
export const WIDE = [1, 2, 4, 8, 16, 32]
/** How high a box is in dots of the usual size. It begins one above the letters, and the next line's right below it. */
const HIGH = 10
const ABOVE = 8

/** The first letter of the lines: for each size those under words, through words, and both once more for a shadow. How far above the foot of the letters each begins, in dots of the usual size (`Font.PreparedTextBuilder.accept`, 26.4.1 jar). */
export const LINES = 0xE400
const LINED = [-1, 3.5]

/** In the font of cells: the first piece of a box, for each kind, each of `OPAQUE` and each of `cuts`, and the first line, for each kind, under words, through them and for the shadow of the last, and each of `LONG`. */
export const PIECES = 0xE200
export const STROKES = 0xE300
/** How wide a letter can be with what is behind it, bold ones too. */
export const LONG = [2, 3, 4, 5, 6, 7, 8, 9, 10]
/** How wide the pieces of a box are in this size, [which one it is, dots of the map]. Where a letter ends in the middle of a dot, the piece goes to the one before or the one after. */
export const cuts = size => LONG.flatMap((wide, i) => [...new Set([Math.floor(wide * size / USUAL), Math.ceil(wide * size / USUAL)])].map((dots, up) => [i * 2 + up, dots]))

/** `n` dots of the usual size in one of `size`. */
export const scaled = (n, size) => Math.round(n * size / USUAL)

const FONT = 'font/include/default.json'
const DOT = 'refract:font/text/dot.png'
const of = file => `assets/refract/textures/${file.replace('refract:', '')}`

/** A letter without a picture for each of `all`, which leads as many dots: the first is `LEADS`. */
function leads (all, protocol, more = {}) {
  const letter = i => String.fromCodePoint(LEADS + i)
  if (protocol >= SPACED) return [{ type: 'space', advances: { ...more, ...Object.fromEntries(all.map((n, i) => [letter(i), n])) } }]
  // A letter is as wide as its picture, one dot here, times how much higher than that it is, rounded toward nothing after half a dot more, and one more (`BitmapProvider`, 1.16.5 jar). It is drawn 800 blocks away.
  return all.map((n, i) => ({ type: 'bitmap', file: DOT, height: n < 2 ? n - 2 : n - 1, ascent: -32768, chars: [letter(i)] }))
}

/** Puts the fonts in the pack of `files`. */
export function dressTexts (files) {
  const { newest, protocol } = files
  if (protocol < TEXTS[0] || protocol > TEXTS[1]) return
  const fonts = newest.json(FONT).providers
  for (const { type, file } of fonts) {
    if (type !== 'bitmap') throw new Error(`${FONT} has a font of the kind ${type}`)
    files.put(of(file.replace('minecraft:', '')), files.readable(file.replace('minecraft:', 'textures/')))
  }
  if (protocol < SPACED) files.put(of(DOT), bytes(picture(1, [[1, 3]], 1)))
  const letters = (size, lower) => text({
    providers: [
      ...fonts.map(({ file, height = USUAL, ascent, chars }) => ({ type: 'bitmap', file: file.replace('minecraft:', 'refract:'), height: scaled(height, size), ascent: scaled(ascent, size) - lower, chars })),
      ...leads(NEAR, protocol, { ' ': 4 })
    ]
  })
  for (const size of SIZES) files.put(`assets/refract/font/text_${size}.json`, letters(size, 0))
  for (const size of SHADED) files.put(`assets/refract/font/shadow_${size}.json`, letters(size, Math.max(scaled(1, size), 1)))
  // Sixteen marks in a row, each eight dots wide and high.
  files.put('assets/minecraft/textures/map/map_icons.png', sheet(128, MARKS.flatMap((mark, i) => mark === UNSEEN_MARK ? [] : [[`textures/map/decorations/${mark}.png`, [[0, 0, 8, 8, i % 16 * 8, Math.floor(i / 16) * 8]]]])))
  const boxes = BOXED.map((size, i) => ({ size, high: scaled(HIGH, size), first: BOXES + i * OPAQUE.length * WIDE.length }))
  for (const high of new Set(boxes.map(b => b.high))) files.put(of(`font/text/box_${high}.png`), bytes(picture(WIDE.at(-1), OPAQUE.flatMap((_, a) => WIDE.map(wide => [wide, a])), high)))
  // No letter may begin higher above its foot than it is high. So one through words has nothing below its line.
  const lines = BOXED.flatMap((size, i) => [false, true].flatMap((shadow, s) => LINED.map((up, n) => {
    const [thick, ascent] = [Math.max(scaled(1, size), 1), up < 0 ? 0 - scaled(-up, size) : scaled(up, size)]
    return { thick, high: Math.max(ascent, thick), ascent: shadow ? ascent - thick : ascent, first: LINES + ((i * 2 + s) * LINED.length + n) * WIDE.length }
  })))
  for (const { thick, high } of lines) files.put(of(`font/text/line_${high}_${thick}.png`), bytes(picture(WIDE.at(-1), WIDE.map(wide => [wide, OPAQUE.length - 1]), high, thick)))
  files.put('assets/refract/font/text.json', text({
    providers: [
      ...leads(FAR, protocol),
      ...boxes.map(({ size, high, first }) => ({
        type: 'bitmap',
        file: `refract:font/text/box_${high}.png`,
        height: high,
        ascent: scaled(ABOVE, size),
        chars: Array.from({ length: OPAQUE.length * WIDE.length }, (_, n) => String.fromCodePoint(first + n))
      })),
      ...lines.map(({ thick, high, ascent, first }) => ({
        type: 'bitmap',
        file: `refract:font/text/line_${high}_${thick}.png`,
        height: high,
        ascent,
        chars: WIDE.map((_, n) => String.fromCodePoint(first + n))
      }))
    ]
  }))
  dressMaps(files, fonts)
}

// The fonts for texts on maps.
function dressMaps (files, fonts) {
  const put = (name, providers) => files.put(`assets/refract/font/${name}.json`, text({ providers }))
  const tall = p => p.ascent > 7 ? 1 : 0
  const placed = (kind, size) => ({ height: cellsOf(size)[kind].high * size / USUAL, ascent: CELLS[kind].above * size / USUAL - LOWER })
  const letter = i => String.fromCodePoint(i)
  for (const [name, how, sizes] of [['letters', 0, ON_MAPS], ['shaded', SHADOW, SHADED_ON_MAPS], ['bold', BOLD, ON_MAPS], ['bold_shaded', BOLD | SHADOW, SHADED_ON_MAPS]]) {
    for (const size of sizes) {
      put(`${name}_${size}`, [
        ...fonts.map(p => {
          const cell = cellsOf(size)[tall(p)]
          const chars = p.chars.slice(0, rowsOf(p.file)[how & BOLD ? 1 : 0])
          const file = `font/text/${p.file.replace(/^minecraft:font\/|\.png$/g, '')}_${name}_${cell.high}.png`
          files.put(of(file), celled(p.file.replace('minecraft:', 'textures/'), [[...p.chars[0]].length, p.chars.length], chars.length, cell, how))
          return { type: 'bitmap', file: `refract:${file}`, ...placed(tall(p), size), chars }
        }),
        ...leads([...NEAR, own(size)], files.protocol, { ' ': 4 })
      ])
    }
  }
  for (const size of ON_MAPS) {
    const high = scaled(HIGH, size)
    files.put(of(`font/text/box_${high}.png`), bytes(picture(WIDE.at(-1), OPAQUE.flatMap((_, a) => WIDE.map(wide => [wide, a])), high)))
    // Where a dot of the text is a dot and a half of the map, one of the picture is one of the map.
    const each = size % USUAL ? size / USUAL : 1
    put(`cells_${size}`, [
      ...leads(FAR, files.protocol),
      { type: 'bitmap', file: `refract:font/text/box_${high}.png`, height: high, ascent: size - LOWER, chars: Array.from({ length: OPAQUE.length * WIDE.length }, (_, n) => letter(BOXES + n)) },
      ...cellsOf(size).flatMap(({ high, box, above }, kind) => {
        const [behind, before] = [`font/text/pieces_${high}${each > 1 ? `_${size}` : ''}.png`, `font/text/strokes_${high}.png`]
        files.put(of(behind), bytes(pieces(high, box, each, size)))
        files.put(of(before), bytes(strokes(high, [above - LINED[0], above - LINED[1], above - LINED[1] + 1])))
        return [
          { type: 'bitmap', file: `refract:${behind}`, ...placed(kind, size), chars: OPAQUE.map((_, a) => cuts(size).map(([n]) => letter(PIECES + (kind * OPAQUE.length + a) * LONG.length * 2 + n)).join('')) },
          { type: 'bitmap', file: `refract:${before}`, ...placed(kind, size), chars: [0, 1, 2].map(line => LONG.map((_, n) => letter(STROKES + (kind * 3 + line) * LONG.length + n)).join('')) }
        ]
      })
    ])
  }
}

/** How far a letter of `size` leads beside those of `NEAR`: as far as the dot behind it is wide. */
const own = size => Math.floor(size / USUAL) - 1

// The pieces of a box behind a letter, a row for each of `OPAQUE` and one beside the other as wide as `cuts` says, with `each` dots of the picture for one of the text.
const pieces = (high, box, each, size) => {
  const [wide, all] = [CELL * each, cuts(size).map(([, dots]) => each > 1 ? dots : dots * USUAL / size)]
  return dotted(wide * all.length, high * each * OPAQUE.length, (x, y) => {
    const row = y % (high * each) / each
    return x % wide < all[Math.floor(x / wide)] && row >= box && row < box + HIGH ? Math.floor(y / (high * each)) + 1 : 0
  })
}
// Lines that begin in these rows of a cell, two dots of the picture for one of the text.
const strokes = (high, rows) => dotted(CELL * 2 * LONG.length, high * 2 * rows.length, (x, y) => {
  const [row, first] = [y % (high * 2), rows[Math.floor(y / (high * 2))] * 2]
  return x % (CELL * 2) < LONG[Math.floor(x / (CELL * 2))] * 2 && row >= first && row < first + 2 ? OPAQUE.length : 0
})

/** A PNG `width` wide, with `high` rows for each of `rows`, [how many of its dots are white from the left on, which of `OPAQUE` they are], in the first `thick` of them. The rest is nothing. */
export const picture = (width, rows, high, thick = high) => dotted(width, rows.length * high, (x, y) => {
  const [wide, a] = rows[Math.floor(y / high)]
  return x < wide && y % high < thick ? a + 1 : 0
})

// A PNG so large, of which `at` says for each dot whether it is nothing, 0, or which of `OPAQUE`, from 1 on.
function dotted (width, height, at) {
  const chunk = (type, body) => {
    const all = Buffer.concat([Buffer.from(type), body])
    const out = Buffer.alloc(all.length + 8)
    out.writeUInt32BE(body.length, 0)
    all.copy(out, 4)
    out.writeUInt32BE(crc32(all), all.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  // Eight bits for a dot, which is the number of its color in a list.
  head.set([8, 3], 8)
  const dots = Array.from({ length: height }, (_, y) => [0, ...Array.from({ length: width }, (_, x) => at(x, y))]).flat()
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', head),
    chunk('PLTE', Buffer.alloc(3 * (OPAQUE.length + 1), 255)),
    chunk('tRNS', Buffer.from([0, ...OPAQUE])),
    chunk('IDAT', deflateSync(Buffer.from(dots), { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}
