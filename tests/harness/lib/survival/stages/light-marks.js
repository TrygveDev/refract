// The marks of light blocks (tools/textures/marks.js). A game before 1.17 has none of them and gets a snowball in the place of each that looks like it, or before 1.14 a stand with that on its head. Nobody can touch one, so
// all there is to see is whether it is there: in the right place, with how bright the block is, for who has a light block in the hand in creative, and for nobody else.
import { COAT_NUMBERS as FIRST, feet } from '../../../../../tools/textures/coats.js'
import { SNOWBALLS } from '../../../../../tools/textures/marks.js'
import { MARK, modelOf, shownOn, wayOf } from '../../../../../tools/textures/shown.js'
import { stateId } from '../../block-looks.js'
import { at, spot } from '../context.js'
import { listen } from '../entities.js'
import { numbered, worn, wornBy } from './block-displays.js'
import { creativePut } from './creative.js'

/** The lights, each two blocks from the next. The one in water has the ground around it, so that nothing runs out. */
const LIGHTS = [
  { pos: at(-3, 1, 4), level: 15 }, { pos: at(-1, 2, 4), level: 7 }, { pos: at(1, 0, 4), level: 0 },
  { pos: at(3, -1, 4), level: 9, wet: true }, { pos: at(0, 3, -4), level: 12 }
]
const named = ({ level, wet = false }) => `light[level=${level},waterlogged=${wet}]`
/** How far off a mark may be from the middle of its block. */
const NEAR = 0.1
/** And how far one on a stand may be from looking at the player, in degrees. */
const ASKEW = 9
/** From here on nobody sees a mark. */
const FAR = 40
const PACKETS = /^(spawn_entity(_living)?|entity_destroy|entity_metadata|entity_equipment|rel_entity_move|entity_look|set_passengers)$/

