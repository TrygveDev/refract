// What lies *under* a coat (coats.js) that is smaller than the usual stand-in, which would stick out beside it: a block state the pack draws nothing for, or
// another of the client's own that the coat hides. The client gets it in place of the stand-in for as long as the coat is there (engine/steps/s777_778/laid.calx),
// so that farther off it has the stand-in as before. The player bumps into it, aims at it and digs it, so it is no worse at any of these than the stand-in is.
import { idle, strays } from './carriers.js'
import { DISPLAYS, covers, seen } from './coats.js'
import { blocks, statesOf } from './data.js'
import { apart, atRest, missed } from './facts.js'
import { apartBy, meanOf } from './far.js'
import { resolve } from './files.js'
import { opened, posts } from './match.js'
import { FLAT, partsOfLine, PARTS } from './old.js'
import { partsOf } from './states.js'
import { looked } from './wanted.js'

// The kinds of carrier to draw as nothing, by class, and the picture of what flies about when one breaks: of what most often lies on it. From 1.13 on a game doesn't draw the ground
// under a low slab, and a campfire leaves a narrow strip of that open. There the slab has a `floor`, as dark as the coal.
// `until` is the last protocol with a use for it: from 1.19.4 on plants are on states of their own, and nothing would lie over a sapling.
const EMPTY = [
  { of: 'SaplingBlock', bits: 'block/moss_block', until: 761 },
  { of: 'CactusBlock', bits: 'block/terracotta', until: 761 },
  { of: 'WeightedPressurePlateBlock', bits: 'block/oak_planks' },
  { of: 'FarmBlock', bits: 'block/copper_block' },
  { of: 'ChorusFlowerBlock', bits: 'block/oak_planks' },
  { of: 'SlabBlock', type: 'bottom', bits: 'block/oak_log', floor: 'block/coal_block' },
  { of: 'SlabBlock', type: 'top', bits: 'block/moss_block' }
]

// A vine that hangs on nothing only stays where a plugin puts one. It is all there is to climb that can be empty. Up to 1.12.2 what goes as it hangs under a whole block, and
// is drawn as another line there. Later games can't aim at it. Until a game has the vines of the Nether, those are one that hangs on all four sides, so there the one that has a ceiling too is lent. A real one of
// those goes without the ceiling, except up close on 1.13 to 1.13.2 where it keeps its state and gets a coat of its own.
const SIDES = ['north', 'east', 'south', 'west']
function lentVine (states, newest, protocol) {
  const vine = (sides, up) => states.find(s => s && s.block === 'vine' && [...SIDES, 'up'].every(side => s.props[side] === String(side === 'up' ? up : sides)))
  const lent = (carrier, more, restore = false) => [{ carrier: { ...carrier, as: newest(carrier.id), ...more }, bits: 'block/weeping_vines_plant', restore }]
  const loose = vine(false, false)
  if (loose?.line) {
    // A plugin can set the bare vine. 26.4 draws the four sides and the top. Farther off the four sides
    // keep the same outline. A single side would only take a click at that edge.
    const sides = vine(true, false)
    return lent(loose, { by: 'vine', ids: [loose.id], twins: new Map(), farAs: newest(sides.id) }, true)
  }
  const [full, open] = states.some(s => s?.block === 'weeping_vines') ? [] : [vine(true, true), vine(true, false)]
  if (!full || !open || full.line !== undefined) return []
  const restore = protocol >= FLAT && protocol < 477
  return lent(full, { to: open.id, turns: restore }, restore)
}

// A stalk of bamboo that has grown out looks as one that still grows, and a real one goes as that. It is a post that the game puts off its place by where in the world it is, as it does with dripstone, and
// up to 1.16.5 that is what goes over one, and over the sulfur spike. With large leaves it is aimed at as something wider.
function lentStalks (states, newest) {
  if (states.some(s => s?.block === 'pointed_dripstone')) return []
  return ['none', 'large'].flatMap(leaves => {
    const [grows, grown] = ['0', '1'].map(stage => states.find(s => s?.block === 'bamboo' && s.props.age === '0' && s.props.leaves === leaves && s.props.stage === stage))
    return grown ? [{ carrier: { ...grown, as: newest(grown.id), to: grows.id }, bits: 'block/dripstone_block' }] : []
  })
}

const ICE = 'block/icicle_side'

// A rod that hangs down and was just struck, for what is as thin as an icicle. It is as one that wasn't but for the white it is drawn in for eight ticks (`LightningRodBlock.onLightningStrike`, 1.21.8 jar), and is
// shown as that. There are rods from 1.17 on, and from 1.21.9 on some with wax to lend: icicles go on those.
function struckRod (states, newest) {
  if (states.some(s => s?.block === 'waxed_lightning_rod')) return []
  const rod = (powered, wet) => states.find(s => s?.block === 'lightning_rod' && s.props.facing === 'down' && s.props.powered === powered && s.wet === wet)
  return [false, true].flatMap(wet => {
    const [struck, idle] = [rod('true', wet), rod('false', wet)]
    return struck ? [{ carrier: { ...struck, to: idle.id, as: newest(struck.id), by: 'struck rod' }, bits: ICE }] : []
  })
}

/**
 * An open trapdoor of iron for each way a shelf can face, dry and in water. It has the form of the open one of wood that lies under a shelf, and the game leaves a click on it alone
 * from 1.11 on. Before then even one of iron takes the click (the first return in the client jars, apg and apv through 1.10.2, ark in 1.11).
 * A shelf takes one at its front only, so the engine puts this one there while the player looks at another side
 * (engine/steps/s777_778/aside.calx). An open one is the same whether it hangs from above or from below, so a real one from above goes as one from below.
 */
