// How each block acts in an older client's hands: what the player bumps into, what they aim at, and what breaks too soon.
//
// All of it from tables in the repository, so it needs neither Minecraft nor a built Refract: the shapes of every version's
// blocks (`tools/blocks/shapes.mjs`), what each block state goes as, and what the pack shows it as.
import fs from 'node:fs'
import path from 'node:path'
import { blocks, stateOf, states } from '../../../tools/textures/data.js'
import { FREE } from '../../../tools/textures/carriers.js'
import { missed, apart as volumes } from '../../../tools/textures/facts.js'
import { above, below } from '../../../tools/textures/mappings.js'
import { shownOn } from '../../../tools/textures/shown.js'
import { alike } from '../../../tools/blocks/boxes.mjs'
import { lightsOf } from '../../../tools/blocks/lights.mjs'
import { DERIVED } from '../../../tools/blocks/table.mjs'
import { shapesOf as readShapes } from '../../../tools/blocks/shapes.mjs'
import { digTable } from './dig-table.js'
import { repoRoot } from './paths.js'

/** `make` that answers at once when it was asked the same before: the pages ask for each of the blocks on each of the versions. */
function kept (make) {
  const answers = new Map()
  return (...asked) => {
    const key = asked.join()
    if (!answers.has(key)) answers.set(key, make(...asked))
    return answers.get(key)
  }
}
const shapesOf = kept(protocol => {
  const shapes = readShapes(protocol)
  // Block 36 has a bounding box, but its own ray trace always returns null, in every client jar from 1.9 to 1.12.2.
  if (protocol >= 107 && protocol < 393) {
    for (let id = 36 * 16; id < 37 * 16; id++) if (shapes[id]) shapes[id] = { ...shapes[id], aim: [] }
  }
  return shapes
})

/** What can differ, in the order the page has it. */
export const ACTS = ['touch', 'open', 'closed', 'form', 'outline', 'click']

// Try to put stone against the block, standing up in survival with a full stomach. Compare who takes the click, not which
// screen the server then opens. A beehive, for example, takes shears and bottles but leaves stone alone.
const TAKES = new Set([
  'note_block', 'dispenser', 'dropper', 'daylight_detector', 'beacon', 'crafting_table', 'barrel', 'cartography_table', 'loom',
  'stonecutter', 'grindstone', 'anvil', 'chipped_anvil', 'damaged_anvil', 'crafter', 'lever', 'furnace',
  'smoker', 'blast_furnace', 'chest', 'brewing_stand', 'hopper', 'enchanting_table',
  'repeater', 'comparator', 'dragon_egg', 'shulker_box'
])
const TAKES_BY_KIND = /(_bed|_button|_fence_gate|_shulker_box|_chest|copper_golem_statue)$|^(?!iron_)\w+_(door|trapdoor)$/
function takes (name, props, protocol) {
  if (name === 'smithing_table') return protocol >= 735
  if (name === 'lectern') return props.has_book === 'true' || protocol >= 573
  if (name.endsWith('_sign')) return true
  if (name === 'jukebox') return props.has_record === 'true'
  if (name.endsWith('_fence') || name === 'iron_door' || name === 'iron_trapdoor' || name === 'cake') return protocol <= 210
  if (name === 'flower_pot') return protocol >= 393
  if (name.startsWith('potted_')) return protocol >= 315
  if (name === 'redstone_ore' || name === 'deepslate_redstone_ore') return protocol >= 573 && protocol <= 578
  if (name === 'decorated_pot') return protocol >= 765
  if (name === 'bell') return protocol >= 480 && protocol <= 498 ? true : 'bell'
  if (name === 'redstone_wire') return protocol >= 735 && props.north !== 'up' && ['east', 'south', 'west'].every(side => props[side] === props.north)
  if (name === 'composter') return props.level === '8'
  if (name === 'respawn_anchor') return Number(props.charges) > 0
  if (name === 'sweet_berry_bush') return Number(props.age) >= 2
  if (name === 'cave_vines' || name === 'cave_vines_plant') return props.berries === 'true'
  if (name === 'vault') return props.vault_state === 'active'
  // A click on the front can put stone on a shelf or take out a book. On a side stone goes down.
  if (name === 'chiseled_bookshelf' || name.endsWith('_shelf')) return 'front'
  return TAKES.has(name) || TAKES_BY_KIND.test(name)
}

