// How often a server makes the same chunk again: of each chunk a player's game got, whether another player of the same version had just
// got the very same bytes. Refract translates it for each of them.
import { createHash } from 'node:crypto'
import { loadVersion } from '../versions.js'

const idOf = protocol => {
  const { mappings } = loadVersion(protocol).protocolJson.play.toClient.types.packet[1][0].type[1]
  return Number(Object.keys(mappings).find(k => mappings[k] === 'map_chunk'))
}

/** Notes in `into` each chunk the game of `client` (`lib/survival`) gets from now on: `[when, x, z, the sum of its bytes, how many]`. */
export function noteChunks (client, protocol, into) {
  const id = idOf(protocol)
  // The number of every version's chunk packet is a single byte, and behind it come the chunk's x and z.
  const note = payload => {
    if (payload[0] !== id) return
    into.push([Date.now(), payload.readInt32BE(1), payload.readInt32BE(5), createHash('md5').update(payload).digest('base64url').slice(0, 12), payload.length])
  }
  if (client.wire) {
    client.wire.on('raw', (payload, { state }) => { if (state === 'play') note(payload) })
    return
  }
  const { keep } = client.client
  client.client.keep = (state, payload) => { keep?.(state, payload); if (state === 'play') note(payload) }
}

const MB = 1048576
/** For how long a chunk that was made is of use, in seconds, and in how much memory, in MiB. */
const WITHIN = [1, 10, 60, 600]
const KEPT = [4, 16, 64]

/**
 * What `[{ name, protocol, chunks }, ...]` got, chunk by chunk in the order they came: how many, their MiB, and how many of them somebody of
 * the same version had been sent before with the same bytes: at any time, `within` so many seconds, only the player themselves (`own`), and
 * if only the last so many MiB were `kept`, for all versions together.
 */
export function sameChunks (people) {
  const all = people.flatMap(({ name, protocol, chunks }) => chunks.map(([at, x, z, sum, bytes]) => ({ at, key: `${protocol} ${x} ${z} ${sum}`, bytes, name }))).sort((a, b) => a.at - b.at)
  const told = { chunks: all.length, mb: 0, again: 0, own: 0, within: Object.fromEntries(WITHIN.map(s => [s, 0])), kept: Object.fromEntries(KEPT.map(mb => [mb, 0])) }
  const last = new Map()
  const caches = KEPT.map(mb => ({ mb, room: mb * MB, has: new Map() }))
  for (const { at, key, bytes, name } of all) {
    told.mb += bytes / MB
    const before = last.get(key)
    if (before) {
      told.again++
      if (before.names.size === 1 && before.names.has(name)) told.own++
      for (const s of WITHIN) if (at - before.at <= s * 1000) told.within[s]++
    }
    last.set(key, { at, names: (before?.names ?? new Set()).add(name) })
    for (const c of caches) {
      if (c.has.has(key)) { told.kept[c.mb]++; c.has.delete(key) } else c.room -= bytes
      c.has.set(key, bytes)
      for (const [old, size] of c.has) { if (c.room >= 0) break; c.has.delete(old); c.room += size }
    }
  }
  told.mb = Math.round(told.mb)
  return told
}

/** The same in lines for people. */
export function toldChunks (s) {
  if (!s.chunks) return ['no chunk came to anybody']
  const share = n => `${(100 * n / s.chunks).toFixed(0)} %`
  return [
    `${s.chunks} chunks of ${s.mb} MiB went to the players' games. Of these somebody of the same version had got the very same bytes before: ${share(s.again)}, and ${share(s.own)} only the player themselves`,
    `  within ${Object.entries(s.within).map(([sec, n]) => `${sec} s ${share(n)}`).join(', ')}; with the last ${Object.entries(s.kept).map(([mb, n]) => `${mb} MiB kept ${share(n)}`).join(', ')}`
  ]
}