function lentIron (states, newest, protocol) {
  if (protocol < 315 || states.some(s => s?.facts.class === 'ShelfBlock')) return []
  const open = half => states.filter(s => s?.block === 'iron_trapdoor' && s.props.open === 'true' && s.props.powered === 'false' && s.props.half === half)
  const below = open('bottom')
  return open('top').flatMap(s => {
    const twin = below.find(b => b.props.facing === s.props.facing && b.wet === s.wet && b.is.key === s.is.key)
    if (!twin) return []
    const back = s.line ? { ids: [s.id], twins: new Map([[s.id, twin.id]]) } : { to: twin.id }
    return [{ carrier: { ...s, ...back, as: newest(s.id), by: 'iron' }, bits: 'block/oak_planks', of: /^$/, same: true, aside: true }]
  })
}

/**
 * Two plants of chorus for the middle and the thin piece of an icicle, on 1.17 to 1.21.8: one with an arm up and no other, which is as wide as the middle piece and has a gap of three pixels below it, and one with no arm at all,
 * which is a pixel wider than the thin piece on each side. The game itself makes neither, nor do `/setblock` and `/fill`, as a plant stays only on another or on end stone and has an arm to that (`ChorusPlantBlock.canSurvive`
 * and `updateShape`, 26.4.1 jar). But a plugin that sets the block as it comes leaves one with no arm, and one with an arm up at the foot of a column (*seen*, run 53020371788). So near the player a real one keeps its value and has
 * a coat of its own, and farther off it goes as one that has a stalk below. Where the piece beside it breaks it takes the arm in. The tip stays on its rod: no click would go past the plant, but a player would bump into two
 * pixels more on each side.
 */
function lentStumps (states, newest) {
  const plant = (...sides) => states.find(s => s?.block === 'chorus_plant' && [...SIDES, 'up', 'down'].every(side => s.props[side] === String(sides.includes(side))))
  return [['middle', ['up']], ['frustum', []]].flatMap(([piece, sides]) => {
    const [stump, stalk] = [plant(...sides), plant(...sides, 'down')]
    return stump && stalk ? [{ carrier: { ...stump, to: stalk.id, as: newest(stump.id), by: 'stump', turns: true }, bits: ICE, of: /^icicle$/, piece, restore: true }] : []
  })
}

/**
 * What lies over the skull of a wither skeleton, which is as dark. A heavy core has its very form, and a dried ghast is a pixel wider on each side and two higher, where a cactus is two wider and five higher. The game draws a
 * skull by code, so the coat has to lie over it (`OVER_SKULL` in coats.js), and it shows no cracks. A dried ghast has none to show, as it breaks at the first hit.
 *
 * No skull stands in water. A dried ghast is put there to wake up, so in water (`dry`) it lies over something that has water around it, though that is larger. From 1.20.2 on one knows of a signal, and looks the same with it. So there that is lent, another `rotation` of it to each, a real one goes as one without, and what flies off it is the
 * block's own.
 */
const SKULLS = [
  { of: /^heavy_core$/, rotation: '0', bits: 'block/heavy_core' },
  { of: /^dried_ghast$/, rotation: '4', bits: 'block/dried_ghast_hydration_0_north', dry: true }
]
const onSkull = ({ of, dry }, block, look) => of.test(block.name) && !(dry && look.wet)
const skullOf = (states, rotation, powered) => states.find(s => s?.block === 'wither_skeleton_skull' && s.props.rotation === rotation && s.props.powered === powered)
function lentSkulls (states, newest) {
  return SKULLS.flatMap(({ of, rotation, bits, dry }) => {
    const [lit, unlit] = ['true', 'false'].map(powered => skullOf(states, rotation, powered))
    return lit && !states.some(s => of.test(s?.block)) ? [{ carrier: { ...lit, to: unlit.id, as: newest(lit.id), by: 'skull' }, bits, of, dry, skull: true }] : []
  })
}

/** Which of the blocks `shown` on carriers go over a skull instead, by name. Only a display hides it. */
export const overSkulls = (shown, protocol) => protocol < DISPLAYS ? [] : shown.map(s => s.block.name).filter(name => SKULLS.some(({ of }) => of.test(name)))

/**
 * What stands alone, and is lent although a real one can be in a world, for the games that have nothing else as thin to lend: up to 1.16.5 there is no lightning rod. The pack draws nothing for it.
 * A real one goes as the `like` it that looks most like it, and has a coat of its own over the lent one (`owners`), so it looks as ever while the player is near. The kinds are those one meets least alone, and
 * those of spikes stand in water.
 *
 * It lies under the block `of`, whatever `beneath` would say. The stand-in of a spike is a wall that stands alone already, so the player bumps into it, aims at it and digs it as before. That of a chain that hangs
 * is iron bars that stand alone up to 1.15.2 (`sent_as` in engine/textures/alike.calx), which have the body of a pane that does, and on 1.16 and 1.16.1 an iron one. A chain that lies has a beam under it (`lentBeams`),
 * but for one in water, which has the pane.
 *
 * Such a game joins it to what the player puts down beside it, by itself, and the engine has it sent again then (`turns`).
 *
 * 1.13 has two kinds of wall. So there all spikes share the one, and what flies off it is right for `its` alone.
 */
