// A game works out by itself what light a block gives that changes, from the block it is shown: glow berries and campfires stay dark. So up to 1.13.2 it gets
// the chunks around such a block anew. The bot works out none, so all the light it has there came from the server.
import { setTimeout as sleep } from 'node:timers/promises'
import { at, spot } from '../context.js'

/** The last protocol of 1.13.2, which has light only with its chunks. */
const WITH_CHUNKS = 404
/** From 1.9 on prismarine-chunk reads each eight bytes of light, a row of 16 blocks, from the last to the first: what is at x = 5 it finds at 11. */
const column = (protocol, x) => protocol > 47 ? x ^ 14 : x

export default {
  name: 'newer-lights',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client } = ctx
    if (ctx.protocol > WITH_CHUNKS) return { skipped: 'a game from 1.14 on gets the light alone, which Calcite can\'t send yet' }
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
      const came = await ctx.until(() => String(light()) === String(want), 8000)
      rows.push({ block, light: light(), ms: Date.now() - start })
      if (!came) ctx.problem(`${block} gives the client ${light().join(', ')} and not ${want.join(', ')}`, ctx.packets(/light|map_chunk|block_change/, start))
      // A game works the light out again if the block becomes another after its chunk, as one does that gets a model of the pack.
      await sleep(250)
      if (brought !== there()) ctx.problem(`${block} comes in its chunk as ${brought} and is ${there()} right after`, ctx.packets(/map_chunk|block_change/, start))
    }
    world.on('chunkColumnLoad', comes)
    try {
      // Such a game makes a candle that it takes for a torch as bright as one again, so it isn't told. With the pack one or two of them are no torch.
      if (ctx.options.packs && ctx.protocol > 47) for (const [n, own] of [[1, 3], [2, 6]]) await shines(`candle[lit=true,candles=${n}]`, own)
      await shines('campfire[lit=true]', 15)
      await server.order(`setblock ${spot(at(3, 1, 3))} minecraft:stone`)
      await shines('cave_vines[berries=true]', 14)
      // 1.8 is shown another plant once they are picked, and works its light out by itself.
      if (ctx.protocol > 47) await shines('cave_vines[berries=false]', 0)
    } finally {
      world.off('chunkColumnLoad', comes)
      await server.order(`fill ${spot(lamp)} ${spot(at(3, 1, 3))} minecraft:air`)
    }
    return { rows }
  }
}
