import { at, spot } from '../context.js'
import { clientStack } from '../items.js'
import { listen as hear, swing } from '../entities.js'
import { listen, standStill, watcher } from '../player.js'
import { load } from '../../../../../tools/registries/lists.mjs'
import { itemName, places, use } from '../../item-kinds.js'
import { played } from './sounds.js'
import { isSwing, moves } from './swing.js'

const MAIN = 36
const OFF = 45
const HAD = 5
/** The first version (1.17) that knows copper. */
const COPPER = 755
/** The first version (1.15) whose arm moves for a boat, which is used in the air (`Minecraft.startUseItem`, 1.14.4 and 1.15.2 jars). */
const WAVES = 573
/** The first version (26.3) whose client leaves the swing of a use to the server. */
const SERVER_SWINGS = 777
/** A game starts no swing in the first three ticks of another (`LivingEntity.swing`), so one it is told of sooner is never seen. */
const NEXT_SWING_MS = 150
/**
 * How long a player's machine stands still in the middle of a click that is `parted`. The server is through with the first of it by then, and each kind was once seen in some 3,000 stages by itself. Calcite 1.0.2 and older
 * take the rest for a click of its own from some 90 ms on (ellipog/calcite#2698), and on a full machine it gets longer than it was asked to be: 85 did once.
 */
const PARTED_MS = 60
/** The west side of a block. */
const WEST = 4

// Whether the game puts a block down by itself with what it is shown as `name`. A bucket of powder snow is a block to every game that has one (`SolidBucketItem` is a `BlockItem`, 1.17.1 to 26.3 jars), so that
// plays its sound and moves the arm.
const puts = name => places(name) || name === 'powder_snow_bucket'

// What a game does by itself on a block with an item that isn't one, read in 1.12.2 and 1.13.2.
const works = (name, on, protocol) =>
  (name === 'bone_meal' && on === 'grass_block') ||
  (name.endsWith('_shovel') && on === 'grass_block') ||
  (name.endsWith('_axe') && on === 'oak_log' && protocol >= 393) ||
  (name === 'honeycomb' && on === 'copper_block' && protocol >= COPPER) ||
  (name.endsWith('_axe') && on === 'exposed_copper' && protocol >= COPPER) ||
  // Every click on a sign is taken.
  on.startsWith('oak_sign')

/**
 * One right click with something in both hands: the item, what is clicked (`null`: nothing), what is there
 * afterwards, whether something is poured out or a boat put down, and whether the other hand gets its turn, as 26.4.1 has it.
 * With `side` that side is clicked, and `above` is what is there. The games from the first to the last of `doubts` know the item as a block and think that it can't go there: they tell the server of the
 * click and do nothing more, with either hand (`InteractionResult.FAIL`). Older ones don't even tell it. With `as` they doubt only what they are shown as that.
 * The rest of one that is `parted` comes a tick or two behind its first packet, or behind its second, which uses the item in the air.
 */
