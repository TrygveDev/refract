// Players of several versions on one server in online mode, who read each other. For online.js, "Online login" in docs/dev/TESTING.md.
import path from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from './backend.js'
import { translationFaults } from './e2e.js'
import { ownWords } from './own-words.js'
import { OnlineClient } from './online-client.js'
import { portsFor } from './ports.js'
import { startAccount } from './real-client/account.js'
import { PACKS_OFF } from './survival/packs.js'
import { component, plainText } from './survival/text.js'
import { clientLibrary, gameVersionOf, loadVersion } from './versions.js'

const { createBot } = createRequire(import.meta.url)('mineflayer')

/** The newest version whose chat 26.4.1 can't check. */
const UNSIGNED = 760
/** From here on a game has the login and the chat of `OnlineClient`. Mineflayer plays those up to 775. */
const NEWEST = 778
export const VERSIONS = [340, 754, 760, 779]

/** An ordinary mineflayer bot with an account. `heard` is what its chat shows. */
function older (protocol, port, account) {
  const heard = []
  const options = {
    host: '127.0.0.1', port, username: account.name, version: clientLibrary(protocol).version, hideErrors: true, clientSettings: { viewDistance: 2 },
    sessionServer: account.origin, haveCredentials: true, accessToken: account.token,
    auth (client, given) {
      Object.assign(client, { username: account.name, uuid: account.uuid, session: { selectedProfile: { id: account.id } }, profileKeys: account.keys })
      given.protocolVersion = protocol
    }
  }
  const bot = createBot(options)
  const player = { heard, ended: null, spawned: false, say: text => bot.chat(text), leave: () => bot.quit() }
  bot.on('error', err => { player.ended ??= err.message })
  bot.on('kicked', why => { player.ended ??= String(why) })
  bot.on('end', why => { player.ended ??= why })
  bot.on('messagestr', text => heard.push(text))
  bot.once('forcedMove', () => { player.spawned = true })
  bot.once('inject_allowed', () => options.connect(bot._client))
  return player
}

/** A bot of 26.4 or newer with an account. `heard` is what the game would show: a player's message without a signature it takes for a fault. */
function newest (protocol, port, account) {
  const heard = []
  const report = { client: {}, server: { host: '127.0.0.1', port }, username: account.name, parseErrors: [], handlerErrors: [] }
  let at
  const client = new OnlineClient(loadVersion(protocol, { prefer: 'supplement' }), report, null, (name, data) => {
    if (name === 'system_chat' && !data.isActionBar) heard.push(plainText(component(data.content)))
    if (name === 'profileless_chat') heard.push(`<${plainText(component(data.name))}> ${plainText(component(data.message))}`)
    if (name === 'player_chat') heard.push(client.enforced && !data.signature ? `not valid: ${data.plainMessage}` : `<${plainText(component(data.networkName))}> ${data.plainMessage}`)
    if (name !== 'position') return
    at = Object.fromEntries(['x', 'y', 'z', 'yaw', 'pitch'].map(k => [k, data[k] + (data.flags[k] ? at?.[k] ?? 0 : 0)]))
    client.send('teleport_confirm', { teleportId: data.teleportId, ...at })
    client.send('position_look', { ...at, flags: { onGround: true } })
    client.send('tick_end')
    if (!player.spawned) client.send('player_loaded')
    player.spawned = true
  }, account)
  const player = { heard, ended: null, spawned: false, say: (text, words) => client.say(text, words), leave: () => { client.leaving = true; client.socket.end() } }
  client.closed.then(() => { player.ended ??= client.failure?.message ?? 'the connection ended' })
  client.connect()
  return player
}

async function until (ready, ms) {
  for (const till = Date.now() + ms; Date.now() < till; await sleep(50)) if (ready()) return true
  return false
}

/**
 * Has a player of each of `protocols` join a server that takes only signed chat, say something, do `/me` and whisper to the next one, and looks at
 * who reads what. With `unsigned` the server lets those through 1.19.2 chat all the same (`unsigned-chat-for-older-versions`). Returns the checks
 * as lines that begin with `pass` or `FAIL`, and what the server's log says to its owner.
 */
