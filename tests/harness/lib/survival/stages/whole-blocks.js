// The newer blocks a player on 1.8 sees (docs/dev/LEGACY_TEXTURES.md, "Whole blocks on 1.8"): over each side of the stand-in an armor stand
// holds up a picture, over those of slabs and stairs several do, and one in the place of a lantern has that in its hand. Nothing can touch one, so all there is to see is whether each is where it belongs, and gone when its block is.
import { modelOf, named, shownOn, stateText } from '../../../../../tools/textures/shown.js'
import { below } from '../../../../../tools/textures/mappings.js'
import { LAMP_SIDE, plateOf, standOf } from '../../../../../tools/textures/plates.js'
import { at, spot } from '../context.js'
import { listen } from '../entities.js'

/** A quarter of what `newer_textures_displays` allows (`Laid.dress` in laid.calx). */
const MOST = 256
const EYES = 1.62
/** Above all that is put up. */
const HIGH = 12
const STAND = 30
const PACKETS = /^(spawn_entity_living|entity_destroy|entity_metadata|entity_equipment)$/
const name = id => stateText(id).replace(/\[.*$/, '')
/** An item as 1.8 has it, by the number the tables have for it. */
const itemOf = ({ item }) => item?.blockId > 0 ? item.blockId * 16 + (item.itemDamage & 15) : null
const quarters = degrees => (Math.round(degrees / 90) + 4) % 4

/** The place beside a block on each side. That of the opposite side is one farther for an even one, and one before for the others. */
const BESIDE = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]
const axisOf = side => [1, 2, 0][side >> 1]

/** Which quarters of a side a block fills, each as the two other places of its eighth. */
const fills = (plates, side) => new Set(plates.filter(p => p.side === side && !p.deep).flatMap(p => p.at ? [p.at.toSpliced(axisOf(side), 1).join()] : ['0,0', '0,1', '1,0', '1,1']))

/** Some of the ways that stairs can lie: each way they look, on the ground and under a ceiling, and each corner. */
const CORNERS = { inner_left: 'north', inner_right: 'south', outer_left: 'east', outer_right: 'west' }
const isShown = ({ facing, half, shape }) => !shape || (shape === 'straight' ? half === 'bottom' || /north|east/.test(facing) : CORNERS[shape] === facing)
const propsOf = id => Object.fromEntries([...stateText(id).matchAll(/(\w+)=(\w+)/g)].map(m => [m[1], m[2]]))

/** The stands the client has that nobody sees: ID => { key, item }. The key says where one stands and how it holds what is on its head or in its hand. */
function stands (packets) {
  const all = new Map()
  for (const { name, data } of packets) {
    if (name === 'spawn_entity_living' && data.type === STAND) all.set(data.entityId, { x: data.x, y: data.y, z: data.z, yaw: data.yaw })
    if (name === 'entity_destroy') for (const id of data.entityIds) all.delete(id)
    const one = all.get(data.entityId)
    if (!one) continue
    if (name === 'entity_equipment' && (data.slot === 0 || data.slot === 4)) one.item = itemOf(data)
    if (name !== 'entity_metadata') continue
    for (const { key, value } of data.metadata) {
      if (key === 0) one.flags = value
      if (key === 10) one.marker = (value & 0x10) !== 0
      // How it holds its head, and its right arm.
      if (key === 11 || key === 14) one.pose = [value.pitch, value.yaw, value.roll]
    }
  }
  return new Map([...all].filter(([, s]) => s.marker && s.pose).map(([id, s]) => [id, { ...s, key: [s.x, s.y, s.z, quarters(s.yaw * 360 / 256), (s.flags & 2) !== 0, quarters(s.pose[0]), quarters(s.pose[2])].join() }]))
}

