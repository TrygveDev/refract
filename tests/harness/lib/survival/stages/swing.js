// The arm. A second player must see it move once for each thing the player does, and all the while the
// player digs. Up to 26.2 a client tells of every swing; from 26.3 the server makes some itself.
// The player's own game must be told of none that it makes by itself, or a slow line shows it twice (`engine/own_hands.calx`).
import { HOME, at } from '../context.js'
import { hit, listen, summon, swing } from '../entities.js'
import { listen as hear, watcher } from '../player.js'

/** The first version whose client swings when it drops something (`Minecraft.handleKeybinds`), and the last. */
const DROPS = [573, 776]
/** The only version whose game leaves the swing for bone meal to the server (26.1, `BoneMealItem.useOn`), and the last that answers each swing it is told of (`LocalPlayer.swing`). */
const LEAVES = 775
const ANSWERS = 776
const DIG_MS = 1500
const MAIN_HAND = 0

/** Whether a packet says that `id` swung the main arm, in the form of the version that reads it. */
export function isSwing ({ name, data }, id) {
  if (data?.entityId !== id) return false
  return name === 'swing_animation' ? data.hand === MAIN_HAND || data.hand === 'main_hand' : name === 'animation' && data.animation === 0
}

/**
 * How often the arm moves for someone who gets a swing at each of these times. Swings of one tick are
 * one move: the server sends two for one use of a block (`handleUseItemOn` in the 26.4.1 jar).
 */
export const moves = times => times.filter((at, i) => i === 0 || at - times[i - 1] > 25).length

export default {
  name: 'swing',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    const latency = ctx.options.latency ?? 0
    const mine = listen(client)
    const other = await watcher(ctx)
    const theirs = listen(other.client)
    const id = client.selfId()
    const seen = {}
    const deaf = client.protocol <= ANSWERS ? hear(client, (name, data) => { if (isSwing({ name, data }, id)) swing(client) }) : () => {}
    // The deed without the swing that the bots put behind each.
    const still = async act => {
      const [on, how] = client.bot ? [client.bot, 'swingArm'] : [client, 'wave']
      const was = on[how]
      on[how] = () => {}
      try { await act() } finally { on[how] = was }
    }
    // Whether the player's own game is told to move the arm as often as is right.
    const told = (what, start, times) => {
      const own = moves(mine.since(start, /^(animation|swing_animation)$/).filter(p => isSwing(p, id)).map(p => p.at))
      seen[`${what}, told`] = own
      if (own !== times) ctx.problem(`${what}: the player's own game is told of ${own} swings, not ${times}`, ctx.packets(/animation|block_place|use_entity/, start))
    }
    const look = async (what, act, right) => {
      const start = Date.now()
      await act()
      await ctx.idle(500 + latency)
      const swings = moves(theirs.since(start, /^(animation|swing_animation)$/).filter(p => isSwing(p, id)).map(p => p.at))
      seen[what] = swings
      if (!right(swings)) ctx.problem(`${what}: another player sees the arm swing ${swings} times`, ctx.packets(/arm_animation|punch|block_dig|attack|use_entity|block_place/, start))
    }
    const once = n => n === 1

    try {
      await look('a click into the air', () => swing(client), once)
      const cow = await summon(ctx, mine, 'cow', { x: HOME.x + 0.5, z: HOME.z - 1.5 })
      await look('a hit', () => hit(client, cow.id), once)
      await server.ask(`kill ${cow.selector}`)

      await client.select(8)
      const log = at(2, 0, 0)
      if (await ctx.put(log, 'oak_log')) {
        // Half of what it takes by hand. The arm starts over about every four ticks.
        await look('digging', () => client.dig(log, { ms: DIG_MS }), n => n >= 4)
        await server.setBlock(log, 'air')
      }

      const field = at(0, 0, 2)
      const wheat = { ...field, y: field.y + 1 }
      await ctx.give(36, 'bone_meal', 8)
      await client.select(0)
      if (await ctx.put(field, 'farmland') && await ctx.put(wheat, 'wheat')) {
        const start = Date.now()
        await look('bone meal', () => client.protocol === LEAVES ? still(() => client.use(wheat)) : client.use(wheat), once)
        // From 26.3 on the server tells the game all the same, as on Mojang's own server.
        told('bone meal', start, client.protocol > ANSWERS || client.protocol === LEAVES ? 1 : 0)
      }
      await server.setBlock(wheat, 'air')
      await server.setBlock(field, 'air')
      await ctx.give(36, 'wheat', 8)
      const fed = await summon(ctx, mine, 'cow', { x: HOME.x + 0.5, z: HOME.z - 1.5 })
      const start = Date.now()
      await look('feeding', () => still(() => client.useEntity(fed.id)), once)
      told('feeding', start, 1)
      await server.ask(`kill ${fed.selector}`)

      await ctx.give(36, 'dirt', 8)
      await client.select(0)
      const top = at(-2, 0, 0)
      ctx.touch(top, 'dirt')
      await look('placing a block', () => client.place({ ...top, y: top.y - 1 }, 1), once)
      await look('dropping an item', () => {
        client.dropHeld(false)
        if (client.protocol >= DROPS[0] && client.protocol <= DROPS[1]) swing(client)
      }, once)
    } finally {
      deaf()
      mine.stop()
      theirs.stop()
      await other.quit()
      await server.ask('kill @e[type=minecraft:item]')
    }
    return seen
  }
}