const ALONE = [
  { of: /^(icicle|pointed_dripstone|sulfur_spike)$/, its: /^pointed_dripstone$/, block: 'mossy_cobblestone_wall', like: 'cobblestone_wall', bits: 'block/dripstone_block', from: 393, until: 404 },
  { of: /^icicle$/, block: 'red_nether_brick_wall', like: 'nether_brick_wall', bits: ICE, from: 477, until: 754 },
  { of: /^pointed_dripstone$/, wet: true, block: 'end_stone_brick_wall', like: 'sandstone_wall', bits: 'block/dripstone_block', from: 477, until: 754 },
  { of: /^sulfur_spike$/, wet: true, block: 'red_sandstone_wall', like: 'granite_wall', bits: 'block/sulfur', from: 477, until: 754 },
  { of: /^iron_chain$/, block: 'brown_stained_glass_pane', like: 'gray_stained_glass_pane', bits: 'block/iron_chain', from: 393, until: 578 },
  { of: /copper_chain$/, block: 'magenta_stained_glass_pane', like: 'purple_stained_glass_pane', bits: 'block/copper_chain', from: 393, until: 736 }
]
function lentAlone (states, newest, protocol) {
  const alone = (name, wet) => states.find(s => s?.block === name && !!s.wet === wet && s.props.up !== 'false' && SIDES.every(side => /^(false|none)$/.test(s.props[side])))
  return ALONE.filter(({ from, until }) => protocol >= from && protocol <= until).flatMap(({ of, its, block, like, bits, wet: only }) => [false, true].filter(wet => only === undefined || wet === only).flatMap(wet => {
    const [own, twin] = [block, like].map(name => alone(name, wet))
    return own && twin ? [{ carrier: { ...own, to: twin.id, as: newest(own.id), by: 'alone', turns: true }, bits, of, its }] : []
  }))
}

/**
 * An anvil that is about to break, for a grindstone, which goes as an anvil that lies the same way and which the player can walk into, aim at and click as before. An anvil that is turned half round has the same body
 * and nearly the same looks, so of the four ways one is lent for each of the two it can lie in. A real one of those goes as the one turned round, and has a coat of its own.
 */
const GRINDSTONE = /^grindstone$/
function lentAnvils (states, newest) {
  if (states.some(s => s?.block === 'grindstone')) return []
  const anvil = facing => states.find(s => s?.block === 'damaged_anvil' && s.props.facing === facing)
  return [['north', 'south'], ['west', 'east']].flatMap(ways => {
    const [own, twin] = ways.map(anvil)
    return own && twin ? [{ carrier: { ...own, to: twin.id, as: newest(own.id), by: 'anvil' }, bits: 'block/grindstone_side', of: GRINDSTONE, ways }] : []
  })
}

/**
 * A plant of chorus with an arm to each side and none up or down, for a chain that lies, up to 1.16.1: the games from 1.16.2 on have such a chain. It is as long, and 3.5 pixels thicker on each side. None grows like
 * that, as one that has air below it goes on upward (`ChorusFlowerBlock.randomTick`, 1.16.1 jar). A real one that a command put there goes as one with a stalk below. It takes its arms in when the player puts something
 * down at its ends, as nothing there is chorus, and is sent again then. On 1.13 to 1.13.2 the plant keeps its own shape up close.
 */
const LAST_BEAM = 736
function lentBeams (states, newest, protocol) {
  if (protocol < FLAT || protocol > LAST_BEAM) return []
  const plant = sides => states.find(s => s?.block === 'chorus_plant' && [...SIDES, 'up', 'down'].every(side => s.props[side] === String(sides.includes(side))))
  return [['x', ['east', 'west']], ['z', ['north', 'south']]].flatMap(([axis, sides]) => {
    const [beam, stalk] = [plant(sides), plant([...sides, 'down'])]
    return beam && stalk ? [{ carrier: { ...beam, to: stalk.id, as: newest(beam.id), by: 'beam', turns: true }, bits: 'block/iron_chain', of: /chain$/, axis, restore: protocol < 477 }] : []
  })
}

/**
 * What up to 1.12.2 is lent for some blocks by their names. Those games work out what a block is joined to by themselves, from what is beside it: a wall, a fence and a pane reach for any whole block, and a plant of chorus
 * for the next one. So each way it can be joined has to be drawn as nothing, for a real one too.
 *
 * - **The wall of mossy cobblestone**, for spikes. A real one goes as a wall of cobblestone, which joins the same, and near the player it has a coat of its own (`whole`). The spikes go as such a wall
 *   already, so the player bumps into them, aims at them and digs them as before. An old cactus joins nothing, but in these games a thing that falls beside one is gone from
 *   sight (`EntityItem.attackEntityFrom`, 1.12.2 jar), and a spike that was dug up falls beside others.
 * - **The pane of brown glass**, for chains, in the same way, and a real one goes as one of gray glass. Chains go as iron bars, whose post is as thin and as high as that of a pane, and which reach for the same blocks. A wall
 *   under them would be 8 pixels wide and too high to jump onto. What is as thin and joins nothing is a rod of the End, which shines, and each of its states is a real one's.
 * - **A plant of chorus that stands alone**, for a conduit. It joins only its own kind and end stone, and its body is 10 pixels wide on all sides, in the middle of the block, 2 more than a conduit's on each side. None is in a
 *   world alone, as the server takes away one that nothing holds (`BlockChorusPlant.canSurviveAt`), and what a command put there has a coat of its own. For one in water too, since those games have no water in a block.
 * - **A tripwire with a signal**, for soul fire. It has no body, and a frame as flat as that of fire. With the signal it looks as without, so a real one goes as that.
 *   A fire throws no bits when it goes (`noTerrainParticles` in `Blocks`, 26.4.1 jar), so its picture for them has nothing in it.
 * - **Two levers that are switched on**, on the floor and under a ceiling, for the buttons that lie the other way than those games know. A button lent would be there again at a click, as the game switches that by itself. It
 *   doesn't with a lever (`BlockLever.onBlockActivated`, `BlockButton.onBlockActivated`, 1.12.2 jar). A real one of those has a coat of its own, and farther off it looks switched off.
 *   One that faces east goes as one that faces west, as these games know no other, and a lever leans to the one side when it is on and to the other when it isn't. So under that coat it is drawn as one that faces west too, or it
 *   would look the same on and off.
 */
