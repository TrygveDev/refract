// Another plugin makes a world while the player is there (tests/harness/plugins/halls), of a kind and with a biome that only this
// plugin has. The game was told of the kinds and the biomes as it joined, and of the world only as it gets there. The player has to
// stay in, stand where the server has them, and dig, build and walk there. For a server with that plugin: --beside halls.calcite.
import { Mirror } from '../player.js'
import { goHome, visitWorld } from '../worlds.js'

const WORLD = 'halls:level'
const FEET = 101
const IN = `execute in ${WORLD}`

export default {
  name: 'plugin-worlds',
  onRequest: true,
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client } = ctx
    const says = async (command, wanted) => (await server.ask(command)).some(line => line.startsWith(wanted))
    await server.ask('halls')
    // The game's own hills are made there, which takes a moment.
    if (!await ctx.until(() => says(`${IN} run forceload add 0 0`, 'Marked'), 20000)) throw new Error(`the plugin never made ${WORLD}`)
    if (!await ctx.until(() => says(`${IN} if loaded 0 ${FEET} 0`, 'Test passed'), 30000)) throw new Error(`${WORLD} has no ground`)
    await server.order(`${IN} run fill 0 ${FEET - 4} 0 15 ${FEET - 1} 15 grass_block`)
    await server.order(`${IN} run fill 0 ${FEET} 0 15 ${FEET + 10} 15 air`)
    await server.order(`${IN} run fillbiome 0 ${FEET - 5} 0 15 ${FEET + 10} 15 halls:maze`)

    const lift = client.lift
    const mine = new Mirror(client)
    try {
      const rows = await visitWorld(ctx, mine, WORLD, { feet: FEET, bottom: -32 })
      if (!await says(`${IN} if biome 8 ${FEET} 8 halls:maze`, 'Test passed')) ctx.problem('the player never was in the biome of the plugin')
      return { rows }
    } finally {
      await goHome(ctx, mine, lift)
      mine.stop()
    }
  }
}
