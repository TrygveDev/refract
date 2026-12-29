// How much of an older block would show if a newer one lay over it as a display. An older game may have a block of the very form a newer one needs, that players meet as what it is. A display over a real one takes
// nothing from it, but it has to hide it: a crystal of ice has holes, and a cluster of amethyst in it is seen.
//
//   node tools/textures/beside.js
//
// Writes beside.json, by the models of the newest game: of each newer block that acts otherwise on an older version, the blocks of that version that are nearer in form (`nearerOnes` in
// tests/harness/lib/block-acts.js), and how many hundredths of the dots of each are seen in the holes of the newer one or beside it. That is by the states it is nearer for, and the one where it is least: petals hide
// under a single wildflower, and not under more. What a game draws by its code is there if code.js has a model of it, and the skulls and heads are, by the one of a skeleton: none of them shows less.
// A banner isn't. Run it again when a block goes as another one.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { shapesOf } from '../blocks/shapes.mjs'
import { actsOtherwise, nearerOnes } from '../../tests/harness/lib/block-acts.js'
import { SINCE } from '../../tests/harness/lib/not-counted.js'
import { PROTOCOLS } from '../../tests/harness/lib/versions.js'
import { withShapes } from './code.js'
import { bared, seen } from './coats.js'
import { blocks, states } from './data.js'
import { VERSION, fetchJar } from './jar.js'
import { partsOf } from './states.js'

const FILE = new URL('beside.json', import.meta.url)

/**
 * How much of the block `older` shows under the block `newer` in the models of `jar`, as a number: the least of all of `where`, which has states of the newer one, each with the form of the older one's that is nearer for it
 * (`shapes` has the form of each of its states by ID). Undefined if there is no model of one of them.
 */
export function beside (jar, newer, under, where, shapes = shapesOf(779)) {
  const older = under.replace(/^(?!piglin)\w+?_((wall_)?)(skull|head)$/, 'skeleton_$1skull')
  const forms = new Map()
  const formOf = (name, id) => {
    const file = `blockstates/${name}.json`
    if (!forms.has(id)) {
      const parts = jar.has(file) ? partsOf(jar.json(file), new Map(states(blocks.get(name))).get(id)) : []
      forms.set(id, parts.length ? seen(jar, parts)?.form : null)
    }
    return forms.get(id)
  }
  const its = Map.groupBy([...states(blocks.get(older))].map(([id]) => id), id => key(shapes[id]))
  const shares = where.flatMap(([id, kind]) => (its.get(key(kind)) ?? []).map(below => [formOf(newer, id), formOf(older, below)])).filter(pair => pair.every(form => form?.spots.length)).map(([over, under]) => bared(over, under))
  return shares.length ? Math.round(Math.min(...shares.map(({ holes, beyond }) => 100 * (holes + beyond))) * 10) / 10 : undefined
}

const key = ({ hit, aim }) => JSON.stringify([hit, aim])

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pairs = new Map()
  for (const id of PROTOCOLS.filter(id => id >= SINCE && id < 778)) {
    for (const name of actsOtherwise(id).keys()) {
      const { nearer, where } = nearerOnes(id, name)
      for (const [who, free] of nearer) {
        if (free) continue
        if (!pairs.has(name)) pairs.set(name, new Map())
        pairs.get(name).set(who, [...pairs.get(name).get(who) ?? [], ...where.get(who)])
      }
    }
  }
  const jar = withShapes(await fetchJar(VERSION))
  const all = [...pairs].sort(([a], [b]) => a < b ? -1 : 1).map(([name, those]) => [name, Object.fromEntries([...those].sort(([a], [b]) => a < b ? -1 : 1).map(([who, where]) => [who, beside(jar, name, who, where)]).filter(([, n]) => n !== undefined))])
  fs.writeFileSync(FILE, `{\n${all.filter(([, its]) => Object.keys(its).length).map(([name, its]) => `  ${JSON.stringify(name)}: ${JSON.stringify(its)}`).join(',\n')}\n}\n`)
}
