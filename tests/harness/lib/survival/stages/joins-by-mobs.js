// Players join beside a copper golem and a fox that get another thing into their hand in every tick, and say no to the pack, yes, or yes after a while.
// Between the yes and the first mob that is shown as itself, Refract knows what the mobs look like but not yet how their parts are joined. The first player of
// a server waits longest for that, as it is read from files then. So the bot itself comes to such mobs too, before any stage.
import { HOME } from '../context.js'
import { listen, summon } from '../entities.js'
import { clientStack } from '../items.js'
import { hasPack, takePacks } from '../packs.js'

const ANSWERS = [['no', { no: true }], ['yes', {}], ['yes after three seconds', { after: 3000 }]]
/** The clients that see each as Refract draws it when they have the pack, from and up to before. Its stand-in holds nothing then, and the thing is in a hand of its own. */
const DRAWN = { copper_golem: [107, 773], fox: [107, 477] }
const THINGS = ['apple', 'bread', 'stick']
/** Milliseconds between two things: half a tick, so that there is another one in each. */
const EVERY = 25

/** What `heard` last said entity `id` has in its main hand: a name, or null for nothing. */
export function inHand (protocol, heard, id) {
  const told = heard.packets.filter(p => p.name === 'entity_equipment' && p.data.entityId === id).flatMap(p => p.data.equipments ?? [p.data]).filter(e => e.slot === 0)
  return told.length ? clientStack(protocol, told.at(-1).item)?.name ?? null : null
}

/** Gives what is tagged `gets` one thing after another. It doesn't wait for what the server says to it, which takes longer than a tick. */
function give (server) {
  let given = 0
  const every = setInterval(() => server.backend.command(`item replace entity @e[tag=gets] weapon.mainhand with minecraft:${THINGS[given++ % THINGS.length]}`), EVERY)
  return () => {
    clearInterval(every)
    return THINGS[(given - 1) % THINGS.length]
  }
}

export default {
  name: 'joins-by-mobs',
  timeoutMs: 90000,
  async before (server) {
    await server.order('forceload add 0 0')
    for (const [i, type] of Object.keys(DRAWN).entries()) await server.order(`summon minecraft:${type} ${0.5 + 2 * i} -60 4.5 {Tags:["gets"],NoAI:1b,Silent:1b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty"}`)
    const stop = give(server)
    return async () => {
      stop()
      await server.order('kill @e[tag=gets]')
      await server.order('forceload remove 0 0')
    }
  },
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (!ctx.options.packs || !hasPack(protocol)) return 'skipped'
    const near = listen(client)
    const mobs = []
    for (const [i, type] of Object.keys(DRAWN).entries()) mobs.push(await summon(ctx, near, type, { x: HOME.x + 0.5 + 2 * i, z: HOME.z + 4.5 }))
    near.stop()
    for (const mob of mobs) await server.order(`tag ${mob.selector} add gets`)
    const stop = give(server)
    const joining = ANSWERS.map(async ([answer, how], n) => {
      const other = new client.constructor({ port: client.port, protocol, username: `RefractJoin${n}`, trace: null, report: { parseErrors: [], handlerErrors: [], announced: null }, log: () => {} })
      const heard = listen(other)
      try {
        const joined = other.connect()
        const offers = takePacks(other, how)
        await joined
        await ctx.until(() => offers[0]?.done || other.ended, 15000)
        if (!offers[0]?.done || offers[0].error) ctx.problem(`who says ${answer}: ${offers[0]?.error ?? 'the pack was never answered'}`)
        // How the parts are joined comes some ticks after the pack.
        await ctx.idle(1500)
      } catch (e) {
        ctx.problem(`who says ${answer}: ${e.message}`)
      }
      return { answer, how, other, heard }
    })
    const all = await Promise.all(joining)
    const thing = stop()
    const rows = []
    for (const { answer, how, other, heard } of all) {
      const right = mob => inHand(protocol, heard, mob.id) === (!how.no && protocol >= DRAWN[mob.type][0] && protocol < DRAWN[mob.type][1] ? null : thing)
      if (other.ended) ctx.problem(`who says ${answer} is thrown out beside mobs that hold something: ${other.ended}`)
      else for (const mob of mobs) if (!await ctx.until(() => right(mob), 2000)) ctx.problem(`who says ${answer} has the ${mob.type} hold ${inHand(protocol, heard, mob.id)} and it has ${thing}`)
      rows.push({ answer, told: heard.packets.filter(p => p.name === 'entity_equipment').length })
      await other.quit().catch(() => {})
    }
    return { rows }
  }
}
