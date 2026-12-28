// The carriers of 1.8 to 1.12.2, where a state is a block's number and its damage.
//
// There the client's code says which *line* of which blockstates file draws a state, and leaves out what it finds
// doesn't show. So on 1.8 a pack can't give one state a look of its own, only a line: all states of a line have to lend
// themselves, and each needs another that looks and acts the same. facts/OldLooks.java asked the client for the lines.
//
// From 1.9 on a file can have parts with conditions instead, and those see all of a state, also what its line leaves out. So there the states
// of a line can look unlike each other, and here each has a line of its own: `oak_leaves#normal?check_decay=false,decayable=true`.
import fs from 'node:fs'
import path from 'node:path'
import { FREE } from './carriers.js'
import { items, stateOf, states, statesOf } from './data.js'
import { bare, resolve, text } from './files.js'
import { drawer, partsOf } from './states.js'

/** The first protocol whose blockstates files name whole states, and whose models name their folder. */
export const FLAT = 393

/**
 * The classes, by the names they have since, whose states lend themselves. The game does nothing with these on its own:
 * up to 1.12.2 a client doesn't tell a block that the one beside it has changed. `clicks` as in carriers.js.
 * `whole`: only for whole blocks. With the graphics set to fast the block next to leaves isn't drawn on that side (`BlockLeaves.isOpaqueCube`, 1.9.4 and
 *   1.12.2 jars), and a bush there would leave a hole in the ground.
 */
const LEND = {
  SlabBlock: {},
  InfestedBlock: {},
  HugeMushroomBlock: {},
  FarmBlock: {},
  SaplingBlock: {},
  WeightedPressurePlateBlock: {},
  CarrotBlock: {},
  PotatoBlock: {},
  NetherWartBlock: {},
  ChorusFlowerBlock: {},
  DaylightDetectorBlock: { clicks: true },
  LeavesBlock: { whole: true },
  SugarCaneBlock: {}
}

/** The first protocol whose blockstates files have parts with conditions. */
export const PARTS = 107

// The blocks that lend what a signal does to a state, which shows nowhere, each to a newer one of its own class: a door opens.
const OPENS = /^(Door|FenceGate)Block$/

// What a state has that its line leaves out, by the block's name in these games and by its damage, with the names a condition has for it (`BlockLeaves`, `BlockReed`, `BlockFire` and
// their `StateMapperBase`, 1.9.4 and 1.12.2 jars).
const LEAVES = n => ({ check_decay: n > 7, decayable: n % 8 < 4 })
const AGE = n => ({ age: n })
const BESIDES = { leaves: LEAVES, leaves2: LEAVES, reeds: AGE, fire: AGE }

const propsOf = text => Object.fromEntries(text.split(',').map(p => p.split('=')))
export const said = props => Object.entries(props).map(p => p.join('=')).join()

/** A line in its parts: which blockstates `file`, which `variant` of it, with its properties as `props`, and as `besides` what else a condition has to ask for. */
export function readLine (line) {
  const [, file, variant, more] = /^(\w+)#([^?]*)(?:\?(.+))?$/.exec(line)
  return { file, variant, props: variant.includes('=') ? propsOf(variant) : {}, besides: more && propsOf(more) }
}

/**
 * Whether the models of `parts`, which draw one state together, can be made one: each is one model, all are turned
 * alike, and no two mean different pictures by one name. A line of a blockstates file has room for one model only.
 */
export function joined (jar, parts) {
  const turns = parts.map(p => Array.isArray(p) ? null : JSON.stringify({ ...p, model: '' }))
  if (turns[0] === null || turns.some(t => t !== turns[0])) return false
  const names = new Map()
  return parts.every(({ model }) => Object.entries(resolve(jar, model).textures).every(([key, t]) => {
    if (!names.has(key)) names.set(key, t)
    return names.get(key) === t
  }))
}

