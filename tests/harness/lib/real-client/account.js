// A server in online mode with Mojang's own client on it, without an account: a login service of our own knows the one
// made-up player, as Mojang's does a real one. The client and the server ask it because they are started with its
// address, which both have a setting for. Nothing goes to Mojang, and the keys are made for the run.

import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import http from 'node:http'
import { createRequire } from 'node:module'
import { chatKeyService } from '../chat-keys.js'
import { clientLibrary, toProtocol } from '../versions.js'
import { expect } from './player.js'

const { createClient } = createRequire(import.meta.url)('minecraft-protocol')

/** The newest version whose chat 26.4.1 can't check, 1.19.2: what the game signs there, it signs in another way. */
const UNSIGNED = 760

/** Older games have Mojang's address written into them, and newer ones ignore the settings for it. */
export const takesAccount = (version) => /^1\./.test(version) && toProtocol(version) >= 754

/**
 * Whether a chat key that our service signs is taken. 1.19.3 and 1.19.4 look at the keys of everyone in the player list, their own
 * too, with Mojang's key, which is in their files, and leave when it doesn't fit. Velocity does the same with the key that 1.19 to
 * 1.19.2 log in with, and refuses them. 1.20 and newer ask the service which key to look with.
 */
export const takesChatKey = (version, { behindVelocity = false } = {}) => {
  const protocol = toProtocol(version)
  return protocol < (behindVelocity ? 759 : 761) || protocol > 762
}

const json = (res, body) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body))
/** A key as the game reads one. */
const pem = (key, type, name) => `-----BEGIN RSA ${name} KEY-----\n${key.export({ type, format: 'der' }).toString('base64').replace(/.{1,76}/g, '$&\n')}-----END RSA ${name} KEY-----\n`

/**
 * The service for the player `name`, on `port`, or on a free one with 0. `client` is what the game is started with and `server` what Calcite is.
 * `asked` has the paths they asked for, without what was in the questions. Without `chatKey` the player gets none. `another` adds a player
 * who is no game of Mojang's. They get no chat key but with `certify`, by their UUID.
 */
export async function startAccount (port, name, { chatKey = true } = {}) {
  const players = []
  const another = (name) => {
    const uuid = randomUUID()
    const player = { name, uuid, id: uuid.replaceAll('-', ''), token: randomUUID(), joining: null }
    players.push(player)
    return player
  }
  const { uuid, id, token } = another(name)
  const keys = chatKeyService()
  const asked = []
  let origin
  const profile = ({ id, name }) => ({ id, name, properties: [] })
  const allowed = { enabled: true }
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    let body = ''
    for await (const part of req) if ((body += part).length > 65536) return req.destroy()
    const named = players.find(p => url.pathname.includes(p.id) || url.pathname.includes(p.uuid))
    const what = `${req.method} ${named ? url.pathname.replace(named.id, '<id>').replace(named.uuid, '<id>') : url.pathname}`
    asked.push(what)
    switch (what) {
      case 'POST /session/minecraft/join': {
        const { accessToken, selectedProfile, serverId } = JSON.parse(body)
        const player = players.find(p => p.token === accessToken && p.id === String(selectedProfile).replaceAll('-', ''))
        if (!player) return res.writeHead(403).end()
        player.joining = serverId
        return res.writeHead(204).end()
      }
      case 'GET /session/minecraft/hasJoined': {
        const player = players.find(p => p.joining && p.name === url.searchParams.get('username') && p.joining === url.searchParams.get('serverId'))
        if (!player) return res.writeHead(204).end()
        player.joining = null
        return json(res, profile(player))
      }
      case 'GET /session/minecraft/profile/<id>': return json(res, profile(named))
      case 'GET /player/attributes':
        return json(res, { privileges: { onlineChat: allowed, multiplayerServer: allowed, multiplayerRealms: allowed, telemetry: { enabled: false } }, profanityFilterPreferences: { profanityFilterOn: false } })
      case 'GET /privileges': return json(res, { privileges: { onlineChat: allowed, multiplayerServer: allowed, multiplayerRealms: allowed } })
      case 'GET /privacy/blocklist': return json(res, { blockedProfiles: [] })
      case 'POST /player/certificates': {
        if (!chatKey) return res.writeHead(404).end()
        const k = keys.certify(uuid)
        return json(res, {
          keyPair: { privateKey: pem(k.private, 'pkcs8', 'PRIVATE'), publicKey: pem(k.public, 'spki', 'PUBLIC') },
          publicKeySignature: k.signature.toString('base64'),
          publicKeySignatureV2: k.signatureV2.toString('base64'),
          expiresAt: k.expiresOn.toISOString(),
          refreshedAfter: new Date(k.expiresOn.getTime() - 600000).toISOString()
        })
      }
      case 'GET /publickeys':
      case 'GET /keys': return json(res, { profilePropertyKeys: [], playerCertificateKeys: [{ publicKey: keys.publicKey }] })
      // Calcite asks here where to find the rest.
      case 'GET /discovery':
        return json(res, {
          environment: 'test',
          discovery: {
            session: { endpoints: { verify: { uri: `${origin}/session/minecraft/hasJoined` } } },
            authentication: { endpoints: { getPublicKeys: { uri: `${origin}/keys`, validUris: [] } } },
            player: null
          }
        })
      default: return res.writeHead(404).end()
    }
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  origin = `http://127.0.0.1:${server.address().port}`
  return {
    asked,
    origin,
    another,
    certify: keys.certify,
    client: { origin, id, token },
    server: { args: [`-Dminecraft.api.discovery.host=${origin}/discovery`], properties: { 'online-mode': true } },
    close: () => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)) }
  }
}

