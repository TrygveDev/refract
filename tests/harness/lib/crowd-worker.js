// One process with a part of a crowd (bin/crowd.js). Its players join, get their world and stand there. They keep no world of their own, so
// that a machine holds hundreds of them.
import mc from 'minecraft-protocol'
import { clientLibrary } from './versions.js'

const clients = new Set()

function join ({ name, protocol, port }) {
  const { version, announce } = clientLibrary(protocol)
  const options = { host: '127.0.0.1', port, version, username: name, auth: 'offline', hideErrors: true, checkTimeoutInterval: 120000 }
  const client = mc.createClient(options)
  options.protocolVersion = announce
  clients.add(client)
  let [stood, told] = [false, false]
  const gone = why => { clients.delete(client); if (!told) { told = true; process.send({ gone: name, stood, why }) } }
  const send = (packet, data) => { try { client.write(packet, data) } catch {} }
  client.on('position', at => {
    if (at.teleportId !== undefined) send('teleport_confirm', { teleportId: at.teleportId })
    if (!stood) { stood = true; process.send({ stood: name }) }
  })
  client.on('chunk_batch_finished', () => send('chunk_batch_received', { chunksPerTick: 20 }))
  client.on('kick_disconnect', p => gone(JSON.stringify(p.reason).slice(0, 200)))
  client.on('disconnect', p => gone(JSON.stringify(p.reason).slice(0, 200)))
  client.on('error', e => { if (!stood) gone(e.message) })
  client.on('end', reason => gone(String(reason)))
}

process.on('uncaughtException', e => process.send({ stray: String(e.stack).slice(0, 400) }))
process.on('message', m => {
  if (m.join) join(m.join)
  if (m.over) { for (const client of clients) client.end('over'); setTimeout(() => process.exit(0), 2000) }
})
