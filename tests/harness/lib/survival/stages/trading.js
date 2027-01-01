import { at } from '../context.js'
import { act, openScreen } from '../containers.js'
import { describe, stackProblems, clientStack } from '../items.js'
import { entityData } from '../entities.js'
import { Mirror } from '../player.js'
import { chooseTrade } from '../menu.js'

const OFFERS = [
  { buy: ['emerald', 1], sell: ['bread', 3] },
  { buy: ['wheat', 20], sell: ['emerald', 1] },
  { buy: ['emerald', 2], buyB: ['book', 1], sell: ['crossbow', 1] },
  { buy: ['pale_oak_log', 4], sell: ['copper_ingot', 6] }
]
const tag = ([id, count]) => `{id:"minecraft:${id}",count:${count}}`
const stack = ([name, count]) => ({ name, count, components: {} })

export default {
  name: 'trading',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    const pos = at(0, 0, 2)
    const recipes = OFFERS.map(o => `{buy:${tag(o.buy)},${o.buyB ? `buyB:${tag(o.buyB)},` : ''}sell:${tag(o.sell)},maxUses:9,uses:0,rewardExp:1b,xp:1}`)
    await server.order(`summon minecraft:villager ${pos.x}.5 ${pos.y} ${pos.z}.5 {NoAI:1b,Silent:1b,VillagerData:{type:"minecraft:plains",profession:"minecraft:farmer",level:2},Offers:{Recipes:[${recipes.join(',')}]}}`)
    await ctx.give(36, 'emerald', 10)
    await ctx.give(37, 'book', 1)
    const id = await ctx.until(() => client.entityAt({ x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 }), 3000)
    if (!id) throw new Error('the villager never reached the client')
    const screen = await openScreen(ctx, 'villager', () => client.useEntity(id), { kind: 'merchant' })
    if (!screen) return
    if (!await ctx.until(() => screen.trades?.length, 2000)) return ctx.problem('the window has no trades', ctx.packets(/window|trade|custom_payload/))
    if (screen.trades.length !== OFFERS.length) ctx.problem(`the window has ${screen.trades.length} trades, the villager ${OFFERS.length}`)
    const cost = t => t && ('itemCount' in t || t.present !== undefined || t.blockId !== undefined ? t : { ...t, itemId: t.itemId ?? t.id, itemCount: t.count })
    for (const [n, want] of OFFERS.entries()) {
      const t = screen.trades[n]
      if (!t) continue
      for (const [part, server, raw] of [['takes', want.buy, t.inputItem1], ['takes also', want.buyB, t.inputItem2], ['gives', want.sell, t.outputItem]]) {
        for (const p of stackProblems(ctx.protocol, server ? stack(server) : null, cost(raw))) ctx.problem(`trade ${n + 1} ${part}: ${p}`)
      }
      if (t.tradeDisabled) ctx.problem(`trade ${n + 1} shows as used up`)
    }
    const click = (slot, button = 0, mode = 0) => client.clickAs(slot, button, mode, screen)
    const step = (does, fn) => act(ctx, does, screen, [], fn, { exact: false })
    // The server puts the payment in the window as an offer is chosen. Before 1.14 the client did not
    // expect that, but takes it.
    await step('choose the bread', () => chooseTrade(client, 0))
    const bread = await ctx.until(() => screen.read(2), 1500)
    for (const p of stackProblems(ctx.protocol, stack(OFFERS[0].sell), bread)) ctx.problem(`the bread to take: ${p}`)
    await step('take the bread', () => { click(2); click(screen.at(20)) })
    if (await server.count('bread') !== 3) ctx.problem(`the server has ${await server.count('bread')} bread after one trade, not 3`)
    await step('take all there is', () => click(2, 0, 1))
    const bought = await server.count('bread')
    if (bought <= 3) ctx.problem(`a shift click on the result bought nothing more: ${bought} bread`)
    await ctx.idle(200)
    client.closeWindow()
    await ctx.idle(400)
    const [paid, had] = [bought / 3, await server.count('emerald')]
    if (had !== 10 - paid) ctx.problem(`${paid} trades for ${bought} bread left ${had} of 10 emeralds`)
    return { bought, shown: describe(clientStack(ctx.protocol, bread)) }
  }
}

// An evening on 1.21.10 looked like six emeralds paid for no bread. The player died with the offer selected.
// Even with keep_inventory a merchant's unpaid inputs fall on the ground. Look there before calling it a loss.
export const tradeAtDeath = {
  name: 'trade-at-death',
  onRequest: true,
  timeoutMs: 45000,
  async run (ctx) {
    const { server, client, username } = ctx
    const pos = at(0, 0, 2)
    const villager = '@e[type=minecraft:villager,tag=seller,limit=1]'
    const emeralds = '@e[type=minecraft:item,nbt={Item:{id:"minecraft:emerald"}},limit=1]'
    const mine = new Mirror(client)
    try {
      await server.order('gamerule minecraft:keep_inventory true')
      await server.order(`summon minecraft:villager ${pos.x}.5 ${pos.y} ${pos.z}.5 {Tags:["seller"],NoAI:1b,VillagerData:{type:"minecraft:plains",profession:"minecraft:farmer",level:2},Offers:{Recipes:[{buy:${tag(OFFERS[0].buy)},sell:${tag(OFFERS[0].sell)},maxUses:99,uses:0,rewardExp:0b,xp:0}]}}`)
      await ctx.give(42, 'emerald', 6)
      await client.select(6)
      const id = await ctx.until(() => client.entityAt({ x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 }, 1, 'villager'))
      if (!id) throw new Error('the villager never reached the client')
      const screen = await openScreen(ctx, 'villager', () => client.useEntity(id), { kind: 'merchant' })
      if (!screen || !await ctx.until(() => screen.trades?.length)) throw new Error('the villager showed no trades')
      chooseTrade(client, 0)
      if (!await ctx.until(() => screen.read(2))) throw new Error('the bread was never offered')
      const offered = describe(clientStack(ctx.protocol, screen.read(2)))
      const held = await server.count('emerald')
      if (held !== 0) ctx.problem(`the merchant took only ${6 - held} emeralds into the window`)
      const before = mine.respawns
      await server.order(`kill ${username}`)
      if (!await ctx.until(() => mine.respawns > before, 6000)) throw new Error('the player never respawned')
      const recipe = await entityData(server, villager, 'Offers.Recipes[0]')
      if (!recipe) throw new Error('the offer was gone after the player died')
      const uses = recipe.uses ?? 0
      const floor = await entityData(server, emeralds, 'Item.count') ?? 0
      const kept = await server.count('emerald')
      const bread = await server.count('bread')
      if (uses || bread || kept + floor !== 6) ctx.problem(`after death, ${uses} trades, ${bread} bread, ${kept} emeralds kept and ${floor} on the ground`)
      // The emeralds are still flying when a player nearby respawns quickly.
      if (floor) {
        const landed = await ctx.until(async () => {
          const where = await entityData(server, emeralds, 'Pos')
          return where?.[1] <= pos.y + 0.05 && where
        })
        if (landed) await server.order(`tp ${username} ${landed.join(' ')}`)
      }
      if (!await ctx.until(async () => await server.count('emerald') === 6, 5000)) ctx.problem('the player never got the six emeralds back')
      await ctx.compare(500)
      return { offered, uses, floor, kept, bread, recovered: await server.count('emerald') }
    } finally {
      mine.stop()
      await server.ask('gamerule minecraft:keep_inventory false')
      await server.ask(`kill ${villager}`)
    }
  }
}