// A block can keep its name, shape and properties while a click on it changes. Before 1.13, compare a
// fence as a single post. The game joins it to its neighbours itself. Keep both halves of doors here.
function * differentClicks (block, protocol, as) {
  if (protocol < 107) return
  const [server, theirs, down, up] = [shapesOf(779), shapesOf(protocol), below(protocol), above(protocol)]
  // From 1.11 to 1.12.2 the block entity carries the plant. Only bamboo goes as an empty pot (pot in s340_393).
  if (protocol >= 315 && protocol <= 340 && block.name.startsWith('potted_') && block.name !== 'potted_bamboo') return
  for (const id of counted(block, protocol, true)) {
    const shown = down[as.get(id) ?? id]
    if (!server[id].aim.length || !theirs[shown].aim.length) continue
    const want = takes(...stateOf(id), 779)
    const has = takes(...stateOf(up[shown]), protocol)
    if (want !== has) yield { id, shown, want, has }
  }
}

/** What some clients get as another block than the mappings say, from the engine (`sent_as`): pairs of states, the real one first. */
export function sentAs (protocol) {
  const text = fs.readFileSync(path.join(repoRoot(), 'engine/textures/alike.calx'), 'utf8')
  const [stoned, chained, spiked] = [...text.matchAll(/if protocol >= (\d+) and protocol <= (\d+) \{/g)].map(([, first, last]) => protocol >= first && protocol <= last)
  const stones = [...text.matchAll(/^ {4}\((\d+), (\d+), (\d+)\),/gm)].map(m => m.slice(1).map(Number))
  const spikes = [...text.matchAll(/^ {4}\((\d+), (\d+), (\d+), (\d+)\),/gm)].map(m => m.slice(1).map(Number))
  const [chain, chains] = ['CHAIN', 'CHAINS'].map(name => Number(text.match(new RegExp(`^const ${name}: i32 = (\\d+)$`, 'm'))?.[1]))
  const bars = text.match(/^const BARS: \[i32; 6\] = \[(.+)\]$/m)?.[1].split(', ').map(Number)
  if (spiked === undefined || !stones.length || !spikes.length || !chain || !chains || !bars) throw new Error('engine/textures/alike.calx is no longer written the way this reads it')
  return [
    ...stoned ? stones.flatMap(([from, to, count]) => Array.from({ length: count }, (_, i) => [from + i, to + i])) : [],
    ...chained ? Array.from({ length: chains * 6 }, (_, i) => [chain + i, bars[i % 6]]) : [],
    ...spiked ? spikes.flatMap(([first, count, ...walls]) => Array.from({ length: count }, (_, i) => [first + i, walls[i % 2]])) : []
  ]
}

const packs = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools/textures/made.json'), 'utf8')).packs
/** Whether the pack for `protocol` shows blocks, and not items alone. */
const hasBlocks = protocol => packs.some(p => p.blocks && p.protocols.includes(protocol))

const known = new Map()
/** What differs between the server's kind of state and the client's. Few pairs of kinds make up all states. */
function differs (ours, theirs) {
  if (ours === theirs) return []
  if (!known.has(ours)) known.set(ours, new Map())
  const mine = known.get(ours)
  if (!mine.has(theirs)) {
    mine.set(theirs, [
      !alike(ours.hit, theirs.hit) && (!theirs.hit.length ? 'open' : !ours.hit.length ? 'closed' : 'form'),
      !alike(ours.aim, theirs.aim) && 'outline'
    ].filter(Boolean))
  }
  return mine.get(theirs)
}

/** What the server needs longer for than so many ticks the engine keeps until then (`SHORT` in `engine/dig_speed.calx`). */
const KEPT_FROM = 10
let digging
/** How long each state of `protocol`'s game takes a player with an empty hand, in ticks (`Player.getDestroySpeed`), and forever for what can't be dug. */
function byHand (protocol) {
  digging ??= new Map([...digTable()].map(([id, table]) => [id, table.map(({ hardness, needsTool }) => hardness < 0 ? Infinity : hardness * (needsTool ? 100 : 30))]))
  return digging.get(protocol) ?? digging.get(Math.min(...[...digging.keys()].filter(id => id > protocol)))
}
let quick
/** The states of 26.4.1 a player digs by hand in so few ticks that a game may break them at one click. */
function brief () {
  quick ??= new Set(byHand(779).flatMap((ticks, id) => ticks > 0 && ticks <= KEPT_FROM + 0.01 ? [id] : []))
  return quick
}

/** The states of 26.4.1 a client of `protocol` is shown as another one: with the pack, if the version gets one without asking for it. */
const shownInstead = kept((protocol, pack) => {
  const shown = pack && hasBlocks(protocol) ? shownOn(protocol) : { looks: [], real: [], under: [] }
  // Nobody bumps into a block or digs one that is too far for a coat, so what lies under that is what counts.
  return new Map([...sentAs(protocol), ...shown.looks, ...shown.real, ...shown.under])
})

const HANGS = /^(vine|glow_lichen|sculk_vein|resin_clump)$/
/** The states of `block` that count on `protocol`. What a game works out by itself from the blocks around is left out. */
function * counted (block, protocol, clicks = false) {
  for (const [id, props] of states(block)) {
    if (protocol < 393 && DERIVED({ block, props }) && !(clicks && block.name.endsWith('_door'))) continue
    // From 1.9 to 1.12.2 the game sees for itself that a gate is between walls, and lowers it. 1.8 lowers none.
    if (protocol >= 107 && protocol < 393 && props.in_wall === 'true') continue
    // On no side at all it can't stay, and is gone at the next change beside it (`canSurvive` of `VineBlock` and `MultifaceBlock`, 26.4.1 jar).
    if (HANGS.test(block.name) && !Object.entries(props).some(([side, value]) => side !== 'waterlogged' && value === 'true')) continue
    yield id
  }
}

/** What of `differs` counts for `block`. */
function unlike (block, protocol, ours, theirs) {
  // Before 1.13 the one state of a wall that isn't left out has no post and no sides, which nobody can build. That a wall
  // has another outline is so on 1.13 too, where every state is compared.
  return differs(ours, theirs).filter(what => what === 'outline' || protocol >= 393 || !block.name.endsWith('_wall'))
}

/**
 * The blocks that act otherwise on `protocol`, by name, each with what differs in any of its states: `touch` (breaks at one click,
 * and the server needs a moment), `open` (solid, and the client walks in), `closed` (the other way round), `form` (another shape to bump into) and `outline`
 * (another shape to aim at), or `click` (whether a right click reaches the block in your hand).
 */
export function actsOtherwise (protocol, pack = protocol > 47) {
  const [server, theirs, down] = [shapesOf(779), shapesOf(protocol), below(protocol)]
  // 1.10 shares a protocol with 1.10.1 and 1.10.2. Its farmland (block 60) still has the collision of 1.9.4.
  const farm = protocol === 210 && shapesOf(110)[60 << 4]
  const as = shownInstead(protocol, pack)
  const out = new Map()
  for (const block of blocks.values()) {
    const found = new Set()
    if (!differentClicks(block, protocol, as).next().done) found.add('click')
    for (const id of counted(block, protocol)) {
      const shown = down[as.get(id) ?? id]
      const kind = theirs[shown]
      if (!kind || !server[id]) throw new Error(`Protocol ${protocol} has no shape for ${block.name}`)
      // Nobody can click what there is nothing of to aim at, such as air.
      if (kind.touch && kind.aim.length && brief().has(id)) found.add('touch')
      for (const what of unlike(block, protocol, server[id], kind)) found.add(what)
      if (farm && (shown >> 4) === 60) for (const what of unlike(block, protocol, server[id], farm)) found.add(what)
    }
    if (found.size) out.set(block.name, ACTS.filter(a => found.has(a)))
  }
  return out
}

/** Each of the shapes the states of the block `name` have in 26.4.1. */
function shapesTo (name, protocol) {
  const server = shapesOf(779)
  return [...new Set([...counted(blocks.get(name), protocol)].map(id => server[id]))]
}

const grids = new WeakMap()
/** For the 4,096 pixels of a block, as bits: which of them one of `boxes` fills whole, and which any of them touches. */
function grid (boxes) {
  if (grids.has(boxes)) return grids.get(boxes)
  const [whole, touched] = [new Uint32Array(128), new Uint32Array(128)]
  const mark = (bits, from, to) => {
    const [[x0, y0, z0], [x1, y1, z1]] = [from.map(n => Math.max(n, 0)), to.map(n => Math.min(n, 16))]
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) bits[x * 8 + (y >> 1)] |= 1 << ((y & 1) * 16 + z)
  }
  for (const box of boxes) {
    const [from, to] = [box.slice(0, 3), box.slice(3)]
    mark(whole, from.map(Math.ceil), to.map(Math.floor))
    mark(touched, from.map(Math.floor), to.map(Math.ceil))
  }
  const made = { whole, touched }
  grids.set(boxes, made)
  return made
}

