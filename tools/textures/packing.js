// Lays the pictures of mobs out closer for the games up to 1.13.2.
//
// Those put each picture that a model has on one large picture, make four smaller copies of it dot by dot, whether there is something in a dot or not, and stand still until that is done. A mob's
// models show a quarter of its picture, which is also filled up to a square there. So such a game gets a picture with only the sides that some model shows, and models that say where those are now.
import { sheet, text } from './files.js'
import { keyOf } from './recipe.js'
import { alpha, alphaOf } from './states.js'

/** The first number of `mobPart`'s `worn` that says a game takes only square pictures (`FILLED` in engine/textures/bones.calx). */
const FILLED = 4
// A game's list of its pictures has only as many smaller copies as a side of each can be halved.
const STEP = 16
/** Where a piece may begin (`GRID` in engine/textures/picture.calx). */
const GRID = 2
// What a game doesn't draw at all (`UNSEEN` in engine/textures/picture.calx).
const UNSEEN = 25

// Where the one box of a model without any is, which nobody sees (`worn` in engine/textures/bones.calx).
const NOWHERE = '[8,8,8]'

/** What the faces of `model`, the text of one, show of a picture with sides of `side`: [left, top, right, bottom] in its dots. */
export function shown (model, side) {
  return (JSON.parse(model).elements ?? []).filter(e => JSON.stringify(e.from) !== NOWHERE || e.to[0] > 8.01).flatMap(e => Object.values(e.faces)).filter(f => f.texture === '#0').map(({ uv }) => {
    const [a, b, c, d] = uv.map(n => n * side / 16)
    return [Math.floor(Math.min(a, c) + 0.01), Math.floor(Math.min(b, d) + 0.01), Math.ceil(Math.max(a, c) - 0.01), Math.ceil(Math.max(b, d) - 0.01)]
  })
}

const within = (a, b) => b[0] <= a[0] && b[1] <= a[1] && b[2] >= a[2] && b[3] >= a[3]
/** Each of `all` once, and none that is a part of another. */
export function apart (all) {
  const once = [...new Map(all.map(r => [r.join(), r])).values()]
  return once.filter(r => !once.some(o => o !== r && within(r, o)))
}

