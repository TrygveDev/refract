// A loopback peer for the client, independent of the Calcite integration run.
import assert from 'node:assert/strict'
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import net from 'node:net'
import test from 'node:test'
import { portsFor } from '../tests/harness/lib/ports.js'
import { clientLibrary, PROTOCOLS } from '../tests/harness/lib/versions.js'
import { startLegacySession } from './legacy-session.mjs'
import { olderSessionClient } from './older-client.mjs'

const require = createRequire(new URL('../tests/harness/package.json', import.meta.url))
const { Client } = require('minecraft-protocol')
const dependency = createRequire(require.resolve('minecraft-protocol'))
const NodeRSA = dependency('node-rsa')
const yggdrasil = dependency('yggdrasil')
const ports = process.env.REFRACT_PORT_SLOT ? portsFor(process.env.REFRACT_PORT_SLOT).spare : []

async function peer (socket, protocol, attempt, keys, scenario) {
  const server = new Client(true, clientLibrary(protocol).version)
  server.on('set_protocol', packet => {
    assert.equal(packet.protocolVersion, protocol)
    assert.equal(packet.nextState, 2)
    server.state = 'login'
  })
  server.setSocket(socket)
  const [start] = await once(server, 'login_start')
  assert.equal(start.username, attempt.name)
  assert.notEqual(start.playerUUID, attempt.uuid)
  const refusal = { reason: '{"translate":"multiplayer.disconnect.unverified_username"}' }
  if (scenario === 'plaintext') return server.write('disconnect', refusal)

  const verifyToken = randomBytes(4)
  const publicKey = keys.publicKey.export({ type: 'spki', format: 'der' })
  server.write('encryption_begin', { publicKey, serverId: '', verifyToken, shouldAuthenticate: true })
  const [response] = await once(server, 'encryption_begin')
  const token = [759, 760].includes(protocol) ? response.crypto.verifyToken : response.verifyToken
  assert.ok(keys.privateKey.decrypt(token).equals(verifyToken), 'wrong challenge response')
  const secret = keys.privateKey.decrypt(response.sharedSecret)
  server.setEncryption(secret)
  const result = yggdrasil.server({ host: attempt.origin }).hasJoined(attempt.name, '', secret, publicKey)
  if (scenario === 'deny') {
    await assert.rejects(result)
    return server.write('disconnect', refusal)
  }
  const profile = await result
  assert.equal(profile.id, attempt.profile)
  server.write('compress', { threshold: 256 })
  server.compressionThreshold = 256
  server.write('success', {
    username: attempt.name, uuid: scenario === 'wrong-uuid' ? start.playerUUID : attempt.uuid, properties: []
  })
  if (scenario === 'wrong-uuid') return
  // A 1.8 overworld with the player standing on one stone block in section 0.
  assert.equal(protocol, 47)
  server.state = 'play'
  server.write('login', {
    entityId: 4, gameMode: 0, dimension: 0, difficulty: 0,
    maxPlayers: 10, levelType: 'flat', reducedDebugInfo: false
  })
  server.write('position', { x: 0.5, y: 1, z: 0.5, yaw: 0, pitch: 0, flags: 0 })
  server.write('update_health', { health: 20, food: 20, foodSaturation: 5 })
  if (scenario === 'no-chunks') return
  const chunkData = Buffer.alloc(8192 + 2048 + 2048 + 256)
  chunkData.writeUInt16LE(1 << 4)
  server.write('map_chunk', { x: 0, z: 0, groundUp: true, bitMap: 1, chunkData })
  const [chat] = await once(server, 'chat')
  assert.match(chat.message, /^probe-/)
  server.write('chat', { message: JSON.stringify({ text: `<${attempt.name}> ${chat.message}` }), position: 0 })
  await once(server, 'end')
}

test('direct encrypted challenges use each release handshake and require a verified session', async t => {
  const mock = await startLegacySession(ports[0] ?? 0)
  t.after(() => mock.close())
  const server = net.createServer()
  server.listen(ports[2] ?? 0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const keys = {
    publicKey: pair.publicKey,
    privateKey: new NodeRSA(pair.privateKey.export({ type: 'pkcs1', format: 'pem' }), 'pkcs1', {
      environment: 'browser', encryptionScheme: 'pkcs1'
    })
  }
  async function exchange (protocol, scenario, error) {
    const attempt = mock.begin('Probe' + protocol, scenario === 'deny')
    const serving = once(server, 'connection').then(async ([socket]) => {
      try { await peer(socket, protocol, attempt, keys, scenario) } finally { socket.end() }
    })
    const client = olderSessionClient(protocol, server.address().port, attempt, 5000)
    const [, evidence] = await Promise.all([serving, error ? assert.rejects(client, error) : client])
    assert.equal(attempt.matches(), scenario !== 'plaintext')
    if (!error) {
      const allowed = scenario === 'allow'
      assert.deepEqual(evidence, { announced: protocol, exact: true, identity: allowed, chunks: allowed ? 1 : 0, played: allowed, refused: !allowed })
    }
  }
  await exchange(47, 'plaintext', /login ended before encryption/)
  await exchange(775, 'wrong-uuid', /wrong session identity/)
  await exchange(47, 'no-chunks', /unexpected end in play/)
  await exchange(47, 'allow')
  for (const protocol of PROTOCOLS.filter(p => p <= 775)) await exchange(protocol, 'deny')
})
