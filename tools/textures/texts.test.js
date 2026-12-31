// The fonts for the sizes, boxes and shadows of floating texts on the games from 1.16 to 1.19.3.
import test from 'node:test'
import assert from 'node:assert/strict'
import { alpha } from './states.js'
import { BOXED, BOXES, CELL, CELLS, FAR, LEADS, LINES, LONG, LOWER, MARKS, NEAR, ON_MAPS, OPAQUE, PIECES, SHADED, SHADED_ON_MAPS, SIZES, STROKES, UNSEEN_MARK, WIDE, cellsOf, cuts, dressTexts, picture, scaled } from './texts.js'

const newest = { json: () => ({ providers: [{ type: 'bitmap', file: 'minecraft:font/ascii.png', ascent: 7, chars: ['AB'] }, { type: 'bitmap', file: 'minecraft:font/b.png', height: 12, ascent: 10, chars: ['é'] }] }) }
const packed = protocol => {
  const all = new Map()
  dressTexts({ newest, protocol, readable: file => file, put: (path, made) => all.set(path, made) })
  return all
}
const fontOf = (all, name) => all.get(`assets/refract/font/${name}.json`).json.providers
const pictureOf = (all, file) => alpha(Buffer.from(all.get(`assets/refract/textures/${file.replace('refract:', '')}`).base64, 'base64'))

test('only a game that can name a font and has no text displays gets these', () => {
  for (const protocol of [47, 498, 578, 762, 776]) assert.equal(packed(protocol).size, 0, `${protocol}`)
  for (const protocol of [735, 758, 759, 761]) assert.ok(packed(protocol).has('assets/refract/font/text.json'), `${protocol}`)
})

test('letters of every size stand on the same line, and those of a shadow as much lower as it is', () => {
  const all = packed(758)
  for (const size of SIZES) {
    const [usual, tall] = fontOf(all, `text_${size}`)
    assert.deepEqual([usual.height, usual.ascent, tall.height, tall.ascent], [size, scaled(7, size), scaled(12, size), scaled(10, size)])
    // A game says no to a font whose letters stand higher than they are.
    for (const p of [usual, tall]) assert.ok(p.ascent <= p.height, `${size}`)
  }
  for (const size of SHADED) {
    const lower = Math.max(Math.round(size / 8), 1)
    assert.equal(fontOf(all, `shadow_${size}`)[0].ascent, scaled(7, size) - lower)
  }
  assert.ok(!all.has('assets/refract/font/text_8.json'), 'the usual size is the game\'s own font')
})

test('a letter that leads does so by as many dots on every game', () => {
  // As a game before 1.19 works it out from the one dot of the picture (`BitmapProvider`, 1.16.5 jar).
  const led = p => Math.trunc(0.5 + p.height) + 1
  for (const [name, wanted] of [['text', FAR], ['text_12', NEAR], ['shadow_8', NEAR], ['cells_40', FAR], ['bold_40', [...NEAR, 4]], ['shaded_28', [...NEAR, 2]]]) {
    const old = fontOf(packed(758), name).filter(p => p.file.endsWith('dot.png'))
    assert.deepEqual(old.map(led), wanted)
    assert.deepEqual(old.map(p => p.chars[0].codePointAt(0) - LEADS), wanted.map((_, i) => i))
    for (const p of old) assert.ok(p.ascent <= p.height)
    const { advances } = fontOf(packed(759), name).find(p => p.type === 'space')
    assert.deepEqual(wanted.map((_, i) => advances[String.fromCodePoint(LEADS + i)]), wanted)
    // From 1.19 on a font has no space unless it says so, and the engine puts the rest behind it.
    assert.equal(advances[' '], wanted === FAR ? undefined : 4)
  }
})

