// What players do on a mixed evening besides the usual: dig quickly, farm, breed, trade, visit a village of the world and the End, and
// take a pack the server sends while they play. And how to find out whether a game shows what the server has.
import { setTimeout as sleep } from 'node:timers/promises'
import { blockProblem, inventoryDiff } from '../survival/compare.js'
import { entityData } from '../survival/entities.js'
import { chooseTrade } from '../survival/menu.js'
import { ServerView } from '../survival/server.js'
import { roam } from './land.js'
import { END_PORTAL, FLOOR } from './player.js'
import { see, VISITS } from './visits.js'

const spot = p => `${p.x} ${p.y} ${p.z}`
const above = p => ({ ...p, y: p.y + 1 })
const passed = answer => answer.some(l => l.startsWith('Test passed'))

/** Has the server put `item` in the hand, and waits until the player's game knows. */
async function take (player, slot, item) {
  const { client, name } = player
  await player.ask(`item replace entity ${name} hotbar.${slot} with minecraft:${item}`)
  await player.until(() => client.slots()[36 + slot], 2000)
  await sleep(100 + player.rtt)
  await client.select(slot)
}

/** Ten blocks that break at the first click and five that take a moment, one right after the other, as somebody in a hurry digs. */
async function mine (player) {
  const { client, home, ask } = player
  const row = y => [-2, -1, 0, 1, 2].map(dx => ({ x: home.x + dx, y: FLOOR + y, z: home.z + 2 }))
  const fill = (blocks, what) => ask(`fill ${spot(blocks[0])} ${spot(blocks.at(-1))} minecraft:${what}`)
  const [stone, soft] = [row(3), [...row(1), ...row(2)]]
  await fill(stone, 'stone')
  await fill(soft, 'netherrack')
  try {
    if (!await player.until(() => [...stone, ...soft].every(p => client.block(p)?.air === false), 4000)) throw new Error('the wall never came')
    await take(player, 3, 'diamond_pickaxe')
    for (const p of stone) { await client.dig(p, { ms: client.digMs(p) }); await sleep(300) }
    await take(player, 3, 'golden_pickaxe')
    for (const p of soft) { await client.dig(p, { ms: client.digMs(p) }); await sleep(50) }
    if (!await player.until(async () => passed(await empty(player)), 3000 + player.rtt)) throw new Error('some of the wall is still there on the server')
  } finally { await fill([...stone, ...soft].sort((a, b) => a.y - b.y || a.x - b.x), 'air') }
}

/** Tills two beds, sows wheat, has it grow with bone meal and reaps it. */
async function farm (player) {
  const { client, home, ask } = player
  const beds = [-2, -1].map(dx => ({ x: home.x + dx, y: FLOOR, z: home.z - 1 }))
  const shows = (at, what) => player.until(() => what.test(client.block(at)?.name), 3000 + player.rtt)
  for (const bed of beds) await ask(`setblock ${spot(bed)} minecraft:dirt`)
  try {
    await take(player, 3, 'iron_hoe')
    for (const bed of beds) { await shows(bed, /dirt/); await client.use(bed, 1); await sleep(250) }
    for (const bed of beds) if (!await shows(bed, /farmland/)) throw new Error('the hoe made no farmland')
    await take(player, 4, 'wheat_seeds 8')
    for (const bed of beds) { await client.use(bed, 1); await sleep(250) }
    for (const bed of beds) if (!await shows(above(bed), /wheat|crops/)) throw new Error('the seeds never came up')
    await take(player, 5, 'bone_meal 32')
    for (const bed of beds) {
      const ripe = async () => passed(await ask(`execute if block ${spot(above(bed))} minecraft:wheat[age=7]`))
      for (let n = 0; !await ripe(); n++) {
        if (n === 12) throw new Error('the wheat never got ripe')
        await client.use(above(bed), 1)
        await sleep(250 + player.rtt)
      }
    }
    for (const bed of beds) { await client.dig(above(bed), { ms: client.digMs(above(bed)) }); await sleep(250) }
    for (const bed of beds) if (!await player.until(() => client.block(above(bed))?.air, 3000)) throw new Error('the wheat is still there after the harvest')
  } finally {
    for (const bed of beds) { await ask(`setblock ${spot(above(bed))} minecraft:air`); await ask(`setblock ${spot(bed)} minecraft:stone_bricks`) }
  }
}

