// The world border moves on the client by itself: the server sends where it is, where it goes and how
// long that takes. The size the client has it at must be the server's all the way, for a player who is
// there when it starts and for one who joins on the way. So must the time of its warning.
import { listen } from '../player.js'

// 1.21.11 counts the times in ticks. Older clients count the movement in milliseconds and the
// warning in seconds.
const TICKS = 774

class Border {
  constructor (protocol) {
    Object.assign(this, { protocol, from: 0, to: 0, ms: 0, at: 0, warning: null })
  }

  move (from, to, time) {
    const ms = Number(time) * (this.protocol >= TICKS ? 50 : 1)
    Object.assign(this, { from, to, ms, at: Date.now() })
  }

  warn (time) { this.warning = this.protocol >= TICKS ? time / 20 : time }

  /** How wide the client has the border now. */
  size () {
    const done = this.ms > 0 ? Math.min(1, (Date.now() - this.at) / this.ms) : 1
    return this.from + (this.to - this.from) * done
  }

  see (name, d) {
    // Up to 1.16.5 it is one packet with an action: size, move, centre, all of it, warning time, distance.
    if (name === 'world_border') {
      if (d.action === 0) this.move(d.radius, d.radius, 0)
      if (d.action === 1 || d.action === 3) this.move(d.old_radius, d.new_radius, d.speed)
      if (d.action === 3 || d.action === 4) this.warn(d.warning_time)
    }
    if (name === 'initialize_world_border' || name === 'world_border_lerp_size') this.move(d.oldDiameter, d.newDiameter, d.speed)
    if (name === 'initialize_world_border' || name === 'world_border_warning_delay') this.warn(d.warningTime)
    if (name === 'world_border_size') this.move(d.diameter, d.diameter, 0)
  }
}

const SPEED = 20
const SECONDS = 12

export default {
  name: 'border',
  timeoutMs: 45000,
  async run (ctx) {
    const { client, server, protocol } = ctx
    const late = (ctx.options.latency ?? 0) / 1000
    const rows = []
    const border = new Border(protocol)
    const stop = listen(client, (name, data) => border.see(name, data))
    const check = async (when, of) => {
      const answer = (await server.ask('worldborder get')).join(' ')
      const wide = Number(/([\d.]+) block/.exec(answer)?.[1])
      const shown = of.size()
      rows.push({ when, server: wide, client: Math.round(shown * 10) / 10 })
      // Half a second, and what the answer and the packet were on their way.
      if (!(Math.abs(shown - wide) <= SPEED * (0.5 + 2 * late))) ctx.problem(`${when}: the client has the border ${shown.toFixed(1)} blocks wide, the server ${wide}`, ctx.packets(/border/))
    }
    let guest
    try {
      await server.order('worldborder set 200')
      if (!await ctx.until(() => border.size() === 200)) ctx.problem(`the client has the border ${border.size()} blocks wide, not 200`)
      await server.order('worldborder warning time 40s')
      if (!await ctx.until(() => border.warning === 40)) ctx.problem(`the client warns ${border.warning} seconds ahead, not 40`, ctx.packets(/border/))

      await server.order(`worldborder set ${200 + SPEED * SECONDS} ${SECONDS}s`)
      if (!await ctx.until(() => border.to === 200 + SPEED * SECONDS)) ctx.problem('the client is not told that the border moves')
      await ctx.idle(3000)
      await check('on the way', border)

      const theirs = new Border(protocol)
      guest = new client.constructor({ port: client.port, protocol, username: 'RefractEdge', trace: null, report: { parseErrors: [], handlerErrors: [], announced: null }, log: () => {} })
      listen(guest, (name, data) => theirs.see(name, data))
      await guest.connect()
      if (!await ctx.until(() => theirs.to)) ctx.problem('a player who joins is not told about the border')
      await check('for a player who joined on the way', theirs)
      if (theirs.warning !== 40) ctx.problem(`a player who joins is warned ${theirs.warning} seconds ahead, not 40`)
      await ctx.idle(1000)
      await check('later on the way', border)
      return { summary: rows.map(r => `${r.when} ${r.client} of ${r.server}`).join(', '), rows }
    } finally {
      stop()
      await guest?.quit().catch(() => {})
      await server.ask('worldborder warning time 15s')
      await server.ask('worldborder set 59999968')
    }
  }
}
