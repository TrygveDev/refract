import { at, HOME, spot } from '../context.js'
import { clientStack } from '../items.js'
import { listen, watcher } from '../player.js'
import { HELD, itemName, use } from '../../item-kinds.js'

// Where a living thing's hands are in its metadata from 1.9 on. Before that, bit 4 of the first entry
// says that a player uses something.
const hands = protocol => protocol < 210 ? 5 : protocol < 477 ? 6 : protocol < 755 ? 7 : 8

/**
 * Holds the use button for `ms` the way Mojang's client does. A game that knows its item as one to hold
 * says so once and again when the button is let go. For any other it sends the use every fourth tick,
 * until the server says that the player is using something: from 1.9 on the game believes that of whatever
 * it holds, stops repeating, and tells the server when the button is let go (`LocalPlayer.onSyncedDataUpdated`,
 * read in 1.12.2 to 1.20.1). 1.8 is never told. `press` is what the button does, a use of the item alone unless
 * given. `during` runs just before the button is let go.
 */
async function hold (ctx, ms, { press = () => ctx.client.useItem(), during } = {}) {
  const { client, protocol } = ctx
  const item = itemName(clientStack(protocol, client.slots()[36])?.name ?? 'air', protocol)
  let using = HELD.has(use(item, protocol))
  const undo = protocol < 107 ? () => {} : listen(client, (name, p) => {
    if (name !== 'entity_metadata' || p.entityId !== client.selfId()) return
    const told = p.metadata.find(m => m.key === hands(protocol))
    if (told) using = Boolean(told.value & 1)
  })
  try {
    await press()
    let last = Date.now()
    for (const end = last + ms; Date.now() < end;) {
      await ctx.idle(10)
      if (!using && Date.now() - last >= 200) { await press(); last = Date.now() }
    }
    const seen = await during?.()
    // The server may be a moment behind a quick click.
    if (await ctx.until(() => using, 300)) client.letGo()
    return seen
  } finally { undo() }
}

/** Whether `other` sees the player use something. */
function uses ({ client: other }, id, protocol) {
  if (other.bot) {
    const data = other.bot.entities[id]?.metadata
    return Boolean(protocol < 107 ? data?.[0] & 16 : data?.[hands(protocol)] & 1)
  }
  return Boolean(other.world.mobs.get(id)?.metadata.get('living_entity_flags') & 1)
}

const LETTERS = ['oak_planks', 'cobblestone', 'dirt', 'bread', 'stick', 'coal']
const contents = `bundle[bundle_contents=[${LETTERS.map(id => `{id:"minecraft:${id}",count:1}`).join(',')}]]`

export default {
  name: 'holding',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const seen = {}
    const eye = await watcher(ctx)
    // The second client stands in front, where an arrow would hit it.
    await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
    await ctx.idle(300)
    const usesIt = () => uses(eye, client.selfId(), protocol)
    const inHand = async () => (await server.inventory())[36]
    const flying = async type => (await server.ask(`execute if entity @e[type=minecraft:${type}]`)).some(l => l.startsWith('Test passed'))
    const start = async (item, count) => {
      await server.order(`clear ${ctx.username}`)
      await server.ask('kill @e[type=!minecraft:player]')
      if (!await ctx.until(() => !usesIt(), 2000)) ctx.problem(`before the ${item.replace(/\[.*/, '')}: others still see the player use the last item`)
      const shown = await ctx.give(36, item, count)
      await client.select(0)
      await ctx.idle(150)
      return shown
    }
    try {
      // Begins with the button, and is over when it is let go.
      for (const item of ['spyglass', 'goat_horn[instrument="minecraft:ponder_goat_horn"]', 'iron_spear', 'shield']) {
        const what = item.replace(/\[.*/, '')
        await start(item)
        const during = await hold(ctx, 900, { during: usesIt })
        const after = !await ctx.until(() => !usesIt(), 1000)
        seen[what] = during && !after
        if (!during) ctx.problem(`${what}: held for 0.9 s, and nobody sees it used`)
        if (after) ctx.problem(`${what}: still used a second after the button was let go`)
      }

      await start('trident')
      if (await hold(ctx, 900, { during: () => flying('trident') })) ctx.problem('trident: thrown before the button was let go')
      seen.trident = Boolean(await ctx.until(() => flying('trident'), 1500))
      if (!seen.trident) ctx.problem('trident: not thrown when the button was let go')
      if (await inHand()) ctx.problem('trident: still in the hand')

      await start('crossbow')
      await ctx.give(37, 'arrow', 5)
      await hold(ctx, 1600)
      const loaded = await ctx.until(async () => (await inHand())?.components['minecraft:charged_projectiles']?.length, 1500)
      if (!loaded) ctx.problem('crossbow: not loaded after 1.6 s')
      else {
        await hold(ctx, 60)
        if (!await ctx.until(() => flying('arrow'), 1500)) {
          const left = (await inHand())?.components['minecraft:charged_projectiles']?.length
          ctx.problem(`crossbow: loaded, and ${left ? 'doesn\'t shoot' : 'empty after the shot, with no arrow in the air'}`)
        }
      }
      seen.crossbow = Boolean(loaded)

      // One click empties it by one, and holding by all.
      await start(contents)
      const left = async () => (await inHand())?.components['minecraft:bundle_contents']?.length ?? 0
      await hold(ctx, 60)
      await ctx.idle(1000)
      seen.bundle = [await left()]
      if (seen.bundle[0] !== LETTERS.length - 1) ctx.problem(`bundle: ${seen.bundle[0]} of ${LETTERS.length} stacks left after one click, not ${LETTERS.length - 1}`)
      await start(contents)
      await hold(ctx, 1800)
      await ctx.idle(300)
      seen.bundle.push(await left())
      if (seen.bundle[1]) ctx.problem(`bundle: ${seen.bundle[1]} stacks left after holding for 1.8 s`)

      const sand = at(2, 0, 0)
      ctx.touch(sand, 'suspicious_sand', 'sand')
      await start('brush')
      await server.order(`setblock ${spot(sand)} minecraft:suspicious_sand{item:{id:"minecraft:diamond",count:1}}`)
      await ctx.until(() => { const b = client.block(sand); return b && !b.air }, 2000)
      // The server brushes what the player looks at: the middle of the top, two blocks to the east.
      await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} -90 17.2`)
      await ctx.idle(300)
      await hold(ctx, 6500, { press: () => client.use(sand, 1) })
      seen.brush = await server.hasBlock(sand, 'sand')
      if (!seen.brush) ctx.problem('brush: the sand still hides what is in it after 6.5 s')
      await server.order(`clear ${ctx.username}`)
      await server.ask('kill @e[type=!minecraft:player]')
    } finally { await eye.quit() }
    return seen
  }
}
