import { at } from '../context.js'
import { containerDiff, holdings, openScreen } from '../containers.js'

const WINDOWS = 105

// A pickup can arrive for the chest after the player has closed it. Play at 100 ms each way.
// See which window got the new count, how long it was missing and what brought it back.
export const pickupAtClose = {
  name: 'pickup-at-close',
  onRequest: true,
  timeoutMs: 90000,
  async run (ctx) {
    const { client, server, username } = ctx
    const pos = at(0, 0, 2)
    await ctx.put(pos, 'chest')
    const open = () => openScreen(ctx, 'chest', () => client.use(pos), { kind: 'generic_9x3' })
    const pickup = n => server.order(`execute at ${username} run summon minecraft:item ~ ~ ~ {Item:{id:"minecraft:cobblestone",count:${n}},PickupDelay:0s}`)
    const shown = () => ctx.shown(36)?.count
    const actual = async () => (await server.inventory())[36]?.count
    const wait = 500 + (ctx.options.latency ?? 0)
    const rows = []
    for (const after of ['click', 'open', 'pickup']) {
      await ctx.give(36, 'cobblestone', 61)
      await client.select(1)
      const chest = await open()
      if (!chest) return
      const start = client.packets.length
      await pickup(2)
      const closed = Date.now()
      client.closeWindow()
      await ctx.idle(wait)
      const row = { after, shown: shown(), server: await actual() }
      if (row.server !== 63) ctx.problem(`the server has ${row.server} after picking up two, expected 63`)
      if (row.shown !== row.server) await ctx.until(() => shown() === row.server, 5000)
      row.ms = Date.now() - closed
      row.before = shown()
      row.chest = client.packets.slice(start)
        .filter(p => p.name === 'set_slot' && p.data.windowId === chest.id && p.data.slot === chest.at(36))
        .map(p => ({ ms: p.at - closed, item: ctx.shownRaw(p.data.item) }))
      row.own = ctx.counts(36, closed)
      if (row.before !== row.server) ctx.problem(`before ${after}, the hotbar still shows ${row.before} of ${row.server} after ${row.ms} ms`, row)
      if (after === 'click') {
        await client.clickAs(36, 0, 0)
        await ctx.idle(wait)
        row.cursor = ctx.shownRaw(client.cursor())
        await client.clickAs(36, 0, 0)
        client.closeInventory()
      } else if (after === 'open') {
        if (!await open()) return
        row.open = shown()
        client.closeWindow()
      } else await pickup(1)
      await ctx.idle(wait)
      row.end = { shown: shown(), server: await actual() }
      if (row.end.server !== (after === 'pickup' ? 64 : 63) || row.end.shown !== row.end.server) ctx.problem(`after ${after}, the hotbar shows ${row.end.shown}, the server has ${row.end.server}`, row)
      rows.push(row)
    }
    return { rows }
  }
}

// Every way a window ends, with a stack still on the cursor.
export default {
  name: 'closing',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client } = ctx
    const pos = at(0, 0, 2)
    const start = async (block, kind) => {
      await server.order(`clear ${ctx.username}`)
      await server.setBlock(pos, 'air')
      await server.ask('kill @e[type=minecraft:item]')
      await ctx.put(pos, block)
      ctx.touched.clear()
      await ctx.give(36, 'dirt', 10)
      const screen = await openScreen(ctx, block, () => client.use(pos), { kind })
      if (!screen) return null
      client.clickAs(screen.at(36), 1, 0, screen)
      await ctx.idle(200)
      return screen
    }
    const after = async (what, closes, { gone = 0 } = {}) => {
      if (closes && !await ctx.until(() => !client.screen, 2000)) { ctx.problem(`${what}: the window stayed open`); client.closeWindow() }
      await ctx.idle(600)
      const have = await holdings(ctx)
      if ((have.dirt ?? 0) !== 10 - gone) ctx.problem(`${what}: ${have.dirt ?? 0} dirt left of 10`)
      if (client.cursor()) ctx.problem(`${what}: something is still on the cursor`)
      await ctx.compare(200)
    }

    const chest = 'chest[facing=south]'
    if (await start(chest, 'generic_9x3')) { client.closeWindow(); await after('closed by the player', false) }
    if (await start(chest, 'generic_9x3')) { await server.setBlock(pos, 'air'); await after('the chest breaks', true) }
    if (await start('crafting_table', 'crafting')) {
      client.clickAs(5, 0, 0, client.screen)
      await ctx.idle(200)
      await server.setBlock(pos, 'air')
      await after('the crafting table breaks with a full grid', true)
    }
    if (await start(chest, 'generic_9x3')) {
      await server.order(`tp ${ctx.username} 8.5 -60 -14.5 0 0`)
      await after('taken far away', true)
      await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
      await ctx.idle(500)
    }

    // One window straight after another, without closing the first.
    const beside = at(2, 0, 2)
    await server.setBlock(beside, 'barrel{Items:[{Slot:2b,id:"minecraft:stone",count:9}]}')
    if (await start(chest, 'generic_9x3')) {
      const second = await openScreen(ctx, 'a second window', () => client.use(beside), { kind: 'generic_9x3' })
      if (second) for (const d of await containerDiff(ctx, second, [{ pos: beside, slots: 27 }])) ctx.problem(`a second window: ${d}`)
      client.closeWindow()
      await after('a second window', false)
    }

    // Windows are numbered to 100 and then from 1 again. The title of a crafting table is short.
    await server.order(`clear ${ctx.username}`)
    await ctx.put(pos, 'crafting_table')
    for (let n = 1; n <= WINDOWS; n++) {
      const { opened } = client.screens
      client.use(pos)
      if (!await ctx.until(() => client.screens.opened !== opened && client.screen, 2000)) { ctx.problem(`window ${n} of ${WINDOWS} in a row: it did not open`); break }
      client.closeWindow()
    }

    // Dying drops everything, the cursor's stack too.
    if (await start(chest, 'generic_9x3')) {
      await server.order(`kill ${ctx.username}`)
      if (!await ctx.until(() => !client.screen, 3000)) ctx.problem('death: the window stayed open')
      if (!await ctx.until(async () => !client.dead() && await server.data('Health') > 0, 6000)) ctx.problem('death: the client did not respawn')
      await ctx.idle(1000)
      if (client.cursor()) ctx.problem('death: something is still on the cursor')
      await ctx.compare(300)
    }
  }
}
