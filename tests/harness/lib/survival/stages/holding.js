import { at, HOME, spot } from '../context.js'
import { digStatus } from '../driver-modern.js'
import { hit, listen as hear, summon, swing } from '../entities.js'
import { clientStack } from '../items.js'
import { hasPack } from '../packs.js'
import { listen, ride, watcher } from '../player.js'
import { HELD, itemName, use } from '../../item-kinds.js'
import { load } from '../../../../../tools/registries/lists.mjs'
import { played } from './sounds.js'

// Where a living thing's hands are in its metadata from 1.9 on. Before that, bit 4 of the first entry
// says that a player uses something.
const hands = protocol => protocol < 210 ? 5 : protocol < 477 ? 6 : protocol < 755 ? 7 : 8

// What a player who isn't hungry can eat up to 1.13.2, by the names of that time (`ItemFood.setAlwaysEdible`).
const ANY_TIME = new Set(['golden_apple', 'enchanted_golden_apple', 'chorus_fruit'])

/** Whether a game takes a stack for one that is held up while the button is down: a shield, or from 1.21.2 on what says so itself. */
const heldBefore = (protocol, raw) => clientStack(protocol, raw)?.name === 'shield' || raw?.components?.find(c => c.type === 'consumable')?.data.animation === 'block'

/**
 * Holds the use button for `ms` the way Mojang's client does. A game that knows its item as one to hold
 * says so once and again when the button is let go. For any other it sends the use every fourth tick,
 * until the server says that the player is using something: from 1.9 on the game believes that of whatever
 * it holds, stops repeating, and tells the server when the button is let go (`LocalPlayer.onSyncedDataUpdated`,
 * read in 1.12.2 to 1.20.1). 1.8 is never told. `press` is what the button does, a use of the item alone unless
 * given. With `taken` that is a click on a block the game stops at, so it never begins with the item by itself. `during` runs just before the button is let go. `clock` goes by the clock, for a player who rides: mineflayer has no ticks then.
 *
 * Up to 1.13.2 the game only goes on with the very stack it began with (`EntityLivingBase.updateActiveHand`, 1.8.9 to 1.13.2). Any
 * stack the server puts in that slot is another one to it, so it stops without a word, and clicks anew while the button is down.
 * A later one goes on as long as it is the same item (`LivingEntity.updatingUsingItem`).
 * What it shows as a bow takes an arrow when it is let go, three ticks after the click or later (`ItemBow.onPlayerStoppedUsing`).
 */
export async function hold (ctx, ms, { press = () => ctx.client.useItem(), taken = false, during, clock = false } = {}) {
  const { client, protocol } = ctx
  const named = raw => itemName(clientStack(protocol, raw)?.name ?? 'air', protocol)
  const item = named(client.slots()[36])
  // Asked at each click, as the server can put something else there.
  const byItself = () => {
    const raw = client.slots()[36]
    const kind = use(named(raw), protocol)
    return heldBefore(protocol, raw) || (HELD.has(kind) && !(protocol < 477 && kind === 'eat' && client.food() >= 20 && !ANY_TIME.has(named(raw))))
  }
  let using = false
  const undo = listen(client, (name, p) => {
    const put = inHand(client, name, p)
    if (put && (protocol < 477 || named(put) !== item)) using = false
    if (protocol < 107 || name !== 'entity_metadata' || p.entityId !== client.selfId()) return
    const told = p.metadata.find(m => m.key === hands(protocol))
    if (told) using = Boolean(told.value & 1)
  })
  // By the bot's own ticks, and not by the clock: a bot that is behind makes several at once, as the game does.
  let ticks = 0
  let failed = null
  const click = async () => {
    ticks = 0
    if (!taken && byItself()) using = true
    await press()
  }
  const again = () => {
    ticks++
    if (!using && ticks >= 4) click().catch(e => { failed = e })
  }
  let deaf = () => {}
  try {
    await click()
    deaf = clock ? eachBeat(again) : eachTick(client, again)
    await ctx.idle(ms)
    if (failed) throw failed
    deaf()
    const seen = await during?.()
    // The server may be a moment behind a quick click.
    if (await ctx.until(() => using, 300)) {
      client.letGo()
      const arrows = protocol < 477 && item === 'bow' && ms >= 150 && client.bot.inventory.slots.slice(36, 45).find(s => s?.name.endsWith('arrow'))
      if (arrows) arrows.count--
    }
    return seen
  } finally { deaf(); undo() }
}

