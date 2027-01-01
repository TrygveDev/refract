import { at, spot } from '../context.js'

// A player clicks where they still have room to build. By the time the click arrives a cow is there,
// or the player has been teleported away. Then build at the new place as soon as the game has answered.
export const placingWhileMoving = {
  name: 'placing-while-moving',
  onRequest: true,
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, username } = ctx
    const here = at(0, 0, 0)
    const tp = dx => server.order(`tp ${username} ${here.x + dx}.5 ${here.y} ${here.z}.5 0 39`)
    const wait = 400 + (ctx.options.latency ?? 0)
    const rows = []
    for (const what of ['cow', 'teleport', 'arrived', 'one tick later']) {
      await tp(0)
      await ctx.give(36, 'cobblestone', 62)
      await client.select(0)
      await ctx.idle(wait)
      const allowed = what === 'arrived' || what === 'one tick later'
      const pos = at(allowed ? 8 : 0, 0, 2)
      const cow = { x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 }
      await server.setBlock(pos, 'air')
      // Mineflayer moves as soon as it hears of a teleport but answers it on the next tick.
      const answered = allowed && client.bot ? new Promise(resolve => client.bot.once('forcedMove', resolve)) : null
      const moving = what === 'cow'
        ? server.order(`summon cow ${cow.x} ${cow.y} ${cow.z} {NoAI:1b,Tags:["blocking"]}`)
        : tp(8)
      if (allowed) {
        if (answered) await Promise.all([moving, answered])
        else if (!await ctx.until(() => client.position().x > here.x + 7)) throw new Error('the teleport never arrived')
        if (what === 'one tick later') await ctx.idle(50)
      }
      if (Math.abs(client.position().x - pos.x - 0.5) > 0.1 || client.unanswered) throw new Error(`${what}: the player was not ready at the expected place`)
      if (what === 'cow' && client.entityAt(cow, 1, 'cow') != null) throw new Error('the cow arrived before the click')
      const start = Date.now()
      await client.place({ ...pos, y: pos.y - 1 }, 1)
      client.takeOne(36)
      await moving
      await ctx.idle(wait)
      const placed = await server.hasBlock(pos, 'cobblestone')
      const count = (await server.inventory())[36]?.count
      if (ctx.shown(36)?.count !== count) await ctx.until(() => ctx.shown(36)?.count === count, 3000)
      const row = { what, placed, count, shown: ctx.shown(36)?.count, ms: Date.now() - start, told: ctx.counts(36, start) }
      rows.push(row)
      if (placed !== allowed || count !== (allowed ? 61 : 62)) ctx.problem(`${what}: the block ${placed ? 'was placed' : 'was refused'}, the server has ${count} left`, row)
      if (row.shown !== count) ctx.problem(`${what}: the hand shows ${row.shown} of ${count} after ${row.ms} ms`, row)
      if (what === 'cow') await server.ask('kill @e[tag=blocking]')
      await server.setBlock(pos, 'air')
    }
    await tp(0)
    await ctx.idle(wait)
    return { rows }
  }
}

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
