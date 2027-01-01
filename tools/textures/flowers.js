// A flower of 1.14 to 1.16.5 on the head of an armor stand, as bright as the game draws it in the ground.
//
// What a stand wears is lit by two lamps above it: a face that looks up has all the light, and one that stands upright three quarters of it or less. In the ground a flower has all of it. To whoever walks up to one
// that goes on a stand from 8 blocks on, it would grow darker there. But these games don't light a face by where it looks. They take the side of the model it is closest to, and turn that as the item's `display` says.
//
// - Up to 1.14.4 each plane is cut into its rows of dots. In the model each row leans by 22.5 degrees out of a flat floor, so it counts as the model's upper side. Then the model is made four times as large from below to above and
//   a third as wide, which sets the rows upright but for 12 degrees, and leaves that side looking up. Its own z points up there, as these games keep a normal's length by what is done to z (`GL_RESCALE_NORMAL`).
// - From 1.15 on the game works out how long a normal has to be after such a scale, with `Mth.fastInvCubeRoot`, which knows no number below 0. Of a model that is mirrored it makes a normal without end, and then cuts
//   each of its three parts off at 1. So a side that looks up by the least bit is lit like one that looks up and ahead by the same, and that has all the light. A mirrored plane is seen from its other side alone, so there are two stands. Each leans the way
//   that lifts the normals of the two planes it has, by less than a player can see.
//
// Read in the 1.14.4, 1.15.2 and 1.16.5 jars: `FaceBakery`, `ItemTransform.apply`, `PoseStack.scale` and `VertexConsumer.putBulkData`.
import { quarter } from './coats.js'
import { PLACES } from './states.js'

const NUMBERED = 477
const NEARER = 573
const TAGGED = 755

const TILT = 22.5
// The most the game lets a model be stretched, and so how far it lies out of the middle of the block.
const MOST = 4
const ROOM = 24
// In degrees: 8 dots from the middle that is less than a thousandth of a dot.
const LIFT = 0.005

const WAYS = { down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] }
const LAMPS = [[0.2, 1, -0.7], [-0.2, 1, 0.7]]

const sub = (a, b) => a.map((n, i) => n - b[i])
const sum = (a, b, by = 1) => a.map((n, i) => n + b[i] * by)
const dot = (a, b) => a.reduce((n, m, i) => n + m * b[i], 0)
const cross = (a, b) => [0, 1, 2].map(i => a[(i + 1) % 3] * b[(i + 2) % 3] - a[(i + 2) % 3] * b[(i + 1) % 3])
const unit = a => a.map(n => n / Math.hypot(...a))
const round = n => Math.round(n * 1e6) / 1e6 + 0
const MIDDLE = [8, 8, 8]

function spun (p, axis, angle) {
  const [i, j] = [(axis + 1) % 3, (axis + 2) % 3]
  const [cos, sin] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)]
  const out = [...p]
  out[i] = p[i] * cos - p[j] * sin
  out[j] = p[i] * sin + p[j] * cos
  return out
}

/** Whether this game gets such a flower. */
export const brightens = protocol => protocol >= NUMBERED && protocol < TAGGED

// Where a way in a model goes in the world once `display` has turned it, for a stand that faces south and wears things at `worn` of their size, and the same the other way.
const inWorld = ({ rotation, scale }, worn) => way => spun([2, 1, 0].reduce((p, axis) => spun(p, axis, rotation[axis]), way.map((n, i) => n * scale[i])), 1, 180).map(n => n * worn)
const inModel = ({ rotation, scale }, worn) => way => [0, 1, 2].reduce((p, axis) => spun(p, axis, -rotation[axis]), spun(way.map(n => n / worn), 1, -180)).map((n, i) => n / scale[i])

// Where a picture's place, 0 to 1 to the right and down, lies in the model on a side of an element. `by` is how many quarters the picture is turned there.
function placeOf (e, side, by, a, b) {
  const p = PLACES[side](e, ...quarter(by, a, b))
  return e.rotation ? sum(spun(sub(p, e.rotation.origin), 'xyz'.indexOf(e.rotation.axis), e.rotation.angle), e.rotation.origin) : p
}

