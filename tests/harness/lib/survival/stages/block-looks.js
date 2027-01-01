// The newer blocks a resource pack gives their own look (docs/BLOCK_LOOKS.md). To the game each is a
// state of another block, so what it does with them has to come out right on the server all the same.
import fs from 'node:fs'
import path from 'node:path'
import { shownOn, stateText } from '../../../../../tools/textures/shown.js'
import { below } from '../../../../../tools/textures/mappings.js'
import { loadVersion } from '../../versions.js'
import { at, spot } from '../context.js'
import { CLOSE, EYES, farthest, most } from './block-displays.js'
import { held } from './one-click.js'

const NEWEST = 779
// Where the client looks at all of them at once: far enough that it gets them in chunks. It is nine chunks wide and starts where a chunk does, because the
// client has only four chunks to each side and one more straight ahead.
const FIELD = { x: 208, y: -60, z: 208, wide: 72 }
const HERE = at(2, 0, 0)
const TOOLS = [['pickaxe', 'iron_pickaxe'], ['axe', 'iron_axe'], ['shovel', 'iron_shovel'], ['hoe', 'iron_hoe']]
const PATIENCE = 4000
/** Nobody waits for a harder one. A trial spawner and a vault take a hand 75 seconds. */
const HARDEST = 30

/** Doors are all alike here, and so are slabs. */
const family = carrier => /_(door|trapdoor|slab|stairs|sapling|fence_gate|leaves|plate)$/.exec(carrier)?.[1] ?? carrier.replace(/^waxed_/, '')
const name = state => stateText(state).replace(/\[.*$/, '')

const readable = (client, pos) => {
  const block = client.block(pos)
  return block ? `${block.name} (state ${block.state})` : 'nothing'
}

/**
 * What a game from 1.13 to 1.18.2 changes by itself when a block beside it does: a note block when the one below does, and a tripwire on its four sides. `on` is the way there, and to the next one, which changes then too:
 * a note block gets the bass on another, and a tripwire is tied to the one south of it. `is` has the states that both change. A note block that plays the harp may keep it.
 */
const CHANGED = [
  { kind: 'note_block', on: { x: 0, y: 1, z: 0 }, is: /instrument=(?!harp|bass)/ },
  { kind: 'tripwire', on: { x: 0, y: 0, z: -1 }, is: /south=false/ }
]
const next = (pos, on, n) => ({ x: pos.x + n * on.x, y: pos.y + n * on.y, z: pos.z + n * on.z })

// The first of `pairs` whose block stays when one is put where it changes by it.
async function firstKept (server, pairs, on) {
  const lent = next(HERE, on, 1)
  for (const pair of pairs) {
    await server.order(`setblock ${spot(lent)} minecraft:${stateText(pair[0])} strict`)
    await server.order(`setblock ${spot(HERE)} minecraft:cobblestone`)
    const stays = await server.hasBlock(lent, stateText(pair[0]))
    for (const pos of [HERE, lent]) await server.setBlock(pos, 'air')
    if (stays) return pair
  }
}

export default {
  name: 'block-looks',
  timeoutMs: 280000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const { looks, real, coats } = shownOn(protocol)
    if (!ctx.options.packs || !looks.length) return 'skipped'
    // 26.4's states in the client's own numbers.
    const own = below(protocol)
    const shows = (pos, id) => client.block(pos)?.state === own[id]

    // Every state, as the server sends a chunk. The real states that lend theirs are there as well. Each stands in glass,
    // so no water runs from one to the next.
    const { x: x0, y, z: z0, wide } = FIELD
    const all = [...looks, ...real].map(([state, shown], i) => ({ state, shown, pos: { x: x0 + 1 + 2 * (i % wide), y, z: z0 + 1 + 2 * Math.floor(i / wide) } }))
    const [far, last] = [x0 + 2 * wide, all.at(-1).pos.z + 1]
    await server.order(`forceload add ${x0} ${z0} ${far} ${last}`)
    await ctx.idle(1500)
    await server.order(`fill ${x0} ${y - 1} ${z0} ${far} ${y} ${last} minecraft:glass strict`)
    for (const { state, pos } of all) server.backend.command(`setblock ${spot(pos)} minecraft:${stateText(state)} strict`)
    const eye = [x0 + wide + 0.5, y + 1 + EYES, z0 + 2 * Math.floor((last - z0) / 4) + 0.5]
    await server.order(`tp ${ctx.username} ${eye[0]} ${y + 1} ${eye[2]}`)
    // Some have displays over them too, for who is near, and as long as those are there the client has another state under them.
    const covered = new Map(coats.flatMap(c => c.states.map((models, i) => [c.first + i, { models, under: c.under[i], small: c.near[i], far: farthest(protocol, c.near[i]) }])).filter(([, c]) => c.models.length))
    const awayFrom = pos => Math.hypot(pos.x + 0.5 - eye[0], pos.y + 0.5 - eye[1], pos.z + 0.5 - eye[2])
    // The field can take more displays than a client gets, and then the nearest have theirs. Not every model of a block shows from everywhere, so it is at least up to here.
    let [left, enough] = [most(protocol), Infinity]
    for (const { state, pos } of all.filter(one => covered.has(one.state)).sort((a, b) => awayFrom(a.pos) - awayFrom(b.pos))) {
      if (awayFrom(pos) > covered.get(state).far) continue
      left -= covered.get(state).models.length
      if (left < 0) {
        enough = awayFrom(pos)
        break
      }
    }
    /** The states of 26.4 that are right for one of the field. At the edge of what is near there are two, and beyond the nearest. */
    const rightFor = ({ state, shown, pos }) => {
      const over = covered.get(state)
      if (!over?.under) return [shown]
      const away = awayFrom(pos)
      const sure = Math.min(over.far, enough, over.small && enough < Infinity ? CLOSE : Infinity)
      return [...away < over.far + 1 ? [over.under] : [], ...away > sure - 1 ? [shown] : []]
    }
    const isRight = one => rightFor(one).some(id => shows(one.pos, id))
    await ctx.until(() => all.every(({ pos }) => client.block(pos) && !client.block(pos).air), 20000)
    let wrong = []
    let changed = 0
    for (const one of all) {
      if (isRight(one)) continue
      // Some don't stay as they are put: a creaking heart without its logs falls asleep.
      if (await server.hasBlock(one.pos, stateText(one.state))) wrong.push(one)
      else changed++
      if (wrong.length + changed > 200) break
    }
    // A sculk sensor hears the others being put down, and may be quiet again before the server was asked. Some set each other off every few seconds, so one look more isn't enough. What is wrong stays wrong.
    for (let look = 0; look < 4 && wrong.length; look++) {
      await ctx.idle(1000)
      const still = wrong.filter(one => !isRight(one))
      changed += wrong.length - still.length
      wrong = still
    }
    for (const one of wrong.slice(0, 12)) ctx.problem(`${stateText(one.state)} in a chunk shows as ${readable(client, one.pos)}, not ${rightFor(one).map(stateText).join(' or ')}`)
    if (wrong.length > 12) ctx.problem(`and ${wrong.length - 12} more in chunks`)
    await server.order(`fill ${x0} ${y} ${z0} ${far} ${y} ${last} minecraft:air strict`)
    await server.order(`forceload remove ${x0} ${z0} ${far} ${last}`)
    await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
    await ctx.until(() => client.block(at(0, -1, 0))?.name === 'grass_block', 10000)
    await ctx.idle(500)

    // One block for each kind of state they borrow, the one that digs fastest: placed by the player where
    // it can be, and dug for as long as the client thinks it takes.
    const facts = new Map(JSON.parse(fs.readFileSync(path.join(loadVersion(NEWEST, { prefer: 'supplement' }).dataDir, 'blocks.json'))).map(b => [b.name, b]))
    const kinds = new Map()
    for (const [state, shown] of looks) {
      const { hardness } = facts.get(name(state))
      if (!(hardness >= 0 && hardness <= HARDEST) || /waterlogged=true/.test(stateText(state))) continue
      const known = kinds.get(family(name(shown)))
      if (!known || hardness < facts.get(name(known.state)).hardness) kinds.set(family(name(shown)), { state, carrier: name(shown) })
    }
    const rows = []
    let tool
    for (const { state, carrier } of kinds.values()) {
      const block = name(state)
      const { material, harvestTools } = facts.get(block)
      const wanted = TOOLS.find(([kind]) => material?.includes(`mineable/${kind}`))?.[1] ?? (harvestTools ? 'iron_pickaxe' : null)
      await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
      const row = { block, carrier, tool: wanted ?? 'hand' }
      rows.push(row)
      const item = await ctx.server.ask(`item replace entity ${ctx.username} hotbar.1 with minecraft:${block} 3`)
      if (!item.some(l => /Unknown item|Expected/i.test(l))) {
        await client.select(1)
        await client.place({ ...HERE, y: HERE.y - 1 }, 1)
        row.placed = !!await ctx.until(() => server.hasBlock(HERE, block), 1500)
        if (row.placed) {
          await ctx.idle(300)
          row.shown = client.block(HERE)?.name
          // This near, it may be another block under its display.
          if (row.shown !== carrier && !looks.some(([s, shown]) => name(s) === block && [shown, covered.get(s)?.under || shown].some(id => name(id) === row.shown))) ctx.problem(`${block}, placed, shows as ${row.shown}`)
        }
      }
      if (!row.placed) {
        await server.order(`setblock ${spot(HERE)} minecraft:${stateText(state)} strict`)
        await ctx.until(() => !client.block(HERE)?.air)
      }
      if (tool !== wanted) { if (wanted) await ctx.give(36, wanted); tool = wanted }
      await client.select(wanted ? 0 : 8)
      // Digging takes five times as long in the air.
      await ctx.until(() => client.bot?.entity.onGround ?? true, 2000)
      const start = Date.now()
      row.clientMs = client.digMs(HERE)
      const { gone } = await held(ctx, HERE, row.clientMs + PATIENCE)
      row.ms = gone
      const how = `${block} as ${carrier} (${row.tool}, ${row.clientMs} ms)`
      if (gone == null) {
        const { x, y, z } = client.position()
        ctx.problem(`${how}: the server still has it, the client shows ${client.block(HERE)?.name}, and the player is at ${[x, y, z].map(n => n.toFixed(2)).join(' ')}`, ctx.packets(/block_dig|block_change|acknowledge|held_item|position$/, start, 24))
      }
      else if (!await ctx.until(() => client.block(HERE)?.air, 1500)) ctx.problem(`${how}: broken on the server, the client shows ${client.block(HERE)?.name}`)
      for (const dy of [0, 1]) await server.setBlock({ ...HERE, y: HERE.y + dy }, 'air')
      // What it dropped, and the silverfish that was in an infested one: it pushes the bot around.
      await server.ask('kill @e[type=!minecraft:player]')
      // It stands there for a second more, and nothing can be placed where it is.
      if (block.startsWith('infested_')) await ctx.idle(1200)
    }

    // From 1.13 to 1.18.2 the game changes some of them by itself when the player builds beside them. Here
    // the bot spoils its copy the way the game does, and the server's block has to come back.
    const told = []
    if (protocol >= 393 && protocol < 759) {
      for (const { kind, on, is } of CHANGED) {
        const pairs = new Map()
        for (const pair of looks) if (name(pair[1]) === kind && is.test(stateText(pair[1])) && !pairs.has(name(pair[0]))) pairs.set(name(pair[0]), pair)
        // Some hang from a block that isn't here, and are gone on the server too once one is put there.
        const pair = await firstKept(server, [...pairs.values()], on)
        if (!pair) continue
        const two = from => [next(from, on, 1), next(from, on, 2)]
        const lent = two(HERE)
        for (const pos of lent) await server.order(`setblock ${spot(pos)} minecraft:${stateText(pair[0])} strict`)
        const all = places => places.every(pos => shows(pos, pair[1]))
        const before = !!await ctx.until(() => all(lent))
        await ctx.give(36, 'cobblestone', 8)
        await client.select(0)
        for (const pos of lent) client.bot._updateBlockState(client.toClient(pos), 1)
        await client.place({ ...HERE, y: HERE.y - 1 }, 1)
        const back = !!await ctx.until(() => all(lent), 2000)
        told.push({ block: name(pair[0]), kind, before, back })
        if (!before || !back) ctx.problem(`Two ${stateText(pair[0])} beside a placed block show as ${lent.map(pos => readable(client, pos)).join(' and ')} on the client`)
        for (const pos of [HERE, ...lent]) await server.setBlock(pos, 'air')

        // So it does beside what a piston moves, also out of reach.
        const [power, piston, head] = [at(1, 0, 15), at(2, 0, 15), at(3, 0, 15)]
        const far = two(head)
        await server.order(`setblock ${spot(piston)} minecraft:piston[facing=east]`)
        for (const pos of far) await server.order(`setblock ${spot(pos)} minecraft:${stateText(pair[0])} strict`)
        const there = await ctx.until(() => all(far))
        for (const pos of far) client.bot._updateBlockState(client.toClient(pos), 1)
        await server.setBlock(power, 'redstone_block')
        const again = await ctx.until(() => all(far), 1500)
        if (!there || !again) ctx.problem(`Two ${stateText(pair[0])} beside a piston out of reach show as ${far.map(pos => readable(client, pos)).join(' and ')} on the client`)
        for (const pos of [power, piston, head, ...far]) await server.setBlock(pos, 'air')
      }
    }
    const notPlaced = rows.filter(r => !r.placed).map(r => r.block)
    return {
      states: looks.length, real: real.length, rows, told,
      summary: `${looks.length} states with a look and ${real.length} that lend one in chunks, ${wrong.length} wrong, ${changed} changed by the server; ${rows.length} dug (${rows.map(r => `${r.block} as ${r.carrier} ${r.clientMs}/${r.ms}`).join(', ')}); placed all but ${notPlaced.join(', ') || 'none'}; told again: ${told.map(t => `${t.block} ${t.back}`).join(', ') || 'not needed'}`
    }
  }
}
