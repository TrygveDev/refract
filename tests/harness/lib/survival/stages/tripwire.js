// A real tripwire, on a game that takes other blocks for one: with the pack, a shelf mushroom and others are states of a
// tripwire to it, and the real string goes as another state that looks the same (docs/BLOCK_LOOKS.md). So the string has to
// come as string and nothing else, whatever happens to it, and to work. Then what a player does with a shelf mushroom.
import { below } from '../../../../../tools/textures/mappings.js'
import { statesOf } from '../../../../../tools/textures/data.js'
import { shownOn, stateText } from '../../../../../tools/textures/shown.js'
import { at, HOME, spot } from '../context.js'
import { entityData, listen } from '../entities.js'

const POSTS = [at(-3, 0, 2), at(3, 0, 2)]
const HOOKS = [at(-2, 0, 2), at(2, 0, 2)]
const STRING = [at(-1, 0, 2), at(0, 0, 2), at(1, 0, 2)]
const FACING = ['east', 'west']
const SIDES = ['north', 'east', 'south', 'west']
// A held button puts something down every four ticks.
const NEXT_CLICK = 200
const [CLICK_WEST, CLICK_EAST, CLICK_SOUTH] = [4, 5, 3]

const name = id => stateText(id).replace(/\[.*$/, '')

export default {
  name: 'tripwire',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const { looks, real } = ctx.options.packs ? shownOn(protocol) : { looks: [], real: [] }
    const lent = new Map([...looks, ...real])
    const table = below(protocol)
    const number = id => table ? table[id] : id
    const latency = ctx.options.latency ?? 0
    // What the client is to have for a block of the server, and what it takes for a newer block.
    const wanted = (block, props) => {
      const [[id]] = statesOf(block, props)
      return number(lent.get(id) ?? id)
    }
    const newer = new Map(looks.map(([a, b]) => [number(b), stateText(a)]))
    const written = (block, props) => `${block}[${Object.entries(props).map(p => p.join('=')).join()}]`

    /** Waits until the server has `props` at `pos`, and then until the client shows just that. */
    const both = async (when, pos, block, props) => {
      const text = written(block, props)
      if (!await ctx.until(() => server.hasBlock(pos, text), 2000)) {
        const wrong = []
        for (const [k, v] of Object.entries(props)) if (!await server.hasBlock(pos, `${block}[${k}=${v}]`)) wrong.push(k)
        return ctx.problem(`${when}: the server has no ${text} at ${spot(pos)}${wrong.length < Object.keys(props).length ? `, but one with another ${wrong.join(' and ')}` : ''}`)
      }
      // The rest is as the server has it: the string beside one put back in the middle may stay untied to it.
      const all = { ...props }
      for (const side of block === 'tripwire' ? SIDES : []) all[side] ??= String(await server.hasBlock(pos, `tripwire[${side}=true]`))
      const state = wanted(block, all)
      if (!await ctx.until(() => client.block(pos)?.state === state, 1500 + latency)) {
        const seen = client.block(pos)
        ctx.problem(`${when}: ${written(block, all)} at ${spot(pos)} shows as ${newer.get(seen?.state) ?? seen?.name} (state ${seen?.state}, not ${state})`, ctx.packets(/block_change|section_blocks|acknowledge/))
      }
    }
    const hooks = (when, props) => Promise.all(HOOKS.map((pos, i) => both(when, pos, 'tripwire_hook', { facing: FACING[i], ...props })))
    const string = (when, props, which = STRING) => Promise.all(which.map(pos => both(when, pos, 'tripwire', { disarmed: 'false', powered: 'false', ...props })))
    const taut = async when => { await hooks(when, { attached: 'true', powered: 'false' }); await string(when, { attached: 'true' }) }

    // Whatever the client gets for the string on the way, it is never the state of a newer block, or one would flash up.
    const flashed = new Set()
    const pulled = new Set(['true', 'false'].map(attached => FACING.map(facing => wanted('tripwire_hook', { facing, attached, powered: 'true' }))).flat())
    let pulls = 0
    const undo = [
      ...STRING.map(pos => client.watchBlock(pos, b => { if (newer.has(b.state)) flashed.add(newer.get(b.state)) })),
      ...HOOKS.map(pos => client.watchBlock(pos, b => { if (pulled.has(b.state)) pulls++ }))
    ]
    const stay = async (what, x, z, { done, off = 0.05 } = {}) => {
      const moved = client.moved
      await client.walkTo(x, z, done, 5000)
      await ctx.idle(200 + latency)
      const [here, there] = [client.position(), await entityData(server, ctx.username, 'Pos')]
      const apart = Math.max(Math.abs(here.x - there[0]), Math.abs(here.y - there[1]), Math.abs(here.z - there[2]))
      if (client.moved > moved) ctx.problem(`${what}: the server put the player back ${client.moved - moved} times`)
      if (apart > off) ctx.problem(`${what}: the player is at ${[here.x, here.y, here.z].map(v => v.toFixed(2)).join(' ')}, and the server has them at ${there.map(v => v.toFixed(2)).join(' ')}`)
    }
    const notes = []

    // Put up by the player.
    for (const pos of POSTS) await ctx.put(pos, 'stone')
    await ctx.give(36, 'tripwire_hook', 2)
    await ctx.give(37, 'string', 8)
    await ctx.give(38, 'shears')
    await client.select(0)
    await client.place(POSTS[0], CLICK_EAST)
    await client.place(POSTS[1], CLICK_WEST)
    for (const pos of HOOKS) {
      ctx.touch(pos, 'tripwire_hook')
      if (!await ctx.until(() => server.hasBlock(pos, 'tripwire_hook'), 1500)) ctx.problem(`the hook at ${spot(pos)} was never placed`)
    }
    await hooks('without string', { attached: 'false', powered: 'false' })
    await client.select(1)
    for (const pos of STRING) {
      ctx.touch(pos, 'tripwire')
      await client.place({ ...pos, y: pos.y - 1 }, 1)
      if (!await ctx.until(() => server.hasBlock(pos, 'tripwire'), 1500)) ctx.problem(`the string at ${spot(pos)} was never placed`)
      await ctx.idle(NEXT_CLICK)
    }
    await taut('put up')

    // Walked into, and out of on the other side.
    await stay('into the string', HOME.x + 0.5, HOME.z + 2.5)
    await hooks('stepped on', { attached: 'true', powered: 'true' })
    await string('stepped on', { attached: 'true', powered: 'true' }, [STRING[1]])
    await stay('out of the string', HOME.x + 0.5, HOME.z + 4.5)
    await taut('left again')
    notes.push(`stepped on: ${pulls} times a hook was pulled`)

    // Cut with shears nobody hears it, and by hand the hooks are pulled once more. The piece that falls down would lie in the string
    // beside it and pull them again.
    await server.order('gamerule block_drops false')
    for (const [what, slot, heard] of [['cut with shears', 2, false], ['torn by hand', 8, true]]) {
      await client.select(slot)
      pulls = 0
      await client.dig(STRING[1], { ms: client.digMs(STRING[1]) })
      if (!await ctx.until(() => server.hasBlock(STRING[1], 'air'), 1500)) ctx.problem(`${what}: the server still has the string`)
      await hooks(what, { attached: 'false', powered: 'false' })
      await string(what, { attached: 'false', east: 'false' }, [STRING[0]])
      await string(what, { attached: 'false', west: 'false' }, [STRING[2]])
      if (!await ctx.until(() => client.block(STRING[1])?.air, 1500)) ctx.problem(`${what}: the client shows ${client.block(STRING[1])?.name} where the string was`)
      if (pulls > 0 !== heard) ctx.problem(`${what}: the client saw the hooks pulled ${pulls} times`)
      await client.select(1)
      await client.place({ ...STRING[1], y: STRING[1].y - 1 }, 1)
      await taut(`put up again, after it was ${what}`)
    }
    await server.order('gamerule block_drops true')
    for (const what of flashed) ctx.problem(`the string was ${what} to the client for a moment`)
    for (const stop of undo) stop()
    await ctx.compare()

    if (looks.some(([id]) => name(id) === 'shelf_mushroom')) notes.push(await mushroom(ctx, { both, stay }))
    return { summary: notes.join('; ') }
  }
}

