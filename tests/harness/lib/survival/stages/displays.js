// Blocks and items on show. From 1.19.4 on the client has block and item displays. An older one sees a stand,
// invisible and without a size, that wears the block. It wears a flat item too from 1.16.2 on. Before, and where the item is to face the player,
// a snowball with its picture rides the stand, and up to 1.13.2 a dropped item. One that shines by itself is worn from 1.9 on, by a stand that burns.
// What rides a mob is worn by a stand of its own on potion clouds and an evoker's fangs, as high as it belongs (engine/steps/s761_762/hats.calx). Where those can't have it at the right height, and beside the mob, it is on a stand that goes along.
import { HOME } from '../context.js'
import { listen } from '../entities.js'
import { COW, HIGHER, LIFTS, piles } from './floating-text.js'
import { seats } from './riders.js'

/** How high the middle of what a stand wears is above its feet, and of what a small one wears. */
const WORN = 1.6885
const WORN_SMALL = 0.90075
/** How far above the feet of a stand the middle of a flat item is that it wears, and how far before them. */
const WORN_FLAT = [2.1963, 0.2734]
/** How far below an item display that lies on a block the stand is that its dropped or thrown item rides: high enough for the item to be lit from the block it is in. */
const BELOW = 0.1725
/** How far above a cart's place, and a boat's, 26.4.1 has a rider. */
const ON_WHEELS = 0.1875
const NEAR = 0.05
/** How far a thing over somebody may be off. */
const OFF = 0.11

/** The first client whose items have models by a number, by which the pack gives a display its own size (engine/steps/s761_762/forms.calx). */
const NUMBERED = 477
/** Which part of a stand has a thing of each size with the pack: the slot it is in, and whether the stand is a small one. */
const SIZES = [[4, 1, false], [2, 1, true], [1, 5, false], [0.7, 5, true], [0.5, 0, false], [0.25, 0, true]]
/** How far above the feet of a stand and beside them the middle of a thing is that it holds, and one that a small stand holds. */
const HELD = [1.376, 0.3125]
const HELD_SMALL = [0.6885, 0.15625]
/** How far below that a client before 1.16.2 has it, as the light of a stand is that at its feet there: on the head and in a hand of a large stand. The left hand has it so in every game. */
const LOWER = { head: 1.6885, hand: 1.375 }
/** Where the numbers of the pack's models at full size begin (`FULLER` in engine/textures/looks.calx). */
const FULL = 14500000

/** What `packets` put on the head of each entity, or in another `slot` than that, by its ID, as the client reads it. */
export function heads (packets, protocol, where = protocol === 47 ? 4 : 5) {
  const on = new Map()
  for (const { name, data } of packets) {
    if (name === 'entity_destroy') for (const id of data.entityIds ?? [data.entityId]) on.delete(id)
    if (name !== 'entity_equipment') continue
    for (const { slot, item } of data.equipments ?? [data]) if (slot === where) on.set(data.entityId, item)
  }
  return on
}

/** What `packets` have the armor stands `stands` hold and wear: the entity, the slot, whether it is a small one, the item, how high the middle of that is above the stand's feet, and how far beside them. */
export function had (packets, protocol, stands) {
  return (protocol === 47 ? [4] : [5, 0, 1]).flatMap(slot => {
    const on = heads(packets, protocol, slot)
    return stands.filter(e => on.has(e.id)).map(entity => {
      const [item, small] = [on.get(entity.id), Boolean(entity.metadata?.[protocol === 47 ? 10 : flags(protocol)] & 1)]
      const head = slot > 1
      const [up, aside] = head ? [small ? WORN_SMALL : WORN, 0] : small ? HELD_SMALL : HELD
      const low = numberOf(item) >= FULL && (protocol < 751 || slot === 1) ? head ? LOWER.head * (small ? 0.7 : 1) : LOWER.hand * (small ? 0.5 : 1) : 0
      return { entity, slot, small, item, up: up - low, aside }
    })
  })
}

/** Whether something is at `at` that is `aside` from `there`, whichever way its stand looks. */
const isAt = (at, there, aside) => Math.abs(at[1] - there[1]) < NEAR && Math.abs(Math.hypot(at[0] - there[0], at[2] - there[2]) - aside) < NEAR