// What these games draw by the data that lies beside a block, which has its color, its kind or what is in it (`augment` in engine/steps/s340_393/chunk.calx),
// by the names since, with the first protocol that does.
const TOLD = [
  [/^\w+_banner$/, 47],
  [/^(skeleton|wither_skeleton|zombie|player|creeper)_(wall_)?(skull|head)$/, 47],
  [/^dragon_(wall_)?head$/, 107],
  [/^(?!straw_)\w+_bed$/, 335],
  [/^potted_(azure_bluet|(red|orange|white|pink)_tulip|oxeye_daisy)$/, 47],
  // Up to 1.13.2 that is what a stone slab looks like.
  [/^smooth_stone_slab$/, 47],
  // A cauldron with water in it, which has a name of its own since 1.17.
  [/^water_cauldron$/, 47]
]

/** Whether `protocol` draws block `name`, which it doesn't have, as itself although it has no state of its own for it. */
export const toldOf = (name, protocol) => TOLD.some(([names, from]) => protocol >= from && names.test(name))

/**
 * With so few cubes to lend, a block of stone that differs only in which way it lies has one look, as it lies when it
 * is made: basalt on its side shows as basalt that stands. Not so a trunk, whose rings would show on the wrong side.
 */
export function upright (block) {
  const usual = block.looks.find(l => l.usual)
  const same = block.looks.every(l => l.shape.shape === 'cube' && Object.keys(l.props).join() === 'axis' && l.is.key === usual.is.key)
  if (block.looks.length < 2 || !same || /wood|stem/.test(block.facts.sound)) return block
  return { ...block, looks: [{ ...usual, states: block.looks.flatMap(l => l.states) }] }
}

/** What draws `line`, such as `stone_slab#half=top`, in the form `partsOf` of states.js gives. */
export function partsOfLine (jar, line) {
  const { file, variant, props, besides } = readLine(line)
  const { variants, multipart } = jar.json(`blockstates/${file}.json`)
  // A variant is asked for first, and the parts are for what has none.
  const found = variants?.[variant] ? [variants[variant]] : besides && multipart ? partsOf({ multipart }, { ...props, ...besides }) : []
  return found.map(p => Array.isArray(p) ? p.map(whole) : whole(p))
}

// Up to 1.12.2 a model is named without its folder there.
const whole = ({ model, ...turned }) => ({ model: model.replace(/^(\w+:)?/, '$1block/'), ...turned })

/**
 * What draws `state` of `oldStates` where it is the stand-in of state `id` of the newest game. A block that looks at the ones beside it before it
 * is drawn, such as a fence, finds there what the server's does, so what the properties of `id` say of its shape goes for both.
 */
export function partsBeside (jar, { line, placed, props: own }, id) {
  if (!line || !placed) return line ? partsOfLine(jar, line) : null
  const props = { ...own, ...stateOf(posted(id))[1] }
  const { file, props: is, besides } = readLine(line)
  // A wall's side is low or tall by now.
  for (const key of Object.keys(is)) if ((SHAPING.includes(key) || /_door$/.test(file)) && key in props) is[key] = { none: 'false', low: 'true', tall: 'true' }[props[key]] ?? props[key]
  return partsOf(jar.json(`blockstates/${file}.json`), { ...is, ...besides }).map(p => [p].flat().map(whole)).map(p => p.length > 1 ? p : p[0])
}

// The state these games draw a wall as that has no post in the newest game but has one there: a straight one that something lies on, which has high sides
// instead, and one where four meet.
const posts = new Map()
function posted (id) {
  if (!posts.has(id)) {
    const [name, props] = stateOf(id)
    const sides = ['north', 'east', 'south', 'west'].map(side => props[side])
    const bare = /_wall$/.test(name) && props.up === 'false' && (sides.includes('tall') || !sides.includes('none'))
    posts.set(id, bare ? statesOf(name, { ...props, up: 'true' })[0][0] : id)
  }
  return posts.get(id)
}

/** `block` of blocks.js with each state among those of the look these games draw it with. */
export function drawnHere (block) {
  const moved = block.looks.flatMap(look => look.states).filter(id => posted(id) !== id)
  if (!moved.length) return block
  const looks = block.looks.map(look => ({ ...look, states: look.states.filter(id => posted(id) === id) }))
  for (const id of moved) looks.find(look => look.states.includes(posted(id))).states.push(id)
  return { ...block, looks: looks.filter(look => look.states.length) }
}

