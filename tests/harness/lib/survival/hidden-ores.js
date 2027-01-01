// What Calcite's anti-xray hides stays hidden when a chunk comes once more. Up to 1.18.2 it does when the player digs or puts a block down just as the
// server teleports them out of reach (`refused` has why). The chunk that comes then may show no ore, chest or spawner that the game didn't show before.
// Nor when the server changes a block beside one while a piston moves, after which those games are told the blocks around again (engine/steps/s777_778/turning.calx).
// It needs a server with `hide-ores` on, so it is played when asked for: bin/hidden-ores.js, which has each of the ways to hide them.
import { setTimeout as sleep } from 'node:timers/promises'
import { HOME, spot } from './context.js'

/** A block of deepslate with ores in it, on a chunk the player doesn't see from where a stage starts. Fake ores come nowhere near its sides. */
const CHUNK = [6, 6]
const [X, Z] = CHUNK.map(c => c * 16)
const [BOTTOM, TOP] = [-60, -20]
const place = (x, y, z) => ({ x: X + x, y, z: Z + z })

/** Deep in the rock with a solid block on each side. */
const WALLED = [
  ['deepslate_diamond_ore', place(9, -46, 9)], ['deepslate_gold_ore', place(12, -44, 5)], ['deepslate_redstone_ore', place(6, -48, 12)], ['chest', place(8, -50, 6)], ['spawner', place(12, -52, 12)]
]
/** In a cave no light and no eye reaches: one ore in its wall and one chest on its floor. */
const CAVE = [place(3, -40, 3), place(5, -38, 5)]
const IN_CAVE = [['deepslate_emerald_ore', place(2, -39, 4)], ['chest', place(4, -40, 4)]]
/** On top, where everybody sees it. */
const OPEN = ['deepslate_iron_ore', place(12, TOP + 1, 12)]
const TREASURE = /_ore$|chest$|spawner$/

const DIRT = place(8, TOP + 1, 8)
const FREE = place(7, TOP + 1, 10)
const NEAR = place(6, TOP + 1, 8)
/** Out of reach of both, on the same chunk. */
const AWAY = place(0, TOP + 1, 8)

/** The ways to hide them, with what Calcite needs in its settings. */
export const WAYS = {
  // To see that this stage would find them.
  off: {},
  on: { 'hide-ores': true },
  veins: { 'hide-ores': true, 'hide-ores-decoys': 'veins' },
  full: { 'hide-ores': true, 'hide-ores-decoys': 'full' },
  raycast: { 'hide-ores': true, 'hide-ores-raycast': true },
  'raycast and full': { 'hide-ores': true, 'hide-ores-decoys': 'full', 'hide-ores-raycast': true }
}

const rock = async server => {
  await server.order(`forceload add ${X - 16} ${Z - 16} ${X + 31} ${Z + 31}`)
  for (const [low, high] of [[BOTTOM, -51], [-50, -41], [-40, -31], [-30, TOP]]) await server.order(`fill ${X - 16} ${low} ${Z - 16} ${X + 31} ${high} ${Z + 31} minecraft:deepslate`)
  await server.order(`fill ${spot(CAVE[0])} ${spot(CAVE[1])} minecraft:air`)
}
const leave = async (server, username) => {
  await server.ask(`tp ${username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5}`)
  await server.ask(`forceload remove ${X - 16} ${Z - 16} ${X + 31} ${Z + 31}`)
}

/** An ore the pack shows on a note block, which these games change by themselves. */
const ORE = 'deepslate_redstone_ore'
/** Such an ore each, the block below it with what that becomes, as a note block looks at no other, and a piston with the block that switches it on: on top where the player sees all of it, walled in below, and in the cave's wall. */
const BESIDE = [
  { what: 'an ore in sight', seen: true, ore: place(11, TOP + 1, 11), next: place(11, TOP, 11), becomes: 'tuff', piston: place(12, TOP + 1, 11), power: place(13, TOP + 1, 11) },
  { what: 'an ore walled in', ore: place(12, TOP - 2, 9), next: place(12, TOP - 3, 9), becomes: 'tuff', piston: place(12, TOP + 1, 9), power: place(13, TOP + 1, 9) },
  { what: 'an ore in a dark cave', ore: place(2, -39, 4), next: place(2, -40, 4), becomes: 'glass', piston: place(5, -40, 5), power: place(5, -41, 5) }
]

