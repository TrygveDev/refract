// What a version lacks of the newest game's blocks, and which of them its players meet most.
import { gunzipSync } from 'node:zlib'
import { wetness } from './carriers.js'
import { blocks, states } from './data.js'
import { partsOf, shapeOf } from './states.js'

/**
 * The blocks no state of which comes through whole: `down` and `up` are the mappings to and from the
 * version. Each has its `looks`, one for every group of states that look and act alike. A block that
 * the client works by itself, such as a door, has one for every state that differs in more than what
 * `idle` names: the client's guess at what a click does then comes out right. `turn` says what the version reads in place of a part.
 */
export function wanted (jar, facts, down, up, idle, turn = part => part) {
  const out = []
  for (const block of blocks.values()) {
    const all = [...states(block)]
    if (all.some(([id]) => up[down[id]] === id)) continue
    out.push(looked(jar, block, facts, idle, turn))
  }
  return out
}

// The pillow of a bed that somebody sleeps in. The game lays a sleeper, and turns the eyes of a player, the way the bed under them faces, and asks only a bed
// of its own for that (`LivingEntity.getBedOrientation`): on anything else they lie crosswise beside it. So that half stays the bed it goes as without the pack.
const sleptOn = props => props.part === 'head' && props.occupied === 'true'

/** What `wanted` gives for one block, whatever the version has of it. */
export function looked (jar, block, facts, idle, turn = part => part) {
  const definition = jar.json(`blockstates/${block.name}.json`)
  const own = facts.get(block.name)
  const still = idle(own.class)
  const looks = new Map()
  for (const [id, props] of states(block)) {
    if (sleptOn(props)) continue
    const parts = partsOf(definition, props).map(p => Array.isArray(p) ? p.map(turn) : turn(p))
    const is = own.at(id - block.minStateId)
    const wet = wetness(block, props)
    const drawn = JSON.stringify(parts)
    const key = [drawn, wet, is.key, still && JSON.stringify({ ...props, ...Object.fromEntries(still.map(k => [k, 0])) })].join('|')
    if (!looks.has(key)) looks.set(key, { drawn, parts, wet, is, props, shape: shapeOf(jar, parts), states: [], usual: false })
    looks.get(key).states.push(id)
    if (id === block.defaultState) looks.get(key).usual = true
  }
  return { name: block.name, facts: own, looks: [...looks.values()] }
}

