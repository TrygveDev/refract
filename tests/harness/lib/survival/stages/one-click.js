// Blocks an older game breaks at one click, such as a lantern shown as a torch, and the server doesn't. After a single click such a block
// stays, on both sides, as on 26.4.1. A player who keeps the button down has it when the server's own time for it is up, no sooner and no
// later, and digs the next thing at their own speed. What takes the server ten ticks or less goes with the click. Then one lantern
// after another without letting go, three candles clicked faster than the server breaks them, and last a block that a player digs fast enough for
// one click only because of their haste: the client breaks it once more at the end, not again and again.
import { at } from '../context.js'

const HERE = at(2, 0, 0)
const BESIDE = at(2, 0, 2)
/** The block, the tool, and how many ticks the server needs. A lightning rod by hand takes fifteen seconds, which nobody waits for. */
const CASES = [
  ['lantern', null, 105], ['lantern', 'iron_pickaxe', 18], ['amethyst_cluster', null, 45], ['lightning_rod', null, 300],
  ['candle', null, 3], ['turtle_egg', null, 15], ['bamboo', null, 30], ['oak_wall_hanging_sign[facing=north]', null, 30]
]
const TICK = 50
/** What the server is through with in so many ticks the client may break at one click (`SHORT` in `engine/dig_speed.calx`). */
const SHORT = 10
const ROW = [at(2, 0, -1), HERE, at(2, 0, 1)]
const SWEEP = ['lantern', 'iron_pickaxe', 18]
/** As quickly as a player clicks: the server digs on at one block at a time. */
const CLICKED = ['candle', 3]
const NEXT_CLICK = 250
/**
 * With so much haste a golden axe breaks a chest at one click. A copper chest, which older games have a chest for, it isn't meant
 * for. The client may break it at the first click, at one that comes before it has its speed, and at the end.
 */
const HELD = { block: 'copper_chest', tool: 'golden_axe', haste: 26, ticks: 47, hits: 3 }
/** The most ticks this stage waits for. */
const PATIENCE = 120
/** How long the question to the host, the answer and a look at the server may take, in milliseconds. */
const SLACK = 600

export default {
  name: 'one-click',
  timeoutMs: 150000,
  async run (ctx) {
    const { server, client } = ctx
    const slack = SLACK + 2 * (ctx.options.latency ?? 0)
    const rows = []
    const evidence = start => ctx.packets(/block_dig|block_change|acknowledge|entity_effect|attributes/, start, 20)
    const clean = async positions => {
      for (const pos of positions) await server.setBlock(pos, 'air')
      await server.ask('kill @e[type=minecraft:item]')
      await ctx.idle(300)
    }
    // Dirt, which the client digs at its own speed.
    await ctx.put(BESIDE, 'dirt')
    for (const [block, tool, ticks] of CASES) {
      if (tool) await ctx.give(36, tool)
      await client.select(tool ? 0 : 8)
      await ctx.put(HERE, block)
      await ctx.idle(300)
      const ms = client.digMs(HERE)
      const alone = client.digMs(BESIDE)
      const due = ticks * TICK
      const what = `${block} by ${tool ?? 'hand'}`
      const row = [`${what} ${ms}/${due} ms`]
      if (ms === 0 && ticks > SHORT) {
        const start = Date.now()
        await client.dig(HERE, { ms })
        const seen = ctx.until(() => client.block(HERE)?.air ? null : Date.now() - start, slack)
        // Dirt beside it goes at the client's own speed, and what is clicked before that doesn't go with it.
        const dirt = Date.now()
        await client.dig(BESIDE, { ms: alone })
        if (!await ctx.until(() => server.hasBlock(BESIDE, 'air'), slack)) ctx.problem(`${what}: dirt dug right after one click on it is still there`, evidence(start))
        row.push(`dirt through ${Date.now() - dirt}`)
        const back = await seen
        if (back == null) ctx.problem(`${what}: one click, and the client never shows it again`, evidence(start))
        else row.push(`back ${back}`)
        // As long as the server would need, had the button been held.
        await ctx.idle(Math.min(ticks, PATIENCE) * TICK * 1.2 + slack - (Date.now() - start))
        if (await server.hasBlock(HERE, 'air')) ctx.problem(`${what}: one click, and the server has broken it`, evidence(start))
        else if (client.block(HERE)?.air) ctx.problem(`${what}: one click, and the client shows it no more`, evidence(start))
        await ctx.put(BESIDE, 'dirt')
        if (client.digMs(BESIDE) !== alone) ctx.problem(`${what}: after one click the client digs dirt in ${client.digMs(BESIDE)} ms, not ${alone}`, evidence(start))
      }
      const wait = ticks <= PATIENCE
      if (wait) {
        // A game that has the block digs it itself, and the levels of haste that hurry it only come close to the server's speed.
        const latest = due * (ms > 0 ? 1.2 : 1) + slack
        const { gone, clear, broken, start } = await held(ctx, HERE, latest)
        row.push(gone == null ? 'not through' : `through ${gone}`, `broken ${broken} times`)
        if (gone == null) ctx.problem(`${what}: takes the server ${due} ms, and is still there after ${latest} ms`, evidence(start))
        else if (!clear) ctx.problem(`${what}: broken on the server after ${gone} ms, but the client still shows it`, evidence(start))
        else if (gone < due * 0.7 - TICK) ctx.problem(`${what}: takes the server ${due} ms, and is gone after ${gone} ms`, evidence(start))
        if (broken > 1) ctx.problem(`${what}: the client broke it ${broken} times`, evidence(start))
        if (!await ctx.until(() => client.digMs(BESIDE) === alone, slack)) ctx.problem(`${what}: the client digs dirt in ${client.digMs(BESIDE)} ms afterwards, not ${alone}`, evidence(start))
      }
      rows.push(row.join(', '))
      await clean([HERE])
    }
    await server.setBlock(BESIDE, 'air')
    rows.push(await sweep(ctx, slack, evidence))
    await clean(ROW)
    rows.push(await clicked(ctx, slack, evidence))
    await clean(ROW)
    rows.push(await hasted(ctx, slack, evidence))
    await clean([HERE])
    await ctx.compare()
    return { rows, summary: rows.join('; ') }
  }
}