export default {
  name: 'light-marks',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const { marks, wears } = shownOn(protocol)
    const stands = protocol < SNOWBALLS
    const items = wornBy(protocol, wears)
    /** Without the pack, and in a game that has light blocks, there is never one. On 1.8 nothing can show them. */
    const has = ctx.options.packs && marks.length > 0
    const heard = listen(client)
    const lift = client.lift ?? 0
    let since = Date.now()
    const modelFor = light => {
      const id = stateId(named(light))
      const { first, model, states } = marks.find(m => id >= m.first && id < m.first + m.states.length)
      return { number: FIRST + model + modelOf(states[id - first][0]), wet: wayOf(states[id - first][0]) > MARK }
    }
    /** What the client has with the number of a model, by its ID, and what rides what. */
    const seen = () => {
      const [all, rides] = [new Map(), new Map()]
      for (const { name, data } of heard.since(since, PACKETS)) {
        // What a stand wears is drawn above its feet, around the middle of the block.
        if (name.startsWith('spawn_entity')) all.set(data.entityId, { id: data.entityId, at: [data.x, data.y - lift + (stands ? 0.5 - feet(protocol, 0) : 0), data.z], yaw: data.yaw })
        if (name === 'entity_look' && all.has(data.entityId)) all.get(data.entityId).yaw = data.yaw
        // It goes a little toward the player.
        if (name === 'rel_entity_move' && all.has(data.entityId)) { const one = all.get(data.entityId); one.at = one.at.map((n, i) => n + [data.dX, data.dY, data.dZ][i] / 4096) }
        if (name === 'entity_destroy') for (const id of data.entityIds) { all.delete(id); rides.delete(id) }
        if (name === 'set_passengers') {
          for (const [rider, on] of rides) if (on === data.entityId) rides.delete(rider)
          for (const id of data.passengers) rides.set(id, data.entityId)
        }
        const number = stands ? name === 'entity_equipment' && worn(data, items) : name === 'entity_metadata' && data.metadata.map(m => numbered(m.value)).find(n => n)
        if (number && all.has(data.entityId)) all.get(data.entityId).number = number
      }
      return { marks: [...all.values()].filter(m => m.number), rides, all }
    }
    /** How far a mark on a stand is from looking at the player, whose turns have 256 steps. */
    const askew = ({ at: [x, , z], yaw }) => {
      const off = Math.atan2(x - where.x, where.z - z) * 180 / Math.PI - yaw * 360 / 256
      return Math.abs(((off % 360) + 540) % 360 - 180)
    }
    const isAt = (mark, { pos }) => [pos.x, pos.y, pos.z].every((n, i) => Math.abs(mark.at[i] - n - 0.5) < NEAR)
    /** What is wrong with what the client has, or null. */
    const wrong = lights => {
      const { marks: there, rides, all } = seen()
      if (there.length !== lights.length) return `${there.length} marks, not ${lights.length}`
      for (const light of lights) {
        const mark = there.find(m => isAt(m, light))
        if (!mark) return `no mark over ${named(light)}`
        const { number, wet } = modelFor(light)
        if (mark.number !== number) return `${named(light)} looks like ${mark.number}, not ${number}`
        if (stands && askew(mark) > ASKEW) return `${named(light)} looks ${askew(mark).toFixed()} degrees past the player`
        const under = all.get(rides.get(mark.id))
        // A snowball in water leaves bubbles in every tick, but for one that rides what is in no chunk.
        if (wet !== Boolean(under)) return `${named(light)} ${under ? 'rides something' : 'has no other to ride'}`
        if (under && Math.hypot(under.at[0], under.at[2]) < 1e7) return `${named(light)} rides something at ${under.at.join(' ')}`
      }
      return null
    }
    const check = async (what, lights) => {
      if (!has) lights = []
      if (!lights.length) await ctx.idle(400)
      await ctx.until(() => !wrong(lights), 3000)
      // And it stays like that.
      await ctx.idle(300)
      const now = wrong(lights)
      if (now) ctx.problem(`${what}: ${now}`)
    }
    const mode = async name => {
      await server.order(`gamemode ${name} ${ctx.username}`)
      if (!await ctx.until(() => client.gameMode() === name)) ctx.problem(`the client never heard that it is in ${name} mode`)
    }
    const where = { x: 8.5, z: 8.5 }
    const stand = (x, y = -60, z = 8.5) => {
      Object.assign(where, { x, z })
      return server.order(`tp ${ctx.username} ${x} ${y} ${z} 0 0`)
    }
    try {
      await stand(8.5)
      for (const light of LIGHTS) await server.order(`setblock ${spot(light.pos)} minecraft:${named(light)} strict`)
      await ctx.give(36, 'stone', 1)
      await ctx.give(37, 'light', 1)
      await client.select(1)
      await check('in survival with a light block', [])
      await mode('creative')
      await check('in creative with a light block', LIGHTS)
      await stand(12.5, -60, 10.5)
      await check('from the side', LIGHTS)
      await stand(8.5)
      await check('from the front again', LIGHTS)
      await client.select(0)
      await check('with stone', [])
      await client.select(1)
      await check('with the light block again', LIGHTS)
      // The hand has another stack without the player choosing one.
      await server.setSlot(37, 'air')
      await check('with nothing', [])
      await ctx.give(37, 'light', 1)
      await check('with a new one', LIGHTS)
      // And in creative the player's own game moves stacks and tells the server.
      const raw = client.slots()[37]
      creativePut(ctx, 37, null)
      await check('after it was put away', [])
      creativePut(ctx, 37, raw)
      await check('after it was taken out again', LIGHTS)

      // One gets brighter, one is gone and one is new.
      const [first, second, third, ...rest] = LIGHTS
      const changed = [{ ...second, level: 8 }, third, ...rest, { pos: at(-3, 0, 6), level: 3 }]
      await server.order(`setblock ${spot(first.pos)} minecraft:air strict`)
      for (const light of [changed[0], changed.at(-1)]) await server.order(`setblock ${spot(light.pos)} minecraft:${named(light)} strict`)
      await check('after others were put', changed)

      await stand(8.5 + FAR)
      await check(`${FAR} blocks away`, [])
      await stand(8.5)
      await check('back again', changed)
      await server.order(`execute in minecraft:the_nether run tp ${ctx.username} 8.5 200 8.5`)
      await ctx.idle(1500)
      since = Date.now()
      await server.order(`execute in minecraft:overworld run tp ${ctx.username} 8.5 -60 8.5 0 0`)
      await ctx.until(() => client.block(at(0, -1, 0))?.name === 'grass_block', 10000)
      await check('back from the Nether', changed)
      await mode('survival')
      await check('in survival again', [])
      return { summary: has ? `${LIGHTS.length} light blocks, one in water` : 'none, as there should be' }
    } finally {
      heard.stop()
      await mode('survival')
      await stand(8.5)
      for (const { pos } of [...LIGHTS, { pos: at(-3, 0, 6) }]) await server.setBlock(pos, pos.y < -60 ? 'grass_block' : 'air')
      await server.order(`clear ${ctx.username}`)
      await client.select(0)
    }
  }
}