/** Whether a pixel is all of the one and nothing of the other, so that they aren't `alike`. That is seen at once, and settles nearly every pair that isn't. */
function apart (a, b) {
  const [one, other] = [grid(a), grid(b)]
  return one.whole.some((bits, i) => bits & ~other.touched[i] || other.whole[i] & ~one.touched[i])
}

/** Whether a state of the older game with the form `theirs` acts as one of the block `name` that has the form `ours`, but for breaking at a click. */
const fits = (name, protocol, ours, theirs) => !apart(ours.aim, theirs.aim) && !unlike(blocks.get(name), protocol, ours, theirs).length

/**
 * What the blocks of `protocol` have in the way of the form the block `name` of 26.4.1 has: for each of its shapes, in the order of its states, the older
 * game's states that are the same to bump into and to aim at, whatever they look like or are used for.
 */
export function formsFor (protocol, name) {
  const theirs = shapesOf(protocol)
  const kinds = [...new Set(theirs)].filter(Boolean) // the states share them
  return shapesTo(name, protocol).map(ours => {
    const same = new Set(kinds.filter(kind => fits(name, protocol, ours, kind)))
    return [...theirs.keys()].filter(id => same.has(theirs[id]))
  })
}

/**
 * Those of `names` that can't act as they do in 26.4.1 on `protocol`, because its game has no block of the form of one of their states. A game works out
 * what is bumped into and aimed at by the block it is shown, and nothing else the server sends can be dug: digging goes on only while the crosshair is
 * on a block (`Minecraft.continueAttack`), so an entity of the right size would take the click and stay.
 */