const CLICKS = [
  { item: 'raw_copper', on: 'grass_block', other: true },
  { item: 'honeycomb', on: 'copper_block', becomes: 'waxed_copper_block' },
  { item: 'copper_axe', on: 'exposed_copper', becomes: 'copper_block' },
  { item: 'lantern', on: 'grass_block', above: 'lantern' },
  { item: 'candle', on: 'grass_block', above: 'candle' },
  { item: 'stone', on: 'grass_block', above: 'stone' },
  // Wool to these, and no flower grows on that.
  { item: 'dandelion', on: 'pale_moss_block', above: 'dandelion', doubts: [393, 767] },
  // No game up to 26.2 knows this one as a block. With the pack it goes as one from 1.19.3 on.
  { item: 'shelf_mushroom', on: 'stone', side: WEST, above: 'shelf_mushroom' },
  { item: 'shelf_mushroom', on: 'stone', side: WEST, above: 'shelf_mushroom', parted: 2 },
  // With the pack these are older blocks from 1.16 to 1.21.4, and go down at the click where those may stand. A cactus takes only sand, and what is a twisting vine up to 1.19.3 any floor.
  { item: 'cactus_flower', on: 'sand', above: 'cactus_flower' },
  { item: 'tall_dry_grass', on: 'sand', above: 'tall_dry_grass' },
  { item: 'tall_dry_grass', on: 'sand', above: 'tall_dry_grass', parted: 1 },
  { item: 'short_dry_grass', on: 'dirt', above: 'short_dry_grass', doubts: [762, 769], as: 'cactus' },
  { item: 'firefly_bush', on: 'grass_block', above: 'firefly_bush' },
  { item: 'sulfur_spike', on: 'stone', above: 'sulfur_spike' },
  { item: 'icicle', on: 'stone', above: 'icicle' },
  { item: 'copper_axe', on: 'oak_log', becomes: 'stripped_oak_log' },
  { item: 'copper_shovel', on: 'grass_block', becomes: 'dirt_path' },
  { item: 'bone_meal', on: 'grass_block', becomes: 'grass_block' },
  { item: 'glow_ink_sac', on: 'oak_sign[rotation=4]{front_text:{messages:["a","","",""]}}', becomes: 'oak_sign{front_text:{has_glowing_text:1b}}' },
  { item: 'red_dye', on: 'oak_sign[rotation=4]{front_text:{messages:["a","","",""]}}', becomes: 'oak_sign{front_text:{color:"red"}}' },
  { item: 'cherry_boat', on: 'grass_block', boat: true },
  // With the pack its bucket is a boat up to 1.16.5, which the game does no more with than move the arm. Newer ones put the snow down. Water washes it away, so it goes before the fish.
  { item: 'powder_snow_bucket', on: 'stone', above: 'powder_snow' },
  { item: 'cod_bucket', on: 'grass_block', above: 'water', pours: true },
  { item: 'raw_copper', on: null, other: true },
  { item: 'goat_horn', on: null },
  { item: 'spyglass', on: null }
]

