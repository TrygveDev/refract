// A shelf takes a click at its front, and at its other sides the player uses what they hold. A game that has no shelves has an open trapdoor of wood under the
// one it is shown, which takes every click, and one of iron, which takes none, while the player looks at a side (engine/steps/s777_778/aside.calx). A click that comes before the one of iron
// does, and up to 1.10.2 each, goes on once the server has answered (engine/taken.calx).
import { below } from '../../../../../tools/textures/mappings.js'
import { shownOn, stateText } from '../../../../../tools/textures/shown.js'
import { at, spot } from '../context.js'
import { swing } from '../entities.js'
import { hasPack } from '../packs.js'

// As `stateText` writes it.
const SHELF = 'pale_oak_shelf[waterlogged=false,side_chain=unconnected,powered=false,facing=north]'
const TOP = 1
/** Longer than a look has to rest at a side, and than the answer to it takes. */
const LONG = 600

export default {
  name: 'shelf-sides',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const { under, asides } = shownOn(protocol)
    if (!ctx.options.packs || !hasPack(protocol) || protocol < 107 || protocol > 772) return 'skipped'
    const own = below(protocol)
    // It stands along the south of its block, so the player sees its front and its top from here.
    const pos = at(0, 0, 1)
    const [front, top] = [{ x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.8125 }, { x: pos.x + 0.5, y: pos.y + 1, z: pos.z + 0.95 }]
    const [shelf, aside] = asides.find(([state]) => stateText(state) === SHELF) ?? []
    // Up to 1.18.2 there is none to lend for the front, and it is the shelf's stand-in.
    const [wood, iron] = [own[new Map(under).get(shelf) ?? shelf], own[aside]]
    const has = () => client.block(pos)?.state
    const named = state => state === wood ? 'the one of wood' : state === iron ? 'the one of iron' : `${client.block(pos)?.name} (state ${state})`
    /** How often the client was told of a block since `since`. */
    const changes = since => ctx.packets(/^(multi_)?block_change$/, since, 100).length
    const waits = {}
    const becomes = async (what, state) => {
      const since = Date.now()
      if (await ctx.until(() => has() === state, 2000)) waits[what] = Date.now() - since
      else ctx.problem(`${what}: the client has ${named(has())}, not ${named(state)}`, ctx.packets(/block_change|look|tick_end|block_dig/, since))
    }
    const stays = async (what, state) => {
      const since = Date.now()
      await ctx.idle(LONG)
      if (has() !== state || changes(since)) ctx.problem(`${what}: the client was told of ${changes(since)} blocks and has ${named(has())}, not ${named(state)}`)
    }

    const above = { ...pos, y: pos.y + 1 }
    /** The player turns from the front to the top with these in the hotbar and the other hand, and clicks at once. The game has the one of wood there: it swings and is through. */
    const quick = async (what, main, other) => {
      await client.lookAtPoint(front)
      if (aside) await becomes(`${what}, at the front`, wood)
      await server.order(`item replace entity ${ctx.username} hotbar.0 with minecraft:${main}`)
      if (other) await server.order(`item replace entity ${ctx.username} weapon.offhand with minecraft:${other}`)
      await ctx.idle(LONG)
      await client.lookAtPoint(top)
      client.press(0, pos, TOP)
      swing(client)
    }
    const left = async (what, item, count) => {
      await ctx.until(async () => await server.count(item) <= count, 1500)
      await ctx.idle(LONG)
      const has = await server.count(item)
      if (has !== count) ctx.problem(`${what}: the player has ${has} ${item} left, not ${count}`, ctx.packets(/^(use_item|block_place|block_change|acknowledge_player_digging|look|position_look)$/))
    }
    /** What is in the hands works all the same, and once. */
    const quickClicks = async () => {
      await client.select(0)
      await quick('a snowball', 'snowball 3')
      await left('a snowball right after the turn', 'snowball', 2)
      if (aside) {
        // By now it is the one of iron, and the game goes on by itself.
        client.press(0, pos, TOP)
        client.press(0)
        client.takeOne(36)
        await left('another snowball', 'snowball', 1)
      }
      await quick('a stone in the other hand', 'iron_pickaxe', 'stone 3')
      if (!await ctx.until(() => server.hasBlock(above, 'stone'), 1500)) ctx.problem('the stone in the other hand is not on the shelf')
      await left('a stone right after the turn', 'stone', 2)
      await server.setBlock(above, 'air')
      await server.order(`clear ${ctx.username}`)
      await ctx.until(() => client.block(above)?.air)
    }

    await server.order(`clear ${ctx.username}`)
    await client.lookAtPoint(front)
    await ctx.idle(200)
    await server.order(`setblock ${spot(pos)} minecraft:${SHELF}`)
    ctx.touch(pos, 'air')
    try {
      if (!aside) {
        if (!await ctx.until(() => client.block(pos)?.name.endsWith('trapdoor'))) ctx.problem(`the shelf is ${client.block(pos)?.name} to the client`)
        await quickClicks()
        return
      }
      await becomes('looking at the front', wood)
      await stays('looking on at the front', wood)
      await client.lookAtPoint(top)
      await becomes('looking at the top', iron)
      await stays('looking on at the top', iron)
      await client.lookAtPoint(front)
      await becomes('back at the front', wood)
      await stays('staying there', wood)

      // Something else is put on it from there, and the shelf stays as it is.
      await client.lookAtPoint(top)
      await becomes('at the top again', iron)
      await ctx.give(36, 'stone', 3)
      await client.select(0)
      await client.use(pos, TOP, { x: 0.5, y: 1, z: 0.95 })
      if (!await ctx.until(() => server.hasBlock(above, 'stone'), 1500)) ctx.problem('stone used at the top of the shelf is not on it')
      // The server answers a click with both blocks, a moment after the stone is there.
      await ctx.idle(200)
      await stays('with a stone on it', iron)
      await server.setBlock(above, 'air')
      await ctx.until(() => client.block(above)?.air)

      await quickClicks()

      // A dig has the one of wood until it is given up.
      const began = Date.now()
      client.hit(pos, TOP)
      client.wave()
      await becomes('digging it from the top', wood)
      await stays('digging on', wood)
      if (changes(began) !== 1) ctx.problem(`the client was told of ${changes(began)} blocks during a dig, not of 1`, ctx.packets(/block_change|block_dig|acknowledge/, began))
      client.giveUp(pos, TOP)
      await becomes('after the dig', iron)

      // Once it is gone it doesn't come back, wherever they look.
      await server.setBlock(pos, 'air')
      await ctx.until(() => client.block(pos)?.air)
      await client.lookAtPoint(front)
      await ctx.idle(LONG)
      if (!client.block(pos)?.air) ctx.problem(`where the shelf was the client has ${named(has())}`)
    } finally {
      await server.setBlock(pos, 'air')
      await server.order(`clear ${ctx.username}`)
    }
    return { waits, summary: Object.entries(waits).map(([what, ms]) => `${what} ${ms} ms`).join(', ') }
  }
}