export function formless (protocol, names = [...blocks.keys()]) {
  const kinds = [...new Set(shapesOf(protocol))].filter(Boolean)
  const form = ({ hit, aim }) => JSON.stringify([hit, aim])
  const same = new Set(kinds.map(form)) // nearly every block has its very own shape there
  return names.filter(name => shapesTo(name, protocol).some(ours => !same.has(form(ours)) && !kinds.some(kind => fits(name, protocol, ours, kind))))
}

/**
 * How far the form `theirs` is from `ours`, to bump into and to aim at: 0 is the same to the pixel, 1 another form, and 2 there in the one game and not in
 * the other.
 */
function farOff (block, protocol, ours, theirs) {
  const what = unlike(block, protocol, ours, theirs)
  const some = [ours, theirs].every(({ aim }) => aim.length)
  return [what.includes('form') ? 1 : what.includes('open') || what.includes('closed') ? 2 : 0, what.includes('outline') ? some ? 1 : 2 : 0]
}

/** Blocks that are another one to the player in everything, by how their names begin (`tools/textures/carriers.js`). */
const DOUBLES = /^(waxed|infested|petrified)_/
/** What of `props` a player may not notice at all in the block `name`. The tables have no classes, so it is what goes for some block that has all of these properties. A signal shows on a rail, a lever and a wire. */
const unseen = (name, props) => /_rail$|^(lever|redstone_wire)$/.test(name) ? [] : Object.values(FREE).flatMap(({ free }) => free.every(k => k in props) ? free : [])
/** What a game does by itself at a block, whatever is drawn there. */
const DOES = { 'is climbed': /^(ladder|scaffolding|vine|\w+_vines(_plant)?)$/, 'slows you like a cobweb': /^cobweb$/, 'slows you down': /^(powder_snow|sweet_berry_bush)$/, 'shines and burns': /^((soul_)?fire)$/, 'answers a click by itself': /^(repeater|comparator|lever|(?!iron_)\w+_(button|door|trapdoor|fence_gate))$/, 'stands up to four pixels off center': /^bamboo$/, 'stands up to two pixels off center': /^(pointed_dripstone|sulfur_spike)$/,
  'gives off purple sparks and hums': /^nether_portal$/,
  // The client draws the sparks at the click.
  'scatters sparks at each click': /^dragon_egg$/ }