export default {
  name: 'other-hand',
  timeoutMs: 120000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (protocol < 107) return { skipped: '1.8 has one hand' }
    const wrong = []
    // The sounds of blocks put down that the player is told of, and which of their own arms, 0 for the main one. The game tells the server of each swing it shows.
    const list = load('sound').get(protocol)?.list ?? []
    const id = client.selfId()
    let [heard, swung] = [[], []]
    // When the game last moved an arm by itself, and when it was first told to.
    let [own, told] = [0, 0]
    // Whether that was for the main hand's item, used in the air.
    let waved = false
    const stop = listen(client, (name, p) => {
      const sound = played(list, name, p, protocol)
      if (sound?.endsWith('.place') || sound?.startsWith('item.bucket.empty')) heard.push(sound)
      if (name === 'animation' && p.entityId === id && [0, 3].includes(p.animation)) { told ||= Date.now(); swung.push(p.animation && 1); swing(client, swung.at(-1)) }
    })
    const eye = await watcher(ctx)
    const theirs = hear(eye.client)
    const clicked = at(2, -1, 0)

    // The click as the player's game plays it: each hand on the block and then in the air, until one did
    // something as far as that game knows.
    const click = async (on, pos, side, doubts, parted) => {
      const sent = []
      for (const [hand, slot] of [MAIN, OFF].entries()) {
        const shown = clientStack(protocol, client.slots()[slot])
        const name = shown && itemName(shown.name, protocol)
        if (pos) {
          client.press(hand, pos, side)
          sent.push(`${name} on the block`)
          const does = !doubts && name && (puts(name) || works(name, on, protocol))
          // The game takes it from the hand right away, before the server says so.
          if (does && puts(name)) client.takeOne(slot)
          if (parted === 1 && !hand) await standStill(client, PARTED_MS)
          if (doubts) break
          if (does) {
            // It moves the arm that did it, so with a torch in the other hand that one, also when the server uses the main one.
            if (protocol < SERVER_SWINGS) { swing(client, hand); own = Date.now() }
            break
          }
        }
        if (!name) continue
        client.press(hand)
        sent.push(`${name} in the air`)
        if (parted === 2 && !hand) await standStill(client, PARTED_MS)
        const does = use(name, protocol)
        if (does === 'throw') client.takeOne(slot)
        if (does === 'put on water' && protocol >= WAVES && protocol < SERVER_SWINGS) { swing(client, hand); own = Date.now(); waved = !hand }
        if (does) break
      }
      return sent
    }

    for (const { item, on, becomes = on, above: put = 'air', side, pours, boat = false, other = false, parted = 0, doubts: [from, to] = [Infinity, 0], as } of CLICKS) {
      if (protocol < from && protocol <= to) continue
      const second = on ? 'torch' : 'snowball'
      const above = side ? at(1, -1, 0) : at(2, 0, 0)
      await server.order(`clear ${ctx.username}`)
      await server.order(`setblock ${spot(above)} minecraft:air`)
      await server.order(`setblock ${spot(clicked)} minecraft:${on ?? 'grass_block'}`)
      await ctx.give(MAIN, item, 1)
      await server.order(`item replace entity ${ctx.username} weapon.offhand with minecraft:${second} ${HAD}`)
      await client.select(0)
      // What is used in the air goes where the player looks.
      await client.lookAtPoint({ x: clicked.x + 0.5, y: clicked.y + 1, z: clicked.z + 0.5 })
      await ctx.idle(300)
      heard = []
      swung = [];
      [own, told] = [0, 0]
      waved = false
      const start = Date.now()
      const shown = itemName(clientStack(protocol, client.slots()[MAIN])?.name ?? 'air', protocol)
      const doubts = protocol >= from && protocol <= to && (!as || shown === as)
      const sent = await click(on ?? '', on && clicked, side, doubts, parted)
      client.letGo()
      await ctx.idle(700)

      const what = `${item} ${on ? `on ${on}` : 'in the air'}${parted ? ', in two halves' : ''}`
      const left = other ? HAD - 1 : HAD
      const has = await server.count(second)
      const shows = clientStack(protocol, client.slots()[OFF])?.count ?? 0
      if (has !== left) wrong.push(`${what}: the server has ${has} of the other hand's ${second}, not ${left} (sent: ${sent.join(', ')})`)
      if (shows !== has) wrong.push(`${what}: the player is shown ${shows} of the other hand's ${second}, and has ${has}`)
      if (!on) continue
      // A block that the game doesn't know as one, or doubts, is heard and moves the arm when the server has put it down, and any other at once.
      const late = put !== 'air' && !pours && (doubts || !puts(shown)) ? 1 : 0
      // So is what comes out of a bucket that the game only has a picture of. The arm of an old game doesn't move for that.
      const sounds = late || (pours && use(shown, protocol) !== 'pour or fill' ? 1 : 0)
      // An older game does nothing to copper, so its arm moves when the server has. What it hears needs the pack: tests/harness/scenes/copper.json.
      const arm = on.endsWith('copper') || on === 'copper_block' ? Number(protocol < COPPER) : waved ? 0 : late
      // For bone meal the server tells the player of the swing as well (`InteractionResult.SUCCESS_SERVER`).
      if (heard.length !== sounds || (item !== 'bone_meal' && swung.length !== arm)) wrong.push(`${what}, shown as ${shown}: the player is told of ${heard.join(', ') || 'no sound'} and of ${swung.length} swings, not of ${sounds} and ${arm}`)
      if (swung.includes(1)) wrong.push(`${what}: the player is told that the arm with the ${second} swings`)
      if (own && told && item !== 'bone_meal' && told - own < NEXT_SWING_MS) wrong.push(`${what}: the player is told of the swing ${told - own} ms after the arm with the ${second} moved, which is too soon for the game to show it`)
      const seen = moves(theirs.since(start, /^(animation|swing_animation)$/).filter(p => isSwing(p, id)).map(p => p.at))
      if ((put !== 'air' || boat) && seen !== 1) wrong.push(`${what}: another player sees the arm swing ${seen} times`)
      if (!await server.hasBlock(clicked, becomes)) wrong.push(`${what}: it isn't ${becomes} now`)
      if (boat) {
        if (await server.count(item) !== 0) wrong.push(`${what}: the server still has it in the hand`)
        await server.ask(`kill @e[type=minecraft:${item}]`)
      }
      // What grew around it would stand in the way of the next look at the ground.
      if (item === 'bone_meal') await server.order(`fill ${spot(at(-7, 0, -7))} ${spot(at(7, 1, 7))} minecraft:air`)
      const top = other ? 'torch' : put
      if (item !== 'bone_meal' && !await server.hasBlock(above, top)) wrong.push(`${what}: there is no ${top} ${side ? 'beside' : 'above'} it`)
      if (side) await server.order(`setblock ${spot(above)} minecraft:grass_block`)
    }
    stop()
    theirs.stop()
    await eye.quit()
    await server.order(`clear ${ctx.username}`)
    await server.ask('kill @e[type=!minecraft:player]')
    if (wrong.length) throw new Error(wrong.join('\n'))
    return { clicks: CLICKS.length }
  }
}
