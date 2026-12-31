// Signs that hang on the games that have none, or not of all woods: what lies under them and how low their words are.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { blocks, states } from './data.js'
import { dressSigns, fewer, hangingModels, lentBy, letters, lowered, thinned, under, widths } from './signs.js'

const propsOf = (name, id) => new Map(states(blocks.get(name))).get(id)

test('under a sign that hangs lies one that stands and is turned the same way', () => {
  let tried = 0
  for (const name of ['oak_hanging_sign', 'poplar_hanging_sign', 'cherry_wall_hanging_sign']) {
    for (const [, props] of states(blocks.get(name))) {
      const { as, unseen } = under(760, { name }, { props })
      const { rotation, waterlogged } = propsOf('jungle_sign', as)
      assert.equal(waterlogged, props.waterlogged)
      assert.equal(rotation, props.rotation ?? { south: '0', west: '4', north: '8', east: '12' }[props.facing])
      assert.ok(unseen)
      tried++
    }
  }
  assert.equal(tried, 64 + 64 + 8)
  assert.equal(under(760, { name: 'jungle_sign' }, { props: {} }), null)
})

test('a game that has signs which hang lends one of those, turned the same way and on the same chains', () => {
  for (const [name, as] of [['poplar_hanging_sign', 'jungle_hanging_sign'], ['pale_oak_wall_hanging_sign', 'jungle_wall_hanging_sign'], ['jungle_hanging_sign', 'jungle_hanging_sign']]) {
    const [its, lent] = [name, as].map(n => [...states(blocks.get(n))])
    assert.deepEqual(its.map(([, props]) => under(762, { name }, { props }).as), lent.map(([id]) => id))
  }
  assert.equal(under(762, { name: 'poplar_sign' }, { props: {} }), null)
})

test('the pack has nothing on the picture of the signs that are lent, and those go as signs of oak', () => {
  const [stands, hangs] = ['jungle', 'hanging/jungle'].map(n => `assets/minecraft/textures/entity/signs/${n}.png`)
  assert.deepEqual(['jungle_sign', 'jungle_wall_sign', 'jungle_hanging_sign', 'jungle_wall_hanging_sign'].map(lentBy), [stands, stands, hangs, hangs])
  for (const name of ['oak_sign', 'oak_hanging_sign', 'jungle_planks']) assert.equal(lentBy(name), undefined)
  // On a game that has such signs the words are right as they are, but for a line that is too wide there, and the pack has a letter that leads back for that.
  const files = new Map()
  dressSigns({ protocol: 762, files, readable: file => file, put: (path, made) => files.set(path, made) })
  assert.deepEqual([...files], [[hangs, 'textures/block/redstone_dust_overlay.png'], ['assets/refract/font/back.json', { kind: 0, json: { providers: [{ type: 'space', advances: { '\uE000': -10 } }] } }]])
})

test('the board of a sign that hangs is as much thinner as a coat is larger where the game writes right in front of it', () => {
  const model = { elements: [{ from: [1, 0, 7], to: [15, 10, 9], faces: {} }, { from: [0, 14, 6], to: [16, 16, 10], faces: {} }], textures: { all: 'block/x' } }
  const jar = { has: file => /blockstates\/oak_hanging_sign|models\/block\/sign/.test(file), json: file => file.startsWith('blockstates') ? { variants: { '': { model: 'minecraft:block/sign' } } } : model }
  const all = hangingModels(jar)
  assert.deepEqual([...all.keys()], ['refract:code/sign', 'refract:code/near/sign'])
  assert.deepEqual([...all.values()].map(({ elements }) => elements.map(e => [e.from[2], e.to[2]])), [[[7.333, 8.667], [6, 10]], [[7.003, 8.997], [6, 10]]])
})

test('the words of a sign that hangs are where the newest game has them', () => {
  // How high the middle of the words is above the foot of the block, in pixels of a block: the letters' upper edge and their size, from the font, on a sign that stands.
  const all = [0, 1, 2, 3].map(n => {
    const { height, ascent } = lowered(n, 8, 7)
    const top = 16 * (0.5 + 0.33333334) - 16 * 0.010416667 * (n * 10 - 20 + 7 - ascent)
    return { top, low: top - 16 * 0.010416667 * height }
  })
  const wanted = [0, 1, 2, 3].map(n => {
    const top = 16 * 0.305 - 16 * 0.0140625 * (n * 9 - 18)
    return { top, low: top - 16 * 0.0140625 * 8 }
  })
  for (let n = 0; n < 4; n++) for (const edge of ['top', 'low']) assert.ok(Math.abs(all[n][edge] - wanted[n][edge]) < 0.15, `line ${n}, ${edge}: ${all[n][edge]}, not ${wanted[n][edge]}`)
})

