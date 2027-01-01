// A second player in a scene: a bot, for what one player sees of another.

import { aim } from './player.js'

const NAME = 'Other'

/** `visit` lets a bot in and gives it back, as `lib/pack-visitor.js` does. */
export function another (visit) {
  let bot = null
  let rowing
  return {
    /** Stands at `stand` and looks at `look`, both as for the player, with `item` in the main hand. In at its first call. */
    async stands (t, { stand, look, item }) {
      bot ??= (await visit(NAME)).bot
      const [yaw, pitch] = aim(stand, look)
      t.server.command(`tp ${NAME} ${stand[0]} ${stand[1] + t.server.feet} ${stand[2]} ${yaw} ${pitch}`)
      if (item) t.server.command(`item replace entity ${NAME} weapon.mainhand with minecraft:${item}`)
      await t.sleep(500)
    },
    /** Holds the use button, or lets go of it, or sneaks and stands up again. Nothing says so but this, so a use that the game goes on with by itself stays one. */
    does (what) {
      if (!bot) throw new Error('the other player is not there yet')
      if (what === 'press') return bot.press(0)
      if (what === 'press other hand') return bot.press(1)
      if (what === 'release') return bot.letGo()
      if (what === 'sneak' || what === 'stand up') return bot.send('player_input', { inputs: { shift: what === 'sneak' } })
      throw new Error(`the other player can't ${what}`)
    },
    /** Says a command, such as the one of a plugin that gives them a claim or a shop. */
    async says (t, command) {
      if (!bot) throw new Error('the other player is not there yet')
      if (!command.startsWith('/')) throw new Error('the other player only says commands, which begin with a slash')
      bot.send('chat_command', { command: command.slice(1).replaceAll('{player}', t.name) })
      await t.sleep(500)
    },
    /**
     * Rows the boat they sit in from `rows` on for `ms`, by `speed` blocks a tick, while its way goes from the first to the last angle of `yaw`: both oars, and then
     * neither. The steps after it run meanwhile.
     */
    row ({ rows: [x, y, z], yaw: [from, to], ms, speed = 0.2 }) {
      if (!bot) throw new Error('the other player is not there yet')
      const ticks = Math.round(ms / 50)
      let tick = 0
      bot.send('steer_boat', { leftPaddle: true, rightPaddle: true })
      clearInterval(rowing)
      rowing = setInterval(() => {
        const yaw = from + (to - from) * tick / ticks
        x -= Math.sin(yaw * Math.PI / 180) * speed
        z += Math.cos(yaw * Math.PI / 180) * speed
        bot.send('vehicle_move', { x, y, z, yaw, pitch: 0, onGround: false })
        if (tick++ < ticks) return
        clearInterval(rowing)
        bot.send('steer_boat', { leftPaddle: false, rightPaddle: false })
      }, 50)
    },
    quit: async () => {
      clearInterval(rowing)
      await bot?.quit()
    }
  }
}