const WIRE = ['disarmed=false,powered=false', 'disarmed=false,powered=true', 'disarmed=true,powered=false', 'disarmed=true,powered=true']
function lentOld (states, newest, protocol) {
  if (protocol < PARTS || protocol >= FLAT) return []
  const none = Object.fromEntries([...SIDES, 'up', 'down'].map(side => [side, 'false']))
  const of = (name, props) => states.find(s => s?.block === name && s.line && Object.entries(props).every(([key, v]) => s.props[key] === v))
  // `one` looks as `like` does, and a real one goes as that. `ids` and `twins` are by the numbers these games have.
  const lend = (one, like, by, more) => one && like && { ...one, as: newest(one.id), by, ids: [one.id], twins: new Map([[one.id, like.id]]), ...more }
  const [mossy, plain, brown, gray] = ['mossy_cobblestone_wall', 'cobblestone_wall', 'brown_stained_glass_pane', 'gray_stained_glass_pane'].map(name => of(name, {}))
  const plant = of('chorus_plant', none)
  const [wire, calm] = ['true', 'false'].map(powered => of('tripwire', { attached: 'true', disarmed: 'false', powered }))
  const wires = Array.from({ length: 16 }, (_, n) => `tripwire#attached=true,${['east', 'north', 'south', 'west'].map((side, i) => `${side}=${!!(n >> i & 1)}`).join()}?${WIRE[1]}`)
  const levers = ['floor', 'ceiling'].map(face => ['true', 'false'].map(powered => states.find(s => s?.block === 'lever' && s.props.face === face && /up_x|down_x/.test(s.line) && s.props.powered === powered)))
  return [
    { carrier: lend(mossy, plain, 'wall', { lines: null }), bits: 'block/dripstone_block', of: /^(icicle|pointed_dripstone|sulfur_spike)$/, its: /^pointed_dripstone$/, whole: true, wets: true },
    { carrier: lend(brown, gray, 'pane', { lines: null }), bits: 'block/iron_chain', of: /chain$/, its: /^iron_chain$/, whole: true, wets: true },
    { carrier: plant && { ...plant, as: statesOf('chorus_plant', none)[0][0], by: 'alone', ids: [], twins: new Map() }, bits: 'block/conduit', of: /^conduit$/, wets: true },
    { carrier: lend(wire, calm, 'wire', { line: wires[0], lines: wires, every: WIRE }), bits: 'block/redstone_dust_overlay', of: /^soul_fire$/, same: true },
    ...levers.map(([on, off]) => ({ carrier: lend(on, off, 'lever', on && { reals: ['west', 'east'].map(facing => statesOf('lever', { face: on.props.face, facing, powered: 'true' })[0][0]) }), bits: 'block/oak_planks', of: /_button$/, its: /^$/, face: on?.props.face, ways: ['east', 'west'] }))
  ].filter(e => e.carrier)
}

// Whether it is one whose real ones need a coat.
const isAlone = e => e.restore || (e.of && !e.axis && !e.skull && !e.same)

// 1.16 and 1.16.1 have a chain of iron that hangs, and none that lies.
const ONLY_HANGS = [735, 736]

/** The chain of iron that lies, for the games that show it as one that hangs, as `left` of blocks.js has those that need a coat. */
export function lain (jar, facts, protocol) {
  if (!ONLY_HANGS.includes(protocol)) return []
  const block = looked(jar, blocks.get('iron_chain'), facts, idle)
  return block.looks.filter(({ props, wet }) => props.axis !== 'y' && !wet).map(look => ({ block: { ...block, looks: [look] } }))
}

/** The real blocks of which one that stands alone is lent, each with that state and no other, as `left` of blocks.js has those that need a coat. `empty` is what `setAside` gave. */
export function owners (empty, jar, facts) {
  return empty.filter(isAlone).map(({ carrier, whole }) => {
    const block = looked(jar, blocks.get(carrier.block), facts, idle)
    if (whole) return { block }
    // Those that come down to the same state are all drawn as the first.
    const states = realsOf(carrier)
    const [first] = states.map(state => block.looks.find(l => l.states.includes(state)))
    return { block: { ...block, looks: [{ ...first, states }] } }
  })
}

// The states of the newest game that a real one has which goes as the lent one.
const realsOf = carrier => carrier.reals ?? [carrier.as]

/** What lies under the coat of such a real one: the lent one itself, as it isn't drawn. Null for any other look. */
export function under (empty, block, look) {
  const one = empty.find(e => isAlone(e) && e.carrier.block === block.name && (e.whole || look.states.some(state => realsOf(e.carrier).includes(state))))
  // This state already draws mud. Cover it with snow where there really are eight layers.
  if (one?.carrier.by === 'snow') return { as: one.carrier.as }
  return one ? { as: one.carrier.as, carrier: one.carrier, bits: one.bits } : null
}