// The properties that these games work out from the blocks beside one. A door has all of its own from its two halves together.
const SHAPING = ['shape', 'north', 'east', 'south', 'west', 'up', 'in_wall', 'hinge']

/**
 * The states of `version` by their number: { id, block, props, line, is, facts, ... } as `carriers` of carriers.js has
 * them. What the old game doesn't tell, a block's sound, its light and its name since, is that of the state it became
 * in 1.13.2: `next` is { facts, list, down } of that version, and `up` the mapping from the old one. `every` has what all states of the block can have besides their line,
 * if a condition can ask for that. `kin` has the states of a door or a gate as 1.13.2 knows them, { props, is }: the older games find out what one is only from what is beside it.
 */
export function oldStates (folder, version, { up, next, protocol }) {
  const { blocks, shapes } = JSON.parse(fs.readFileSync(path.join(folder, `${version}.json`), 'utf8'))
  const named = []
  for (const b of next.list) for (const [id, props] of states(b)) named[id] = [b.name, props]
  const all = []
  const known = new Map()
  for (const [old, b] of Object.entries(blocks)) {
    const besides = protocol >= PARTS && BESIDES[old]
    const every = besides && [...new Set(Array.from({ length: 16 }, (_, n) => said(besides(n))))]
    let kin
    for (const [n, [collision, outline, hard, line]] of Object.entries(b.states)) {
      const id = Number(n)
      const since = next.down[up[id]]
      if (since === undefined) continue
      const [block, props] = named[since]
      const its = next.facts.get(block)
      const now = its.at(since - its.first)
      const key = `${old} ${block}`
      if (!known.has(key)) known.set(key, { ...its, layer: b.layer, tool: b.tool, dug: b.dug ? b.dug.split(' ') : [] })
      if (protocol >= PARTS && OPENS.test(its.class)) kin ??= named.flatMap(([name, props], i) => name === block ? [{ props, is: its.at(i - its.first) }] : [])
      // Before 1.13 only a whole block keeps the side of the next from being drawn.
      const is = { ...now, collision: shapes[collision], outline: shapes[outline], hard, moved: b.moved, hides: now.solid, key: [collision, outline, hard, now.key].join() }
      all[id] = { id, block, props, line: besides ? `${line}?${said(besides(id % 16))}` : line, ...(every && { every }), ...(kin && { kin }), placed: b.placed, is: Object.freeze(is), facts: known.get(key), wet: block === 'water' }
    }
  }
  return all
}

/** The oak slab from before 1.3. Only a command gives one, so it goes as the oak slab of today and never the other way round. */
const PETRIFIED = 'petrified_oak_slab'

const alike = (a, b) => a === b || (a > 0 && b > 0 && a / b >= 0.75 && a / b <= 1.34)
const felt = ({ is }) => JSON.stringify([is.collision, is.outline, is.light, is.dims, is.solid])
// A player's own game puts down leaves that stay, and shows them before the server has said anything.
const busy = s => Number(s.props.power ?? s.props.age ?? s.props.moisture ?? s.props.stage ?? s.props.persistent === 'false')

/**
 * Every spare line of the client: { id, ids, twins, as, block, props, line, is, facts, by, ... }. `ids` are all of its
 * states, `twins` the state each real one is sent as instead, by number, and `as` a state of the newest game that
 * comes down to one of them. `down` is the mapping to the version.
 */
