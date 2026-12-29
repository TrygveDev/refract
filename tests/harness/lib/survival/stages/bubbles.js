// Columns of bubbles, over soul sand and over magma. A game with such a block works out by itself how it lifts or pulls its player, and an older one,
// up to 1.12.2, has to be told with every move (`engine/steps/s340_393/bubbles.calx`). It has to be told of each bubble too (`fizz.calx`). A bot's game does none of it, so this looks at what it is told.
// `elevators.json` has Mojang's own games ride, and `bubbles-to-see.json` look.
import { at, HOME } from '../context.js'
import { line, listen, through } from '../player.js'

/** The first protocol with the block. */
const COLUMNS = 393
/** Higher than the player gets in the time an answer needs, so that none is about the surface. */
const HIGH = 10
/** How many packets with bubbles there may be in the second in which the player goes through such a shaft. */
const BUBBLES = [4, 80]
const UNIT = 8000
/** The particle of a bubble in the games without the block. */
const BUBBLE = 4

export default {
  name: 'bubbles',
  timeoutMs: 45000,
  async run (ctx) {
    const { server, client, protocol, username: me } = ctx
    let heard = []
    let rising = []
    const quiet = listen(client, (name, p) => {
      if (name === 'entity_velocity' && p.entityId === client.selfId()) heard.push((p.velocityY ?? p.velocity.y) / UNIT)
      if (name === 'world_particles' && protocol < COLUMNS && p.particleId === BUBBLE) rising.push(p)
    })
    const shaft = async (block, inside) => {
      for (let y = 1; y <= HIGH; y++) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { await server.setBlock(at(dx, y, dz), block); ctx.touch(at(dx, y, dz), block) }
        await server.setBlock(at(0, y, 0), inside)
        ctx.touch(at(0, y, 0), inside)
      }
    }
    const seen = {}
    try {
      await shaft('glass', 'water')
      for (const [ground, sign] of [['soul_sand', 1], ['magma_block', -1]]) {
        await server.setBlock(at(0, 0, 0), ground)
        ctx.touch(at(0, 0, 0), ground)
        // The bubbles go up by themselves, tick after tick.
        await ctx.idle(1000)
        await server.order(`tp ${me} ${HOME.x + 0.5} ${HOME.y + (sign > 0 ? 2 : 6)} ${HOME.z + 0.5} 0 0`)
        await ctx.idle(300)
        const from = client.position()
        heard = []
        rising = []
        await through(ctx, line(from, { x: 0, y: 0.05 * sign, z: 0 }, 20))
        // What comes from now on is about the bot's own way back to the ground.
        const [pushes, bubbles] = [heard, rising]
        heard = []
        seen[ground] = pushes
        if (protocol >= COLUMNS) {
          if (pushes.length) ctx.problem(`${ground}: a game with bubbles is told ${pushes.length} times how they carry it`)
          continue
        }
        // All blocks around the player have bubbles, and nothing beside them has.
        if (bubbles.length < BUBBLES[0] || bubbles.length > BUBBLES[1]) ctx.problem(`${ground}: told ${bubbles.length} times of bubbles in a second`)
        const astray = bubbles.find(b => Math.hypot(b.x - HOME.x - 0.5, b.z - HOME.z - 0.5) > 0.6)
        if (astray) ctx.problem(`${ground}: bubbles at ${astray.x} ${astray.y} ${astray.z}`)
        if (pushes.length < 10) ctx.problem(`${ground}: told only ${pushes.length} times how the bubbles carry the player`)
        // They bring the player to 0.7 blocks per tick up, or 0.3 down, and never any faster.
        const most = Math.max(...pushes.map(v => v * sign))
        if (pushes.some(v => v * sign < 0) || most < 0.1 || most > 0.701) ctx.problem(`${ground}: carried by ${JSON.stringify(pushes)}`)
      }
      // In still water nothing is said.
      await server.setBlock(at(0, 0, 0), 'stone')
      ctx.touch(at(0, 0, 0), 'stone')
      await ctx.idle(1000)
      heard = []
      rising = []
      await through(ctx, line(client.position(), { x: 0, y: 0.05, z: 0 }, 10))
      await ctx.idle(200)
      if (heard.length) ctx.problem(`still water carries the player ${heard.length} times`)
      if (rising.length) ctx.problem(`still water has bubbles ${rising.length} times`)
      return seen
    } finally {
      quiet()
      await shaft('air', 'air')
      await server.setBlock(at(0, 0, 0), 'air')
      ctx.touch(at(0, 0, 0), 'air')
      await server.order(`tp ${me} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
      await server.ask(`effect give ${me} minecraft:instant_health 1 5 true`)
    }
  }
}
