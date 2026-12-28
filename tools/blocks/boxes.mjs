// Shapes of blocks as lists of boxes, each [x, y, z, x, y, z] in sixteenths of a block, beside each other.

/** The parts of the boxes `a` that lie in none of `b`. */
export function outside (a, b) {
  const cuts = k => [...new Set([...a, ...b].flatMap(x => [x[k], x[k + 3]]))].sort((x, y) => x - y)
  const [X, Y, Z] = [0, 1, 2].map(cuts)
  const has = (l, x, y, z) => l.some(c => x > c[0] && x < c[3] && y > c[1] && y < c[4] && z > c[2] && z < c[5])
  const out = []
  for (let i = 0; i + 1 < X.length; i++) {
    for (let j = 0; j + 1 < Y.length; j++) {
      for (let k = 0; k + 1 < Z.length; k++) {
        const m = [(X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2, (Z[k] + Z[k + 1]) / 2]
        if (has(a, ...m) && !has(b, ...m)) out.push([X[i], Y[j], Z[k], X[i + 1], Y[j + 1], Z[k + 1]])
      }
    }
  }
  return out
}

/** Whether a whole pixel of the boxes `a` lies in none of `b`: half a one is nothing a player hits or stands on. */
function sticksOut (a, b) {
  const parts = outside(a, b)
  if (parts.some(p => p[3] - p[0] >= 1 && p[4] - p[1] >= 1 && p[5] - p[2] >= 1)) return true
  // `outside` cuts along every edge, so a pixel can lie across several parts. The first that fits begins at a corner of theirs.
  const [X, Y, Z] = [0, 1, 2].map(k => [...new Set(parts.map(p => p[k]))])
  return X.some(x => Y.some(y => Z.some(z => !outside([[x, y, z, x + 1, y + 1, z + 1]], parts).length)))
}

/** Whether two shapes are the same to a player: no whole pixel of the one sticks out of the other. */
export const alike = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b) || (!sticksOut(a, b) && !sticksOut(b, a))
