// Pictures of the screen as numbers: reads and writes PNGs, and finds where a block is in one.

import zlib from 'node:zlib'
import { aim } from './player.js'

const EYES = 1.62
/** How far the game sees from top to bottom, in degrees, as it comes. */
const VIEW = 70

/** Reads a PNG of 8 bits a channel or less: { width, height, at, clear }, three bytes a pixel, and which pixels are quite see-through. */
export function readPng (png) {
  const [width, height, depth, kind] = [png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]]
  if (depth > 8 && depth !== 16) throw new Error(`a PNG of ${depth} bits`)
  const data = []
  let palette = null
  let alphas = null
  for (let at = 8; at < png.length;) {
    const [length, type] = [png.readUInt32BE(at), png.toString('latin1', at + 4, at + 8)]
    if (type === 'tRNS' && palette) alphas = png.subarray(at + 8, at + 8 + length)
    if (type === 'PLTE') palette = png.subarray(at + 8, at + 8 + length)
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + length))
    at += length + 12
  }
  const channels = [1, 0, 3, 1, 2, 0, 4][kind]
  const bytes = zlib.inflateSync(Buffer.concat(data))
  const row = Math.ceil(width * channels * depth / 8)
  const step = Math.max(1, channels * depth >> 3)
  const out = Buffer.alloc(width * height * 3)
  const clear = new Uint8Array(width * height)
  let last = Buffer.alloc(row)
  for (let y = 0; y < height; y++) {
    const from = y * (row + 1)
    const line = Buffer.from(bytes.subarray(from + 1, from + 1 + row))
    for (let i = 0; i < row; i++) {
      const [a, b, c] = [i >= step ? line[i - step] : 0, last[i], i >= step ? last[i - step] : 0]
      const p = a + b - c
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]
      line[i] += [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][bytes[from]]
    }
    for (let x = 0; x < width; x++) {
      const value = n => depth === 16 ? line[(x * channels + n) * 2] : depth === 8 ? line[x * channels + n] : line[x * depth >> 3] >> (8 - depth - (x * depth & 7)) & ((1 << depth) - 1)
      if (alphas ? alphas[value(0)] === 0 : kind > 3 && value(channels - 1) === 0) clear[y * width + x] = 1
      for (let n = 0; n < 3; n++) {
        out[(y * width + x) * 3 + n] = palette ? palette[value(0) * 3 + n] : channels < 3 ? value(0) * (depth < 8 ? 255 / ((1 << depth) - 1) : 1) : value(n)
      }
    }
    last = line
  }
  return { width, height, at: out, clear }
}

/** A part of the screen out of the file Xvfb keeps it in, an X window dump of 32 bits a pixel: { width, height, at }. */
export function fromXwd (bytes, { x, y, w, h }) {
  const field = n => bytes.readUInt32BE(n * 4)
  if (field(1) !== 7 || field(11) !== 32) throw new Error(`a screen of ${field(11)} bits a pixel, version ${field(1)}`)
  const [from, line, least] = [field(0) + field(19) * 12, field(12), field(7) === 0]
  const at = Buffer.alloc(w * h * 3)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const p = from + (y + j) * line + (x + i) * 4
      const to = (j * w + i) * 3
      for (let c = 0; c < 3; c++) at[to + c] = bytes[p + (least ? 2 - c : c + 1)]
    }
  }
  return { width: w, height: h, at }
}

/** Pictures of one size beside and below each other, `across` in a row, with a white line between. */
export function sheetOf (pictures, across) {
  const { width: w, height: h } = pictures[0]
  const columns = Math.min(across, pictures.length)
  const [width, height] = [columns * (w + 2) - 2, Math.ceil(pictures.length / columns) * (h + 2) - 2]
  const at = Buffer.alloc(width * height * 3, 255)
  for (const [n, p] of pictures.entries()) {
    const [x, y] = [n % columns * (w + 2), Math.floor(n / columns) * (h + 2)]
    for (let j = 0; j < h; j++) p.at.copy(at, ((y + j) * width + x) * 3, j * w * 3, (j + 1) * w * 3)
  }
  return { width, height, at }
}

