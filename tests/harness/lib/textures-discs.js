// The largest music discs end to end, from 1.20.3 to 1.21.5 (docs/dev/LEGACY_TEXTURES.md, "The largest discs"): bots whose games fetch them while their players go
// on, and have them from the next visit on. What a game plays then says only its own log (tests/harness/scenes/largest-discs.json).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { defaultCalcite, removeDir, startCalcite } from './backend.js'
import { PackGame } from './pack-game.js'
import { visit } from './pack-visitor.js'
import { repoRoot } from './paths.js'
import { portsFor } from './ports.js'
import { DISCS_MADE, READY, SOUNDS_MADE, packFaults } from './real-client/packs.js'
import { faultLines } from './survival/diagnostics.js'
import { MADE_WITHIN } from './textures-sounds.js'
import { READY_WITHIN, until } from './textures.js'
import { startVelocity } from './velocity.js'
import { gameVersionOf } from './versions.js'
import { read } from '../../../tools/textures/sounds.js'

/** How long somebody stays who is to be offered nothing more: a game has its turn after half a minute, if nobody else has it then. */
const NOTHING_MORE = 50000

/** On Linux: a Calcite that finds nobody on the internet, as Mojang's names lead nowhere for it, and only for it. It is written to `dir`. */
function cutOff (calcite, dir) {
  const [hosts, file] = [path.join(dir, 'hosts'), path.join(dir, 'calcite-without-a-network')]
  fs.writeFileSync(hosts, ['localhost', 'piston-data.mojang.com', 'piston-meta.mojang.com', 'launchermeta.mojang.com', 'resources.download.minecraft.net'].map(name => `127.0.0.1 ${name}\n`).join(''))
  // The names belong to the whole machine, so it gets a view of the files of its own, which only root may give it. Then it is an ordinary user's again.
  fs.writeFileSync(file, `#!/bin/sh
exec sudo -n unshare --mount sh -c 'mount --bind "$1" /etc/hosts && shift && exec setpriv --reuid=${process.getuid()} --regid=${process.getgid()} --clear-groups env HOME="$0" "$@"' '${os.homedir()}' '${hosts}' '${path.resolve(calcite)}' "$@"
`, { mode: 0o755 })
  return file
}

/**
 * A new server, and a player of each of `protocols` whose game fetches the discs in play, and who then comes back: as they are, on a server that was stopped and
 * started, without the files their game had, and on one that restarts under them. Besides one who says no, and what the owner can turn off.
 * With `offline` the server has no network when it is first started, which takes Linux and a user who may use sudo. With `velocity` they all come through one.
 */
