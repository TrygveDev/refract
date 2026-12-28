// How much of an older block would show if a newer one lay over it as a display. An older game may have a block of the very form a newer one needs, that players meet as what it is. A display over a real one takes
// nothing from it, but it has to hide it: a crystal of ice has holes, and a cluster of amethyst in it is seen.
//
//   node tools/textures/beside.js
//
// Writes beside.json, by the models of the newest game: of each newer block that acts otherwise on an older version, the blocks of that version that are nearer in form (`nearerOnes` in
// tests/harness/lib/block-acts.js), and how many hundredths of the dots of each are seen in the holes of the newer one or beside it, for the states of one form where it is least. What a game draws by its code, such as a
// sign, isn't there. Run it again when a block goes as another one.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { alike } from '../blocks/boxes.mjs'
import { shapesOf } from '../blocks/shapes.mjs'
import { actsOtherwise, nearerOnes } from '../../tests/harness/lib/block-acts.js'
import { SINCE } from '../../tests/harness/lib/not-counted.js'
import { PROTOCOLS } from '../../tests/harness/lib/versions.js'
import { bared, seen } from './coats.js'
import { blocks, states } from './data.js'
import { VERSION, fetchJar } from './jar.js'
import { partsOf } from './states.js'

const FILE = new URL('beside.json', import.meta.url)

/** `older` under `newer` in the models of `jar`, as a number, or undefined if no two states have one form or the game draws one by its code. */
export function beside (jar, newer, older) {
  const server = shapesOf(779)
  const looks = name => {
    const file = `blockstates/${name}.json`
    const all = new Map()
    for (const [id, props] of jar.has(file) ? states(blocks.get(name)) : []) {
      const parts = partsOf(jar.json(file), props)
      all.set(JSON.stringify([parts, server[id].aim]), { parts, aim: server[id].aim })
    }
    return [...all.values()].map(({ parts, aim }) => ({ aim, form: parts.length ? seen(jar, parts)?.form : null })).filter(({ form }) => form?.spots.length)
  }
  const shares = looks(newer).flatMap(a => looks(older).filter(b => alike(a.aim, b.aim)).map(b => bared(a.form, b.form))).map(({ holes, beyond }) => 100 * (holes + beyond))
  return shares.length ? Math.round(Math.min(...shares) * 10) / 10 : undefined
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pairs = new Map()
  for (const id of PROTOCOLS.filter(id => id >= SINCE && id < 778)) {
    for (const name of actsOtherwise(id).keys()) {
      const { bad, nearer } = nearerOnes(id, name)
      if (!bad) for (const [who, free] of nearer) if (!free) pairs.set(name, (pairs.get(name) ?? new Set()).add(who))
    }
  }
  const jar = await fetchJar(VERSION)
  const all = [...pairs].sort(([a], [b]) => a < b ? -1 : 1).map(([name, those]) => [name, Object.fromEntries([...those].sort().map(who => [who, beside(jar, name, who)]).filter(([, n]) => n !== undefined))])
  fs.writeFileSync(FILE, `{\n${all.filter(([, its]) => Object.keys(its).length).map(([name, its]) => `  ${JSON.stringify(name)}: ${JSON.stringify(its)}`).join(',\n')}\n}\n`)
}
