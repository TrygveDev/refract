// Mojang's client, started on a hidden display and driven with its own keys and mouse.

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { startProcess, waitForLine } from '../proc.js'
import { logSounds } from './heard.js'
import { offlineUuid, startLine } from './mojang.js'

export const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

/** Whether `done()` comes true in the next `ms`. */
export async function within (ms, done) {
  const end = Date.now() + ms
  while (!done()) {
    if (Date.now() > end) return false
    await sleep(100)
  }
  return true
}

/** Lines that say the client gave up on the server, or the server on it. */
export const REFUSED = /disconnected with reason|Incomplete server tags|Couldn't connect to server|Failed to (?:decode|load) registr|Network Protocol Error/i

/** The last thing a client logs about loading what it draws with: `gui` where there is no `mob_effects`, as in
 *  1.21.10 and newer. Before 1.14 that is over before it connects. */
export const LOADED = /Created: .*(?:textures-atlas|mob_effects|\/gui\.png)/

/** And the first about loading a server's pack, up to 1.12.2. */
const BEGINS = /Reloading ResourceManager: Default, /

const CHAT = /\[CHAT\]/

/** How many programs a slow game shares its processor with while it loads a pack, and for how long: a little more than a game may be silent without `long_load`. */
const OTHERS = 4
const SLOWED = 35000

/**
 * Games that can stop at the click that joins, until the mouse or a key does something more. They draw a frame in the middle of the click and
 * read there what else was waiting, and the window library they come with then waits, on Linux, for what is taken already. The first bytes to
 * the server wait too. A player's hand moves, and here nobody's does. On Mojang's own server that has no Refract, 1.13 stopped at 2 of 91
 * joins, 1.13.1 at 3 of 283 and 1.13.2 at 2 of 91, all with clicks that had waited for the game. With Refract beside it, it was 2, 9 and 1
 * (runs 52487490056, 52488384043 and 52491183187). One move of the mouse ended each of them.
 */
const WAITS_FOR_A_HAND = ['1.13', '1.13.1', '1.13.2']

/** How many screen pixels one of the interface's own pixels takes. */
export const GUI_SCALE = 2

// Settings that keep first-start screens and pauses out of the way. A version ignores the ones it
// does not know. Everything a player would see or hear is at its default otherwise.
const OPTIONS = {
  guiScale: GUI_SCALE,
  renderDistance: 4,
  simulationDistance: 5,
  maxFps: 30,
  enableVsync: false,
  fullscreen: false,
  pauseOnLostFocus: false,
  narrator: 0,
  tutorialStep: 'none',
  joinedFirstServer: true,
  skipMultiplayerWarning: true,
  onboardAccessibility: false,
  realmsNotifications: false,
  telemetryOptInExtra: false,
  soundCategory_music: '0.0'
}

/** The game's `servers.dat` with one server in it, as the multiplayer screen lists it. */
export function serverList (name, address) {
  const text = (s) => { const b = Buffer.alloc(2); b.writeUInt16BE(Buffer.byteLength(s)); return Buffer.concat([b, Buffer.from(s)]) }
  const string = (key, value) => Buffer.concat([Buffer.from([8]), text(key), text(value)])
  return Buffer.concat([
    Buffer.from([10]), text(''), Buffer.from([9]), text('servers'), Buffer.from([10, 0, 0, 0, 1]),
    string('name', name), string('ip', address), Buffer.from([0, 0])
  ])
}

/**
 * Starts the client `installed` describes and lets it join `server` ("host", "port") by itself.
 * Returns a handle with its log lines and the player's hands. With `sounds` its log says what it plays (heard.js).
 * With `byMenu` it isn't told of the server, and joins once it has loaded and `joinByMenu` is called.
 * A `slow` one has a single processor, and shares it with others for the first 35 seconds in which it loads a server's pack.
 */
