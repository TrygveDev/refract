// The marks of blocks that are drawn as nothing, on a made-up light block: none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { dressCoats, onHead, torn } from './coats.js'
import { Files } from './files.js'
import { MARKED, MARK_MODEL, SNOWBALLS, wornMark, isMark, markOf, marked } from './marks.js'
import { MARK, packed, sideOf, turnsOf, wayOf } from './shown.js'
import { PLACES } from './states.js'

const jarOf = files => ({ files: new Map(Object.entries(files)), has: f => f in files, json: f => files[f], read: f => files[f] })
const newest = jarOf({
  'models/block/light_00.json': { textures: { particle: 'minecraft:item/light_00' } },
  'models/block/light_07.json': { textures: { particle: 'minecraft:item/light_07' } },
  'textures/item/light_00.png': Buffer.alloc(40),
  'textures/item/light_07.png': Buffer.alloc(40)
})
// Dark and in water, dark, and the same with some light.
const look = (level, id) => ({ parts: [{ model: `minecraft:block/light_${level}` }], states: [id], props: { level, waterlogged: `${id % 2 === 1}` }, shape: { shape: 'none' }, is: { collision: [], outline: [] } })
const light = { name: 'light', facts: {}, looks: [look('00', 5), look('00', 6), look('07', 7), look('07', 8)] }

test('a light block has its mark where the game lacks it and can show one', () => {
  for (const protocol of [47, MARKED[0], 340, 404, SNOWBALLS, 578, MARKED[1], MARKED[1] + 1]) {
    const has = protocol >= 107 && protocol <= 754
    const block = marked(light, newest, protocol)
    assert.equal(block.looks.every(l => l.parts.every(isMark)), has, protocol)
    assert.equal(markOf(block).length, has ? 1 : 0, protocol)
    // Only a snowball leaves bubbles in water.
    if (has) assert.deepEqual(block.looks.map(l => l.parts[0].wet), [protocol >= 477, false, protocol >= 477, false], protocol)
  }
  assert.equal(marked({ ...light, name: 'structure_void' }, newest, 754).looks[0].parts[0].model, 'minecraft:block/light_00')
  // The block itself is as it was: other versions ask for it too.
  assert.equal(light.looks[0].parts[0].model, 'minecraft:block/light_00')
})

test('each brightness has its picture, in water or not', () => {
  const files = new Files(newest, jarOf({}), 754)
  files.readable = file => newest.read(file)
  const coats = markOf(marked(light, newest, 754))
  const laid = dressCoats(files, coats)
  assert.deepEqual(laid.models, ['refract:mark/light_00', 'refract:mark/light_07'])
  assert.deepEqual(laid.patterns, [[0, 0, 1, 1].map((n, i) => [0, packed(n, i % 2 ? MARK : MARK + 1)])])
  for (const way of [MARK, MARK + 1]) assert.deepEqual([wayOf(packed(1, way)), sideOf(packed(1, way)), turnsOf(packed(1, way))], [way, 0, undefined])
  assert.ok(['light_00', 'light_07'].every(name => files.files.has(`assets/minecraft/textures/item/${name}.png`)))
  // What build.js looks at last sees when a picture is another's.
  const stone = { overrides: laid.numbers.get('stone').map(([n, model]) => ({ predicate: { custom_model_data: n }, model })) }
  const pack = () => {
    const json = file => file === 'models/item/stone.json' ? stone : files.files.get(file.replace(/^(\w+)\/refract:/, 'assets/refract/$1/'))?.json
    return { has: file => !!json(file), json }
  }
  assert.deepEqual(torn(pack(), newest, coats, laid, 754), [])
  files.files.set('assets/refract/models/mark/light_07.json', files.files.get('assets/refract/models/mark/light_00.json'))
  assert.equal(torn(pack(), newest, coats, laid, 754).length, 2)
})