/**
 * Takes one carrier of each kind in EMPTY out of `spare`: { spare, empty: [{ carrier, bits }] }. `states` are all of the client's, and `newest` gives the newest game's state that comes down to one. Up to 1.12.2 there are so few that otherwise none would be left. As
 * a carrier an empty sapling shows one block, and under coats it does so for a hundred. Of what can stand in water it takes a dry one and a wet one. What `protocol` has no use for stays in `spare`.
 */
export function setAside (spare, states = [], newest = () => undefined, protocol = 0) {
  const empty = EMPTY.flatMap(({ of, type, until, ...how }) => protocol > until ? [] : [false, true].flatMap(wet => {
    const carrier = spare.find(c => c.facts.class === of && !!c.wet === wet && !c.is.solid && !c.only && (!type || c.props.type === type))
    return carrier ? [{ carrier, ...how }] : []
  }))
  // Eight layers of snow stop the feet two pixels below the top and take a click at the top, just like mud.
  // A real pile keeps its eighth layer under a coat of its own. A neighbor change can take unsupported snow away.
  if (protocol >= PARTS && protocol < 477) {
    const full = states.find(s => s?.block === 'snow' && s.props.layers === '8')
    const pile = states.find(s => s?.block === 'snow_block')
    if (full && pile) {
      const back = protocol < FLAT ? { ids: [full.id], twins: new Map([[full.id, pile.id]]) } : { to: pile.id }
      empty.push({ carrier: { ...full, ...back, as: newest(full.id), by: 'snow', turns: true }, of: /^mud$/ })
    }
  }
  const iron = lentIron(states, newest, protocol)
  // One with a signal is spare too, and what a real one of those goes as is lent now.
  for (const { carrier } of iron) for (const c of spare) if (c.to === carrier.id) c.to = carrier.to
  return { spare: spare.filter(c => !empty.some(e => e.carrier === c)), empty: [...empty, ...iron, ...lentVine(states, newest, protocol), ...lentStalks(states, newest), ...struckRod(states, newest), ...protocol >= 755 ? lentStumps(states, newest) : [], ...lentSkulls(states, newest), ...lentBeams(states, newest, protocol), ...lentAnvils(states, newest), ...lentAlone(states, newest, protocol), ...lentOld(states, newest, protocol)] }
}

// A player steps onto what is this high without a jump. So where the block is no higher than that and stands on the ground, one that is wider stops nobody either. The server puts back who walks into
// what the client has nothing for, which is worse.
const STEP = 0.6 * 16

/**
 * So many sixteenths of a block may one of the client's own end before what lies over it: a large bud of amethyst before a crystal of ice, beside which a cluster would stick out.
 * The server is told that the player stands on top of the crystal (engine/steps/s777_778/obstacles.calx).
 */
const SHORT = 2

/** Whether `its` is one box as `real` is, on the same side of the block and as wide, and ends at most so much before it. So does a cactus under a decorated pot, which is a dot lower. */
function shorter ([real, ...more], [its, ...rest]) {
  if (!real || !its || more.length || rest.length) return false
  const apart = real.map((n, i) => Math.abs(n - its[i])).filter(n => n > 1e-6)
  return apart.length === 1 && apart[0] <= SHORT
}

const climbs = ({ class: name }) => /Ladder|Vine|Scaffolding/.test(name)

// What the client takes a click on for its own, by class. On anything else it puts down the block it holds, which is gone again when the server has opened the gate.
const CLICKED = new RegExp(['Button', 'Door', 'Gate', 'Lever', 'Chest', 'CraftingTable', 'Furnace', 'Anvil', '^BedBlock', 'Repeater', 'Comparator', 'Daylight', 'NoteBlock',
  'Jukebox', 'Cake', 'Hopper', 'Dispenser', 'Dropper', 'Beacon', 'EnchantmentTable', 'BrewingStand', 'Cauldron', 'DragonEgg', 'FlowerPot', 'ShulkerBox', 'Grindstone',
  'Stonecutter', 'Loom', 'Lectern', 'Barrel', 'BellBlock', 'Smithing', 'Cartography', 'Crafter', 'Shelf', 'Composter', 'RespawnAnchor'].join('|'))
const clicks = ({ class: name }) => CLICKED.test(name)

// How much of what lies under a coat, of all its dots, may show in the holes of that. The stand-in may more (`covers`), as it is what the block was before.
export const SHOWS = 0.03

/** From 1.15 on the game lays the cracks on a side by where that is. Before, it goes by the dots the side has of its picture, and these have a single one, with nothing in it. */
const DECALS = 573

const boxesOf = is => is.outline.map(box => JSON.stringify({ from: box.slice(0, 3), to: box.slice(3) }))

/** How much of the ground may show beside a coat, of 256 dots, over a state that has a floor drawn. */
const STRIP = 48
// The same for a coat, from straight above: where it has nothing that looks up.
const ground = ({ spots }) => 256 - new Set(spots.filter(({ at, side, lean }) => side === 1 && !lean && at.every(n => n >= 0 && n <= 16)).map(({ at: [x, , z] }) => Math.floor(x) * 16 + Math.floor(z))).size

/**
 * What may lie on something darker than its stand-in. Nothing a player can look into gives light, and lava in a cauldron goes as a burning furnace. Nothing as low as a candle does either, and three or four
 * would need a torch beside them. The client gets the light of the server once more when it's told of what lies there (engine/steps/s777_778/lights.calx).
 */
