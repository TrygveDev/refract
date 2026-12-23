// The ways a server shows a player out: kicked, banned while playing, and refused at login, and sent on to another server, which a
// game up to 1.20.4 can't follow: it stays and is told where to go. A second player takes them, so that the suite's own bot stays connected.
import { clientLibrary } from '../../versions.js'
import { loginAt } from '../../login-probe.js'
import { component, languageOf, plainText, rawKeys } from '../text.js'

const NAME = 'RefractGuest'
/** The last protocol (1.20.4) whose game can't be sent on. */
const STAYS = 765

export default {
  name: 'kick',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const language = languageOf(protocol)
    const shown = []
    const check = (what, raw) => {
      if (raw == null) return ctx.problem(`${what}: the client was not told why`)
      const text = plainText(component(raw))
      shown.push({ what, text, raw: component(raw) })
      if (!text.trim()) ctx.problem(`${what}: the reason is empty`)
      for (const k of rawKeys(raw, protocol, language)) ctx.problem(`${what}: shows the key ${k.key} (${k.path})`)
    }
    // Joins, has `command` done to it and `then` looked at, and leaves.
    const guests = async (what, command, then) => {
      const report = { parseErrors: [], handlerErrors: [], announced: null }
      const guest = new client.constructor({ port: client.port, protocol, username: NAME, trace: null, report, log: () => {} })
      await guest.connect()
      await server.order(command)
      const told = await then(guest)
      await guest.quit().catch(() => {})
      for (const e of report.parseErrors) ctx.problem(`${what}: a packet the client cannot read: ${e.error ?? JSON.stringify(e)}`)
      check(what, told?.raw)
    }
    // Is shown out, and gives what the client was told.
    const out = (what, command) => guests(what, command, async guest => {
      await ctx.until(() => guest.ended, 5000)
      return guest.texts.filter(t => /disconnect/.test(t.packet)).at(-1)
    })
    try {
      if (protocol <= STAYS) {
        await guests('sent on', `transfer play.example.com 25570 ${NAME}`, async guest => {
          const told = await ctx.until(() => guest.texts.find(t => JSON.stringify(t.raw).includes('play.example.com:25570')), 5000)
          if (guest.ended) ctx.problem('sent on: the player was shown out')
          return told
        })
      }
      await out('kick', `kick ${NAME}`)
      await out('ban', `ban ${NAME}`)
      if (protocol >= 776) ctx.advise('no raw login client for this version: the login of a banned player was not tried')
      else {
        const lib = clientLibrary(protocol)
        const login = await loginAt({ port: client.port, version: lib.version, announce: lib.derived ? lib.announce : null, username: NAME })
        check('login while banned', login.kicked)
      }
    } finally {
      await server.ask(`pardon ${NAME}`)
    }
    return { summary: shown.map(s => `${s.what}: ${s.text}`).join(' | '), shown }
  }
}
