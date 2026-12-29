import { at } from '../context.js'
import { listen } from '../entities.js'

/** Up to 1.15.2 a click goes through fire to the block under it; from 1.16 fire is hit itself. */
export const hitsFire = protocol => protocol >= 735

export default {
  name: 'fire',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    const base = at(2, 0, 0)
    const fire = at(2, 1, 0)
    const own = hitsFire(ctx.protocol)
    // On netherrack and on soul sand a fire never burns out.
    for (const [ground, block] of [['netherrack', 'fire'], ['soul_sand', 'soul_fire']]) {
      await ctx.put(base, ground)
      await ctx.put(fire, block)
      if (!await server.hasBlock(fire, block)) throw new Error(`the server put the ${block} out by itself`)
      const start = Date.now()
      // With the pack, 1.9 to 1.12.2 have a tripwire under the look of soul fire, and that can be hit too.
      const lent = block === 'soul_fire' && ctx.protocol >= 107 && ctx.protocol <= 340 && await ctx.until(() => client.block(fire)?.name === 'tripwire', 1500)
      if (lent) await burns(ctx, fire)
      if (own || lent) await client.dig(fire, { ms: 0 })
      else await client.punch(base, 1)
      if (!await ctx.until(() => server.hasBlock(fire, 'air'), 1500)) ctx.problem(`the ${block} still burns on the server`, ctx.packets(/block_dig|block_change|acknowledge/, start))
      if (!await server.hasBlock(base, ground)) ctx.problem(`the punch broke the block under the ${block}`)
    }
    return { hit: own ? 'the fire block' : 'the top face of the block under the fire' }
  }
}

// Such a fire makes no smoke and no sound by itself, so the player is told of both. Of nine beside each other one crackles every other second or so.
async function burns (ctx, fire) {
  const { server, client } = ctx
  const [low, high] = [{ x: fire.x - 1, z: fire.z + 2 }, { x: fire.x + 1, z: fire.z + 4 }]
  const fill = (y, block) => server.order(`fill ${low.x} ${y} ${low.z} ${high.x} ${y} ${high.z} ${block}`)
  await fill(fire.y - 1, 'soul_sand')
  await fill(fire.y, 'soul_fire')
  const heard = listen(client)
  const within = ({ x, z }) => x >= low.x && x < high.x + 1 && z >= low.z && z < high.z + 1
  try {
    if (!await ctx.until(() => heard.since(0, /^world_particles$/).some(({ data }) => within(data)), 5000)) ctx.problem('soul fire doesn\'t smoke', ctx.packets(/world_particles/))
    // Its place is in eighths.
    if (!await ctx.until(() => heard.since(0, /sound_effect$/).some(({ data }) => within({ x: data.x / 8, z: data.z / 8 })), 20000)) ctx.problem('soul fire doesn\'t crackle', ctx.packets(/sound/))
  } finally {
    heard.stop()
    await fill(fire.y, 'air')
    await fill(fire.y - 1, 'air')
  }
}