// Placed, clicked, dug and walked through.
async function mushroom (ctx, { both, stay }) {
  const { server, client } = ctx
  const [post, here, front] = [at(0, 1, -3), at(0, 1, -2), at(0, 1, -1)]
  await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 180 0`)
  await ctx.until(() => Math.abs(client.position().z - HOME.z - 0.5) < 0.1, 2000)
  await ctx.put(post, 'stone')
  await ctx.give(36, 'shelf_mushroom', 2)
  await client.select(0)
  await client.place(post, CLICK_SOUTH)
  if (!await ctx.until(() => server.hasBlock(here, 'shelf_mushroom'), 1500)) ctx.problem('the shelf mushroom was never placed')
  const age = await server.hasBlock(here, 'shelf_mushroom[age=0]') ? '0' : '1'
  await both('placed', here, 'shelf_mushroom', { facing: 'south', age })

  // A click with a block in the hand puts it in front.
  await ctx.give(37, 'cobblestone', 2)
  await client.select(1)
  await client.place(here, CLICK_SOUTH)
  if (!await ctx.until(() => server.hasBlock(front, 'cobblestone'), 1500)) ctx.problem('a click on the shelf mushroom put no block in front of it')
  await both('clicked', here, 'shelf_mushroom', { facing: 'south', age })
  await server.setBlock(front, 'air')

  await client.select(8)
  // The server is through with it at the first hit. A game that takes longer for what it has there, as for a trapdoor of iron, is told that it breaks, and any other plays that by itself.
  const slower = client.digMs(here) > 0
  const heard = listen(client)
  const { ms } = await client.hold(here, { enough: () => client.block(here)?.air, patience: 3000 })
  if (!await ctx.until(() => server.hasBlock(here, 'air'), 1500)) ctx.problem(`the shelf mushroom is still there after a dig of ${ms} ms`)
  await ctx.idle(300)
  heard.stop()
  const ends = heard.packets.filter(p => (p.name === 'world_event' && (p.data.effectId ?? p.data.event ?? p.data.type) === 2001) || (/sound/.test(p.name) && JSON.stringify(p.data).includes('shelf_mushroom.break')))
  if (ends.length !== (slower ? 1 : 0)) ctx.problem(`the client was told ${ends.length} times that the shelf mushroom breaks, and takes ${slower ? 'longer than the server' : 'as long as the server'}`, ctx.packets(/world_event|sound|particles|block_change/))
  if (!await ctx.until(async () => await server.count('shelf_mushroom') === 2 || (await server.drops()).some(d => d.name === 'shelf_mushroom'), 1500)) ctx.problem('the shelf mushroom that was dug left nothing behind')
  await ctx.idle(500)
  if (!client.block(here)?.air) ctx.problem(`the shelf mushroom is dug, and the client shows ${client.block(here)?.name}`)
  await server.setBlock(post, 'air')

  // On a wall beside the way, so that the way leads through it, at the feet and at the head.
  for (const [wide, dy] of [['0', 0], ['1', 0], ['0', 1], ['1', 1]]) {
    await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} -90 0`)
    await ctx.until(() => Math.hypot(client.position().x - HOME.x - 0.5, client.position().z - HOME.z - 0.5) < 0.1, 2000)
    await ctx.put(at(2, dy, 1), 'stone')
    await ctx.put(at(2, dy, 0), `shelf_mushroom[facing=north,age=${wide}]`)
    await both('beside the way', at(2, dy, 0), 'shelf_mushroom', { facing: 'north', age: wide })
    // The head of a player that a grown one is from 1.21.9 to 26.2 is in the way as the mushroom is in the newest game, three pixels farther in.
    const stops = client.block(at(2, dy, 0))?.name === 'player_wall_head' && ctx.protocol <= 775 // a bot for newer ones knows no walls
    await stay(`past a shelf mushroom of age ${wide}, ${dy} up`, HOME.x + 4.5, HOME.z + 0.5, { off: stops ? 0.2 : 0.05 })
    const { x } = client.position()
    if (stops ? x < HOME.x + 1.7 || x > HOME.x + 2 : x < HOME.x + 4) ctx.problem(`the player got to ${x.toFixed(2)} at a shelf mushroom of age ${wide}, ${dy} up`)
    for (const dz of [0, 1]) await server.setBlock(at(2, dy, dz), 'air')
  }
  await server.ask('kill @e[type=minecraft:item]')
  return `a shelf mushroom of age ${age} was dug in ${ms} ms${slower ? ' as something harder' : ''}`
}