export async function runDiscs ({ protocols, task, plugin, calcite = defaultCalcite(), offline = false, velocity = false, logDir, log }) {
  const { backend: port, proxy } = portsFor(task)
  const door = velocity ? proxy : port
  fs.mkdirSync(logDir, { recursive: true })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-discs-'))
  const made = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json'))).packs
  const [report, tables] = [{ ok: false, problems: [], runs: [] }, read()]
  const notes = path.join(dir, 'plugins', 'refract', 'discs')
  // What each player's game has kept.
  const folders = new Map(protocols.map(p => [p, new Map()]))
  let backend
  const count = line => backend.proc.lines.filter(l => line.test(l)).length
  const start = async (name, { says = READY, ...options } = {}) => {
    backend = await startCalcite({ port, calcite, dir, keep: true, sounds: true, copyLogTo: path.join(logDir, `${name}.log`), ...velocity && { calciteProperties: { 'plugin-resource-pack-url': `http://127.0.0.1:${port}/` } }, ...options })
    if (!await until(() => count(says), READY_WITHIN)) throw new Error(`${name}: the log does not have ${says}`)
  }
  const files = () => fs.existsSync(notes) ? fs.readdirSync(notes).flatMap(name => name === 'id' ? [] : fs.readdirSync(path.join(notes, name)).map(player => `${name}/${player}`)) : []
  /** One player of each version at once. They are offered `want`, fetch `fetches`, and hear the discs as they are if `right`. */
  const each = async (when, { want, fetches, right, who = 'Disc', says = true, stays }) => {
    await Promise.all(protocols.map(async protocol => {
      const run = { protocol, answer: `${when}, ${gameVersionOf(protocol)}`, problems: [] }
      const table = tables.find(t => t.protocols.includes(protocol))
      const textures = made.find(p => p.protocols.includes(protocol)).sha1
      const game = new PackGame({ port: door, protocol, username: `${who}${protocol}`, kept: who === 'Disc' ? folders.get(protocol) : new Map(), says: Promise.resolve(says), trace: path.join(logDir, `${when.replace(/\W/g, '')}${protocol}.txt`), log })
      const what = o => o.hash === textures ? 'textures' : o.url.includes('0'.repeat(40)) || o.hash === run.discs ? 'discs' : 'sounds'
      const hears = async (sound) => {
        const from = game.heard.length
        backend.command(`playsound minecraft:${sound} master ${game.username} ~ ~ ~`)
        await until(() => game.heard.length > from, 5000)
        return game.heard.slice(from).join(', ') || 'nothing'
      }
      try {
        await game.join()
        if (!await until(() => game.offers.length >= 2 && (!says || game.loads.length), 30000)) throw new Error(`it had ${game.offers.length} offers after 30 s, and answered ${JSON.stringify(game.offers.map(o => o.said))}`)
        // The third is the one that comes while they play, and it is known by its bytes.
        await stays({ game, run, table, textures })
        for (const sound of table.discs.sounds) {
          const heard = await hears(sound)
          if (heard === `refract:${sound}` !== right) run.problems.push(`${sound} plays ${heard}`)
        }
        const plain = await hears(table.sounds[0])
        if (plain === `refract:${table.sounds[0]}` !== says) run.problems.push(`${table.sounds[0]} plays ${plain}`)
        run.offers = game.offers.map(what).join(' ')
        if (run.offers !== want) run.problems.push(`it was offered ${run.offers}, not ${want}`)
        run.fetched = game.offers.filter(o => o.fetched).map(what).join(' ')
        if (run.fetched !== fetches) run.problems.push(`it fetched ${run.fetched || 'nothing'}, not ${fetches || 'nothing'}`)
        run.problems.push(...faultLines(backend.proc.lines, game.username), ...game.faults())
      } catch (e) {
        run.problems.push(e.message)
      } finally {
        await game.quit()
      }
      log(`  ${run.answer}: ${run.problems.join(' | ') || 'ok'} (${run.offers}${run.after ? `, the discs after ${run.after} s, ${run.kb} KB` : ''})`)
      report.runs.push(run)
    }))
  }
  /** Stays until its game has the discs too, which come while it plays and are not loaded. */
  const fetchesThem = async ({ game, run, table, textures }) => {
    const before = [Date.now(), game.offers.length, game.loads.length]
    if (!await until(() => game.offers.slice(before[1]).some(o => o.fetched), 60000 + 15000 * protocols.length)) throw new Error('its game was not told to fetch the discs')
    const last = game.offers.at(-1)
    run.discs = last.hash
    run.after = Math.round((Date.now() - before[0]) / 1000)
    const bytes = game.kept.get(`${last.uuid} ${last.hash}`)
    run.kb = Math.round(bytes.length / 1000)
    run.problems.push(...packFaults(bytes, { ...table.discs, protocols: table.protocols }, fs.readFileSync(path.join(dir, 'plugins', 'refract', 'files', 'textures', `${textures}.zip`))).slice(0, 5))
    if (!last.removed) run.problems.push('it was left with the discs, and loads everything again for them')
    await sleep(1000)
    if (game.loads.length !== before[2]) run.problems.push('it loaded everything again')
  }
  const staysOn = () => sleep(NOTHING_MORE)
  const back = { want: 'discs textures sounds', fetches: '', right: true }
  const beside = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-discs-beside-'))
  let front
  try {
    if (velocity) front = await startVelocity({ port: proxy, backendPort: port, secret: 'none', forwarding: 'none', copyLogTo: path.join(logDir, 'velocity.log') })
    if (offline) {
      // Calcite needs Mojang's data for its own first start, so that is there already.
      await (await startCalcite({ port, calcite })).stop()
      await start('without-a-network', { plugin, calcite: cutOff(calcite, beside), says: /No newer textures for players on older versions/ })
      const came = await Promise.all(protocols.map(protocol => visit({ port: door, protocol, name: `First${protocol}` })))
      await sleep(5000)
      for (const { bot, offered } of came) {
        if (offered.length) report.problems.push(`${bot.username} was offered ${offered.join(' ')} by a server without a network`)
        report.problems.push(...faultLines(backend.proc.lines, bot.username))
        await bot.quit()
      }
      if (count(SOUNDS_MADE) || count(DISCS_MADE)) report.problems.push('packs were made without a network')
      log(`  without a network: ${report.problems.join(' | ') || 'ok'}`)
      await backend.stop()
    }
    await start('first', offline ? {} : { plugin })
    const first = await Promise.all(protocols.map(protocol => visit({ port: door, protocol, name: `First${protocol}` })))
    if (!await until(() => count(SOUNDS_MADE) >= protocols.length && count(DISCS_MADE) >= protocols.length, MADE_WITHIN)) report.problems.push(`${count(SOUNDS_MADE)} packs with sounds were made and ${count(DISCS_MADE)} with discs`)
    await Promise.all(first.map(({ bot }) => bot.quit()))
    // While the packs for all of them were made, the first of those players may have had their turn already.
    const others = files()
    await each('fetched in play', { want: 'textures sounds discs', fetches: 'textures sounds discs', right: false, stays: fetchesThem })
    const has = files().filter(f => !others.includes(f))
    if (has.length !== protocols.length) report.problems.push(`${has.length} games are said to have the discs, not ${protocols.length}`)
    if (fs.statSync(path.join(notes, 'id')).size !== 16) report.problems.push('the server has no UUID for them')
    await each('back again', { ...back, stays: staysOn })
    await each('a no', { want: 'textures sounds', fetches: '', right: false, who: 'No', says: false, stays: staysOn })
    if (files().length !== others.length + protocols.length) report.problems.push('who said no is said to have the discs')
    // A player who cleaned up, or plays on another computer.
    for (const folder of folders.values()) folder.clear()
    await each('its files are gone', { want: 'discs textures sounds textures sounds discs', fetches: 'textures sounds discs', right: false, stays: fetchesThem })
    await each('back after that', { ...back, stays: async () => {} })
    if (process.platform !== 'win32') {
      const took = count(/Took over \d+ players?/)
      let restarted = null
      await each('through a restart', {
        ...back,
        stays: async ({ game }) => {
          restarted ??= sleep(3000).then(async () => {
            backend.command('restart')
            if (!await until(() => count(/Took over \d+ players?/) > took, 60000)) throw new Error('the server did not restart')
            await sleep(5000)
          })
          await restarted
          if (game.bot.ended) throw new Error(`it was put out: ${game.bot.ended}`)
        }
      })
    }
    await backend.stop()
    await start('again')
    if (!await until(() => count(/Newer sounds are ready for players on/), READY_WITHIN)) report.problems.push('the packs from before were not put up again')
    await each('after a stop and a start', { ...back, stays: async () => {} })
    if (count(DISCS_MADE)) report.problems.push('the discs were made again')
    await backend.stop()
    // An owner who doesn't let Refract have the folder.
    await start('without-notes', { capabilities: '[plugins.refract]\ndeny = ["data_folder"]\n' })
    if (!await until(() => count(/Newer sounds are ready for players on/), READY_WITHIN)) report.problems.push('the packs were not put up without the capability')
    await each('without data_folder', { want: 'textures sounds', fetches: '', right: false, stays: staysOn })
  } catch (e) {
    report.problems.push(e.stack)
  } finally {
    await front?.stop()
    await backend?.stop()
    await removeDir(dir)
    await removeDir(beside)
  }
  report.ok = report.problems.length === 0 && report.runs.length >= 7 * protocols.length && report.runs.every(r => r.problems.length === 0)
  return report
}
