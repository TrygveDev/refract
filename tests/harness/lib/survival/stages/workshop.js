import { at } from '../context.js'
import { Choices, act, holdings, openBlock, shownMenu } from '../containers.js'
import { describe } from '../items.js'

// Blocks whose window many clients lack. `slots` go in, `result` comes out of slot `out`, after
// pressing `button` where the window has a list to choose from, which makes `pattern`. `min` is the oldest version whose
// own window can do it; older ones may get a stand-in or none, and lose nothing.
const KINDS = [
  { what: 'grindstone', menu: 'grindstone', block: 'grindstone[face=floor]', slots: [['iron_sword[enchantments={sharpness:2}]', 1]], out: 2, result: 'iron_sword', min: 47 },
  { what: 'loom', menu: 'loom', block: 'loom', slots: [['white_banner', 1], ['red_dye', 1]], button: 20, pattern: 'diagonal_up_right', out: 3, result: 'white_banner', min: 47 },
  { what: 'loom with a pattern', menu: 'loom', block: 'loom', slots: [['yellow_banner', 1], ['blue_dye', 1], ['creeper_banner_pattern', 1]], button: 0, pattern: 'creeper', out: 3, result: 'yellow_banner', min: 47 },
  { what: 'cartography table', menu: 'cartography_table', block: 'cartography_table', slots: ['filled_map', 'paper'], out: 2, result: 'filled_map', min: 47 }
]

