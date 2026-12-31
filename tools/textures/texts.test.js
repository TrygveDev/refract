// The fonts for the sizes, boxes and shadows of floating texts on the games from 1.16 to 1.19.3.
import test from 'node:test'
import assert from 'node:assert/strict'
import { alpha } from './states.js'
import { BOXED, BOXES, FAR, LEADS, LINES, LOWER, MARKS, NEAR, ON_MAPS, OPAQUE, SHADED, SHADED_ON_MAPS, SIZES, UNSEEN_MARK, WIDE, dressTexts, picture, scaled } from './texts.js'

const newest = { json: () => ({ providers: [{ type: 'bitmap', file: 'minecraft:font/a.png', ascent: 7, chars: ['AB'] }, { type: 'bitmap', file: 'minecraft:font/b.png', height: 12, ascent: 10, chars: ['é'] }] }) }
const packed = protocol => {
  const all = new Map()
  dressTexts({ newest, protocol, readable: file => file, put: (path, made) => all.set(path, made) })
  return all
}
const fontOf = (all, name) => all.get(`assets/refract/font/${name}.json`).json.providers
/** How much lower what is of `size` stands: that for maps does. */
const down = size => ON_MAPS.includes(size) ? LOWER : 0

test('only a game that can name a font and has no text displays gets these', () => {
  for (const protocol of [47, 498, 578, 762, 776]) assert.equal(packed(protocol).size, 0, `${protocol}`)
  for (const protocol of [735, 758, 759, 761]) assert.ok(packed(protocol).has('assets/refract/font/text.json'), `${protocol}`)
})

test('letters of every size stand on the same line, and those of a shadow as much lower as it is', () => {
  const all = packed(758)
  for (const size of [...SIZES, ...ON_MAPS]) {
    const [usual, tall] = fontOf(all, `text_${size}`)
    assert.deepEqual([usual.height, usual.ascent, tall.height, tall.ascent], [size, scaled(7, size) - down(size), scaled(12, size), scaled(10, size) - down(size)])
    // A game says no to a font whose letters stand higher than they are.
    for (const p of [usual, tall]) assert.ok(p.ascent <= p.height, `${size}`)
  }
  for (const size of [...SHADED, ...SHADED_ON_MAPS]) {
    const lower = Math.max(Math.round(size / 8), 1) + down(size)
    assert.equal(fontOf(all, `shadow_${size}`)[0].ascent, scaled(7, size) - lower)
  }
  assert.ok(!all.has('assets/refract/font/text_8.json'), 'the usual size is the game\'s own font')
})

test('a letter that leads does so by as many dots on every game', () => {
  // As a game before 1.19 works it out from the one dot of the picture (`BitmapProvider`, 1.16.5 jar).
  const led = p => Math.trunc(0.5 + p.height) + 1
  for (const [name, wanted] of [['text', FAR], ['text_12', NEAR], ['shadow_8', NEAR]]) {
    const old = fontOf(packed(758), name).filter(p => p.file.endsWith('dot.png'))
    assert.deepEqual(old.map(led), wanted)
    assert.deepEqual(old.map(p => p.chars[0].codePointAt(0) - LEADS), wanted.map((_, i) => i))
    for (const p of old) assert.ok(p.ascent <= p.height)
    const { advances } = fontOf(packed(759), name).find(p => p.type === 'space')
    assert.deepEqual(wanted.map((_, i) => advances[String.fromCodePoint(LEADS + i)]), wanted)
    // From 1.19 on a font has no space unless it says so, and the engine puts the rest behind it.
    assert.equal(advances[' '], name === 'text' ? undefined : 4)
  }
})

test('a box is as high as a line, and as wide and as opaque as its letter says', () => {
  const all = packed(758)
  const boxes = fontOf(all, 'text').filter(p => p.file.includes('/box_'))
  assert.equal(boxes.length, BOXED.length)
  for (const [i, { file, height, ascent, chars }] of boxes.entries()) {
    const size = BOXED[i]
    assert.equal(height, Math.round(10 * size / 8))
    assert.equal(ascent, size - down(size))
    assert.ok(ascent <= height)
    assert.equal(chars[0].codePointAt(0), BOXES + i * OPAQUE.length * WIDE.length)
    const { width, height: high, at: dots } = alpha(Buffer.from(all.get(`assets/refract/textures/${file.replace('refract:', '')}`).base64, 'base64'))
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
    assert.equal(ascent, (through ? Math.round(3.5 * size / 8) : 0 - Math.round(size / 8)) - (shadow ? thick : 0) - down(size))
    assert.ok(ascent <= height)
    assert.equal(chars[0].codePointAt(0), LINES + i * WIDE.length)
    const { width, height: high, at } = alpha(Buffer.from(all.get(`assets/refract/textures/${file.replace('refract:', '')}`).base64, 'base64'))
    assert.deepEqual([width, high], [32, height * WIDE.length])
    // As thick as a dot of its letters, and nothing below.
    for (const [n, wide] of WIDE.entries()) for (let y = 0; y < height; y++) assert.deepEqual([at[(n * height + y) * 32], at[(n * height + y) * 32 + wide - 1]], y < thick ? [255, 255] : [0, 0])
  }
  assert.ok(LINES + lines.length * WIDE.length < 0xF900, 'no language has any of these letters')
})

test('no size is on maps and over a stand, and a bar behind the words of a mark is behind a letter', () => {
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
