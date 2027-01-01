// One version's pack: which looks go on what of its own, and the files that give them those looks.
import { chooseBlocks, dressBlocks, pairs as pairsOf } from './blocks.js'
import { meta } from './clients.js'
import { putDown } from './clicks.js'
import { DRAWN, bookOn, hasShape, reshaped, withShapes } from './code.js'
import { COATS, DISPLAYS, NUMBERED, acts, betterUnder, closeUp, coated, covers, dressCoats, seen } from './coats.js'
import { dataFile, itemId, items, stateOf } from './data.js'
import { FACTS } from './facts/all.mjs'
import { factsOf, leans } from './facts.js'
import { Files, SINCE, bytes, text } from './files.js'
import { dressFull } from './full.js'
import { NUMBERS, dressItems, dressWorn, looksRight, restsFor } from './items.js'
import { fetchJar } from './jar.js'
import { above, below } from './mappings.js'
import { markOf, marked } from './marks.js'
import { ASKS, rodUnder } from './match.js'
import { FLAT, dressStones, drawnHere, oldStates, partsBeside } from './old.js'
import { LAMP, dressPlates } from './plates.js'
import { SHADERS } from './shaders.js'
import { dressArmor } from './armor.js'
import { HANGS, dressSigns, fewer, real, thinned, under } from './signs.js'
import { partsOf } from './states.js'
import { dressTexts, picture } from './texts.js'
import { SHOWS, asides, beneath, emptied, lain, overSkulls, owners, undrawn, under as lying } from './under.js'
import { LAST } from './wanted.js'

// The first protocol (1.17) whose client learns from the server which tools dig a block.
const TAGGED = 755
// What has a look without a picture over it too, and lies over a block of its own form for who can reach it, on an armor stand. The first two are only where players put them. Of moss there can be a whole
// floor, so only the nearest have one (`AT_HAND` in engine/steps/s777_778/laid.calx).
const few = protocol => protocol < SHADERS ? /^(golden_dandelion|heavy_core|(pale_)?moss_carpet)$/ : /^(golden_dandelion|heavy_core|(pale_)?moss_carpet|shelf_mushroom)$/

/** The first protocol whose models can go by how worn an item is. */
export const WORN = 107

/**
 * [first, count, target, step]: `count` states from `first` go to `target`, `target + step`... Those of two blocks are
 * never in one, by what `blockOf` says of a state: a server's own pack can change the one block and not the other.
 */
export function runs (pairs, blockOf = () => '') {
  const out = []
  for (const [from, to] of pairs) {
    const last = out.at(-1)
    if (last && from === last[0] + last[1] && blockOf(from) === blockOf(last[0])) {
      const step = to - (last[2] + (last[1] - 1) * last[3])
      if ((last[1] === 1 && (step === 0 || step === 1)) || (last[1] > 1 && step === last[3])) {
        last[1]++
        last[3] = step
        continue
      }
    }
    out.push([from, 1, to, 0])
  }
  return out
}

/** The items a client lacks, each with the client's name for its stand-in. */
export function missingItems (protocol, names) {
  const down = below(protocol, 'item')
  const up = above(protocol, 'item')
  return [...items.values()].filter(i => up[down[i.id]] !== i.id).map(i => ({ name: i.name, id: i.id, base: names.get(down[i.id]) }))
}

/** The items by the IDs the mappings have: before 1.13 those are the ID times 16, plus the variant. */
const nameOf = (list, protocol) => {
  const names = new Map(list.map(i => [i.id, i.name]))
  return { get: id => names.get(protocol < 393 ? id >> 4 : id) }
}

// Before 1.13 there is one spawn egg, and its data says of which mob. The mappings only have the egg, so these are the
// mobs the games up to 1.12.2 have one for, by the first protocol that has them.
const EGGS = [
  [107, 'creeper skeleton spider zombie slime ghast zombified_piglin enderman cave_spider silverfish blaze magma_cube bat witch endermite guardian shulker pig sheep cow chicken squid wolf mooshroom ocelot horse rabbit villager'],
  [210, 'polar_bear'],
  [315, 'elder_guardian wither_skeleton stray husk zombie_villager skeleton_horse zombie_horse donkey mule evoker vex vindicator llama'],
  [335, 'parrot']
].flatMap(([since, mobs]) => mobs.split(' ').map(mob => [`${mob}_spawn_egg`, since]))

// The first protocol (1.12) with beds in more than one color. Before it a bed says of which it is, as the server does, and the game draws a red one.
const BEDS = 335

