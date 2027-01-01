import fs from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { BREWS, FLUNG, JAWS, SHADES, SMALLER, TILTS, WORN_SIZES, WORN_SQUARES, flying, grounded, hangWorn, jaw, squares, wearing } from './mobs.js'

const base = (name, uses, looks) => ({ name, uses, looks, models: [] })

test('models of mobs go on the item with the most room, but never on a helmet or on armor of leather', () => {
  const [hoe, sword, helmet, boots] = [base('iron_hoe', 250, 240), base('iron_sword', 250, 200), base('iron_helmet', 165, 2), base('leather_boots', 65, 2)]
  const wears = wearing({ bases: [hoe, helmet, boots, sword] })
  assert.equal(wears.add(['a', 'b']).number, 201)
  assert.deepEqual([hoe, sword, helmet, boots].map(b => b.looks), [240, 202, 2, 2])
  assert.equal(sword.mobs, 201)
  // One of these games draws a stand's helmet as armor, whatever its model is, and colors what is of leather.
  const bases = [hoe, helmet, boots, sword]
  const more = wearing({ bases })
  assert.equal(more.add(Array(60).fill('c')).number, 1)
  assert.deepEqual(bases.slice(4).map(({ name, uses, looks, worn }) => ({ name, uses, looks, worn })), [{ name: 'elytra', uses: 432, looks: 60, worn: 0 }])
  assert.throws(() => more.add(Array(400).fill('c')), /no item has room for 400/)
})

// How bright a game shows a side that looks up on a model that is `x`, `y` and `z` large: two lights from above and a little to the sides, on a normal that is only as long as it should be where a model is as large along each axis.
const light = (protocol, [x, y, z]) => 0.4 + 0.6 * 2 / Math.hypot(0.2, 1, 0.7) * (protocol < 573 ? z / y : Math.min(1, Math.cbrt(x * y * z) / y))

test('a square over an ominous spawner has its own color in each game, and its own size', () => {
  for (const protocol of [477, 498, 573, 754, 761]) {
    for (const [i, { plane, scale }] of squares(protocol).entries()) {
      const bright = light(protocol, scale)
      assert.ok(bright > 0.9 && bright < 1.25, `${protocol}: ${bright}`)
      const [high, wide] = [(plane.to[0] - plane.from[0]) * Math.sin(Math.PI / 8) * scale[1], (plane.to[2] - plane.from[2]) * scale[2]].map(n => n / 16 * 0.4375)
      assert.ok(Math.abs(high - wide) < 1e-4 && Math.abs(high - [0.02, 0.035, 0.05, 0.065, 0.08][i]) < 1e-4, `${high} ${wide}`)
      assert.ok(plane.from.every(n => n >= -16) && plane.to.every(n => n <= 32))
    }
  }
})

test('what hangs over an ominous spawner up to 1.13.2 is in the order the engine counts in', () => {
  const engine = fs.readFileSync(new URL('../../engine/omens.calx', import.meta.url), 'utf8')
  const list = name => new RegExp(`const ${name}: \\[\\w+; \\d+\\] = \\[(.*)\\]`).exec(engine)[1].split(', ').map(Number)
  const one = name => Number(new RegExp(`const ${name}: i32 = (\\d+)`).exec(engine)[1])
  assert.deepEqual([list('WORN_SQUARES'), list('BREWS'), one('SHADES'), one('WORN_SIZES')], [WORN_SQUARES, BREWS, SHADES.length, WORN_SIZES.length])
  const pack = { files: new Map([['assets/minecraft/textures/item/wind_charge.png', {}]]), mobs: [] }
  let models
  hangWorn(pack, { add: all => { models = all; return { number: 7, item: 1 } } }, 404)
  const is = n => pack.files.get(`assets/refract/models/${models[n].slice(8)}.json`).json
  const first = WORN_SQUARES.length * SHADES.length
  assert.equal(models.length, first + 12 * WORN_SIZES.length)
  assert.deepEqual([is(0).textures[0], is(4).textures[0], is(5).textures[0]], ['square_0', 'square_4', 'square_0'].map(name => `refract:item/omen/${name}`))
  const shown = Array.from({ length: 12 }, (_, n) => is(first + n * WORN_SIZES.length)).map(({ parent, textures }) => (textures?.layer0 ?? parent).split('/').at(-1))
  assert.deepEqual(shown, ['arrow', ...BREWS.map((_, n) => `brew_${n}`), 'fire_charge', 'wind_charge', 'fire_charge', 'wind_charge'])
  // Grown it is half a block large, as one that lies there is.
  assert.ok(Math.abs(is(first + WORN_SIZES.length - 1).display.head.scale[0] * 0.4375 - 0.5) < 1e-4)
  for (const { scale } of squares(404, WORN_SQUARES)) assert.ok(light(404, scale) > 0.9 && light(404, scale) < 1.25)
})

// Where a dot of a model is in the world, in sixteenths from the feet of the small stand that wears it and looks to the south (`CustomHeadLayer` and `ItemTransform`, 1.9.4 to 1.13.2 jars): moved, then turned around x after y, and as large as said.
const worn = ({ rotation, translation, scale }, dot) => {
  let [x, y, z] = dot.map((n, i) => (n - 8) * scale[i])
  const turned = (a, b, by) => [a * Math.cos(by) - b * Math.sin(by), a * Math.sin(by) + b * Math.cos(by)]
  const [around, , over] = [rotation[1], 0, rotation[0]].map(n => n * Math.PI / 180)
  ;[z, x] = turned(z, x, around)
  ;[y, z] = turned(y, z, over)
  const at = [x, y, z].map((n, i) => (n + translation[i]) * 0.4375)
  return [-at[0], 0.72575 * 16 + 6.4 * 0.4375 + at[1], -at[2]]
}

