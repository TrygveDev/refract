// Through the worlds of a server's own data pack and back. Each has a kind, a height and a biome no game knows. The player is let
// in at all, although another pack there names something no older game has in every place where it can. An enchantment of the
// pack is on the item, for a game that gets them from the server, or a line on it. What a creative player moves of the pack's own
// things comes back to the server as it was. A jukebox plays the pack's song by the sound's name for a game that has no
// disc for it, and one of the game's that is newer as a disc the game has, but by the right title, and stops them.
// A horn with the pack's melody is heard by who blows it, once.
import { WORLDS } from '../../data-pack.js'
import { at } from '../context.js'
import { listen } from '../entities.js'
import { clientStack, glints, spoken } from '../items.js'
import { Mirror } from '../player.js'
import { goHome, visitWorld } from '../worlds.js'
import { moveInCreative } from './creative.js'

/** What a client up to 1.15.2 is told each is, as it has only the game's own three: by the sky light and the roof (s578_735), and a world with the End's sky has no light from it (s772_773). */
const TAKEN_FOR = { 'my:cellar': 'minecraft:the_nether', 'my:island': 'minecraft:the_end' }

// Items with an enchantment of the pack, and the line of it on one from before 1.21.
const ENCHANTED = [['iron_sword[enchantments={"my:lumber":2}]', 'Lumberjack II'], ['stick[enchantments={"my:quiet":1}]', 'Quiet']]

// Items with something of the pack's own that an older game can't have, or has to get written out.
const OWN = [
  ['goat_horn[instrument="my:bell"]', 1],
  ['white_banner[banner_patterns=[{pattern:"my:wheat",color:"red"},{pattern:"minecraft:cross",color:"blue"}]]', 3],
  ['iron_chestplate[trim={pattern:"my:leaf",material:"my:jade"}]', 1],
  ['iron_leggings[trim={pattern:"minecraft:coast",material:"my:jade"}]', 1],
  ['stone[jukebox_playable="my:harvest"]', 4],
  ['painting[painting/variant="my:sunset"]', 2],
  ['iron_sword[enchantments={"my:lumber":2,sharpness:1}]', 1]
]

/** The name a packet plays a sound by, if it does: up to 1.19.2 such a sound has a packet of its own. */
const played = ({ name, data }) => ({ named_sound_effect: () => data.soundName, custom_sound_effect: () => data.soundName, sound_effect: () => data.sound?.data?.soundName ?? data.sound?.soundName ?? data.soundEvent?.resource, entity_sound_effect: () => data.soundEvent?.resource ?? data.sound?.data?.soundName ?? data.sound?.soundName })[name]?.()
/** Whether a packet stops the sound `name`. 1.8 can't. */
const stops = (name) => ({ name: packet, data }) => packet === 'stop_sound' ? JSON.stringify(data).includes(name) : packet === 'custom_payload' && /StopSound/.test(data.channel) && Buffer.from(data.data).includes(name)

/** What a packet has a jukebox do. Up to 1.19.3 one that stops plays disc 0. From 1.21 on the number is a song, and the first one is 0. */
const plays = ({ name, data }, protocol) => {
  if (name !== 'world_event') return undefined
  const event = data.effectId ?? data.event ?? data.type
  if (event === 1011) return 'nothing'
  return event === 1010 || (event === 1005 && protocol < 107) ? (data.data === 0 && protocol < 767 ? 'nothing' : 'a disc') : undefined
}

async function playJukebox (ctx) {
  const { client, protocol, server } = ctx
  const box = at(2, 0, 3)
  const heard = listen(client)
  const got = async (what, right) => { if (!await ctx.until(() => heard.since(from, /./).some(right), 3000)) ctx.problem(what, ctx.packets(/sound|world_event|custom_payload|action_bar|title/)) }
  let from
  try {
    from = Date.now()
    await server.setBlock(box, 'jukebox')
    await server.order(`item replace block ${box.x} ${box.y} ${box.z} container.0 with stone[jukebox_playable="my:harvest"]`)
    if (protocol >= 767) await got("the client isn't told that the jukebox plays the pack's song", p => plays(p, protocol) === 'a disc')
    else await got("the client doesn't get the sound of the pack's song", p => played(p) === 'my:harvest')
    from = Date.now()
    await server.setBlock(box, 'air')
    if (protocol > 47 && protocol < 767) await got("the pack's song never stops", stops('my:harvest'))
    // Tears is newer than 1.21.5. An older game plays one of its own discs for it, and is told what the song is called.
    from = Date.now()
    await server.setBlock(box, 'jukebox')
    await server.order(`item replace block ${box.x} ${box.y} ${box.z} container.0 with music_disc_tears`)
    await got("the client isn't told that the jukebox plays Tears", p => plays(p, protocol) === 'a disc')
    if (protocol < 767) await got('the client writes the title of another disc than Tears', ({ name, data }) => /action_bar|title|chat/.test(name) && JSON.stringify(data).includes('Tears'))
    from = Date.now()
    await server.setBlock(box, 'air')
    if (protocol < 767) await got('Tears never stops', p => plays(p, protocol) === 'nothing')
  } finally {
    heard.stop()
  }
}

async function blowHorn (ctx) {
  const { client, protocol } = ctx
  await ctx.give(36, 'goat_horn[instrument="my:bell"]')
  await client.select(0)
  const heard = listen(client)
  try {
    const times = () => heard.since(0, /./).filter(p => played(p) === 'my:bell').length
    await client.useItem()
    // From 1.20.5 on the game knows the melody and plays it by itself. A second one would come at once.
    const want = protocol < 766 ? 1 : 0
    if (want) await ctx.until(() => times(), 3000)
    await ctx.idle(500)
    if (times() !== want) ctx.problem(`the player's own horn is heard ${times()} times, not ${want}`, ctx.packets(/sound|cooldown/))
  } finally {
    heard.stop()
  }
}

export default {
  name: 'own-worlds',
  dataPacks: ['mine', 'newer'],
  timeoutMs: 150000,
  async run (ctx) {
    const { server, client, username: me, protocol } = ctx
    const lift = client.lift
    const rows = []

    for (const [i, [item, line]] of ENCHANTED.entries()) {
      if (!await ctx.give(36 + i, item, 1)) continue
      const raw = client.slots()[36 + i]
      const [want, got] = [protocol < 767 ? line : '', clientStack(protocol, raw).lore.map(spoken).join('\n')]
      if (got !== want) ctx.problem(`${item}: the lines on it are ${JSON.stringify(got)}, not ${JSON.stringify(want)}`)
      if (protocol < 767 && !glints(protocol, raw)) ctx.problem(`${item}: it has no glint`)
    }
    await server.order(`clear ${me}`)
    await moveInCreative(ctx, OWN)
    await server.order(`clear ${me}`)
    await playJukebox(ctx)
    await blowHorn(ctx)
    await server.order(`clear ${me}`)

    // Only one can listen at a time, so not before the jukebox and the horn are done.
    const mine = new Mirror(client)
    try {
      for (const [world, { feet }] of Object.entries(WORLDS)) rows.push(...await visitWorld(ctx, mine, world, { feet, bottom: feet - 4, shown: TAKEN_FOR[world] }))
    } finally {
      await goHome(ctx, mine, lift)
      mine.stop()
    }
    return { summary: `${Object.keys(WORLDS).length} worlds of a data pack visited`, rows }
  }
}
