// The resource packs Refract offers, as a player who says yes to them meets them.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from '../paths.js'

/** What the plugin logs once its packs are made and players are offered them. */
export const READY = /Newer textures are ready/
// The plugin starts over at its second look for work that stands still, 35 s apart.
export const READY_WITHIN = 240000

/** Turns the packs on for every version that has one. */
export const PACKS_ON = 'newer_textures = true\nnewer_textures_1_8 = true\n'
/** Turns them off. A bot that joins again once they are made would be asked, and the world waits for its answer. */
export const PACKS_OFF = 'newer_textures = false\n'

// Five times as fast as a server is. With more, a step of the plugin, which takes up to 2 ms, might not find the room it needs in a tick (docs/dev/LEGACY_TEXTURES.md, "In small steps").
const [HURRIED, USUAL] = [100, 20]

/**
 * Lets a server that has just started tick faster until `made()`, which waits for its packs, and gives back what that does. The plugin makes them in some 600 steps
 * and takes one a tick, so at 20 ticks a second every machine takes 30 s for it, with next to nothing to do. They are the same packs. How a server makes them at
 * its own pace, and what can go wrong meanwhile, is for `textures.js`.
 */
export async function hurried (command, made) {
  command(`tick rate ${HURRIED}`)
  try {
    return await made()
  } finally {
    command(`tick rate ${USUAL}`)
  }
}

/** Waits until the plugin on `backend` has made its packs, before anybody plays there. */
export async function packsMade ({ command, proc }) {
  await hurried(command, async () => {
    for (const by = Date.now() + READY_WITHIN; !proc.lines.some(l => READY.test(l)); await new Promise(resolve => setTimeout(resolve, 50))) if (Date.now() > by || !proc.alive()) throw new Error('the plugin made no packs')
  })
}

/** Whether Refract makes a pack for this version. */
export function hasPack (protocol) {
  const { packs } = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json')))
  return packs.some(p => p.protocols.includes(protocol))
}

/**
 * Answers every offer the way the game does when the player says yes: accepted, the download, and
 * loaded or failed. Call it right after `connect`, before that has been waited for. Returns the
 * offers, each with its `url`, and once it is answered `done`, with `loaded` or an `error`.
 * With `no` the player says no, and with `after` it takes them so many milliseconds to say anything.
 */
export function takePacks (client, { no = false, after = 0 } = {}) {
  const offers = []
  const modern = client.protocol > 775
  const reply = (offer, result) => {
    const answer = { hash: offer.hash, uuid: offer.uuid, result }
    if (modern) client.client.send('resource_pack_receive', answer)
    else client.wire.write('resource_pack_receive', answer)
  }
  const take = async offer => {
    const row = { url: offer.url }
    offers.push(row)
    try {
      if (after) await new Promise(resolve => setTimeout(resolve, after))
      reply(offer, no ? 1 : 3)
      if (no) {
        row.done = true
        return
      }
      const response = await fetch(offer.url)
      const sha1 = crypto.createHash('sha1').update(Buffer.from(await response.arrayBuffer())).digest('hex')
      // One without a sum is taken as it is, as another plugin on the server may offer one.
      const good = response.status === 200 && (!offer.hash || sha1 === offer.hash)
      if (good) row.loaded = true
      else row.error = `the download gave ${response.status} and ${sha1}, not ${offer.hash}`
      reply(offer, good ? 0 : 2)
    } catch (e) {
      row.error = e.message
    }
    row.done = true
  }
  if (modern) {
    const observe = client.observe
    client.observe = function (name, p) {
      if (name === 'add_resource_pack') take(p)
      return observe.call(this, name, p)
    }
  } else client.wire.on(client.protocol < 765 ? 'resource_pack_send' : 'add_resource_pack', take)
  return offers
}