test('what flies is at the feet of its stand and points where it goes, whatever it is tilted by', () => {
  const near = (a, b, what) => assert.ok(a.every((n, i) => Math.abs(n - b[i]) < 0.002), `${what}: ${a} instead of ${b}`)
  const [trident, spit, ball] = ['trident', 'llama_spit', 'ice_ball'].map(type => FLUNG.find(f => f.type === type))
  assert.equal(TILTS.length, 19)
  for (const degrees of TILTS) {
    const [sin, cos] = [Math.sin, Math.cos].map(f => f(degrees * Math.PI / 180))
    // The place of a trident is where its pole ends between the tips, and those are ahead (`ThrownTridentRenderer`, 26.4.1 jar).
    const held = flying(trident, degrees)
    near(worn(held, [8, 20, 8]), [0, 0, 0], `trident ${degrees}`)
    near(worn(held, [8, 24, 8]), [0, 4 * sin, 4 * cos], `its tips ${degrees}`)
    // Its boxes are nine times as thick.
    near([Math.hypot(...worn(held, [8 + 4.5, 20, 8]))], [0.5], 'its pole')
    // The spit is 0.15 blocks above its place, and the first of its cubes is behind (`LlamaSpitRenderer`).
    const spat = flying(spit, degrees)
    near(worn(spat, [8, 8, 8]), [0, 2.4, 0], `spit ${degrees}`)
    near(worn(spat, [8, 8, 12]), [0, 2.4 - 4 * sin, -4 * cos], `behind it ${degrees}`)
    // A ball looks to where it is turned, and is two sixteenths higher seen from there (`ThrownItemRenderer`).
    const round = flying(ball, degrees)
    near(worn(round, [8, 8, 8]), [0, 2 * cos, -2 * sin], `ball ${degrees}`)
    near(worn(round, [8, 8, 9]), [0, 2 * cos + sin / 2, -2 * sin + cos / 2], `its front ${degrees}`)
    for (const { translation, scale } of [held, spat, round]) assert.ok(translation.every(n => Math.abs(n) <= 80) && scale.every(n => n <= 4))
  }
})

// The same of what it holds up to 1.10.2, with its arms told to hang straight down (`LayerHeldItem`, 1.9.4 and 1.10.2 jars). In the left hand all but the scale is the other way around.
const held = ({ rotation, translation, scale }, dot, left) => {
  const turned = (a, b, by) => [a * Math.cos(by) - b * Math.sin(by), a * Math.sin(by) + b * Math.cos(by)]
  let [x, y, z] = dot.map((n, i) => (n - 8) * scale[i])
  const [first, second, third] = rotation.map((n, i) => n * Math.PI / 180 * (left && i ? -1 : 1))
  ;[x, y] = turned(x, y, third)
  ;[z, x] = turned(z, x, second)
  ;[y, z] = turned(y, z, first)
  const [side, ahead, up] = [x + translation[0] * (left ? -1 : 1), y + translation[1], z + translation[2]].map(n => n / 2)
  return [-(side + (left ? -3 : 3)), up + (0.376 + 0.1288) * 16, ahead + 0.0625 * 16 - 0.0214 * 16]
}

test('the fangs of an evoker close as they do in the newest game', () => {
  // Where a dot of the model is there (`EvokerFangsModel`, 26.4.1 jar), counted from the top of what is in the ground: x and y are the other way around in the world, and z is ahead.
  const real = ([x, y, z], open, lower, large) => {
    const by = Math.PI + (lower ? 1 : -1) * open * Math.PI / 180
    if (lower) [x, z] = [-x, -z]
    ;[x, y] = [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)]
    const at = [x + (lower ? -1.5 : 1.5), y, z + (lower ? 4 : -4)].map(n => n * large)
    return [at[0], -at[1] - 6.4, -at[2]]
  }
  const near = (a, b, what) => assert.ok(a.every((n, i) => Math.abs(n - b[i]) < 0.01), `${what}: ${a} instead of ${b}`)
  assert.equal(JAWS.length, 9)
  for (const [open, large] of [...JAWS.map(degrees => [degrees, 1]), ...SMALLER.map(large => [0, large])]) {
    const is = jaw(open, large)
    // The box of a jaw is 4 by 14 by 8 dots, from its joint on.
    for (const corner of [[0, 0, 0], [4, 0, 0], [0, 14, 0], [0, 0, 8], [4, 14, 8]]) {
      const dot = [8 - corner[0], 8 - corner[1], 8 + corner[2]]
      near(held(is.thirdperson_righthand, dot, false), real(corner, open, false, large), `the upper jaw at ${open}, ${large}: ${corner}`)
      near(held(is.thirdperson_lefthand, dot, true), real(corner, open, true, large), `the lower jaw at ${open}, ${large}: ${corner}`)
    }
  }
  for (const large of [1, ...SMALLER]) near(worn(grounded(large).head, [3, 14, 13]), [5 * large, -6.4, -5 * large], `the ground at ${large}`)
})
