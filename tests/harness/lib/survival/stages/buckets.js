// A bucket the server doesn't let the player use. The game pours it out, or fills it, before the server has a say, and up to 1.18.2 it
// never takes that back by itself (`engine/pours.calx`). The bot does here what the game does: it changes its own block and stack.
import { HOME, at, spot } from '../context.js'
import { inArea } from './protected.js'

/** The first protocol (1.19) that takes back what the server didn't do. */
const TAKES_BACK_FROM = 759
/** How far the game's own bucket reaches is 5 blocks, and the server's 4.5: this is between the two, from the eyes to the ground. */
const FAR = Math.sqrt(4.75 ** 2 - 1.62 ** 2)

export default {
  name: 'buckets',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (protocol >= TAKES_BACK_FROM) return { skipped: 'this game takes it back by itself' }
    const { blocksByName, itemsByName } = client.bot.registry
    const state = name => protocol >= 393 ? blocksByName[name].defaultState : blocksByName[name].id << 4
    const stack = name => client.Item.toNotch(new client.Item(itemsByName[name].id, 1, 0))
    const wait = 600 + (ctx.options.latency ?? 0)
    const rows = []

    // Uses `item` where the player looks at `point`. The game makes `pos` into `becomes`, and the stack into `left`.
    const use = async (what, item, point, pos, becomes, left, allowed) => {
      await ctx.give(36, item)
      await client.select(0)
      await client.lookAtPoint(point)
      await ctx.idle(200)
      const block = client.block(pos)?.name
      const held = JSON.stringify(client.slots()[36])
      const changes = []
      const stop = client.watchBlock(pos, b => changes.push(b.name))
      const start = Date.now()
      client.bot._updateBlockState(client.toClient(pos), state(becomes))
      client.lay(36, stack(left))
      client.useItem()
      await ctx.idle(wait)
      const right = () => allowed ? client.block(pos)?.name === becomes : client.block(pos)?.name === block && JSON.stringify(client.slots()[36]) === held
      await ctx.until(right, 3000)
      const ms = Date.now() - start
      stop()
      const shown = client.block(pos)?.name
      rows.push({ what, block, shown, changes, ms })
      const evidence = () => ctx.packets(/use_item|block_place|block_change|set_slot|acknowledge/, start, 12)
      const did = (await server.inventory())[36]?.name.replace(/^minecraft:/, '') !== item
      if (did !== allowed) ctx.problem(`${what}: the server ${did ? 'let' : "didn't let"} the player use the ${item}`, evidence())
      else if (!right()) ctx.problem(`${what}: the client shows ${shown} at ${spot(pos)}, where ${block} was, and ${JSON.stringify(client.slots()[36])} in the hand`, evidence())
      // Water that goes and comes back is a block nobody should have told.
      else if (allowed && changes.some(name => name !== becomes)) ctx.problem(`${what}: ${changes.join(', ')} at ${spot(pos)} after ${becomes} was poured`, evidence())
    }
    const top = (pos, dy = 1) => ({ x: pos.x + 0.5, y: pos.y + dy, z: pos.z + 0.5 })
    const far = { x: HOME.x + 0.5 + FAR, y: HOME.y, z: HOME.z + 0.5 }

    await use('too far', 'water_bucket', far, at(4, 0, 0), 'water', 'bucket', false)
    await use('near', 'water_bucket', top(at(2, -1, 1)), at(2, 0, 1), 'water', 'bucket', true)
    await server.order(`fill ${spot(at(-2, 0, -2))} ${spot(at(7, 0, 5))} air`)
    await inArea(ctx, async () => {
      await use('protected', 'lava_bucket', top(at(2, -1, 0)), at(2, 0, 0), 'lava', 'bucket', false)
      for (const y of [-1, -2]) await ctx.put(at(2, y, -1), 'water')
      await use('protected, two deep', 'bucket', top(at(2, -1, -1), 0.85), at(2, -1, -1), 'air', 'water_bucket', false)
    })
    await server.ask(`clear ${server.username}`)
    await ctx.put(at(2, -2, -1), 'dirt')
    await ctx.put(at(2, -1, -1), 'grass_block')
    await ctx.compare()
    return { rows, summary: rows.map(r => `${r.what}: ${r.shown}`).join(', ') }
  }
}
