import { describe } from '../context.js'
import { clientStack } from '../items.js'

const MOVES = [[20], [21], [21], [22], [22], [-999, 1], [23]]

export default {
  name: 'fast-clicks',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    // Clicks that leave before the server has answered the one before, as on any connection with
    // some delay. A late answer must not leave a stack on the cursor or in a slot.
    const rows = []
    for (const gap of [0, 0, 0, 0, 30, 30, 30, 60, 60]) {
      await server.ask(`clear ${ctx.username}`)
      await server.ask('kill @e[type=minecraft:item]')
      await ctx.until(() => client.slots().every(s => !clientStack(ctx.protocol, s)) && !client.cursor(), 1000)
      await ctx.give(20, 'birch_log', 16)
      for (const click of MOVES) {
        await client.click(...click)
        if (gap) await ctx.idle(gap)
      }
      const right = await ctx.until(() => !client.cursor() && ctx.shown(23)?.count === 15, 800)
      if (!right) await ctx.idle(700)
      const held = clientStack(ctx.protocol, client.cursor())
      const row = { gap, cursor: describe(held), slot23: describe(ctx.shown(23)), server: describe((await server.inventory())[23]) }
      rows.push(row)
      if (row.server !== '15 birch_log') ctx.problem(`${MOVES.length} clicks ${gap} ms apart: the server has ${row.server} in slot 23, not 15 birch_log`)
      if (held) ctx.problem(`${MOVES.length} clicks ${gap} ms apart: ${row.cursor} stays on the client's cursor`)
      else if (!right) ctx.problem(`${MOVES.length} clicks ${gap} ms apart: the client shows ${row.slot23} in slot 23, not 15`)
      // Closing the window puts the cursor's stack away on the client too.
      client.closeInventory()
    }
    await server.ask(`clear ${ctx.username}`)
    return { rows }
  }
}
