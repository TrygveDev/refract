// A dig the server does not allow, outside the world border. The block has to come back on the
// client, which took it away by itself. On 1.8 to 1.13.2 it does so too when its chunk is sent
// anew while the client digs, as one is for its light.
import { setTimeout as sleep } from 'node:timers/promises'
import { HOME, at, spot } from '../context.js'

// Not where another stage digs: the server accepts a finish at the last place it allowed a start.
const CASES = [['dirt', at(2, 0, 1)], ['dandelion', at(2, 0, -1)]]
/** In the chunk of those two, and the last protocol that has light only with its chunks. */
const [LAMP, WITH_CHUNKS] = [at(3, 0, 3), 404]
const CHUNK = [HOME.x >> 4, HOME.z >> 4]
/** So long after the client starts to dig the lamp is lit, for which its chunk comes at once if none came for `APART`. By hand it digs dirt for 750 ms. */
const INTO_THE_DIG = 200
const APART = 4000
const TRIES = 5

export default {
  name: 'refused',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    const world = ctx.protocol > WITH_CHUNKS ? null : client.bot.world
    const rows = []
    let came = 0
    const comes = corner => { if (corner.x >> 4 === CHUNK[0] && corner.z >> 4 === CHUNK[1]) came = Date.now() }
    const latency = ctx.options.latency ?? 0
    const dig = async (block, pos, what = block) => {
      const start = Date.now()
      const before = client.block(pos)?.name
      await client.dig(pos, { ms: client.digMs(pos) })
      const through = Date.now()
      await ctx.idle(1000 + latency)
      const shown = client.block(pos)?.name
      const chunk = came >= start + latency && came < through
      rows.push({ block: what, before, shown, chunk })
      if (!await server.hasBlock(pos, block)) ctx.problem(`${what}: the server let the dig through`)
      else if (shown !== before) {
        ctx.problem(`${what}: the server refused the dig, but the client shows ${shown}`, ctx.packets(/block_dig|block_change|acknowledge/, start))
      }
      return chunk
    }
    world?.on('chunkColumnLoad', comes)
    try {
      for (const [block, pos] of CASES) await ctx.put(pos, block)
      // The border runs between the player and the blocks.
      await server.order(`worldborder center ${HOME.x - 9} ${HOME.z}`)
      await server.order('worldborder set 20')
      await ctx.idle(400 + latency)
      await client.select(8)
      for (const [block, pos] of CASES) await dig(block, pos)
      let met = ctx.protocol > WITH_CHUNKS
      for (let n = 0; n < TRIES && !met; n++) {
        await server.order(`setblock ${spot(LAMP)} minecraft:air`)
        await ctx.idle(APART)
        const light = async () => {
          await sleep(INTO_THE_DIG)
          await server.order(`setblock ${spot(LAMP)} minecraft:campfire[lit=true]`)
        }
        met = (await Promise.all([dig(...CASES[0], 'dirt while its chunk comes'), light()]))[0]
      }
      if (!met) ctx.problem(`its chunk never came in the middle of ${TRIES} digs`)
      await ctx.compare()
    } finally {
      world?.off('chunkColumnLoad', comes)
      await server.order(`setblock ${spot(LAMP)} minecraft:air`)
      await server.order('worldborder center 0 0')
      await server.order('worldborder set 59999968')
    }
    return { rows }
  }
}
