import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { SINCE } from './files.js'
import { apart, atlas, laidOut, shown } from './packing.js'

const { packs } = JSON.parse(fs.readFileSync(new URL('made.json', import.meta.url), 'utf8'))

const MOST = 2_800_000

test('a game up to 1.13.2 has no more to make smaller copies of than it had', () => {
  const old = packs.filter(p => p.protocols[0] < SINCE.widePictures)
  assert.deepEqual(old.map(p => p.version), ['1.8.9', '1.9.4', '1.10.2', '1.11.2', '1.12.2', '1.13', '1.13.2'])
  for (const p of old) assert.ok(p.atlas <= MOST, `the pictures of ${p.version} have ${p.atlas} dots, and more than ${MOST} make the game stand still for longer when somebody joins: docs/dev/LEGACY_TEXTURES.md, "How long a game loads"`)
  assert.ok(packs.every(p => p.atlas === undefined || old.includes(p)))
})

test('what a game has on its large picture is what some model names, the pack before the game', () => {
  const png = (w, h) => { const b = Buffer.alloc(24); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b }
  const jar = files => ({ files: new Map(Object.entries(files)), readPath: path => Buffer.isBuffer(files[path]) ? files[path] : Buffer.from(JSON.stringify(files[path])) })
  const model = textures => ({ textures })
  const client = jar({
    'assets/minecraft/models/item/apple.json': model({ layer0: 'items/apple' }),
    'assets/minecraft/models/block/stone.json': model({ all: 'blocks/stone', side: '#all' }),
    'assets/minecraft/textures/items/apple.png': png(16, 16),
    'assets/minecraft/textures/blocks/stone.png': png(16, 16),
    'assets/minecraft/textures/entity/zombie.png': png(64, 64)
  })
  assert.equal(atlas(jar({}), client), 512)
  const pack = jar({
    'assets/minecraft/models/block/stone.json': model({ all: 'refract:item/moves', side: 'blocks/nowhere' }),
    'assets/refract/models/item/mob/x/0.json': model({ 0: 'refract:item/mob/x' }),
    'assets/refract/models/item/mob/x/1.json': {},
    'assets/refract/textures/item/moves.png': png(16, 64),
    'assets/refract/textures/item/mob/x.png': png(48, 48),
    'assets/refract/textures/item/mob/unused.png': png(64, 64)
  })
  assert.equal(atlas(pack, client), 256 + 16 * 64 + 48 * 48)
})

test('what a model shows of a picture is in whole dots, and what nobody sees is nothing', () => {
  const model = JSON.stringify({ elements: [
    { from: [0, 0, 0], to: [4, 4, 4], faces: { up: { texture: '#0', uv: [4, 0, 2, 2] }, down: { texture: '#1', uv: [0, 0, 16, 16] }, north: { texture: '#0', uv: [0.004, 2.003, 1.996, 3.997] } } },
    // The box of a model without any.
    { from: [8, 8, 8], to: [8.001, 8.001, 8.001], faces: { up: { texture: '#0', uv: [0, 0, 16, 16] } } }
  ] })
  assert.deepEqual(shown(model, 64), [[8, 0, 16, 8], [0, 8, 8, 16]])
  assert.deepEqual(shown('{}', 64), [])
})

test('every side is on the smallest square that has room for all of them, once, and none on another', () => {
  // A side that is a part of another isn't there twice.
  assert.deepEqual(apart([[0, 0, 8, 8], [2, 2, 4, 4], [0, 0, 8, 8], [6, 0, 10, 8]]), [[0, 0, 8, 8], [6, 0, 10, 8]])
  const some = [[0, 0, 8, 8], [8, 0, 13, 9], [20, 4, 21, 28], [30, 30, 62, 33], [0, 40, 16, 56], [16, 40, 32, 56], [40, 0, 47, 7]]
  for (const rects of [some, some.slice(0, 1), Array.from({ length: 40 }, (_, i) => [i, 0, i + 1 + i % 7, 5 + i % 11])]) {
    const { side, pieces } = laidOut(rects)
    assert.equal(side % 16, 0)
    assert.deepEqual(pieces.map(([x, y, w, h]) => [x, y, x + w, y + h].join()).sort(), rects.map(r => r.join()).sort())
    const taken = new Set()
    for (const [, , w, h, left, top] of pieces) {
      // Four bits a dot are written two at a time, and a piece goes on as it ends up to the next one (`laid_out` in engine/textures/picture.calx).
      assert.ok(left % 2 === 0 && top % 2 === 0)
      for (let y = top; y < top + h + h % 2; y++) for (let x = left; x < left + w + w % 2; x++) {
        assert.ok(x < side && y < side && !taken.has(y * side + x), `${x} ${y}`)
        taken.add(y * side + x)
      }
    }
  }
  assert.equal(laidOut([[0, 0, 16, 16], [16, 0, 32, 16], [0, 16, 16, 32], [16, 16, 32, 31]]).side, 32)
})