// Where the newest game's data names a block, from what players see most of to what they see least of.
const PLACES = [
  ['ground', /^data\/minecraft\/worldgen\/(material_rule|noise_settings)\//],
  ['nature', /^data\/minecraft\/(worldgen\/(feature|placed_feature|carver|processor_list)|structure)\//],
  ['building', /^data\/minecraft\/recipe\//]
]

// What of the second is built: a village, a trial chamber.
const BUILT = /^data\/minecraft\/(structure|worldgen\/processor_list)\//

/**
 * How often players meet each block: { place, files }, where `place` is the first of PLACES that names
 * it and `files` how many files of any place do. The name of a feature counts as well: what a
 * `sculk_patch` puts down, only the game's code says. `wild` counts those files that aren't of a building.
 */
export function met (jar) {
  const out = new Map([...blocks.keys()].map(name => [name, { place: PLACES.length, files: 0, wild: 0 }]))
  for (const path of jar.files.keys()) {
    const place = PLACES.findIndex(([, is]) => is.test(path))
    if (place < 0 || path.endsWith('/')) continue
    const bytes = jar.readPath(path)
    const said = path.endsWith('.nbt') ? gunzipSync(bytes).toString('latin1') : bytes.toString('utf8')
    for (const name of new Set([...[...said.matchAll(/minecraft:([a-z0-9_]+)/g)].map(m => m[1]), ...path.includes('/worldgen/') ? wordsOf(path) : []])) {
      const known = out.get(name)
      if (!known) continue
      known.place = Math.min(known.place, place)
      if (PLACES[place][0] !== 'building') known.files++
      if (PLACES[place][0] !== 'building' && !BUILT.test(path)) known.wild++
    }
  }
  return out
}

// Every run of whole words in a file's name.
function wordsOf (path) {
  const words = path.replace(/^.*\/|\.json$/g, '').split('_')
  return words.flatMap((_, i) => words.slice(i).map((_, n) => words.slice(i, i + n + 1).join('_')))
}

// It gets what is left when all others have been served: six poplar trees name it, and all of them are in one forest.
export const LAST = 'shelf_mushroom'

// On an armor stand up to 1.13.2 light comes from above, and this one's petals are seen from below. A state shows them as they are.
export const FIRST = 'spore_blossom'

// Only villages have it by themselves, and yet players walk on it every day: a shovel makes it wherever they live. So where little can be had it counts with what grows in the wild.
const TRODDEN = 'dirt_path'

/**
 * Puts the blocks players meet most first: what the ground is made of, what stands on it or lies in it,
 * what is built from recipes, and the rest. Among those of one place, the more files name a block for
 * each state it takes, the earlier it comes: a cluster of crystals that takes twelve states waits for
 * twelve plants that take one. `scarce`, for a game with room for few: what grows and lies in the wild goes before what
 * is only in buildings, which are far between. `needs` says how many states a block takes.
 */
export function inOrder (list, often, scarce = false, needs = b => b.looks.length) {
  const at = new Map(list.map((b, i) => [b.name, i]))
  const last = (a, b) => (a.name === LAST) - (b.name === LAST)
  const first = (a, b) => (b.name === FIRST) - (a.name === FIRST)
  if (scarce) {
    const rank = b => { const { place, wild: found, files } = often.get(b.name); const wild = b.name === TRODDEN ? files : found; return [place === 1 && !wild ? 1.5 : place, -(place === 1 && wild ? wild : files) / b.looks.length] }
    return [...list].sort((a, b) => { const [x, y] = [rank(a), rank(b)]; return last(a, b) || first(a, b) || x[0] - y[0] || x[1] - y[1] || at.get(a.name) - at.get(b.name) })
  }
  return [...list].sort((a, b) => {
    const [x, y] = [often.get(a.name), often.get(b.name)]
    return last(a, b) || x.place - y.place || (y.files + 1) / needs(b) - (x.files + 1) / needs(a) || at.get(a.name) - at.get(b.name)
  })
}

// What lies in stone. A player meets it from near, where a coat does as well as a state.
const BURIED = /(_ore|^ancient_debris|^raw_\w+_block|^infested_\w+|^(budding_)?amethyst_block|^smooth_basalt|^dripstone_block|^sculk\w*|^potent_sulfur)$/
// One house of planks can take all the armor stands a game gets, so however near they come to their stand-in, they count as this far from it: a little less than cherry leaves
// with their two states, so that no tree has to wait for a house.
const PLANKS = /_planks$/
const LEAST = 15
// Leaves have states to go on that fit nothing else as well, and there are just enough for all kinds. A forest is hundreds of them.
const LEAVES = /_leaves$/
// What only grows where a player has sown it, though a feature names it.
const SOWN = /_crop$/
// What houses are built of: there are stairs or slabs of it.
const built = name => { const base = name.replace(/_planks$|_block$|s$/, ''); return blocks.has(`${base}_stairs`) || blocks.has(`${base}_slab`) }

/**
 * The order for a game with room for few that lays coats over the rest (coats.js), which are there for the nearest blocks only: leaves, what the ground is made of as `inOrder`
 * has it, then what looks most unlike its stand-in from afar, for each state it takes. `unlike` gives that for a block (`apartBy` in far.js), or null. What grows in the wild counts twice as much as what
 * houses are built of, and that more than twice as much as anything else, of which there is one here and there. Planks count for `LEAST` at least. What lies in stone comes last.
 */
export function fromAfar (list, often, unlike) {
  const rank = new Map(inOrder(list, often, true).map((b, i) => {
    const { place, wild } = often.get(b.name)
    const group = b.name === FIRST || LEAVES.test(b.name) ? 0 : BURIED.test(b.name) || b.name === LAST ? 3 : place === 0 ? 1 : 2
    const much = place === 1 && wild && !SOWN.test(b.name) ? 1 : built(b.name) ? 0.5 : 0.2
    const far = Math.max((unlike(b) ?? 0) * much, PLANKS.test(b.name) ? LEAST : 0)
    return [b, [group, group === 2 ? -far / b.looks.length : 0, i]]
  }))
  return [...list].sort((a, b) => { const [x, y] = [rank.get(a), rank.get(b)]; return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] })
}

// What players click on with something in their hands, a torch or a block most of all, from what they do that on all day to what hardly anybody has. Each is worth about twice as much as the next, so that hardly anything makes one of
// them wait for those below. Suspicious sand and gravel are there for the brush.
const WORTH = [
  [16, /_planks$|^suspicious_/],
  [8, /^(cobbled_|polished_)?deepslate(_bricks|_tiles)?$|^tuff(_bricks)?$|^mud_bricks$|^blackstone$|^polished_blackstone(_bricks)?$|^(waxed_)?(cut_copper|copper_block)$|_(log|stem)$(?<!^stripped_.*)/],
  [4, /_ore$|^stripped_\w+_(log|stem|block)$|^bamboo_(block|mosaic)$|^polished_tuff$|^(waxed_)?(exposed|weathered|oxidized)_(cut_)?copper$|^(smooth_|polished_)?basalt$|_nylium$|^calcite$|^dripstone_block$|^packed_mud$|^quartz_bricks$/],
  [2, /_(wood|hyphae)$|_bricks$|^raw_\w+_block$|^polished_|^amethyst_block$|^sulfur$|^cinnabar$|^soul_soil$|^rooted_dirt$|^resin_block$/],
  [0.5, /^(infested|reinforced|budding|test)_|^creaking_heart$|_bulb$|^sculk_catalyst$/]
]
export const worth = name => WORTH.find(([, is]) => is.test(name))?.[0] ?? 1

export const placeName = place => PLACES[place]?.[0] ?? 'nowhere'