export default {
  name: 'displays',
  timeoutMs: 40000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const heard = listen(client)
    const [x, y, z] = [HOME.x + 0.5, -58, HOME.z + 3.5]
    const start = Date.now()
    const all = () => heard.since(start, /./)
    const lines = () => ctx.packets(/spawn_entity|equipment|passengers|attach_entity|teleport|entity_metadata/)
    const stands = () => Object.values(client.bot.entities)
      .filter(e => /^armor_?stand$/i.test(e.name) && Math.hypot(e.position.x - x, e.position.z - z) < 4)
    /** The things the client shows on stands, as `[what, x, y, z, aside]` with how high the middle of each is, and how far beside that place. */
    const worn = () => had(all(), protocol, stands()).map(({ entity: { position }, item, up, aside }) => [ctx.shownRaw(item ?? null), position.x, position.y - client.lift + up, position.z, aside])
      .filter(([what]) => /\w+_block|stone/.test(what))
    const expect = async (what, wanted) => {
      const right = () => {
        const now = worn()
        return now.length === wanted.length && wanted.every(([item, ...at]) => now.some(([shown, x, y, z, aside]) => shown.includes(item) && isAt(at, [x, y, z], aside)))
      }
      if (!await ctx.until(right, 1500)) ctx.problem(`${what}: the client shows ${JSON.stringify(worn())}, and should show ${JSON.stringify(wanted)}`, lines())
    }
    try {
      await server.order(`summon block_display ${x} ${y} ${z} {Tags:["show"],block_state:"minecraft:diamond_block"}`)
      if (protocol >= 762) {
        const here = () => all().some(p => /^spawn_entity$/.test(p.name) && Math.hypot(p.data.x - x, p.data.z - z) < 0.1)
        if (!await ctx.until(here, 1500)) ctx.problem('the block display never reached the client')
        return { shown: 'itself' }
      }
      const show = '@e[tag=show,limit=1]'
      await expect('a block', [['diamond_block', x + 0.5, y + 0.5, z + 0.5]])
      await server.order(`data merge entity ${show} {transformation:{translation:[0f,1f,0f],scale:[0.5f,0.5f,0.5f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}`)
      await expect('half the size and a block higher', [['diamond_block', x + 0.25, y + 1.25, z + 0.25]])
      await server.order(`tp ${show} ${x - 1} ${y} ${z} 90 0`)
      // It looks west now, and its corner is where it was: the middle is north of it no longer, but to the west.
      await expect('moved and turned', [['diamond_block', x - 1.25, y + 1.25, z + 0.25]])
      await server.order(`kill ${show}`)
      await expect('removed', [])

      await server.order(`summon block_display ${x} ${y} ${z} {Tags:["show"],block_state:"minecraft:gold_block",Passengers:[{id:"block_display",Tags:["part"],block_state:"minecraft:iron_block",transformation:{translation:[0f,1f,0f],scale:[1f,1f,1f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}]}`)
      await expect('one on another', [['gold_block', x + 0.5, y + 0.5, z + 0.5], ['iron_block', x + 0.5, y + 1.5, z + 0.5]])
      await server.order(`tp ${show} ${x} ${y + 1} ${z}`)
      await expect('one on another, moved', [['gold_block', x + 0.5, y + 1.5, z + 0.5], ['iron_block', x + 0.5, y + 2.5, z + 0.5]])
      await server.order('kill @e[type=block_display]')
      await expect('both removed', [])

      const packed = Boolean(ctx.options.packs) && protocol >= NUMBERED
      if (packed) {
        await server.order(`summon item_display ${x} ${y} ${z} {Tags:["show"],item:{id:"minecraft:diamond_block",count:1}}`)
        for (const [size, slot, small] of SIZES) {
          /** The stands that have it: in which slot, whether they are small, and how far it is above its place and beside it. */
          const has = () => had(all(), protocol, stands()).filter(({ item }) => numberOf(item) >= FULL)
            .map(({ entity: { position }, slot, small, up, aside }) => [slot, small, position.y - client.lift + up - y, Math.hypot(position.x - x, position.z - z) - aside])
          const right = () => { const now = has(); return now.length === 1 && now[0][0] === slot && now[0][1] === small && Math.abs(now[0][2]) < NEAR && Math.abs(now[0][3]) < NEAR }
          await server.order(`data merge entity ${show} {transformation:{translation:[0f,0f,0f],scale:[${size}f,${size}f,${size}f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}`)
          if (!await ctx.until(right, 1500)) ctx.problem(`${size} times as large: the client has it as [slot, small, up, aside] ${JSON.stringify(has())}, and should have it in slot ${slot} of a ${small ? 'small' : 'large'} stand and where it belongs`, lines())
        }
        await server.order(`kill ${show}`)
        if (!await ctx.until(() => !stands().length, 1500)) ctx.problem('the block in six sizes is gone, and the client still has a stand of it')
      }

      const then = Date.now()
      // The pack has the diamond as large as the display, and its middle is where a block's is.
      const [under, before] = packed ? [WORN - (protocol < 751 ? LOWER.head : 0), 0] : WORN_FLAT
      /** How the client shows the diamond now: `worn`, or as the `dropped` or `thrown` one that rides the stand. */
      const how = () => {
        const seated = seats(all())
        const on = heads(all(), protocol)
        for (const e of stands()) {
          const below = y - (e.position.y - client.lift)
          if (/diamond/.test(ctx.shownRaw(on.get(e.id) ?? null) ?? '')) return Math.abs(below - under) < NEAR && Math.abs(Math.hypot(e.position.x - x, e.position.z - z) - before) < NEAR ? 'worn' : `worn ${below} below`
          const rider = [...seated].find(([, mount]) => mount === e.id)?.[0]
          const name = client.bot.entities[rider]?.name ?? ''
          if (Math.abs(below - BELOW) < NEAR) { if (/^item(_stack)?$/i.test(name)) return 'dropped'; if (/^snowball$/i.test(name)) return 'thrown' }
        }
        return 'nothing'
      }
      const burns = () => stands().some(e => e.metadata?.[0] & 1)
      const shows = async (what, wanted, bright) => {
        // Up to 1.16.1 every stand without a size burns, or what it wears would be black where its feet are in a block.
        if (!await ctx.until(() => how() === wanted && (protocol < 751 || burns() === bright), 1500)) ctx.problem(`${what}: the client has the diamond ${how()} on a stand that burns: ${burns()}, and should have it ${wanted}`, lines())
      }
      await server.order(`summon item_display ${x} ${y} ${z} {Tags:["show"],item:{id:"minecraft:diamond",count:1}}`)
      await shows('a diamond', packed || protocol >= 751 ? 'worn' : protocol >= 477 ? 'thrown' : 'dropped', false)
      const diamond = () => heard.since(then, /^entity_metadata$/).some(p => /diamond/.test(p.data.metadata.map(m => m.value && typeof m.value === 'object' ? ctx.shownRaw(m.value) : '').join()))
      if (!packed && protocol < 751 && !await ctx.until(diamond, 1500)) ctx.problem('what rides the stand is no diamond', lines())
      await server.order(`data merge entity ${show} {brightness:{sky:15,block:15}}`)
      if (protocol >= 107) await shows('one that shines', 'worn', true)
      await server.order(`data merge entity ${show} {billboard:"center"}`)
      if (protocol >= 107) await shows('one that faces the player', protocol >= 477 ? 'thrown' : 'dropped', false)
      await server.order(`kill ${show}`)
      if (!await ctx.until(() => !stands().length, 1500)) ctx.problem('the item display is gone, and the client still has its stand')

      // What is beside a cow goes along with it on a stand that rides nothing (engine/steps/s761_762/mounts.calx).
      const mount = name => Object.values(client.bot.entities).find(e => name.test(e.name) && Math.hypot(e.position.x - x, e.position.z - z) < 8)
      const cow = () => mount(/^cow$/i)
      /** Where the middle of each gold block is that a stand beside `it`, the cow, wears, from its place. */
      const besides = (it = cow()) => {
        const seated = seats(all())
        if (!it) return []
        return had(all(), protocol, Object.values(client.bot.entities).filter(e => /^armor_?stand$/i.test(e.name) && !seated.has(e.id))).filter(({ item }) => /gold_block/.test(ctx.shownRaw(item ?? null) ?? ''))
          .map(({ entity: { position }, up, aside }) => [position.x - it.position.x, position.y - it.position.y + up, position.z - it.position.z, aside])
      }
      const along = async (what, wanted, of = cow) => {
        const right = () => { const now = besides(of()); return now.length === wanted.length && wanted.every(one => now.some(([x, y, z, aside]) => isAt(one, [x, y, z], aside))) }
        if (!await ctx.until(right, 1500)) ctx.problem(`${what}: the client has the blocks at ${JSON.stringify(besides(of()))} from their mount, and should have them at ${JSON.stringify(wanted)}`, lines())
      }
      const part = (dx, dy, dz) => `{id:"block_display",Tags:["show"],block_state:"minecraft:gold_block",transformation:{translation:[${dx}f,${dy}f,${dz}f],scale:[0.6f,0.6f,0.6f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}`
      const middle = (dx, dy, dz, up = COW) => [dx + 0.3, up + dy + 0.3, dz + 0.3]
      await server.order(`summon cow ${x + 1} -60 ${z} {NoAI:1b,Silent:1b,Tags:["seat"],Passengers:[${part(0.6, -0.9, -0.3)}]}`)
      await along('a block beside a cow', [middle(0.6, -0.9, -0.3)])
      await server.order(`tp @e[tag=seat,limit=1] ${x + 1.75} -60 ${z + 0.5}`)
      if (!await ctx.until(() => Math.abs(cow().position.x - x - 1.75) < NEAR, 1500)) ctx.problem('the cow didn\'t go', lines())
      await along('beside a cow that went', [middle(0.6, -0.9, -0.3)])
      await server.order('kill @e[type=!minecraft:player]')
      if (!await ctx.until(() => !cow() && !stands().length, 1500)) ctx.problem(`the cow and its block are gone, and the client still has ${stands().length} stands`, lines())
      // A cart and a boat take longer to a new place than a stand, which is told how far they are in each tick. A boat that looks to the west has the first of two riders a fifth of a block ahead of its middle, and the other behind it.
      if (protocol >= 107 && protocol < 762) {
        const [cart, boat] = [() => mount(/minecart/i), () => mount(/boat/i)]
        for (const [kind, of, blocks, wanted] of [
          ['minecart', cart, [part(0.6, 1, -0.3)], [middle(0.6, 1, -0.3, ON_WHEELS)]],
          ['oak_boat', boat, [part(0.6, 1, -0.3), part(0.6, 1, 0.9)], [middle(0.4, 1, -0.3, ON_WHEELS), middle(1.2, 1, 0.9, ON_WHEELS)]]
        ]) {
          await server.order(`summon ${kind} ${x} -60 ${z} {Tags:["seat"],Rotation:[90f,0f],Passengers:[${blocks.join()}]}`)
          await along(`beside a ${kind}`, wanted, of)
          for (let i = 0; i < 4; i++) await server.order('execute as @e[tag=seat,limit=1] at @s run tp @s ~0.4 ~ ~0.2')
          if (!await ctx.until(() => Math.abs((of()?.position.x ?? 0) - x - 1.6) < NEAR, 1500)) ctx.problem(`the ${kind} didn't go`, lines())
          await along(`beside a ${kind} that went`, wanted, of)
          await server.order('kill @e[type=!minecraft:player]')
          if (!await ctx.until(() => !of() && !stands().length, 1500)) ctx.problem(`the ${kind} and its blocks are gone, and the client still has ${stands().length} stands`, lines())
        }
      }
      const many = Array.from({ length: 10 }, (_, i) => [Math.round(Math.cos(i * 0.6) * 10) / 10 - 0.3, Math.round(i - 5) / 10, Math.round(Math.sin(i * 0.6) * 10) / 10 - 0.3])
      await server.order(`summon cow ${x} -60 ${z} {NoAI:1b,Silent:1b,Tags:["seat"],Passengers:[${many.map(at => part(...at)).join()}]}`)
      await along('ten blocks around a cow', many.map(at => middle(...at)))
      await server.order('kill @e[type=!minecraft:player]')
      if (!await ctx.until(() => !stands().length, 1500)) ctx.problem(`the ten blocks are gone, and the client still has ${stands().length} stands`, lines())

      // Many that are on their way and go away in the same tick, as a plugin that is done with its show has them do: at once after they set out, and later.
      if (protocol < 762) {
        const many = '{Tags:["many"],block_state:"minecraft:gold_block"}'
        for (const after of [0, 500]) {
          // Seven commands make 128 of one.
          await server.order(`summon block_display ${x} ${y} ${z} ${many}`)
          for (let i = 0; i < 7; i++) await server.order(`execute at @e[tag=many] run summon block_display ~ ~ ~ ${many}`)
          if (!await ctx.until(() => stands().length === 128, 3000)) ctx.problem(`the client has ${stands().length} of 128 displays`, lines())
          await server.order('execute as @e[tag=many] run data merge entity @s {teleport_duration:59}')
          const from = Math.min(...stands().map(e => e.position.x))
          await server.order('execute as @e[tag=many] at @s run tp @s ~1 ~ ~')
          await ctx.idle(after)
          const there = stands().map(e => e.position.x - from)
          if (after && protocol >= 107 && !there.every(n => n > 0.05 && n < 0.6)) ctx.problem(`${after} ms after they set out on a way of 3 s the displays are ${Math.min(...there)} to ${Math.max(...there)} of it farther`, lines())
          await server.order('kill @e[tag=many]')
          if (!await ctx.until(() => !stands().length, 1500)) ctx.problem(`128 displays went away on their way, and the client still has ${stands().length} stands`, lines())
        }
      }
      if (protocol < 107) return {}

      /** The gold block over the cow: how far above where an older client has a rider, and whether it burns. */
      const over = () => {
        const pile = piles(client, heard, protocol)
        const it = cow()
        // On a stand that goes along it is right above the cow.
        return had(all(), protocol, stands()).filter(({ entity: { id, position: at }, item, aside }) => /gold_block/.test(ctx.shownRaw(item ?? null) ?? '') && (pile.on.has(id) || (it && Math.abs(Math.hypot(at.x - it.position.x, at.z - it.position.z) - aside) < NEAR)))
          .map(({ entity: { id, position, metadata }, up }) => [(pile.on.has(id) ? pile.lift(id) : position.y - it.position.y - COW + HIGHER) + up, Boolean(metadata?.[0] & 1)])
      }
      const hat = async (what, up, bright) => {
        const right = () => { const now = over(); return now.length === 1 && Math.abs(now[0][0] - up - HIGHER) < OFF && now[0][1] === bright }
        if (!await ctx.until(right, 1500)) ctx.problem(`${what}: the client has the block at ${JSON.stringify(over())}, and should have it ${up + HIGHER} up, ${bright ? 'burning' : 'and not burning'}`, lines())
      }
      const held = up => `transformation:{translation:[0f,${up}f,0f],scale:[0.6f,0.6f,0.6f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}`
      await server.order(`summon cow ${x + 1} -60 ${z} {NoAI:1b,Silent:1b,Tags:["seat"],Passengers:[{id:"item_display",Tags:["show"],item:{id:"minecraft:gold_block",count:1},${held(1)}}]}`)
      await hat('a block over a cow', 1, false)
      await server.order(`data merge entity ${show} {${held(2)},brightness:{sky:15,block:15}}`)
      await hat('higher over it, and bright', 2, true)
      await server.order(`ride ${show} dismount`)
      // It stays where it was, and the cow goes.
      await server.order(`tp @e[tag=seat,limit=1] ${x + 2} -60 ${z + 0.5}`)
      if (!await ctx.until(() => !over().length && worn().length === 1, 1500)) ctx.problem(`off the cow: the client has the block at ${JSON.stringify(over())} over it, and shows ${JSON.stringify(worn())}`, lines())
      await server.order(`ride ${show} mount @e[tag=seat,limit=1]`)
      await hat('on the cow again', 2, true)
      await server.order(`kill ${show}`)
      const left = () => Object.values(client.bot.entities).filter(e => stands().includes(e) || piles(client, heard, protocol).under(e.id) in LIFTS)
      if (!await ctx.until(() => !left().length, 1500)) ctx.problem(`the block over the cow is gone, and the client still has ${left().map(e => e.name).join(', ')}`, lines())
      return {}
    } finally {
      heard.stop()
      await server.ask('kill @e[type=!minecraft:player]')
    }
  }
}

// The number of the model that `item` has, as the client reads it.
function numberOf (item) { return item?.nbtData?.value?.CustomModelData?.value ?? 0 }

// Where an armor stand's own flags are: 1.9 put them at 10, 1.10 at 11, 1.14 at 13, 1.15 at 14 and 1.17 at 15.
function flags (protocol) {
  return protocol >= 755 ? 15 : protocol >= 573 ? 14 : protocol >= 477 ? 13 : protocol >= 210 ? 11 : 10
}
