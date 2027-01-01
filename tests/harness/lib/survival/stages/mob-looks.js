// How entities look: what their metadata says, read at the place each version's own client reads it.
import { HOME } from '../context.js'
import { listen, summon } from '../entities.js'

/** The first metadata entry of an entity class's own: `Entity` got four more of them over the years. */
const own = protocol => protocol >= 755 ? 8 : protocol >= 477 ? 7 : protocol >= 210 ? 6 : 5

/** The woods a boat could be made of, in the order the client numbers them (`Boat.Type`, and 1.9's `EntityBoat`). */
export const woods = protocol => ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'cherry', 'dark_oak', 'mangrove', 'bamboo']
  .filter(w => protocol >= { cherry: 762, bamboo: 761, mangrove: 759 }[w] || !['cherry', 'bamboo', 'mangrove'].includes(w))

/** Boats of 26.4.1, and the wood a client without them is shown: the one its boat item gets. */
const BOATS = [
  ['oak_boat', 'oak'], ['spruce_boat', 'spruce'], ['birch_boat', 'birch'], ['jungle_boat', 'jungle'], ['acacia_boat', 'acacia'], ['dark_oak_boat', 'dark_oak'],
  ['cherry_boat', 'cherry', 'birch'], ['mangrove_boat', 'mangrove', 'jungle'], ['bamboo_raft', 'bamboo', 'oak'], ['pale_oak_boat', 'pale_oak', 'dark_oak'], ['poplar_boat', 'poplar', 'oak'],
  ['dark_oak_chest_boat', 'dark_oak'], ['mangrove_chest_boat', 'mangrove', 'jungle']
]
const SINCE = { pale_oak: 768, poplar: 777 }

/** Animals 1.21.2 gave a size of their own, by type, data and size of a grown one. 1.20.5 to 1.21.1 hear of it as `scale`. */
const SIZES = [
  ['dolphin', ',Age:-24000', 0.65], ['squid', ',Age:-24000', 0.625], ['glow_squid', ',Age:-24000', 0.625], ['salmon', ',type:"small"', 0.5], ['salmon', ',type:"large"', 1.5], ['salmon', '', 1], ['dolphin', '', 1]
]

/** The first metadata entry of an animal's own, after `AgeableMob`. */
const animal = protocol => protocol >= 755 ? 17 : protocol >= 573 ? 16 : protocol >= 477 ? 15 : protocol >= 210 ? 13 : 12

/** Where a zombie up to 1.10.2 has the trade it had in its village, from 1 on, and 0 if it is none of a village. 1.8 only has whether. */
const trade = protocol => protocol >= 107 && protocol < 210 ? 12 : 13

/**
 * Mobs a client has another in place of, with what makes that one look like the real one: the clients it is so for, from and up to
 * before, the metadata entry, by protocol, and its value, which can go by protocol too. `size` is what the client hears of as `scale`.
 */
const STAND_INS = [
  { type: 'copper_golem', clients: [766, 773], size: 0.363 },
  { type: 'camel_husk', clients: [47, 107], entry: () => 19, value: 3 },
  { type: 'shulker', clients: [47, 107], entry: () => 16, value: 2 },
  ...['pillager', 'vindicator'].map(type => ({ type, clients: [47, 315], entry: trade, value: p => p < 107 ? 1 : 4 })),
  { type: 'fox', nbt: ',Sitting:1b', clients: [47, 477], entry: p => p < 107 ? 16 : animal(p), value: 1 },
  { type: 'fox', nbt: '', clients: [47, 477], entry: p => p < 107 ? 16 : animal(p), value: 0 },
  ...[['temperate', 4], ['warm', 1], ['cold', 0]].map(([variant, value]) => ({ type: 'frog', nbt: `,variant:"minecraft:${variant}"`, clients: [47, 759], entry: p => p < 107 ? 18 : animal(p), value }))
]

/** How large the client was last told entity `id` is, of its usual size. */
function sizeOf (heard, id) {
  const told = heard.packets.filter(p => p.name === 'entity_update_attributes' && p.data.entityId === id).flatMap(p => p.data.properties)
  return told.findLast(a => /(^|[.:])scale$/.test(String(a.key)))?.value ?? 1
}

