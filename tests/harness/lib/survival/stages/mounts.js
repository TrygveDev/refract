import { at } from '../context.js'
import { entityData } from '../entities.js'
import { Mounts, SPEEDS, STICKS, distance, leap } from '../mount.js'
import { listen, ride } from '../player.js'

// Everything a survival player rides and steers, got on with a right click, ridden ahead and got off
// with the sneak key.
const SADDLE = 'equipment:{saddle:{id:"minecraft:saddle",count:1}}'
const KINDS = [
  { what: 'horse', nbt: `Tame:1b,${SADDLE}` },
  // A camel sits down when it likes, and takes five seconds to sit and stand up again. One that came into the world as a mob does, without data,
  // has just stood up and stays on its feet for twenty seconds.
  { what: 'camel', nbt: SADDLE, plain: true },
  { what: 'pig', nbt: SADDLE },
  { what: 'strider', nbt: SADDLE },
  { what: 'oak_boat', nbt: '', water: true },
  { what: 'bamboo_raft', nbt: '', water: true },
  // Its chest sits in the back for a client before 1.19 (`engine/steps/s758_759/chests.calx`).
  { what: 'oak_chest_boat', nbt: '', water: true, older: [759, 'boat'] },
  { what: 'minecart', nbt: '', rails: true },
  // Its riders have seats of their own at its sides (`engine/steps/s770_771/seats.calx`), and the client knows only one in the middle of a ghast.
  { what: 'happy_ghast', nbt: 'equipment:{body:{id:"minecraft:white_harness",count:1}}', ahead: 2, seated: 'ghast' },
  { what: 'nautilus', nbt: SADDLE, tamed: true, water: true, deep: true }
]
const [TICKS, REST] = [30, 25]
const round = n => Math.round(n * 100) / 100

