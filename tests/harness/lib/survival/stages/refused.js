// A dig the server does not allow, outside the world border. The block has to come back on the
// client, which took it away by itself. On 1.8 to 1.13.2 it does so too when its chunk is sent
// anew while the client digs, as one is for its light.
//
// And a dig and a stone put down that reach the server when it has just teleported the player away. It has nothing to say to either, as they are out of reach.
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
/** In the same chunk as the blocks, and out of reach of them. */
const AWAY = at(-7, 0, 0)
/** Within a second or two the step sees that the server says nothing. The rest is for the chunk and a busy machine. */
const PATIENCE = 6000
/** The first protocol (1.19) whose game takes back by itself what the server didn't do. */
const TAKES_BACK_FROM = 759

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
    const away = async (what, pos, block, act) => {
      const before = client.block(pos)?.name
      const start = Date.now()
      await server.order(`tp ${ctx.username} ${AWAY.x + 0.5} ${AWAY.y} ${AWAY.z + 0.5}`)
      await act()
      const guessed = client.block(pos)?.name
      const back = await ctx.until(() => client.block(pos)?.name === before, PATIENCE + latency)
      rows.push({ block: what, before, shown: client.block(pos)?.name, guessed, ms: Date.now() - start })
      if (!await server.hasBlock(pos, block)) ctx.problem(`${what}: the server let it through`)
      else if (guessed === before && ctx.protocol < TAKES_BACK_FROM) ctx.problem(`${what}: the bot did nothing by itself`)
      else if (!back) ctx.problem(`${what}: the server said nothing to it, and the client still shows ${client.block(pos)?.name}`, ctx.packets(/block_dig|block_place|block_change|acknowledge|map_chunk/, start, 12))
      await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5}`)
      await ctx.idle(400 + latency)
    }
    try {
      for (const [block, pos] of CASES) await ctx.put(pos, block)
      await client.select(8)
      const [dirt, pos] = CASES[0]
      await away('dirt out of reach', pos, dirt, () => client.dig(pos, { ms: client.digMs(pos) }))
      if (ctx.protocol < TAKES_BACK_FROM) {
        const free = at(1, 0, 2)
        const { stone } = client.bot.registry.blocksByName
        await ctx.give(36, 'stone', 5)
        await client.select(0)
        await away('stone out of reach', free, 'air', async () => {
          client.bot._updateBlockState(client.toClient(free), ctx.protocol >= 393 ? stone.defaultState : stone.id << 4)
          await client.place({ ...free, y: free.y - 1 }, 1)
        })
      }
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