// An element with the picture `uv` of `name` on its `side`, so that it goes `right` and `down` as it should.
function faced (e, side, right, down, uv, name) {
  const near = (p, q) => p.every((n, i) => Math.abs(n - q[i]) < 1e-3)
  for (const by of [0, 1, 2, 3]) {
    const [at, along, below] = [[0, 0], [1, 0], [0, 1]].map(([a, b]) => placeOf(e, side, by, a, b))
    if (near(sub(along, at), right) && near(sub(below, at), down)) return { ...e, faces: { [side]: { uv, ...(by && { rotation: by * 90 }), texture: `#${name}` } } }
  }
  throw new Error(`${name} lies askew`)
}

/**
 * The models of a flower whose upright planes are `faces`, as { at, right, down, uv, name }: where the picture of each begins and how far it goes to the right and down. `shows` says of a name whether its dot in a column and a row does, `grow` how
 * far each is in front of what lies under it, and `worn` what part of its size a stand's head has. Each model is { elements, display }, and the way to its place is for the caller.
 */
export function bloom (protocol, faces, shows, grow, worn) {
  const all = faces.map(f => ({ ...f, ahead: unit(cross(f.down, f.right)) }))
  return protocol >= NEARER ? mirrored(all, grow, worn) : [inRows(all, shows, grow, worn)]
}

function mirrored (all, grow, worn) {
  const larger = 1 + 2 * grow / 16
  return [1, -1].map(way => {
    const display = { rotation: [way * LIFT, 45, 0], scale: [-1, 1, 1].map(n => n / worn) }
    const to = inModel({ ...display, rotation: [0, 45, 0] }, worn)
    return {
      display,
      elements: all.flatMap(({ at, right, down, uv, name, ahead }) => {
        // The side it has in the model looks away from who sees it, and that is the one the light goes by.
        const back = unit(to(ahead)).map(n => -Math.round(n) + 0)
        if (inWorld(display, worn)(back)[1] < 0) return []
        const c = sum(MIDDLE, to(sum(sum(sum(sub(at, MIDDLE), right, 0.5), down, 0.5), ahead, grow)))
        const [r, d] = [right, down].map(v => to(v).map(n => n * larger))
        const half = [0, 1, 2].map(i => (Math.abs(r[i]) + Math.abs(d[i])) / 2)
        const side = Object.keys(WAYS).find(s => WAYS[s].every((n, i) => n === back[i]))
        return faced({ from: sub(c, half).map(round), to: sum(c, half).map(round) }, side, r, d, uv, name)
      })
    }
  })
}

function inRows (all, shows, grow, worn) {
  const rows = all.flatMap(f => Array.from({ length: 16 }, (_, row) => {
    const columns = Array.from({ length: 16 }, (_, c) => c).filter(c => shows(f.name, c, row))
    return columns.length ? [{ ...f, row, left: columns[0], end: columns.at(-1) + 1 }] : []
  }).flat())
  const far = Math.max(...rows.flatMap(({ at, right, left, end }) => [left, end].map(c => { const [x, , z] = sum(sub(at, MIDDLE), right, c / 16); return Math.hypot(x, z) })))
  const thin = far / ROOM / worn
  const display = { rotation: [-90, 0, 45], scale: [thin, thin, MOST] }
  const to = inModel(display, worn)
  const elements = rows.map(({ at, right, down, name, ahead, row, left, end }) => {
    const [r, d, n] = [right.map(v => v * (end - left) / 16), down.map(v => v / 16), ahead].map(to)
    const [axis, other] = Math.abs(r[0]) > Math.abs(r[1]) ? [0, 1] : [1, 0]
    const run = Math.abs(d[2]) / Math.tan(TILT * Math.PI / 180)
    // All of a row is in front of what lies under it, and its lower edge the most.
    const c = sum(MIDDLE, to(sum(sum(sum(sub(at, MIDDLE), right, (left + end) / 32), down, (row + 0.5) / 16), ahead, grow + run * thin * worn / 2))).map(round)
    const half = [0, 1, 2].map(i => i === axis ? Math.abs(r[i]) / 2 : i === other ? Math.abs(d[2]) / Math.sin(TILT * Math.PI / 180) / 2 : 0)
    const angle = spun([0, 0, 1], axis, TILT)[other] * n[other] > 0 ? TILT : -TILT
    const falls = [0, 1, 2].map(i => i === 2 ? d[2] : i === other ? Math.sign(n[other]) * run : 0)
    return faced({ from: sub(c, half).map(round), to: sum(c, half).map(round), rotation: { origin: c, axis: 'xy'[axis], angle } }, 'south', r, falls, [left, row, end, row + 1], name)
  })
  return { elements, display }
}

