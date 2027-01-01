import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { deflateSync } from 'node:zlib'
import { dressArmor } from './armor.js'
import { COPPER, FINER, MARKS, MATTE, WITHIN, armored, matte } from './shaders.js'
import { faults } from './verify.js'

// A gray picture of 64 by 32 with something at `dots`.
function picture (dots = []) {
  const rows = Buffer.alloc(32 * 129)
  for (const [x, y] of dots) rows[y * 129 + 2 + x * 2] = 255
  const chunk = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8); return b }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(64)
  head.writeUInt32BE(32, 4)
  head.set([8, 4], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

const dressed = (protocol, dots) => {
  const files = { protocol, files: new Map(), newest: { read: file => picture(file.endsWith('leather.png') ? dots : []) } }
  dressArmor(files)
  return files.files
}

test('leather armor has the picture of copper armor where nothing worn has its dots from', () => {
  const files = dressed(761, [[10, 3], [20, 20], [55, 31]])
  assert.deepEqual([...files.keys()].map(f => f.split('/').at(-1)), ['leather_layer_1.png', 'leather_layer_1_overlay.png', 'leather_layer_2.png', 'leather_layer_2_overlay.png', 'rendertype_armor_cutout_no_cull.vsh', 'rendertype_armor_cutout_no_cull.fsh'])
  const { file, times, mark, more, pieces } = files.get('assets/minecraft/textures/models/armor/leather_layer_2.png')
  assert.deepEqual([file, times, mark], ['textures/entity/equipment/humanoid_leggings/leather.png', FINER, MARKS.leather])
  assert.deepEqual(more.map(f => f.split('/').at(-1)), ['copper.png', 'leather_overlay.png'])
  // All of both is in it, and no piece is on another.
  const taken = new Set()
  for (const list of pieces) {
    assert.equal(list.reduce((n, [,, w, h]) => n + w * h, 0), 64 * 32)
    for (const [,, w, h, x, y] of list) {
      assert.ok(x + w <= 64 * FINER && y + h <= 32 * FINER)
      for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) { assert.ok(!taken.has(v * 256 + u)); taken.add(v * 256 + u) }
    }
  }
  for (const dot of [[0, 0], [24, 0], [39, 7], [56, 16], [63, 31]]) assert.throws(() => dressed(761, [dot]), new RegExp(`something at ${dot[0]}, ${dot[1]}$`))
  assert.deepEqual(WITHIN.copper, [[0, 0, 64, 32, 96, 0]])
})

test('copper armor goes as leather in the dye the pack knows', () => {
  const engine = fs.readFileSync(new URL('../../engine/steps/s777_778/armor.calx', import.meta.url), 'utf8')
  assert.equal(Number(engine.match(/const COPPER: i32 = (0x[0-9a-f]+)/)[1]), COPPER)
  assert.match(Object.values(armored(761))[0], /vec3\(255\.0, 135\.0, 95\.0\)/)
})

test('a shader of the pack may only take what the game gives', () => {
  const path = 'assets/minecraft/shaders/core/one.fsh'
  const pack = body => ({ files: new Map([[path, 0]]), readPath: () => Buffer.from(body) })
  const game = { files: new Map([[path, 0]]), readPath: () => Buffer.from('#moj_import <fog.glsl>\nuniform vec4 FogColor;\nin vec2 at;\n') }
  assert.deepEqual(faults(pack('#moj_import <fog.glsl>\nuniform vec4 FogColor;\nin vec2 at;\nvoid main() {}'), game, 761), [])
  assert.deepEqual(faults(pack('#moj_import <light.glsl>\nuniform vec4 FogColor, Other;\nin vec4 at;\n'), game, 761), ['uniform vec4 Other', 'in vec4 at', '<light.glsl>'].map(what => `${path}: the game gives it no ${what}`))
  assert.deepEqual(faults(pack(''), { files: new Map() }, 754), [`${path} is nothing this game draws with`])
  // From one shader to the next goes only what the game's own say to each other, so that either fits the one of a server's pack.
  const [corners, dots] = Object.values(armored(761))
  const outs = [...corners.matchAll(/^out (\w+) (\w+);/gm)].map(m => `${m[1]} ${m[2]}`).sort()
  assert.deepEqual(outs, ['float vertexDistance', 'vec2 texCoord0', 'vec2 texCoord1', 'vec4 normal', 'vec4 vertexColor'])
  assert.deepEqual([...dots.matchAll(/^in (\w+) ([^;]+);/gm)].flatMap(m => m[2].split(', ').map(n => `${m[1]} ${n}`)).sort(), outs)
  // Only a game with other shapes of fog is asked for its shape.
  assert.deepEqual([755, 757, 761].map(p => /FogShape/.test(Object.values(armored(p))[0])), [false, true, true])
})

test('a picture that says it is one without a glint is the only one that is drawn nearer', () => {
  const path = 'assets/minecraft/shaders/core/one.vsh'
  const own = { [path]: 'in vec2 UV0;\n', [path.replace('.vsh', '.json')]: '{"samplers":[{"name":"Sampler0"}]}' }
  const game = files => ({ files: new Map(Object.keys(files).map(f => [f, 0])), readPath: f => Buffer.from(files[f]) })
  const pack = game({ [path]: 'in vec2 UV0;\nuniform sampler2D Sampler0;\nuniform sampler2D Sampler1;\n' })
  // What the game has for the other step it has for this one too.
  assert.deepEqual(faults(pack, game(own), 761), [`${path}: the game gives it no uniform sampler2D Sampler1`])
  const all = [755, 757, 761, 765].map(p => Object.entries(matte(p)))
  for (const files of all) {
    assert.deepEqual(files.map(([f]) => f.split('/').at(-1)), ['rendertype_entity_translucent_cull.vsh', 'rendertype_item_entity_translucent_cull.vsh'])
    for (const [, how] of files) {
      // The glint of everything else fits only if this is worked out as in the game's own.
      assert.match(how, /^ {2}gl_Position = ProjMat \* ModelViewMat \* vec4\(Position, 1\.0\);$/m)
      assert.match(how, new RegExp(`its\\.a - ${MATTE.alpha}\\.0.*vec4\\(${MATTE.mark.map(n => `${n}\\.0`).join(', ')}, 0\\.0\\).*gl_Position\\.z -=`))
    }
  }
  assert.deepEqual(all.map(([[, how]]) => /FogShape/.test(how)), [false, true, true, true])
})
