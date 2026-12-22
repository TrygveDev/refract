// What somebody owns after years: a chest full of full shulker boxes, and as many in the inventory.
// All of it is one packet, and the server ends the connection of a client whose packet takes the
// translator more than 20 ms.
import { at, spot } from '../context.js'
import { openScreen, shownMenu } from '../containers.js'

const GEAR = ['sword', 'pickaxe', 'axe', 'shovel', 'helmet', 'chestplate', 'leggings', 'boots']
const piece = slot => `{slot:${slot},item:{id:"minecraft:netherite_${GEAR[slot % GEAR.length]}",count:1,components:{"minecraft:enchantments":{"minecraft:unbreaking":3,"minecraft:mending":1,"minecraft:efficiency":5},"minecraft:custom_name":'Old faithful ${slot}',"minecraft:lore":['Forged by a friend','Do not lose it'],"minecraft:damage":120,"minecraft:repair_cost":7}}}`
const BOX = `{Slot:0b,id:"minecraft:red_shulker_box",count:1,components:{"minecraft:container":[${Array.from({ length: 27 }, (_, n) => piece(n)).join(',')}]}}`

export default {
  name: 'hoard',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client } = ctx
    const chest = at(0, 0, 2)
    const model = at(3, 0, 2)
    try {
      await ctx.put(chest, 'chest[facing=south]')
      await ctx.put(model, `barrel{Items:[${BOX}]}`)
      for (let n = 0; n < 27; n++) {
        await server.order(`item replace block ${spot(chest)} container.${n} from block ${spot(model)} container.0`)
        await server.order(`item replace entity ${ctx.username} inventory.${n} from block ${spot(model)} container.0`)
      }
      ctx.touched.clear()
      const screen = await openScreen(ctx, 'a chest of full boxes', () => client.use(chest), { kind: shownMenu(ctx.protocol, 'generic_9x3') })
      if (!screen) return {}
      await ctx.idle(1000)
      const boxes = Array.from({ length: 54 }, (_, n) => ctx.shownRaw(screen.read(n)))
      const empty = boxes.filter(b => b === 'nothing').length
      if (empty) ctx.problem(`${empty} of the 54 boxes are not there`)
      return { summary: `54 of ${boxes[0]}` }
    } finally {
      await server.ask(`clear ${ctx.username}`)
      await server.setBlock(chest, 'air')
      await server.setBlock(model, 'air')
    }
  }
}
