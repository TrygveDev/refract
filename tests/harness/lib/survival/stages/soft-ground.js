// What a block does to who stands on it, falls into it or climbs it, where an older game is shown another one: powder snow, scaffolding, vines,
// a dripleaf, honey, slime, blue ice and an open door. The server takes no move into what is solid for the player, and puts them back without a word.
import { setTimeout as sleep } from 'node:timers/promises'
import { at, HOME, spot } from '../context.js'

export default {
  name: 'soft-ground',
  timeoutMs: 420000,
  async run (ctx) {
    const { server, client } = ctx
    if (ctx.protocol > 775) return { skipped: 'the bot for 26.1 and newer knows no walls and does not fall' }
    const rows = []
    const latency = ctx.options.latency ?? 0
    const tp = async (x, y, z) => {
      await server.order(`tp ${ctx.username} ${x} ${y} ${z} -90 0`)
      await ctx.until(() => Math.hypot(client.position().x - x, client.position().z - z) < 0.2, 3000)
    }
    const fill = (a, b, block) => server.order(`fill ${spot(a)} ${spot(b)} minecraft:${block}`)
    /** Watches the player while `act` goes on. */
    const watch = async (name, act, ms = 3000) => {
      const [moved, start] = [client.moved, Date.now()]
      const seen = []
      let on = true
      const watching = (async () => { while (on) { seen.push(client.position().y - HOME.y); await sleep(50) } })()
      try { await act() } finally { on = false; await watching }
      await ctx.idle(latency)
      const [x, y, z] = await server.data('Pos')
      const p = client.position()
      const row = { name, back: client.moved - moved, low: Math.min(...seen).toFixed(2), high: Math.max(...seen).toFixed(2), end: (p.y - HOME.y).toFixed(2), x: (p.x - HOME.x).toFixed(2), server: [x - HOME.x, y - HOME.y, z - HOME.z].map(v => v.toFixed(2)).join(' '), ms: Date.now() - start }
      rows.push(row)
      console.log(ctx.protocol, JSON.stringify(row))
      return row
    }
    const press = async (key, ms) => { client.bot.setControlState(key, true); await sleep(ms); client.bot.setControlState(key, false) }
    const X = HOME.x + 4.5; const Z = HOME.z + 0.5
    const pit = block => fill(at(3, -2, -1), at(5, -1, 1), block)
    const clear = async () => { await fill(at(2, 0, -2), at(8, 9, 2), 'air'); await fill(at(2, -2, -2), at(8, -2, 2), 'dirt'); await fill(at(2, -1, -2), at(8, -1, 2), 'grass_block') }
    const shoes = on => server.order(on ? `item replace entity ${ctx.username} armor.feet with minecraft:leather_boots` : `item replace entity ${ctx.username} armor.feet with minecraft:air`)

    const only = process.env.SOFT?.split(',')
    const plays = group => !only || only.includes(group)
    for (const on of plays('snow') ? [false, true] : []) {
      const as = on ? ' with leather boots' : ''
      await shoes(on)
      await pit('powder_snow')
      await tp(HOME.x + 0.5, HOME.y, Z)
      await watch(`walks over powder snow${as}`, () => client.walkTo(HOME.x + 7.5, Z, () => false, 5000))
      await tp(HOME.x + 0.5, HOME.y, Z)
      await tp(X, HOME.y + 1, Z)
      await watch(`one block down into powder snow${as}`, () => sleep(2500))
      await watch(`jumps in it${as}`, () => press('jump', 2500))
      await tp(HOME.x + 0.5, HOME.y, Z)
      await tp(X, HOME.y + 7, Z)
      await watch(`falls seven blocks into powder snow${as}`, () => sleep(4000))
      await watch(`walks out of it${as}`, async () => { client.bot.setControlState('jump', true); try { await client.walkTo(HOME.x + 7.5, Z, () => false, 5000) } finally { client.bot.setControlState('jump', false) } })
      await clear()
    }
    await shoes(false)

    /** Up it as each game allows: by holding jump, and by walking against it to each side. */
    const climb = async (what, from) => {
      await tp(X, from, Z)
      await watch(`climbs ${what} by jumping`, () => press('jump', 3000))
      for (const [side, yaw] of [['east', -90], ['south', 0], ['west', 90], ['north', 180]]) {
        await server.order(`tp ${ctx.username} ${X} ${from} ${Z} ${yaw} 0`)
        await ctx.idle(300 + latency)
        await watch(`climbs ${what} by walking ${side}`, () => press('forward', 3000))
      }
    }
    if (plays('scaffolding')) {
      await fill(at(4, 0, 0), at(4, 4, 0), 'scaffolding')
      await climb('scaffolding', HOME.y)
      await tp(X, HOME.y + 5, Z)
      await watch('stands on scaffolding', () => sleep(1000))
      await watch('sneaks down it', () => press('sneak', 3000))
      await tp(HOME.x + 0.5, HOME.y, Z)
      await watch('walks into scaffolding', () => client.walkTo(X, Z, () => false, 3000))
      await clear()
    }

    for (const vine of plays('vines') ? ['cave_vines_plant', 'weeping_vines_plant', 'twisting_vines_plant'] : []) {
      const up = vine.startsWith('twisting')
      await fill(at(4, up ? 0 : 5, 0), at(4, up ? 0 : 5, 0), 'stone')
      await fill(at(4, up ? 1 : 0, 0), at(4, up ? 4 : 4, 0), vine)
      await climb(vine, HOME.y + (up ? 1 : 0))
      await clear()
    }

    if (plays('ground')) {
      await fill(at(4, 3, 0), at(4, 3, 0), 'big_dripleaf')
      await tp(X, HOME.y + 4, Z)
      await watch('stands on a dripleaf', () => sleep(3500))
      await clear()
    }

    for (const block of !plays('ground') ? [] : ['honey_block', 'slime_block', 'soul_sand', 'soul_soil', 'blue_ice', 'mud']) {
      await pit(block)
      await tp(HOME.x + 0.5, HOME.y, Z)
      await watch(`walks over ${block}`, () => client.walkTo(HOME.x + 7.5, Z, () => false, 6000))
      await tp(X, HOME.y + 4, Z)
      await watch(`falls four blocks on ${block}`, () => sleep(3000))
      await clear()
    }

    for (const [block, way] of !plays('doors') ? [] : [['oak_door', 'facing=east'], ['copper_door', 'facing=east'], ['bamboo_door', 'facing=east'], ['copper_trapdoor', '']]) {
      if (way) {
        await server.setBlock(at(4, 0, 0), `${block}[${way},half=lower]`); await server.setBlock(at(4, 1, 0), `${block}[${way},half=upper]`)
        await fill(at(4, 0, -1), at(4, 1, -1), 'stone'); await fill(at(4, 0, 1), at(4, 1, 1), 'stone')
      } else { await pit('air'); await fill(at(3, -1, -1), at(5, -1, 1), `${block}[half=top]`) }
      await tp(HOME.x + (way ? 2.5 : 0.5), HOME.y, Z)
      if (way) {
        await watch(`walks against a closed ${block}`, () => client.walkTo(HOME.x + 6.5, Z, () => false, 1500))
        await client.use(at(4, 0, 0), 4)
        await ctx.idle(200 + latency)
      }
      await watch(way ? `walks through an open ${block}` : `walks over a ${block}`, () => client.walkTo(HOME.x + 7.5, Z, () => false, 5000))
      await clear()
    }

    if (plays('bubbles')) {
    await fill(at(3, 0, -1), at(5, 7, 1), 'glass')
    await fill(at(4, 0, 0), at(4, 7, 0), 'water'); await server.setBlock(at(4, -1, 0), 'soul_sand')
    await sleep(1500)
    await tp(X, HOME.y + 0.5, Z)
    await watch('rises in bubbles', () => sleep(4000))
    await watch('swims up in bubbles', () => press('jump', 4000))
    await server.setBlock(at(4, 0, 0), 'air')
    await clear()
    }
    for (const r of rows) if (r.back) ctx.problem(`${r.name}: put back ${r.back} times`, r)
    await server.ask('kill @e[type=minecraft:item]')
    return { rows, summary: rows.map(r => `${r.name} ${r.back} (${r.low}..${r.high}, ${r.end}, x ${r.x})`).join('; ') }
  }
}
