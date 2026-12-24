import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { PICTURES, WINDOW_NUMBERS, drawn } from './windows.js'

test('the engine has the pictures in the same order', () => {
  const said = [...fs.readFileSync(new URL('../../engine/types/pictures.calx', import.meta.url), 'utf8').matchAll(/^pub const ([A-Z_\d]+): i32 = (\d+)/gm)].map(m => [m[1].toLowerCase(), Number(m[2])])
  const { window_base: base, choices, bar_steps: steps, chest, players, ...numbers } = Object.fromEntries(said)
  assert.equal(base, WINDOW_NUMBERS)
  // Of those that differ in a number, the engine has the first.
  const firsts = PICTURES.map(({ name }, i) => [name, i + 1]).filter(([name]) => !/_\d+$/.test(name) || /^(stonecutter|loom)_0$|_chosen_1$|^bar_1$/.test(name))
  assert.deepEqual(numbers, Object.fromEntries(firsts.map(([name, n]) => [name.replace(/_\d+$/, ''), n])))
  const count = start => PICTURES.filter(({ name }) => new RegExp(`^${start}_\\d+$`).test(name)).length
  for (const window of ['stonecutter', 'loom']) assert.deepEqual([count(window), count(`${window}_chosen`)], [choices + 1, choices])
  assert.equal(count('bar'), steps + 1)
})

test('a picture is drawn where it says, dot for dot', () => {
  for (const picture of PICTURES) {
    for (const lean of [0, -30]) {
      const { elements, display: { gui: { translation: [right, up, back], scale } } } = drawn(picture, lean)
      const [left, top] = [8 + 18 * (picture.slot % 9) + 8, 18 + 18 * Math.floor(picture.slot / 9) + 8]
      // As the game does it: from the middle of the slot, 16 dots for 16 sixteenths. What a picture is leaned back by, it is higher.
      const [across, down] = [scale[0], scale[1] * Math.cos(lean * Math.PI / 180)]
      const boxes = elements.map(({ from, to }) => [from[0], to[1], to[0], from[1]].map((v, i) => i % 2 ? top - up - (v - 8) * down : left + right + (v - 8) * across))
      const sides = f => [0, 1].map(i => Math.min(...f.map(b => b[i]))).concat([2, 3].map(i => Math.max(...f.map(b => b[i]))))
      const wanted = sides(picture.parts.map(({ to: [x, y, w, h] }) => [x, y, x + w, y + h]))
      for (const [i, v] of sides(boxes).entries()) assert.ok(Math.abs(v - wanted[i]) < 0.01, `${picture.name}: ${v}, not ${wanted[i]}`)
      assert.ok([right, up, back].every(v => Math.abs(v) <= 80) && scale.every(v => v <= 4), picture.name)
      assert.ok(elements.every(({ from, to }) => [...from, ...to].every(v => v >= -16 && v <= 32)), picture.name)
    }
  }
})
