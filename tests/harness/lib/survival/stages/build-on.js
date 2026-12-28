// On 1.8 with the pack a stand holds up a picture over each side of a whole newer block, with its feet in the free place beside it. That game puts no solid block where a living
// thing is, and then says only that the item was used in the air. Refract works out which block was meant (engine/in_the_way.calx), so the block goes there all the same, once.
import { load } from '../../../../../tools/registries/lists.mjs'
import { shownOn } from '../../../../../tools/textures/shown.js'
import { at, spot } from '../context.js'
import { listen } from '../player.js'
import { played } from './sounds.js'

const NEWER = 'tuff_bricks'
/** A block well above the ground, with two free places below it. */
const BLOCK = at(0, 3, 4)
const [x, y, z] = [BLOCK.x + 0.5, BLOCK.y + 0.5, BLOCK.z + 0.5]
/** Each side: where the player stands, on glass unless it is the ground, where they look, and where the block goes. Of the lower side the stand is two places down, so there it is the side
 *  of an older block that is clicked. */
const OLDER = at(1, 1, 4)
const SIDES = [
  { side: 'below', from: at(-2, 0, 4), look: [OLDER.x, OLDER.y + 0.5, z], to: at(0, 1, 4), older: OLDER },
  { side: 'top', from: at(0, 4, 2), look: [x, BLOCK.y + 1, z], to: at(0, 4, 4) },
  { side: 'north', from: at(0, 2, 1), look: [x, y, BLOCK.z], to: at(0, 3, 3) },
  { side: 'south', from: at(0, 2, 7), look: [x, y, BLOCK.z + 1], to: at(0, 3, 5) },
  { side: 'west', from: at(-3, 2, 4), look: [BLOCK.x, y, z], to: at(-1, 3, 4) },
  { side: 'east', from: at(3, 2, 4), look: [BLOCK.x + 1, y, z], to: at(1, 3, 4) }
]
/** What is narrower than its place, how high on it the player looks, and how far into its place it begins. */
const NARROW = [['cherry_fence', 0.5, 0.375], ['tuff_brick_wall', 0.5, 0.25], ['glass_pane[east=true,west=true]', 0.5, 0.4375], ['torch', 0.3, 0.4]]
/** The type of an armor stand. */
const STAND = 30
const EYES = 1.62
/** How long the host may take to look, and how long nothing has to happen, in milliseconds. */
const [SLACK, QUIET] = [1000, 800]

