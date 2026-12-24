// Every particle of the newest game, shown by the server with its own command. A client gets each of them as one that its game has, and as the
// one in `engine/steps/s777_778/particles.calx` where that has a word to say.
import { inPlace, lists, named, newest } from '../../particles.js'
import { at } from '../context.js'
import { listen } from '../entities.js'

/** What stands behind the names that need it. */
const WITH = {
  ...Object.fromEntries(['block', 'block_crumble', 'block_marker', 'dust_pillar', 'falling_dust'].map(n => [n, '{block_state:"minecraft:stone"}'])),
  ...Object.fromEntries(['entity_effect', 'tinted_leaves', 'flash'].map(n => [n, '{color:[0.2,0.8,0.2,1.0]}'])),
  ...Object.fromEntries(['effect', 'instant_effect'].map(n => [n, '{color:[0.2,0.8,0.2],power:1.0}'])),
  ...Object.fromEntries(['geyser', 'geyser_plume'].map(n => [n, '{water_blocks:2}'])),
  ...Object.fromEntries(['geyser_base', 'geyser_poof'].map(n => [n, '{water_blocks:2,burst_impulse_base:1.0}'])),
  bubble_column_up: '{pop_chance:0.0}',
  current_down: '{radius:1.0}',
  dragon_breath: '{power:1.0}',
  dust: '{color:[1.0,0.0,0.0],scale:1.0}',
  dust_color_transition: '{from_color:[1.0,0.0,0.0],to_color:[0.0,0.0,1.0],scale:1.0}',
  item: '{item:"minecraft:stone"}',
  sculk_charge: '{roll:0.0}',
  shriek: '{delay:0}',
  trail: '{target:[0.0,-58.0,4.0],color:[1.0,0.5,0.0],duration:20}',
  vibration: '{destination:{type:"block",pos:[0,-58,4]},arrival_in_ticks:20}'
}

/** The older names of those in the table, up to 1.12.2. */
const OLDER = {
  block: 'blockcrack',
  bubble: 'bubble',
  current_down: 'depthsuspend',
  dripping_lava: 'dripLava',
  dripping_water: 'dripWater',
  dust: 'reddust',
  enchant: 'enchantmenttable',
  end_rod: 'endRod',
  explosion: 'largeexplode',
  firework: 'fireworksSpark',
  flame: 'flame',
  item_slime: 'slime',
  item_snowball: 'snowballpoof',
  large_smoke: 'largesmoke',
  poof: 'explode',
  enchanted_hit: 'magicCrit',
  cloud: 'cloud',
  smoke: 'smoke'
}

export default {
  name: 'particles',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const heard = listen(client)
    const known = lists.get(protocol)
    const base = at(-2, 2, 4)
    // Each at a place of its own, which every game's numbers can say exactly. The command takes a whole number for the middle of a block.
    const place = i => [base.x + (i % 16) / 4 + 0.125, base.y + (i >> 4) / 4 + 0.125, base.z + 0.5]
    // A game without the depths has the world 64 blocks higher.
    const isAt = (data, [x, y, z]) => data.x === x && data.z === z && [0, 64].includes(data.y - y)
    try {
      for (const [i, name] of newest.entries()) {
        const answer = await server.ask(`particle minecraft:${name}${WITH[name] ?? ''} ${place(i).join(' ')} 0 0 0 0 1 force`)
        if (answer.some(l => /<--\[HERE\]|Can't|Unknown|Invalid|Expected|No key|visible for anybody/.test(l))) ctx.problem(`the server shows no ${name}: ${answer.join(' / ')}`)
      }
      const shown = i => heard.since(0, /^world_particles$/).filter(({ data }) => isAt(data, place(i))).map(({ data }) => data)
      await ctx.until(() => shown(newest.length - 1).length, 3000)
      for (const [i, name] of newest.entries()) {
        const all = shown(i)
        if (!all.length) { ctx.problem(`${name}: nothing is shown`); continue }
        const type = all[0].particleId ?? all[0].particle?.particleId ?? all[0].particle?.type
        // 1.8 has a `_` behind the names of those that need a number, such as `blockcrack_`.
        const got = named(protocol, type)?.replace(/_$/, '')
        if (!got) { ctx.problem(`${name}: the client's game has no particle ${type}`); continue }
        const right = known.includes(name) ? [name] : inPlace(protocol, name)
        if (right && ![...right, ...right.map(n => OLDER[n])].includes(got)) ctx.problem(`${name}: the client is shown ${got}, not ${right[0]}`)
      }
    } finally { heard.stop() }
  }
}