/** What entity `id` is to the client: its type, and its metadata by index where the driver has it. */
function look (client, id) {
  if (!client.bot) return { type: client.world.mobs.get(id)?.kind?.name, data: null }
  const e = client.bot.entities[id]
  return { type: e?.name, data: e?.metadata ?? [] }
}

/** The wood a boat has for the client, or null if that version's boats have none. */
export function woodOf (protocol, { type, data }) {
  if (protocol >= 768) return type?.replace(/(_chest)?_(boat|raft)$/, '') ?? 'none'
  if (protocol < 107) return null
  // Hurt time, direction and damage come first. The oak boat's 0 is the default, so it may be left out.
  const value = data?.[own(protocol) + 3] ?? 0
  return woods(protocol)[value] ?? `wood ${value}`
}

/** Fish by the damage of their item, and the ID of the stand that holds that of entity 0 up to 1.12.2 (engine/fish.calx). */
const FISH = ['cod', 'salmon', 'tropical_fish', 'pufferfish']
const SWIMS = -1879048192

/** The IDs of the stands that draw a newer mob with the pack from 1.9 on (`MOB_IDS` in engine/textures/looks.calx). Each wears a part of it on its head. */
const DRAWN = [-1342177280, -1073741825]
const HEAD = 5

const unseen = (client, id) => Boolean(client.bot.entities[id]?.metadata?.[0] & 0x20)

/** With the pack those stands draw the fish, so its item isn't there. They go where it goes, and each kind has models of its own. */
async function drawnFish (ctx, heard, at) {
  const { server, client } = ctx
  const models = new Map()
  for (const type of FISH) {
    const { id, selector } = await summon(ctx, heard, type, { ...at, nbt: ',NoGravity:1b' })
    const parts = () => Object.values(client.bot.entities).filter(e => e.id >= DRAWN[0] && e.id <= DRAWN[1])
    const near = e => Math.hypot(e.position.x - client.bot.entities[id].position.x, e.position.z - client.bot.entities[id].position.z) < 1.5
    const wears = () => parts().map(e => e.equipment[HEAD]).map(i => i ? `${i.name} ${i.metadata}` : 'nothing').sort().join(', ')
    const right = () => client.bot.entities[id] && parts().length && parts().every(e => near(e) && e.equipment[HEAD] && unseen(client, e.id)) && unseen(client, id) && !client.bot.entities[SWIMS + id]
    if (!await ctx.until(right, 1500)) ctx.problem(`${type}: the client has ${JSON.stringify({ stands: parts().length, near: parts().filter(near).length, wear: wears(), unseen: unseen(client, id), item: Boolean(client.bot.entities[SWIMS + id]) })}`)
    if (models.has(wears())) ctx.problem(`${type} looks like ${models.get(wears())}: both wear ${wears()}`)
    models.set(wears(), type)
    const before = Math.min(...parts().map(e => e.position.x))
    await server.ask(`tp ${selector} ${at.x + 2} -59 ${at.z} 90 0`)
    if (!await ctx.until(() => right() && Math.min(...parts().map(e => e.position.x)) > before + 1, 1500)) ctx.problem(`${type}: its stands stay behind when it goes`)
    await server.ask(`kill ${selector}`)
    if (!await ctx.until(() => !client.bot.entities[id] && !parts().length, 3000)) ctx.problem(`${type}: its stands stay when it has died`)
  }
}

/** Up to 1.12.2 no mob is a fish, but the items are there. Each is in the hand of a stand that goes where the fish goes, and nobody sees either's body. */
async function fish (ctx, heard, at) {
  const { server, client } = ctx
  for (const [damage, type] of FISH.entries()) {
    const { id, selector } = await summon(ctx, heard, type, { ...at, nbt: ',NoGravity:1b' })
    const stand = () => client.bot.entities[SWIMS + id]
    // In the right hand on 1.8, and in the left one after it.
    const held = () => stand()?.equipment[ctx.protocol < 107 ? 0 : 1]
    const near = () => stand() && Math.hypot(stand().position.x - client.bot.entities[id].position.x, stand().position.z - client.bot.entities[id].position.z) < 0.4
    const right = () => near() && held()?.name === 'fish' && held().metadata === damage && unseen(client, id) && unseen(client, SWIMS + id)
    if (!await ctx.until(right, 1500)) ctx.problem(`${type}: the client has ${JSON.stringify({ item: held()?.name, damage: held()?.metadata, near: near(), unseen: [unseen(client, id), unseen(client, SWIMS + id)] })}`)
    const before = stand()?.position.clone()
    await server.ask(`tp ${selector} ${at.x + 2} -59 ${at.z} 90 0`)
    if (!await ctx.until(() => right() && stand().position.x > before.x + 1, 1500)) ctx.problem(`${type}: its item stays behind when it goes`)
    await server.ask(`kill ${selector}`)
    if (!await ctx.until(() => !client.bot.entities[id] && !stand(), 3000)) ctx.problem(`${type}: its item stays when it has died`)
  }
}