/** For a player up to 1.18.2 with the pack. */
export const besidePistons = {
  name: 'hidden-beside-pistons',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, username, options } = ctx
    if (ctx.protocol < 393 || ctx.protocol >= 759) throw new Error('only games from 1.13 to 1.18.2 change blocks beside others by themselves')
    const told = []
    let shown
    try {
      await rock(server)
      for (const { ore, piston } of BESIDE) {
        await server.order(`setblock ${spot(ore)} minecraft:${ORE}`)
        await server.order(`setblock ${spot(piston)} minecraft:piston[facing=up]`)
      }
      await server.order(`tp ${username} ${NEAR.x + 0.5} ${NEAR.y} ${NEAR.z + 0.5}`)
      if (!await ctx.until(() => client.block(BESIDE[2].ore), 10000)) throw new Error('the chunk never came')
      await ctx.idle(2000)
      for (const { what, seen, ore, next, becomes, power } of BESIDE) {
        // The bot changes its copy to stone, which the server never put there. What is told of the place comes in its stead, and may only be what the game had there before.
        const had = client.block(ore).state
        if (seen) shown = had
        client.bot._updateBlockState(client.toClient(ore), 1)
        server.backend.command(`setblock ${spot(power)} minecraft:redstone_block`)
        await sleep(60)
        server.backend.command(`setblock ${spot(next)} minecraft:${becomes}`)
        if (!await ctx.until(() => server.hasBlock(next, becomes), 2000)) throw new Error(`${what}: nothing changed beside it`)
        await ctx.idle(1000)
        const { state } = client.block(ore)
        told.push({ what, ores: Number(state === shown), before: Number(had === shown) })
        if (seen ? state !== had : state !== 1 && state !== had) ctx.problem(`${what} beside a piston: the game was told ${seen ? 'nothing of it' : `it is state ${state}, and had ${had} there`}`)
      }
      return { way: options.hides, told }
    } finally {
      await leave(server, username)
    }
  }
}

