import { at, spot } from '../context.js'

export default {
  name: 'place',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    const rows = []
    const blocks = ['birch_planks', 'birch_log', 'red_wool', 'dirt', 'granite', 'torch']
    const places = [at(2, 0, 0), at(0, 0, 2), at(-2, 0, 0), at(0, 0, -2), at(2, 0, 2), at(-2, 0, 2)]
    for (const [i, block] of blocks.entries()) {
      const pos = places[i]
      ctx.touch(pos, block)
      await ctx.give(36 + i, block, 5)
      await client.select(i)
      const start = Date.now()
      await client.place({ ...pos, y: pos.y - 1 }, 1)
      client.takeOne(36 + i)
      if (!await ctx.until(() => server.hasBlock(pos, block), 1000)) ctx.problem(`${block} at ${spot(pos)}: the server never placed it`)
      await ctx.idle(1000)
      const left = await server.count(block)
      if (left !== 4) ctx.problem(`${block}: the server's stack holds ${left} afterwards, not 4`)
      // The game has taken one off already, so a 5 now is one that jumps up and down.
      const told = ctx.counts(36 + i, start)
      if (told.includes(5)) ctx.problem(`${block}: the client was told of ${told.join(', then ')} in the hand after the placing`, ctx.packets(/block_place|block_change|acknowledge|slot|set_player_inventory/, start, 12))
      rows.push({ block, shown: client.block(pos)?.name, left })
    }
    return { rows }
  }
}