/** Blocks some games change, or change something at, before the server has said so: what they do, and from which protocol to which (`STRAYS` in `tools/textures/carriers.js` has where each was read). */
const STRAYS = { cactus: ['takes items that touch it out of sight', 0, 756], chorus_flower: ['is gone when an arrow hits it', 477, 754], target: ['turns when an arrow hits it', 735, 9999], tnt: ['is gone at a flint and steel', 0, 769] }
function does (name, protocol) {
  const [what, first, last] = STRAYS[name] ?? []
  return protocol >= first && protocol <= last ? what : Object.keys(DOES).find(what => DOES[what].test(name))
}
const QUICK = 'breaks at one click'
// The pack can't erase these without also erasing the mob (the two renderers in TESTING.md).
const SHARED = /^(?!piston_head$).*(?:_skull|_head|copper_golem_statue)$/
// Up to 1.13.2 a client works out light on its own when a block changes. Later games get the light again.
const glow = kept(protocol => protocol >= 107 && protocol <= 404 ? lightsOf(protocol) : null)
const light = kept(() => lightsOf(779))
const missing = what => ({
  'is climbed': 'cannot be climbed',
  'slows you down': 'does not slow you down',
  'shines and burns': 'gives no light and does not burn',
  'answers a click by itself': 'leaves the click to the item in your hand',
  'stands up to two pixels off center': 'stands in the middle',
  'stands up to four pixels off center': 'stands in the middle'
})[what] ?? 'works differently at a click'
/**
 * A bed is there to be clicked, and the game leaves that to the server, as it does with a click on a daylight detector. On what isn't there for it the game at once puts down the block the player holds, so
 * that is no nearer to a bed. Here are those of the size of one.
 */
const [BED, UNASKED, PASSED] = [/_bed$/, /^snow$/, 'leaves a click to what the player holds']
/** What is in water, and is there on the older game too, has it around it. One that can't be in water would leave a hole in that. */
const [inWater, DRY] = [props => props.waterlogged === 'true', 'has no water around it']
/** The pillow of a bed that somebody sleeps in. A game lays them the way that bed faces, and only a bed of its own has a way for that (`LivingEntity.getBedOrientation`). */
const [sleptOn, TURNED] = [props => props.part === 'head' && props.occupied === 'true', 'has no way to lay a sleeper']
const offered = new Map()
/**
 * Which blocks of `protocol`'s game have each form, by name, with how many ticks a hand needs for them at least, what they do by themselves, and whether a block of 26.4.1 could borrow it there (`free`). A pack gives a newer block a state the game has twice, as it shows the real one by the
 * other. A state that is the only one of its block with its form is met by players as what it is, and who takes it makes that block wrong. Which of the others look the same takes the game's own files, so
 * here all of them could be lent, and whole blocks too. A crop that looks the same at two heights is aimed at by its height, so it isn't there twice.
 */