export function oldCarriers (jar, all, down) {
  const text = drawer(jar)
  const lines = new Map()
  for (const s of all) {
    if (!s?.line) continue
    if (!lines.has(s.line)) lines.set(s.line, [])
    lines.get(s.line).push(s)
  }
  const groups = new Map()
  const drawn = new Map()
  for (const [line, those] of lines) {
    // What it looks like depends on the blocks around it.
    if (those.some(s => s.placed)) continue
    const parts = partsOfLine(jar, line)
    // Stone is one of four pictures by chance, and stone with a silverfish in it always the first.
    const look = text(parts.map(p => Array.isArray(p) ? p[0] : p))
    if (look === null) continue
    drawn.set(line, [parts].flat(2).length)
    if (!groups.has(look)) groups.set(look, [])
    groups.get(look).push(line)
  }
  const reach = new Map(down.map((id, i) => [id, i]).reverse())
  const spare = []
  for (const group of groups.values()) {
    const rank = line => { const [s] = lines.get(line); return [s.facts.class in LEND ? 1 : 0, s.block === PETRIFIED ? 1 : 0, busy(s), s.id] }
    const [first, ...others] = group.sort((a, b) => { const y = rank(b); return rank(a).map((n, i) => n - y[i]).find(Boolean) ?? 0 })
    const keep = lines.get(first)
    for (const line of others) {
      const those = lines.get(line)
      const [one] = those
      const rule = LEND[one.facts.class]
      if (!rule || (drawn.get(line) !== drawn.get(first) && one.facts.class !== 'InfestedBlock')) continue
      const twins = new Map(those.map(s => [s.id, keep.find(t => same(s, t))?.id]))
      if ([...twins.values()].includes(undefined)) continue
      const as = those.map(s => reach.get(s.id)).find(n => n !== undefined)
      if (as === undefined) continue
      spare.push({ ...one, ids: those.map(s => s.id), twins, as, by: byOf(one), ...rule })
    }
  }
  return [...spare, ...openers(jar, all, reach), ...embers(all, reach)]
}

const SIGNAL = ['powered=false', 'powered=true']
// What a state of a door or a gate has by itself. The two halves of a door tell each other the rest (`BlockDoor.getActualState`), and a gate looks for walls beside it.
const OWN = ({ half }) => half === 'lower' ? ['half', 'facing', 'open'] : half === 'upper' ? ['half', 'hinge', 'powered'] : ['facing', 'open', 'powered']

/**
 * A door or a gate with a signal looks like one without, so all lines of such a kind can look like a newer kind's where it has one. Each line is a carrier here, and `ids` is empty for the lower half of a door:
 * that is sent as ever, and learns from the upper half which door it is. No door of iron, as the game doesn't open one at a click. There are six doors and six gates, all of wood, and seven newer woods, so nothing of copper goes
 * there (`alone` in match.js): it would sound and break like wood.
 */
function openers (jar, all, reach) {
  const kinds = Map.groupBy(all.filter(s => s?.kin && s.block !== 'iron_door'), s => s.block)
  return [...kinds].flatMap(([block, those]) => {
    const { file } = readLine(those[0].line)
    return Object.keys(jar.json(`blockstates/${file}.json`).variants).map(variant => {
      const line = `${file}#${variant}?powered=true`
      const props = { ...readLine(line).props, powered: 'true' }
      const [lent, twin] = ['true', 'false'].map(powered => those.find(s => OWN(props).every(key => s.props[key] === { ...props, powered }[key])))
      const { is } = those[0].kin.find(k => Object.entries(props).every(([key, v]) => k.props[key] === v))
      const { hard } = lent.is
      return {
        ...lent, props, line, every: SIGNAL, ids: lent === twin ? [] : [lent.id], twins: new Map(lent === twin ? [] : [[lent.id, twin.id]]), as: reach.get(lent.id),
        is: Object.freeze({ ...is, hard, hides: false, key: [hard, is.key].join() }), by: lent.facts.class, only: true, alone: true, free: ['powered']
      }
    })
  })
}

// A fire counts up to its end without showing it, and which sides it has it finds out from what is beside it. So all of one that is a step older can be soul fire.
function embers (all, reach) {
  const [twin, lent] = ['0', '1'].map(age => all.find(s => s?.facts.class === 'FireBlock' && s.props.age === age))
  if (!lent?.every) return []
  const { age } = lent.props
  return [{ ...lent, props: { age }, line: `fire#?age=${age}`, ids: [lent.id], twins: new Map([[lent.id, twin.id]]), as: reach.get(lent.id), by: 'FireBlock', only: true, free: ['age'] }]
}

