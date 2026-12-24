// Gliding with an elytra, from 1.9 on: the server hears it start, lets the player glide without taking
// a move back, tells the client that it glides, and hears it land. A rocket is used on the way. Up to 1.11 the client has to be told
// how it pulls (`engine/steps/s315_316/rockets.calx`), as `rockets.json` has Mojang's own games fly.
import { HOME } from '../context.js'
import { Mirror, action, flags, line, listen, send, through } from '../player.js'

/** The first protocol, 1.11.1, whose game works out for itself how a rocket pulls. A rocket lasts for at least 20 ticks. */
const PULLED = 316
const BURNS = 20
/** What an `entity_velocity` of those games says, in blocks per tick. */
const speedOf = d => ({ x: (d.velocityX ?? d.velocity.x) / 8000, y: (d.velocityY ?? d.velocity.y) / 8000, z: (d.velocityZ ?? d.velocity.z) / 8000 })

export default {
  name: 'elytra',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, username: me } = ctx
    if (client.protocol < 107) return { skipped: 'there is no elytra before 1.9' }
    const mine = new Mirror(client)
    let heard = []
    const quiet = listen(client, (name, p) => { if (name === 'entity_velocity' && p.entityId === client.selfId()) heard.push(p) })
    const glides = async () => (await flags(server, ['is_fall_flying'])).length > 0
    const told = () => ((mine.data.get(0) ?? 0) & 0x80) !== 0
    const rows = []
    try {
      await server.order(`item replace entity ${me} armor.chest with minecraft:elytra`)
      await ctx.give(36, 'firework_rocket', 2)
      await server.order(`tp ${me} ${HOME.x}.5 ${HOME.y + 30} ${HOME.z}.5 0 10`)
      await ctx.idle(250)
      const before = mine.placed
      const mark = server.mark()
      let from = client.position()
      const fall = line(from, { x: 0, y: -0.4, z: 0 }, 4)
      await through(ctx, fall)
      action(client, 'start_fall_flying')
      from = fall.at(-1)
      const glide = line(from, { x: 0, y: -0.2, z: 0.7 }, 30)
      const way = through(ctx, glide)
      if (!await ctx.until(glides, 1200)) ctx.problem('the server does not hear that the player glides')
      if (!await ctx.until(told, 800)) ctx.problem('the client is not told that it glides')
      await way
      from = glide.at(-1)
      heard = []
      const fast = through(ctx, line(from, { x: 0, y: -0.1, z: 1.4 }, 20))
      if (client.bot) client.bot.activateItem()
      else send(client, 'use_item', { hand: 'main_hand', sequence: ++client.serial, rotation: { x: 0, y: 10 } })
      await fast
      if (await server.count('firework_rocket') !== 1) ctx.problem(`the rocket: the server has ${await server.count('firework_rocket')} left of 2`)
      if (!await glides()) ctx.problem('the player no longer glides after the rocket')
      from = client.position()
      // Each move in the air while the rocket burns has an answer, and the player looks 10 degrees down. The last ones come as the bot has stopped,
      // and are slower, as for somebody who has hit a wall.
      const pulls = heard
      const best = client.protocol < PULLED && pulls.length ? pulls.map(speedOf).reduce((a, b) => b.z > a.z ? b : a) : null
      if (client.protocol >= PULLED) {
        if (pulls.length) ctx.problem(`a game that knows how a rocket pulls is told so as well, ${pulls.length} times`)
      } else if (pulls.length < BURNS / 2) ctx.problem(`the client hears only ${pulls.length} times how the rocket pulls`)
      else if (Math.abs(best.x) > 0.05 || Math.abs(best.y + 0.29) > 0.1 || Math.abs(best.z - 1.66) > 0.15) ctx.problem(`the rocket pulls by ${JSON.stringify(best)}`)
      const down = from.y - HOME.y
      await through(ctx, line(from, { x: 0, y: -down / 40, z: 0.5 }, 40))
      const undone = mine.placed - before
      const refused = server.since(mark, /moved too quickly|moved wrongly/).length
      if (undone || refused) ctx.problem(`the server put the gliding player back ${undone} times and refused ${refused} moves`)
      await ctx.idle(500)
      if (await glides()) ctx.problem('the server still has the player gliding on the ground')
      if (told()) ctx.problem('the client is still told that it glides on the ground')
      const [x, y, z] = await server.data('Pos')
      const p = client.position()
      const off = Math.hypot(x - p.x, y - p.y, z - p.z)
      if (off > 0.2) ctx.problem(`after the landing the server has the player ${off.toFixed(2)} blocks away`)
      rows.push({ undone, refused, pulls: pulls.length, off, health: await server.data('Health') })
      await ctx.compare()
    } finally {
      quiet()
      mine.stop()
      await server.ask(`item replace entity ${me} armor.chest with minecraft:air`)
      await server.ask(`effect give ${me} minecraft:instant_health 1 5 true`)
    }
    return { rows }
  }
}
