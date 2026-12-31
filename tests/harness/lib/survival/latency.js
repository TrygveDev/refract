// A relay that holds every byte back for half of `rtt` in each direction, to play as a client with
// that ping. Order is kept; nothing is read or changed. With `jitter` each piece takes up to so many
// milliseconds more there and back, another number each time, and holds up what comes after it.
import net from 'node:net'

/** Listens on `port` for one server at `target`. Returns `{ port, close() }`. */
export async function slowRelay ({ port, target, rtt, jitter = 0, random = Math.random }) {
  const sockets = new Set()
  const pass = (from, to) => {
    // A timer may fire a little early, so each write also waits for the one before it.
    let last = Promise.resolve()
    const later = fn => {
      const due = new Promise(resolve => setTimeout(resolve, (rtt + random() * jitter) / 2))
      last = Promise.all([last, due]).then(() => { if (!to.destroyed) fn() })
    }
    from.on('data', data => later(() => to.write(data)))
    from.on('end', () => later(() => to.end()))
    from.on('error', () => to.destroy())
  }
  const server = net.createServer(near => {
    const far = net.connect({ host: '127.0.0.1', port: target, noDelay: true })
    near.setNoDelay(true)
    for (const s of [near, far]) {
      sockets.add(s)
      s.on('close', () => sockets.delete(s))
    }
    pass(near, far)
    pass(far, near)
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
  return {
    port: server.address().port,
    close: () => new Promise(resolve => {
      for (const s of sockets) s.destroy()
      server.close(resolve)
    })
  }
}