function offers (protocol) {
  if (!offered.has(protocol)) {
    const [theirs, up, ticks, alike, out] = [shapesOf(protocol), above(protocol), byHand(protocol), new Map(), new Map()]
    for (const [id, kind] of theirs.entries()) {
      if (!kind) continue
      const [name, props] = stateOf(up[id])
      const [form, hidden] = [JSON.stringify([kind.hit, kind.aim]), unseen(name, props)]
      if (!out.has(kind)) out.set(kind, new Map())
      const names = out.get(kind)
      if (!names.has(name)) names.set(name, { free: form === '[[[0,0,0,16,16,16]],[[0,0,0,16,16,16]]]', ticks: Infinity, wet: false, itself: does(name, protocol), clicks: new Set(), levels: new Set() })
      names.get(name).clicks.add(takes(name, props, protocol))
      if (glow(protocol)) names.get(name).levels.add(glow(protocol)[id])
      names.get(name).wet ||= inWater(props)
      names.get(name).ticks = Math.min(names.get(name).ticks, ticks[id])
      const key = JSON.stringify([name.replace(DOUBLES, ''), form, Object.entries(props).filter(([k]) => !hidden.includes(k))])
      alike.set(key, [...alike.get(key) ?? [], [names, name]])
    }
    for (const same of alike.values()) if (same.length > 1) for (const [names, name] of same) names.get(name).free = true
    offered.set(protocol, out)
  }
  return offered.get(protocol)
}

/** The first protocol with solid mobs of any size (1.20.5), and whether one of them has the form `hit`: a shulker is as deep as it is wide, and opens to twice its height. */
const SIZED = 766
const asMob = ([box, ...more]) => {
  const [wide, high, deep] = [0, 1, 2].map(i => box[i + 3] - box[i])
  return !more.length && wide === deep && high >= wide && high <= 2 * wide
}

/** How far off a form is: what it lacks and what it has too much. */
const off = (ours, theirs) => volumes(ours, theirs).reduce((a, b) => a + b)

// For a better approximation allow at most one more miss in ten. For a match in a shape that was wrong,
// keep the limit from match.js, at most half or what already goes past if that is more.
const goesPast = (ours, theirs, now, closer) => missed(ours, theirs) > (closer ? missed(ours, now) + 0.1 : Math.max(0.5, missed(ours, now))) + 1e-6

/** Whether `protocol`'s game has a block that can be aimed at and does `what` by itself (`DOES`), or nothing if that is undefined. */
const inReach = (protocol, what) => [...offers(protocol)].some(([kind, names]) => kind.aim.length && [...names.values()].some(({ itself }) => itself === what))

/**
 * What `protocol`'s game has for the block `name` of 26.4.1 that is nearer than what it goes as: { nearer, where, other, unfit, bad, body, outline, both, of }. `nearer` has the blocks by name, and whether one of
 * them could be lent (`offers`): each is nearer in at least one shape and no further off in the other. `where` has by name the states it is that for, as [the state of 26.4.1, its form].
 * `other` are right in the one and further off in the other. In `body` of its states the block has
 * another form there to bump into, in `outline` to aim at, in `both` both, in `hasty` it breaks at one click where the real one takes a moment, `of` how many. It is `bad` if one can't be aimed at where
 * the server's can, or the other way round: a game has blocks for that, though of another form. Only fire has none up to 1.15.2, as what burns there is out of reach (`inReach`). For what breaks at one click those are nearer that don't, and are dug in a time no further off than that:
 * where a hand needs three ticks, one that is gone at once is nearer than one that takes twenty.
 *
 * None is nearer that breaks at one click or does something by itself (`DOES`) where the real one doesn't, nor to a bed what takes no click, or lays nobody down where somebody sleeps. `unfit` says what, by name. One that isn't solid can have its body from a mob nobody sees, if there are such (`asMob`).
 */
