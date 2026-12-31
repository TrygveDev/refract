// The door the client knocks on. It passes every byte on as it came, and does two things a direct
// connection cannot: it lets the client in only once `open` resolves, and it can make each way
// some milliseconds late, like a player who is not in the same building, and the way to the client slow.
//
// The first matters from 1.14 to 1.19.4. Told to join at start, those clients connect while their
// textures and models are still loading. On a slow machine the world arrives first and the client
// crashes in its own renderer, on Mojang's own server as well. Once open it stays open: only the first
// connection waits.
//
// The game also fetches the server's resource packs here, on connections of their own: `packs` lists
// them, or adds them to the list it is given. All of a slow line's connections share it, and those of another gate that is given its `road`. With `losePacks` they aren't there, and those of which
// `breaks` says so by their name break off on the way. Refract reads a pack in parts, and the game asks for all of it, so a request for a part isn't the game's.

import net from 'node:net'

const PACK = /^GET \/([0-9a-f]{40}\.zip) (?![^]*\r\nrange:)/i

/** Sends what `from` says to `to`, `ms` late, in order. */
function carry (from, to, ms) {
  if (!ms) { from.pipe(to); return }
  from.on('data', (chunk) => setTimeout(() => { if (!to.destroyed) to.write(chunk) }, ms))
  from.on('end', () => setTimeout(() => to.end(), ms))
}

/** How much of a pack comes before its download breaks off, in bytes. */
const BREAKS_AT = 100000

/**
 * What `from` says to `to`, until the line is gone in the middle of a pack. It breaks as a line does: if the sender hangs up politely, 1.8.9
 * takes what it has for the whole pack and says so (run 52380839803).
 */
function breakOff (from, to) {
  let passed = 0
  from.on('data', (chunk) => {
    if (passed >= BREAKS_AT) return
    passed += chunk.length
    to.write(chunk)
    if (passed < BREAKS_AT) return
    to.resetAndDestroy()
    from.destroy()
  })
}

/** How much a slow line takes before the sender has to wait, in bytes. */
const LINE = 65536

/** The same over a line that carries `mbit` million bits a second: what comes behind a large packet waits for it. `road.free` is when it can take more. Gives how much is on its way. */
function trickle (from, to, ms, mbit, road) {
  let waiting = 0
  // Timers of different lengths may ring in another order than they should.
  const line = []
  const send = (part) => {
    road.free = Math.max(road.free, performance.now()) + part.length * 8 / (mbit * 1000)
    line.push(part)
    setTimeout(() => {
      const next = line.shift()
      waiting -= next.length
      if (waiting <= LINE) from.resume()
      if (to.destroyed) return
      if (next.length) to.write(next)
      else to.end()
    }, road.free - performance.now() + ms)
  }
  from.on('data', (all) => {
    waiting += all.length
    if (waiting > LINE) from.pause()
    for (let at = 0; at < all.length; at += 1460) send(all.subarray(at, at + 1460))
  })
  from.on('end', () => send(Buffer.alloc(0)))
  return () => line.length
}

/** `100` or `100/10`: how many milliseconds late each way is, and how many Mbit/s the way to the client takes. */
export function lineOf (text) {
  const m = /^(\d+)(?:\/(\d+))?$/.exec(String(text).trim())
  if (!m) throw new Error(`--latency is milliseconds, or milliseconds/Mbit a second, not ${text}`)
  return { latencyMs: Number(m[1]), mbit: Number(m[2] ?? 0) }
}