test('letters of another height stand on the same line as the others', () => {
  for (let n = 0; n < 4; n++) {
    const [usual, accented] = [lowered(n, 8, 7), lowered(n, 12, 10)]
    // The line is as far under the upper edge as the letters go up: a pixel of the picture is as large in both.
    assert.ok(Math.abs((accented.ascent - usual.ascent) - 3 * usual.height / 8) <= 0.5)
    assert.ok(Math.abs(accented.height / usual.height - 12 / 8) < 0.05)
  }
})

test('the engine is told which letters there are, and that a space is one', () => {
  const jar = { json: () => ({ providers: [{ chars: ['AB\u0000', 'é'] }, { chars: ['CB', '\u{1F600}'] }] }) }
  assert.deepEqual(letters(jar), [[32, 32, 0], [65, 67, 1], [233, 233, 4], [0x1F600, 0x1F600, 5]])
})

test('a letter is as wide as its picture shows, with a dot behind it, and a space is 4', () => {
  // Two letters of 4 dots each, 8 high: one shows its first dot, the other its first three.
  const chunk = (type, body) => { const size = Buffer.alloc(4); size.writeUInt32BE(body.length); return Buffer.concat([size, Buffer.from(type), body, Buffer.alloc(4)]) }
  const drawn = down => {
    const head = Buffer.alloc(13)
    head.writeUInt32BE(8, 0); head.writeUInt32BE(8 * down, 4); head.set([1, 0], 8)
    const rows = Array.from({ length: 8 * down }, (_, y) => [0, y === 8 * down - 6 ? 0b10001110 : 0]).flat()
    return Buffer.concat([Buffer.alloc(8), chunk('IHDR', head), chunk('tRNS', Buffer.from([0, 0])), chunk('IDAT', deflateSync(Buffer.from(rows)))])
  }
  const of = (file, ascent, chars = ['Ab']) => ({ json: () => ({ providers: [{ file: `minecraft:font/${file}.png`, ascent, chars }] }), read: () => drawn(chars.length) })
  assert.deepEqual(widths(of('ascii', 7)), [4, 2, 4])
  // It also says of each what a map can show of it, for the engine (`on_maps`).
  assert.deepEqual(widths(of('accented', 10)), [4, 18, 20])
  const last = of('accented', 10, [...Array(25).fill('\0\0'), 'Ab'])
  assert.deepEqual(widths(last), [4, 2 + 16 + 32 + 64, 4 + 16 + 32 + 64])
})

test('before 1.16 the letters both games have are in the one font, once for each line', () => {
  const newest = { json: () => ({ providers: [{ type: 'bitmap', file: 'minecraft:font/a.png', ascent: 7, chars: ['AB\u0000', ' éx'] }] }) }
  const client = { json: () => ({ providers: [{ type: 'bitmap', chars: ['xBA', 'zzz'] }, { type: 'legacy_unicode' }] }) }
  assert.equal(fewer(client, newest, 735), undefined)
  // A space, A, B and x.
  assert.deepEqual(fewer(client, newest, 498), [[32, 32, 0], [65, 66, 1], [120, 120, 3]])
  const put = new Map()
  dressSigns({ newest, client, protocol: 498, files: put, readable: file => file, put: (path, made) => put.set(path, made) })
  const { providers } = put.get('assets/minecraft/font/default.json').json
  assert.equal(providers.length, 4)
  providers.forEach(({ file, height, ascent, chars }, n) => {
    assert.deepEqual({ file, height, ascent }, { file: 'refract:font/a.png', ...lowered(n, 8, 7) })
    assert.deepEqual(chars.map(row => [...row].map(c => c.codePointAt(0))), [[0xE001 + 4 * n, 0xE002 + 4 * n, 0], [0xE000 + 4 * n, 0, 0xE003 + 4 * n]])
  })
  assert.ok(put.has('assets/refract/textures/font/a.png') && put.has('assets/minecraft/textures/entity/signs/jungle.png'))
})

test('no other block has another model for this', () => {
  const block = { name: 'oak_sign', looks: [{ parts: [{ model: 'minecraft:block/oak_sign' }] }] }
  assert.equal(thinned(block, 760), block)
  const partsOn = protocol => thinned({ name: 'oak_wall_hanging_sign', looks: [{ parts: [{ model: 'minecraft:block/oak_wall_hanging_sign', y: 90, uvlock: true }] }] }, protocol).looks[0].parts
  assert.deepEqual(partsOn(760), [{ model: 'refract:code/oak_wall_hanging_sign_90' }])
  assert.deepEqual(partsOn(761), [{ model: 'refract:code/near/oak_wall_hanging_sign_90' }])
})
