// The models for what the newest game draws by code: how they are turned, and that each state of a block has one. Mojang's pictures aren't here, and how it all looks was seen in the games.
import test from 'node:test'
import assert from 'node:assert/strict'
import { bookOn, hasShape, quarters, reshaped, swung, withShapes } from './code.js'
import { blocks, stateOf, states } from './data.js'
import { PLACES, partsOf, turned } from './states.js'

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']
const close = (one, other) => one.every((n, i) => Math.abs(n - other[i]) < 1e-3)

/** Where a point of an element is after the element's own rotation. */
function own (point, r) {
  if (!r) return point
  const k = 'xyz'.indexOf(r.axis)
  const [i, j] = [(k + 1) % 3, (k + 2) % 3]
  const [cos, sin] = [Math.cos, Math.sin].map(f => f(r.angle * Math.PI / 180))
  const [a, b] = [point[i] - r.origin[i], point[j] - r.origin[j]]
  const out = [...point]
  out[i] = r.origin[i] + a * cos - b * sin
  out[j] = r.origin[j] + a * sin + b * cos
  return out
}
/** Three dots of the picture on each side of an element, as [uv and texture, where each of the three is]. */
const dots = (e, by = {}) => Object.entries(e.faces).map(([side, { rotation = 0, ...face }]) => [JSON.stringify(face), [[0, 0], [1, 0], [0, 1]].map(([s, t]) => {
  const [a, b] = [[s, t], [1 - t, s], [1 - s, 1 - t], [t, 1 - s]][rotation / 90]
  return turned(own(PLACES[side](e, a, b), e.rotation), by)
})]).sort(([a], [b]) => a < b ? -1 : 1)
const alike = (one, other, what) => {
  assert.deepEqual(one.map(([face]) => face), other.map(([face]) => face), what)
  one.forEach(([, at], i) => at.forEach((p, n) => assert.ok(close(p, other[i][1][n]), `${what}: ${p} for ${other[i][1][n]}`)))
}

// Another size each way, a picture of its own on each side, and one of them turned on it.
const BRICK = { from: [1, 2, 3], to: [5, 12, 9], faces: Object.fromEntries(SIDES.map((side, i) => [side, { uv: [i, 0, i + 1, 2], texture: '#all', ...side === 'west' && { rotation: 90 } }])) }

test('an element turned by quarters has each dot where the game puts it if it turns the model', () => {
  for (const x of [0, 90, 180, 270]) {
    for (const y of [0, 90, 180, 270]) {
      alike(dots(quarters(BRICK, { x, y })), dots(BRICK, { x, y }), `${x}, ${y}`)
      for (const axis of 'xyz') {
        const e = { ...BRICK, rotation: { origin: [4, 5, 6], axis, angle: 22.5 } }
        alike(dots(quarters(e, { x, y })), dots(e, { x, y }), `${x}, ${y}, around ${axis}`)
      }
    }
  }
})

test('an element is swung by as much as it is told, with no more than half a quarter of its own', () => {
  for (const axis of 'xyz') {
    for (let angle = -180; angle <= 180; angle += 22.5) {
      const e = swung(BRICK, axis, angle, [2, 7, 5])
      assert.ok(Math.abs(e.rotation?.angle ?? 0) <= 45, `${axis} ${angle}`)
      alike(dots(e), dots({ ...BRICK, rotation: { origin: [2, 7, 5], axis, angle } }), `${axis} ${angle}`)
    }
  }
})

const frame = { model: 'block/frame' }
const newest = withShapes({
  has: () => false,
  read: () => null,
  json: file => ({ variants: Object.fromEntries([...states(blocks.get(/(\w+)\.json/.exec(file)[1]))].map(([, { attachment, facing }]) => [`${attachment ? `attachment=${attachment},` : ''}facing=${facing}`, frame])) })
})
const drawn = id => { const [name, props] = stateOf(id); return partsOf(newest.json(`blockstates/${name}.json`), props) }
const idsOf = name => [...states(blocks.get(name))].map(([id]) => id)
const shaped = [...blocks.keys()].filter(hasShape)

test('each state of a block drawn by code has one model, and that has all it names', () => {
  assert.equal(shaped.length, 40)
  for (const name of shaped) {
    for (const id of idsOf(name)) {
      const parts = drawn(id)
      assert.equal(parts?.length, 1, `${name} ${id}`)
      const { textures, elements } = newest.json(`models/${parts[0].model}.json`)
      assert.ok(elements.length && elements.every(e => Object.values(e.faces).every(f => f.texture.slice(1) in textures)), `${name} ${id}`)
      // The older games turn an element by these and no others.
      assert.ok(elements.every(({ rotation: r }) => !r || [-45, -22.5, 22.5, 45].includes(r.angle)), `${name} ${id}`)
    }
  }
})

test('a head that is turned halfway has its ears held out in the model an armor stand turns by the rest', () => {
  const heads = idsOf('piglin_head').map(id => newest.json(`models/${drawn(id)[0].model}.json`))
  assert.equal(heads.filter(h => h.spun).length, heads.length * 12 / 16)
  for (const { elements, spun } of heads) {
    const its = spun ? newest.json(`models/${spun.model}.json`).elements : elements
    assert.equal(its.filter(e => e.rotation && e.rotation.axis !== 'y').length, 2)
    if (spun) assert.ok([-22.5, 22.5, 45].includes(spun.by) && elements.every(e => e.rotation.axis === 'y' && e.rotation.angle === spun.by))
  }
})

