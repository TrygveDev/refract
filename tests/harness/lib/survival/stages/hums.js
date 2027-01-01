// What blocks do by themselves in the newest game while the older ones have nothing of it (`engine/idle.calx`): fireflies come out over their bush at night. That they are heard takes the pack with the newer sounds,
// which no bot here has: `scenes/fireflies-and-what-hums.json` listens in the game itself.
import { at, spot } from '../context.js'
import { listen } from '../entities.js'

/** The last game without fireflies. */
const LAST = 769
/** Nine bushes beside each other. A firefly or more comes out over each of them in a second, but only the nearest eight have them. */
const BUSHES = [at(-1, 0, 3), at(1, 0, 5)]
const LIT = 8

export default {
  name: 'hums',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const heard = listen(client)
    const flies = from => heard.since(from, /^world_particles$/).filter(({ data: { x, z } }) => x > BUSHES[0].x - 1 && x < BUSHES[1].x + 2 && z > BUSHES[0].z - 1 && z < BUSHES[1].z + 2)
    // Its place is in eighths.
    const hums = from => heard.since(from, /sound_effect$/).filter(({ data: { x, z } }) => x / 8 >= BUSHES[0].x && x / 8 <= BUSHES[1].x + 1 && z / 8 >= BUSHES[0].z && z / 8 <= BUSHES[1].z + 1)
    await server.order('time set midnight')
    await server.order(`fill ${BUSHES.map(spot).join(' ')} firefly_bush`)
    try {
      const start = Date.now()
      if (protocol > LAST) {
        // Its own game does both.
        if (await ctx.until(() => flies(start).length || hums(start).length, 5000)) ctx.problem('is told of fireflies, which its game makes by itself')
        return { fireflies: 'its own' }
      }
      if (!await ctx.until(() => flies(start).length > 2, 10000)) ctx.problem('no fireflies come out over their bushes', ctx.packets(/world_particles/))
      const counted = Date.now()
      await ctx.until(() => false, 5000)
      const each = flies(counted).length / 5
      if (each > LIT + 1) ctx.problem(`fireflies come out over ${each} bushes a second`, ctx.packets(/world_particles/))
      await server.order('time set noon')
      await ctx.until(() => false, 1500)
      const noon = Date.now()
      if (await ctx.until(() => flies(noon).length || hums(noon).length, 4000)) ctx.problem('there are fireflies at noon', ctx.packets(/world_particles|sound/))
      return { fireflies: flies(start).length, each }
    } finally {
      heard.stop()
      await server.order('time set noon')
      await server.order(`fill ${BUSHES.map(spot).join(' ')} air`)
    }
  }
}
