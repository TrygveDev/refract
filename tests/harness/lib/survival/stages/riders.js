import { listen } from '../entities.js'
import { HOME } from '../context.js'

// Mobs that ride: a chicken on a pig, a cow in a boat, two in a boat and two on a camel or a camel husk. The client seats a rider only when it has both the
// rider and the mount, so what is told too early counts for nothing. A 1.8 client has room for one on each, and the others sit on a seat
// beside it, as a boat with two does itself. So it also counts whether everybody goes where the mount goes.

/** Who sits on what for a client that got `packets`, as a map from rider to mount. */
export function seats (packets) {
  const known = new Set()
  const seated = new Map()
  for (const { name, data } of packets) {
    if (/^(spawn_entity(_living)?|named_entity_spawn)$/.test(name)) known.add(data.entityId)
    else if (name === 'entity_destroy') {
      for (const id of data.entityIds ?? [data.entityId]) {
        known.delete(id)
        for (const [rider, mount] of seated) if (rider === id || mount === id) seated.delete(rider)
      }
    } else if (name === 'attach_entity' && 'leash' in data && !data.leash) {
      if (!known.has(data.entityId)) continue
      if (known.has(data.vehicleId)) seated.set(data.entityId, data.vehicleId)
      else seated.delete(data.entityId)
    } else if (name === 'set_passengers' && known.has(data.entityId)) {
      for (const [rider, mount] of seated) if (mount === data.entityId) seated.delete(rider)
      for (const id of data.passengers) if (known.has(id)) seated.set(id, data.entityId)
    }
  }
  return seated
}

const STILL = 'NoAI:1b,Silent:1b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty"'
const GROUPS = [['pig', 'chicken'], ['oak_boat', 'cow'], ['oak_boat', 'cow', 'villager'], ['camel', 'zombie', 'villager'], ['camel_husk', 'husk', 'parched']]

export default {
  name: 'riders',
  timeoutMs: 40000,
  async run (ctx) {
    const { server, client } = ctx
    const heard = listen(client)
    const [x, z, away] = [HOME.x + 2.5, HOME.z + 3.5, HOME.z + 300.5]
    try {
      // The mounts wait there, out of the client's sight.
      await server.order(`forceload add ${Math.floor(x)} ${Math.floor(away)}`)
      for (const [mount, ...riders] of GROUPS) {
        const start = Date.now()
        const who = `the ${riders.join(' and the ')}`
        // What each of them sits on for the client. A boat on a seat of its own isn't one of them.
        const sat = () => [...seats(heard.since(start, /./))].filter(([rider]) => !/boat/i.test(client.bot?.entities[rider]?.name)).map(([, on]) => on)
        const lines = () => ctx.packets(/spawn_entity|passengers|attach_entity|entity_destroy/)
        const passengers = riders.map(rider => `{id:"${rider}",Tags:["rider"],${STILL}}`).join()
        await server.order(`summon ${mount} ${x} -60 ${z} {Tags:["mount"],${STILL},Passengers:[${passengers}]}`)
        if (!await ctx.until(() => sat().length === riders.length, 2000)) ctx.problem(`${who} don't all sit on the ${mount} for the client`, lines())
        if (client.bot) {
          const near = () => sat().every(on => Math.hypot(client.bot.entities[on]?.position.x - x + 3, client.bot.entities[on]?.position.z - z) < 1.5)
          await server.order(`tp @e[tag=mount] ${x - 3} -60 ${z}`)
          if (!await ctx.until(near, 2000)) ctx.problem(`the ${mount} went three blocks, and not everybody on it went along for the client`, lines())
        }
        // Far enough that the client forgets them, and back.
        await server.order(`tp @e[tag=mount] ${x} -60 ${away}`)
        if (!await ctx.until(() => sat().length === 0, 3000)) ctx.problem(`the ${mount} left, and the client still has it with somebody on it`, lines())
        await server.order(`tp @e[tag=mount] ${x} -60 ${z}`)
        if (!await ctx.until(() => sat().length === riders.length, 3000)) ctx.problem(`the ${mount} came back, and ${who} don't all sit on it for the client`, lines())
        await server.ask('kill @e[tag=mount]')
        await server.ask('kill @e[tag=rider]')
        await ctx.idle(300)
      }
      return {}
    } finally {
      heard.stop()
      await server.ask('forceload remove all')
    }
  }
}
