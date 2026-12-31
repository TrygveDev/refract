// A click on a newer block that the pack lends a state of a note block, a dispenser or a dropper. The player's own game takes that click for
// itself: it swings, tells the server of the main hand on the block, and is through. With the real block there the click goes on, so what is
// in the hands has to work as anywhere else, and once. On a real note block, dispenser and dropper it is the end of the click, as always.
import { at, HOME, spot } from '../context.js'
import { swing } from '../entities.js'
import { clientStack } from '../items.js'
import { hasPack } from '../packs.js'
import { Keys, listen, watcher } from '../player.js'
import { load } from '../../../../../tools/registries/lists.mjs'
import { hold, uses } from './holding.js'
import { played } from './sounds.js'

/** What a game up to 1.20.6 lets no click go on behind (`gen.picks.TAKING`). A shelf is an open trapdoor of wood up to 1.13.2, whose top the clicks here are on. */
const TAKING = ['note_block', 'dispenser', 'dropper', 'trapdoor', 'oak_trapdoor']
/** Blocks that leave a click alone. On each version some of them are lent one of those, and which ones is for the pack to say. */
const LENT = ['cherry_wood', 'stripped_cherry_wood', 'stripped_pale_oak_wood', 'cherry_planks', 'mangrove_planks', 'deepslate', 'cobbled_deepslate', 'polished_deepslate', 'deepslate_tiles', 'deepslate_iron_ore', 'chiseled_deepslate',
  'tuff_bricks', 'copper_block', 'raw_iron_block', 'raw_copper_block', 'polished_blackstone_bricks', 'calcite_pillar', 'chiseled_soulshale', 'acacia_shelf']
const [MAIN, OFF, ARROWS] = [36, 45, 37]
const HAD = 5
const ground = at(2, -1, 0)
const above = at(2, 0, 0)

