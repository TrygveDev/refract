// How a newer block and its stand-in look from afar, where a player sees no more of either than its color.
import { resolve } from './files.js'
import { mean, texture } from './states.js'
import { COLORS, tintOf } from './tint.js'

const known = new WeakMap()
/** The mean color of a picture, or null if the jar has none of that name. */
export function meanOf (jar, name) {
  if (!known.has(jar)) known.set(jar, new Map())
  const all = known.get(jar)
  if (!all.has(name)) all.set(name, jar.has(`textures/${name}.png`) ? mean(jar.read(`textures/${name}.png`)) : null)
  return all.get(name)
}

/** The mean color of all sides of what `parts` draw, [red, green, blue] of 255, with what the game colors by the biome as on the plains. Null for what is drawn by code. */
export function colorOf (jar, parts, name, facts) {
  const paint = COLORS[tintOf(name, facts)]
  const rgb = [16, 8, 0].map(n => (paint ?? 0xFFFFFF) >> n & 255)
  const sides = parts.map(p => [p].flat()[0]).flatMap(({ model }) => {
    const { elements = [], textures } = resolve(jar, model)
    return elements.flatMap(e => Object.values(e.faces)).map(face => {
      const its = meanOf(jar, texture(textures, face.texture))
      return its && face.tintindex !== undefined ? its.map((n, i) => n * rgb[i] / 255) : its
    })
  }).filter(Boolean)
  return sides.length ? [0, 1, 2].map(i => sides.reduce((sum, side) => sum + side[i], 0) / sides.length) : null
}

// A color in CIELAB, where two are about as far apart as they look.
function lab (rgb) {
  const [r, g, b] = rgb.map(n => n / 255).map(n => n > 0.04045 ? ((n + 0.055) / 1.055) ** 2.4 : n / 12.92)
  const [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.9505, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.0888].map(n => n > 0.008856 ? Math.cbrt(n) : 7.787 * n + 16 / 116)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

/** How far apart two colors look: up to 3 or so nobody tells them apart side by side, and red leaves are 60 from green ones. */
export function apartBy (one, other) {
  const [a, b] = [lab(one), lab(other)]
  return Math.hypot(...a.map((n, i) => n - b[i]))
}

/** For each row of `apart`, which has as many columns or more, a column of its own so that they are as near to each other as can be, all in all. */
export function nearest (apart) {
  let best = { sum: Infinity }
  const go = (taken, sum) => {
    if (sum >= best.sum) return
    if (taken.length === apart.length) best = { taken, sum }
    else for (const [column, by] of apart[taken.length].entries()) if (!taken.includes(column)) go([...taken, column], sum + by)
  }
  go([], 0)
  return best.taken
}
