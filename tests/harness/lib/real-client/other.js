// A second player in a scene: a bot, for what one player sees of another.

import { aim } from './player.js'

const NAME = 'Other'

/** `visit` lets a bot in and gives it back, as `lib/pack-visitor.js` does. */
export function another (visit) {
  let bot = null
  return {
    /** Stands at `stand` and looks at `look`, both as for the player, with `item` in the main hand. In at its first call. */
    async stands (t, { stand, look, item }) {
      bot ??= (await visit(NAME)).bot
      const [yaw, pitch] = aim(stand, look)
      t.server.command(`tp ${NAME} ${stand[0]} ${stand[1] + t.server.feet} ${stand[2]} ${yaw} ${pitch}`)
      if (item) t.server.command(`item replace entity ${NAME} weapon.mainhand with minecraft:${item}`)
      await t.sleep(500)
    },
    /** Holds the use button, or lets go of it. Nothing says so but this, so a use that the game goes on with by itself stays one. */
    does (what) {
      if (!bot) throw new Error('the other player is not there yet')
      if (what === 'press') return bot.press(0)
      if (what === 'release') return bot.letGo()
      throw new Error(`the other player can't ${what}`)
    },
    quit: async () => { await bot?.quit() }
  }
}