test('the lid of a shulker box is on the side it faces, and the box has the size of its block', () => {
  for (const id of idsOf('red_shulker_box')) {
    const { facing } = stateOf(id)[1]
    const [lid, below] = newest.json(`models/${drawn(id)[0].model}.json`).elements
    const [axis, end] = { up: [1, 16], down: [1, 0], south: [2, 16], north: [2, 0], east: [0, 16], west: [0, 0] }[facing]
    assert.equal([lid.from, lid.to][end ? 1 : 0][axis], end, facing)
    assert.ok(Math.abs([below.from, below.to][end ? 0 : 1][axis] - (16 - end)) < 0.02, facing)
    // The outer side of the lid is the second of the upper row in the picture, wherever it faces.
    assert.deepEqual(lid.faces[facing].uv, [4, 0, 8, 4], facing)
  }
})

test('a chest reaches the edge of its block on the side of its other half alone', () => {
  const next = { north: 'east', east: 'south', south: 'west', west: 'north' }
  const other = { north: 'south', south: 'north', west: 'east', east: 'west' }
  for (const id of idsOf('copper_chest')) {
    const { facing, type } = stateOf(id)[1]
    const { elements } = newest.json(`models/${drawn(id)[0].model}.json`)
    // The lock sticks out in front, and is no part of this.
    const [low, high] = [Math.min, Math.max].map((end, i) => [0, 2].map(a => end(...elements.slice(0, 2).map(e => [e.from, e.to][i][a]))))
    const at = { west: low[0] === 0, north: low[1] === 0, east: high[0] === 16, south: high[1] === 16 }
    const wanted = type === 'single' ? [] : [type === 'left' ? next[facing] : other[next[facing]]]
    assert.deepEqual(Object.keys(at).filter(side => at[side]), wanted, `${facing} ${type}`)
    // Its hinge is at the back.
    const { hinge } = newest.json(`models/${drawn(id)[0].model}.json`)
    assert.deepEqual(hinge, { north: [8, 9, 15], south: [8, 9, 1], west: [15, 9, 8], east: [1, 9, 8] }[facing])
    // Nobody sees the end of a half that lies against the other.
    assert.ok(wanted.every(side => elements.every(e => !e.faces[side])))
  }
})

test('a bell hangs in its frame, and a block has a look for each way it is drawn', () => {
  for (const id of idsOf('bell')) assert.deepEqual(drawn(id).map(p => p.model), ['block/frame', 'refract:code/bell'])
  for (const id of idsOf('lectern')) assert.equal(drawn(id).length, stateOf(id)[1].has_book === 'true' ? 2 : 1)
  const looksOf = name => reshaped({ name, looks: [{ parts: [], states: idsOf(name), shape: { veil: 0 } }] }, newest).looks
  // Four ways to face, times the three kinds of chest and the four poses. A head has sixteen, and four on a wall. A lectern is the same frame here whichever way it faces, but its book isn't.
  assert.deepEqual(['copper_chest', 'oxidized_copper_golem_statue', 'piglin_head', 'piglin_wall_head', 'decorated_pot', 'lectern'].map(name => looksOf(name).length), [12, 16, 16, 4, 4, 5])
  for (const look of looksOf('copper_chest')) assert.deepEqual([look.states.length, look.parts.length, look.shape], [2, 1, { veil: 0, shape: 'model' }])
  const plain = { name: 'stone', looks: [] }
  assert.equal(reshaped(plain, newest), plain)
})

test('on 1.13 the stand shows only the book, in all four directions, with or without a signal', () => {
  const states = idsOf('lectern')
  const frame = { name: 'lectern', looks: [{ parts: [{ model: 'block/lectern' }], states }] }
  const [{ block, unders }] = bookOn([{ block: frame }], newest)
  assert.equal(unders.size, 0)
  assert.equal(block.looks.length, 4)
  assert.deepEqual(block.looks.flatMap(l => l.states).sort(), states.filter(id => stateOf(id)[1].has_book === 'true').sort())
  for (const look of block.looks) for (const id of look.states) assert.deepEqual(look.parts, drawn(id).slice(1))
  assert.equal(frame.looks[0].parts[0].model, 'block/lectern')
  assert.deepEqual(bookOn([], newest), [])
})

test('a book lies on a lectern as the game puts it there, with its pages up and to the reader', () => {
  const sum = (a, b) => a.map((n, i) => n + b[i])
  const spin = (axis, degrees, [x, y, z]) => {
    const [c, s] = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)]
    return { x: [x, c * y - s * z, s * y + c * z], y: [c * x + s * z, y, c * z - s * x], z: [c * x - s * y, s * x + c * y, z] }[axis]
  }
  // LecternRenderer (26.4.1 jar) by the degrees of the side to the right of the front, as the game counts them, and BookModel with its lids at 90.
  const RIGHT = { north: 270, east: 0, south: 90, west: 180 }
  const pages = [[0.51, 0, -2.5], [0.51, 0, 2.5]]
  for (const id of idsOf('lectern')) {
    const { facing, has_book: has } = stateOf(id)[1]
    if (has !== 'true') continue
    const { elements } = newest.json(`models/${drawn(id)[1].model}.json`)
    const middles = elements.map(({ from, to, rotation: { origin, axis, angle } }) => sum(origin, spin(axis, angle, from.map((n, i) => (n + to[i]) / 2 - origin[i]))))
    for (const [i, page] of pages.entries()) {
      const wanted = sum([8, 17, 8], spin('y', -RIGHT[facing], spin('z', 67.5, sum(page, [0, -2, 0]))))
      assert.ok(middles[i + 3].every((n, at) => Math.abs(n - wanted[at]) < 0.01), `${facing}: ${middles[i + 3]} for ${wanted}`)
    }
  }
})
