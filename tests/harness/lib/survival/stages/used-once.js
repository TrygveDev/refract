// A click that a block takes is the end of it: the item in the hand isn't used as well. An older client doesn't
// know that a block takes clicks when it is shown another one there. Its own game goes on and uses the
// item too, in the same tick. Each block is clicked twice, once without that and once with it, and the player, the block
// and the place in front of it have to be the same afterwards. Where the block takes no click, the item has to work.
import { at, spot } from '../context.js'

const LECTERN = '{Page:0,Book:{id:"minecraft:written_book",count:1,components:{"minecraft:written_book_content":{title:{raw:"Tale"},author:"Someone",pages:[{raw:"one"}]}}}}'
const CORE = ['ender_pearl', 'lava_bucket']
const LONG = [...CORE, 'water_bucket', 'snowball', 'bow', 'golden_apple']
/** `[block, items it takes a click with, items it doesn't, above]`. The front of each is its north side. */
const BLOCKS = [
  ['decorated_pot', LONG, []],
  ['oak_shelf[facing=north]', LONG, []],
  ['chiseled_bookshelf[facing=north]', CORE, []],
  ['crafter[orientation=north_up]', CORE, []],
  ['vault[vault_state=active,facing=north]', CORE, []],
  ['copper_door[facing=north]', CORE, []],
  ['copper_trapdoor[facing=north]', CORE, []],
  ['copper_golem_statue[facing=north]', CORE, []],
  ['copper_chest[facing=north]', CORE, []],
  ['cave_vines[berries=true]', CORE, [], 'stone'],
  ['loom[facing=north]', CORE, []],
  ['cartography_table', CORE, []],
  ['smithing_table', CORE, []],
  ['stonecutter[facing=north]', CORE, []],
  ['grindstone[face=floor,facing=north]', CORE, []],
  ['barrel[facing=north]', CORE, []],
  ['blast_furnace[facing=north]', CORE, []],
  ['bell[attachment=floor,facing=north]', LONG, []],
  [`lectern[facing=north,has_book=true]${LECTERN}`, CORE, []],
  ['sweet_berry_bush[age=3]', CORE, []],
  ['composter[level=0]', ['bread'], ['ender_pearl']],
  ['composter[level=8]', CORE, []],
  ['campfire[facing=north]', ['beef'], ['ender_pearl']],
  ['beehive[facing=north,honey_level=5]', [], ['ender_pearl']],
  ['copper_bulb', [], ['ender_pearl', 'snowball']],
  ['chiseled_copper', [], ['ender_pearl']]
]
/** How long the button stays down: a bow has to be drawn, and food eaten. */
const HELD = { bow: 700, golden_apple: 1900 }
/** What a click does something to in every version that has it, so its game stops there. */
const STOPS = /chest$|^crafting_table$|furnace$|^smoker$|^barrel$|^lever$|_button$|(?<!iron_)door$|fence_gate$|(?:^|_)bed$|^(?:repeater|comparator|note_block|daylight_detector|enchanting_table|brewing_stand|beacon|hopper|dispenser|dropper|loom|cartography_table|smithing_table|stonecutter|grindstone|bell|crafter)$|anvil$|shulker_box$|_sign$/

export default {
  name: 'used-once',
  timeoutMs: 400000,
  async run (ctx) {
    const { server, client } = ctx
    const pos = at(0, 0, 2)
    const front = at(0, 0, 1)
    const seen = {}
    ctx.touch(pos, 'air')
    ctx.touch(front, 'air')
    await server.order(`effect give ${ctx.username} fire_resistance infinite 0 true`)

    /** Everything as it was before a click. */
    const reset = async (block, above) => {
      if (client.screen) client.closeWindow()
      await server.ask('kill @e[type=!minecraft:player]')
      await server.order(`fill ${spot(at(-2, 0, -2))} ${spot(at(2, 2, 2))} minecraft:air`)
      await server.ask(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
      await server.order(`clear ${ctx.username}`)
      if (above) await server.setBlock({ ...pos, y: pos.y + 1 }, above)
      await server.setBlock(pos, block)
      return ctx.until(() => { const b = client.block(pos); return b && !b.air ? b : null }, 3000)
    }
    const picture = async () => JSON.stringify({
      player: (await server.inventory()).map(s => s && `${s.count} ${s.name}`).filter(Boolean),
      front: await server.block(front, ['air', 'water', 'lava', 'fire']),
      holds: await server.blockData(pos, 'Items') ?? await server.blockData(pos, 'item')
    })
    const click = async (block, above, item, again) => {
      const shown = await reset(block, above)
      if (!shown) return null
      if (item === 'bow') await ctx.give(37, 'arrow', 5)
      await ctx.give(36, item, /bucket|bow/.test(item) ? 1 : 5)
      await client.select(0)
      await client.use(pos, 2)
      if (again) {
        client.useItem()
        if (HELD[item]) await ctx.idle(HELD[item])
        else await ctx.idle(80)
        if (/^(?:bow|golden_apple|bread|beef)$/.test(item)) client.letGo()
      }
      await ctx.idle(350)
      return picture()
    }

    for (const [block, taken, free, above] of BLOCKS) {
      const name = block.replace(/[[{].*$/, '')
      const shown = (await reset(block, above))?.name
      if (!shown) { ctx.problem(`${name} never reached the client`); continue }
      if (shown === name || STOPS.test(shown)) { seen[block.slice(0, 40)] = `${shown}, which takes the click there too`; continue }
      const row = seen[block.slice(0, 40)] = { shown, wrong: [] }
      for (const item of taken) {
        const once = await click(block, above, item, false)
        const both = await click(block, above, item, true)
        if (once !== both) { row.wrong.push(item); ctx.problem(`${name}, shown as ${shown}, with ${item}: one click leaves ${both}, not ${once}`) }
      }
      for (const item of free) {
        await click(block, above, item, true)
        if (await server.count(item) !== 4) { row.wrong.push(item); ctx.problem(`${name}, shown as ${shown}, takes no click, and yet ${item} isn't used: ${await server.count(item)} of 5 left`) }
      }
    }
    await reset('air').catch(() => {})
    await server.ask(`effect clear ${ctx.username}`)
    await ctx.compare(500)
    return { seen }
  }
}
