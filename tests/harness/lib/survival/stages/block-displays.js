// The newer blocks that keep their stand-in and have displays over it (docs/dev/LEGACY_TEXTURES.md, "Displays over a stand-in"). Nothing can
// touch a display, so all there is to see is whether it is there: over that block, all of it, and no longer than the block is.
import { HINGE, TURN } from '../../../../../tools/textures/code.js'
import { COAT_NUMBERS as FIRST, DISPLAYS, STRETCH, feet } from '../../../../../tools/textures/coats.js'
import { LID, MOST_USES, modelOf, shownOn, sideOf, stateText, turnsOf, wayOf } from '../../../../../tools/textures/shown.js'
import { below } from '../../../../../tools/textures/mappings.js'
import { turned } from '../../../../../tools/textures/states.js'
import { shapesOf } from '../../../../../tools/blocks/shapes.mjs'
import { sentAs } from '../../block-acts.js'
import { off } from '../../real-client/clicks.js'
import { at, spot } from '../context.js'
import { listen } from '../entities.js'
import { held } from './one-click.js'

/** How many there are at most: half as many armor stands as displays (`Laid.dress` in laid.calx). */
const MOST = 1024
export const most = protocol => protocol < DISPLAYS ? MOST / 2 : MOST
/** How far from the eyes the middle of a block with armor stands may be up to 1.12.2, from `FARTHER_FROM` (1.13) on, and of one with displays (laid.calx). */
const FAR = 32
/** From here on a small one comes after all others. */
export const CLOSE = 16
const FARTHER = 64
const FARTHER_FROM = 393
const HORIZON = 256
/** The same for a block, where nothing else wants what there is. A small one is shown to nobody farther off than `FAR`, and beyond `CLOSE` only with what all others leave over. */
export const farthest = (protocol, small) => small || protocol < FARTHER_FROM ? FAR : protocol < DISPLAYS ? FARTHER : HORIZON
/** What a vine that hangs has in its place up to 1.12.2: a vine on nothing, and the sapling that isn't drawn where none hangs above it, which is right under a ceiling (`below_a_ceiling` in laid.calx). */
const HANGS = /^(weeping|cave)_vines(_plant)?$/
const [LOOSE, SAPLING] = [10536, 31]
/** The place beside a block that a model is shown from. */
const BESIDE = [[0, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]
export const EYES = 1.62
/** How far the lid of a chest is shown from the middle of its block, as a display turns what it shows about its own middle: at the hinge. */
const hinged = id => turned(HINGE, { y: TURN[/facing=(\w+)/.exec(stateText(id))[1]] }).map(n => n / 16 - 0.5)
/** A coat is moved a little toward the player, and more the farther off it is: so much at most up to `FAR`, and up to 100 blocks (`RINGS` and `SLACK` in laid.calx). */
const NEAR = 0.01
const NEARER = 0.09
/** How far away the client has none of the chunks they are in. */
const AWAY = 160
/** How many blocks stand beside each other, one apart, so that none is too far to have displays. The rest stand above them. */
const WIDE = 13
const name = id => stateText(id).replace(/\[.*$/, '')

/** How far the game may put a block of 26.4 off the middle of its place, and its displays with it: one that keeps its `many` states from `first` on.
 *  The table has the box of such a one as far to the north and west as it can be, in every state. One petal or one egg lies in a corner too, but not in every state. */
function leaning (first, many) {
  const offs = new Set(shapesOf(779).slice(first, first + many).map(({ aim }) => {
    const [x, z] = aim.length === 1 ? [0, 2].map(i => 0.5 - (aim[0][i] + aim[0][i + 3]) / 32) : [0, 0]
    return x === z && x > 0 ? x : 0
  }))
  return offs.size === 1 ? [...offs][0] : 0
}

const PACKETS = /^(spawn_entity(_living)?|entity_destroy|entity_metadata|entity_equipment|rel_entity_move)$/
/** The number of the model a stack shows over a block, NaN for any other stack. */
export const numbered = value => Number(/\b141\d{5}\b/.exec(JSON.stringify(value, (_k, v) => typeof v === 'bigint' ? String(v) : v))?.[0])

/** The IDs a client before 1.14 has for the items `wears` of `shownOn`, whose wear says which model they have. Before 1.13 the tables have an item's number and its damage as one. */
export const wornBy = (protocol, wears) => wears.map(id => below(protocol, 'item')[id]).map(id => protocol < 393 ? id >> 4 : id)

/** The same as `numbered` for one of those. */
export function worn ({ item }, wears) {
  const at = wears.indexOf(item?.itemId ?? item?.blockId)
  const wear = item?.itemDamage || item?.nbtData?.value?.Damage?.value
  return at < 0 || !item.nbtData?.value?.Unbreakable?.value ? undefined : FIRST + at * MOST_USES + wear - 1
}

/** The displays the client has of ours, by their ID: { number, at }, with the middle of what each draws. `sides` has the side each model is shown from,
 *  `hinges` how far those that are a lid are from there, the client's world lies `lift` above the server's, and `wears` is for `worn`. */
function shown (packets, protocol, { sides, hinges }, lift, wears) {
  const [moved, scale, item] = protocol >= 764 ? [11, 12, 23] : [10, 11, 22]
  const all = new Map()
  const place = ({ x, y, z }) => ({ x, y: y - lift, z })
  for (const { name, data } of packets) {
    if (name.startsWith('spawn_entity')) all.set(data.entityId, place(data))
    if (name === 'entity_destroy') for (const id of data.entityIds) all.delete(id)
    const one = all.get(data.entityId)
    if (!one) continue
    if (name === 'rel_entity_move') Object.assign(one, { x: one.x + data.dX / 4096, y: one.y + data.dY / 4096, z: one.z + data.dZ / 4096 })
    if (name === 'entity_equipment') one.number = wears.length ? worn(data, wears) : numbered(data)
    if (name !== 'entity_metadata' || protocol < DISPLAYS) continue
    for (const { key, value } of data.metadata) {
      if (key === moved) one.by = [value.x, value.y, value.z]
      if (key === scale) one.high = value.y
      if (key === item) one.number = numbered(value)
    }
  }
  return [...all.values()].filter(d => d.number && (d.by || protocol < DISPLAYS)).map(d => {
    // A stand is in the place its model is shown from, as far above the floor as the model itself knows.
    const side = sides.get(d.number - FIRST)
    const by = d.by ?? BESIDE[side].map((n, i) => (i === 1 ? 0.5 - feet(protocol, side) : 0) - n)
    const hinge = hinges.get(d.number - FIRST) ?? [0, 0, 0]
    return { number: d.number, high: d.high ?? 1, at: [d.x, d.y, d.z].map((n, i) => n + by[i] - hinge[i]) }
  })
}

export default {
  name: 'block-displays',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const { coats, looks, real, wears, carriers } = shownOn(protocol)
    // On 1.8 it is whole-blocks.js.
    if (!ctx.options.packs || !coats.length || carriers.length) return 'skipped'
    const own = below(protocol)
    // Up to 1.12.2 the number of a head says that it is on the floor, and nothing else of it, and the number of a pot nothing of what is in it. The tables don't have that (`state` in engine/steps/s340_393/chunk.calx).
    const numberOf = id => {
      if (protocol >= 393) return own[id]
      const text = stateText(id)
      return /^potted_/.test(text) ? own[id] & ~15 : /_(head|skull)\[(?!.*facing)/.test(text) ? own[id] | 1 : own[id]
    }
    const goesAs = wornBy(protocol, wears)
    // Some go as another block than the mappings say, such as a sulfur spike as a sandstone wall. A stand-in that lends itself to another block is shown as a state just like it.
    const usual = new Map([...sentAs(protocol), ...looks, ...real])
    const places = {
      sides: new Map(coats.flatMap(c => c.states.flat().map(m => [c.model + modelOf(m), sideOf(m)]))),
      hinges: new Map(coats.flatMap(c => c.states.flatMap((models, i) => models.filter(m => wayOf(m) === LID).map(m => [c.model + modelOf(m), hinged(c.first + i)]))))
    }
    const flat = new Set(coats.flatMap(c => c.states.flat().filter(turnsOf).map(m => c.model + modelOf(m))))
    const heard = listen(client)
    const start = Date.now()
    const lift = client.lift ?? 0
    const now = () => shown(heard.since(start, PACKETS), protocol, places, lift, goesAs)
    // One of each kind, in the state with the most models, or one that stands: all stairs of a kind have the same.
    const ranks = ({ models }) => models.length * 2 + models.some(turnsOf)
    const kinds = [...Map.groupBy(coats, c => c.pattern).values()].flatMap(([one]) => {
      const dry = one.states.map((models, i) => ({ id: one.first + i, models, lies: one.under[i] === LOOSE && HANGS.test(name(one.first + i)) ? SAPLING : one.under[i], small: one.near[i], leans: leaning(one.first, one.states.length) })).filter(s => !/waterlogged=true/.test(stateText(s.id)))
      // What only has a coat in water isn't tried here, as the water would run over the others.
      return dry.length ? [dry.reduce((a, b) => ranks(b) > ranks(a) ? b : a)] : []
    }).sort((a, b) => b.small - a.small)
    const rows = Math.ceil(kinds.length / WIDE)
    const placed = kinds.map((kind, i) => {
      const pos = at(2 * (i % WIDE) - Math.min(WIDE, kinds.length) + 1, 1 + 2 * Math.floor(i / WIDE), 5)
      // What the game puts off the middle of its place has its displays and stands there too.
      const [dx, dz] = off(pos.x, pos.z).map(n => Math.max(-kind.leans, Math.min(kind.leans, n)))
      return { ...kind, pos, middle: [pos.x + 0.5 + dx, pos.y + 0.5, pos.z + 0.5 + dz] }
    })
    const isOver = (d, { middle }, eye) => {
      const within = eye && Math.hypot(...middle.map((n, i) => n - eye[i])) > FAR ? NEARER : NEAR
      return middle.every((n, i) => Math.abs(d.at[i] - n) < within)
    }
    // `eye` as [x, y, z]: what is shown from a side has to be there for who can see that side, and may be for who nearly can.
    const wanted = ({ models, pos: { x, y, z } }, [ex, ey, ez]) => models.map(m => ({
      model: modelOf(m),
      must: [true, ey < y, ey > y + 1, ez < z, ez > z + 1, ex < x, ex > x + 1][sideOf(m)]
    }))
    /** Those that are over nothing. */
    const stray = eye => now().filter(d => !placed.some(b => isOver(d, b, eye)))
    const over = (block, eye) => now().filter(d => isOver(d, block, eye))
    // What is as bright as what looks up lies flat in its model, and nothing else does.
    const pressed = d => d.high !== (flat.has(d.number - FIRST) ? STRETCH : 1)
    /** What is wrong with the displays over `block` for a player whose eye is at `eye`, or null. */
    const wrong = (block, eye) => {
      const there = over(block, eye).map(d => d.number - FIRST)
      if (over(block, eye).some(pressed)) return 'a display that is as high as another kind should be'
      if (!client.block(block.pos)) return there.length ? `${there.length} displays, and the client has forgotten its chunk` : null
      const away = Math.hypot(...[block.pos.x, block.pos.y, block.pos.z].map((n, i) => n + 0.5 - eye[i])) - farthest(protocol, block.small)
      if (Math.abs(away) < 1) return null
      const none = away > 0
      // What the client has under them, which is the stand-in as long as there are none.
      const state = numberOf((!none && block.lies) || (usual.get(block.id) ?? block.id))
      if (client.block(block.pos)?.state !== state) return `${client.block(block.pos)?.name} (${client.block(block.pos)?.state}) in its place, not ${state}`
      if (none) return there.length ? `${there.length} displays, and is too far off for any` : null
      const asked = wanted(block, eye)
      const least = asked.filter(w => w.must).length
      if (there.length < least || there.length > asked.length) return `${there.length} displays, not ${least}${least === asked.length ? '' : ` to ${asked.length}`}`
      if (new Set(there).size !== there.length) return `the same model twice: ${there.join(' ')}`
      return null
    }
    const check = async (what, eye) => {
      if (await ctx.until(() => placed.every(b => !wrong(b, eye)) && !stray(eye).length, 3000)) return
      for (const b of placed) if (wrong(b, eye)) ctx.problem(`${what}: ${stateText(b.id)} has ${wrong(b, eye)}`)
      const extra = stray(eye)
      if (extra.length) ctx.problem(`${what}: ${extra.length} displays are over nothing, the first at ${extra[0].at.map(n => n.toFixed(2)).join(' ')}`)
    }
    const stand = async (dx, dz, up = 0) => {
      await server.order(`tp ${ctx.username} ${8.5 + dx} ${-60 + up} ${8.5 + dz} 0 0`)
      return [8.5 + dx, -60 + up + EYES, 8.5 + dz]
    }
    try {
      const eye = await stand(0, 0)
      for (const { id, pos } of placed) {
        await server.order(`setblock ${spot(pos)} minecraft:${stateText(id)} strict`)
      }
      await check('placed', eye)
      // From below and behind other sides show.
      await server.order(`fill ${spot(at(0, 5, 9))} ${spot(at(0, 5, 9))} minecraft:glass`)
      await check('from above and behind', await stand(0, 9, 6))
      await check('back again', await stand(0, 0))

      // Dug by the player.
      const dug = placed.reduce((a, b) => Math.abs(b.pos.x - 8) < Math.abs(a.pos.x - 8) ? b : a)
      await stand(0, 3)
      await ctx.give(36, 'diamond_pickaxe')
      await client.select(0)
      await ctx.until(() => client.bot?.entity.onGround ?? true, 2000)
      if ((await held(ctx, dug.pos, client.digMs(dug.pos) + 6000)).gone == null) ctx.problem(`${name(dug.id)} was dug, and the server still has it`)
      else if (!await ctx.until(() => !over(dug).length, 1000)) ctx.problem(`${name(dug.id)} is dug, and its displays are still there`)
      placed.splice(placed.indexOf(dug), 1)

      // So far that the client forgets the chunk most of them are in. Those it still has keep their displays, but not stands. Then too far for any, and back.
      await check('100 blocks away', await stand(100, 0))
      await stand(AWAY, 0)
      if (!await ctx.until(() => !now().length, 5000)) ctx.problem(`${AWAY} blocks away there are still ${now().length} displays`)
      await check('come back', await stand(0, 0))
      // Another world has none of them. In creative until the player says they stand on the ground, or the fall there ends deadly here.
      await server.order(`gamemode creative ${ctx.username}`)
      await server.order(`execute in minecraft:the_nether run tp ${ctx.username} 8.5 200 8.5`)
      await ctx.idle(1500)
      const since = Date.now()
      await server.order(`execute in minecraft:overworld run tp ${ctx.username} 8.5 -60 8.5 0 0`)
      const anew = () => shown(heard.since(since, PACKETS), protocol, places, lift, goesAs)
      if (!await ctx.until(() => placed.every(b => anew().some(d => isOver(d, b))), 8000)) ctx.problem('back from the Nether the client wasn\'t shown all of them again')
      await ctx.until(() => client.bot?.entity.onGround ?? true, 5000)
      await ctx.idle(500)
      await server.order(`gamemode survival ${ctx.username}`)

      // Who watches as a spectator sees stands that are invisible, but for the pack, which hides them.
      if (protocol < DISPLAYS) {
        await server.order(`gamemode spectator ${ctx.username}`)
        await ctx.idle(1000)
        await check('as a spectator', [8.5, -60 + EYES, 8.5])
        await server.order(`gamemode survival ${ctx.username}`)
        await check('in survival again', await stand(0, 0))
      }

      // More than there may be: a floor of them, of which the nearest have theirs.
      const limit = most(protocol)
      const slab = coats.find(c => /_(slab|stairs)$/.test(name(c.first)))
      const floor = stateText(slab.first + slab.states.findIndex((models, i) => models.length && !/waterlogged=true/.test(stateText(slab.first + i))))
      // Above them all, so that each has its own again when the floor is gone.
      const [from, to] = [at(-24, 2 * rows + 1, -24), at(23, 2 * rows + 1, 23)].map(spot)
      await server.order(`fill ${from} ${to} minecraft:${floor}`)
      const enough = () => now().length > limit * 0.9
      // They come a few with each packet, and in an empty world there are few of those.
      await ctx.until(enough, 15000)
      await ctx.idle(1000)
      const count = now().length
      if (!enough() || count > limit) ctx.problem(`beneath 2304 of ${name(slab.first)} the client has ${count} displays, and there should be nearly ${limit}`)
      await server.order(`fill ${from} ${to} minecraft:air`)
      await ctx.until(() => !stray().length, 15000)
      await check('the floor is gone', [8.5, -60 + EYES, 8.5])
      return { kinds: kinds.map(k => name(k.id)), summary: `${kinds.map(k => `${name(k.id)} ${k.models.length}`).join(', ')}; ${count} displays beneath a floor of ${name(slab.first)}` }
    } finally {
      heard.stop()
      await server.order(`fill ${spot(at(1 - WIDE, 0, 5))} ${spot(at(WIDE - 1, 2 * rows, 5))} minecraft:air`)
      await server.setBlock(at(0, 5, 9), 'air')
      await stand(0, 0)
    }
  }
}
