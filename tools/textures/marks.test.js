// The marks of blocks that are drawn as nothing, on a made-up light block: none of the games is here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { dressCoats, torn } from './coats.js'
import { Files } from './files.js'
import { MARKED, MARK_MODEL, isMark, markOf, marked } from './marks.js'
import { MARK, packed, sideOf, turnsOf, wayOf } from './shown.js'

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

test('a light block has its mark where the game lacks it and draws a snowball as what it carries', () => {
  for (const protocol of [404, MARKED[0], 578, MARKED[1], MARKED[1] + 1]) {
    const has = protocol >= 477 && protocol <= 754
    const block = marked(light, newest, protocol)
    assert.equal(block.looks.every(l => l.parts.every(isMark)), has, protocol)
    assert.equal(markOf(block).length, has ? 1 : 0, protocol)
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

test('a mark is a block wide, upright, and looks half up for the game', () => {
  const { elements: [{ from, to, rotation, faces }], display: { ground: { rotation: turn, scale } } } = MARK_MODEL
  assert.deepEqual(Object.keys(faces), ['south'])
  assert.ok([...from, ...to].every(n => n >= -16 && n <= 32) && scale.every(n => n <= 4))
  const by = (deg, [x, y, z]) => { const [s, c] = [Math.sin, Math.cos].map(f => f(deg * Math.PI / 180)); return [x, y * c - z * s, y * s + z * c] }
  const placed = p => by(turn[0], by(rotation.angle, p.map(n => n - 8)).map((n, i) => n * scale[i])).map(n => Math.round(n * 1000) / 1000 + 0)
  assert.deepEqual([placed(from), placed(to)], [[-8, -8, 0], [8, 8, 0]])
  // The way the side counts as looking, and how long that is once the model is drawn smaller, as 1.15 and newer have it.
  const [, up, ahead] = by(turn[0], [0, 0, 1])
  assert.ok(Math.abs(up - ahead) < 1e-9 && up > 0)
  assert.ok(Math.cbrt(scale[0] * scale[1] * scale[2]) / scale[2] > 1)
})
