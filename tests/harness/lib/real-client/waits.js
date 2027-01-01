// How long a player waits for the packs, on the way in and when they come back, whether their game stands still later, and what it holds in memory: with one
// build of Refract and another in turns on the same machine, alone or among others who come in the same moment over the same line. docs/dev/REAL_CLIENTS.md.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { read } from '../../../../tools/textures/sounds.js'
import { PackGame } from '../pack-game.js'
import { until } from '../textures.js'
import { toProtocol } from '../versions.js'
import { startGate } from './gate.js'
import { SEVERAL_PACKS, largestDiscs } from './packs.js'
import { howLate } from './scenarios.js'

/** How often the player comes back. */
const TIMES = 3

/** The others: bots that hold the question until the player answers, and fetch the packs then as a game does. Their packs come through a gate of their own, over the player's line. */
export class Crowd {
  constructor ({ count, port, to, protocol, line, log }) {
    Object.assign(this, { count, port, to, protocol, line, log })
    this.kept = Array.from({ length: count }, () => new Map())
    this.games = []
  }

  async come () {
    if (!this.count) return
    this.gate ??= await startGate({ port: this.port, to: this.to, ...this.line })
    let go
    const says = new Promise(resolve => { go = resolve })
    this.go = () => { this.went ??= Date.now(); go(true) }
    this.went = null
    this.games = this.kept.map((kept, i) => new PackGame({ port: this.port, protocol: this.protocol, username: `Other${i}`, kept, says, log: this.log }))
    await Promise.all(this.games.map(g => g.join()))
    if (!await until(() => this.games.every(g => g.offers.length), 30000)) throw new Error('not everybody was offered a pack')
  }

  /** The player has answered, so they do. */
  go () {}

  /** How many ms each of them had to wait for the packs. */
  async waited () {
    if (!await until(() => this.games.every(g => g.loads.length), 300000)) throw new Error('not all of the others got their packs')
    return this.games.map(g => g.loads[0] - this.went).sort((a, b) => a - b)
  }

  async leave () {
    await Promise.all(this.games.map(g => g.quit()))
    this.games = []
  }

  async stop () { await this.leave(); await this.gate?.stop() }
}

/** What a process holds in memory on Linux, in MB, and of a game what it uses of its heap once it has thrown away what nothing needs. */
export function memoryOf (pid, game = false) {
  const status = `/proc/${pid}/status`
  if (!fs.existsSync(status)) return {}
  const out = { held: Math.round(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(status, 'utf8'))[1] / 1024) }
  // The game comes with a Java that lacks this tool, and GitHub's machines have it.
  const jcmd = path.join(process.env.JAVA_HOME_21_X64 ?? '', 'bin', 'jcmd')
  if (game && fs.existsSync(jcmd)) {
    const ask = what => execFileSync(jcmd, [String(pid), what], { encoding: 'utf8', timeout: 30000 })
    ask('GC.run')
    out.used = Math.round(/used (\d+)K/.exec(ask('GC.heap_info'))[1] / 1024)
  }
  return out
}

/** How many ms go by until the last of `count` games has the discs, which come one after the other: the same with every build. */
export function lasts (version, count) {
  const bytes = read().find(t => t.protocols.includes(toProtocol(version)))?.discs?.bytes ?? 0
  return Math.round(40000 + count * (2500 + bytes / 1000))
}