export default {
  name: 'lent-clicks',
  timeoutMs: 240000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (!ctx.options.packs || !hasPack(protocol) || protocol < 107 || protocol > 766) return { skipped: 'no such block is lent there' }
    const latency = ctx.options.latency ?? 0
    // The rest of a click comes one tick behind the server's answer, and what comes of it goes back again.
    const answered = 500 + 2 * latency
    const list = load('sound').get(protocol)?.list ?? []
    const me = client.selfId()
    const keys = new Keys(client)
    ctx.touch(ground, 'grass_block')
    ctx.touch(above, 'air')

    const place = async block => {
      await server.order(`setblock ${spot(ground)} minecraft:air`)
      // Else the one before it is still what the player sees, and is taken for this one.
      await ctx.until(() => client.block(ground)?.air, 3000)
      await server.setBlock(ground, block)
      await ctx.until(() => { const b = client.block(ground); return b && !b.air }, 3000)
      // What lies under a display comes once that is there.
      return (await ctx.until(() => TAKING.includes(client.block(ground)?.name), 400), client.block(ground)?.name)
    }
    const lent = new Map()
    for (const block of LENT) {
      // From 1.14 on the one it is shown hangs on where the player looks (`shelf-sides`).
      if (block === 'acacia_shelf' && protocol >= 477) continue
      const shown = await place(block)
      if (TAKING.includes(shown) && !lent.has(shown)) lent.set(shown, block)
    }
    const seen = { lent: Object.fromEntries(lent) }

    let told = []
    const deaf = listen(client, (name, p) => {
      const sound = played(list, name, p, protocol)
      if (sound?.endsWith('.place')) told.push(sound)
      if (name === 'animation' && p.entityId === me && [0, 3].includes(p.animation)) { told.push(p.animation ? 'the other arm' : 'the main arm'); swing(client, p.animation && 1) }
    })
    const eye = await watcher(ctx)
    try {
      /** One click as that game makes it: on the block, and the swing. Nothing more. */
      const click = () => { client.press(0, ground, 1); swing(client) }
      /** All as it is before a click, with these in the two hands. */
      const ready = async (main, other) => {
        if (client.screen) client.closeWindow()
        await server.ask('kill @e[type=!minecraft:player]')
        await server.order(`setblock ${spot(above)} minecraft:air`)
        await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5}`)
        await server.order(`clear ${ctx.username}`)
        await server.ask(`effect give ${ctx.username} minecraft:instant_health 1 5 true`)
        if (main) await ctx.give(MAIN, main, /bucket|bow|shield|pickaxe/.test(main) ? 1 : HAD)
        if (main === 'bow') await ctx.give(ARROWS, 'arrow', HAD)
        if (other) await server.order(`item replace entity ${ctx.username} weapon.offhand with minecraft:${other} ${HAD}`)
        await client.select(0)
        await client.lookAtPoint({ x: ground.x + 0.5, y: ground.y + 1, z: ground.z + 0.5 })
        await ctx.idle(300 + latency)
        told = []
      }

      for (const [shown, block] of lent) {
        await place(block)
        const wrong = text => ctx.problem(`${block}, shown as ${shown}: ${text}`, ctx.packets(/^(use_item|block_place|block_dig|acknowledge_player_digging|animation)$/))
        /** What the player has left, by the server and as they see it. */
        const left = async (what, want) => {
          for (const [item, count] of Object.entries(want)) {
            const has = await server.count(item)
            if (has !== count) wrong(`${what}: ${has} ${item} left, not ${count}`)
            const slot = item === 'torch' ? OFF : item === 'arrow' ? ARROWS : MAIN
            const shows = clientStack(protocol, client.slots()[slot])
            if (count && (shows?.count ?? 0) !== has) wrong(`${what}: the player is shown ${shows?.count ?? 0} ${item} and has ${has}`)
          }
        }
        const stands = async (what, name) => { if (!await server.hasBlock(above, name)) wrong(`${what}: there is no ${name} on it`) }

        await ready('golden_apple', 'torch')
        await hold(ctx, 1900 + 2 * latency, { press: click, taken: true })
        await ctx.idle(answered)
        await left('food', { golden_apple: HAD - 1, torch: HAD })
        await stands('food', 'air')

        await ready('bow', 'torch')
        await hold(ctx, 1200 + 2 * latency, { press: click, taken: true })
        await ctx.idle(answered)
        await left('a bow', { arrow: HAD - 1, torch: HAD })
        await stands('a bow', 'air')

        await ready('shield', 'torch')
        if (!await hold(ctx, 700 + 2 * latency, { press: click, taken: true, during: () => uses(eye, me, protocol) })) wrong('nobody sees the shield raised')
        await ctx.idle(answered)
        if (uses(eye, me, protocol)) wrong('the shield is still up after the button was let go')
        await left('a shield', { torch: HAD })

        // On the move, as whoever throws one is.
        await ready('ender_pearl', 'torch')
        client.bot.setControlState('back', true)
        await ctx.idle(250)
        click()
        await ctx.idle(150)
        client.bot.setControlState('back', false)
        await ctx.idle(answered)
        await left('a pearl', { ender_pearl: HAD - 1, torch: HAD })
        await stands('a pearl', 'air')

        await ready('snowball')
        for (let n = 0; n < 2; n++) { click(); await ctx.idle(150) }
        await ctx.idle(answered)
        await left('two snowballs, 150 ms apart', { snowball: HAD - 2 })

        await ready('water_bucket', 'torch')
        click()
        await ctx.idle(answered)
        await left('a bucket', { water_bucket: 0, bucket: 1, torch: HAD })
        await stands('a bucket', 'water')
        // It runs seven blocks far, and would wash the next torch away.
        await server.order(`fill ${spot(at(-7, 0, -9))} ${spot(at(11, 0, 9))} minecraft:air`)
        await ctx.idle(300 + latency)

        for (const main of [null, 'iron_pickaxe', 'raw_copper']) {
          await ready(main, 'torch')
          click()
          await ctx.idle(answered + 200)
          const what = `a torch behind ${main ?? 'an empty hand'}`
          await left(what, { torch: HAD - 1 })
          await stands(what, 'torch')
          const sounds = told.filter(t => t.endsWith('.place')).length
          if (sounds !== 1) wrong(`${what} is heard ${sounds} times`)
          ;(seen.arms ??= {})[main ?? 'empty'] = told.filter(t => t.endsWith('arm'))
        }

        await ready('stone', 'torch')
        click()
        await ctx.idle(answered)
        await left('a block', { stone: HAD - 1, torch: HAD })
        await stands('a block', 'stone')

        // Whoever sneaks with something in a hand isn't stopped by any block, so their game goes on by itself.
        keys.set({ sneak: true })
        await ready('ender_pearl', 'torch')
        client.press(0, ground, 1)
        client.press(0)
        client.takeOne(MAIN)
        await ctx.idle(answered)
        await left('a pearl while sneaking', { ender_pearl: HAD - 1, torch: HAD })
        keys.set({ sneak: false })
      }

      for (const [block, after] of [['note_block[note=0]', 'note_block[note=1]'], ['dispenser[facing=north]'], ['dropper[facing=north]']]) {
        await place(block)
        await ready('ender_pearl', 'torch')
        click()
        await ctx.idle(answered)
        const has = [await server.count('ender_pearl'), await server.count('torch')]
        if (has.join() !== `${HAD},${HAD}`) ctx.problem(`a real ${block}: ${has[0]} pearls and ${has[1]} torches left, not all ${HAD}`)
        if (after && !await server.hasBlock(ground, after)) ctx.problem(`one click on a real ${block} doesn't make it ${after}`)
        if (!after && !client.screen) ctx.problem(`a click on a real ${block} doesn't open it`)
        if (client.screen) client.closeWindow()
      }
      return seen
    } finally {
      keys.set({ sneak: false })
      deaf()
      await eye.quit()
      await server.ask('kill @e[type=!minecraft:player]')
      await server.order(`setblock ${spot(above)} minecraft:air`)
      await server.order(`setblock ${spot(ground)} minecraft:grass_block`)
      await server.order(`clear ${ctx.username}`)
    }
  }
}
