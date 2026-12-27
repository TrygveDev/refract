// Slow Falling and Levitation. A game that knows an effect works out by itself how it moves with it. One from 1.9 to 1.12.2 is given a Levitation below zero
// for Slow Falling, which does the same, and 1.8 has neither and is told each speed (`engine/steps/s340_393/falls.calx`). A bot's game does nothing of this, so this
// looks at what it is told. `falls.json` has Mojang's own games fall and rise.
import { HOME } from '../context.js'
import { asTold, line, listen, registry, through } from '../player.js'

/** The first protocols with Levitation and with Slow Falling. */
const LEVITATION = 107
const SLOW_FALLING = 393
const HIGH = 12
const UNIT = 8000

export default {
  name: 'falls',
  timeoutMs: 45000,
  async run (ctx) {
    const { server, client, protocol, username: me } = ctx
    const number = name => registry(client, 'effects').find(e => e.name === name)?.id
    const [levitation, slowFalling] = ['Levitation', 'SlowFalling'].map(number)
    // Its effects by number, with the levels as they came. A level is a signed byte, and counts from 0.
    const levels = new Map()
    // The speeds up or down it is told.
    let speeds = []
    const quiet = listen(client, (name, p) => {
      if (p?.entityId !== client.selfId()) return
      if (name === 'entity_velocity') speeds.push((p.velocityY ?? p.velocity.y) / UNIT)
      if (name === 'entity_effect') levels.set(p.effectId, [...levels.get(p.effectId) ?? [], (p.amplifier << 24 >> 24) + 1])
      if (name === 'remove_entity_effect') levels.set(p.effectId, [...levels.get(p.effectId) ?? [], 0])
    })
    const older = protocol >= LEVITATION && protocol < SLOW_FALLING
    const told = () => levels.get(levitation) ?? []
    // Up into the air, and six blocks down. Gives what was said of Levitation on the way.
    const fall = async () => {
      await server.order(`tp ${me} ${HOME.x + 0.5} ${HOME.y + HIGH} ${HOME.z + 0.5} 0 0`)
      await ctx.idle(200)
      levels.delete(levitation)
      speeds = []
      await through(ctx, line(client.position(), { x: 0, y: -0.2, z: 0 }, 30))
      const carried = speeds
      if (protocol >= LEVITATION && carried.length) ctx.problem(`a game with Levitation is told ${carried.length} speeds`)
      return protocol >= LEVITATION ? told() : carried
    }
    const seen = {}
    try {
      seen.without = await fall()
      if (seen.without.length) ctx.problem(`a player without the effect gets Levitation or speeds: ${seen.without}`)
      await server.order(`effect give ${me} minecraft:slow_falling 30 0`)
      await ctx.idle(300)
      if (protocol >= SLOW_FALLING && !levels.get(slowFalling)?.length) ctx.problem('the client never hears of its Slow Falling')
      seen.slow = await fall()
      if (protocol < LEVITATION) {
        // As ever for the first blocks, so the first one told is that of a player who has fallen for a while. Then as slowly as the newest game, which falls half a
        // block in a tick at most. How many there are says nothing: the bot hangs in the air at the end, and is told one for as long as it does.
        if (seen.slow.length < 10 || seen.slow[0] > -0.1 || seen.slow.some(v => v >= 0 || v < -0.5)) ctx.problem(`the speeds of a slow fall are ${seen.slow}`)
      } else if (!older && seen.slow.length) ctx.problem(`a game that needs none gets Levitation ${seen.slow}`)
      if (older) {
        // Each is a step below the one before. The game takes none that is lower than what it has, so that one goes first.
        const steps = seen.slow.filter(n => n !== 0)
        if (steps.length < 3 || steps.some((n, i) => n >= (steps[i - 1] ?? 0))) ctx.problem(`the levels of a slow fall are ${steps}`)
        if (seen.slow.some((n, i) => n !== 0 && seen.slow[i - 1])) ctx.problem(`a level comes while the one before is still there, and the game doesn't take it: ${seen.slow}`)
        // On the ground none is left, so a jump is as high as ever.
        await server.order(`tp ${me} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 0 0`)
        if (!await ctx.until(() => told().at(-1) === 0, 2000)) ctx.problem(`a player on the ground still has Levitation ${told().at(-1)}`)
      }
      // The server's own goes before it.
      if (protocol >= LEVITATION) {
        levels.delete(levitation)
        await server.order(`effect give ${me} minecraft:levitation 30 2`)
        await ctx.until(() => told().length, 1000)
        await through(ctx, line(client.position(), { x: 0, y: 0.1, z: 0 }, 20))
        seen.levitation = told()
        if (seen.levitation.join() !== '3') ctx.problem(`the server's Levitation of level 3 arrives as ${seen.levitation}`)
      } else {
        await server.order(`effect give ${me} minecraft:levitation 30 2`)
        await ctx.idle(300)
        speeds = []
        // Each speed goes on from the move before it, so the bot has to go as it is told. A tick without a word is one of its own game's.
        let heard = 0
        await asTold(ctx, 60, v => heard < speeds.length ? { x: 0, y: speeds[(heard = speeds.length) - 1], z: 0 } : { x: 0, y: (v.y - 0.08) * 0.98, z: 0 }, { floor: HOME.y - 1 })
        seen.levitation = speeds
        // The first ones are for a player who still falls, or hangs where they are. It comes to 0.136 blocks in a tick and never goes above. After a tick without a word it takes some more to be there again.
        const last = speeds.slice(-20)
        const there = last.filter(v => Math.abs(v - 0.136) < 0.02).length
        if (last.length < 20 || there < 10 || last.some(v => v > 0.156)) ctx.problem(`the speeds of Levitation of level 3 are ${speeds}`)
      }
      return seen
    } finally {
      quiet()
      await server.ask(`effect clear ${me}`)
      await server.order(`tp ${me} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
      await server.ask(`effect give ${me} minecraft:instant_health 1 5 true`)
    }
  }
}