/** The stack a packet puts in the hand, also the one that is there already, or null if it is about something else. */
function inHand (client, name, p) {
  if (name === 'window_items') return p.windowId === 0 ? p.items[36 + client.held()] : null
  if (name === 'set_player_inventory') return p.slotId === client.held() ? p.contents : null
  if (name !== 'set_slot') return null
  return (p.windowId === 0 ? p.slot === 36 + client.held() : p.windowId === -2 && p.slot === client.held()) ? p.item : null
}

/** Calls `tell` on every tick of the bot. Gives what ends that. */
function eachTick (client, tell) {
  if (client.bot) {
    client.bot.on('physicsTick', tell)
    return () => client.bot.removeListener('physicsTick', tell)
  }
  client.tick = function () { tell(); return Object.getPrototypeOf(this).tick.call(this) }
  return () => { delete client.tick }
}

function eachBeat (tell) {
  const beat = setInterval(tell, 50)
  return () => clearInterval(beat)
}

/** Whether `other` sees the player use something. */
export function uses ({ client: other }, id, protocol) {
  if (other.bot) {
    const data = other.bot.entities[id]?.metadata
    return Boolean(protocol < 107 ? data?.[0] & 16 : data?.[hands(protocol)] & 1)
  }
  return Boolean(other.world.mobs.get(id)?.metadata.get('living_entity_flags') & 1)
}

/**
 * Whether the game of `other` still shows the player use what is in the main hand after `worn` has changed that stack. Up to 1.13.2 it only goes on with
 * the very stack it began with, for everybody (`EntityLivingBase.updateActiveHand`), and begins again when it hears that the player uses nothing and then that they do.
 */
async function goesOn ({ client: other }, id, protocol, worn) {
  let on = true
  let changed = false
  const undo = listen(other, (name, p) => {
    if (p.entityId !== id) return
    if (name === 'entity_equipment' && p.slot === 0) { on = false; changed = true }
    const told = name === 'entity_metadata' && p.metadata.find(m => m.key === hands(protocol))
    if (told) on = Boolean(told.value & 1)
  })
  try { await worn(() => changed) } finally { undo() }
  return changed ? on : null
}

/**
 * One left click on a creature with a spear. From 1.21.11 on the game tells the server of a stab, whatever it
 * points at, and swings its arm, which from 26.3 on the server does alone (`Minecraft.startAttack`). An older
 * one takes it for a hit with the sword it is shown.
 */
function stab (client, id) {
  if (client.protocol < 774) return hit(client, id)
  client.action(digStatus(client.protocol).stab, { x: 0, y: 0, z: 0 }, 0)
  if (client.protocol < 777) swing(client)
}

/** An iron spear does 1 and its own 2. */
const STAB = 3

const LETTERS = ['oak_planks', 'cobblestone', 'dirt', 'bread', 'stick', 'coal']
const contents = `bundle[bundle_contents=[${LETTERS.map(id => `{id:"minecraft:${id}",count:1}`).join(',')}]]`

