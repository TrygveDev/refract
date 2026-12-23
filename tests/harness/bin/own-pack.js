#!/usr/bin/env node
// What it costs a server to look into a resource pack of its own with many files (docs/dev/LEGACY_TEXTURES.md).
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { visit } from '../lib/pack-visitor.js'
import { repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { JOINED, READY, ownPack, serveOwn } from '../lib/real-client/packs.js'
import { byWear, until } from '../lib/textures.js'
import { toProtocol } from '../lib/versions.js'

const USAGE = `usage: node bin/own-pack.js (--task <name> | --slot <n>) [options]

Starts a server with a resource pack of its own, with each number of files in turn, and lets a player of each version join.
It prints what Refract said about the pack, how long that took, how many calls and how much time in them, and how long its slowest call was
until then and before the player came. "each" is how much time it took from one look at that to the next, 50 ms later. A call of a plugin has 10 ms.

  --clients <a,b>    default 1.8.9,1.12.2,1.16.5,1.20.1,1.20.4,1.21.1
  --files <a,b>      how many files the pack has besides those that change something, default 100,2000,10000,40000.
                     none: a server without a pack of its own, to see what of it is the join itself
  --sounds           with the newer sounds too, as a server has them that nobody set up. So several packs are made at once. It waits for the
                     sounds as well, and a call over its time is no fault as long as there are no more than three in a minute.
                     A look into the pack that gives up on a slow machine has to come through for a second player, a minute later (again)
  --plugin <path>    default build/plugin/refract.calcite
  --calcite <exe>    default $REF/calcite-server/calcite/calcite[.exe]
  --out <file>       where the report goes (default standard output)
  --log-dir <dir>    the servers' logs`

/** From 1.9 to 1.13.2 a pack that doesn't change this either isn't searched for items. The pickaxe, with up to 1,561 looks, is left alone: then each is looked up. */
const WORN = ['stone_sword']
/** Refract's pack has the first of these from 1.13 on, and the second, which lends more states than most, before. Without one it has no blocks are looked at. */
const BLOCKS = ['tnt', 'light_weighted_pressure_plate']
/** What it says of a pack that is over the limit, on 1.20.2 and older. */
const LARGE = /larger than the \d+ MB of newer_textures_joined_mb/
/** What Refract says once it knows what the server's own pack leaves, or that it can't tell. */
const SAID = /Beside the server's own resource pack|see stand-ins for newer items|without the newer textures/
/** What it says when the machine lost the same step five times in a row. */
const BUSY = /too busy to finish it/
/** What it says once the pack with the newer sounds is up, or that it can't be made. */
const SOUNDS = /hear newer sounds as they are/
const NO_SOUNDS = /hear the closest old sounds for newer ones/
/** As many calls may be over their time in a minute (engine/textures/turns.calx). Calcite turns a plugin off after five. */
const TURNS = 3

/** The most of these lines of a log that lie within 60 seconds. */
function mostInAMinute (lines) {
  const at = lines.map(l => l.match(/^\[(\d+):(\d+):(\d+)\]/)).filter(Boolean).map(([, h, m, s]) => h * 3600 + m * 60 + +s)
  return Math.max(0, ...at.map(last => at.filter(t => t <= last && last - t < 60).length))
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.12.2,1.16.5,1.20.1,1.20.4,1.21.1' },
    files: { type: 'string', default: '100,2000,10000,40000' }, plugin: { type: 'string' }, calcite: { type: 'string' }, out: { type: 'string' }, 'log-dir': { type: 'string' }, sounds: { type: 'boolean' }
  })
  const ports = portsFor(taskFrom(values))
  const plugin = path.resolve(values.plugin || path.join(repoRoot(), 'build/plugin/refract.calcite'))
  const rows = []
  for (const client of values.clients.split(',')) {
    for (const files of values.files.split(',')) {
      const none = files === 'none'
      const pack = none ? '' : ownPack(client, { items: byWear(toProtocol(client)) ? WORN : ['saddle', 'paper'], blocks: BLOCKS, files: Number(files) })
      const own = none ? undefined : await serveOwn(ports.spare[0], pack)
      const server = await startCalcite({ port: ports.backend, plugin, calcite: values.calcite, properties: own?.properties, pluginConfig: 'newer_textures_1_8 = true\n', sounds: values.sounds, copyLogTo: values['log-dir'] && path.join(path.resolve(values['log-dir']), `${client}-${files}.log`) })
      const row = { client, files, kilobytes: Math.round(pack.length / 1000) }
      const { lines } = server.proc
      try {
        if (!await until(() => lines.some(l => READY.test(l)), 60000)) throw new Error('the plugin made no packs')
        const before = await server.askProfile()
        const began = Date.now()
        const { bot } = await visit({ port: ports.backend, protocol: toProtocol(client), name: 'Plays' })
        let later
        // How much time Refract took in each tick or two, so that a step that takes long is seen.
        const each = []
        let last = before
        const heard = async () => {
          const now = await server.askProfile()
          each.push(Math.round(now.calls * now.meanUs - last.calls * last.meanUs) / 1000)
          last = now
          return lines.findLast(l => SAID.test(l) && !BUSY.test(l) || JOINED.test(l)) ?? (row.again ? undefined : lines.find(l => BUSY.test(l)))
        }
        // The sounds take turns with it, and a slow server lets all of them wait for a minute and more.
        const within = none ? 3000 : values.sounds ? 240000 : 60000
        let said = await until(heard, within)
        if (values.sounds && said && BUSY.test(said)) {
          // It has given up for now, and the next player a minute later has it tried again.
          row.again = true
          await sleep(65000)
          await visit({ port: ports.backend, protocol: toProtocol(client), name: 'Later' }).then(v => { later = v.bot })
          said = await until(heard, within)
        }
        row.ms = Date.now() - began
        const after = await server.askProfile()
        Object.assign(row, { calls: after.calls - before.calls, busyMs: Math.round(after.calls * after.meanUs - before.calls * before.meanUs) / 1000, slowestMs: after.slowestMs, slowestBeforeMs: before.slowestMs, each })
        row.said = said ? said.replace(/^.*\[refract\] /, '') : 'nothing'
        if (values.sounds) {
          const sounds = await until(() => lines.find(l => SOUNDS.test(l) || NO_SOUNDS.test(l)), 300000)
          row.sounds = sounds ? sounds.replace(/^.*\[refract\] /, '') : 'nothing'
          row.soundsMs = Date.now() - began
        }
        await later?.quit()
        await bot.quit()
      } catch (e) {
        row.error = e.message
      } finally {
        await server.stop()
        await own?.stop()
      }
      const over = lines.filter(l => /ran over its time budget/.test(l))
      row.over = over.map(l => l.replace(/^.*budget: /, '').replace(/; report.*/, ''))
      row.inAMinute = mostInAMinute(over)
      rows.push(row)
      process.stderr.write(`${JSON.stringify(row)}\n`)
    }
  }
  writeJson(values.out, rows)
  const tooMany = r => values.sounds ? r.inAMinute > TURNS || !SOUNDS.test(r.sounds) : r.over.length
  return rows.some(r => r.error || tooMany(r) || r.files !== 'none' && ![JOINED, LARGE, /Beside/].some(l => l.test(r.said))) ? 1 : 0
})
