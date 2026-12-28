#!/usr/bin/env node
// The first player of a server that has just started, right in the middle of a world somebody has lived in. What Refract learns only once somebody is there, it learns while all of that comes to them.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { removeDir, startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { FORMAT } from '../lib/data-pack.js'
import { Guest, SEVERAL_FAULTS, Watch, loads, until } from '../lib/guests.js'
import { KINDS, LIVED_IN, batchesOf, functionsOf, writeFunctions } from '../lib/mobs-beside.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { PACKS_ON, READY, READY_WITHIN } from '../lib/survival/packs.js'
import { ServerView } from '../lib/survival/server.js'

const USAGE = `usage: node bin/first-player.js --task <name> [options]
A world with every kind of mob, all of them holding and wearing things, with item frames, displays, signs, heads and a village. The server starts in it, and one player joins, the first
one, right in the middle: on the first start with Refract while the packs are made, on the next once they are there, and then, saying yes to the pack and no, after a restart. After that once
for each dozen of the mobs, each time after a restart. Nobody may be thrown out, and Refract may have no fault in the server's log.

  --clients <a,b>   which versions, one after another. Default 1.9.4,1.16.5,1.21.8
  --kinds <a,b>     only these mobs
  --plugin <path>   default build/plugin/refract.calcite
  --calcite <exe>   default as in the survival suite
  --log-dir <dir>   the servers' logs
  --out <file>      what was found`

/** How long the first player stays, in ms. */
const STAYS = 4000

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' }, slot: { type: 'string' }, clients: { type: 'string', default: '1.9.4,1.16.5,1.21.8' }, kinds: { type: 'string' }, plugin: { type: 'string' }, calcite: { type: 'string' }, out: { type: 'string' }, 'log-dir': { type: 'string' }
  })
  const kinds = values.kinds ? KINDS.filter(k => values.kinds.split(',').includes(k)) : KINDS
  const plugin = path.resolve(values.plugin ?? path.join(repoRoot(), 'build/plugin/refract.calcite'))
  const port = portsFor(taskFrom(values)).backend
  const folder = path.resolve(values['log-dir'] ?? path.join(cacheRoot(), 'first-player', String(Date.now())))
  const batches = batchesOf(kinds)
  const functions = functionsOf(batches)
  const watch = new Watch()
  const dirs = []
  let joined = 0
  const start = (name, options) => startCalcite({ port, calcite: values.calcite, keep: true, copyLogTo: path.join(folder, `${name}.log`), gamemode: 'creative', properties: { difficulty: 'normal' }, calciteProperties: SEVERAL_FAULTS, ...options })
  /** A server in `dir`, one player who says `answer`, and what went wrong. `before` is run on its console first. The player must know of `least` entities. */
  const first = async (what, name, { dir, version, answer, whole, before, least, wait = true }) => {
    const backend = await start(name, { dir, ...whole ? { plugin, pluginConfig: `debug = true\n${PACKS_ON}` } : {} })
    watch.mark = 0
    const guest = new Guest(version, answer, port)
    const ready = () => backend.proc.lines.some(l => READY.test(l))
    try {
      loads(backend)
      const server = new ServerView(backend, 'Nobody')
      for (const command of before ?? []) await server.ask(command)
      if (wait && !await until(ready, READY_WITHIN)) throw new Error('the plugin made no packs')
      joined++
      await guest.join().catch(e => { guest.failed = e.message })
      if (!wait && !guest.failed) await until(ready, READY_WITHIN)
      await until(() => guest.failed || guest.answered, 20000)
      await sleep(STAYS)
      watch.look(`${version}, ${what}`, backend.proc.lines, [guest], least)
    } catch (e) {
      watch.say(`${version}, ${what}`, e.stack)
    } finally {
      await guest.leave()
      await backend.stop()
    }
    watch.look(`${version}, ${what}, as they leave`, backend.proc.lines, [])
  }
  try {
    fs.mkdirSync(folder, { recursive: true })
    const template = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-lived-in-'))
    dirs.push(template)
    writeFunctions(path.join(template, 'world'), functions, FORMAT)
    const backend = await start('lived-in', { dir: template })
    let there
    try {
      const server = new ServerView(backend, 'Nobody')
      for (const command of LIVED_IN) {
        const answer = (await server.askLoaded(command)).join(' / ')
        if (/<--\[HERE\]|Incorrect|Unknown|Invalid|failed|Failed|Unable|Could not/.test(answer)) watch.say('the world', `${command}: ${answer}`)
      }
      await server.ask('function beside:all/summon')
      await sleep(3000)
      there = Number(/(?:Test passed[.,] count: )(\d+)/i.exec((await server.ask('execute if entity @e[distance=0..40,x=0,y=-60,z=0]')).join())?.[1] ?? 0)
      console.log(`${there} entities within 40 blocks`)
    } finally {
      await backend.stop()
    }
    // A mob on another's back or a frame may be told of late, and what Refract draws beside them only makes it more.
    const least = Math.floor(there * 0.9)
    for (const version of values.clients.split(',')) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-first-player-'))
      dirs.push(dir)
      fs.cpSync(path.join(template, 'world'), path.join(dir, 'world'), { recursive: true })
      const at = { dir, version, least }
      await first('the first start, while the packs are made', `${version}-0`, { ...at, answer: 'yes', whole: true, wait: false })
      fs.rmSync(path.join(dir, 'plugins'), { recursive: true })
      await first('the first start, once the packs are there', `${version}-1`, { ...at, answer: 'yes', whole: true })
      await first('a restart', `${version}-2`, { ...at, answer: 'yes' })
      await first('a restart, without the pack', `${version}-3`, { ...at, answer: 'no' })
      for (const [n, batch] of batches.entries()) {
        await first(`a restart beside ${batch.map(m => m.kind + (m.baby ? ' (young)' : '')).join(' ')}`, `${version}-b${n}`, { dir, version, answer: 'yes', least: batch.length, before: ['kill @e[type=!player]', `function beside:b${n}/summon`] })
      }
    }
  } catch (e) {
    watch.say('the round', e.stack)
  } finally {
    for (const dir of dirs) await removeDir(dir)
  }
  const { problems } = watch
  console.log(`${problems.length ? 'FAIL' : 'ok'}: the first player ${joined} times on ${values.clients}, beside ${kinds.length} kinds of mob: ${problems.length} problems`)
  if (values.out) writeJson(values.out, { ok: !problems.length, clients: values.clients, kinds, joined, problems })
  return problems.length ? 1 : 0
})