// A silverfish makes a stone quick to dig. Few of those are met, and one that is sent as plain stone is dug as the
// server says: the game shows it dug a little early or late. The slab only a command gives sounds like stone.
function same (a, b) {
  const grows = a.facts.class === b.facts.class && FREE[a.facts.class]?.grows
  return (grows ? felt({ is: { ...a.is, outline: null } }) === felt({ is: { ...b.is, outline: null } }) : felt(a) === felt(b)) && (a.facts.sound === b.facts.sound || a.block === PETRIFIED) && a.facts.layer === b.facts.layer && !a.facts.tinted === !b.facts.tinted &&
    (alike(a.is.hard, b.is.hard) || a.facts.class === 'InfestedBlock' || a.props.type === 'double')
}

// The names of report.js.
function byOf ({ facts, props, block }) {
  if (facts.class === 'SlabBlock') return props.type === 'double' ? 'two slabs' : 'petrified'
  if (facts.class === 'InfestedBlock') return 'infested'
  if (facts.class === 'HugeMushroomBlock') return 'mushroom inside'
  return facts.class
}

// Before 1.14 a game tells two stacks of one item and damage apart by nothing a block's stack has. So the only items to
// lend are those of the stones with a silverfish in them, which nobody has unless they were given one: [item, its model
// file up to 1.12.2, the stone it looks like].
const STONES = [
  ['infested_stone', 'stone_monster_egg', 'stone'],
  ['infested_cobblestone', 'cobblestone_monster_egg', 'cobblestone'],
  ['infested_stone_bricks', 'stone_brick_monster_egg', 'stone_bricks'],
  ['infested_mossy_stone_bricks', 'mossy_brick_monster_egg', 'mossy_stone_bricks'],
  ['infested_cracked_stone_bricks', 'cracked_brick_monster_egg', 'cracked_stone_bricks'],
  ['infested_chiseled_stone_bricks', 'chiseled_brick_monster_egg', 'chiseled_stone_bricks']
]
// Two that players pick up a lot of. The others go to the blocks that borrow the stone's own look, so that the game's
// guess at what the player puts down is right.
const CARRIED = { infested_cobblestone: 'leaf_litter', infested_mossy_stone_bricks: 'moss_block' }

/**
 * Puts the looks of the items in `files` and returns [{ name, as }]: each item with what it is sent as. Those in `dressed`
 * have a look by their wear already.
 */
export function dressStones (files, shown, dressed = new Set()) {
  const out = []
  for (const [stone, file, plain] of STONES) {
    const those = [CARRIED[stone], ...shown.filter(s => s.looks.some(l => l.carrier.block === stone)).map(s => s.block.name)]
    const name = those.find(n => items.has(n) && !dressed.has(n))
    const model = name && posed(files, name)
    if (!model) continue
    files.put(`assets/minecraft/models/item/${file}.json`, text(model))
    out.push({ name, as: stone }, { name: stone, as: plain })
  }
  return out
}

// The model of item `name`, held as the client holds one of its own that is built the same.
function posed (files, name) {
  const { newest, client } = files
  const { model } = newest.json(`items/${name}.json`)
  if (model.type !== 'minecraft:model') return null
  const { parent, textures } = newest.json(`models/${bare(model.model)}.json`)
  const pictures = Object.fromEntries(Object.entries(textures).map(([key, t]) => [key, bare(t.sprite ?? t)]))
  const host = bare(parent) === 'item/generated' ? 'dead_bush' : hosts(client).get(bare(parent))
  if (!host) return null
  for (const t of Object.values(pictures)) files.texture(t)
  return { parent: `item/${host}`, textures: pictures }
}

// By what a block is built of, `block/cube_all` say, an item of such a block that says nothing of its own.
const known = new WeakMap()
function hosts (client) {
  if (known.has(client)) return known.get(client)
  const found = new Map()
  for (const path of [...client.files.keys()].sort()) {
    const [, item] = /^assets\/minecraft\/models\/item\/(\w+)\.json$/.exec(path) ?? []
    const { parent, textures } = item ? client.json(`models/item/${item}.json`) : {}
    if (!parent?.startsWith('block/') || textures) continue
    const { parent: built, elements } = client.json(`models/${parent}.json`)
    if (built && !elements && !found.has(built)) found.set(built, item)
  }
  known.set(client, found)
  return found
}