/**
 * How much of its light a face has on a stand, 0 to 1, whose game takes it to look the way `side` of its model does. Both lamps are where `Lighting` of 1.14.4 and `RenderSystem.setupLevelDiffuseLighting` of 1.16.5 put them outside the Nether.
 */
export function light (protocol, display, side) {
  const turn = inWorld({ ...display, scale: [1, 1, 1] }, 1)
  const by = display.scale.map(n => 1 / n)
  const all = by.reduce((a, b) => a * b)
  const long = WAYS[side].map((n, i) => n * by[i])
  // A card of 1.14.4's day keeps a normal as long as what is done to z says or makes it 1 long, as it likes, so the darker of the two counts.
  const normals = protocol < NEARER
    ? [turn(long.map(n => n / Math.abs(by[2]))), turn(unit(long))]
    : [turn(long.map(n => n * (all < 0 ? 1e25 : 1 / Math.cbrt(all)))).map(n => Math.max(-1, Math.min(1, n)))]
  return Math.min(...normals.map(n => Math.min(1, 0.4 + 0.6 * LAMPS.reduce((a, lamp) => a + Math.max(0, dot(n, unit(lamp))), 0))))
}

/** What is wrong with such a flower, if anything: each dot of `faces` must be seen once from where it looks, in its place but for what its row leans, and with all its light. */
export function wilted (protocol, models, faces, shows, worn) {
  const left = faces.map(f => ({ ...f, ahead: unit(cross(f.down, f.right)), dots: new Set(Array.from({ length: 256 }, (_, i) => i).filter(i => shows(f.name, i % 16, i >> 4))) }))
  for (const { elements, display } of models) {
    const out = inWorld(display, worn)
    for (const e of elements) {
      for (const [side, { uv: [x, y, x2, y2], rotation = 0, texture }] of Object.entries(e.faces)) {
        if (light(protocol, display, side) < 0.95) return `${side} of a plane is dark`
        const at = (c, r) => sum(MIDDLE, out(sub(placeOf(e, side, rotation / 90, (c - x) / (x2 - x), (r - y) / (y2 - y)), MIDDLE)))
        const ahead = unit(cross(sub(at(x, y2), at(x, y)), sub(at(x2, y), at(x, y))))
        const face = left.find(f => dot(f.ahead, ahead) > 0.95 && `#${f.name}` === texture)
        if (!face) return 'a plane looks nowhere'
        // A game leaves out what looks away from the eye, and in a mirrored model that is what looks toward it. 1.14.4 draws both.
        if (protocol >= NEARER && dot(out(WAYS[side]), face.ahead) > 0) return 'a plane is seen from behind'
        for (let r = y; r < y2; r++) {
          for (let c = x; c < x2; c++) {
            if (!shows(face.name, c, r)) continue
            const off = sub(at(c + 0.5, r + 0.5), sum(sum(face.at, face.right, (c + 0.5) / 16), face.down, (r + 0.5) / 16))
            const near = dot(off, face.ahead)
            if (near < 0.001 || near > 0.2 || Math.hypot(...sum(off, face.ahead, -near)) > 0.01) return `dot ${c} ${r} is somewhere else`
            if (!face.dots.delete(r * 16 + c)) return `dot ${c} ${r} is there twice`
          }
        }
      }
    }
  }
  return left.some(f => f.dots.size) ? 'not all of it is there' : null
}