/** The items a client from 1.9 to 1.13.2 lacks, each with its stand-in as an item of 26.4: [{ name, id, base }]. */
export function lackedWorn (protocol) {
  const [down, up] = [below(protocol, 'item'), above(protocol, 'item')]
  const all = [...items.values()]
  const own = new Set(EGGS.filter(([, since]) => protocol >= since).map(([egg]) => egg))
  const lacked = missingItems(protocol, new Map()).filter(i => !own.has(i.name)).map(i => ({ ...i, base: all[up[down[i.id]]].name }))
  const beds = protocol < BEDS ? all.filter(i => i.name.endsWith('_bed') && i.name !== 'red_bed' && !lacked.some(({ id }) => id === i.id)) : []
  return [...lacked, ...beds.map(({ name, id }) => ({ name, id, base: 'red_bed' }))].sort((a, b) => a.id - b.id)
}

/** Everything about the pack for one line of clients.js. `world` is what is known of the newest version. */
export async function make (entry, world, minecraftData) {
  const { version, protocols, format } = entry
  const protocol = protocols.at(-1)
  const wearing = protocol < NUMBERED
  // Where armor stands show the looks.
  const stands = protocol < DISPLAYS
  // Where the game lacks something of what code.js draws.
  const shaped = protocol < DRAWN
  const newest = shaped ? withShapes(world.jar) : world.jar
  const client = await fetchJar(version)
  const files = new Files(newest, client, protocol)
  files.put('pack.mcmeta', text(meta(format)))
  const flat = protocol < FLAT
  const list = entry.blocks && !flat && dataFile(minecraftData, version, 'blocks')
  const up = above(protocol)
  let chosen = entry.blocks && chooseBlocks({
    ...world,
    newest: world,
    client: { jar: client, facts: !flat && factsOf(FACTS, version, client, protocol >= TAGGED ? world.facts : null) },
    list,
    old: flat && oldStates(FACTS, version, { up, next: await flattened(minecraftData), protocol }),
    protocol,
    down: below(protocol),
    up,
    coats: protocol >= COATS && shaped
  })
  // What the client has for a state of the newest game that goes as its stand-in, and what it draws for it.
  const at = id => chosen.states[below(protocol)[id]]
  const drawn = id => {
    const state = at(id)
    if (flat) return partsBeside(client, state, id)
    const file = `blockstates/${state.block}.json`
    return client.has(file) ? partsOf(client.json(file), state.props) : null
  }
  // What the newest game, or code.js, draws the sign, chest or skull with that such a state goes as, if it goes as one. Up to 1.12.2 what lies beside a chest and what is told of a skull
  // apart from its state say the rest of how it looks, which the block's own state does here.
  const code = id => {
    const [name, props] = stateOf(up[below(protocol)[id]])
    if (!/_sign$/.test(name) && !(shaped && hasShape(name))) return null
    const own = flat && hasShape(name) ? Object.entries(stateOf(id)[1]).filter(([key]) => key in props) : []
    return partsOf(newest.json(`blockstates/${name}.json`), { ...props, ...Object.fromEntries(own) })
  }
  // It is dark in a whole block, and a model of ours is one piece in the middle of it.
  const moved = id => { const { is } = at(id); return is.moved || (is.solid && shaped && hasShape(stateOf(id)[0])) }
  // What a display or a stand shows can be off its place as the game's own is.
  const along = (id, look) => { const { is } = at(id); return leans(is) === leans(look.is) ? leans(is) : 0 }
  // The signs that hang, where the game has none and can write on ours, or has them and writes too near their boards.
  const hangs = chosen && protocol >= HANGS[0] && protocol <= HANGS[1] ? real(newest, world.facts, protocol) : null
  // Two slabs on each other go as the whole block of their material where the client is shown that, and no water is in them.
  const right = id => { const { type, waterlogged } = stateOf(id)[1]; return type === 'double' && (waterlogged === 'true' || chosen.doubles.some(({ look }) => look.states.includes(id))) }
  // The stand-in itself, if it hides under what is shown over the block, and acts just as that does, or as `one` which was found for it. Its crumbs are nearest to the block's.
  const alike = (look, coat, one) => look.states.every(id => (one ? at(one.as).is.key === at(id).is.key : acts(look, at(id).is)) && covers(coat.form, seen(client, drawn(id)).form, SHOWS)) && { as: up[below(protocol)[look.states[0]]] }
  const over = (look, coat, one) => one?.as === undefined ? one : alike(look, coat, one) || one
  const lay = (left, most) => coated({ newest, client, left, under: drawn, at, code, moved, along, right, stands, beneath: beneath({ newest, client, chosen, protocol, down: below(protocol) }), lent: (block, look) => (hangs && under(protocol, block, look)) || lying(chosen.empty, block, look), most })
  // Displays cost a game little, so there a block needn't be on a carrier that acts otherwise.
  if (chosen && !stands) {
    const better = [...betterUnder(chosen.shown, off => lay(off, SHOWS).coats, at), ...overSkulls(chosen.shown, protocol)]
    if (better.length) chosen = chosen.without(better)
  }
  if (flat && chosen) {
    const bare = undrawn(chosen)
    chosen.shown.push(...bare)
    chosen.left = chosen.left.filter(({ block }) => !bare.some(one => one.block === block)).map(one => ({ ...one, block: drawnHere(one.block) }))
  }
  if (shaped && chosen) chosen.left = chosen.left.map(one => ({ ...one, block: reshaped(one.block, newest) }))
  if (hangs) for (const all of [chosen, hangs]) all.left = all.left.map(one => ({ ...one, block: thinned(one.block, protocol) }))
  if (chosen) chosen.left = chosen.left.map(one => ({ ...one, block: marked(one.block, newest, protocol) }))
  const marks = chosen?.left.flatMap(({ block }) => markOf(block)) ?? []
  const { coats, not } = protocol >= COATS && chosen ? lay([...chosen.left.filter(one => one.why !== 'same' && !marks.some(({ block }) => block === one.block)), ...hangs?.left ?? [], ...owners(chosen.empty, newest, world.facts).map(({ block }) => ({ block: flat ? drawnHere(block) : block })), ...lain(newest, world.facts, protocol)]) : { coats: [], not: [] }
  coats.push(...marks)
  if (chosen && !flat && wearing) {
    // Keep the bush on leaves in the distance. Up close, leave the space below the crown open.
    const bushes = chosen.shown.filter(({ block }) => block.name === 'azalea' || block.name === 'flowering_azalea')
    coats.push(...lay(bushes).coats, ...bookOn(chosen.shown, newest))
  }
  if (chosen && protocol >= FLAT) {
    const find = beneath({ newest, client, chosen, protocol, down: below(protocol) })
    // An armor stand costs a game more than a display. So there it is only for these.
    const near = stands ? chosen.shown.filter(({ block }) => few(protocol).test(block.name)) : chosen.shown
    const twin = stands ? (block, look, coat, now) => block.name === LAST ? rodUnder(near, block, look) : alike(look, coat) || over(look, coat, find(block, look, coat, false, now)) : (block, look, coat, now) => find(block, look, coat, false, now)
    coats.push(...closeUp(newest, near, twin, stands ? along : undefined))
  }
  const aside = asides(coats, chosen?.empty ?? [], protocol)
  const empty = [...emptied([...coats, { unders: aside }]), ...putDown(chosen?.clicks ?? [], protocol), ...chosen?.besides ?? []]
  if (empty.length) {
    chosen.pairs = pairsOf(chosen, below(protocol), up, empty)
    chosen.free = chosen.free.filter(c => !empty.some(({ looks: [{ carrier }] }) => carrier === c))
  }
  if (hangs) {
    chosen.pairs = [...chosen.pairs, ...hangs.pairs].sort((a, b) => a[0] - b[0])
    dressSigns(files)
  }
  dressTexts(files)
  // What newer games have a display for, 1.8 has as pictures on the heads of armor stands, and only whole blocks.
  const plates = protocol < COATS && chosen ? dressPlates(files, chosen.left.filter(one => one.why !== 'same')) : null
  let laid = plates ?? (coats.length && !wearing ? dressCoats(files, coats, undefined, [...aside.values()].map(one => one.as)) : null)
  let looks = []
  let lacks = 0
  let same = 0
  let bases = []
  let full = []
  // What only the first of the games that share the pack lacks: 1.11 has no iron nugget, and 1.11.2 does.
  const early = new Set()
  const down = below(protocol, 'item')
  let named
  if (protocol >= WORN) {
    const list = dataFile(minecraftData, version, 'items')
    const names = nameOf(list, protocol)
    const missing = wearing ? lackedWorn(protocol) : missingItems(protocol, names)
    lacks = missing.length
    if (wearing) {
      same = missing.filter(i => looksRight(files, i)).length
      missing.push(...lackedWorn(protocols[0]).filter(i => !missing.some(({ id }) => id === i.id)))
      for (const { id } of missing.slice(lacks)) early.add(id)
    }
    named = name => names.get(down[itemId(name)])
    if (!wearing) looks = dressItems(files, missing, named, laid?.numbers, numbers => { full = dressFull(files, numbers, named, NUMBERS) })
    else {
      const lasts = new Map(list.map(i => [i.name, i.maxDurability ?? 0]))
      const uses = name => lasts.get(named(name))
      ;({ looks, bases } = dressWorn(files, missing, named, uses, items))
      looks = looks.map(i => early.has(i.id) ? { ...i, early: true } : i)
      if (coats.length) {
        laid = dressCoats(files, coats, { named, uses, bases })
        bases = laid.bases
      }
    }
  }
  if (chosen) dressBlocks(files, [...chosen.shown, ...empty])
  // What a shelf mushroom's head has for a face (`steps.s777_778.heads`).
  if (chosen?.besides) files.put('assets/refract/textures/clear.png', bytes(picture(1, [[0, 0]], 1)))
  // Among those told apart by their wear these have no number: they go as another item, and that is all.
  const stones = chosen && flat ? dressStones(files, chosen.shown, new Set(looks.map(i => i.name))) : []
  looks.push(...stones.map(({ name, as }) => ({ id: itemId(name), name, as, look: 0, uses: 0 })))
  if (plates) looks.push({ id: itemId(LAMP.name), name: LAMP.name, as: LAMP.as, look: 0, uses: 0 })
  if (!looks.length && !chosen?.shown.length) return null
  if (protocol < SINCE.sky) files.clearSky()
  if (laid && stands) {
    files.clearGhosts()
    if (protocol >= SHADERS) files.shade()
  }
  if (protocol >= SHADERS && protocol < DISPLAYS) dressArmor(files)
  // On 1.8 an item gets no look of its own, only its block's, and up to 1.13.2 only some do. What an older one of
  // these games lacks besides, such as 1.11's iron nugget, stays its stand-in there. All that stack go as the same sword
  // whatever their stand-in is, which on 1.11 is a gold nugget for a copper one.
  const dressed = new Set(looks.map(i => i.id))
  const worn = p => lackedWorn(p).filter(i => dressed.has(i.id) && !(early.has(i.id) && p === protocols[0])).map(i => [i.id, restsFor(i, items) ?? (items.get(i.name).stackSize > 1 || i.base)])
  const table = (p, registry) => registry === 'block_state' || !wearing ? below(p, registry) : worn(p)
  for (const registry of [...(protocol < WORN ? [] : ['item']), ...(chosen ? ['block_state'] : [])]) {
    const own = table(protocol, registry).join()
    const other = protocols.find(p => table(p, registry).join() !== own)
    if (other) throw new Error(`${other} and ${protocol} can't share a pack: their tables of ${registry}s differ`)
  }
  const pairs = chosen?.pairs ?? []
  return {
    version,
    protocols,
    client,
    files: files.files,
    items: looks.sort((a, b) => a.id - b.id),
    full: runs(full.map(n => [n, 0])).map(([first, count]) => [first, count]),
    // With what the client calls them, because the mobs come behind their other looks (mobs.js).
    bases: bases.map(base => ({ ...base, named: named(base.name) })),
    lacks,
    // Those that stay their stand-in and look right.
    right: same,
    // The client's own stones and its minecart with a command block, which go as others to make room and so are in `items` too.
    swaps: stones.length / 2 + (plates ? 1 : 0),
    list,
    chosen,
    letters: hangs ? fewer(client, newest, protocol) : undefined,
    empty,
    not,
    newest,
    coats: laid && { all: plates?.all ?? coats, ...plates && { carries: plates.carries }, items: laid.items, unders: laid.unders, patterns: laid.patterns, blocks: laid.blocks, worn: laid.worn, models: laid.models.length },
    states: runs(pairs, id => stateOf(id)[0]),
    turns: chosen && protocol < ASKS ? turning({ ...chosen, shown: [...chosen.shown, ...empty] }, pairs, below(protocol), coats) : []
  }
}

// What the first game without numbers and damages knows of its blocks, for the games before it.
let after
async function flattened (minecraftData) {
  after ??= { facts: factsOf(FACTS, '1.13.2', await fetchJar('1.13.2')), list: dataFile(minecraftData, '1.13.2', 'blocks'), down: below(404) }
  return after
}

// The states, as [first, count], that a client without the server's word on each dig changes by itself
// when a block beside them changes: those it gets as a block that turns and lends a state here, and those with one of its states under their coat.
function turning ({ shown, states }, pairs, down, coats) {
  const kinds = new Set(shown.flatMap(s => s.looks).filter(l => l.carrier.turns).map(l => l.carrier.block))
  const over = new Set(coats.flatMap(({ unders }) => [...unders]).filter(([, one]) => one.carrier?.turns).flatMap(([look]) => look.states))
  const to = new Map(pairs)
  const out = []
  for (let id = 0; id < down.length; id++) {
    if (!over.has(id) && !kinds.has(states[down[to.get(id) ?? id]]?.block)) continue
    const last = out.at(-1)
    if (last && last[0] + last[1] === id) last[1]++
    else out.push([id, 1])
  }
  return out
}
