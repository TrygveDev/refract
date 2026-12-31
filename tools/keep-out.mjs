// Where Mojang's files may be written. They may not be handed on, and this repository is public: docs/dev/CI.md, "Nothing of Mojang's".
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const known = new Set()

/** Throws when git would take a file in `folder` for one of a repository, this one or another. A folder that git leaves alone, such as `build/`, is fine. */
export function keepOut (folder) {
  const at = path.resolve(folder)
  if (known.has(at)) return
  let there = at
  while (!fs.existsSync(there)) there = path.dirname(there)
  // 0: git leaves it alone. 1: it doesn't. 128: that is no repository. Where there is no git, nobody commits.
  const { status } = spawnSync('git', ['check-ignore', '-q', path.join(at, 'file')], { cwd: there, windowsHide: true })
  if (status === 1) throw new Error(`${at} is inside a git repository, and what goes there is Mojang's: take a folder outside of it`)
  known.add(at)
}