export async function startGate ({ hold = 0, port, to, latencyMs = 0, mbit = 0, open = async () => {}, losePacks = false, breaks = null, packs = [], road = { free: 0 } }) {
  const sockets = new Set()
  // Every game that knocked, and every pack it fetched, in order.
  const lines = []
  let opened
  const gate = net.createServer(async (client) => {
    sockets.add(client)
    const line = { at: new Date(), client, server: null }
    lines.push(line)
    client.setNoDelay(true)
    client.on('error', () => client.destroy())
    client.pause()
    await (opened ??= open())
    if (client.destroyed) return
    line.open = Date.now()
    let broken = false
    if (losePacks || breaks) {
      // Paused in the event itself: what came while the door was shut follows in the same breath.
      const first = await new Promise((resolve) => {
        client.once('data', (bytes) => { client.pause(); resolve(bytes) })
        client.once('close', () => resolve(null))
        client.resume()
      })
      if (!first) return
      const asked = PACK.exec(first.toString('latin1'))
      if (asked && losePacks) {
        packs.push(asked[1])
        client.end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
        return
      }
      broken = Boolean(asked && breaks(asked[1]))
      client.unshift(first)
    }
    const server = line.server = net.connect({ host: '127.0.0.1', port: to })
    sockets.add(server)
    server.setNoDelay(true)
    server.on('error', () => client.destroy())
    client.on('close', () => server.destroy())
    client.once('data', (first) => {
      const asked = PACK.exec(first.toString('latin1'))
      if (asked) packs.push(asked[1])
    })
    let last = Date.now()
    const clock = () => new Date().toISOString().slice(11, 23)
    client.on("data", () => { const now = Date.now(); if (now - last > 8000) console.log(`${clock()} quiet: the game said nothing for ${((now - last) / 1000).toFixed(1)} s`); last = now })
    server.on("close", () => console.log(`${clock()} quiet: the server hung up ${((Date.now() - last) / 1000).toFixed(1)} s after the game last said something`))
    // After the game's word about a pack nothing goes to it for so long, and then all that waits at once.
    let held
    client.on("data", (b) => {
      const text = b.toString("latin1")
      if (!hold || text.startsWith("GET ") || !/[0-9a-f]{40}/.test(text)) return
      console.log(`${clock()} quiet: the gate holds what comes for the game for ${hold} ms`)
      server.pause()
      clearTimeout(held)
      held = setTimeout(() => server.resume(), hold)
    })
    carry(client, server, latencyMs)
    const left = broken ? breakOff(server, client) : mbit ? trickle(server, client, latencyMs, mbit, road) : carry(server, client, latencyMs)
    // A game that reads slowly hasn't had everything yet when the server hangs up.
    const over = () => !client.destroyed && (left?.() || client.writableLength) ? setTimeout(over, 20) : client.destroy()
    server.on('close', () => setTimeout(over, latencyMs))
    client.resume()
  })
  await new Promise((resolve, reject) => { gate.once('error', reject); gate.listen(port, '127.0.0.1', resolve) })
  return {
    port: gate.address().port,
    packs,
    road,
    /** From now on those downloads break off of which `says` says so by their name. */
    breaksOff (says) { breaks = says },
    /** The connections since `from`, a line of text for each: what came from the game and from the server, and whether they are still there. */
    told: (from = 0) => lines.filter(l => l.at >= from).map(({ at, client, server }) =>
      `${at.toISOString()}: ${client.bytesRead} bytes from the game, which ${client.destroyed ? 'is gone' : 'is there'}, and ${server ? `${server.bytesRead} from the server, which ${server.destroyed ? 'is gone' : 'is there'}` : 'the server was not asked yet'}`),
    /** Whether the last game that came since `from` has stood at the open door for `ms` and hasn't said a word. */
    silent (from, ms) {
      const last = lines.filter(l => l.at >= from).at(-1)
      return Boolean(last?.open) && Date.now() - last.open >= ms && !last.client.destroyed && !last.client.bytesRead
    },
    /** Hangs up on everybody. One who still waits at the door is not let in afterwards, however late their leaving shows. */
    hangUp: () => { for (const s of sockets) s.destroy() },
    stop: () => new Promise((resolve) => { for (const s of sockets) s.destroy(); gate.close(resolve) })
  }
}