/** The pixels in a part of a picture, as one text: equal pixels, equal text. */
export function pixels ({ width, at }, x, y, w, h) {
  return Array.from({ length: h }, (_, row) => at.toString('latin1', ((y + row) * width + x) * 3, ((y + row) * width + x + w) * 3)).join('')
}

/** How large a patch is that somebody sees at once, in dots along each side. */
const PATCH = 24
/** How far apart two colors may be to count as one, by what they have of each part for one of the brightest. A picture's own dots are that far from their middle. */
const ALIKE = 0.12

/**
 * How much of a picture has the color `wrong` and not `right`, each as `#rrggbb`, whatever light they are in: `{ dots, patch }`, all of it, and the largest part of a square of 24 by 24 dots, in percent.
 * For what shines through where the other one should be seen. The two have to differ by more than how bright they are.
 */
export function shining ({ width, height, at }, wrong, right) {
  const parts = (r, g, b) => { const most = Math.max(r, g, b, 1); return [r / most, g / most, b / most] }
  const [no, yes] = [wrong, right].map(c => parts(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))))
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const across = Math.ceil(width / PATCH)
  const squares = new Uint16Array(across * Math.ceil(height / PATCH))
  let dots = 0
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]
    // Too dark to tell what color it is.
    if (Math.max(r, g, b) < 50) continue
    const color = parts(r, g, b)
    if (far(color, no) > ALIKE || far(color, no) > far(color, yes)) continue
    dots++
    squares[Math.floor(i / width / PATCH) * across + Math.floor(i % width / PATCH)]++
  }
  return { dots, patch: Math.round(100 * squares.reduce((a, b) => Math.max(a, b), 0) / PATCH ** 2) }
}

/** The PNG of a picture as `readPng` gives it. */
export function writePng ({ width, height, at }) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
    length.writeUInt32BE(data.length)
    sum.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([length, body, sum])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width)
  head.writeUInt32BE(height, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const rows = Array.from({ length: height }, (_, y) => Buffer.concat([Buffer.from([0]), at.subarray(y * width * 3, (y + 1) * width * 3)]))
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))])
}

/** Where points of the world are on a screen of `width` by `height`, for a player at `from` who looks at `look`. */
export function project (from, look, { width, height }) {
  const [yaw, pitch] = aim(from, look).map(a => a * Math.PI / 180)
  const ahead = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
  const right = [-Math.cos(yaw), 0, -Math.sin(yaw)]
  const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)]
  const far = height / 2 / Math.tan(VIEW / 2 * Math.PI / 180)
  const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0)
  return (point) => {
    const to = [point[0] - from[0], point[1] - from[1] - EYES, point[2] - from[2]]
    const depth = dot(to, ahead)
    return [width / 2 + far * dot(to, right) / depth, height / 2 - far * dot(to, up) / depth]
  }
}

/**
 * Where the block at `spot` is on a screen of `width` by `height`, for a player at `from` who looks at
 * `look`: the pixels around it, as { x, y, w, h }.
 */
export function onScreen (spot, from, look, { width, height }) {
  const to = project(from, look, { width, height })
  const points = [0, 1, 2, 3, 4, 5, 6, 7].map(n => to([spot[0] + (n & 1), spot[1] + (n >> 1 & 1), spot[2] + (n >> 2 & 1)]))
  const [xs, ys] = [0, 1].map(i => points.map(p => p[i]))
  const clamp = (v, most) => Math.max(0, Math.min(most, Math.round(v)))
  const [x, y] = [clamp(Math.min(...xs), width), clamp(Math.min(...ys), height)]
  return { x, y, w: clamp(Math.max(...xs), width) - x, h: clamp(Math.max(...ys), height) - y }
}

/** The mean color of each of `n` by `n` parts of a stretch of a picture, as numbers in one list. */
export function coarse (picture, { x, y, w, h }, n = 8) {
  const [sum, count] = [new Float64Array(n * n * 3), new Float64Array(n * n)]
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const to = Math.floor(j * n / h) * n + Math.floor(i * n / w)
      const from = ((y + j) * picture.width + x + i) * 3
      for (let c = 0; c < 3; c++) sum[to * 3 + c] += picture.at[from + c]
      count[to]++
    }
  }
  return Array.from(sum, (v, i) => v / count[Math.floor(i / 3)])
}