/** The scenario. What it finds goes in `t.waits`. `larger`: this build makes a larger pack for who has met one of the largest discs on a game that holds one pack (docs/dev/LEGACY_TEXTURES.md). */
export const waits = ({ version, crowd, larger = false }) => async (t) => {
  const holdsOne = toProtocol(version) < SEVERAL_PACKS
  const out = t.waits = { others: await crowd.waited(), first: t.loadedMs[0], there: t.heardMs[0], back: [], memory: {} }
  // The longest call of each part, with the handler it was in.
  const slowest = async (when) => { (out.slowest ??= {})[when] = (await t.server.handlers()).slice(0, 3) }
  const memory = (when) => { out.memory[when] = { game: memoryOf(t.client.proc.child.pid, true), server: memoryOf(t.server.pid) } }
  await t.check('goes on playing', async (notes) => {
    memory('in')
    await sleep(3000)
    await slowest('in')
    const late = howLate(t, 200)
    // The player meets such a disc with every build, and has the larger pack from the next visit on.
    if (holdsOne) t.command(`playsound minecraft:music_disc.flurry master ${t.name} ~ ~ ~`)
    if (holdsOne && larger) notes.made = await t.largerMade(120000)
    await sleep(largestDiscs(version).length ? lasts(version, crowd.count + 1) : 10000)
    const all = late.end().map(ms => ms < 0 ? Infinity : ms)
    const sorted = [...all].sort((a, b) => a - b)
    out.late = { usual: sorted[sorted.length >> 1], '99 of 100': sorted[Math.floor(sorted.length * 0.99)], most: sorted.at(-1), over500: all.filter(ms => ms > 500).length, of: all.length }
    out.packs = t.packs()
    memory('later')
    await slowest('later')
    Object.assign(notes, out.late, { packs: out.packs })
  })
  for (let n = 0; n < TIMES; n++) {
    await t.check(`comes back, ${n + 1}`, async (notes) => {
      await crowd.leave()
      await t.leave()
      await crowd.come()
      const at = {}
      await t.enter({ ready: () => { at.clicked = Date.now() }, joined: () => { at.joined = Date.now() }, seen: () => { at.seen = Date.now() } })
      out.back.push(Object.assign(notes, { in: at.joined - at.clicked, packs: t.loadedMs.at(-1), there: t.heardMs.at(-1), plays: at.seen - at.clicked }))
      await sleep(3000)
      await slowest(`back ${n + 1}`)
    })
  }
  memory('back')
  out.fetched = t.packs()
}

const mean = (list) => list.length ? Math.round(list.reduce((sum, n) => sum + n, 0) / list.length) : null
const range = (list) => list.length ? `${mean(list)} (${Math.min(...list)} to ${Math.max(...list)})` : '-'

/** The turns beside each other: `rows` is `[{ name, waits }]`. */
export function besideEachOther (rows) {
  const names = [...new Set(rows.map(r => r.name))]
  const of = (name, what) => range(rows.filter(r => r.name === name && r.waits).map(r => r.waits).flatMap(what).filter(Number.isFinite))
  const lines = [
    ['first visit, from yes until all is loaded, ms', w => w.first],
    ['first visit, from yes until the player hears the server in the world, ms', w => w.there],
    ['the same for the last of the others', w => w.others.at(-1)],
    ['a line of chat while they play, usually, ms late', w => w.late?.usual],
    ['one in a hundred is later than', w => w.late?.['99 of 100']],
    ['the latest of all', w => w.late?.most],
    ['coming back, from the click until in the world, ms', w => w.back.map(b => b.in)],
    ['coming back the first time, from yes until all is loaded, ms', w => w.back[0]?.packs],
    ['the same after that', w => w.back.slice(1).map(b => b.packs)],
    ['coming back, from yes until the player hears the server in the world, ms', w => w.back.map(b => b.there)],
    ['coming back, from the click until the game is on the screen, ms', w => w.back.map(b => b.plays)],
    ['packs fetched in all', w => w.fetched],
    ...['in', 'later', 'back'].flatMap(when => [[`the game uses, MB (${when})`, w => w.memory[when]?.game?.used], [`the game holds, MB (${when})`, w => w.memory[when]?.game?.held], [`the server holds, MB (${when})`, w => w.memory[when]?.server?.held]])
  ]
  const longest = [['in', 'at the first visit'], ['later', 'while they play'], ['back 1', 'coming back the first time'], ['back 2', 'the second time'], ['back 3', 'the third time']].map(([when, title]) =>
    `| the longest call in ms, and its handler, ${title} | ${names.map(n => rows.filter(r => r.name === n && r.waits?.slowest?.[when]?.length).map(r => `${r.waits.slowest[when][0].slowestMs} ${r.waits.slowest[when][0].handler}`).join(', ') || '-').join(' | ')} |`)
  return ['', `| | ${names.join(' | ')} |`, `|---|${names.map(() => '---:|').join('')}`, ...lines.map(([title, what]) => `| ${title} | ${names.map(n => of(n, what)).join(' | ')} |`), ...longest, ''].join('\n')
}
