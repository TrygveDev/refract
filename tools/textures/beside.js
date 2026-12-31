// How much of an older block would show if a newer one lay over it as a display. An older game may have a block of the very form a newer one needs, that players meet as what it is. A display over a real one takes
// nothing from it, but it has to hide it: a crystal of ice has holes, and a cluster of amethyst in it is seen.
//
//   node tools/textures/beside.js
//
// Writes beside.json, by the models of the newest game: of each newer block that acts otherwise on an older version, the blocks of that version that are nearer in form (`nearerOnes` in
// tests/harness/lib/block-acts.js), and how many hundredths of the dots of each are seen in the holes of the newer one or beside it. That is by the states it is nearer for, and the one where it is least: petals hide
// under a single wildflower, and not under more. A number for each protocol from which it is another one, as which states those are goes by the version. What a game draws by its code is there if code.js has a model of it, and the skulls and heads are, by the one of a skeleton: none of them shows less.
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
import { apart } from './facts.js'
import { partsOf } from './states.js'

const FILE = new URL('beside.json', import.meta.url)

/**
 * Tells how much of the block `under` shows under the block `newer` in the models of `jar`, as a number: the least of all of `where`, which has states of the newer one, each with the form of the older one's that is nearer
 * for it. Undefined if there is no model of one of them.
 */
export function besides (jar) {
  const [shapes, forms, seenOf] = [shapesOf(779), new Map(), new Map()]
  const formOf = (name, id) => {
    const file = `blockstates/${name}.json`
    if (!forms.has(id)) {
      const parts = jar.has(file) ? partsOf(jar.json(file), new Map(states(blocks.get(name))).get(id)) : []
      forms.set(id, parts.length ? seen(jar, parts)?.form : null)
    }
    return forms.get(id)
  }
  // The same two come up on many versions.
  const both = (newer, id, older, below) => {
    const pair = `${id} ${below}`
    if (!seenOf.has(pair)) {
      const [over, under] = [formOf(newer, id), formOf(older, below)]
      const bare = over?.spots.length && under?.spots.length ? bared(over, under) : null
      seenOf.set(pair, bare ? 100 * (bare.holes + bare.beyond) : Infinity)
    }
    return seenOf.get(pair)
  }
  // By its form, and all of them, for a block that has another form today: up to 1.15.2 a wire is as wide as its place whatever it runs to. A game may cut the same form into other boxes, as 1.17 does with lichen on some sides.
  const [stands, every] = [new Map(), new Map()]
  return (newer, under, where) => {
    const older = under.replace(/^(?!piglin)\w+?_((wall_)?)(skull|head)$/, 'skeleton_$1skull')
    if (!stands.has(older)) {
      every.set(older, [...states(blocks.get(older))].map(([id]) => id))
      stands.set(older, Map.groupBy(every.get(older), id => key(shapes[id])))
    }
    let least = Infinity
    for (const [id, kind] of where) for (const below of standing(older, kind)) least = Math.min(least, both(newer, id, older, below))
    return least < Infinity ? Math.round(least * 10) / 10 : undefined
  }

  /** The states of the block `name` that have the form `kind`, or all if none does. */
  function standing (name, kind) {
    const by = stands.get(name)
    if (!by.has(key(kind))) by.set(key(kind), [...by.values()].find(([id]) => same(shapes[id], kind)) ?? every.get(name))
    return by.get(key(kind))
  }
}

const key = ({ hit, aim }) => JSON.stringify([hit, aim])
const same = (a, b) => [[a.hit, b.hit], [a.aim, b.aim]].every(([one, other]) => apart(one, other).every(much => much < 1e-6))

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const shows = besides(withShapes(await fetchJar(VERSION)))
  // By the newer and the older one: what shows from each protocol on, which has a line of its own only where that is another number.
  const all = new Map()
  for (const id of PROTOCOLS.filter(id => id >= SINCE && id < 778).sort((a, b) => a - b)) {
    for (const name of actsOtherwise(id).keys()) {
      const { nearer, where } = nearerOnes(id, name)
      for (const [who, free] of nearer) {
        const much = free ? undefined : shows(name, who, where.get(who))
        if (much === undefined) continue
        if (!all.has(name)) all.set(name, new Map())
        const from = all.get(name).get(who) ?? []
        if (from.at(-1)?.[1] !== much) all.get(name).set(who, [...from, [id, much]])
      }
    }
  }
  const sorted = map => [...map].sort(([a], [b]) => a < b ? -1 : 1)
  const its = those => Object.fromEntries(sorted(those).map(([who, from]) => [who, from.length > 1 ? Object.fromEntries(from) : from[0][1]]))
  fs.writeFileSync(FILE, `{\n${sorted(all).map(([name, those]) => `  ${JSON.stringify(name)}: ${JSON.stringify(its(those))}`).join(',\n')}\n}\n`)
}
