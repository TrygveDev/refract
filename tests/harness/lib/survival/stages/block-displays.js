// The newer blocks that keep their stand-in and have displays over it (docs/dev/LEGACY_TEXTURES.md, "Displays over a stand-in"). Nothing can
// touch a display, so all there is to see is whether it is there: over that block, all of it, and no longer than the block is.
import { HINGE, TURN } from '../../../../../tools/textures/code.js'
import { COAT_NUMBERS as FIRST, DISPLAYS, feet } from '../../../../../tools/textures/coats.js'
import { LID, MOST_USES, shownOn, stateText } from '../../../../../tools/textures/shown.js'
import { below } from '../../../../../tools/textures/mappings.js'
import { turned } from '../../../../../tools/textures/states.js'
import { at, spot } from '../context.js'
import { listen } from '../entities.js'
import { held } from './one-click.js'

/** The first client that would see invisible armor stands as a spectator with the pack (`GHOSTS` in coats.calx of s777_778). */
const GHOSTS = 755
/** How many there are at most: half as many armor stands as displays (`Laid.dress` in laid.calx). */
const MOST = 1024
/** How far from the eyes the middle of a block with displays may be, and of a small one, which is shown to nobody farther off (`FAR` and `CLOSE` in laid.calx). */
export const FAR = 32
export const CLOSE = 16
/** The place beside a block that a model is shown from. */
const BESIDE = [[0, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]
export const EYES = 1.62
/** How far the lid of a chest is shown from the middle of its block, as a display turns what it shows about its own middle: at the hinge. */
const hinged = id => turned(HINGE, { y: TURN[/facing=(\w+)/.exec(stateText(id))[1]] }).map(n => n / 16 - 0.5)
/** A coat is moved a little toward the player. */
const NEAR = 0.01
/** How many blocks stand beside each other, one apart, so that none is too far to have displays. The rest stand above them. */
const WIDE = 13
const name = id => stateText(id).replace(/\[.*$/, '')

const PACKETS = /^(spawn_entity(_living)?|entity_destroy|entity_metadata|entity_equipment|rel_entity_move)$/
/** The number of the model a stack shows over a block, NaN for any other stack. */
export const numbered = value => Number(/\b141\d{5}\b/.exec(JSON.stringify(value, (_k, v) => typeof v === 'bigint' ? String(v) : v))?.[0])

/** The same for one of the items `wears`, by the IDs the client has for them, whose wear says which model it has. */
function worn ({ item }, wears) {
  const at = wears.indexOf(item?.itemId ?? item?.blockId)
  const wear = item?.itemDamage || item?.nbtData?.value?.Damage?.value
  return at < 0 || !item.nbtData?.value?.Unbreakable?.value ? undefined : FIRST + at * MOST_USES + wear - 1
}

/** The displays the client has of ours, by their ID: { number, at }, with the middle of what each draws. `sides` has the side each model is shown from,
 *  `hinges` how far those that are a lid are from there, the client's world lies `lift` above the server's, and `wears` is for `worn`. */
function shown (packets, protocol, { sides, hinges }, lift, wears) {
  const [moved, item] = protocol >= 764 ? [11, 23] : [10, 22]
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
      if (key === item) one.number = numbered(value)
    }
  }
  return [...all.values()].filter(d => d.number && (d.by || protocol < DISPLAYS)).map(d => {
    // A stand is in the place its model is shown from, as far above the floor as the model itself knows.
    const side = sides.get(d.number - FIRST)
    const by = d.by ?? BESIDE[side].map((n, i) => (i === 1 ? 0.5 - feet(protocol, side) : 0) - n)
    const off = hinges.get(d.number - FIRST) ?? [0, 0, 0]
    return { number: d.number, at: [d.x, d.y, d.z].map((n, i) => n + by[i] - off[i]) }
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
    // Up to 1.12.2 the number of a head says that it is on the floor, and nothing else of it. The tables don't have that (`state` in engine/steps/s340_393/chunk.calx).
    const numberOf = id => protocol < 393 && /_(head|skull)\[(?!.*facing)/.test(stateText(id)) ? own[id] | 1 : own[id]
    // Before 1.13 the tables have an item's number and its damage as one.
    const goesAs = wears.map(id => below(protocol, 'item')[id]).map(id => protocol < 393 ? id >> 4 : id)
    // A stand-in that lends itself to another block is shown as a state just like it.
    const usual = new Map([...looks, ...real])
    const places = {
      sides: new Map(coats.flatMap(c => c.states.flat().map(m => [c.model + (m >> 3), m & 7]))),
      hinges: new Map(coats.flatMap(c => c.states.flatMap((models, i) => models.filter(m => (m & 7) === LID).map(m => [c.model + (m >> 3), hinged(c.first + i)]))))
    }
    const heard = listen(client)
    const start = Date.now()
    const lift = client.lift ?? 0
    const now = () => shown(heard.since(start, PACKETS), protocol, places, lift, goesAs)
    // One of each kind, in the state with the most models: all stairs of a kind have the same.
    const kinds = [...Map.groupBy(coats, c => c.pattern).values()].map(([one]) => {
      const dry = one.states.map((models, i) => ({ id: one.first + i, models, lies: one.under[i], small: one.near[i] })).filter(s => !/waterlogged=true/.test(stateText(s.id)))
      return dry.reduce((a, b) => b.models.length > a.models.length ? b : a)
    }).sort((a, b) => b.small - a.small)
    const placed = kinds.map((kind, i) => ({ ...kind, pos: at(2 * (i % WIDE) - Math.min(WIDE, kinds.length) + 1, 1 + 2 * Math.floor(i / WIDE), 5) }))
    // `eye` as [x, y, z]: what is shown from a side has to be there for who can see that side, and may be for who nearly can.
    const wanted = ({ models, pos: { x, y, z } }, [ex, ey, ez]) => models.map(m => ({
      model: m >> 3,
      must: [true, ey < y, ey > y + 1, ez < z, ez > z + 1, ex < x, ex > x + 1, true][m & 7]
    }))
    /** Those that are over nothing. */
    const stray = () => now().filter(d => !placed.some(({ pos }) => [pos.x, pos.y, pos.z].every((n, i) => Math.abs(d.at[i] - n - 0.5) < NEAR)))
    const over = ({ x, y, z }) => now().filter(d => [x, y, z].every((n, i) => Math.abs(d.at[i] - n - 0.5) < NEAR))
    /** What is wrong with the displays over `block` for a player whose eye is at `eye`, or null. */
    const wrong = (block, eye) => {
      const there = over(block.pos).map(d => d.number - FIRST)
      const away = Math.hypot(...[block.pos.x, block.pos.y, block.pos.z].map((n, i) => n + 0.5 - eye[i])) - CLOSE
      if (block.small && Math.abs(away) < 1) return null
      const none = block.small && away > 0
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
      if (await ctx.until(() => placed.every(b => !wrong(b, eye)), 3000)) return
      for (const b of placed) if (wrong(b, eye)) ctx.problem(`${what}: ${stateText(b.id)} has ${wrong(b, eye)}`)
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
      const extra = stray()
      if (extra.length) ctx.problem(`${extra.length} displays are over nothing, the first at ${extra[0].at.map(n => n.toFixed(2)).join(' ')}`)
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
      else if (!await ctx.until(() => !over(dug.pos).length, 1000)) ctx.problem(`${name(dug.id)} is dug, and its displays are still there`)
      placed.splice(placed.indexOf(dug), 1)

      // Too far to have any, and back.
      await stand(100, 0)
      if (!await ctx.until(() => !now().length, 5000)) ctx.problem(`100 blocks away there are still ${now().length} displays`)
      await check('come back', await stand(0, 0))
      // Another world has none of them. In creative until the player says they stand on the ground, or the fall there ends deadly here.
      await server.order(`gamemode creative ${ctx.username}`)
      await server.order(`execute in minecraft:the_nether run tp ${ctx.username} 8.5 200 8.5`)
      await ctx.idle(1500)
      const since = Date.now()
      await server.order(`execute in minecraft:overworld run tp ${ctx.username} 8.5 -60 8.5 0 0`)
      const anew = () => shown(heard.since(since, PACKETS), protocol, places, lift, goesAs)
      if (!await ctx.until(() => placed.every(b => anew().some(d => Math.abs(d.at[0] - b.pos.x - 0.5) < NEAR && Math.abs(d.at[2] - b.pos.z - 0.5) < NEAR)), 8000)) ctx.problem('back from the Nether the client wasn\'t shown all of them again')
      await ctx.until(() => client.bot?.entity.onGround ?? true, 5000)
      await ctx.idle(500)
      await server.order(`gamemode survival ${ctx.username}`)

      // Who watches as a spectator sees stands that are invisible. Up to 1.16.5 the pack hides them, and from 1.17 on there are none.
      if (protocol < DISPLAYS) {
        await server.order(`gamemode spectator ${ctx.username}`)
        const bare = b => client.block(b.pos)?.state === numberOf(usual.get(b.id) ?? b.id)
        if (protocol < GHOSTS) {
          await ctx.idle(1000)
          await check('as a spectator', [8.5, -60 + EYES, 8.5])
        } else if (!await ctx.until(() => !now().length && placed.every(bare), 3000)) ctx.problem(`a spectator has ${now().length} stands, and ${placed.filter(b => !bare(b)).map(b => name(b.id)).join(', ') || 'nothing'} without its stand-in`)
        await server.order(`gamemode survival ${ctx.username}`)
        await check('in survival again', await stand(0, 0))
      }

      // More than there may be: a floor of them, of which the nearest have theirs.
      const limit = protocol < DISPLAYS ? MOST / 2 : MOST
      const slab = coats.find(c => /_(slab|stairs)$/.test(name(c.first)))
      const floor = stateText(slab.first + slab.states.findIndex((models, i) => models.length && !/waterlogged=true/.test(stateText(slab.first + i))))
      await server.order(`fill ${spot(at(-24, 3, -24))} ${spot(at(23, 3, 23))} minecraft:${floor}`)
      const enough = () => now().length > limit * 0.9
      // They come a few with each packet, and in an empty world there are few of those.
      await ctx.until(enough, 15000)
      await ctx.idle(1000)
      const count = now().length
      if (!enough() || count > limit) ctx.problem(`beneath 2304 of ${name(slab.first)} the client has ${count} displays, and there should be nearly ${limit}`)
      await server.order(`fill ${spot(at(-24, 3, -24))} ${spot(at(23, 3, 23))} minecraft:air`)
      if (!await ctx.until(() => !stray().length, 15000)) ctx.problem(`the floor is gone, and ${stray().length} of its displays are left`)
      return { kinds: kinds.map(k => name(k.id)), summary: `${kinds.map(k => `${name(k.id)} ${k.models.length}`).join(', ')}; ${count} displays beneath a floor of ${name(slab.first)}` }
    } finally {
      heard.stop()
      await server.order(`fill ${spot(at(1 - WIDE, 0, 5))} ${spot(at(WIDE - 1, 2 * Math.ceil(kinds.length / WIDE), 5))} minecraft:air`)
      await server.setBlock(at(0, 5, 9), 'air')
      await stand(0, 0)
    }
  }
}