/** Feeds two cows, and waits for the calf. */
async function breed (player) {
  const { client, home, ask, name } = player
  const pen = `execute positioned ${home.x + 0.5} ${home.y} ${home.z + 3.5}`
  try {
    await take(player, 3, 'wheat 4')
    for (const dx of [-1, 1]) {
      const at = { x: home.x + 0.5 + dx, y: home.y, z: home.z + 3.5 }
      await ask(`summon minecraft:cow ${at.x} ${at.y} ${at.z} {Tags:["${name}"]}`)
      let id = null
      if (!await player.until(() => { id = client.entityAt(at, 0.9, 'cow'); return id != null }, 4000)) throw new Error('the cow was never seen')
      await client.useEntity(id)
      await sleep(300)
    }
    // A calf has no tags.
    if (!await player.until(async () => { await sleep(500); return passed(await ask(`${pen} if entity @e[type=minecraft:cow,tag=,distance=..7]`)) }, 20000)) throw new Error('the cows had no calf')
    if (!await player.until(() => client.entityAt({ x: home.x + 0.5, y: home.y, z: home.z + 3.5 }, 7, 'cow') != null, 2000)) throw new Error('the cows are gone')
  } finally {
    await ask(`kill @e[type=minecraft:cow,tag=${name}]`)
    await ask(`${pen} run kill @e[type=minecraft:cow,tag=,distance=..7]`)
  }
}

/** Buys bread from a villager. */
async function trade (player) {
  const { client, home, ask, name } = player
  const at = { x: home.x + 0.5, y: home.y, z: home.z + 3.5 }
  await take(player, 6, 'emerald 6')
  const server = Object.assign(new ServerView(null, name), { ask })
  const bread = await server.count('bread')
  const emeralds = await server.count('emerald')
  await ask(`summon minecraft:villager ${at.x} ${at.y} ${at.z} {Tags:["${name}"],NoAI:1b,VillagerData:{type:"minecraft:plains",profession:"minecraft:farmer",level:2},Offers:{Recipes:[{buy:{id:"minecraft:emerald",count:1},sell:{id:"minecraft:bread",count:3},maxUses:99,uses:0,rewardExp:0b,xp:0}]}}`)
  try {
    let id = null
    if (!await player.until(() => { id = client.entityAt(at, 1, 'villager'); return id != null }, 4000)) throw new Error('the villager was never seen')
    await client.useEntity(id)
    if (!await player.until(() => client.screen?.trades?.length, 4000)) throw new Error('the villager showed no trades')
    const { screen } = client
    chooseTrade(client, 0)
    if (!await player.until(() => screen.read(2), 3000)) throw new Error('the bread never lay there')
    await client.clickAs(2, 0, 1, screen)
    await sleep(300 + player.rtt)
    await client.closeWindow()
    await sleep(200 + player.rtt)
    const gone = emeralds - await server.count('emerald')
    const got = await server.count('bread') - bread
    if (gone === 0 && got === 0) throw new Error('the villager was never paid')
    if (got !== 3 * gone) {
      // A death drops the emeralds in the window where the player stood, even with keep_inventory.
      let problem = `${gone} emeralds gone, ${got} bread received`
      try {
        const recipe = await entityData(server, `@e[type=minecraft:villager,tag=${name},limit=1]`, 'Offers.Recipes[0]')
        if (recipe) problem += `, ${recipe.uses ?? 0} sales`
        const near = `x=${home.x},y=${home.y},z=${home.z},distance=..5,sort=nearest,limit=1`
        const floor = await entityData(server, `@e[type=minecraft:item,nbt={Item:{id:"minecraft:emerald"}},${near}]`, 'Item.count')
        if (floor) problem += `, found ${floor} emeralds on the ground`
      } catch (e) { problem += `, could not check the sale: ${e.message}` }
      if (player.strict) player.report.items.push({ time: Date.now(), after: 'trade', problem })
      throw new Error(problem)
    }
  } finally {
    client.closeWindow()
    await ask(`kill @e[type=minecraft:villager,tag=${name}]`)
  }
}

/** Walks about in a village the world has made, among its villagers. */
async function village (player) {
  const { x, z } = player.village
  await player.comeDown(() => ({ x, z, within: 40 }))
  await sleep(1000)
  player.report.far += await roam(player.client, player.away(), 20000, player.random)
  await player.goHome()
}

/** Through the portal to the End, a look at it, and home. */
async function end (player) {
  const { client, ask, name } = player
  // The dragon is at home there.
  await ask(`effect give ${name} minecraft:resistance 60 4 true`)
  await player.put(END_PORTAL.x + 0.5, FLOOR + 1, END_PORTAL.z - 2.5)
  await player.until(() => Math.abs(client.position().z - END_PORTAL.z + 2.5) < 1, 5000)
  await sleep(500)
  const before = player.worlds
  // Who walks on over there falls off the platform.
  await client.walkTo(END_PORTAL.x + 0.5, END_PORTAL.z + 0.5, () => player.worlds > before, 4000)
  if (!await player.until(() => player.worlds > before, 15000)) { await player.goHome(); throw new Error('the portal to the End took the player nowhere') }
  await sleep(1000)
  // A platform five blocks wide, with nothing below. Who falls through it was shown no platform. The dragon can throw a player off it,
  // and so does the cloud its fireball leaves, which hits everybody in it once a second. That is the game's own.
  const middle = client.position()
  let last = middle
  for (const till = Date.now() + 11000; Date.now() < till; await sleep(50)) {
    const p = client.position()
    if (middle.y - p.y > 0.5) {
      const cloud = await ask('execute in minecraft:the_end positioned 100 49 0 if entity @e[type=minecraft:area_effect_cloud,distance=..12]')
      if (client.entityAt(last, 20, 'ender_dragon') != null || cloud.some(line => line.includes('Test passed'))) break
      throw new Error(`fell off the platform in the End, ${(last.x - middle.x).toFixed(1)} and ${(last.z - middle.z).toFixed(1)} from where they came, with no dragon near`)
    }
    last = p
  }
  await player.goHome()
  if (player.worlds < before + 2) throw new Error('never told of the way back from the End')
}