export default {
  name: 'whole-blocks',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const { coats, looks, real, carriers } = shownOn(protocol)
    if (!ctx.options.packs || !carriers.length) return 'skipped'
    const own = below(protocol)
    const items = below(protocol, 'item')
    const under = new Map([...looks, ...real])
    const heard = listen(client)
    // The client's world lies so many blocks above the server's.
    const lift = client.lift ?? 0
    let start = Date.now()
    const now = () => stands(heard.since(start, PACKETS))
    const block = (id, pos) => { const one = coats.find(c => id >= c.first && id < c.first + c.states.length); return { id, pos, plates: one.states[id - one.first].map(n => { const number = one.model + modelOf(n); const plate = plateOf(number); return { ...plate, stand: standOf(number), item: items[carriers[plate.item]] } }) } }
    let placed = []
    /** Which stands `block` has for a player whose eye is at `eye`: those that must be there, those that may, and those that can't, as nobody sees that side. */
    const wanted = ({ pos, plates }, [ex, ey, ez]) => plates.map(({ side, deep, item, stand: { feet, yaw, sneaks, pose } }) => {
      const key = [...[pos.x, pos.y + lift, pos.z].map((n, i) => n * 32 + feet[i]), yaw / 90, sneaks, quarters(pose[0]), quarters(pose[2])].join()
      const { x, y, z } = pos
      // A lantern has no side, and a step is lit by its own place.
      if (side === LAMP_SIDE || (deep && side === 1)) return { key, item, must: true }
      const [nx, ny, nz] = BESIDE[side].map((n, i) => n + [x, y, z][i])
      const beside = placed.find(b => b.pos.x === nx && b.pos.y === ny && b.pos.z === nz)
      const covered = beside && !deep && fills(plates, side).isSubsetOf(fills(beside.plates, side ^ 1))
      return { key, item, must: !beside && [ey < y, ey > y + 1, ez < z, ez > z + 1, ex < x, ex > x + 1][side], never: covered }
    })
    const wrong = (block, eye) => {
      const there = new Map([...now().values()].map(s => [s.key, s.item]))
      for (const { key, item, must, never } of wanted(block, eye)) {
        if (must && !there.has(key)) return `no stand at ${key}`
        if (never && there.has(key)) return `a stand at ${key}, behind another block`
        if (there.has(key) && there.get(key) !== item) return `${there.get(key)} at ${key}, not ${item}`
      }
      return null
    }
    /** Those that hold up a picture of nothing. */
    const stray = eye => {
      const known = new Set(placed.flatMap(b => wanted(b, eye).map(w => w.key)))
      return [...now().values()].filter(s => !known.has(s.key))
    }
    const check = async (what, eye) => {
      const good = () => placed.every(b => !wrong(b, eye)) && !stray(eye).length
      if (await ctx.until(good, 4000)) return
      for (const b of placed) if (wrong(b, eye)) ctx.problem(`${what}: ${stateText(b.id)} has ${wrong(b, eye)}`)
      if (stray(eye).length) ctx.problem(`${what}: ${stray(eye).length} stands are over nothing, the first at ${stray(eye)[0].key}`)
    }
    const stand = async (dx, dz, up = 0) => {
      await server.order(`tp ${ctx.username} ${8.5 + dx} ${-60 + up} ${8.5 + dz} 0 0`)
      return [8.5 + dx, -60 + up + EYES, 8.5 + dz]
    }
    const place = async (id, pos) => { await server.order(`setblock ${spot(pos)} minecraft:${stateText(id)} strict`) }
    try {
      let eye = await stand(0, 0)
      const lay = async (all, what) => {
        placed = all
        for (const { id, pos } of placed) await place(id, pos)
        for (const b of placed) if (!await ctx.until(() => client.block(b.pos)?.state === own[under.get(b.id) ?? b.id], 1500)) ctx.problem(`${stateText(b.id)} isn't its stand-in to the client but ${client.block(b.pos)?.name}`)
        await check(`${what} placed`, eye)
        await check(`${what} from above and behind`, await stand(0, 9, HIGH + 1))
        eye = await stand(0, 0)
      }
      await server.setBlock(at(0, HIGH, 9), 'glass')
      // Each way a block can have its pictures: the same on all sides, others on two of them, lying, and facing somewhere. And a lantern that hangs and one that stands, neither in water.
      const kinds = [...Map.groupBy(coats, c => c.pattern).values()].flatMap(([one]) => {
        const ways = new Map(one.states.map((models, i) => [models.join(), one.first + i]).filter(([, id]) => !stateText(id).includes('waterlogged=true')).reverse())
        return [...ways.values()]
      })
      // Slabs and stairs take several stands for a side, so there is no room for them beside the others.
      const isPart = id => /_(slab|stairs)$/.test(name(id)) && propsOf(id).type !== 'double'
      const parts = kinds.filter(id => isPart(id) && isShown(propsOf(id)))
      // Two places are free below each, or its lower side isn't shown.
      const spread = all => all.map((id, i) => block(id, at(2 * (i % 9) - 8, 1 + 3 * Math.floor(i / 9), 5)))
      await lay(spread(parts), 'slabs and stairs')
      await server.order(`fill ${spot(at(-8, 0, 5))} ${spot(at(8, HIGH - 1, 5))} minecraft:air`)
      placed = []
      await check('slabs and stairs taken away', eye)
      // Beside each other they hide what lies against another one.
      const [slab, steps] = [parts.find(id => propsOf(id).type === 'bottom'), parts.find(id => propsOf(id).facing === 'north' && propsOf(id).half === 'bottom' && propsOf(id).shape === 'straight')]
      if (slab && steps) {
        await lay([-4, -3, -2].flatMap(x => [4, 5, 6].map(z => block(slab, at(x, 1, z)))).concat([1, 2, 3].flatMap(x => [0, 1].map(up => block(steps, at(x, 1 + up, 6 - up))))), 'a floor and a flight')
        await server.order(`fill ${spot(at(-4, 0, 4))} ${spot(at(3, 2, 6))} minecraft:air`)
        placed = []
      }
      await lay(spread(kinds.filter(id => !isPart(id))), 'whole blocks')
      await check('back again', eye)

      // Dug by the player.
      const dug = placed.reduce((a, b) => Math.abs(b.pos.x - 8) + b.pos.y < Math.abs(a.pos.x - 8) + a.pos.y ? b : a)
      eye = await stand(0, 3)
      await ctx.give(36, 'diamond_pickaxe')
      await client.select(0)
      await ctx.until(() => client.bot?.entity.onGround ?? true, 2000)
      await client.dig(dug.pos, { ms: client.digMs(dug.pos) })
      if (!await ctx.until(() => server.hasBlock(dug.pos, 'air'), 6000)) ctx.problem(`${name(dug.id)} was dug, and the server still has it`)
      else placed.splice(placed.indexOf(dug), 1)
      await check('dug', eye)

      // Pushed by a piston, and blown up.
      const pushed = block(coats[0].first, at(-3, 0, 6))
      await server.order(`setblock ${spot(at(-4, 0, 6))} minecraft:piston[facing=east]`)
      await place(pushed.id, pushed.pos)
      placed.push(pushed)
      await check('before a piston', eye)
      await server.order(`setblock ${spot(at(-5, 0, 6))} minecraft:redstone_block`)
      if (await ctx.until(() => server.hasBlock(at(-2, 0, 6), name(pushed.id)), 3000)) placed.splice(placed.indexOf(pushed), 1, { ...pushed, pos: at(-2, 0, 6) })
      else ctx.problem('the piston pushed nothing')
      await check('pushed', eye)
      await server.order(`fill ${spot(at(-5, 0, 6))} ${spot(at(-1, 0, 6))} minecraft:air`)
      placed = placed.filter(b => b.id !== pushed.id || b.pos.y !== at(0, 0, 0).y)
      const planks = coats.find(c => name(c.first).endsWith('_planks'))
      const blown = [-1, 0, 1].map(dx => block(planks.first, at(dx, 0, 12)))
      for (const { id, pos } of blown) await place(id, pos)
      placed.push(...blown)
      eye = await stand(0, -4)
      await check('before the blast', eye)
      await server.order(`summon minecraft:tnt ${blown[1].pos.x + 0.5} -59 ${blown[1].pos.z + 0.5} {fuse:1}`)
      if (!await ctx.until(async () => { for (const b of blown) if (!await server.hasBlock(b.pos, 'air')) return false; return true }, 4000)) ctx.problem('the blast left planks')
      placed = placed.filter(b => !blown.includes(b))
      // What else it took away.
      for (const b of [...placed]) if (await server.hasBlock(b.pos, 'air')) placed.splice(placed.indexOf(b), 1)
      await check('blown up', eye)
      // The ground is whole again, or who walks here later is a block lower at every other step.
      await server.order(`fill ${spot(at(-8, -3, 5))} ${spot(at(8, -2, 20))} minecraft:dirt`)
      await server.order(`fill ${spot(at(-8, -1, 5))} ${spot(at(8, -1, 20))} minecraft:grass_block`)

      // Too far to have any, and in another world and back.
      await stand(100, 0)
      if (!await ctx.until(() => !now().size, 5000)) ctx.problem(`100 blocks away there are still ${now().size} stands`)
      await check('come back', await stand(0, 0))
      await server.order(`gamemode creative ${ctx.username}`)
      await server.order(`execute in minecraft:the_nether run tp ${ctx.username} 8.5 200 8.5`)
      await ctx.idle(1500)
      // The game has forgotten them by itself.
      start = Date.now()
      await server.order(`execute in minecraft:overworld run tp ${ctx.username} 8.5 -60 8.5 0 0`)
      await check('back from the Nether', [8.5, -60 + EYES, 8.5])
      await ctx.until(() => client.bot?.entity.onGround ?? true, 5000)
      await ctx.idle(500)
      await server.order(`gamemode survival ${ctx.username}`)

      // Others wear none of those items as a picture.
      const half = carriers.length / 2
      const worn = [0, half - 1].map(i => ({ id: carriers[i], as: items[carriers[half + i]] }))
      for (const [i, { id }] of worn.entries()) await server.order(`summon minecraft:armor_stand ${8.5 + 3 * i} -60 12.5 {Tags:["hat"],NoGravity:1b,equipment:{head:{id:"minecraft:${named(id)}",count:1}}}`)
      const heads = () => heard.since(start, /^entity_equipment$/).filter(p => p.data.slot === 4 && p.data.entityId > 0).map(p => itemOf(p.data))
      if (!await ctx.until(() => worn.every(w => heads().includes(w.as)), 3000)) ctx.problem(`armor stands wear ${heads().join(' ')}, not ${worn.map(w => w.as).join(' ')}`)
      await server.order('kill @e[tag=hat]')

      // More than there may be. Who walks to and fro in front of them has the same ones all the time.
      const wall = [at(-32, 0, 14), at(31, 15, 14)]
      placed = []
      await server.order(`fill ${spot(at(-8, 0, 5))} ${spot(at(8, HIGH, 5))} minecraft:air`)
      await server.order(`fill ${wall.map(spot).join(' ')} minecraft:${stateText(coats[0].first)}`)
      await ctx.until(() => now().size > MOST * 0.9, 15000)
      await stand(1, 6)
      await ctx.idle(1000)
      await stand(0, 6)
      await ctx.idle(1000)
      const count = now().size
      if (count < MOST * 0.85 || count > MOST) ctx.problem(`beside a wall of 1024 of ${name(coats[0].first)} the client has ${count} stands, and there should be nearly ${MOST}`)
      const before = [...now().keys()].sort().join()
      const since = Date.now()
      for (let i = 0; i < 6; i++) { await stand((i + 1) % 2, 6); await ctx.idle(250) }
      const come = heard.since(since, /^spawn_entity_living$/).filter(p => p.data.type === STAND).length
      if (come || [...now().keys()].sort().join() !== before) ctx.problem(`${come} stands came while the player took a step to and fro`)
      await server.order(`fill ${wall.map(spot).join(' ')} minecraft:air`)
      if (!await ctx.until(() => !now().size, 15000)) ctx.problem(`the wall is gone, and ${now().size} of its stands are left`)
      return { kinds: kinds.map(name), summary: `${kinds.length} looks, ${parts.length} of slabs and stairs placed; ${count} stands beside a wall of ${name(coats[0].first)}` }
    } finally {
      heard.stop()
      await server.order(`fill ${spot(at(-8, 0, 5))} ${spot(at(8, HIGH, 14))} minecraft:air`)
      await server.setBlock(at(0, HIGH, 9), 'air')
      await stand(0, 0)
    }
  }
}