const MAY_DIM = /^lava_cauldron$|(^|_)candle$/

/** Up to this hard, a block may lie under its coat as one that breaks at a touch. The server digs on at such a one by itself (engine/dig_speed.calx), which takes a hand 0.75 s for this. */
const QUICK = 0.5

/** Which of `names` each goes with, at most `most` of them in all, so that their colors differ as little as can be: name to name. Nothing if there is none. */
export function sharing (names, most, colorOf) {
  const apart = names.map(a => names.map(b => apartBy(colorOf(a), colorOf(b))))
  const some = (n, from) => n ? names.slice(from).flatMap((_, i) => some(n - 1, from + i + 1).map(rest => [from + i, ...rest])) : [[]]
  const near = (i, those) => those.reduce((a, b) => apart[i][b] < apart[i][a] ? b : a)
  const off = those => names.reduce((sum, _, i) => sum + apart[i][near(i, those)], 0)
  if (!most || !names.length) return new Map()
  const best = some(Math.min(most, names.length), 0).map(those => [off(those), those]).reduce((a, b) => b[0] < a[0] ? b : a)[1]
  return new Map(names.map((name, i) => [name, names[near(i, best)]]))
}

/**
 * Finds what lies under the coat of a look: a function of the block, its look and what the coat shows (`seen` in coats.js) that gives { as }, the state of the newest game
 * that comes down to it, with { carrier, bits, floor, cracks } if it is drawn as nothing, and `own` if what flies off it is the block's. Null if there is nothing fit, and {} where the stand-in is water, which hides nothing.
 * `chosen` is what blocks.js chose and `down` the mapping to the version.
 *
 * What is lent for a block by its name (`ALONE`) is `meant` for it, however it acts.
 *
 * With `open` it is for a chest whose lid is up, as the stand-in's own would show beside that: one drawn as nothing, the nearest there is in form. That is there for a moment only, so it may be worse than
 * the stand-in to bump into, and needn't take a click for its own.
 *
 * With `twin`, which is what the client has for the look so far, only one of its own will do that is just as the block is to bump into and to aim at. If none of `twin` is as the block is to bump into, one that is will
 * do that is nearer than those to aim at too, and that most clicks don't go past: a carpet of moss under a pale one with one low side.
 */