export async function chatTogether ({ plugin, calcite, slot, logDir, unsigned, protocols = VERSIONS }) {
  const lines = []
  const check = (what, ok, detail = '') => lines.push(`${ok ? 'pass' : 'FAIL'}  ${what}${ok || !detail ? '' : `: ${detail}`}`)
  const ports = portsFor(slot)
  const named = protocol => `On_${gameVersionOf(protocol).replaceAll('.', '_')}`
  const service = await startAccount(ports.spare[0], named(protocols[0]))
  let backend
  const players = []
  try {
    backend = await startCalcite({
      port: ports.backend, plugin, calcite, pluginConfig: PACKS_OFF, args: service.server.args, copyLogTo: path.join(logDir, `together${unsigned ? '-unsigned' : ''}.log`),
      properties: { ...service.server.properties, 'enforce-secure-profile': true }, ...unsigned && { calciteProperties: { 'unsigned-chat-for-older-versions': true } }
    })
    for (const protocol of protocols) {
      const account = { ...service.another(named(protocol)), origin: service.origin }
      account.keys = service.certify(account.uuid)
      const player = (protocol >= NEWEST ? newest : older)(protocol, backend.port, account)
      Object.assign(player, { protocol, name: account.name, version: gameVersionOf(protocol), taken: unsigned || protocol > UNSIGNED })
      players.push(player)
      await until(() => player.spawned || player.ended, 30000)
      check(`${player.version} logs in with their account and is in the world`, player.spawned && !player.ended, player.ended ?? 'not within 30 s')
    }
    // What comes with somebody's joining isn't chat.
    await sleep(1000)
    for (const [i, player] of players.entries()) {
      const next = players[(i + 1) % players.length]
      const why = () => player.heard.filter(text => text.includes(ownWords('chat.disabled.missingProfileKey'))).length
      const said = [
        [`says hello`, `hello from ${player.version}`, {}, players],
        [`does /me`, `/me waves on ${player.version}`, { action: `waves on ${player.version}` }, players],
        [`whispers to ${next.version}`, `/msg ${next.name} psst from ${player.version}`, { message: `psst from ${player.version}` }, [next]]
      ]
      for (const [what, text, signs, readers] of said) {
        const words = Object.values(signs)[0] ?? text
        const [from, told, before] = [backend.proc.lines.length, why(), players.map(p => p.heard.length)]
        const reads = p => p.heard.slice(before[players.indexOf(p)]).some(line => line.includes(words) && !line.startsWith('not valid') && (p === player || line.includes(player.name)))
        if (player.ended) { check(`${player.version} ${what}`, false, `is out: ${player.ended}`); continue }
        player.say(text, signs)
        if (player.taken) {
          await until(() => readers.every(reads), 5000)
          for (const p of readers) check(`${player.version} ${what}, and ${p === player ? 'they see it' : `${p.version} reads it`}`, reads(p), p.heard.slice(-3).join(' | '))
        } else {
          await until(() => why() > told, 5000)
          await sleep(500)
          check(`${player.version} ${what}, is told why nobody reads it, and nobody does`, why() > told && !players.some(p => p !== player && reads(p)), player.heard.slice(-3).join(' | '))
        }
        const line = backend.proc.lines.slice(from).find(l => l.includes(words) && l.includes(player.name))
        // The log has no whispers, and marks what nobody signed.
        if (player.taken && !what.startsWith('whispers')) check(`${player.version} ${what}, and the log has it as ${player.protocol > UNSIGNED ? 'signed' : 'not secure'}`, Boolean(line) && line.includes('[Not Secure]') === player.protocol <= UNSIGNED, line ?? 'not in the log')
      }
    }
    for (const p of players) check(`${p.version} is still there`, !p.ended, p.ended)
    const log = backend.proc.lines.map(l => /WARN\]: (.*)/.exec(l)?.[1]).filter(l => /can't chat on this server|To allow unsigned chat|unsigned-chat-for-older-versions/.test(l))
    const wanted = !unsigned && players.some(p => p.protocol <= UNSIGNED) ? 3 : 0
    check(`the log ${wanted ? 'says once what the owner can do' : 'says nothing about chat'}`, log.length === wanted, `${log.length} lines`)
    const faults = translationFaults(backend.proc.lines.join('\n'))
    check('no translation errors or plugin budget faults', !faults.length, faults[0])
    return { lines, log }
  } finally {
    for (const p of players) try { p.leave() } catch {}
    await sleep(300)
    await backend?.stop()
    await service.close()
  }
}