export function nearerOnes (protocol, name, pack = protocol > 47) {
  const [server, theirs, down, up, as, all] = [shapesOf(779), shapesOf(protocol), below(protocol), above(protocol), shownInstead(protocol, pack), offers(protocol)]
  const [block, digs, found, own] = [blocks.get(name), byHand(779), new Map(), does(name, protocol)]
  const lights = glow(protocol)
  const out = { click: false, nearer: new Map(), where: new Map(), other: new Set(), unfit: new Map(), bad: false, hasty: 0, body: 0, outline: 0, both: 0, of: 0 }
  // A different click stays missing even if the right state would have to be swapped in just as the
  // player aims at this face. Only the outline has to be as good at that moment.
  const checked = new Set()
  for (const { id, shown, want, has } of differentClicks(block, protocol, as)) {
    out.click = true
    // The upper half has no facing in its own metadata. Both halves get it from the lower half.
    const ours = server[id].aim
    const is = protocol < 393 && name.endsWith('_door') ? ours : theirs[shown].aim
    const key = JSON.stringify([ours, is, want, has, lights && light()[id], lights?.[shown]])
    if (checked.has(key)) continue
    checked.add(key)
    const edge = off(ours, is)
    for (const [kind, names] of all) {
      if (!kind.aim.length || off(ours, kind.aim) > edge + 1e-6 || goesPast(ours, kind.aim, is, true)) continue
      for (const [who, { clicks, levels, itself }] of names) {
        // On a shelf or bell even a state that answers on just one more side could help.
        if (typeof want === 'boolean' ? !clicks.has(want) : ![...clicks].some(click => click !== has)) continue
        if (kind.touch && !theirs[shown].touch && digs[id] > 0) out.unfit.set(who, QUICK)
        else if (itself && itself !== own && itself !== 'answers a click by itself') out.unfit.set(who, itself)
        else if (protocol < 393 && who.startsWith('potted_') && name === 'flower_pot') out.unfit.set(who, 'gives you a plant from an empty pot')
        else if (!furtherLight(levels, id, shown)) out.bad = true
      }
      if (out.bad) break
    }
    if (out.bad) break
  }
  function furtherLight (levels, id, shown) {
    return lights && [...levels].every(level => Math.abs(level - light()[id]) > Math.abs(lights[shown] - light()[id]))
  }

  // The only wall state left by DERIVED has no sides or post. Its empty outline would make even air seem a match.
  // The game actually joins the sides itself and aims at one box around them, including the gaps at a corner or crossing.
  if (protocol >= 107 && protocol < 393 && name.endsWith('_wall')) {
    const wall = [...counted(block, protocol)].every(id => (down[as.get(id) ?? id] >> 4) === 139)
    if (wall) return { ...out, outline: 1, of: 1 }
  }
  for (const id of counted(block, protocol)) {
    const [ours, is, ticks] = [server[id], theirs[down[as.get(id) ?? id]], digs[id]]
    const [body, outline] = farOff(block, protocol, ours, is)
    const hasty = is.touch && is.aim.length > 0 && brief().has(id)
    // Keep the loss or gain of a solid body in the older rows, even if no nearer shape is known.
    if (protocol < 477 && body > 1) out.bad = true
    if (outline > 1 && (is.aim.length || inReach(protocol, own))) out.bad = true
    out.hasty += hasty
    out.body += body > 0
    out.outline += outline > 0
    out.both += body > 0 && outline > 0
    out.of++
    if (!body && !outline && !hasty) continue
    const [asleep, wet] = [BED.test(name) && sleptOn(stateOf(id)[1]), inWater(stateOf(id)[1]) && inWater(stateOf(up[down[as.get(id) ?? id]])[1])]
    // An otherwise closer block needn't do something the player already goes without.
    const keep = own && does(stateOf(up[down[as.get(id) ?? id]])[0], protocol) === own
    const shown = down[as.get(id) ?? id]
    const pair = `${ticks} ${asleep} ${wet} ${keep} ${lights && light()[id]} ${lights?.[shown]} ${JSON.stringify([ours.hit, ours.aim, is.hit, is.aim, is.touch])}`
    if (!found.has(pair)) found.set(pair, nearerThan(id, shown, ours, is, ticks, hasty, keep, asleep, wet, body, outline))
    for (const [who, kind] of found.get(pair)) out.where.set(who, [...out.where.get(who) ?? [], [id, kind]])
  }
  return out

  function nearerThan (id, shown, ours, is, ticks, hasty, keep, asleep, wet, body, outline) {
    const those = []
    const [bump, aim] = [off(ours.hit, is.hit), off(ours.aim, is.aim)]
    for (const [kind, names] of all) {
      const soon = kind.touch && !is.touch && ticks > 0
      const [b, o] = farOff(block, protocol, ours, kind)
      const mob = b > 1 && !o && ours.hit.length > 0 && protocol >= SIZED && asMob(ours.hit)
      if ((!mob && b > body) || o > outline) continue
      const same = (mob ? 0 : b) === body && o === outline
      const hit = mob ? 0 : off(ours.hit, kind.hit)
      const edge = off(ours.aim, kind.aim)
      const closer = same && (hit < bump - 1e-6 || edge < aim - 1e-6)
      if (same && !closer && !hasty) continue
      const further = hit > bump + 1e-6 || edge > aim + 1e-6 || goesPast(ours.aim, kind.aim, is.aim, closer)
      if (same && further) continue
      for (const [who, { free, ticks: its, wet: soaks, itself, levels }] of names) {
        if (same && hasty && ((!closer && kind.touch) || Math.abs(its - ticks) > ticks)) continue
        const unasked = asleep && !BED.test(who) ? TURNED : BED.test(name) && UNASKED.test(who) ? PASSED : null
        const dry = wet && !soaks
        const lost = itself !== own && (itself || keep)
        const shared = SHARED.test(who) && who !== name && name !== 'heavy_core'
        const problem = soon ? QUICK : unasked ?? (dry ? DRY : null) ?? (shared ? 'shares its picture with a mob' : lost ? itself ?? missing(own) : null) ?? (furtherLight(levels, id, shown) ? 'gives off the wrong amount of light' : null)
        if (problem) {
          if (!further) out.unfit.set(who, problem)
        } else if (further) out.other.add(who)
        else {
          out.nearer.set(who, free || out.nearer.get(who) === true)
          those.push([who, kind])
        }
      }
    }
    return those
  }
}