export function beneath ({ newest, client, chosen, protocol, down }) {
  const { states, empty } = chosen
  const reach = new Map(down.map((id, i) => [id, i]).reverse())
  const lent = new Set([...chosen.spare, ...empty.map(e => e.carrier)].map(c => c.line ?? c.id))
  const parts = s => {
    if (protocol < FLAT) return !s.placed ? s.line && partsOfLine(client, s.line) : s.block === 'flower_pot' ? partsOfLine(client, 'flower_pot#contents=empty') : null
    const file = `blockstates/${s.block}.json`
    return client.has(file) ? partsOf(client.json(file), s.props) : null
  }
  // One of each kind is enough, as the others are the same to a player. Up to 1.12.2 a pot is told what is in it apart from its state, and an empty one that nothing is.
  const kinds = new Map()
  const add = (s, rest) => {
    const key = [rest.carrier ? '' : s.line ?? JSON.stringify([s.block, s.props]), s.is.key, s.wet, s.facts.class].join('|')
    if (!kinds.has(key)) kinds.set(key, { s, one: rest })
  }
  for (const { carrier, of, axis, ...how } of empty) if (!of) add(carrier, { as: carrier.as ?? reach.get(carrier.id), carrier, ...how, ...!(carrier.is.hides) && { floor: undefined } })
  if (protocol >= FLAT) for (const c of chosen.free) if (!c.only && !c.is.solid) add(c, { as: reach.get(c.id), carrier: c, bits: 'block/oak_planks' })
  for (const s of states) if (s && !s.is.solid && !s.is.moved && !strays(s.facts, protocol, true) && !lent.has(s.line ?? s.id) && reach.has(s.id)) add(s, { as: reach.get(s.id) })
  const all = [...kinds.values()]
  const drawn = new Map()
  const formOf = s => {
    if (!drawn.has(s)) { const its = parts(s); drawn.set(s, its?.length ? seen(client, its)?.form : null) }
    return drawn.get(s)
  }
  // A shelf goes as an open trapdoor of its wood. A click shuts that in the player's own game, until the server has said what is there, and it would lie at the shelf's feet for that moment. So the shelf
  // gets one that is lent, open and shut, and neither is drawn. An open one is the same whether it hangs from above or from below. It has to sound like the usual one, and each shelf has its own, for what
  // flies off it. With too few of them the shelves share, each with one whose planks look like its own (`sharing`). Both states have the shelf's boxes, for its cracks.
  const planks = shelf => `block/${shelf.replace('_shelf', '_planks')}`
  const lentTo = new Map()
  const lending = ({ class: kind, sound }) => {
    if (lentTo.has(sound)) return lentTo.get(sound)
    const pairs = Map.groupBy(chosen.free.filter(c => c.facts.class === kind && c.facts.sound === sound && reach.has(c.id)), ({ block, props }) => [block, props.half, props.powered].join())
    const names = chosen.left.filter(({ block }) => block.facts.class === 'ShelfBlock' && states[down[block.looks[0].states[0]]].facts.sound === sound).map(({ block }) => block.name)
    // Four sides, dry and wet, open and shut.
    const all = [...pairs.values()].filter(those => those.length === 16)
    const its = sharing(names, all.length, name => meanOf(newest, planks(name)))
    const own = [...new Set(its.values())]
    lentTo.set(sound, new Map([...its].map(([name, like]) => [name, { those: all[own.indexOf(like)], bits: planks(like), own: like === name }])))
    return lentTo.get(sound)
  }
  const boxed = new Map()
  const swinging = (shelf, now, real) => {
    const { those, bits, own } = lending(now.facts).get(shelf) ?? {}
    if (!those) return null
    const [carrier, shut] = ['true', 'false'].map(open => those.find(({ props }) => props.open === open && props.facing === now.props.facing && props.waterlogged === now.props.waterlogged))
    if (protocol < DECALS) return { as: reach.get(carrier.id), carrier, shut, bits, own }
    const cracks = boxesOf(real)
    const key = [bits, ...cracks].join()
    if (!boxed.has(key)) boxed.set(key, cracks)
    return { as: reach.get(carrier.id), carrier, shut, bits, own, cracks: boxed.get(key) }
  }
  const lineOf = c => c.line ?? c.id
  // Another of the client's own that is as `s` is and `fits`, for what has to be drawn or to break in a way of its own.
  const given = []
  const another = (s, fits) => chosen.free.find(c => fits(c) && !c.only && c.wet === s.wet && c.is.key === s.is.key && ![s, ...given].some(g => lineOf(g) === lineOf(c)))
  // The game draws the cracks of a block that is dug on the sides of its model, and what is drawn as nothing has none. So a golem statue lies over one that has the statue's own boxes, which nobody sees. That takes a
  // state for each way it stands. Two that differ in no more than the nose share one, and the nose stays whole. What has too few states of a kind left goes on without cracks.
  const statues = []
  const cracking = (look, s, one) => {
    const boxes = look.parts.flatMap(p => resolve(newest, p.model).elements).map(({ from, to, rotation }) => JSON.stringify({ from, to, rotation }))
    const same = statues.find(g => g.kind === s.block && boxes.filter(b => !g.under.cracks.includes(b)).length < 2)
    if (same) {
      same.under.cracks = same.under.cracks.filter(b => boxes.includes(b))
      return same.under
    }
    const carrier = another(s, c => c.block === s.block)
    if (!carrier) return one
    given.push(carrier)
    const under = { as: reach.get(carrier.id), carrier, bits: 'block/copper_block', own: !carrier.facts.tinted, cracks: boxes }
    statues.push({ kind: s.block, under })
    return under
  }
  // What flies off a block that breaks is of the picture of what lies there. Most of what is lent has that of planks, and an icicle is ice. A game colors what flies off most leaves, whatever the picture is
  // (`TerrainParticle`, 1.19.4 and 1.21.8 jars), so ice over those was green. Those of an azalea have no color, and unlike a cherry's they let no petals fall.
  const icy = new Map()
  const iced = (s, one) => one.bits === ICE ? s : icy.get(s) ?? another(s, c => !c.facts.tinted && c.facts.class === s.facts.class && c.facts.sound === s.facts.sound) ?? (/LeavesBlock$/.test(s.facts.class) ? another(s, c => /azalea_leaves$/.test(c.block)) : undefined)
  const freezing = (s, one) => {
    const carrier = iced(s, one)
    if (carrier === s) return { ...one, own: true }
    if (!icy.has(s)) given.push(carrier)
    icy.set(s, carrier)
    return { as: reach.get(carrier.id), carrier, bits: ICE, own: true }
  }
  return (block, look, coat, open = false, twin = null) => {
    const real = look.is
    // The slab fits the crown. The sides of a full block catch even a click past the stem.
    if (protocol >= PARTS && protocol < 477 && (block.name === 'azalea' || block.name === 'flowering_azalea')) {
      const top = empty.find(({ carrier: c }) => c.block === 'petrified_oak_slab' && !c.wet && c.props.type === 'top')
      if (top) return { ...top, as: reach.get(top.carrier.id), meant: true }
    }
    const meant = empty.find(one => one.of?.test(block.name) && (one.skull ? onSkull(one, block, look) : one.ways || one.wets || !!one.carrier.wet === !!look.wet) && (!one.axis || look.props.axis === one.axis) && (!one.face || look.props.face === one.face) && (!one.piece || look.props.thickness === one.piece) && (!one.ways || one.ways.includes(look.props.facing)))
    if (meant) return { as: meant.carrier.as, carrier: meant.carrier, bits: meant.bits, own: !meant.its || meant.its.test(block.name), meant: true, ...meant.skull && { skull: true } }
    const skull = SKULLS.some(one => onSkull(one, block, look)) && skullOf(states, '0')
    if (skull) return { as: reach.get(skull.id), skull: true }
    const nows = [...new Set(look.states.map(id => states[down[id]]))]
    if (block.facts.class === 'ShelfBlock' && nows.length === 1 && nows[0].props.open === 'true') return swinging(block.name, nows[0], real)
    if (nows.every(s => s.block === 'water')) return look.wet ? {} : null
    const before = nows.map(s => ({ s, bump: apart(real.collision, s.is.collision), past: missed(atRest(real), atRest(s.is)) }))
    const than = pick => Math.min(...before.map(pick))
    const [free, more, aside, dimmer] = [than(b => b.bump[0]), than(b => b.bump[1]), than(b => b.past), than(b => Math.abs(b.s.is.light - real.light))]
    const worse = (one, other) => one > other + 1e-6
    const far = (one, other) => apart(one, other).reduce((a, b) => a + b)
    const right = twin?.some(is => !worse(far(real.collision, is.collision), 0))
    const aim = right ? 0 : Math.min(...(twin ?? []).map(is => far(real.outline, is.outline)))
    let best = null
    for (const { s, one } of all) {
      const { is, facts } = s
      if (twin && (one.carrier || s.wet !== look.wet || worse(far(real.collision, is.collision), 0) || worse(far(real.outline, is.outline), aim) || missed(atRest(real), atRest(is)) > 0.5)) continue
      if (open && (!one.carrier || s.wet !== look.wet)) continue
      // What the game puts off its place is for what it puts off too, and may be thinner than that: it is a post.
      const off = one.carrier && is.moved
      if (off && !real.moved) continue
      const post = !one.carrier ? undefined : off ? posts(...[real, is].map(({ collision }) => atRest({ outline: collision, moved: true }))) : posts(real.collision, is.collision)
      const bump = apart(real.collision, is.collision)
      const lifts = [real, is].every(({ collision }) => collision.some(box => box[1] === 0) && collision.every(box => box[4] <= STEP))
      if (!open && ((worse(bump[0], free) && post === undefined && !shorter(real.collision, is.collision)) || (!lifts && worse(post ?? bump[1], Math.max(more, 0.05))))) continue
      const past = missed(atRest(real), atRest(is))
      if (!open && past > Math.max(0.5, aside)) continue
      if (s.wet !== look.wet && nows.some(n => s.wet !== n.wet)) continue
      if (!MAY_DIM.test(block.name) && worse(Math.abs(is.light - real.light), dimmer)) continue
      if (climbs(facts) !== climbs(block.facts) && nows.some(n => climbs(facts) !== climbs(n.facts))) continue
      if (!open && clicks(block.facts) && nows.every(n => clicks(n.facts)) && !clicks(facts)) continue
      if (one.carrier && clicks(facts) && !clicks(block.facts) && !nows.some(n => clicks(n.facts))) continue
      if (one.carrier && block.name === 'icicle' && !iced(s, one)) continue
      // Drawn as nothing, it still keeps the game from drawing what is next to it.
      if (one.carrier && opened(is, look.shape.covers, true).some(side => side !== 'down' || ground(coat.form) > (one.floor ? STRIP : 0))) continue
      if (is.hard === 0 && real.hard > QUICK && nows.every(n => n.is.hard > 0)) continue
      const slower = Math.abs(Math.log2((Math.max(is.hard, 0) + 0.1) / (Math.max(real.hard, 0) + 0.1)))
      const cost = 8 * (bump[0] * 4 + bump[1]) + 4 * Math.min(1, past + apart(atRest(real), atRest(is))[1]) + (facts.sound === block.facts.sound ? 0 : 0.5) + (climbs(facts) === climbs(block.facts) ? 0 : 2) + (one.carrier ? 0 : 1.5) +
        (clicks(facts) && !clicks(block.facts) ? 1 : 0) + slower / 4 + (is.hard === 0 && real.hard > 0 ? 1 : 0) + (is.replaced === real.replaced ? 0 : 1) + (s.wet === look.wet ? 0 : 8) + Math.abs(is.dims - real.dims) / 15
      if (best && cost >= best.cost) continue
      // One that can be seen may not stick out either.
      if (!one.carrier && !(formOf(s)?.spots.length && covers(coat.form, formOf(s), SHOWS))) continue
      best = { cost, s, one }
    }
    if (best?.one.carrier && block.name === 'icicle') return freezing(best.s, best.one)
    if (protocol >= DECALS && best?.one.carrier && look.parts?.some(p => /\/statue_/.test(p.model))) return cracking(look, best.s, best.one)
    return best?.one ?? null
  }
}