/** Where the newer games ask for the keys that players' skins are signed with, which are the same for everyone. Older ones have the key in their files. */
const KEYS = 'https://api.minecraftservices.com/publickeys'

/**
 * Mojang's own public keys on `port` for a game that asks nobody else, so that it can check the skin of a real player. It shows none it can't check.
 * They are fetched from `from` once, and it answers nothing else.
 */
export async function startKeys (port, from = KEYS) {
  const answer = await fetch(from, { signal: AbortSignal.timeout(20000) })
  if (!answer.ok) throw new Error(`${from} answered ${answer.status}`)
  const keys = await answer.json()
  const server = http.createServer((req, res) => req.url === '/publickeys' ? json(res, keys) : res.writeHead(404).end())
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)) }
  }
}

/** Whom the player meets with `unsigned-chat-for-older-versions`, and on which version. */
const OLDER = { name: 'Older', version: '1.16.5' }

/** That player, logged in with the service of `account`. `heard` has the chat they were sent, as JSON. */
async function meetOlder (account, port) {
  const { version } = clientLibrary(toProtocol(OLDER.version))
  const player = account.another(OLDER.name)
  const heard = []
  const bot = createClient({
    host: '127.0.0.1',
    port,
    version,
    username: OLDER.name,
    hideErrors: true,
    sessionServer: account.origin,
    haveCredentials: true,
    accessToken: player.token,
    auth (client, options) {
      client.username = OLDER.name
      client.session = { selectedProfile: { id: player.id } }
      options.connect(client)
    }
  })
  let ended = null
  bot.on('error', err => { ended ??= err.message })
  bot.on('end', why => { ended ??= why })
  bot.on('position', p => bot.write('teleport_confirm', { teleportId: p.teleportId }))
  bot.on('chat', p => heard.push(p.message))
  const joined = once(bot, 'position').then(() => true, () => false)
  if (!await Promise.race([joined, new Promise(resolve => setTimeout(resolve, 15000, false))])) throw new Error(`${OLDER.name} on ${OLDER.version} did not get in: ${ended}`)
  return { heard, say: (message) => bot.write('chat', { message }), leave: () => bot.end() }
}

/**
 * Whether the others see what the player writes. `enforced` is the server's `enforce-secure-profile`, and with `older` it lets those up to 1.19.2
 * write unsigned all the same. Without it the answer is no for them while chat is enforced, and the player and the server's log have to say so.
 * With it the player also meets one on 1.16.5, and each has to see what the other writes.
 */
export function onlineChat (version, { enforced, older = false }, account) {
  const signs = toProtocol(version) > UNSIGNED
  const refused = enforced && !older && !signs
  return async (t) => {
    const { client, server } = t
    // The server marks what nobody signed.
    const seen = (from, text) => server.lines.slice(from).find(l => l.endsWith(text))
    const write = async (text, shown, name) => {
      const from = server.lines.length
      await client.say(text)
      await t.sleep(2000)
      t.shot(name)
      const line = seen(from, shown)
      if (refused) {
        expect(!line, `the server took it: ${line}`)
        expect(server.lines.slice(from).some(l => /Failed to update secure chat state|requires signable arguments/.test(l)), 'the server says nothing about it')
      } else {
        expect(line, 'nobody sees it')
        expect(line.includes('[Not Secure]') !== signs, `it is ${signs ? 'not ' : ''}signed: ${line}`)
      }
    }
    await t.check('write something', () => write('Hello everybody', `<${t.name}> Hello everybody`, 'after writing something'))
    await t.check('write a command with words in it', () => write('/me waves', `* ${t.name} waves`, 'after a command with words'))
    if (older) {
      await t.check(`talk with a player on ${OLDER.version}`, async (notes) => {
        const other = await meetOlder(account, server.port)
        try {
          const from = client.lines.length
          for (const line of ['Hello from an older game', '/me nods', `/msg ${t.name} psst`]) {
            other.say(line)
            await t.sleep(1000)
          }
          await t.sleep(1000)
          t.shot('after what an older player wrote')
          const chat = notes.shown = client.lines.slice(from).filter(l => l.includes('[CHAT]')).map(l => l.slice(l.indexOf('[CHAT]') + 7))
          for (const text of [`<${OLDER.name}> Hello from an older game`, `* ${OLDER.name} nods`]) expect(chat.includes(text), `the game doesn't show "${text}"`)
          expect(chat.some(l => l.includes(OLDER.name) && l.endsWith('psst')), 'the game doesn\'t show the whisper')
          expect(!chat.some(l => /validation/i.test(l)), 'the game says that chat is not valid')
          for (const [line, word] of [['Hello yourself', 'yourself'], [`/msg ${OLDER.name} pssst`, 'pssst']]) {
            await client.say(line)
            await t.sleep(2000)
            expect(other.heard.some(m => m.includes(word)), `${OLDER.name} doesn't hear "${line}"`)
          }
          t.shot('after an answer to an older player')
        } finally {
          other.leave()
        }
      })
    }
    await t.check('write another command', async () => {
      await client.say('/help')
      await t.sleep(1500)
      t.shot('after another command')
    })
    await t.check('join again', () => t.leaveAndJoin())
    await t.check('the log says who can\'t chat, once and only where it happens', async (notes) => {
      notes.times = server.lines.filter(l => /can't chat on this server/.test(l)).length
      expect(notes.times === (refused ? 1 : 0), `${notes.times} times`)
    })
  }
}