export default {
  name: 'mounts',
  timeoutMs: 180000,
  async run (ctx) {
    const { server, client } = ctx
    const mounts = new Mounts(ctx)
    const seen = {}
    const p = at(0, 0, 2)
    try {
      const uuid = (await entityData(server, ctx.username, 'UUID')).join(',')
      for (const { what, nbt, water, rails, deep, tamed, plain, seated, older, ahead = 0 } of KINDS) {
        const own = [nbt, tamed && `Owner:[I;${uuid}]`].filter(Boolean).join(',')
        const [floor, y] = [deep ? -62 : -61, deep ? -61.9 : water ? -60.4 : -60]
        const tag = `mount_${what}`
        const selector = `@e[tag=${tag},limit=1]`
        const where = async () => { const [x, y, z] = await entityData(server, selector, 'Pos') ?? []; return { x, y, z } }
        await server.order(`clear ${ctx.username}`)
        await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
        if (water) await server.order(`fill ${p.x - 1} ${floor} ${p.z - 1} ${p.x + 1} -61 ${p.z + 24} minecraft:water`)
        if (rails) {
          await server.order(`fill ${p.x} -60 ${p.z + 1} ${p.x} -60 ${p.z + 14} minecraft:rail`)
          await server.order(`setblock ${p.x} -61 ${p.z} minecraft:redstone_block`)
          await server.order(`setblock ${p.x} -60 ${p.z} minecraft:powered_rail`)
        }
        const stick = STICKS[what]?.stick ?? null
        if (stick) await ctx.give(36, stick)
        await client.select(0)
        const data = `{Silent:1b,Tags:["${tag}"]${own && ',' + own}}`
        await server.order(`summon minecraft:${what} ${p.x}.5 ${y} ${p.z + ahead}.5 ${plain ? '' : data}`.trim())
        if (plain) await server.order(`data merge entity @e[type=minecraft:${what},x=${p.x}.5,y=${y},z=${p.z + ahead}.5,sort=nearest,limit=1] ${data}`)
        const row = seen[what] = {}
        const id = await ctx.until(() => client.entityAt({ x: p.x + 0.5, y, z: p.z + ahead + 0.5 }, 2, ctx.protocol < older?.[0] ? older[1] : null), 3000)
        if (!id) { ctx.problem(`the ${what} never reached the client`); continue }
        await ctx.idle(water ? 1000 : 300)
        row.as = mounts.known.get(id)?.type
        await client.useEntity(id)
        const apartFrom = seated === row.as
        // 1.8 has one seat in a boat, so the player and the chest get one each (`engine/steps/s047_107/seats.calx`).
        const besideChest = what === 'oak_chest_boat' && ctx.protocol < 107
        // Who rides a nautilus sits on a small horse on the squid, a young donkey up to 1.20.4 (`engine/steps/s773_774/ridden.calx`). 1.8 has neither.
        const onHorse = what === 'nautilus' && ctx.protocol >= 107 && ctx.protocol < 774
        const between = besideChest ? /slime/i : onHorse ? (ctx.protocol < 315 ? /horse/i : ctx.protocol < 766 ? /donkey/i : /skeleton_?horse/i) : apartFrom ? /armor_?stand/i : null
        const on = () => between ? between.test(mounts.known.get(mounts.riding)?.type) : mounts.riding === id
        if (!await ctx.until(on, 2000)) { ctx.problem(`${what}, shown as ${row.as}: a right click doesn't get the player on it`); await this.away(ctx, selector); continue }
        await ctx.idle(200)
        if (mounts.seat !== 0) ctx.problem(`${what}: the player has seat ${mounts.seat + 1}, and the first one steers`)
        if (apartFrom) await this.seat(ctx, mounts, what)
        const { yes, why } = mounts.steers(id, stick)
        row.steers = yes ? 'its own game' : why
        const from = await where()
        const mine = await mounts.drive(id, { forward: true }, { ticks: TICKS, rest: REST, held: stick })
        await ctx.idle(300)
        let to = await where()
        // A cart rolls on, and is somewhere else by the time the client hears of it.
        if (rails) await ctx.until(async () => { const last = to; to = await where(); await ctx.idle(200); return Math.abs(to.z - last.z) < 0.01 }, 6000)
        row.went = round(to.z - from.z)
        const apart = c => Math.hypot(to.x - c.x, to.y - c.y, to.z - c.z)
        let least = apart(mine ?? mounts.position(id))
        // What the server moves may still be going, and the client sees it pass that place a moment later.
        if (!mine) await ctx.until(() => { least = Math.min(least, apart(mounts.position(id))); return least < 0.1 }, 600)
        row.apart = round(least)
        row.corrections = mounts.corrections.length
        if (!mine && !rails) row.answered = mounts.answered
        row.told = mounts.known.get(id).speed === null ? 'no speed' : round(mounts.known.get(id).speed)
        if (!rails) {
          // A strider off lava shivers, and the server tells of a lower speed.
          row.should = round(distance(what, TICKS, REST, mounts.known.get(id).speed ?? SPEEDS[what]))
          // What walks on by itself has gone on while the server answered.
          if (row.went < row.should / 2) ctx.problem(`${what}, shown as ${row.as}: went ${row.went} blocks, not ${row.should} (${row.steers})`)
        } else if (row.went < 3) ctx.problem(`the minecart went ${row.went} blocks`)
        if (row.apart > 0.5) ctx.problem(`${what}: the server and the client have it ${row.apart} blocks apart`)
        if (row.corrections) ctx.problem(`${what}: the server put it back ${row.corrections} times`)
        // 1.8 only asks: for a turn, a jump and a dash. A newer game does these itself.
        if (ctx.protocol < 107 && ['horse', 'camel'].includes(what)) await this.ask(ctx, mounts, { id, what, row, where })
        if (apartFrom) await this.seat(ctx, mounts, what)
        const seat = mounts.riding
        if (!on()) ctx.problem(`${what}: the player is no longer on it`)
        else if (!await ride(ctx, { shift: true }, () => mounts.riding === null, 2000)) ctx.problem(`${what}: the sneak key doesn't get the player off`)
        else if (between && !await ctx.until(() => !mounts.position(seat), 1000)) ctx.problem(`${what}: the seat of its rider is left when they are off`)
        if (what === 'happy_ghast') await this.back(ctx, mounts, where)
        await ride(ctx, {}, () => true, 100)
        await this.away(ctx, selector)
        if (water) await server.order(`fill ${p.x - 1} ${floor} ${p.z - 1} ${p.x + 1} -61 ${p.z + 24} minecraft:grass_block`)
        if (rails) {
          await server.order(`fill ${p.x} -60 ${p.z} ${p.x} -60 ${p.z + 14} minecraft:air`)
          await server.order(`setblock ${p.x} -61 ${p.z} minecraft:grass_block`)
        }
      }
    } finally { mounts.stop() }
    await server.order(`clear ${ctx.username}`)
    await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
    await ctx.idle(500)
    const more = v => ['turned', 'jumped', 'dashed', 'answered'].filter(k => v[k] !== undefined).map(k => `, ${k} ${[v[k]].flat().join('/')}`).join('')
    return { seen, summary: Object.entries(seen).map(([k, v]) => `${k} as ${v.as}: ${v.went}/${v.should ?? '-'} blocks${more(v)}, ${v.apart} apart, ${v.steers}`).join('; ') }
  },

  /** Whether the client's player sits where the server has them. */
  async seat (ctx, mounts, what) {
    // A player's feet are that far below what they sit on (`Player.getMyRidingOffset` in 1.20.1, and `EntityTypes.PLAYER` since 1.20.2).
    const below = ctx.protocol < 764 ? 0.35 : 0.6
    // Of who rides, `Pos` says where their mount is (`Entity.saveWithoutId`). A marker is put where they are themselves.
    const marker = '@e[type=marker,tag=seat,limit=1]'
    let off = null
    const near = async () => {
      await ctx.server.order(`execute at ${ctx.username} run summon marker ~ ~ ~ {Tags:["seat"]}`)
      const [x, y, z] = await entityData(ctx.server, marker, 'Pos')
      await ctx.server.order(`kill ${marker}`)
      const p = mounts.position(mounts.riding)
      off = p && [p.x - x, p.y - below - y, p.z - z].map(round)
      return off?.every(n => Math.abs(n) < 0.15)
    }
    if (!await ctx.until(near, 1500)) ctx.problem(`${what}: its rider sits ${off?.join(', ')} blocks from where the server has them`)
  },

  /**
   * Who gets off a happy ghast is put on its back, which is solid for the server. A client before 1.21.6 has a ghast there, which isn't, and gets something solid
   * (`engine/steps/s770_771/backs.calx`): nine shulkers, or four boats on 1.8, as high as the server's.
   */
  async back (ctx, mounts, where) {
    const [type, high, many] = ctx.protocol < 107 ? [/boat/i, 0.6, 4] : [/shulker$/i, 1, ctx.protocol < 771 ? 9 : 0]
    const solid = () => [...mounts.known.values()].filter(e => e.id < 0 && type.test(e.type) && mounts.position(e.id))
    if (!await ctx.until(() => solid().length === many, 1500)) ctx.problem(`happy_ghast: its back is ${solid().length} things and not ${many}`)
    const top = (await where()).y + 4
    const off = solid().map(e => round(mounts.position(e.id).y + high - top)).filter(d => Math.abs(d) > 0.1)
    if (off.length) ctx.problem(`happy_ghast: its back is ${off.join(', ')} blocks from where the server has it`)
    // The player is told a place just above it, so that they aren't in it when their game takes it up.
    if (many) {
      const told = []
      const quiet = listen(ctx.client, (name, p) => { if (name === 'position') told.push(p.y) })
      const { x, z } = await where()
      await ctx.server.order(`tp ${ctx.username} ${x} ${top} ${z} 0 0`)
      await ctx.until(() => told.length, 1500)
      quiet()
      const above = round(told[0] - ctx.client.toClient({ x, y: top, z }).y)
      if (!(above > 0.05 && above < 0.2)) ctx.problem(`happy_ghast: the player is put ${above} blocks above its back`)
    }
    // Under it the ghast is nobody's floor.
    await ctx.server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`)
    if (!await ctx.until(() => !solid().length, 1500)) ctx.problem('happy_ghast: its back is left when the player is on the ground')
  },

  async ask (ctx, mounts, { id, what, row, where }) {
    const before = await where()
    await mounts.drive(id, { forward: true }, { ticks: 15, rest: 15, yaw: 90 })
    await ctx.idle(300)
    const turned = await where()
    row.turned = [round(turned.x - before.x), round(turned.z - before.z)]
    if (row.turned[0] > -distance(what, 15, 15, SPEEDS[what]) / 2 || Math.abs(row.turned[1]) > 0.5) ctx.problem(`${what}: looking west it went ${row.turned.join(' and ')} blocks along x and z`)
    await mounts.drive(id, { forward: what === 'camel' }, { ticks: 30, jump: true })
    await ctx.idle(300)
    const after = await where()
    if (what === 'horse') {
      row.jumped = [round(mounts.top - turned.y), round(leap())]
      if (Math.abs(row.jumped[0] - row.jumped[1]) > 0.3) ctx.problem(`the horse jumped ${row.jumped[0]} blocks high, not ${row.jumped[1]}`)
    } else {
      row.dashed = round(Math.hypot(after.x - turned.x, after.z - turned.z))
      if (row.dashed < 6) ctx.problem(`the camel dashed ${row.dashed} blocks`)
    }
  },

  // Out of the world: killed here it would leave something for the player to pick up.
  async away (ctx, selector) {
    await ctx.server.order(`ride ${ctx.username} dismount`)
    await ctx.server.ask(`tp ${selector} 8 -400 8`)
  }
}
