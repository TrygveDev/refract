// A cushion, which 26.3 brought. A right click sits the player down on it, the sneak key gets them up again, and a hit
// takes it along. An older client has a seat it can't see and something of ours to look at, which it aims at.
//
// In the hand it is a carpet for an older client, or with the pack from 1.14 on an armor stand that looks like it, which its game doesn't put down by itself.
import { HOME } from '../context.js'
import { hit } from '../entities.js'
import { clientStack } from '../items.js'
import { Mounts } from '../mount.js'
import { ride } from '../player.js'

/** What the player aims at, by the protocol: the cushion, an area of its size, or a falling carpet. */
const kind = protocol => protocol >= 777 ? 'cushion' : protocol >= 762 ? 'interaction' : 'falling carpet'

/** What the stack is for the client, or undefined where another check has that. */
const inHand = (protocol, packs) => protocol >= 777 ? 'red_cushion' : protocol < 477 ? undefined : packs ? 'armor_stand' : 'red_carpet'

/** Puts one of sixteen down and clicks at the side of a block, where none can lie. */
async function byHand (ctx, there) {
  const { server, client, protocol } = ctx
  const floor = { x: HOME.x, y: HOME.y - 1, z: HOME.z + 2 }
  const holds = count => there(`execute if items entity ${ctx.username} hotbar.0 red_cushion[count=${count}]`)
  await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 0 40`)
  // The one that was broken lies there, and would be picked up.
  await server.ask('kill @e[type=item]')
  await ctx.give(36, 'red_cushion', 16)
  const [is, want] = [clientStack(protocol, client.slots()[36])?.name, inHand(protocol, ctx.options.packs)]
  if (want && is !== want) ctx.problem(`the cushions are ${is} in the hand, not ${want}`)
  await client.select(0)
  const start = Date.now()
  await client.place(floor, 1)
  client.takeOne(36)
  if (!await ctx.until(() => there(`execute positioned ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 2.5} if entity @e[type=cushion,distance=..0.6]`), 2000)) ctx.problem('the server never put the cushion down')
  if (!await ctx.until(() => holds(15), 1000)) ctx.problem('the server\'s stack isn\'t one smaller')
  await ctx.idle(500)
  const told = ctx.counts(36, start)
  if (told.includes(16)) ctx.problem(`the client was told of ${told.join(', then ')} in the hand after it had put one down`, ctx.packets(/block_place|acknowledge|slot|set_player_inventory/, start, 12))
  await client.place({ x: HOME.x, y: HOME.y - 1, z: HOME.z }, 3)
  await ctx.idle(500)
  if (!await holds(15)) ctx.problem('a click at the side of a block took one')
  return is
}

export default {
  name: 'cushion',
  timeoutMs: 40000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const mounts = new Mounts(ctx)
    const [x, y, z] = [HOME.x + 0.5, HOME.y, HOME.z + 2.5]
    const cushion = '@e[type=cushion,limit=1]'
    const lines = () => ctx.packets(/spawn_entity|passengers|attach_entity|entity_destroy|use_entity|attack|interact/)
    const there = async command => (await server.ask(command)).some(l => /Test passed/i.test(l))
    const sits = () => there(`execute as ${cushion} on passengers if entity @s[name=${ctx.username}]`)
    /** The ID of what the player aims at. 1.8 has three names for a falling block. */
    const target = () => protocol >= 762
      ? client.entityAt({ x, y, z }, 1, kind(protocol))
      : Object.values(client.bot.entities).find(e => /^falling_?(block|sand|objects)$/i.test(e.name) && Math.hypot(e.position.x - x, e.position.z - z) < 1)?.id ?? null
    try {
      await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${y} ${HOME.z + 0.5} 0 40`)
      await server.order(`clear ${ctx.username}`)
      await server.order(`summon cushion ${x} ${y} ${z} {color:"red"}`)
      const seen = await ctx.until(() => target(), 2000)
      if (seen == null) { ctx.problem('the client has nothing to aim at', lines()); return }

      await client.useEntity(seen)
      if (!await ctx.until(sits, 2000)) ctx.problem('a right click doesn\'t sit the player down', lines())
      if (!await ctx.until(() => mounts.riding != null, 1000)) ctx.problem('the client doesn\'t know that it sits', lines())
      if (!await ride(ctx, { shift: true }, async () => !await sits())) ctx.problem('the sneak key doesn\'t get the player up', lines())
      if (!await ctx.until(() => mounts.riding == null, 1000)) ctx.problem('the client doesn\'t know that it got up', lines())

      await client.select(0)
      hit(client, seen)
      if (!await ctx.until(async () => !await there(`execute if entity ${cushion}`), 2000)) { ctx.problem('a hit doesn\'t break it', lines()); return }
      if (!await ctx.until(() => target() == null, 1500)) ctx.problem('the cushion is gone, and the client still sees it', lines())
      const is = await byHand(ctx, there)
      return { summary: `sat down on a cushion (${kind(protocol)}), got up, broke it and put one down as ${is}` }
    } finally {
      mounts.stop()
      await server.ask('kill @e[type=!minecraft:player]')
      await server.order(`clear ${ctx.username}`)
      await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
    }
  }
}
