// What turns in a cage: the mob of a spawner, by a name the client's game has, and what a trial spawner and a vault show to a game that has
// a spawner for them. A name it doesn't have is an empty cage, and no data at all is a pig in flames.
import { createRequire } from 'node:module'
import { load } from '../../../../../tools/registries/lists.mjs'
import { registry } from '../../semantics.js'
import { at, spot } from '../context.js'
import { listen } from '../entities.js'
import { itemRegistry } from '../items.js'

const nbt = createRequire(import.meta.url)('prismarine-nbt')

/** Mobs in a spawner: each with the first protocol whose game has it, and what older games call it. */
const MOBS = [
  ['blaze', 0], ['zombified_piglin', 0, 'zombie_pigman', 'PigZombie'], ['iron_golem', 0, 'villager_golem', 'VillagerGolem'],
  ['snow_golem', 0, 'snowman', 'SnowMan'], ['evoker', 315, 'evocation_illager'], ['drowned', 393], ['breeze', 765]
]

/** The first protocols with a trial spawner and with a vault. */
const TRIALS = 765
const VAULTS = 766

/** Nothing, for each game: no game draws the cloud of an effect, and 1.8 doesn't know it. */
const NOTHING = ['area_effect_cloud', 'AreaEffectCloud']
const bare = name => String(name ?? '').replace(/^minecraft:/, '')

export default {
  name: 'cages',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol, username } = ctx
    const heard = listen(client)
    const known = load('entity_type').get(protocol)?.list
    const own = p => client.toClient ? client.toClient(p) : p
    const same = (a, b) => ['x', 'y', 'z'].every(k => Number(a[k]) === Number(b[k]))

    /** The kind and the data of the block at `p`, as the client has it. */
    const tile = p => {
      const told = heard.since(0, /^tile_entity_data$/).filter(({ data }) => same(data.location, own(p))).at(-1)?.data
      return told && { kind: protocol < 757 ? (told.action === 1 ? 'mob_spawner' : `action ${told.action}`) : registry('block_entity_type', protocol).get(told.action), data: told.nbtData?.type ? nbt.simplify(told.nbtData) : told.nbtData ?? {} }
    }
    /** What turns in the cage at `p`, `{ id, item, near }`, or what is wrong with it as a string. */
    const inside = p => {
      const has = tile(p)
      if (!has) return 'nothing is told of it'
      if (has.kind !== 'mob_spawner') return `it is a ${has.kind}`
      const spawn = has.data.SpawnData
      const entity = protocol >= 757 ? spawn?.entity : spawn
      const id = protocol < 107 ? has.data.EntityId : entity?.id
      if (!id) return `it says no mob: ${JSON.stringify(has.data)}`
      return { id: bare(id), item: entity?.Item, near: has.data.RequiredPlayerRange }
    }
    const wait = async (what, p, right, ms = 4000) => {
      if (!await ctx.until(async () => { const got = inside(p); return typeof got !== 'string' && await right(got) }, ms)) {
        ctx.problem(`${what}: the cage has ${JSON.stringify(inside(p))}`, ctx.packets(/tile_entity_data/, 0, 3))
      }
    }

    const places = []
    try {
      for (const [i, [mob, since, ...older]] of MOBS.entries()) {
        const p = at(-3 + i, 0, 4)
        places.push(p)
        await ctx.put(p, `spawner{SpawnData:{entity:{id:"minecraft:${mob}"}}}`)
        await wait(`a spawner with ${mob}`, p, ({ id }) => (!known || known.includes(id)) && (protocol < since ? !NOTHING.includes(id) : [mob, ...older].map(plain).includes(plain(id))))
      }

      const trial = at(-2, 0, 2)
      places.push(trial)
      await ctx.put(trial, 'trial_spawner{spawn_data:{entity:{id:"minecraft:zombie"}},required_player_range:1}')
      if (protocol < TRIALS) await wait('a trial spawner at rest', trial, ({ id, near }) => NOTHING.includes(id) && near === 0)
      await server.ask(`setblock ${spot(trial)} minecraft:air`)
      await ctx.put(trial, 'trial_spawner{normal_config:{spawn_potentials:[{weight:1,data:{entity:{id:"minecraft:zombie",NoAI:1b,Silent:1b}}}],simultaneous_mobs:1.0f,total_mobs:1.0f,ticks_between_spawn:20}}')
      if (protocol < TRIALS) await wait('a trial spawner that has seen the player', trial, ({ id, near }) => plain(id) === 'zombie' && near === 16, 6000)
      else if (!await ctx.until(() => tile(trial)?.kind === 'trial_spawner' && tile(trial).data.spawn_data, 6000)) ctx.problem(`a trial spawner: the client has ${JSON.stringify(tile(trial))}`)

      const vault = at(2, 0, 2)
      places.push(vault)
      await ctx.put(vault, 'vault[facing=north]{config:{loot_table:"minecraft:chests/trial_chambers/reward",key_item:{id:"minecraft:trial_key",count:1}}}')
      const items = itemRegistry(protocol)
      const right = async ({ id, item, near }) => {
        const shown = bare((await server.blockData(vault, 'shared_data.display_item'))?.id)
        const name = protocol < 393 ? items.items.get(Number(item?.id)) : bare(item?.id)
        return plain(id) === 'item' && near === 16 && name && items.names.has(name) && (!items.names.has(shown) || protocol < 393 || name === shown)
      }
      if (protocol < VAULTS) await wait('a vault beside the player', vault, right)
      else if (!await ctx.until(() => tile(vault)?.kind === 'vault' && tile(vault).data.shared_data?.display_item, 4000)) ctx.problem(`a vault: the client has ${JSON.stringify(tile(vault))}`)
      if (protocol < VAULTS) {
        await server.order(`tp ${username} 8.5 -60 3.5 0 0`)
        await wait('a vault with nobody near', vault, ({ id, near }) => NOTHING.includes(id) && near === 0)
      }
    } finally {
      heard.stop()
      for (const p of places) await server.ask(`setblock ${spot(p)} minecraft:air`)
      await server.ask('kill @e[type=!minecraft:player]')
    }
  }
}

/** A mob's name in small letters and without what else older games write it with. */
function plain (name) { return String(name).toLowerCase().replaceAll('_', '') }
