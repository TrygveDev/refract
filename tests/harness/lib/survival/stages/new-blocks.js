// Digging blocks the client doesn't have. It digs the block it is shown instead, so it may be done
// long before the server is, or break at one click what takes the server seconds. The player holds the button until the block is gone.
// However the client went about it, that has to be so on both sides.
import { at, spot } from '../context.js'
import { held } from './one-click.js'

const PICK = 'iron_pickaxe'
const AXE = 'iron_axe'
const HERE = at(2, 0, 0)
// The longest each takes the server with that tool, from its hardness: up to 2.3 s by hand.
const DIGS = [
  ['lantern', PICK], ['soul_lantern', PICK], ['lightning_rod', PICK], ['amethyst_cluster', PICK],
  ['copper_bulb', PICK], ['stonecutter', PICK], ['sculk_sensor', PICK], ['crafter', PICK],
  ['bamboo', AXE], ['campfire', AXE], ['lectern', AXE],
  ['candle', null], ['big_dripleaf', null], ['turtle_egg', null], ['moss_block', null],
  // With their own look (`--packs`) these three are other blocks to the client, moss a note block.
  ['leaf_litter', null], ['torchflower', null],
  // Clients from 1.13 on break their own infested stone at one click.
  ['infested_stone', PICK], ['infested_deepslate', PICK]
]
// One after the other without a rest, as a player digs a tunnel.
const ROW = [at(2, 0, -1), HERE, at(2, 0, 1)]
// The wait of a held button between two digs, five ticks, and the tick of the next.
const NEXT_DIG = 300
/** How much longer than the client thinks. mineflayer doesn't know every version's tools, and takes a pickaxe for a bare hand then. */
const PATIENCE = 4000

export default {
  name: 'new-blocks',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client } = ctx
    const rows = []
    let tool
    const hold = async wanted => {
      if (tool === wanted) return
      if (wanted) await ctx.give(36, wanted)
      await client.select(wanted ? 0 : 8)
      tool = wanted
    }
    const dig = async (what, blocks, wanted) => {
      await hold(wanted)
      const seen = []
      for (const [pos, block] of blocks) seen.push(await ctx.put(pos, block))
      const start = Date.now()
      const digs = []
      for (const [n, [pos]] of blocks.entries()) {
        digs.push(seen[n] ? client.digMs(pos) : 0)
        if (n > 0) await ctx.idle(NEXT_DIG)
        await held(ctx, pos, digs[n] + PATIENCE)
      }
      for (const [n, [pos, block]] of blocks.entries()) {
        const gone = await ctx.until(() => server.hasBlock(pos, 'air'), PATIENCE)
        const ms = gone ? Date.now() - start : null
        const clear = await ctx.until(() => client.block(pos)?.air, 1000)
        rows.push({ what, block, tool: wanted ?? 'hand', shown: seen[n]?.name, clientMs: digs[n], ms })
        const how = `${what} at ${spot(pos)} (${wanted ?? 'hand'}, shown as ${seen[n]?.name}, ${digs[n]} ms)`
        const evidence = () => ctx.packets(/block_dig|block_change|acknowledge/, start, 14)
        if (!gone) ctx.problem(`${how}: the server still has it, the client shows ${client.block(pos)?.name}`, evidence())
        else if (!clear) ctx.problem(`${how}: broken on the server, but the client shows ${client.block(pos)?.name}`, evidence())
        await server.setBlock(pos, 'air')
      }
      await server.ask('kill @e[type=minecraft:item]')
      if (what.startsWith('infested')) await server.ask('kill @e[type=minecraft:silverfish]')
    }
    for (const [block, wanted] of DIGS) await dig(block, [[HERE, block]], wanted)
    await dig('three deepslate', ROW.map(pos => [pos, 'deepslate']), PICK)
    await dig('three amethyst clusters', ROW.map(pos => [pos, 'amethyst_cluster']), PICK)
    await passing(ctx)
    await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
    await ctx.idle(300)
    await ctx.compare()
    return { rows, summary: rows.map(r => `${r.what} ${r.shown} ${r.clientMs}/${r.ms}`).join(', ') }
  }
}

/** A player clicks a lantern and walks on. It takes longer than a click, so it stays where it is, for both. */
async function passing (ctx) {
  const { server, client } = ctx
  await ctx.put(HERE, 'lantern')
  const start = Date.now()
  // To some games it is a block that breaks at one click. The others let go in time.
  if (client.digMs(HERE) === 0) await client.dig(HERE, { ms: 0 })
  else await client.punch(HERE, 1)
  let stop = false
  const walk = client.walkTo(8.5, 20.5, () => stop)
  await ctx.idle(400 + (ctx.options.latency ?? 0))
  await server.order(`tp ${ctx.username} 8.5 -60 16.5 0 0`)
  stop = true
  await walk
  await ctx.idle(1000)
  const evidence = ctx.packets(/block_dig|block_change|acknowledge/, start, 14)
  if (!await server.hasBlock(HERE, 'lantern')) ctx.problem('a lantern in passing: one click, and the server has broken it', evidence)
  else if (client.block(HERE)?.air) ctx.problem('a lantern in passing: one click, and the client shows it no more', evidence)
  await server.setBlock(HERE, 'air')
}