/** Another plugin sends a pack while the player plays (`/see pack` of tests/harness/plugins/shown). */
async function pack (player) {
  const { client, offers } = player
  const before = offers.length
  see(client, 'pack')
  if (!await player.until(() => offers.length > before, 5000 + player.rtt)) throw new Error('was offered no pack of the server\'s')
  // Refract may put its own on top once more, or make one of both.
  await sleep(3000)
  if (!await player.until(() => offers.every(o => o.done), 15000)) throw new Error('a pack was never answered')
  const wrong = offers.slice(before).find(o => o.error)
  if (wrong) throw new Error(`the server's pack: ${wrong.error}`)
}

/** A shop sign turns beside a copper golem. The player must see the golem before the first turn and see it move afterwards. */
async function display (player) {
  const { home, name, ask, client } = player
  const at = { x: home.x + 2.5, y: home.y, z: home.z + 2.5 }
  const mob = `@e[tag=g${name},limit=1]`
  const sign = `@e[tag=d${name},limit=1]`
  try {
    await ask(`summon minecraft:copper_golem ${spot(at)} {NoAI:1b,Tags:["g${name}"]}`)
    if (!await player.until(() => client.entityAt(at, 1) != null, 4000)) throw new Error('the golem never appeared')
    await ask(`summon minecraft:block_display ${at.x} ${at.y + 2} ${at.z + 1} {Tags:["d${name}"],block_state:{id:"minecraft:stone"}}`)
    for (const turn of ['0.38f,0f,0.92f', '0.71f,0f,0.71f', '0.92f,0f,0.38f']) {
      await sleep(300)
      await ask(`data merge entity ${sign} {transformation:{left_rotation:[0f,${turn}]}}`)
    }
    await ask(`data merge entity ${mob} {NoAI:0b}`)
    await sleep(4000 + player.rtt)
  } finally {
    await ask(`kill ${sign}`)
    await ask(`kill ${mob}`)
  }
}

export const MORE = { mine, farm, breed, trade, village, end, pack, display, ...VISITS }

/** Whether the room over the player's plot is empty on the server: that much of the sky is. */
const empty = ({ home, ask }) => ask(`execute if blocks ${home.x - 3} ${FLOOR + 1} ${home.z - 1} ${home.x + 3} ${FLOOR + 3} ${home.z + 4} ${home.x - 3} ${FLOOR + 40} ${home.z - 1} all`)

/**
 * The blocks on the player's own plot that their game has and the server doesn't, or the other way round: `{ at, problem }` each. The plot is in front
 * of the chest, and nothing is to stand on it between two things they do. What is still on its way gets a second look.
 */
export async function ghosts (player) {
  const { client, home, ask, protocol } = player
  const plot = []
  for (let y = FLOOR; y <= FLOOR + 3; y++) for (let x = home.x - 3; x <= home.x + 3; x++) for (let z = home.z - 1; z <= home.z + 4; z++) plot.push({ x, y, z })
  const look = async () => {
    const bare = passed(await empty(player))
    const wrong = []
    for (const p of plot) {
      const shown = client.block(p)
      const floor = p.y === FLOOR
      // The floor stays put. A failed dig can leave a block on both sides, so check its kind too.
      if (floor ? ['stone_bricks', 'sea_lantern'].includes(shown?.name) : bare && shown?.air) continue
      const has = async block => passed(await ask(`execute if block ${spot(p)} minecraft:${block}`))
      if ((floor || !bare) && shown && !shown.air && shown.name && await has(shown.name)) continue
      const air = !floor && (bare || await has('air'))
      if (air && shown?.air) continue
      const problem = blockProblem(protocol, air ? 'air' : 'a block', shown) ?? `client shows ${shown.name}, server has another block`
      wrong.push({ at: spot(p), problem })
    }
    return wrong
  }
  await sleep(300 + player.rtt)
  if (!(await look()).length) return []
  await sleep(1500 + player.rtt)
  return look()
}

/** What the player's game has in its slots and on its cursor, and the server has not, or the other way round. */
export async function wrongItems (player) {
  const { client, protocol } = player
  const server = Object.assign(new ServerView(null, player.name), { ask: player.ask })
  const look = async () => {
    const wrong = inventoryDiff(protocol, await server.inventory(), client.slots()).map(d => d.slot === undefined ? d.problem : `slot ${d.slot}: ${d.problem}`)
    if (client.cursor()) wrong.push('the game still holds something on its cursor')
    return wrong
  }
  if (!(await look()).length) return []
  await sleep(1500 + player.rtt)
  return look()
}
