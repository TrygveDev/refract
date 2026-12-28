// Signs that hang on the games that have none: what lies under them and how low their words are.
import test from 'node:test'
import assert from 'node:assert/strict'
import { blocks, states } from './data.js'
import { dressSigns, fewer, isLent, letters, lowered, thinned, under } from './signs.js'

const propsOf = (name, id) => new Map(states(blocks.get(name))).get(id)

test('under a sign that hangs lies one that stands and is turned the same way', () => {
  let tried = 0
  for (const name of ['oak_hanging_sign', 'poplar_hanging_sign', 'cherry_wall_hanging_sign']) {
    for (const [, props] of states(blocks.get(name))) {
      const { as, unseen } = under({ name }, { props })
      const { rotation, waterlogged } = propsOf('jungle_sign', as)
      assert.equal(waterlogged, props.waterlogged)
      assert.equal(rotation, props.rotation ?? { south: '0', west: '4', north: '8', east: '12' }[props.facing])
      assert.ok(unseen)
      tried++
    }
  }
  assert.equal(tried, 64 + 64 + 8)
  assert.equal(under({ name: 'jungle_sign' }, { props: {} }), null)
  assert.ok(isLent('jungle_sign') && isLent('jungle_wall_sign') && !isLent('jungle_hanging_sign') && !isLent('oak_sign'))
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
  assert.equal(thinned(block), block)
  const [{ parts }] = thinned({ name: 'oak_wall_hanging_sign', looks: [{ parts: [{ model: 'minecraft:block/oak_wall_hanging_sign', y: 90, uvlock: true }] }] }).looks
  assert.deepEqual(parts, [{ model: 'refract:code/oak_wall_hanging_sign_90' }])
})
