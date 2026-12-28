// A sign as a player makes one: put down, written on, written again after a click, dyed and waxed. The game opens its editor when the
// server says so, and sends the four lines when the player is done. And one is written on from behind: up to 1.19.4, whose signs have one side,
// it is turned round for who stands there (engine/steps/s762_763/signs.calx).
import { HOME, at, spot } from '../context.js'
import { listen } from '../entities.js'
import { parseSnbt } from '../snbt.js'

const FIRST = ['Fresh bread', '3 for 1', '', 'æøå "so" & \\o/']
const THEN = ['Sold out', '', 'come back', 'on Monday']
const BEHIND = ['Closed', 'for the day', '', '']

export default {
  name: 'writing-signs',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol, username } = ctx
    const heard = listen(client)
    const write = (name, fields) => client.wire ? client.wire.write(name, fields) : client.send(name, fields)
    const own = p => client.toClient ? client.toClient(p) : p
    const same = (a, b) => a && b && Number(a.x) === Number(b.x) && Number(a.y) === Number(b.y) && Number(a.z) === Number(b.z)
    const lines = () => ctx.packets(/sign|block_place|tile_entity|block_change/)
    const sides = type => JSON.stringify(type ?? '')
    const form = sides((client.wire ? client.bot.registry.protocol.play : client.version.protocolJson.play)?.toServer.types.packet_update_sign)

    /** What the server has written on a side of `p`. */
    const written = async (p, side = 'front') => {
      const hit = (await server.ask(`data get block ${spot(p)} ${side}_text`)).map(l => /has the following block data: (.*)$/.exec(l)).find(Boolean)
      return hit ? parseSnbt(hit[1]) : null
    }
    const text = m => typeof m === 'string' ? m : m?.text ?? JSON.stringify(m)
    const said = data => JSON.stringify(data, (_, v) => typeof v === 'bigint' ? `${v}` : v).toLowerCase()
    /** Waits until the client has been told of a sign with `word` in it since `from`. */
    const told = (from, word) => ctx.until(() => heard.since(from, /^(tile_entity_data|update_sign|block_change|map_chunk)$/).some(({ data }) => said(data).includes(word.toLowerCase())), 2000)
    /** Waits for the editor at `p` and leaves `said` there, as that version's own screen does. */
    const fill = async (what, p, from, said, side = 'front') => {
      if (!await ctx.until(() => heard.since(from, /^open_sign_entity$/).some(({ data }) => same(data.location, own(p))), 2500)) return ctx.problem(`${what}: the client's editor never opens`, lines())
      const put = Object.fromEntries(said.map((s, i) => [`text${i + 1}`, protocol < 107 ? JSON.stringify(s) : s]))
      write('update_sign', { location: own(p), ...form.includes('isFrontText') && { isFrontText: side === 'front' }, ...form.includes('"slot"') && { slot: side }, ...form.includes('"lines"') ? { lines: said } : put })
      let has
      if (!await ctx.until(async () => JSON.stringify((has = await written(p, side))?.messages?.map(text)) === JSON.stringify(said), 2000)) ctx.problem(`${what}: the server has ${JSON.stringify(has)}`, lines())
      // It comes back to who wrote it, or their sign would stay as it was.
      if (!await told(from, said[0])) ctx.problem(`${what}: the client isn't told what the sign says`, lines())
    }

    const places = []
    try {
      await client.select(0)
      for (const [i, item] of ['oak_sign', 'cherry_sign'].entries()) {
        const p = at(-1 + 2 * i, 0, 3)
        places.push(p)
        await ctx.give(36, item)
        let from = Date.now()
        await client.use({ ...p, y: p.y - 1 }, 1)
        await fill(`a new ${item}`, p, from, FIRST)
        from = Date.now()
        await client.use(p, 2)
        await fill(`${item}, clicked again`, p, from, THEN)
        await ctx.give(36, 'red_dye')
        from = Date.now()
        await client.use(p, 2)
        if (!await ctx.until(async () => (await written(p))?.color === 'red', 2000)) ctx.problem(`${item}: red dye does nothing`, lines())
        // A game that can't dye a sign has the color in the lines.
        if (!await told(from, protocol < 477 ? 'dark_red' : 'red')) ctx.problem(`${item}: it is red, and the client isn't told`, lines())
        await ctx.give(36, 'honeycomb')
        await client.use(p, 2)
        if (!await ctx.until(async () => await server.count('honeycomb') === 0, 2000)) ctx.problem(`${item}: honeycomb does nothing`, lines())
        await ctx.idle(300)
        from = Date.now()
        await client.use(p, 2)
        await ctx.idle(700)
        if (heard.since(from, /^open_sign_entity$/).length) ctx.problem(`${item}: it is waxed, and the editor opens`)
        await ctx.compare()
      }
      // One with a front and a bare back, and the player walks behind it.
      const sided = at(2, 0, 3)
      places.push(sided)
      await server.ask(`clear ${username}`)
      await server.setBlock(sided, 'oak_sign[rotation=8]{front_text:{messages:["Baker","","",""]}}')
      if (!await told(Date.now() - 2000, 'Baker')) ctx.problem('a sign with words on its front: the client is not told', lines())
      await server.order(`tp ${username} ${sided.x}.5 ${sided.y} ${sided.z + 2}.5 180 20`)
      await ctx.idle(600)
      let since = Date.now()
      await client.use(sided, 3)
      await fill('the back of a sign', sided, since, BEHIND, 'back')
      if (JSON.stringify((await written(sided))?.messages?.map(text)) !== JSON.stringify(['Baker', '', '', ''])) ctx.problem('written on the back of a sign, and its front is another', lines())
      for (const [where, z, word] of [['in front of', HOME.z, 'Baker'], ['behind', sided.z + 2, 'Closed']]) {
        since = Date.now()
        await server.order(`tp ${username} ${sided.x}.5 ${sided.y} ${z}.5 ${z > sided.z ? 180 : 0} 20`)
        // The newer games have both sides, so there is nothing to tell them.
        if (protocol <= 762 && !await told(since, word)) ctx.problem(`the player comes to stand ${where} a sign, and doesn't see that side`, lines())
      }
      // And once its chunk was gone and has come anew, with the sign in it.
      await server.order(`tp ${username} ${HOME.x + 600}.5 ${HOME.y} ${HOME.z}.5 0 0`)
      await ctx.idle(1500)
      since = Date.now()
      await server.order(`tp ${username} ${sided.x}.5 ${sided.y} ${sided.z + 2}.5 180 20`)
      if (protocol <= 762 && !await ctx.until(() => heard.since(since, /^(tile_entity_data|update_sign)$/).some(({ data }) => said(data).includes('closed')), 6000)) ctx.problem("the player comes from far away to stand behind a sign, and doesn't see that side", lines())
      await server.order(`tp ${username} ${HOME.x}.5 ${HOME.y} ${HOME.z}.5 0 0`)
      await ctx.idle(500)
      await server.ask(`setblock ${spot(sided)} minecraft:air`)
      // A color of its own in a line, which only 1.16 and newer know.
      const p = at(0, 0, 4)
      places.push(p)
      const from = Date.now()
      await server.setBlock(p, 'oak_sign{front_text:{messages:[{text:"Shop",color:"#ff8800"},"","",""]}}')
      if (!await told(from, protocol < 735 ? 'gold' : '#ff8800')) ctx.problem('an orange line on a sign: the client is not told its color', lines())
    } finally {
      heard.stop()
      for (const p of places) await server.ask(`setblock ${spot(p)} minecraft:air`)
      await server.ask(`clear ${username}`)
    }
  }
}