/**
 * A pack could empty a state and a display could give both the real block and the newer one their looks.
 * Even a state players meet as itself keeps a block missing. Whether we can afford the displays is a separate question.
 */
export function allItCan (protocol, names, pack = protocol > 47) {
  const found = [...names].map(name => [name, nearerOnes(protocol, name, pack)])
  // A difference seen only on an earlier patch (farmland in 1.10) has no proof here. Keep it in the count.
  // The only exact match for honey up to 1.12.2 is a cactus. Until tried with dropped items, leave honey missing too.
  return new Map(found.filter(([name, { bad, nearer, body, outline, hasty, click }]) => !bad && !nearer.size &&
    (body || outline || hasty || click) && !(protocol < 393 && name === 'honey_block')))
}

/**
 * The blocks a player of 26.4.1 can aim at and one of `protocol` can't, in half of their states or more: they go as water, or are fire, which the older
 * game's crosshair passes. So nobody there can break one by hand. Each has the mark `outline` as well.
 */
export function outOfReach (protocol, pack = protocol > 47) {
  const [server, theirs, down, as] = [shapesOf(779), shapesOf(protocol), below(protocol), shownInstead(protocol, pack)]
  return [...blocks.values()].filter(block => {
    const all = [...states(block)]
    return all.filter(([id]) => server[id].aim.length && !theirs[down[as.get(id) ?? id]].aim.length).length * 2 >= all.length
  }).map(b => b.name)
}

const inOrder = [...blocks.values()].sort((a, b) => a.minStateId - b.minStateId)
/** The name of the block that has the state `id` of 26.4.1. */
const nameOf = id => inOrder.find(b => id <= b.maxStateId).name

/** Every other block of 26.4.1 that a client of `protocol` has as `who` in some state or other, far off or near. */
export function goingAs (protocol, who, pack = protocol > 47) {
  const [down, up, as] = [below(protocol), above(protocol), shownInstead(protocol, pack)]
  return [...blocks.values()].filter(b => b.name !== who && states(b).some(([id]) => nameOf(up[down[as.get(id) ?? id]]) === who)).map(b => b.name)
}

/** As which block a client of `protocol` has `name` in most of its states, and just `name` if its game knows the block. */
export function goesAs (protocol, name, pack = protocol > 47) {
  const [down, up, as] = [below(protocol), above(protocol), shownInstead(protocol, pack)]
  const count = new Map()
  for (const [id] of states(blocks.get(name))) {
    if (up[down[id]] === id) return name
    const is = nameOf(up[down[as.get(id) ?? id]])
    count.set(is, (count.get(is) ?? 0) + 1)
  }
  return [...count].sort((a, b) => b[1] - a[1])[0][0]
}