export default {
  name: 'build-on',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (!ctx.options.packs || !shownOn(protocol).carriers.length) return { skipped: 'no stand is in the way of a block there' }
    const slack = SLACK + 4 * (ctx.options.latency ?? 0)
    const sounds = load('sound').get(protocol)?.list ?? []
    const heard = []
    let stands = 0
    const stop = listen(client, (name, p) => {
      if (name === 'spawn_entity_living' && p.type === STAND) stands++
      const sound = played(sounds, name, p, protocol)
      if (/^dig\./.test(sound ?? '')) heard.push(sound)
    })
    const rows = []
    const clear = () => server.order(`fill ${spot(at(-4, 0, 0))} ${spot(at(4, 6, 8))} minecraft:air`)
    const count = async () => (await server.inventory())[36]?.count ?? 0
    /** Has the player stand at `from` and look at a point. The server turns them, as a bot takes up to a second to turn by itself. */
    const stand = async (from, [px, py, pz]) => {
      if (from.y > at(0, 0, 0).y) await server.setBlock({ ...from, y: from.y - 1 }, 'glass')
      const [dx, dy, dz] = [px - from.x - 0.5, py - from.y - EYES, pz - from.z - 0.5]
      const [yaw, pitch] = [Math.atan2(-dx, dz), -Math.atan2(dy, Math.hypot(dx, dz))].map(a => (a * 180 / Math.PI).toFixed(3))
      await server.order(`tp ${ctx.username} ${from.x + 0.5} ${from.y} ${from.z + 0.5} ${yaw} ${pitch}`)
      await ctx.until(() => { const p = client.position(); return Math.abs(p.x - from.x - 0.5) < 0.1 && Math.abs(p.z - from.z - 0.5) < 0.1 && Math.abs(p.y - from.y) < 0.1 }, 2000)
      // It falls onto the block, and tells of it.
      await ctx.idle(300)
    }
    const evidence = start => ctx.packets(/block_place|use_entity|look|block_change/, start, 12)
    /** Uses what is in the hand in the air, as that game does when it won't put a block down, and says whether the block came to `to`. */
    const uses = async (to, ms, before = () => {}) => {
      const [had, start] = [await count(), Date.now()]
      heard.length = 0
      await before()
      client.useItem()
      const came = Boolean(await ctx.until(() => server.hasBlock(to, 'stone'), ms))
      const took = Date.now() - start
      if (came) await ctx.idle(300)
      return { came, took, start, used: had - await count() }
    }
    const nothing = async (what, to, before) => {
      const { came, start, used } = await uses(to, QUIET, before)
      if (came || used) ctx.problem(`${what}, and a stone was put down`, evidence(start))
    }
    try {
      await ctx.give(36, 'stone', 64)
      await client.select(0)
      for (const { side, from, look, to, older } of SIDES) {
        await clear()
        if (older) await server.setBlock(older, 'andesite')
        await stand(from, look)
        stands = 0
        await server.setBlock(BLOCK, NEWER)
        if (!await ctx.until(() => stands, 3000)) ctx.problem(`${side}: ${NEWER} has no stand`)
        const one = await uses(to, slack)
        if (!one.came) ctx.problem(`${side}: no stone was put down`, evidence(one.start))
        else if (one.used !== 1) ctx.problem(`${side}: ${one.used} stones are gone from the hand`, evidence(one.start))
        else if (!await ctx.until(() => client.block(to)?.name === 'stone', 1000)) ctx.problem(`${side}: the player sees ${client.block(to)?.name}`)
        if (one.came && heard.join() !== 'dig.stone') ctx.problem(`${side}: the player hears ${heard.join(', ') || 'nothing'} of the stone`)
        rows.push(`${side} ${one.came ? one.took : 'nothing'}`)
      }

      // Beside a wall of them the ground is an older block, and a stand is there too.
      await clear()
      await server.order(`fill ${spot(at(-2, 0, 4))} ${spot(at(2, 2, 4))} minecraft:${NEWER}`)
      const foot = at(0, 0, 3)
      await stand(at(0, 0, 1), [foot.x + 0.5, foot.y, foot.z + 0.5])
      const ground = await uses(foot, slack)
      if (!ground.came || ground.used !== 1) ctx.problem(`at the foot of a wall ${ground.used} stones were put down`, evidence(ground.start))

      // On a floor of them, against what is narrower than its place.
      const [narrow, front] = [at(0, 0, 3), at(0, 0, 2)]
      for (const [block, up, into] of NARROW) {
        await clear()
        stands = 0
        await server.order(`fill ${spot(at(-1, -1, 1))} ${spot(at(1, -1, 4))} minecraft:${NEWER}`)
        await server.setBlock(narrow, block)
        await stand(at(0, 0, 0), [narrow.x + 0.5, narrow.y + up, narrow.z + into])
        if (!await ctx.until(() => stands, 3000)) ctx.problem(`the floor before ${block} has no stand`)
        const one = await uses(front, slack)
        if (!one.came || one.used !== 1) ctx.problem(`against ${block} ${one.used} stones were put down`, evidence(one.start))
        await server.order(`fill ${spot(at(-1, -1, 1))} ${spot(at(1, -1, 4))} minecraft:grass_block`)
      }

      // Nothing is put down where that game would have said which block was clicked, or whom.
      await clear()
      const [old, side, before] = [at(0, 1, 4), at(0, 1, 3), at(0, 0, 1)]
      const middle = [old.x + 0.5, old.y + 0.5, old.z]
      await server.setBlock(old, 'andesite')
      await stand(before, middle)
      await nothing('no stand is beside an older block', side)
      await server.setBlock(old, NEWER)
      await ctx.idle(500)
      await server.order(`summon minecraft:pig ${side.x + 0.5} ${side.y} ${side.z + 0.5} {NoAI:1b,NoGravity:1b,Silent:1b,Tags:["way"]}`)
      const pig = await ctx.until(() => client.entityAt({ x: side.x + 0.5, y: side.y, z: side.z + 0.5 }, 0.5, 'pig'), 2000)
      if (!pig) ctx.problem('the pig never came')
      else await nothing('a pig was clicked', side, () => client.useEntity(pig))
      await stand(before, middle)
      await nothing('a pig is in that place', side)
      await server.order('kill @e[tag=way]')
      await ctx.give(36, 'stick', 1)
      await nothing('a stick is in the hand', side)
      return { rows }
    } finally {
      stop()
      await server.order('kill @e[tag=way]').catch(() => {})
      await clear()
      await server.order(`fill ${spot(at(-1, -1, 1))} ${spot(at(1, -1, 4))} minecraft:grass_block`)
      await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
    }
  }
}