/** Which way every boat of the stage points. */
const BOW = 40

/** Where a boat points that `packet` puts in the world, in degrees like a player's yaw. 1.8 has the yaw of its stern, counted from east. */
export function bow (protocol, { yaw }) {
  return (((yaw * 360 / 256) + (protocol < 107 ? 90 : 0)) % 360 + 360) % 360
}

export default {
  name: 'mob-looks',
  timeoutMs: 75000,
  async run (ctx) {
    const { server, client } = ctx
    const heard = listen(client)
    const at = { x: HOME.x + 0.5, z: HOME.z + 3.5 }
    try {
      for (const [type, wood, standIn] of BOATS) {
        const has = SINCE[wood] ? ctx.protocol >= SINCE[wood] : woods(ctx.protocol).includes(wood)
        const right = has ? wood : standIn
        const { id, selector } = await summon(ctx, heard, type, { ...at, nbt: `,Rotation:[${BOW}f,0f]` })
        const points = bow(ctx.protocol, heard.packets.findLast(p => /^spawn_entity/.test(p.name) && p.data.entityId === id).data)
        if (Math.abs(points - BOW) > 2) ctx.problem(`${type}: it points to ${points}, and should point to ${BOW}`)
        const seen = () => woodOf(ctx.protocol, look(client, id))
        const ok = () => seen() === null || seen() === right
        // The type may be told after the spawn, and a wood that is right by default could still change.
        await ctx.idle(60)
        if (!await ctx.until(ok, 1000)) ctx.problem(`${type}: the client shows ${seen()}, and should show ${right}`)
        await server.ask(`kill ${selector}`)
      }
      if (ctx.protocol === 766 || ctx.protocol === 767) {
        for (const [type, nbt, size] of SIZES) {
          const { id, selector } = await summon(ctx, heard, type, { ...at, nbt })
          const right = by => ctx.until(() => Math.abs(sizeOf(heard, id) - by) < 1e-6, 1000)
          await ctx.idle(60)
          if (!await right(size)) ctx.problem(`${type}${nbt}: the client has it ${sizeOf(heard, id)} times as large, and should have it ${size}`)
          if (nbt.includes('Age')) {
            await server.ask(`data merge entity ${selector} {Age:0}`)
            if (!await right(1)) ctx.problem(`${type}: grown up, the client has it ${sizeOf(heard, id)} times as large`)
          }
          await server.ask(`kill ${selector}`)
        }
      }
      for (const { type, nbt = '', clients: [from, to], size, entry, value } of STAND_INS) {
        if (ctx.protocol < from || ctx.protocol >= to || !client.bot) continue
        const { id, selector } = await summon(ctx, heard, type, { ...at, nbt })
        const right = size ?? (typeof value === 'function' ? value(ctx.protocol) : value)
        // What is right by default may be left out, and wrong a moment later.
        await ctx.idle(60)
        const seen = () => size ? sizeOf(heard, id) : Number(look(client, id).data?.[entry(ctx.protocol)] ?? 0)
        if (!await ctx.until(() => Math.abs(seen() - right) < 1e-6, 1000)) ctx.problem(`${type}${nbt}: the client's ${look(client, id).type} has ${seen()}, and should have ${right}`)
        await server.ask(`kill ${selector}`)
      }
      if (ctx.protocol < 393) await (ctx.options.packs && ctx.protocol >= 107 ? drawnFish : fish)(ctx, heard, at)
      // The next stage would take a dying one for its own.
      await ctx.until(() => !client.bot || !Object.values(client.bot.entities).some(e => e !== client.bot.entity && e.name && e.type !== 'player'), 2000)
    } finally {
      heard.stop()
      await server.ask('kill @e[type=!minecraft:player]')
    }
  }
}
