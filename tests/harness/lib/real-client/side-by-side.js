// Finds the pictures of the same name that several versions took of a scene.

import fs from 'node:fs'
import path from 'node:path'

/** Which of two releases is older, by their numbers. The table of versions would need the harness's packages, and the job that makes the sheets has none. */
const older = (a, b) => a.localeCompare(b, 'en', { numeric: true })

/** Every picture under `root` that belongs to a session with Refract, as [{ version, label, file, nr }]. */
export function shotsOf (root) {
  const found = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, entry.name)
      if (!entry.isDirectory()) continue
      if (entry.name !== 'shots') { walk(at); continue }
      const [kind, version] = [path.basename(dir), path.basename(path.dirname(dir))]
      if (kind !== 'refract') continue
      for (const file of fs.readdirSync(at).sort()) {
        const named = /^(\d+)-(.+)\.png$/.exec(file)
        if (named && named[1] !== '99') found.push({ version, label: named[2].replaceAll('-', ' '), file: path.join(at, file), nr: Number(named[1]) })
      }
    }
  }
  walk(root)
  return found
}

/**
 * The pictures of each name, in the order the scene takes them, each from the oldest version to the newest. One version may have a
 * picture more, of something that failed, so the numbers don't agree and only the names do. A name that comes twice keeps both.
 */
export function byLabel (shots) {
  const groups = new Map()
  for (const shot of [...shots].sort((a, b) => a.nr - b.nr)) {
    const group = groups.get(shot.label) ?? { label: shot.label, shots: [] }
    group.shots.push(shot)
    groups.set(shot.label, group)
  }
  const middle = (g) => g.shots.map(s => s.nr).sort((a, b) => a - b)[g.shots.length >> 1]
  for (const group of groups.values()) group.shots.sort((a, b) => older(a.version, b.version) || a.nr - b.nr)
  return [...groups.values()].sort((a, b) => middle(a) - middle(b))
}