export function startClient (installed, { display, dir, logFile, name, server, account, keys, options = {}, memory = '2G', sounds = false, byMenu = false, slow = false }) {
  // 1.17, told to join at start, draws the connect screen before it has the shaders for it and
  // crashes, on Mojang's server too. It joins through its menu, as a player does.
  byMenu ||= installed.values.version_name === '1.17'
  const game = path.join(dir, 'game')
  fs.mkdirSync(game, { recursive: true })
  const settings = { ...OPTIONS, ...(byMenu ? { lastServer: `${server.host}:${server.port}` } : {}), ...options }
  fs.writeFileSync(path.join(game, 'options.txt'), Object.entries(settings).map(([k, v]) => `${k}:${v}\n`).join(''))
  // The player is made up and the server is in offline mode, so there is nothing to ask Mojang's
  // account services. With all of these set the client asks this address instead, where nobody
  // answers, and it carries on as it does offline. With an `account` a service of ours answers, and with `keys` one that has Mojang's public keys (account.js).
  const nobody = 'http://127.0.0.1:9'
  const at = { session: account?.origin, services: account?.origin ?? keys }
  const jvm = [
    `-Xmx${memory}`,
    // Java's second compiler makes better code, but takes the processors that also draw for it. The game starts sooner without.
    '-XX:TieredStopAtLevel=1',
    ...['auth', 'account', 'session', 'services', 'profiles'].map(s => `-Dminecraft.api.${s}.host=${at[s] ?? nobody}`),
    '-Dminecraft.api.env=custom',
    ...(sounds ? [logSounds(dir)] : [])
  ]
  // 26.1 and newer ignore those addresses and have a switch for playing without an account. From
  // 26.2 they try Vulkan first, which Mesa's software driver does not satisfy.
  const modern = !/^1\./.test(installed.values.version_name)
  const extra = modern ? ['--offlineDeveloperMode', '--graphicsBackend', 'opengl'] : []
  const line = startLine(installed.version, {
    jvm,
    server: byMenu ? null : server,
    width: display.width,
    height: display.height,
    values: {
      ...installed.values,
      auth_player_name: name,
      auth_uuid: account?.id ?? offlineUuid(name).replace(/-/g, ''),
      auth_access_token: account?.token ?? '0',
      auth_session: '0',
      auth_xuid: '0',
      clientid: '0',
      user_type: account ? 'msa' : 'legacy',
      user_properties: '{}',
      game_directory: game
    }
  })
  const [program, ...rest] = [...slow ? ['taskset', '-c', '0'] : [], installed.java.java, ...line, ...extra]
  const proc = startProcess(program, rest, {
    cwd: game,
    logFile,
    label: 'client',
    env: {
      ...display.env,
      // Mesa draws on the processor, and sound goes nowhere, but both work: a client without
      // them logs faults of its own.
      LIBGL_ALWAYS_SOFTWARE: '1',
      GALLIUM_DRIVER: 'llvmpipe',
      ALSOFT_DRIVERS: 'null',
      // The window library of 26.x finds no GLX visual it likes on Xvfb.
      SDL_VIDEO_FORCE_EGL: '1'
    }
  })

  // How long it took to load the server's pack, in milliseconds, until the player reads the chat again. Up to 1.12.2 the game says that it made the
  // large picture before it has put anything on it, and stands still for most of the time after that.
  let loadedFor = null
  if (slow) {
    waitForLine(proc, BEGINS, 300000).then(async () => {
      const [began, from] = [Date.now(), proc.lines.findIndex(l => BEGINS.test(l))]
      const others = Array.from({ length: OTHERS }, () => spawn('taskset', ['-c', '0', 'sh', '-c', 'while :; do :; done'], { stdio: 'ignore' }))
      const rest = () => { for (const other of others) other.kill('SIGKILL') }
      const enough = setTimeout(rest, SLOWED)
      const loaded = () => {
        const made = proc.lines.findIndex((l, i) => i >= from && LOADED.test(l))
        return made >= 0 && proc.lines.slice(made).some(l => CHAT.test(l))
      }
      try {
        if (await within(300000, () => loaded() || !proc.alive()) && loaded()) loadedFor = Date.now() - began
      } finally {
        clearTimeout(enough)
        rest()
      }
    }).catch(() => {})
  }

  /** `last` is called with the button still down. */
  const press = async (button, ms, last) => {
    display.buttonDown(button)
    try {
      await sleep(ms)
      last?.()
    } finally { display.buttonUp(button) }
  }
  return {
    proc,
    game,
    name,
    version: installed.values.version_name,
    startLine: line,
    loadedFor: () => loadedFor,
    /** Multiplayer, Direct Connection, Join Server, for a client that was not told to join at start. `seen` waits until the menu shows. */
    async joinByMenu (seen = async () => {}) {
      if (!byMenu) return
      await this.waitFor(LOADED, 120000)
      await seen()
      await sleep(4000)
      // The buttons sit at these heights, in the interface's own pixels, in the middle of the screen.
      const w = display.width / GUI_SCALE / 2
      const h = display.height / GUI_SCALE
      for (const y of [Math.floor(h / 4) + 82, h - 42, Math.floor(h / 4) + 118]) {
        display.pointer(w * GUI_SCALE, y * GUI_SCALE)
        await sleep(300)
        await press(1, 80)
        await sleep(1500)
      }
    },
    /** Moves the mouse a little, for a game that may wait for that. Says whether it is one. */
    moveOn () {
      const waits = WAITS_FOR_A_HAND.includes(installed.values.version_name)
      if (waits) display.moves(1, 0)
      return waits
    },
    alive: proc.alive,
    lines: proc.lines,
    /** Waits for a log line after line number `from`. */
    async waitFor (re, timeoutMs, from = 0) {
      const deadline = Date.now() + timeoutMs
      for (;;) {
        const hit = proc.lines.slice(from).find(l => re.test(l))
        if (hit) return hit
        if (!proc.alive()) throw new Error(`the client ended while waiting for ${re}`)
        if (Date.now() > deadline) throw new Error(`no ${re} in the client's log within ${timeoutMs} ms`)
        await sleep(25)
      }
    },
    focus () {
      const [id] = display.windows()
      if (!id) throw new Error('the client has no window')
      display.focus(id)
    },
    /** Has Java write in the log what each of its threads is doing. */
    async threads () {
      if (!proc.alive()) return
      process.kill(proc.child.pid, 'SIGQUIT')
      await sleep(1000)
    },
    leftClick: (ms = 80, last) => press(1, ms, last),
    middleClick: (ms = 80, last) => press(2, ms, last),
    rightClick: (ms = 80, last) => press(3, ms, last),
    /** Writes in the chat. Says how many ms the game took to open it. */
    async say (text) {
      // A game that stands still for a moment opens the chat late, and until it does every letter is a key: the e of a command opened the
      // inventory on 1.14.1 (run 52707950902). The line for writing darkens the end of the hotbar, which looks the same all the time.
      const end = () => display.part(display.width / 2 + 89 * GUI_SCALE, display.height - 12 * GUI_SCALE, 2 * GUI_SCALE, 8 * GUI_SCALE)
      const shut = end()
      const began = Date.now()
      display.key('t')
      await within(10000, () => end() !== shut)
      const opened = Date.now() - began
      await sleep(400)
      display.type(text)
      await sleep(200)
      display.key('Return')
      return opened
    },
    /** Files the client wrote when it crashed. */
    crashes () {
      const at = path.join(game, 'crash-reports')
      const reports = fs.existsSync(at) ? fs.readdirSync(at).map(f => path.join(at, f)) : []
      return [...reports, ...fs.readdirSync(game).filter(f => /^hs_err_pid/.test(f)).map(f => path.join(game, f))]
    },
    /** Closes the window as a player would, and ends the process if that does not do it. */
    async stop () {
      if (proc.alive() && display.windows().length) {
        this.focus()
        display.key('alt+F4')
        await Promise.race([proc.exited, sleep(15000)])
      }
      return proc.stop(10000)
    }
  }
}