export default {
  name: 'hidden-ores',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, username, options } = ctx
    if (ctx.protocol >= 759) throw new Error('a game from 1.19 on takes back by itself what the server didn\'t do, so no chunk comes again')
    const way = options.hides ?? 'off'
    const { world } = client.bot
    const hidden = way === 'off' ? [] : way.startsWith('raycast') ? [...WALLED, ...IN_CAVE] : WALLED
    const open = way === 'off' ? [...WALLED, ...IN_CAVE, OPEN] : way.startsWith('raycast') ? [OPEN] : [...IN_CAVE, OPEN]
    const fakes = /veins|full/.test(way)

    /** What the game has in the whole chunk: the state and the name of each block, by its place. */
    const look = () => {
      const all = new Map()
      for (let y = BOTTOM; y <= TOP + 2; y++) for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { const p = place(x, y, z); all.set(spot(p), client.block(p)) }
      return all
    }
    const treasures = seen => [...seen].filter(([, b]) => TREASURE.test(b?.name))
    // Each time the chunk comes: what is in it before anything else changes it, and which blocks have data of their own, by their height.
    const came = []
    const loads = corner => {
      // On 1.14 to 1.16.5 the light comes first, and the bot makes an empty chunk for it.
      if (!tiles || corner.x >> 4 !== CHUNK[0] || corner.z >> 4 !== CHUNK[1]) return
      came.push({ at: Date.now(), seen: look(), data: tiles })
      tiles = null
    }
    let tiles = null
    const packet = p => { if (p.x === CHUNK[0] && p.z === CHUNK[1]) tiles = (p.blockEntities ?? []).map(e => (e.value?.y?.value ?? e.y) - client.lift) }
    client.wire.prependListener('map_chunk', packet)
    world.on('chunkColumnLoad', loads)

    const told = []
    /** What a chunk shows of what is hidden, and what it shows that `before` didn't. */
    const check = (what, { seen, data }, before = null) => {
      const shown = treasures(seen)
      told.push({ what, ores: shown.length, data: data.length })
      for (const [name, p] of hidden) {
        const b = seen.get(spot(p))
        // Among fakes nobody can tell a real one. Whether it gives itself away is seen by what changes.
        if (!fakes && TREASURE.test(b?.name)) ctx.problem(`${what}: it shows the ${name} at ${spot(p)}, as ${b.name}`)
        if (/chest|spawner/.test(name) && data?.includes(p.y)) ctx.problem(`${what}: it has the data of the ${name} at ${spot(p)}`)
      }
      if (!before) return
      const fresh = shown.filter(([p, b]) => before.get(p)?.state !== b.state)
      if (fresh.length) ctx.problem(`${what}: it shows ${fresh.length} that the game hadn't: ${fresh.slice(0, 5).map(([p, b]) => `${b.name} at ${p}, before ${before.get(p)?.name}`).join(', ')}`)
      // A real one among fakes that isn't there any more, or is another kind, stands out as well.
      const gone = treasures(before).filter(([p, b]) => seen.get(p)?.state !== b.state)
      if (gone.length) (fakes ? ctx.problem : ctx.advise).call(ctx, `${what}: ${gone.length} are other blocks than before: ${gone.slice(0, 5).map(([p, b]) => `${b.name} at ${p}, now ${seen.get(p)?.name}`).join(', ')}`)
    }

    const again = async (what, pos, act) => {
      await server.order(`tp ${username} ${NEAR.x + 0.5} ${NEAR.y} ${NEAR.z + 0.5}`)
      await ctx.idle(1500)
      const before = look()
      const count = came.length
      const was = client.block(pos)?.state
      await server.order(`tp ${username} ${AWAY.x + 0.5} ${AWAY.y} ${AWAY.z + 0.5}`)
      await act()
      if (client.block(pos)?.state === was) ctx.problem(`${what}: the bot did nothing by itself`)
      if (!await ctx.until(() => came.length > count, 8000)) return ctx.problem(`${what}: the chunk never came again`)
      check(`${what}, the chunk that came again`, came[count], before)
      await ctx.idle(1500)
      check(`${what}, a moment later`, { seen: look(), data: [] }, before)
      if (client.block(pos)?.state !== was) ctx.problem(`${what}: the game still shows ${client.block(pos)?.name}`)
    }

    try {
      await rock(server)
      for (const [name, p] of [...WALLED, ...IN_CAVE, OPEN, ['dirt', DIRT]]) await server.order(`setblock ${spot(p)} minecraft:${name}`)
      await sleep(1000)
      if (came.length) throw new Error('the player had the chunk before it was ready')
      await server.order(`tp ${username} ${NEAR.x + 0.5} ${NEAR.y} ${NEAR.z + 0.5}`)
      if (!await ctx.until(() => came.length, 10000)) throw new Error('the chunk never came')
      check('the first chunk', came[0])
      await ctx.idle(2000)
      const now = look()
      for (const [name, p] of open) if (!TREASURE.test(now.get(spot(p))?.name)) ctx.problem(`everybody may see the ${name} at ${spot(p)}, and the game shows ${now.get(spot(p))?.name}`)
      if (way === 'off' && !came[0].data.includes(WALLED[3][1].y)) ctx.problem('the data of the chest in the rock never came, so nobody can say that it is hidden otherwise')
      const made = treasures(now).length - open.length
      if (fakes && made < (way.includes('full') ? 1000 : 10)) ctx.problem(`there are only ${made} fake ores`)

      await client.select(8)
      await again('dirt dug', DIRT, () => client.dig(DIRT, { ms: client.digMs(DIRT) }))
      const { stone } = client.bot.registry.blocksByName
      await ctx.give(36, 'stone', 5)
      await client.select(0)
      await again('stone put down', FREE, async () => {
        client.bot._updateBlockState(client.toClient(FREE), ctx.protocol >= 393 ? stone.defaultState : stone.id << 4)
        await client.place({ ...FREE, y: FREE.y - 1 }, 1)
      })
      return { way, came: came.length, told }
    } finally {
      world.off('chunkColumnLoad', loads)
      client.wire.off('map_chunk', packet)
      await leave(server, username)
    }
  }
}