/** A stab and a charge have to hurt, not only to look right. */
async function spears (ctx, start, seen) {
  const { server, client, protocol } = ctx
  const heard = hear(client)
  try {
    await start('iron_spear')
    const [x, z] = [HOME.x + 0.5, HOME.z + 0.5]
    // As tall as the player looks ahead, which a cow isn't, and without armor.
    const near = await summon(ctx, heard, 'villager', { x: x - 3, z })
    await ctx.idle(1200)
    const whole = await near.health()
    stab(client, near.id)
    await ctx.until(async () => await near.health() < whole, 1000)
    await ctx.idle(100)
    seen.stab = Math.round((whole - await near.health()) * 100) / 100
    if (seen.stab !== STAB) ctx.problem(`iron_spear: a stab did ${seen.stab} damage, not ${STAB}`)
    await server.ask('kill @e[type=!minecraft:player]')

    // A charge does its damage by speed. 1.8 walks slowly while it blocks with the sword it is shown, so
    // there it only works on a mount.
    if (protocol < 107) return
    const far = await summon(ctx, heard, 'villager', { x: x - 9, z })
    const before = await far.health()
    const from = Date.now()
    await Promise.all([
      hold(ctx, 2200),
      client.walkTo(x - 7.5, z, () => false, 2200, { run: true })
    ])
    seen.charge = Math.round((before - (await far.health() ?? 0)) * 100) / 100
    if (!(seen.charge > 0)) ctx.problem('iron_spear: a charge at a run hurt nothing')
    // The game slows a player down who uses something.
    const slowed = heard.since(from, /^entity_metadata$/).some(({ data }) => data.entityId === client.selfId() &&
      data.metadata.some(m => m.key === hands(protocol) && m.value & 1))
    // Up to 1.19.3 a player who gets this turns red and cries out.
    if (protocol < 774 && heard.since(from, /^entity_status$/).some(({ data }) => data.entityId === client.selfId() && data.entityStatus === 2)) ctx.problem('iron_spear: the client is told that the player who hits is hurt')
    if (slowed && protocol < 774) ctx.problem('iron_spear: the client is told that it uses something, and slows down')
  } finally {
    heard.stop()
    await server.ask('kill @e[type=!minecraft:player]')
    await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
    await ctx.idle(300)
  }
}

/**
 * On a mount no game slows who uses something. So up to 1.21.10 the player's own spear goes as something held up there, a shield with the pack and
 * from 1.21.2 on a sword that says so, and as a plain sword again on foot (`engine/steps/s773_774/spears.calx`). Up to 1.13.2 it does that at the button.
 */
async function onAMount (ctx, start, usesIt, seen) {
  const { server, client, protocol } = ctx
  if (protocol < 107 || protocol >= 774) return
  const raises = protocol >= 768 || Boolean(ctx.options.packs && hasPack(protocol))
  const up = () => heldBefore(protocol, client.slots()[36])
  const heard = hear(client)
  try {
    await start('iron_spear')
    if (up()) ctx.problem('iron_spear: goes as something held up on foot')
    const horse = await summon(ctx, heard, 'horse', { x: HOME.x + 0.5, z: HOME.z + 0.5, nbt: ',Tame:1b' })
    await server.order(`ride ${ctx.username} mount ${horse.selector}`)
    if (raises && protocol >= 477 && !await ctx.until(up, 1500)) return ctx.problem('iron_spear on a horse: goes as something no game holds up')
    await ctx.idle(300)
    const from = Date.now()
    const [during, held] = await hold(ctx, 1500, { clock: true, during: () => [usesIt(), up()] })
    const told = heard.since(from, /^entity_metadata$/).some(({ data }) => data.entityId === client.selfId() && data.metadata.some(m => m.key === hands(protocol) && m.value & 1))
    const after = !await ctx.until(() => !usesIt(), 1000)
    seen.mounted = `${held ? 'held up' : 'a sword'}, ${told ? '' : 'not '}told`
    if (!during) ctx.problem('iron_spear on a horse: held for 1.5 s, and nobody sees it used')
    if (after) ctx.problem('iron_spear on a horse: still used a second after the button was let go')
    if (held !== raises || told !== raises) ctx.problem(`iron_spear on a horse: ${seen.mounted}, and it should be ${raises ? '' : 'not '}both`)
    // As tall as the player looks ahead up there, which is south as long as they sit still. The arm rests a moment first.
    const near = await summon(ctx, heard, 'iron_golem', { x: HOME.x + 0.5, z: HOME.z + 3.5 })
    const whole = await near.health()
    await ride(ctx, {}, () => false, 1000)
    stab(client, near.id)
    await ctx.until(async () => await near.health() < whole, 1000)
    const hurt = Math.round((whole - await near.health()) * 100) / 100
    if (hurt !== STAB) ctx.problem(`iron_spear on a horse: a stab did ${hurt} damage, not ${STAB}`)
    await server.ask('kill @e[type=minecraft:iron_golem]')
    await ctx.idle(300)
    // Off it with the button down.
    const look = () => JSON.stringify(client.slots()[36], (_, v) => typeof v === 'bigint' ? String(v) : v)
    const raised = look()
    const charge = hold(ctx, 3000, { clock: true, during: usesIt })
    await ctx.idle(1200)
    await server.order(`ride ${ctx.username} dismount`)
    const still = await charge
    if (!still) ctx.problem('iron_spear: a charge ends with the ride, though the button is down')
    if (!await ctx.until(() => !usesIt(), 1000)) ctx.problem('iron_spear: still used a second after the button was let go, on foot after a ride')
    await ctx.idle(300)
    const down = look()
    await hold(ctx, 60)
    await ctx.idle(1000)
    if (raises && (up() || (protocol >= 477 && down === raised) || look() !== down)) ctx.problem('iron_spear: looks raised after the ride', [raised, down, look()])
  } finally {
    heard.stop()
    await server.ask('kill @e[type=!minecraft:player]')
    await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
    await ctx.idle(300)
  }
}

