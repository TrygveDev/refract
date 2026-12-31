// Up to 1.12.2 a block can't be a plant and water at once, so kelp, seagrass and sea pickles go as water. With the pack they are drawn over it from 1.9 on, and the crosshair
// still goes through them. So a player who clicks on one digs the ground behind it, or swings at nothing, and the plant is picked for them all the same. Not without the
// pack, and not with a click beside it.
import { at, sleep, spot } from '../context.js'
import { listen } from '../entities.js'

/** The last versions without a pack that has blocks (1.8.9), and without plants in water (1.12.2). */
const [NO_BLOCKS, NO_PLANTS] = [47, 340]
// A pond of one block deep and two wide, so that the look gets past its edge.
const [EDGE, PLANT, GROUND] = [at(1, -1, 0), at(2, -1, 0), at(2, -2, 0)]
/** What the player's game is told that breaks, as their own game sees water there and plays nothing by itself: grass, and slime for the sea pickles. */
const [GRASS, SLIME] = [31 | 1 << 12, 165]
/** Each plant, what falls from it by hand, and what it breaks as. */
const PLANTS = [['kelp', 'kelp', GRASS], ['kelp[age=25]', 'kelp', GRASS], ['seagrass', null, GRASS], ['sea_pickle[pickles=1,waterlogged=true]', 'sea_pickle', SLIME], ['sea_pickle[pickles=4,waterlogged=true]', 'sea_pickle', SLIME]]
/** How long the host may take to look, in milliseconds, and how long nothing has to happen. */
const [SLACK, QUIET] = [600, 800]

export default {
  name: 'water-plants',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (protocol > NO_PLANTS) return { skipped: 'a game from 1.13 on aims at the plants itself' }
    const slack = SLACK + 2 * (ctx.options.latency ?? 0)
    const sees = Boolean(ctx.options.packs) && protocol > NO_BLOCKS
    const rows = []
    const evidence = start => ctx.packets(/block_dig|arm_animation|look|block_change/, start, 12)
    const heard = listen(client)
    /** What the bot was told that broke where the plant stands, since `start`. */
    const broke = start => {
      const own = client.toClient ? client.toClient(PLANT) : PLANT
      return heard.since(start, /^world_event$/).filter(p => p.data.effectId === 2001 && spot(p.data.location) === spot(own)).map(p => p.data.data)
    }
    const grow = async plant => {
      await server.order(`kill @e[type=minecraft:item]`).catch(() => {})
      await server.setBlock(PLANT, plant)
      // A swing within six ticks of the last is the same click.
      await sleep(500)
    }
    /** Does `click` and says whether the plant is gone within the time it has. */
    const picked = async click => {
      const start = Date.now()
      await click()
      const gone = await ctx.until(() => server.hasBlock(PLANT, 'water'), sees ? slack : QUIET)
      return { gone: Boolean(gone), ms: Date.now() - start, start }
    }
    // The bot tells of its look with its next step, and a click goes at once. A game has told of it a tick before.
    const look = async (at, dy) => { await client.lookAt(at, dy); await sleep(200) }
    const swing = async (at, dy) => { await look(at, dy); client.wave() }
    const punch = async (at, dy) => { await look(at, dy); await client.punch(at, dy) }
    try {
      await server.order(`fill ${spot(EDGE)} ${spot(PLANT)} minecraft:water`)
      await server.setBlock(GROUND, 'sand')
      await client.select(8)
      for (const [plant, item, looks] of PLANTS) {
        const name = plant.replace(/\[.*/, '')
        for (const [how, click] of [['a click on the ground behind it', () => punch(GROUND, 1)], ['a swing at nothing', () => swing(GROUND, 1)]]) {
          await grow(plant)
          const { gone, ms, start } = await picked(click)
          if (gone !== sees) ctx.problem(`${plant}: ${how}, and the plant is ${gone ? 'gone, which the player doesn\'t see' : 'still there'}`, evidence(start))
          if (!await server.hasBlock(GROUND, 'sand')) ctx.problem(`${plant}: ${how}, and the ground is gone`, evidence(start))
          if (gone && item && !(await server.drops()).some(d => d.name === item)) ctx.problem(`${plant}: picked, and no ${item} lies there`, await server.drops())
          if (gone && sees) {
            await ctx.until(() => broke(start).length > 0, slack)
            const told = broke(start)
            if (told.length !== 1 || told[0] !== looks) ctx.problem(`${plant}: picked, and the player should be told once that ${looks} breaks and was told of ${told.join(', ') || 'nothing'}`, evidence(start))
          }
          rows.push(`${name} ${how.split(' ')[1]} ${gone ? ms : 'stays'}`)
        }
      }
      await grow('kelp')
      const beside = await picked(() => swing(at(2, 0, 2)))
      if (beside.gone) ctx.problem('a swing beside the kelp picks it', evidence(beside.start))
      // The ground is dug on, plant or none.
      const { start } = await picked(() => client.dig(GROUND, { ms: client.digMs(GROUND) }))
      if (!await ctx.until(async () => !await server.hasBlock(GROUND, 'sand'), slack)) ctx.problem('the ground behind the kelp is dug, and still there', evidence(start))
    } finally {
      heard.stop()
      await server.order(`fill ${spot(EDGE)} ${spot(PLANT)} minecraft:grass_block`)
      await server.setBlock(GROUND, 'dirt')
    }
    return { rows }
  }
}