export default {
  name: 'workshop',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const pos = at(0, 0, 2)
    const seen = {}
    for (const { what, menu, block, slots, button, pattern, out, result: makes, min } of KINDS) {
      client.closeWindow()
      await server.order(`clear ${ctx.username}`)
      await server.setBlock(pos, 'air')
      if (what === 'cartography table') {
        // A map that exists: an empty one is drawn by using it.
        await ctx.give(36, 'map')
        client.useItem()
        const drawn = await ctx.until(async () => (await server.inventory())[36]?.name === 'filled_map', 2000)
        if (!drawn) ctx.problem(`${what}: using an empty map drew none`)
        await ctx.give(37, 'paper')
      } else for (const [n, [item, count]] of slots.entries()) await ctx.give(36 + n, item, count)
      const before = JSON.stringify(await holdings(ctx))
      const screen = await openBlock(ctx, pos, block, menu)
      ctx.touched.clear()
      seen[what] = screen ? `${screen.kind} "${screen.text()}"` : 'refused'
      if (screen) {
        const click = (slot, b = 0, mode = 0) => client.clickAs(slot, b, mode, screen)
        const step = (does, fn) => act(ctx, `${what}, ${does}`, screen, [], fn, { exact: false })
        await step('put the items in', () => slots.forEach((_s, n) => { click(screen.at(36 + n)); click(screen.layout.of(n)) }))
        const result = screen.layout.of(out)
        // Before 1.14 the loom's patterns are banners in a chest, and a click on one chooses it.
        if (screen.layout.choices) {
          let choice
          await step('choose a pattern', async () => { choice = await new Choices(ctx, screen).press(button) })
          if (!choice) ctx.problem(`${what}: no pattern to choose shows`)
          if (client.cursor()) ctx.problem(`${what}: the pattern stays on the cursor`)
          const looks = raw => JSON.stringify(raw?.nbtData ?? null)
          if (!await ctx.until(() => looks(screen.read(result)) === looks(choice), 1500)) ctx.problem(`${what}: chose ${looks(choice)}, and the result is ${looks(screen.read(result))}`)
        } else if (button !== undefined && protocol >= min) {
          // Up to 1.18.2 a pattern has its number in the game's own list, from 1, and the one of an item is chosen by itself.
          const own = menu === 'loom' && protocol < 759
          if (!own || slots.length < 3) client.write('enchant_item', { windowId: screen.id, enchantment: own ? button + 1 : button })
          await ctx.idle(300)
          if (own && slots.length < 3) {
            // Bricks have an item now, and these games still offer them without. All of the window comes again, with what was chosen before.
            screen.write(result, null)
            client.write('enchant_item', { windowId: screen.id, enchantment: 34 })
          }
        }
        const made = await ctx.until(() => screen.read(result), 1500)
        if (!made && protocol >= min) ctx.problem(`${what}: no result shows`)
        if (made) {
          await step('take the result', () => { click(result); click(screen.at(20)) })
          const got = (await server.inventory())[20]
          if (got?.name !== makes) ctx.problem(`${what}: the server has ${describe(got)} after taking the result, not ${makes}`)
          else if (menu === 'loom') {
            const on = got.components['minecraft:banner_patterns']?.map(layer => layer.pattern)
            if (String(on) !== `minecraft:${pattern}`) ctx.problem(`${what}: the banner has ${on ?? 'no pattern'}, not ${pattern}`)
          }
          seen[what] += `, gave ${describe(got)}`
        } else {
          client.closeWindow()
          await ctx.idle(400)
          const after = JSON.stringify(await holdings(ctx))
          if (after !== before) ctx.problem(`${what}: had ${before}, has ${after} after closing`)
        }
        client.closeWindow()
        await ctx.idle(300)
      }
      await ctx.compare(200)
    }

    // The crafter, its slots switched off by a click on an empty one.
    await server.order(`clear ${ctx.username}`)
    await server.setBlock(pos, 'air')
    await ctx.give(36, 'oak_planks', 8)
    let screen = await openBlock(ctx, pos, 'crafter', 'crafter_3x3')
    ctx.touched.clear()
    if (screen) {
      const { of } = screen.layout
      const made = of(9)
      const all = [{ pos, slots: 9, of }]
      const preview = async (want, when) => {
        if (!await ctx.until(() => want.test(ctx.shownRaw(screen.read(made))), 1500)) ctx.problem(`crafter, ${when}: the preview shows ${ctx.shownRaw(screen.read(made))}, not ${want.source}`)
      }
      await act(ctx, 'crafter, put in planks', screen, all, () => {
        client.clickAs(screen.at(36), 0, 0, screen)
        for (const n of [1, 4]) client.clickAs(of(n), 1, 0, screen)
        client.clickAs(screen.at(36), 0, 0, screen)
      }, { exact: false })
      await preview(/4 stick/, 'two planks')
      // Nobody can take it out, and nothing is used up.
      const before = JSON.stringify(await holdings(ctx, [pos]))
      for (const [how, button, mode] of [['a click', 0, 0], ['a shift click', 0, 1], ['a number key', 3, 2]]) {
        await act(ctx, `crafter, ${how} on the preview`, screen, all, () => client.clickAs(made, button, mode, screen), { exact: false })
        if (!await ctx.until(() => !client.cursor(), 1500)) ctx.problem(`crafter, ${how} on the preview: the cursor holds ${ctx.shownRaw(client.cursor())}`)
        await preview(/4 stick/, `${how} on it`)
        const after = JSON.stringify(await holdings(ctx, [pos]))
        if (after !== before) ctx.problem(`crafter, ${how} on the preview: had ${before}, has ${after}`)
      }
      if (screen.kind === 'crafter_3x3') {
        client.write('set_slot_state', { slot_id: 8, window_id: screen.id, state: false })
        if (!await ctx.until(() => screen.props.get(8) === 1, 1500)) ctx.problem(`crafter: slot 8 switched off shows as ${screen.props.get(8)}`)
      } else {
        // A stand-in has the same clicks: an empty slot goes off, shown by a pane or its picture, and on again.
        const parts = [{ pos, slots: 8, of }]
        const last = of(8)
        const click = (slot, b = 0, mode = 0) => client.clickAs(slot, b, mode, screen)
        const off = async (want, when) => {
          const got = (await ctx.until(async () => {
            const list = (await server.blockData(pos, 'disabled_slots') ?? []).map(Number).join()
            return list === want && { list }
          }, 1500))?.list ?? (await server.blockData(pos, 'disabled_slots') ?? []).map(Number).join()
          const pane = /glass_pane|knowledge_book|chainmail_helmet/.test(ctx.shownRaw(screen.read(last)))
          if (got !== want) ctx.problem(`crafter, ${when}: the server has the slots "${got}" off, not "${want}"`)
          if (pane !== (want === '8')) ctx.problem(`crafter, ${when}: slot 8 shows ${ctx.shownRaw(screen.read(last))}`)
          await preview(/4 stick/, when)
        }
        await ctx.idle(300)
        await act(ctx, 'crafter, switch a slot off', screen, parts, () => click(last), { exact: false })
        await off('8', 'switched off')
        await act(ctx, 'crafter, switch it on', screen, parts, () => click(last), { exact: false })
        await off('', 'switched on')
        await act(ctx, 'crafter, switch it off again', screen, parts, () => click(last), { exact: false })
        await act(ctx, 'crafter, take planks', screen, parts, () => click(screen.at(36)), { exact: false })
        await act(ctx, 'crafter, put one in the slot that is off', screen, all, () => click(last, 1), { exact: false })
        await preview(/nothing|^$|null|undefined/, 'a third plank')
        const list = (await server.blockData(pos, 'disabled_slots') ?? []).map(Number).join()
        if (list) ctx.problem(`crafter, a plank put in: the server has the slots "${list}" off`)
        if (!/^1 /.test(ctx.shownRaw(screen.read(last)))) ctx.problem(`crafter: slot 8 shows ${ctx.shownRaw(screen.read(last))}, not one plank`)
        await act(ctx, 'crafter, put the rest back', screen, all, () => click(screen.at(36)), { exact: false })
      }
      // Up to 1.13.2 a game takes a shift click in a crafting table's window for one within the player's own slots.
      const had = JSON.stringify(await holdings(ctx, [pos]))
      await act(ctx, 'crafter, shift click the planks in', screen, all, () => client.clickAs(screen.at(36), 0, 1, screen), { exact: false })
      await act(ctx, 'crafter, shift click some back out', screen, all, () => client.clickAs(of(1), 0, 1, screen), { exact: false })
      const has = JSON.stringify(await holdings(ctx, [pos]))
      if (has !== had) ctx.problem(`crafter, shift clicks: had ${had}, has ${has}`)
      client.closeWindow()
      seen.crafter = screen.kind
    }

    // A chest on a jukebox has a window of its own from 26.4.
    await server.setBlock(at(0, 0, 3), 'jukebox')
    screen = await openBlock(ctx, at(0, 1, 3), 'chest[facing=south]{Items:[{Slot:0b,id:"minecraft:stone",count:3}]}', 'jukebox')
    ctx.touched.clear()
    seen['chest on a jukebox'] = screen ? screen.kind : `none, shown as ${shownMenu(protocol, 'jukebox')}`
    if (screen && !/^3 stone/.test(ctx.shownRaw(screen.read(0)))) ctx.problem(`chest on a jukebox: slot 0 shows ${ctx.shownRaw(screen.read(0))}, not 3 stone`)
    client.closeWindow()
    return { seen }
  }
}