/** Keeps the button down at a block until it is gone on both sides. Gives when that was on the server, and how often the client broke it. */
export async function held (ctx, pos, patience) {
  const { server, client } = ctx
  const start = Date.now()
  let [gone, over] = [null, false]
  const watching = (async () => {
    while (gone == null && !over) {
      if (await server.hasBlock(pos, 'air')) gone = Date.now() - start
      else await ctx.idle(100)
    }
  })()
  const { broken } = await client.hold(pos, { enough: () => gone != null, patience })
  over = true
  await watching
  return { gone, broken, start, clear: gone != null && await ctx.until(() => client.block(pos)?.air, 1000) }
}

async function sweep (ctx, slack, evidence) {
  const [block, tool, ticks] = SWEEP
  await ctx.give(36, tool)
  await ctx.client.select(0)
  for (const pos of ROW) await ctx.put(pos, block)
  await ctx.idle(300)
  const took = []
  for (const pos of ROW) {
    const { gone, clear, start } = await held(ctx, pos, ticks * TICK * 1.2 + slack)
    took.push(gone)
    if (gone == null || !clear) ctx.problem(`${block} ${took.length} of three with the button held: ${gone == null ? 'still there' : `gone after ${gone} ms, but the client shows it`}`, evidence(start))
  }
  return `three of ${block} with the button held: through ${took.join(' ')}`
}

async function clicked (ctx, slack, evidence) {
  const { server, client } = ctx
  const [block, ticks] = CLICKED
  await client.select(8)
  for (const pos of ROW) await ctx.put(pos, block)
  await ctx.idle(300)
  const start = Date.now()
  const ms = client.digMs(ROW[0])
  for (const pos of ROW) {
    await client.dig(pos, { ms })
    await ctx.idle(NEXT_CLICK)
  }
  const latest = 3 * (Math.max(ticks * TICK, ms) * 1.2 + NEXT_CLICK) + slack
  const back = new Set()
  const left = new Set(ROW)
  while (left.size && Date.now() - start < latest) {
    for (const pos of ROW) {
      if (!client.block(pos)?.air) back.add(pos)
      if (left.has(pos) && await server.hasBlock(pos, 'air')) left.delete(pos)
    }
    await ctx.idle(25)
  }
  const took = Date.now() - start
  const what = `three of ${block} by hand`
  if (left.size) ctx.problem(`${what}: ${left.size} still there after ${took} ms`, evidence(start))
  else if (back.size && ms === 0) ctx.problem(`${what}: ${back.size} of them came back for a moment`, evidence(start))
  return `${what} ${ms} ms each: through ${left.size ? `with ${3 - left.size}` : took}, back ${back.size}`
}

async function hasted (ctx, slack, evidence) {
  const { server, client, username } = ctx
  const { block, tool, haste, ticks, hits } = HELD
  await server.order(`effect give ${username} minecraft:haste 60 ${haste} true`)
  await ctx.give(36, tool)
  await client.select(0)
  await ctx.put(HERE, block)
  await ctx.idle(500)
  const due = ticks * TICK
  const alone = client.digMs(HERE)
  const { gone, broken, start } = await held(ctx, HERE, due + slack)
  const what = `${block} with haste and the button held`
  if (gone == null) ctx.problem(`${what}: takes the server ${due} ms, and is still there after ${due + slack} ms`, evidence(start))
  else if (gone < due * 0.7 - TICK) ctx.problem(`${what}: takes the server ${due} ms, and is gone after ${gone} ms`, evidence(start))
  if (broken > hits) ctx.problem(`${what}: the client broke it ${broken} times`, evidence(start))
  // Its own speed is back for the next one.
  await ctx.put(HERE, block)
  await ctx.idle(500)
  if (client.digMs(HERE) !== alone) ctx.problem(`${what}: the next one takes the client ${client.digMs(HERE)} ms, and this one took ${alone}`, evidence(start))
  await server.order(`effect clear ${username}`)
  return `${what} ${alone}/${due} ms: broken ${broken} times, through ${gone}`
}
