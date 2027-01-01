// The shield in the other hand of who holds a spear, from 1.9 to 1.21.10. The newest game does nothing with it then, and an older one would raise it and walk too slowly to
// charge. So up to 1.21.4 shields rest as after an axe while the spear is in the hand, and from 1.21.5 on that one says itself that it doesn't block (engine/steps/s777_778/hand.calx).
// However the spear goes, the player's game has to be able to raise the shield again, and it stops a blow.
import { HOME } from '../context.js'
import { entityData, hit, listen as hear, summon } from '../entities.js'
import { clientStack } from '../items.js'
import { listen, send, watcher } from '../player.js'
import { hold } from './holding.js'

const [BLOW, OTHER] = [4, 45]
/** What an axe has shields rest for, in ticks, and how far off what is left of it may be after two ways and two clocks. */
const [AXE, NEAR] = [100, 8]

export default {
  name: 'beside-a-spear',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (protocol < 107 || protocol > 773) return 'skipped'
    const rests = protocol <= 769
    const latency = ctx.options.latency ?? 0
    const [me, id] = [ctx.username, client.selfId()]
    const [x, z] = [HOME.x + 0.5, HOME.z + 0.5]
    const home = () => server.order(`tp ${me} ${x} ${HOME.y} ${z} 0 0`)
    const heal = () => server.ask(`effect give ${me} minecraft:instant_health 1 5 true`)
    const health = () => entityData(server, me, 'Health')
    const puts = (slot, item) => server.order(`item replace entity ${me} ${slot} with minecraft:${item}`)
    const mine = hear(client)
    // What the client was told of its shields' rest: how long, and since when. Its game begins anew in each world.
    let rest = { ticks: 0, at: 0 }
    let worlds = 0
    // When an axe's own rest began, which the client hears of only for a moment if the button is up by then.
    let struck = 0
    const deaf = listen(client, (name, p) => {
      if (name === 'set_cooldown') rest = { ticks: p.cooldownTicks, at: Date.now() }
      if (name === 'set_cooldown' && p.cooldownTicks === AXE) struck = Date.now()
      if (name === 'respawn') { rest = { ticks: 0, at: 0 }; worlds++ }
    })
    /** Whether the player's game raises the shield it has in a hand. */
    const raises = () => {
      const slots = client.slots()
      const shield = [36 + client.held(), OTHER].map(n => slots[n]).find(raw => clientStack(protocol, raw)?.name === 'shield')
      if (!shield) return false
      return rests ? Date.now() >= rest.at + rest.ticks * 50 : !shield.removeComponents?.some(c => (c.type ?? c) === 'blocks_attacks')
    }
    const other = () => send(client, 'use_item', { hand: client.bot ? 1 : 'off_hand', sequence: 0, rotation: { x: 0, y: 0 } })
    const seen = {}

    let blow
    /** The spear is in the hand again, and the shield has nothing to do. */
    const beside = async (what, spear = 'iron_spear') => {
      await puts('hotbar.0', spear)
      await client.select(0)
      if (!await ctx.until(() => !raises(), 2000)) ctx.problem(`${what}: with the spear in the hand the client still raises the shield`, ctx.packets(/cooldown|set_slot|set_player_inventory|held/))
    }
    /** `goes` is how the spear leaves the hand. */
    const blocks = async (what, goes, { press = other, where = blow } = {}) => {
      const start = Date.now()
      await goes()
      if (await ctx.until(raises, 2000)) seen[what] = Date.now() - start
      else return ctx.problem(`${what}: the client can't raise the shield`, ctx.packets(/cooldown|set_slot|set_player_inventory|held|respawn/, start))
      await hold(ctx, 600 + latency, {
        press,
        during: async () => {
          const before = await health()
          await where()
          await ctx.idle(150 + latency)
          const took = before - await health()
          // The player may heal by themselves meanwhile.
          if (took > 0) ctx.problem(`${what}: the raised shield let ${took} damage through`)
        }
      })
      await ctx.idle(250)
    }

    let eye
    try {
      await server.order(`clear ${me}`)
      await home()
      const target = await summon(ctx, mine, 'iron_golem', { x, z: z + 3.2 })
      blow = () => server.order(`damage ${me} ${BLOW} minecraft:mob_attack by ${target.selector}`)
      await puts('hotbar.1', 'iron_sword')
      await puts('weapon.offhand', 'shield')

      await beside('in the hand')
      await blocks('another slot', () => client.select(1))
      await beside('back from another slot')
      await blocks('thrown away', () => client.dropHeld(true))
      await server.ask('kill @e[type=minecraft:item]')
      await beside('after that')
      await blocks('in the other hand', () => client.swapHands(), { press: () => client.useItem() })
      client.swapHands()
      if (!await ctx.until(() => clientStack(protocol, client.slots()[OTHER])?.name === 'shield', 2000)) ctx.problem('the shield never came back to the other hand')
      await beside('after the other hand')
      await blocks('moved in the inventory', () => client.swap(36, 5))
      await puts('hotbar.5', 'air')
      await beside('after that click')
      await blocks('taken by a command', () => puts('hotbar.0', 'air'))
      await beside('with a worn one', 'iron_spear[damage=249]')
      await ctx.idle(1200)
      await blocks('broken', () => hit(client, target.id))
      await server.order(`kill ${target.selector}`)

      if (rests) {
        // An axe comes while the spear is in the hand and the shield still up, as the player hasn't let go since the sword.
        await beside('before the axe')
        await client.select(1)
        eye = await watcher(ctx)
        await server.order(`tp RefractEye ${x} ${HOME.y} ${z + 2.5} 180 0`)
        await server.order('item replace entity RefractEye weapon.mainhand with minecraft:iron_axe')
        await ctx.idle(1300)
        await hold(ctx, 700 + latency, {
          press: other,
          during: async () => {
            await client.select(0)
            await ctx.idle(200 + latency)
            hit(eye.client, id)
            await ctx.until(() => struck, 1500)
          }
        })
        if (!struck) ctx.problem('an axe hits the raised shield beside a spear, and the client isn\'t told of its rest', ctx.packets(/cooldown|entity_metadata/))
        if (!await ctx.until(() => rest.ticks > AXE, 1500)) ctx.problem('the client raises the shield beside the spear once the button is up')
        await client.select(1)
        await ctx.until(() => rest.ticks <= AXE, 1500)
        seen.left = rest.ticks
        const left = AXE - (rest.at - struck) / 50
        if (struck && Math.abs(rest.ticks - left) > NEAR) ctx.problem(`after an axe and the spear the shield rests for ${rest.ticks} ticks, not ${Math.round(left)}`)
        if (!await ctx.until(raises, 6000)) ctx.problem('the rest after an axe never ends')
      }

      await beside('before a death')
      let count = worlds
      await server.order(`spawnpoint ${me} ${HOME.x} ${HOME.y} ${HOME.z}`)
      await server.order(`kill ${me}`)
      if (!await ctx.until(() => worlds > count, 8000)) throw new Error('no respawn')
      await ctx.idle(500)
      await server.ask('kill @e[type=minecraft:item]')
      await home()
      await puts('hotbar.1', 'iron_sword')
      await puts('weapon.offhand', 'shield')
      const golem = await summon(ctx, mine, 'iron_golem', { x, z: z + 3.2 })
      blow = () => server.order(`damage ${me} ${BLOW} minecraft:mob_attack by ${golem.selector}`)
      await blocks('after a death', () => client.select(1))

      await beside('before another world')
      count = worlds
      // The ground first, or they fall.
      await server.order('execute in minecraft:the_nether run forceload add 5 5 11 14')
      if (!await ctx.until(async () => (await server.ask('execute in minecraft:the_nether run fill 5 99 5 11 99 14 minecraft:stone')).some(line => /filled/i.test(line)), 15000)) throw new Error('no ground in the Nether')
      await server.order('execute in minecraft:the_nether run fill 5 100 5 11 103 14 minecraft:air')
      await server.order(`execute in minecraft:the_nether run tp ${me} 8.5 100 8.5 0 0`)
      if (!await ctx.until(() => worlds > count, 8000)) throw new Error('not in the Nether')
      if (!await ctx.until(() => !raises(), 3000)) ctx.problem('in another world the client raises the shield beside the spear')
      await ctx.idle(1000)
      await blocks('in another world', () => client.select(1), { where: () => server.order(`execute in minecraft:the_nether run damage ${me} ${BLOW} minecraft:mob_attack at 8.5 100 12.5`) })
      return seen
    } finally {
      deaf()
      mine.stop()
      await eye?.quit()
      await server.ask('kill @e[type=!minecraft:player]')
      await server.ask(`execute in minecraft:overworld run tp ${me} ${x} ${HOME.y} ${z} 0 0`)
      await server.ask('execute in minecraft:the_nether run forceload remove 5 5 11 14')
      await server.ask(`clear ${me}`)
      await client.select(0)
      await heal()
      await ctx.idle(1000)
    }
  }
}
