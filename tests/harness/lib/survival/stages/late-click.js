// A click whose second half comes late. An older game that doesn't know the block uses the item too, in the same tick (`used-once`). The line
// may lose that packet and send it again some 100 to 300 ms later, with all that came behind it, and it is still one click. Calcite takes it for one up to half a second
// late from ellipog/calcite#2698 on, and for two before. So this only runs when asked for until that is the oldest Calcite the bots play on.
import { at, spot } from '../context.js'
import { goesOn } from '../player.js'

const LATE = [100, 200, 300, 400]

export default {
  name: 'late-click',
  onRequest: true,
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client } = ctx
    const pos = at(0, 0, 2)
    ctx.touch(pos, 'air')
    /** What is left of five snowballs after `act` with a pot in front. */
    const left = async act => {
      await server.ask('kill @e[type=!minecraft:player]')
      await server.order(`setblock ${spot(pos)} air`)
      await server.setBlock(pos, 'decorated_pot')
      await server.order(`clear ${ctx.username}`)
      const shown = await ctx.until(() => { const b = client.block(pos); return b && !b.air ? b.name : null }, 3000)
      if (shown === 'decorated_pot') return null
      await ctx.give(36, 'snowball', 5)
      await client.select(0)
      await act()
      await ctx.idle(350)
      return server.count('snowball')
    }
    const seen = {}
    // A snowball that is thrown breaks the pot, and now and then the player picks up the one that was in it.
    await server.order('gamerule minecraft:projectiles_can_break_blocks false')
    try {
      for (const late of LATE) {
        const n = await left(() => goesOn(client, () => client.use(pos, 2), () => client.useItem(), late))
        if (n === null) return 'a game that has the pot stops at it'
        seen[`${late} ms late`] = n
        if (n !== 4) ctx.problem(`one click with its second half ${late} ms late leaves ${n} snowballs of 5, not 4`)
      }
      // A game that has the block takes the click itself, and swings. What the player does next is another click, though they haven't moved.
      const own = await left(async () => { await client.use(pos, 2); await ctx.idle(250); client.useItem() })
      if (own !== 3) ctx.problem(`a snowball thrown 250 ms after a click the game itself took leaves ${own} of 5, not 3`)
      const two = await left(async () => { for (let n = 0; n < 2; n++) { await goesOn(client, () => client.use(pos, 2), () => client.useItem()); await ctx.idle(100) } })
      if (two !== 3) ctx.problem(`two clicks 100 ms apart leave ${two} snowballs of 5, not 3`)
      return { ...seen, own, two }
    } finally {
      await server.ask('gamerule minecraft:projectiles_can_break_blocks true')
      await server.order(`setblock ${spot(pos)} air`)
      await server.order(`clear ${ctx.username}`)
    }
  }
}
