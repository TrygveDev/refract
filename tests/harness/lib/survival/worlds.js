// What a player does in a world that isn't the game's own: goes there, digs, builds and walks, and goes home again.
import { HOME } from './context.js'
import { agree } from './player.js'

const OVER = 'minecraft:overworld'

/**
 * Takes the player into `world` and has them play there. `mine` is their Mirror, `feet` where they stand on grass and `bottom` the
 * lowest height of the world. A client up to 1.15.2 is told that it is `shown`, one of the game's own. Returns what the server and the client agreed on.
 */
export async function visitWorld (ctx, mine, world, { feet, bottom, shown = OVER }) {
  const { server, client, username: me, protocol } = ctx
  const here = command => server.order(`execute in ${world} run ${command}`)
  const has = async (x, y, z, block) => (await server.askLoaded(`execute in ${world} if block ${x} ${y} ${z} minecraft:${block}`)).some(l => l.startsWith('Test passed'))
  const named = protocol >= 735 ? world : shown
  const worlds = mine.respawns
  await here(`tp ${me} 8.5 ${feet} 8.5 0 0`)
  // Up to 1.16.5 a world begins at y 0, so that client has its lowest block there.
  if (client.bot && protocol <= 754) client.lift = -bottom
  if (!await ctx.until(async () => mine.respawns > worlds && mine.world === named && await server.data('Dimension') === world, 20000)) {
    ctx.problem(`${world}: the server has the player in ${await server.data('Dimension')} and the client in ${mine.world}`)
    return []
  }
  const pairs = async () => {
    const [x, y, z] = await server.data('Pos')
    const p = client.position()
    return { x: [x, p.x], y: [y, p.y], z: [z, p.z], ground: ['grass_block', client.block({ x: Math.floor(p.x), y: feet - 1, z: Math.floor(p.z) })?.name] }
  }
  const row = await agree(ctx, world, pairs, 8000)

  const dirt = { x: 10, y: feet, z: 8 }
  await here(`setblock 10 ${feet} 8 minecraft:dirt`)
  if (!await ctx.until(() => client.block(dirt)?.name === 'dirt')) ctx.problem(`${world}: dirt beside the player is ${client.block(dirt)?.name} on the client`)
  else {
    await client.dig(dirt, { ms: client.digMs(dirt) })
    if (!await ctx.until(async () => await has(10, feet, 8, 'air') && client.block(dirt)?.air)) ctx.problem(`${world}: the dirt the player dug is ${client.block(dirt)?.name} on the client, and ${await has(10, feet, 8, 'air') ? 'gone' : 'there'} on the server`)
  }

  await ctx.give(36, 'cobblestone', 5)
  const stone = { x: 8, y: feet, z: 10 }
  await client.place({ ...stone, y: feet - 1 }, 1)
  if (!await ctx.until(() => has(8, feet, 10, 'cobblestone'))) ctx.problem(`${world}: the server never placed the player's cobblestone`)
  if (!await ctx.until(() => client.block(stone)?.name === 'cobblestone')) ctx.problem(`${world}: the cobblestone the player placed is ${client.block(stone)?.name} on the client`)

  const mark = server.mark()
  await client.walkTo(5.5, 8.5)
  await ctx.idle(300)
  const after = await agree(ctx, `${world}, after a walk`, pairs)
  if (Math.abs(client.position().x - 5.5) > 0.5) ctx.problem(`${world}: the player walked to ${client.position().x.toFixed(1)} and not to 5.5`)
  const refused = server.since(mark, /moved too quickly|moved wrongly/).length
  if (refused) ctx.problem(`${world}: the server refused ${refused} moves`)
  await ctx.compare(300)
  return [row, after]
}

/** Takes the player home from such a world. `lift` is how much higher the client has things there (`client.lift` before they left). */
export async function goHome (ctx, mine, lift) {
  const { server, client, username: me } = ctx
  await server.ask(`execute in ${OVER} run tp ${me} ${HOME.x}.5 ${HOME.y} ${HOME.z}.5 0 0`)
  if (client.bot) client.lift = lift
  await ctx.until(() => mine.world === OVER, 10000)
}