/** What a game from 1.9 on lacks and gets as a shield in the player's own hands with the pack, the last protocol without it, and the first that gets it so. */
const HELD_UP = [['goat_horn[instrument="minecraft:ponder_goat_horn"]', 758, 107], [contents, 754, 107], ['brush', 761, 477]]

/**
 * A goat horn and a bundle go as a shield in the player's own hands where the game lacks them (`engine/steps/s777_778/hand.calx`). A real one comes before that: it goes up while the horn rests, no cooldown is sent for a shield, and with
 * one in the other hand the click is for that as soon as the horn rests.
 */
async function besideAShield (ctx, start, usesIt, seen) {
  const { server, client, protocol } = ctx
  if (protocol < 107 || protocol > HELD_UP.at(-1)[1] || !ctx.options.packs || !hasPack(protocol)) return
  const up = () => clientStack(protocol, client.slots()[36])?.name === 'shield'
  const off = item => server.order(`item replace entity ${ctx.username} weapon.offhand with minecraft:${item}`)
  const rested = []
  const deaf = listen(client, (name, p) => { if (name === 'set_cooldown') rested.push(p) })
  const problem = (what, detail) => ctx.problem(`${what}: ${detail}`)
  try {
    for (const [item, last] of HELD_UP.filter(([, last, first]) => protocol >= first && protocol <= last)) {
      const what = item.replace(/\[.*/, '')
      await start(item)
      if (!up()) problem(what, `no shield at hand up to ${last}`)
      await off('shield')
      if (!await ctx.until(() => !up(), 1500)) problem(what, 'still a shield beside a real one, which gets no click then')
      await off('air')
      if (!await ctx.until(up, 1500)) problem(what, 'no shield again when the real one is gone')
    }
    if (protocol > HELD_UP[0][1]) return
    await start(HELD_UP[0][0])
    await ctx.give(37, 'shield')
    const [blown, stays] = await hold(ctx, 1200, { during: () => [usesIt(), up()] })
    if (!blown || !stays) problem('goat_horn', `${blown ? 'no shield' : 'nobody sees it used'} while it is blown`)
    if (!await ctx.until(() => !up(), 1000)) problem('goat_horn', 'still held up by a click, though it rests')
    // An item's number, as each game has its own.
    const id = raw => raw.itemId ?? raw.blockId
    const [real, own] = [37, 36].map(slot => id(client.slots()[slot]))
    if (!rested.length || rested.some(p => p.itemID !== own)) problem('goat_horn', `the client hears that ${rested.map(p => p.itemID).join(', ') || 'nothing'} rests, and the horn is ${own}`)
    if (own === real) problem('goat_horn', 'rests as a shield')
    await client.select(1)
    await ctx.idle(200)
    seen.shieldAfterHorn = await hold(ctx, 700, { during: usesIt })
    if (!seen.shieldAfterHorn) problem('shield', 'nobody sees it held up right after a horn was blown')
    await client.select(0)
    if (!await ctx.until(up, 8000)) problem('goat_horn', 'no shield again after it rested')
  } finally { deaf() }
}

/**
 * A brush goes as a shield as well, but it works on a block alone. On one it is held up and in use for as long as the button is down. At nothing nobody sees it used, and while the button stays down there it is no shield, which it is again
 * soon after.
 */
async function brushes (ctx, start, usesIt, seen) {
  const { client, protocol } = ctx
  if (protocol < 477 || protocol > HELD_UP.at(-1)[1] || !ctx.options.packs || !hasPack(protocol)) return
  const up = () => clientStack(protocol, client.slots()[36])?.name === 'shield'
  const ground = at(2, -1, 0)
  const looks = async height => { await client.lookAtPoint({ x: ground.x + 0.5, y: ground.y + height, z: ground.z + 0.5 }); await ctx.idle(200) }
  try {
    await start('brush')
    await looks(1)
    const press = () => { client.press(0, ground); client.press(0) }
    const [brushed, raised] = await hold(ctx, 1200, { press, during: () => [usesIt(), up()] })
    if (!brushed || !raised) ctx.problem(`brush: ${brushed ? 'no shield' : 'nobody sees it used'} on a block`)
    if (!await ctx.until(() => !usesIt(), 1000)) ctx.problem('brush: still used a second after the button was let go')
    await looks(12)
    const [used, stays] = await hold(ctx, 800, { during: () => [usesIt(), up()] })
    if (used || stays) ctx.problem(`brush: ${used ? 'others see it used' : 'still a shield'} while the button is down and nothing is there`)
    if (!await ctx.until(up, 2500)) ctx.problem('brush: no shield again after clicks at nothing')
    seen.brush = brushed && raised
  } finally { await looks(1) }
}

/** How long a crossbow takes to load: 25 ticks. */
const LOADING = 1250

/** A crossbow is loaded once after its time, however long the button is held, shoots at the next click, and is empty then. */
async function crossbow (ctx, start, inTheHand, flying) {
  const { server, client, protocol } = ctx
  const state = async () => {
    const { components } = await inTheHand() ?? { components: {} }
    return {
      loaded: Boolean(components['minecraft:charged_projectiles']?.length),
      shots: components['minecraft:damage'] ?? 0,
      arrows: (await server.inventory())[37]?.count ?? 0
    }
  }
  const seen = {}
  // Whether what the server has after `ms` of the button is `loaded`, `shots` and `arrows`.
  const after = async (label, ms, loaded, shots, arrows) => {
    await hold(ctx, ms)
    await ctx.idle(400)
    const now = seen[label] = await state()
    if (now.loaded !== loaded || now.shots !== shots || now.arrows !== arrows) {
      ctx.problem(`crossbow, ${label}: ${now.loaded ? 'loaded' : 'empty'} with ${now.arrows} arrows left after ${now.shots} shots, not ${loaded ? 'loaded' : 'empty'} with ${arrows} after ${shots}`)
    }
    const shown = clientStack(protocol, client.slots()[37])?.count
    if (shown !== now.arrows) ctx.problem(`crossbow, ${label}: the client shows ${shown} arrows, and the server has ${now.arrows}`)
  }
  const fresh = async () => {
    await start('crossbow')
    await ctx.give(37, 'arrow', 9)
  }
  await fresh()
  await after('held 0.8 s', 800, false, 0, 9)
  await after('held 1.6 s', LOADING + 350, true, 0, 8)
  await after('a click', 60, false, 1, 8)
  if (!await ctx.until(() => flying('arrow'), 1500)) ctx.problem('crossbow: empty after the shot, with no arrow in the air')
  await after('another click', 60, false, 1, 8)
  await fresh()
  await after('a new one held 3 s', 3000, true, 0, 8)
  return seen
}

export default {
  name: 'holding',
  timeoutMs: 150000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const seen = {}
    const eye = await watcher(ctx)
    // The second client stands in front, where an arrow would hit it.
    await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} 90 0`)
    await ctx.idle(300)
    const usesIt = () => uses(eye, client.selfId(), protocol)
    const inTheHand = async () => (await server.inventory())[36]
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
    // Up to 1.16.5 a walking speed below zero is what makes the game zoom (`engine/spyglass.calx`).
    let walks = []
    const deaf = listen(client, (name, p) => { if (name === 'abilities') walks.push(p.walkingSpeed) })
    // The way a game from 1.21.2 to 1.21.10 is told that others hold up what is in the player's main hand: the item says it, or it is a shield. A spear
    // goes as one up to 1.21.3 with the pack (`GUARD` in tools/textures/data.js).
    let heldUp = null
    let hands = []
    const blind = listen(eye.client, (name, p) => {
      if (name !== 'entity_equipment' || p.entityId !== client.selfId()) return
      const hand = p.equipments?.find(e => e.slot === 0)
      if (!hand) return
      const item = clientStack(protocol, hand.item)?.name ?? 'nothing'
      heldUp = item === 'shield' ? 'block' : hand.item.components?.find(c => c.type === 'consumable')?.data.animation ?? null
      hands.push(`${item} ${heldUp}`)
    })
    try {
      // Begins with the button, and is over when it is let go.
      for (const item of ['spyglass', 'goat_horn[instrument="minecraft:ponder_goat_horn"]', 'iron_spear', 'shield']) {
        const what = item.replace(/\[.*/, '')
        await start(item)
        walks = []
        const before = hands.splice(0)
        // A hit wears it while it is held up, which up to 1.13.2 is another stack to the game.
        const wears = async () => {
          if (protocol < 107 || protocol >= 477 || !['iron_spear', 'shield'].includes(item)) return true
          if (!await ctx.until(usesIt, 1500)) return null
          return goesOn(eye, client.selfId(), protocol, async changed => {
            await server.order(`item replace entity ${ctx.username} weapon.mainhand with minecraft:${item}[damage=9]`)
            await ctx.until(changed, 1000)
            await ctx.idle(200)
          })
        }
        const [during, stays] = await Promise.all([hold(ctx, 1500, { during: usesIt }), wears()])
        if (!stays) ctx.problem(`${what}: ${stays === null ? 'others never saw it worn' : 'goes down for others when a hit wears it'}`)
        // Refract tells for a spear up to 1.21.10. A game before 1.21.2 that stands quite still says nothing by itself, so
        // it is asked in every tick (`engine/steps/s773_774/spears.calx`).
        const after = !await ctx.until(() => !usesIt(), 1000)
        seen[what] = during && !after
        if (!during) ctx.problem(`${what}: held for 0.9 s, and nobody sees it used`)
        if (after) ctx.problem(`${what}: still used a second after the button was let go`)
        // A spear is a sword there, which has no way to be used by itself.
        const up = what === 'shield' || (what === 'iron_spear' && protocol < 774)
        if (protocol >= 768 && (heldUp === 'block') !== up) ctx.problem(`${what}: others are ${up ? 'not ' : ''}told to hold it up as a shield is (in the hand before the use: ${before.join(', ') || 'nothing told'}; since: ${hands.join(', ') || 'nothing told'})`)
        const zooms = walks.map(speed => speed < 0).join()
        const expected = what === 'spyglass' && protocol < 755 ? 'true,false' : ''
        if (zooms !== expected) ctx.problem(`${what}: walking speeds ${walks.join(', ') || 'none'} came for the view`)
      }

      await spears(ctx, start, seen)
      await onAMount(ctx, start, usesIt, seen)
      await besideAShield(ctx, start, usesIt, seen)
      await brushes(ctx, start, usesIt, seen)

      await start('trident')
      if (await hold(ctx, 900, { during: () => flying('trident') })) ctx.problem('trident: thrown before the button was let go')
      seen.trident = Boolean(await ctx.until(() => flying('trident'), 1500))
      if (!seen.trident) ctx.problem('trident: not thrown when the button was let go')
      if (await inTheHand()) ctx.problem('trident: still in the hand')

      seen.crossbow = await crossbow(ctx, start, inTheHand, flying)

      // One click empties it by one, and holding by all.
      await start(contents)
      const left = async () => (await inTheHand())?.components['minecraft:bundle_contents']?.length ?? 0
      await hold(ctx, 60)
      await ctx.idle(1000)
      seen.bundle = [await left()]
      if (seen.bundle[0] !== LETTERS.length - 1) ctx.problem(`bundle: ${seen.bundle[0]} of ${LETTERS.length} stacks left after one click, not ${LETTERS.length - 1}`)
      await start(contents)
      await hold(ctx, 1800)
      await ctx.idle(300)
      seen.bundle.push(await left())
      if (seen.bundle[1]) ctx.problem(`bundle: ${seen.bundle[1]} stacks left after holding for 1.8 s`)
      // The first goes at once and the next after half a second. What is left when the button goes up stays.
      await start(contents)
      await hold(ctx, 300)
      await ctx.idle(1200)
      seen.bundle.push(await left())
      if (!seen.bundle[2]) ctx.problem('bundle: went on emptying after the button was let go')

      // Whoever isn't hungry can eat it too, which an old game doesn't know of the mushroom stew it shows.
      await start('suspicious_stew')
      seen.stew = [client.food()]
      for (const [ms, left] of [[60, 'suspicious_stew'], [2100, 'bowl']]) {
        await hold(ctx, ms)
        await ctx.idle(ms < 1000 ? 2000 : 300)
        const now = (await inTheHand())?.name
        seen.stew.push(now)
        if (now !== left) ctx.problem(`suspicious stew: ${now} in the hand after ${ms} ms, not ${left}`)
      }

      const sand = at(2, 0, 0)
      ctx.touch(sand, 'suspicious_sand', 'sand')
      await start('brush')
      await server.order(`setblock ${spot(sand)} minecraft:suspicious_sand{item:{id:"minecraft:diamond",count:1}}`)
      await ctx.until(() => { const b = client.block(sand); return b && !b.air }, 2000)
      // The server brushes what the player looks at: the middle of the top, two blocks to the east.
      await server.order(`tp ${ctx.username} ${HOME.x + 0.5} ${HOME.y} ${HOME.z + 0.5} -90 17.2`)
      await ctx.idle(300)
      // A game up to 1.19.3 is told of each of its strokes, and tells the server of each swing it shows. A newer one knows them itself. With the pack one from 1.14 on holds the brush up, and only hears them.
      const strokes = { heard: 0, seen: 0 }
      const list = load('sound').get(protocol)?.list ?? []
      const silent = listen(client, (name, p) => {
        if (/sand/.test(played(list, name, p, protocol) ?? '')) strokes.heard++
        if (name === 'animation' && p.entityId === client.selfId() && p.animation === 0) { strokes.seen++; swing(client) }
      })
      await hold(ctx, 6500, { press: () => client.use(sand, 1) })
      silent()
      seen.strokes = `${strokes.seen} seen, ${strokes.heard} heard`
      // One every half second, or two of them as one where nothing else comes from the server.
      const [some, none] = [n => n >= 5 && n <= 14, n => n === 0]
      const moves = protocol >= 477 && ctx.options.packs && hasPack(protocol)
      if (!(protocol < 762 && !moves ? some : none)(strokes.seen) || !(protocol < 762 ? some : none)(strokes.heard)) ctx.problem(`brush: of the strokes in 6.5 s the player is told of ${seen.strokes}`)
      seen.brush = await server.hasBlock(sand, 'sand')
      if (!seen.brush) ctx.problem('brush: the sand still hides what is in it after 6.5 s')
      await server.order(`clear ${ctx.username}`)
      await server.ask('kill @e[type=!minecraft:player]')
    } finally { deaf(); blind(); await eye.quit() }
    return seen
  }
}
