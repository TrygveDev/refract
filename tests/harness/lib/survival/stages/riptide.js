// A trident with Riptide, let go in water: the player flies the way they look. A game with tridents does that by itself, and an older one
// has to be pushed (`engine/riptide.calx`). A bot's game does neither, so this looks at what it is told. `riptide.json` has Mojang's own games fly.
import { at, HOME, spot } from '../context.js'
import { listen } from '../entities.js'
import { pushOf } from '../player.js'
import { hold } from './holding.js'

/** How hard each level pushes (`trident_spin_attack_strength`), and the first protocol with tridents. */
const STRENGTH = [1.5, 2.25, 3]
const TRIDENTS = 393
const round = n => Math.round(n * 100) / 100

export default {
  name: 'riptide',
  timeoutMs: 45000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const latency = ctx.options.latency ?? 0
    const heard = listen(client)
    const here = at(0, 0, 0)
    const seen = {}
    // Lets go of a trident of `level` with the player turned to `yaw` and `pitch`, and gives how they are pushed.
    const throws = async (level, yaw, pitch) => {
      await ctx.give(36, `trident[enchantments={"minecraft:riptide":${level}}]`)
      await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} ${yaw} ${pitch}`)
      await ctx.idle(400 + latency)
      const start = Date.now()
      await hold(ctx, 700)
      await ctx.idle(500 + 2 * latency)
      return heard.since(start, /^(?:add_entity_motion|explosion)$/).map(p => pushOf(p, client.selfId())).filter(Boolean)
    }
    try {
      await client.select(0)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { await server.setBlock(at(dx, 0, dz), 'glass'); ctx.touch(at(dx, 0, dz), 'glass') }
      await server.setBlock(here, 'water')
      ctx.touch(here, 'water')
      // South, west and up.
      for (const [level, yaw, pitch, x, y, z] of [[1, 0, 0, 0, 0, 1], [2, 90, 0, -1, 0, 0], [3, 0, -90, 0, 1, 0]]) {
        const pushes = await throws(level, yaw, pitch)
        const strength = STRENGTH[level - 1]
        seen[level] = pushes.map(p => [p.x, p.y, p.z].map(round))
        if (protocol >= TRIDENTS) {
          if (pushes.length) ctx.problem(`level ${level}: a game that flies by itself is pushed as well`)
          continue
        }
        // Who stands on the ground goes up a little more.
        const right = pushes.length === 1 && Math.abs(pushes[0].x - x * strength) < 0.05 && Math.abs(pushes[0].z - z * strength) < 0.05 && pushes[0].y > y * strength - 0.05 && pushes[0].y < y * strength + 0.3
        if (!right) ctx.problem(`level ${level}: pushed by ${JSON.stringify(seen[level])}, not once by ${[x, y, z].map(n => n * strength).join(', ')}`)
      }
      // On land nothing happens, as the trident isn't even raised.
      await server.setBlock(here, 'air')
      await ctx.idle(300)
      const dry = await throws(1, 0, 0)
      if (dry.length) ctx.problem(`pushed at ${spot(here)} without water or rain`)
      return seen
    } finally {
      heard.stop()
      await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
    }
  }
}
