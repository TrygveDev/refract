// A night in bed, a ride and the windows a player meets around the village.
import { setTimeout as sleep } from 'node:timers/promises'
import { layout, screenFaults } from '../survival/containers.js'
import { entityData } from '../survival/entities.js'
import { Mounts } from '../survival/mount.js'
import { action, Mirror } from '../survival/player.js'

const spot = p => `${p.x} ${p.y} ${p.z}`
const before = ({ home }) => ({ ...home, z: home.z + 2 })
const put = (player, pos, block) => player.ask(`setblock ${spot(pos)} minecraft:${block}`)
const problem = what => { throw new Error(what) }

/** The player's command to the plugin shown. */
export function see (client, what) {
  if (client.bot) client.bot.chat(`/see ${what}`)
  else client.send('chat_command', { command: `see ${what}` })
}

/** The merchant has trade, the horse has ride, and the other windows come in turn, a few per visit. */
export const WINDOWS = {
  generic_9x1: null, generic_9x2: null, generic_9x3: 'copper_chest', generic_9x4: null, generic_9x5: null, generic_9x6: 'chest[facing=south,type=right]',
  generic_3x3: 'dispenser', crafter_3x3: 'crafter', jukebox: 'chest', anvil: 'anvil', beacon: 'beacon', blast_furnace: 'blast_furnace',
  brewing_stand: 'brewing_stand', crafting: 'crafting_table', enchantment: 'enchanting_table', furnace: 'furnace', grindstone: 'grindstone', hopper: 'hopper',
  lectern: 'lectern[facing=south,has_book=true]{Book:{id:"minecraft:written_book",count:1,components:{"minecraft:written_book_content":{title:{raw:"Tale"},author:"Someone",pages:[{raw:"one"}]}}}}',
  loom: 'loom', shulker_box: 'shulker_box', smithing: 'smithing_table', smoker: 'smoker', cartography_table: 'cartography_table', stonecutter: 'stonecutter'
}

async function opened (player, menu, open) {
  const { client, protocol, report, rtt } = player
  const { kind } = layout({ protocol, options: { packs: player.packs && !player.refuses } }, menu)
  const { opened } = client.screens
  const books = client.read.length
  try {
    await open()
    // Up to 1.13.2 a book in the hand stands in for the lectern.
    const ready = () => kind ? client.screens.opened > opened && client.screen?.filled : client.read.length > books
    if (!await player.until(ready, 4000 + rtt)) throw new Error(`${menu} never opened with its contents`)
    screenFaults({ client, problem }, menu)
    const shown = client.screen?.kind ?? null
    if (shown !== kind) throw new Error(`${menu} opened as ${shown}, expected ${kind}`)
    const windows = report.windows ??= {}
    windows[menu] = (windows[menu] ?? 0) + 1
  } finally {
    client.closeWindow()
    await sleep(200 + rtt)
  }
}

async function windows (player) {
  const { client, rtt } = player
  const pos = before(player)
  const beside = { ...pos, x: pos.x + 1 }
  const top = { ...pos, y: pos.y + 1 }
  const menus = Object.keys(WINDOWS)
  player.nextMenu ??= player.n
  await client.select(2)
  for (let i = 0; i < 4; i++) {
    const menu = menus[player.nextMenu++ % menus.length]
    const block = WINDOWS[menu]
    if (!block) {
      await opened(player, menu, () => see(client, menu))
      continue
    }
    const at = menu === 'jukebox' ? top : pos
    try {
      if (menu === 'generic_9x6') await put(player, beside, 'chest[facing=south,type=left]')
      if (at === top) await put(player, pos, 'jukebox')
      await put(player, at, block)
      if (!await player.until(() => client.block(at)?.air === false, 3000 + rtt)) throw new Error(`${block} never appeared`)
      await opened(player, menu, () => client.use(at))
    } finally {
      if (at === top) await put(player, top, 'air')
      await put(player, pos, 'air')
      if (menu === 'generic_9x6') await put(player, beside, 'air')
    }
  }
}

async function bed (player) {
  const { client, protocol, ask, name } = player
  const mine = new Mirror(client)
  const foot = before(player)
  const head = { ...foot, z: foot.z + 1 }
  const lies = () => protocol <= 404 ? mine.inBed : mine.data.get(6) === 2
  try {
    await ask('time set midnight')
    await put(player, foot, 'red_bed[facing=south,part=foot]')
    await put(player, head, 'red_bed[facing=south,part=head]')
    if (!await player.until(() => client.block(head)?.air === false, 3000)) throw new Error('the bed never appeared')
    await client.select(2)
    await client.place(foot, 1)
    if (!await player.until(lies, 3000)) throw new Error('the player never lay down')
    await sleep(500)
    if (lies()) action(client, 'stop_sleeping')
    if (!await player.until(() => !lies(), 3000)) throw new Error('the player never woke up')
  } finally {
    mine.stop()
    await put(player, foot, 'air')
    await put(player, head, 'air')
    await ask(`spawnpoint ${name} ${spot(player.home)}`)
    await player.goHome()
  }
}

async function ride (player) {
  const { client, protocol, name, ask, home } = player
  const mounts = new Mounts({ client, protocol, idle: sleep })
  const horse = `@e[tag=h${name},limit=1]`
  const at = { x: home.x + 0.5, y: home.y, z: home.z + 2.5 }
  try {
    await ask(`summon minecraft:horse ${spot(at)} {Tags:["h${name}"],Tame:1b,Silent:1b,equipment:{saddle:{id:"minecraft:saddle",count:1}}}`)
    let id
    if (!await player.until(() => (id = client.entityAt(at, 2, 'horse')) != null, 4000)) throw new Error('the horse never appeared')
    await client.select(2)
    await client.useEntity(id)
    if (!await player.until(() => mounts.riding === id, 3000)) throw new Error('the player never got on the horse')
    await opened(player, 'horse', () => action(client, 'open_inventory'))
    const where = async () => (await entityData({ ask }, horse, 'Pos'))?.[2]
    const from = await where()
    await mounts.drive(id, { forward: true }, { ticks: 9, rest: 6 })
    if (!await player.until(async () => (await where()) > from + 0.5, 2000)) throw new Error('the horse stood still')
  } finally {
    mounts.stop()
    await ask(`ride ${name} dismount`)
    await ask(`kill ${horse}`)
    await player.goHome()
  }
}

export const VISITS = { windows, bed, ride }