/**
 * A structure void up to 1.9.4, as blocks.js has what it shows: the tripwire with a signal, which is lent and drawn as nothing. `chosen` is what blocks.js gave. The stand-in is a string, which one sees, and air would keep
 * a player from aiming at it. Nobody bumps into either.
 */
export function undrawn ({ left, empty }) {
  const wire = empty.find(({ carrier }) => carrier.by === 'wire')
  const block = left.find(one => one.block.name === 'structure_void')?.block
  return wire && block ? [{ block, looks: block.looks.map(look => ({ look: { ...look, parts: [], bits: wire.bits }, carrier: wire.carrier, how: 'whole' })) }] : []
}

/** What of `empty` lies under a shelf of `coats` while the player looks at another side than its front, by the look it is there for: the same for all shelves that face one way. */
export function asides (coats, empty, protocol) {
  const { looks = [] } = coats.find(({ block }) => block.facts.class === 'ShelfBlock')?.block ?? {}
  return new Map(empty.filter(e => e.aside).flatMap(({ carrier, bits }) => {
    const look = looks.find(l => l.props.facing === carrier.props.facing && l.wet === carrier.wet)
    return look ? [[look, { as: carrier.as, carrier, bits, ...protocol >= DECALS && { cracks: boxesOf(look.is) } }]] : []
  }))
}

/** The empty states that lie under `coats` and those a click makes of them, as blocks.js has what it shows: each with a look that has no parts. */
export function emptied (coats) {
  const used = new Map(coats.flatMap(c => [...c.unders.values()]).filter(u => u.carrier).map(u => [u.carrier, u]))
  return [...used.values()].flatMap(({ carrier, shut, bits, floor, cracks }) => [carrier, shut].filter(Boolean).map(one => ({
    block: { name: 'air', facts: one.facts },
    looks: [{ look: { parts: [], states: [], shape: {}, props: {}, bits, floor, cracks }, carrier: one, how: 'whole' }]
  })))
}
