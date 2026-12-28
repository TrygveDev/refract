import { at } from '../context.js'
import { Choices, act, holdings, openBlock } from '../containers.js'
import { clientStack, describe, isNative } from '../items.js'
import { stonecutterRows } from '../recipes.js'

// Each row is pressed once. `has` are results that must be in the list, and `cuts` is how many recipes 26.4.1 has for the block. Copper,
// tuff, quartz and calcite have cuts that some versions with the block itself lack. Bricks, smooth sandstone and polished
// diorite stand in for blocks of 26.2 and 26.4 that are cut into other things, and sulfur is one of 26.2. A block that looks like
// another to the client comes right after that one, and stone and andesite come once more behind those.
const INPUTS = [
  { item: 'stone', has: ['stone_slab', 'stone_stairs', 'stone_bricks', 'stone_brick_wall', 'chiseled_stone_bricks'] },
  { item: 'deepslate', has: [], cuts: 17 },
  { item: 'stone', has: ['stone_slab', 'stone_stairs'], cuts: 11 },
  { item: 'andesite', has: ['andesite_wall', 'polished_andesite'], cuts: 6 },
  { item: 'tuff', has: [], cuts: 13 },
  { item: 'polished_tuff', has: [], cuts: 8 },
  { item: 'andesite', has: ['andesite_wall', 'polished_andesite'], cuts: 6 },
  { item: 'quartz_block', has: ['quartz_pillar', 'quartz_slab'] },
  { item: 'nether_bricks', has: ['nether_brick_wall'] },
  { item: 'bricks', has: ['brick_slab', 'brick_stairs', 'brick_wall'] },
  { item: 'smooth_sandstone', has: ['smooth_sandstone_slab', 'smooth_sandstone_stairs'] },
  { item: 'polished_diorite', has: ['polished_diorite_slab', 'polished_diorite_stairs'] },
  { item: 'polished_calcite', has: [], cuts: 7 },
  { item: 'copper_block', has: ['cut_copper', 'cut_copper_slab'], cuts: 5 },
  { item: 'cut_copper', has: ['cut_copper_slab'], cuts: 3 },
  { item: 'calcite', has: [], cuts: 12 },
  { item: 'sulfur', has: [], cuts: 12 }
]

export default {
  name: 'stonecutter',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const pos = at(0, 0, 2)
    const seen = {}
    for (const { item, has, cuts } of INPUTS) {
      client.closeWindow()
      await server.order(`clear ${ctx.username}`)
      await ctx.give(36, item, 4)
      const screen = await openBlock(ctx, pos, 'stonecutter', 'stonecutter')
      ctx.touched.clear()
      if (!screen) {
        if (await server.count(item) !== 4) ctx.problem(`the player has ${await server.count(item)} ${item} of 4 after the stonecutter was refused`)
        return 'refused'
      }
      const click = (slot, button = 0, mode = 0) => client.clickAs(slot, button, mode, screen)
      await act(ctx, `put in ${item}`, screen, [], () => { click(screen.at(36)); click(screen.layout.of(0)) }, { exact: false })
      // Before 1.14 the rows are stacks in a chest, and a click on one presses it.
      const chest = screen.layout.choices && new Choices(ctx, screen)
      const result = screen.layout.of(1)
      const listed = () => stonecutterRows(protocol, client.recipes, screen.read(0))
      const offered = async () => chest ? (await chest.all()).map(raw => clientStack(protocol, raw)) : listed()
      // The recipes of a block that looks like another come once it lies there, and that one may have as many.
      const settled = async () => {
        const inView = () => JSON.stringify(chest ? chest.read() : listed())
        for (let [i, same, last] = [0, 0, inView()]; i < 25 && same < 5; i++) {
          await ctx.idle(100)
          const now = inView()
          same = now === last ? same + 1 : 0
          last = now
        }
      }
      if (cuts) await settled()
      let rows = await offered()
      for (let i = 0; cuts && i < 4 && rows.length !== cuts; i++) {
        await settled()
        rows = await offered()
      }
      seen[item] = rows.map(r => r.name)
      if (!rows.length) { ctx.problem(`${item}: the stonecutter offers nothing`); continue }
      if (cuts && rows.length !== cuts) ctx.problem(`${item}: ${rows.length} rows, and the server has ${cuts}`)
      const own = isNative(protocol, item)
      if (own) for (const name of has) if (isNative(protocol, name) && !seen[item].includes(name)) ctx.problem(`${item}: ${name} is not offered`)
      const wrong = []
      let makes = 0
      for (const [n, row] of rows.entries()) {
        if (chest) await chest.press(n)
        else client.write('enchant_item', { windowId: screen.id, enchantment: n })
        const made = () => clientStack(protocol, screen.read(result))
        const right = await ctx.until(() => made()?.name === row.name && made().count === row.count && made().variant === row.variant && (chest ? !client.cursor() : screen.props.get(0) === n), 700)
        if (made()) makes++
        if (!right) wrong.push(`row ${n} shows ${row.count} ${row.name}, and pressing it makes ${describe(made())} with row ${screen.props.get(0)} chosen`)
      }
      if (!makes) ctx.problem(`${item}: no row makes anything`)
      if (wrong.length) ctx.problem(`${item}: ${wrong.length} of ${rows.length} rows are wrong: ${wrong.slice(0, 4).join('; ')}`)
      if (item === 'stone') {
        const before = await holdings(ctx)
        const last = clientStack(protocol, screen.read(result))
        await act(ctx, 'take the result', screen, [], () => { click(result); click(screen.at(20)) }, { exact: false })
        const got = (await server.inventory())[20]
        // A stand-in has the name of what it is.
        const named = (last?.customName ?? last?.itemName)?.toLowerCase().replaceAll(' ', '_')
        if (![last?.name, named].includes(got?.name) || got?.count !== last?.count) ctx.problem(`the server has ${describe(got)} after taking ${describe(last)}`)
        if ((await holdings(ctx)).stone !== before.stone) ctx.problem('taking the result changed the stone the player carries')
      }
    }
    client.closeWindow()
    await ctx.idle(300)
    return { seen }
  }
}