const even = n => Math.ceil(n / GRID) * GRID
// Ways to begin: with the longest, the highest or the largest.
const ORDERS = [(a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h, (a, b) => b.h - a.h || b.w - a.w, (a, b) => b.w * b.h - a.w * a.h || b.h - a.h]

// Where each of `boxes` goes on a square with sides of `side`, or nothing if they find no room in this order: each where the least is left beside it.
function placed (boxes, side) {
  let free = [{ x: 0, y: 0, w: side, h: side }]
  const out = []
  for (const { w, h, of } of boxes) {
    const [best] = free.filter(f => w <= f.w && h <= f.h).sort((a, b) => Math.min(a.w - w, a.h - h) - Math.min(b.w - w, b.h - h) || a.y - b.y || a.x - b.x)
    if (!best) return
    const { x, y } = best
    out.push({ of, x, y })
    const left = free.flatMap(f => x >= f.x + f.w || x + w <= f.x || y >= f.y + f.h || y + h <= f.y
      ? [f]
      : [
          { ...f, w: x - f.x },
          { ...f, x: x + w, w: f.x + f.w - x - w },
          { ...f, h: y - f.y },
          { ...f, y: y + h, h: f.y + f.h - y - h }
        ].filter(r => r.w > 0 && r.h > 0))
    const once = [...new Map(left.map(f => [Object.values(f).join(), f])).values()]
    const inside = (a, b) => within([a.x, a.y, a.x + a.w, a.y + a.h], [b.x, b.y, b.x + b.w, b.y + b.h])
    free = once.filter(f => !once.some(o => o !== f && inside(f, o)))
  }
  return out
}

/** `rects`, none of which is a part of another, on the smallest square they find room on: its `side`, and `pieces` as [x, y, width, height, left, top]. */
export function laidOut (rects) {
  const boxes = rects.map(of => ({ of, w: even(of[2] - of[0]), h: even(of[3] - of[1]) }))
  const dots = boxes.reduce((n, b) => n + b.w * b.h, 0)
  for (let side = STEP; ; side += STEP) {
    if (dots > side * side) continue
    for (const order of ORDERS) {
      const there = placed(boxes.toSorted(order), side)
      if (there) return { side, pieces: there.map(({ of: [a, b, c, d], x, y }) => [a, b, c - a, d - b, x, y]) }
    }
  }
}

// How many of the squares of 2 by 2 dots of `png` have nothing in them. Each is one dot of the first smaller copy, and the slowest kind for a game up to 1.12.2 on some processors.
function emptyOf (png) {
  const { width, height, at } = alpha(png)
  let n = 0
  for (let y = 0; y + 1 < height; y += 2) for (let x = 0; x + 1 < width; x += 2) if (!(at[y * width + x] | at[y * width + x + 1] | at[(y + 1) * width + x] | at[(y + 1) * width + x + 1])) n++
  return n
}

/**
 * What a game puts on its large picture and makes smaller copies of: how many `dots` the pictures have that the models of `pack` and of its `client` name, each step of a moving one too, and how
 * many of the dots of the first smaller copy are `empty`.
 */
export function atlas (pack, client) {
  const paths = new Set([client, pack].flatMap(jar => [...jar.files.keys()].filter(path => /^assets\/\w+\/models\/.*\.json$/.test(path))))
  const lies = path => [pack, client].find(jar => jar.files.has(path))
  const pictures = new Set([...paths].flatMap(path => Object.values(JSON.parse(lies(path).readPath(path)).textures ?? {})).map(name => name.replace(/^minecraft:/, '')))
  return [...pictures].map(name => name.includes(':') ? `assets/${name.replace(':', '/textures/')}.png` : `assets/minecraft/textures/${name}.png`).filter(lies)
    .reduce(({ dots, empty }, path) => {
      const png = lies(path).readPath(path)
      return { dots: dots + png.readUInt32BE(16) * png.readUInt32BE(20), empty: empty + emptyOf(png) }
    }, { dots: 0, empty: 0 })
}

const SHAPE = /^assets\/refract\/models\/item\/mob\/(\w+)\/[\w/]+\.json$/
const PICTURE = /^assets\/refract\/textures\/item\/mob\/\w+\.png$/

/**
 * A picture that runs, as one of a block that moves: `pieces` of `file` ([x, y, width, height, left, top]) on `width` by `height` dots, below each other as often as it takes until they are where they were, each time `by` dots further along
 * the picture, which is `wide`.
 */
export function running (file, wide, by, [width, height], pieces) {
  const all = Array.from({ length: wide / by }, (_, i) => pieces.flatMap(([x, y, w, h, left, top]) => {
    const from = (x + i * by) % wide
    const first = Math.min(w, wide - from)
    return [[from, y, first, h, left, i * height + top], ...first < w ? [[0, y, w - first, h, left + first, i * height + top]] : []]
  }))
  return sheet(width, [[file, all.flat()]], height * all.length)
}

/** What a game has to know of one. */
export const paced = (width, height) => text({ animation: { width, height } })

/** Whether `f` of files.js makes the parts of a mob for a game that takes only square pictures. */
export const isSquare = f => f.kind === 7 && !!(f.how.worn & FILLED)

/**
 * Lays out what the mobs of `packs` show in the games that `isSquare` is for. `made` gives the text that comes out of one of those changes, and `newest` is the jar the pictures are from. What a pack
 * has of them is another change then. The `layouts` come back, for `plan`, and `sides`, for `lost`: how many sides with something to see each model has, under the key of its new change.
 */
export function layOut (packs, newest, made) {
  // Shapes that some picture is on have one layout: a camel sits as another shape than it stands.
  const groups = new Map()
  const groupOf = name => {
    let at = groups.get(name) ?? { name }
    while (at.to) at = at.to
    groups.set(name, at)
    return at
  }
  const mine = packs.filter(p => [...p.files.values()].some(isSquare))
  const shapes = new Map()
  for (const p of mine) {
    for (const [shape, pictures] of p.drawn) {
      const its = shapes.get(shape) ?? { pictures: new Set(), rects: [] }
      shapes.set(shape, its)
      its.runs = p.runs.has(shape)
      for (const file of pictures) {
        its.pictures.add(file)
        const [a, b] = [groupOf(shape), groupOf(file)]
        if (a !== b) b.to = a
      }
    }
    for (const [path, f] of p.files) {
      if (!isSquare(f)) continue
      const its = shapes.get(SHAPE.exec(path)[1])
      its.changes ??= new Map()
      if (!its.changes.has(keyOf(f))) its.changes.set(keyOf(f), made(f).toString('utf8').split('\n').filter(Boolean))
    }
  }
  const layouts = []
  const sides = new Map()
  const numbers = new Map()
  const seen = new Map()
  for (const [shape, { pictures, changes, runs }] of shapes) {
    const all = [...pictures].map(file => alphaOf(newest, file.slice('textures/'.length, -'.png'.length)))
    const [side, ...others] = new Set(all.map(p => Math.max(p.width, p.height)))
    if (others.length) throw new Error(`${shape} has pictures of ${[side, ...others].join(' and ')} dots`)
    const rects = apart([...changes.values()].flat().flatMap(line => shown(line, side)))
    if (rects.some(([a, b]) => a < 0 || b < 0)) throw new Error(`${shape} shows something beside its picture`)
    // What is beyond its edge begins again at the other one, as for the mob's own model. And all of a line comes by where the picture runs.
    const isSeen = ([a, b, c, d]) => all.some(({ width, height, at }) => {
      for (let y = b; y < d; y++) for (let x = runs ? 0 : a; x < (runs ? width : c); x++) if (at[(y % height) * width + x % width] > UNSEEN) return true
      return false
    })
    const its = rects.filter(isSeen)
    seen.set(shape, its)
    for (const [key, lines] of changes) changes.set(key, lines.map(line => shown(line, side).filter(r => its.some(s => within(r, s))).length))
  }
  for (const [shape] of shapes) {
    const group = groupOf(shape)
    if (numbers.has(group)) continue
    numbers.set(group, layouts.length)
    layouts.push(laidOut(apart([...shapes.keys()].filter(s => groupOf(s) === group).flatMap(s => seen.get(s)))))
  }
  // A picture is read once for all the colors that some pack has it in.
  const paints = new Map()
  const paintOf = ({ color = 0xFFFFFF, redder }) => ({ color, ...redder && { redder } })
  const alike = (a, b) => a.color === b.color && a.redder === b.redder
  const pictures = p => [...p.files].filter(([path, f]) => PICTURE.test(path) && groups.has(f.file) && f.kind !== 9)
  for (const [, f] of mine.flatMap(pictures)) {
    const its = paints.get(f.file) ?? []
    paints.set(f.file, its)
    if (!its.some(paint => alike(paint, paintOf(f)))) its.push(paintOf(f))
  }
  for (const p of mine) {
    for (const { path, file, wide, by } of p.runs.values()) {
      const { side, pieces } = layouts[numbers.get(groupOf(file))]
      p.files.set(path, running(file, wide, by, [side, side], pieces))
      p.files.set(`${path}.mcmeta`, paced(side, side))
    }
    for (const [path, f] of pictures(p)) {
      const all = paints.get(f.file)
      p.files.set(path, { kind: 13, file: f.file, laid: numbers.get(groupOf(f.file)), paints: all, part: all.findIndex(paint => alike(paint, paintOf(f))) })
    }
    for (const [path, f] of p.files) {
      if (isSquare(f)) {
        const [, shape] = SHAPE.exec(path)
        const laid = numbers.get(groupOf(shape))
        const shows = layouts[laid].pieces.flatMap(([x, y, w, h], i) => seen.get(shape).some(r => within(r, [x, y, x + w, y + h])) ? [i] : [])
        const now = { ...f, how: { ...f.how, laid, shows } }
        sides.set(keyOf(now), { path, counts: shapes.get(shape).changes.get(keyOf(f)) })
        p.files.set(path, now)
      }
    }
  }
  return { layouts, sides }
}

/** The first model that has lost a side with something to see now that its picture is laid out: a game shows such a mob with a hole. `sides` is from `layOut`, and `made` gives the text of a change by its key. */
export function lost (sides, made) {
  for (const [key, { path, counts }] of sides) {
    const lines = made(key).toString('utf8').split('\n').filter(Boolean)
    const at = counts.findIndex((n, i) => shown(lines[i] ?? '{}', 16).length < n)
    if (at >= 0) return `${path} has ${shown(lines[at] ?? '{}', 16).length} of the ${counts[at]} sides of model ${at}`
  }
}