test('a mark is a block wide, upright, and bright from above and from below', () => {
  const { elements: [{ from, to, rotation, faces }], display: { ground: { rotation: turn, scale } } } = MARK_MODEL
  assert.deepEqual(Object.keys(faces), ['south'])
  assert.ok([...from, ...to].every(n => n >= -16 && n <= 32) && scale.every(n => n <= 4))
  const by = (deg, [x, y, z]) => { const [s, c] = [Math.sin, Math.cos].map(f => f(deg * Math.PI / 180)); return [x, y * c - z * s, y * s + z * c] }
  const placed = p => by(turn[0], by(rotation.angle, p.map(n => n - 8)).map((n, i) => n * scale[i])).map(n => Math.round(n * 1000) / 1000 + 0)
  assert.deepEqual([placed(from), placed(to)], [[-8, -8, 0], [8, 8, 0]])
  // How bright it is for who looks `up` by so many degrees, on average of all ways they can turn to: two lights shine from above, and each side has two fifths of the light without them (`Lighting`, 1.14.4 and 1.16.5 jars).
  // 1.14 takes the way the side looks as it is. From 1.15 on that is longer the more the side is made smaller.
  const lights = [[0.2, 1, -0.7], [-0.2, 1, 0.7]].map(l => l.map(n => n / Math.hypot(...l)))
  const long = Math.cbrt(scale[0] * scale[1] * scale[2]) / scale[2]
  const bright = (up, long) => Array.from({ length: 24 }, (_, i) => {
    const [, y, z] = by(up + turn[0], [0, 0, 1])
    const yaw = i * Math.PI / 12
    const side = [z * Math.sin(yaw), y, z * Math.cos(yaw)].map(n => Math.max(-1, Math.min(1, n * long)))
    return Math.min(1, lights.reduce((sum, l) => sum + 0.6 * Math.max(0, l.reduce((n, k, at) => n + k * side[at], 0)), 0.4))
  }).reduce((a, b) => a + b) / 24
  for (const [up, least] of [[-60, 0.94], [-45, 0.99], [0, 0.99], [15, 0.99], [30, 0.94], [45, 0.8], [60, 0.68]]) {
    for (const by of [1, long]) assert.ok(bright(up, by) >= least, `${up} up: ${bright(up, by)}`)
  }
})

test('before 1.14 a mark is a picture on a stand, a block wide, upright, read from its front and as bright as its place whichever way it is turned', () => {
  const { elements: [{ from, to, rotation, faces }], display: { head: { rotation: [pitch, half, roll], scale, translation } } } = wornMark(onHead({ protocol: 340 }).display.head)
  assert.ok([...from, ...to].every(n => n >= -16 && n <= 32) && scale.every(n => n > 0 && n <= 4) && roll === 0)
  // It is where any other coat is, and has a picture on one side alone: these games would show that of the other through it.
  assert.deepEqual(translation, onHead({ protocol: 340 }).display.head.translation)
  assert.deepEqual(faces, { south: { uv: [0, 0, 16, 16], texture: '#all' } })
  const whole = onHead({ protocol: 340 }).display.head.scale[0]
  const by = (axis, deg, v) => { const [s, c] = [Math.sin, Math.cos].map(f => f(deg * Math.PI / 180)); const [i, j] = [[1, 2], [2, 0], [0, 1]][axis]; const out = [...v]; out[i] = v[i] * c - v[j] * s; out[j] = v[i] * s + v[j] * c; return out }
  // A stand turns what it wears by half, which the model of any other coat undoes.
  const inWorld = v => by(1, half, by(0, pitch, by(1, half, v)))
  const place = p => inWorld(by(0, rotation.angle, p.map(n => n - 8)).map((n, i) => n * scale[i] / whole)).map(n => Math.round(n * 1000) / 1000 + 0)
  // The side to the south has the start of its picture on the left and above, for who looks at it from there.
  assert.deepEqual([place(from), place(to)], [[-8, -8, 0], [8, 8, 0]])
  const lights = [[0.2, 1, -0.7], [-0.2, 1, 0.7]].map(l => l.map(n => n / Math.hypot(...l)))
  for (let yaw = 0; yaw < 360; yaw += 5) {
    const way = by(1, yaw, inWorld([0, 0, 1]))
    assert.ok(lights.reduce((sum, l) => sum + 0.6 * Math.max(0, l.reduce((n, k, at) => n + k * way[at], 0)), 0.4) >= 1, `${yaw}`)
  }
})
