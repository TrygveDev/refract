// Blocks that look right on the state they have farther off, but have the form of something else there (docs/dev/LEGACY_TEXTURES.md, "Within reach"). Within reach they go on a state with
// their own form, and a display draws them. A player must never be there before that, however fast they come.
import { below } from '../../../../../tools/textures/mappings.js'
import { shownOn, stateText } from '../../../../../tools/textures/shown.js'
import { HOME } from '../context.js'
import { listen, through } from '../player.js'

/** How a player gets on, in blocks a tick: https://minecraft.wiki/w/Transportation has them in blocks a second. The last ones turn round every so many blocks.
 * The second number is how much of what they lack they gain in each tick: on foot and on a horse as the ground lets one, with a rocket by half (`FireworkRocketEntity.tick`), and in a boat far quicker than any boat, as the way here is short. */
const PACES = [['walks', 0.216, 0.45], ['sprints and jumps', 0.36, 0.45], ['rides a fast horse', 0.71, 0.45], ['flies with a rocket', 1.68, 0.5], ['rows on packed ice', 2, 0.15], ['rows on blue ice', 3.63, 0.15],
  ['sprints and turns back', 0.36, 0.45, 9], ['rides and turns back', 0.71, 0.45, 20]]
const EYES = 1.62
/** From the eyes to the middle of a block that can be clicked: 5 blocks to its outline in creative mode, 4.5 in survival. */
const REACH = 5.3
const ROWS = [-3, -1, 1, 3]
const LONG = 56
const Z = HOME.z + 0.5

export default {
  name: 'within-reach',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol, username: me } = ctx
    const { coats, under } = shownOn(protocol)
    const near = coats.filter(c => c.reach.some(Boolean))
    if (!ctx.options.packs || !near.length) return 'skipped'
    const [own, as] = [below(protocol), new Map(under)]
    // The real block is the last of them, as it is older than the others.
    const kinds = [...near.slice(0, ROWS.length - 1), near.at(-1)].map(c => c.first + c.reach.indexOf(true))
    const rows = ROWS.map((dz, i) => { const state = kinds[i % kinds.length]; return { z: HOME.z + dz, text: stateText(state), form: own[as.get(state)] } })
    const [from, to] = [HOME.x - LONG, HOME.x + LONG]
    const fill = (z, block) => server.order(`fill ${from} ${HOME.y} ${z} ${to} ${HOME.y} ${z} ${block}`)
    /** How far the nearest block in the wrong form is from the eyes of who stands at `x`. */
    const wrong = x => {
      let least = Infinity
      for (const { z, form } of rows) {
        for (let bx = Math.max(from, Math.floor(x) - 34); bx <= Math.min(to, x + 34); bx++) {
          const away = Math.hypot(bx + 0.5 - x, 0.5 - EYES, z + 0.5 - Z)
          if (away < least && client.block({ x: bx, y: HOME.y, z })?.state !== form) least = away
        }
      }
      return least
    }
    const said = { blocks: 0, displays: 0 }
    const quiet = listen(client, (name, data) => {
      if (name === 'block_change') said.blocks++
      if (name === 'multi_block_change') said.blocks += data.records.length
      if (/^spawn_entity/.test(name)) said.displays++
    })
    const out = {}
    const place = async x => {
      await server.order(`tp ${me} ${x} ${HOME.y} ${Z} -90 0`)
      if (!await ctx.until(() => wrong(x) > REACH, 4000)) throw new Error(`the blocks around ${x} never get their own form: ${wrong(x)}`)
      await ctx.idle(600)
    }
    try {
      for (const row of rows) await fill(row.z, row.text)
      for (const [what, pace, gains, turn] of PACES) {
        await place(from + 2)
        const start = { ...said }
        const least = []
        // Half the way is enough for who walks.
        const end = pace < 0.5 ? HOME.x - LONG / 4 : to - 2
        const way = function * () {
          let [x, now] = [from + 2, 0]
          for (let gone = 0; turn ? gone < 4 * turn : x < end; gone += Math.abs(now)) {
            // What the game has as the player gets there, and not a line later.
            least.push(wrong(x))
            yield { x, y: HOME.y, z: Z }
            now += ((turn && Math.floor(gone / turn) % 2 ? -pace : pace) - now) * gains
            x += now
          }
        }
        await through(ctx, way(), true)
        const late = least.filter(n => n <= REACH).length
        out[what] = { pace, ticks: least.length, nearest: Number(Math.min(...least).toFixed(2)), late, blocks: said.blocks - start.blocks, displays: said.displays - start.displays }
        if (late) ctx.problem(`who ${what} has blocks in the wrong form within reach for ${late} of ${least.length} ticks, the nearest ${out[what].nearest} blocks off`)
      }
      // Somewhere else at once, with the chunks there already.
      await place(HOME.x - 20)
      let there = 0
      const heard = listen(client, name => { if (name === 'position') there = Date.now() })
      await server.order(`tp ${me} ${HOME.x + 20} ${HOME.y} ${Z} -90 0`)
      await ctx.until(() => there && wrong(HOME.x + 20) > REACH, 4000)
      out.teleport = Date.now() - there
      heard()
      return out
    } finally {
      quiet()
      for (const row of rows) await fill(row.z, 'air')
      await server.order(`tp ${me} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 0 0`)
    }
  }
}
