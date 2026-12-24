// A game works out by itself what light a block gives that changes, from the block it is shown: a candle shines like a torch, and glow berries stay dark. So it gets
// the server's light around such a block. The bot works out none, so all it has there came from the server.
import { setTimeout as sleep } from 'node:timers/promises'
import { at, spot } from '../context.js'

/** The last protocol of 1.13.2, which has light only with its chunks, of 1.16.5, and of 1.20.2. */
const [WITH_CHUNKS, CANDLES, BULBS] = [404, 754, 764]
/** From 1.9 on prismarine-chunk reads each eight bytes of light, a row of 16 blocks, from the last to the first: what is at x = 5 it finds at 11. */
const column = (protocol, x) => protocol > 47 ? x ^ 14 : x

export default {
  name: 'newer-lights',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client } = ctx
    if (ctx.protocol > BULBS) return { skipped: 'a game from 1.20.3 on has every light a player meets' }
    const { world } = client.bot
    const rows = []
    const lamp = at(3, 0, 3)
    const there = () => client.block(lamp)?.stateId
    let brought
    const comes = () => { brought = there() }
    /** Puts `block` there and waits for its light: `own` at the block, and one less with each block away from it. */
    const shines = async (block, own) => {
      await server.order(`setblock ${spot(lamp)} minecraft:${block}`)
      const start = Date.now()
      brought = undefined
      const light = () => [0, 1, 2].map(n => world.getBlockLight(client.toClient({ ...lamp, x: column(ctx.protocol, lamp.x + n) })))
      const want = [0, 1, 2].map(n => Math.max(0, own - n))
      const came = await ctx.until(() => String(light()) === String(want), ctx.protocol > WITH_CHUNKS ? 4000 : 8000)
      rows.push({ block, light: light(), ms: Date.now() - start })
      if (!came) ctx.problem(`${block} gives the client ${light().join(', ')} and not ${want.join(', ')}`, ctx.packets(/light|map_chunk|block_change/, start))
      if (ctx.protocol > WITH_CHUNKS) return
      // A game works the light out again if the block becomes another after its chunk, as one does that gets a model of the pack.
      await sleep(250)
      if (brought !== there()) ctx.problem(`${block} comes in its chunk as ${brought} and is ${there()} right after`, ctx.packets(/map_chunk|block_change/, start))
    }
    world.on('chunkColumnLoad', comes)
    try {
      if (ctx.protocol > CANDLES) await shines('waxed_oxidized_copper_bulb[lit=true]', 4)
      else {
        // A game before 1.14 makes a candle that it takes for a torch as bright as one again, so it isn't told. With the pack one or two of them are no torch.
        const plain = ctx.options.packs && ctx.protocol > 47
        if (ctx.protocol > WITH_CHUNKS) for (const [n, own] of [[1, 3], [4, 12]]) await shines(`candle[lit=true,candles=${n}]`, own)
        else for (const [block, own] of [...plain ? [['candle[lit=true,candles=1]', 3], ['candle[lit=true,candles=2]', 6]] : [], ['campfire[lit=true]', 15]]) await shines(block, own)
        await server.order(`setblock ${spot(at(3, 1, 3))} minecraft:stone`)
        await shines('cave_vines[berries=true]', 14)
        await shines('cave_vines[berries=false]', 0)
      }
    } finally {
      world.off('chunkColumnLoad', comes)
      await server.order(`fill ${spot(lamp)} ${spot(at(3, 1, 3))} minecraft:air`)
    }
    return { rows }
  }
}