test('a box is as high as a line, and as wide and as opaque as its letter says', () => {
  const all = packed(758)
  const boxes = fontOf(all, 'text').filter(p => p.file.includes('/box_'))
  assert.equal(boxes.length, BOXED.length)
  for (const [i, { file, height, ascent, chars }] of boxes.entries()) {
    const size = BOXED[i]
    assert.equal(height, Math.round(10 * size / 8))
    assert.equal(ascent, size)
    assert.ok(ascent <= height)
    assert.equal(chars[0].codePointAt(0), BOXES + i * OPAQUE.length * WIDE.length)
    const { width, height: high, at: dots } = pictureOf(all, file)
    const at = (x, y) => dots[y * width + x]
    assert.deepEqual([width, high], [32, height * chars.length], 'a dot of the picture is one of the text')
    for (const [n] of chars.entries()) {
      const [a, wide] = [OPAQUE[Math.floor(n / WIDE.length)], WIDE[n % WIDE.length]]
      for (const y of [n * height, (n + 1) * height - 1]) assert.deepEqual([at(0, y), at(wide - 1, y), wide < 32 ? at(wide, y) : 0], [a, a, 0])
    }
  }
  assert.ok(BOXES + boxes.length * OPAQUE.length * WIDE.length <= LINES, 'no letter is two things')
})

test('a line under words is below their foot, one through them above it, and those of a shadow lower', () => {
  const all = packed(758)
  const lines = fontOf(all, 'text').filter(p => p.file.includes('/line_'))
  assert.equal(lines.length, 4 * BOXED.length)
  for (const [i, { file, height, ascent, chars }] of lines.entries()) {
    const size = BOXED[Math.floor(i / 4)]
    const thick = Math.max(Math.round(size / 8), 1)
    const [through, shadow] = [i % 2 === 1, i % 4 >= 2]
    assert.equal(ascent, (through ? Math.round(3.5 * size / 8) : 0 - Math.round(size / 8)) - (shadow ? thick : 0))
    assert.ok(ascent <= height)
    assert.equal(chars[0].codePointAt(0), LINES + i * WIDE.length)
    const { width, height: high, at } = pictureOf(all, file)
    assert.deepEqual([width, high], [32, height * WIDE.length])
    // As thick as a dot of its letters, and nothing below.
    for (const [n, wide] of WIDE.entries()) for (let y = 0; y < height; y++) assert.deepEqual([at[(n * height + y) * 32], at[(n * height + y) * 32 + wide - 1]], y < thick ? [255, 255] : [0, 0])
  }
  assert.ok(LINES + lines.length * WIDE.length < 0xF900, 'no language has any of these letters')
})

// Where a game puts the corners of a letter from the left and from the line it stands on, with the numbers it has for them (`BitmapProvider.Glyph` and `RawGlyph`, 1.16.5 jar).
function corners ({ height, ascent }, picture, across, down) {
  const f = Math.fround
  const [wide, high] = [picture.width / across, picture.height / down]
  const finer = f(1 / f(height / high))
  return [f(wide / finer), f(7 - ascent), f(f(7 - ascent) + f(high / finer))]
}

test('a letter on a map, what is behind it and what goes through it have the same corners', () => {
  const all = packed(758)
  for (const size of ON_MAPS) {
    const cells = fontOf(all, `cells_${size}`).filter(p => /pieces|strokes/.test(p.file))
    assert.equal(cells.length, 4)
    for (const name of ['letters', 'shaded', 'bold', 'bold_shaded']) {
      const font = all.get(`assets/refract/font/${name}_${size}.json`)?.json.providers
      assert.equal(!font, name.endsWith('shaded') && !SHADED_ON_MAPS.includes(size), `${name} ${size}`)
      const letters = (font ?? []).filter(p => !p.file.endsWith('dot.png'))
      if (font) assert.deepEqual(letters.map(p => p.chars), [['AB'], ['é']])
      for (const [i, p] of letters.entries()) {
        const { kind: op, high, top, how, rows, letters: [across, down] } = all.get(`assets/refract/textures/${p.file.replace('refract:', '')}`)
        assert.deepEqual([op, high, top, how, across, down, rows], [16, cellsOf(size)[i].high, CELLS[i].top, ['letters', 'shaded', 'bold', 'bold_shaded'].indexOf(name), [...p.chars[0]].length, 1, 1])
        const wanted = corners(p, { width: CELL * across, height: high * down }, across, down)
        for (const cell of cells.filter(c => new RegExp(`_${high}[_.]`).test(c.file))) assert.deepEqual(corners(cell, pictureOf(all, cell.file), [...cell.chars[0]].length, cell.chars.length), wanted, `${size} ${cell.file}`)
        assert.ok(p.ascent <= p.height && Number.isInteger(p.height) && Number.isInteger(p.ascent))
      }
    }
  }
})

