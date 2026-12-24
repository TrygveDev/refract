// What a block does to who walks over it, falls on it or climbs it can depend on the player: powder snow on their boots and on how far they fell,
// scaffolding on whether they sneak, a dripleaf on how long they stand there. No table of shapes says what comes of it where an older game is shown
// another block. The server takes no step into what is solid for the player and puts them back without a word, so that is what this looks for.
import { setTimeout as sleep } from 'node:timers/promises'
import { at, HOME, spot } from '../context.js'

/** Laid into the ground in the way of the player, who walks over it and falls on it from four blocks up. */
const GROUND = ['honey_block', 'slime_block', 'soul_sand', 'blue_ice', 'mud']
/** From here on (1.13) the bot sees by the state alone whether the upper half of a door is open. Before, it takes that for closed, an oak door's too. */
const DOORS = 393
/** The first with a mob that is solid, a shulker. 1.8 has a barrier where one sits (`engine/steps/s047_107/shells.calx`). The bot takes no mob for solid. */
const SHULKERS = 107
/** The last whose scaffolding is a ladder. The bot doesn't know the scaffolding the later games have. */
const LADDER = 404

export default {
  name: 'soft-ground',
  timeoutMs: 150000,
  async run (ctx) {
    const { server, client } = ctx
    if (ctx.protocol > 775) return { skipped: 'the bot for 26.1 and newer knows no walls and does not fall' }
    const latency = ctx.options.latency ?? 0
    const rows = []
    const [X, Z] = [HOME.x + 4.5, HOME.z + 0.5]
    const fill = (a, b, block) => server.order(`fill ${spot(a)} ${spot(b)} minecraft:${block}`)
    // Waits for the teleport itself: on a slow line it would else come while `watch` counts, for a player who is only moved up or down.
    const put = async (x, y, yaw = -90) => {
      const before = client.moved
      await server.order(`tp ${ctx.username} ${x} ${y} ${Z} ${yaw} 0`)
      await ctx.until(() => client.moved > before, 3000)
    }
    const press = async (key, ms) => { client.bot.setControlState(key, true); try { await sleep(ms) } finally { client.bot.setControlState(key, false) } }
    const across = () => client.walkTo(HOME.x + 7.5, Z, () => false, 6000)
    const clear = async () => {
      await fill(at(2, 0, -2), at(8, 9, 2), 'air')
      await fill(at(2, -2, -2), at(8, -2, 2), 'dirt')
      await fill(at(2, -1, -2), at(8, -1, 2), 'grass_block')
    }

    /** Does `act` and notes how often the server put the player back meanwhile, and whether both have them at the same place in the end. */
    const watch = async (what, act, over) => {
      const back = client.moved
      await act()
      await ctx.idle(150 + 2 * latency)
      const [x, y] = await server.data('Pos')
      const mine = client.position()
      const row = { what, back: client.moved - back, x: +(mine.x - HOME.x).toFixed(2), y: +(mine.y - HOME.y).toFixed(2), server: [x - HOME.x, y - HOME.y].map(v => +v.toFixed(2)) }
      rows.push(row)
      if (row.back) ctx.problem(`${what}: the server put the player back ${row.back} times`, row)
      // Who still bounces or bobs is a little further on each time one asks.
      else if (Math.abs(row.server[0] - row.x) > 0.6 || Math.abs(row.server[1] - row.y) > 1.3) ctx.problem(`${what}: the player is at ${row.x}, ${row.y} and the server has them at ${row.server.join(', ')}`, row)
      else if (over && row.x < 7) ctx.problem(`${what}: the player got no further than ${row.x}`, row)
      return row
    }

    try {
      for (const boots of [false, true]) {
        const as = boots ? ' in leather boots' : ''
        await server.order(`item replace entity ${ctx.username} armor.feet with minecraft:${boots ? 'leather_boots' : 'air'}`)
        await fill(at(3, -2, -1), at(5, -1, 1), 'powder_snow')
        await put(HOME.x + 0.5, HOME.y)
        await watch(`walks onto powder snow${as}`, () => client.walkTo(HOME.x + 7.5, Z, () => false, 2500))
        await put(HOME.x + 0.5, HOME.y)
        await put(X, HOME.y + 7)
        await watch(`falls seven blocks into powder snow${as}`, () => sleep(2500))
        await watch(`jumps in it${as}`, () => press('jump', 1200))
        await clear()
      }
      await server.order(`item replace entity ${ctx.username} armor.feet with minecraft:air`)

      if (ctx.protocol <= LADDER) {
        await fill(at(4, 0, 0), at(4, 4, 0), 'scaffolding')
        await put(X, HOME.y, 0)
        let top = 0
        const climbs = await watch('climbs scaffolding', async () => {
          client.bot.setControlState('forward', true)
          try { await ctx.until(() => (top = Math.max(top, client.position().y - HOME.y)) > 3, 4000) } finally { client.bot.setControlState('forward', false) }
        })
        if (top <= 3) ctx.problem(`climbs scaffolding: the player got no higher than ${top.toFixed(2)}`, climbs)
        await put(X, HOME.y + 5)
        await watch('stands on scaffolding', () => sleep(1000))
        await clear()
      }

      if (ctx.protocol < SHULKERS) {
        const shulker = '@e[tag=shell,limit=1]'
        await server.order(`summon shulker ${X} ${HOME.y} ${Z} {Tags:["shell"],NoAI:1b,Silent:1b}`)
        await put(HOME.x + 1.5, HOME.y)
        const at_ = await watch('walks against a shulker', () => client.walkTo(HOME.x + 7.5, Z, () => false, 1500))
        if (at_.x > 3.8) ctx.problem(`walks against a shulker: the player is in it, at ${at_.x}`, at_)
        await put(X, HOME.y + 4)
        const on = await watch('falls on a shulker', () => sleep(1500))
        if (Math.abs(on.y - 1) > 0.1) ctx.problem(`falls on a shulker: the player is ${on.y} blocks up, and it is one high`, on)
        await watch('jumps on a shulker', () => press('jump', 1200))
        await server.order(`tp ${shulker} ${X} ${HOME.y} ${Z + 2}`)
        const off = await watch('stands where a shulker goes away', () => sleep(1000))
        if (off.y > 0.1) ctx.problem(`stands where a shulker goes away: the player is still ${off.y} blocks up`, off)
        await server.order(`kill ${shulker}`)
        if (!await ctx.until(() => client.block(at(4, 0, 2))?.air, 3000)) ctx.problem('the place of a dead shulker is still solid')
        await clear()
      }

      await fill(at(4, 3, 0), at(4, 3, 0), 'big_dripleaf')
      await put(X, HOME.y + 4)
      await watch('stands on a dripleaf until it tips', () => sleep(3000))
      await clear()

      for (const block of GROUND) {
        await fill(at(3, -1, -1), at(5, -1, 1), block)
        await put(HOME.x + 0.5, HOME.y)
        await watch(`walks over ${block}`, across, true)
        await put(X, HOME.y + 4)
        await watch(`falls four blocks on ${block}`, () => sleep(1500))
        await clear()
      }

      await fill(at(3, -1, -1), at(5, -1, 1), 'copper_trapdoor[half=top]')
      await put(HOME.x + 0.5, HOME.y)
      await watch('walks over copper trapdoors', across, true)
      await clear()
      if (ctx.protocol >= DOORS) {
        await fill(at(4, 0, -1), at(4, 1, 1), 'stone')
        for (const half of ['lower', 'upper']) await server.setBlock(at(4, half === 'upper' ? 1 : 0, 0), `copper_door[facing=east,half=${half}]`)
        await put(HOME.x + 2.5, HOME.y)
        const shut = await watch('walks against a closed copper door', () => client.walkTo(HOME.x + 7.5, Z, () => false, 1000))
        if (shut.x > 4) ctx.problem(`walks against a closed copper door: the player is through it, at ${shut.x}`, shut)
        await client.use(at(4, 0, 0), 4)
        await ctx.idle(200 + 2 * latency)
        await watch('walks through an open copper door', across, true)
        await clear()
      }

      await fill(at(3, 0, -1), at(5, 7, 1), 'glass')
      await fill(at(4, 0, 0), at(4, 7, 0), 'water')
      await server.setBlock(at(4, -1, 0), 'soul_sand')
      // A column of bubbles takes some ticks to grow.
      await sleep(1000)
      await put(X, HOME.y + 0.5)
      await watch('stands in bubbles', () => sleep(2500))
    } finally {
      await clear()
      await server.ask(`clear ${ctx.username} minecraft:leather_boots`)
    }
    return { rows, summary: `${rows.length} times over, on or into soft ground, and put back ${rows.reduce((n, r) => n + r.back, 0)} times` }
  }
}