test('the pieces of a box are as high as a line and as wide as a letter, to a dot of the map', () => {
  const all = packed(758)
  for (const size of ON_MAPS) {
    const pieces = fontOf(all, `cells_${size}`).filter(p => p.file.includes('/pieces_'))
    for (const [k, { file, height, chars }] of pieces.entries()) {
      const { width, height: high, at } = pictureOf(all, file)
      const [across, down] = [[...chars[0]].length, chars.length]
      const [wide, tall] = [width / across, high / down]
      const times = height / tall
      for (const [a, row] of chars.entries()) for (const [i, c] of [...row].entries()) {
        const n = c.codePointAt(0) - PIECES - (k * OPAQUE.length + a) * LONG.length * 2
        const dots = LONG[n >> 1] * size / 8
        const has = (x, y) => at[(a * tall + y) * width + i * wide + x]
        const [last, first] = [Array.from({ length: wide }, (_, x) => x).findLast(x => has(x, Math.floor(tall / 2))), Array.from({ length: tall }, (_, y) => y).find(y => has(0, y))]
        assert.equal((last + 1) * times, n % 2 ? Math.ceil(dots) : Math.floor(dots), `${size}: ${n}`)
        assert.equal(has(0, first), OPAQUE[a])
        // A box begins eight dots above the foot of the letters and is ten high.
        assert.deepEqual([first * times, Array.from({ length: tall }, (_, y) => y).filter(y => has(0, y)).length * times], [(CELLS[k].above - 8) * size / 8, 10 * size / 8])
      }
    }
    // Every letter is of one width, and no letter is two things.
    const codes = fontOf(all, `cells_${size}`).flatMap(p => p.chars).join('')
    assert.equal(new Set(codes).size, [...codes].length)
    assert.ok(Math.max(...[...codes].map(c => c.codePointAt(0))) < STROKES + 6 * LONG.length)
    for (const wide of LONG) assert.ok(cuts(size).some(([n]) => n === LONG.indexOf(wide) * 2), `${size}`)
  }
})

test('a line on a map lies where it does over a stand', () => {
  const all = packed(758)
  for (const { file, chars } of fontOf(all, 'cells_40').filter(p => p.file.includes('/strokes_'))) {
    const { width, height, at } = pictureOf(all, file)
    const { above, high } = CELLS.find(c => file.includes(`_${c.high}`))
    assert.deepEqual([width, height, chars.length], [CELL * 2 * LONG.length, high * 2 * 3, 3])
    const rows = [above + 1, above - 3.5, above - 2.5]
    for (const [n, row] of rows.entries()) for (const [i, wide] of LONG.entries()) {
      const shows = Array.from({ length: high * 2 }, (_, y) => y).filter(y => at[(n * high * 2 + y) * width + i * CELL * 2 + wide * 2 - 1])
      assert.deepEqual(shows, [row * 2, row * 2 + 1])
      assert.equal(wide < CELL ? at[(n * high * 2 + row * 2) * width + i * CELL * 2 + wide * 2] : 0, 0)
    }
  }
})

test('a bar behind the words of a mark is behind a letter', () => {
  assert.equal(new Set(BOXED).size, BOXED.length)
  // The bar goes from eight dots above the usual foot of the letters to two below it, and those here are three lower. From half the size of a display's text on that is no higher than a letter.
  for (const size of ON_MAPS.slice(2)) assert.ok(8 + LOWER <= scaled(7, size) && LOWER > 2, `${size}`)
})

test('every mark of a map has its picture in its place, but for the one that nobody is to see', () => {
  const { kind, file, more, width, height, pieces } = packed(758).get('assets/minecraft/textures/map/map_icons.png')
  assert.deepEqual([kind, width, height, MARKS.length], [9, 128, 128, 27])
  const all = [file, ...more].map((path, i) => [/([a-z_]+)\.png$/.exec(path)[1], pieces[i]])
  for (const [mark, [piece]] of all) assert.deepEqual(piece, [0, 0, 8, 8, MARKS.indexOf(mark) % 16 * 8, MARKS.indexOf(mark) < 16 ? 0 : 8])
  assert.deepEqual(MARKS.filter(mark => !all.some(([name]) => name === mark)), [UNSEEN_MARK])
})

test('a picture of ours is one the game can read', () => {
  const png = picture(2, [[1, 3], [2, 0]], 1)
  const { width, height, at } = alpha(png)
  assert.deepEqual([width, height, ...at], [2, 2, 255, 0, 32, 32])
})
