#!/usr/bin/env node
// How soon older games have the land around them, when they join and when they are put somewhere else, and how long everything else the
// server says waits behind it. The numbers of two builds, one after the other on the same machine, say what a change does.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { startCalcite } from '../lib/backend.js'
import { cli, need, run, writeJson } from '../lib/cli.js'
import { buildFrom } from '../lib/evening/builds.js'
import { cacheRoot } from '../lib/paths.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { lineOf, startGate } from '../lib/real-client/gate.js'
import { worldOf } from '../lib/real-client/server.js'
import { ServerView } from '../lib/survival/server.js'
import { clientLibrary, toProtocol } from '../lib/versions.js'

const mc = createRequire(import.meta.url)('minecraft-protocol')

const USAGE = `usage: node bin/chunk-times.js --slot <n> --builds <a,b,..> [options]

  A build is a refract.calcite, a release such as v0.5.0, or the number of a run of real-client.yml. The last two are fetched with gh.

  --clients <a,b,..>  their versions, default 1.8.9,1.12.2,1.16.5,1.20.1
  --lines <a,b,..>    the lines they have, default 0,100/10: 100 ms late each way, and 10 Mbit/s to the game
  --view <chunks>     default 10
  --rounds <n>        how many times all of it, default 2
  --answers <what>    what the player does with the server's questions: at-once (default), late (each two seconds later), first (only to the first three), never
  --calcite <exe>     default as in the survival suite
  --log-dir <dir>     default tests/harness/.cache/chunk-times/<time>
  --out <file>        the numbers, default report.json in that folder`

/** Two places far from each other, whose land is there before anybody comes. */
const PLACES = [{ x: 0, z: 0 }, { x: 5000, z: 5000 }]
const EVERY = 100
/** So long after the last chunk nothing more comes. Refract waits three seconds for a game that says nothing (`PATIENCE` in `pace.calx`). */
const QUIET = { 'at-once': 2500, late: 6000, first: 6000, never: 6000 }
const LONGEST = 40000
const LATE = 2000

let visits = 0

/** A player who stands still and says what they get. Nobody has been there before: who comes back would be where they left. */
function player ({ port, protocol, view, answers }) {
  const lib = clientLibrary(protocol)
  const options = { host: '127.0.0.1', port, username: `Line${++visits}`, version: lib.version, auth: 'offline', hideErrors: true, checkTimeoutInterval: 60000 }
  const client = mc.createClient(options)
  if (lib.derived) options.protocolVersion = lib.announce
  const seen = { began: performance.now(), chunks: new Map(), late: new Map(), asked: 0, answered: 0, ended: null }
  client.on('error', e => { seen.ended ??= e.message })
  client.on('end', why => { seen.ended ??= String(why) })
  const answer = (name, fields) => {
    const n = seen.asked++
    const say = () => { if (!client.ended) { client.write(name, fields); seen.answered++ } }
    if (answers === 'at-once' || (answers === 'first' && n < 3)) say()
    else if (answers === 'late') setTimeout(say, LATE)
  }
  client.on('packet', (data, { name }) => {
    if (name === 'login') client.write('settings', { locale: 'en_US', viewDistance: view, chatFlags: 0, chatColors: true, skinParts: 127, mainHand: 1, enableTextFiltering: false, enableServerListing: true })
    else if (name === 'position') {
      if (protocol >= 107) client.write('teleport_confirm', { teleportId: data.teleportId })
      seen.at = { x: data.x, z: data.z }
      client.write('position_look', { x: data.x, y: data.y, z: data.z, yaw: data.yaw, pitch: data.pitch, onGround: false })
    } else if (name === 'transaction' && !data.accepted) answer('transaction', { windowId: data.windowId, action: data.action, accepted: true })
    else if (name === 'ping') answer('pong', { id: data.id })
    // 1.8 takes a chunk away with one that has nothing in it.
    else if (name === 'map_chunk' && !(protocol < 107 && data.bitMap === 0)) seen.chunks.set(`${data.x} ${data.z}`, performance.now())
    else if (name === 'map_chunk_bulk') for (const c of data.meta) seen.chunks.set(`${c.x} ${c.z}`, performance.now())
    else if (name === 'chat' || name === 'system_chat') {
      const n = /late (\d+)/.exec(JSON.stringify(data))?.[1]
      if (n) seen.late.set(Number(n), performance.now())
    }
  })
  return { client, seen }
}

/** Waits until no more chunks come, and gives how many came since `from` and when the 25th, half of them and the last did. */
async function land (seen, from, quiet) {
  for (;;) {
    await sleep(50)
    if (seen.ended) throw new Error(`the player is gone: ${seen.ended}`)
    const came = [...seen.chunks.values()].filter(at => at >= from).sort((a, b) => a - b)
    if (performance.now() - (came.at(-1) ?? from) < (came.length ? quiet : LONGEST)) continue
    const at = n => Math.round(came[Math.min(n, came.length) - 1] - from)
    return came.length ? { chunks: came.length, near: at(25), half: at(Math.ceil(came.length / 2)), last: at(came.length) } : { chunks: 0 }
  }
}

async function visit ({ server, port, line, protocol, view, answers, quiet = QUIET[answers] }) {
  const gate = await startGate({ port: port + 1, to: port, ...lineOf(line) })
  const { client, seen } = player({ port: gate.port, protocol, view, answers })
  const sent = []
  const says = setInterval(() => { sent.push(performance.now()); server.backend.command(`tellraw @a "late ${sent.length - 1}"`) }, EVERY)
  try {
    const join = await land(seen, seen.began, quiet)
    // The world is there from the first line on that arrives.
    const since = Math.min(...seen.late.keys())
    const waited = (a, b) => Math.round(Math.max(0, ...sent.map((at, n) => at >= a && at < b && n >= since ? (seen.late.get(n) ?? performance.now()) - at : 0)))
    join.waited = waited(0, performance.now() - 1000)
    const goes = performance.now()
    server.backend.command(`execute in minecraft:overworld run tp ${client.username} ${PLACES[1].x} 200 ${PLACES[1].z}`)
    const teleport = await land(seen, goes, quiet)
    teleport.waited = waited(goes, performance.now() - 1000)
    return { join, teleport, asked: seen.asked, answered: seen.answered }
  } finally {
    clearInterval(says)
    client.end('done')
    await gate.stop()
    await sleep(500)
  }
}

run(async () => {
  const { values } = cli(USAGE, {
    slot: { type: 'string' }, task: { type: 'string' }, builds: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.12.2,1.16.5,1.20.1' }, lines: { type: 'string', default: '0,100/10' },
    view: { type: 'string', default: '10' }, rounds: { type: 'string', default: '2' }, answers: { type: 'string', default: 'at-once' }, calcite: { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' }
  })
  need(values, ['builds'], USAGE)
  if (!(values.answers in QUIET)) throw new Error(`--answers is at-once, late, first or never, and not ${values.answers}`)
  const port = portsFor(taskFrom(values)).backend
  const dir = path.resolve(values['log-dir'] || path.join(cacheRoot(), 'chunk-times', String(Date.now())))
  const view = Number(values.view)
  const rows = []
  for (let round = 1; round <= Number(values.rounds); round++) {
    for (const [i, build] of values.builds.split(',').entries()) {
      const folder = path.join(dir, `${round}-${i + 1}`)
      fs.mkdirSync(folder, { recursive: true })
      const plugin = buildFrom(build, path.join(cacheRoot(), 'builds', build.replace(/\W/g, '')))
      const backend = await startCalcite({ port, plugin, calcite: values.calcite, gamemode: 'spectator', pluginConfig: 'newer_textures = false\nnewer_sounds = false\n', properties: { ...worldOf('natural'), 'view-distance': view }, copyLogTo: path.join(folder, 'backend.log') })
      try {
        const server = new ServerView(backend)
        await server.order('gamerule minecraft:spawn_mobs false')
        await server.order(`setworldspawn ${PLACES[0].x} 200 ${PLACES[0].z}`)
        for (const { x, z } of PLACES) {
          const [a, b] = [-16 * (view + 2), 16 * (view + 2)]
          for (const [fx, tx] of [[a, -1], [0, b]]) for (const [fz, tz] of [[a, -1], [0, b]]) await server.order(`forceload add ${x + fx} ${z + fz} ${x + tx} ${z + tz}`)
        }
        // The first to come waits for the game to make the land.
        await visit({ server, port, line: '0', protocol: 754, view, answers: 'at-once', quiet: 12000 })
        for (const version of values.clients.split(',')) {
          for (const line of values.lines.split(',')) {
            const row = { round, build, version, line, ...await visit({ server, port, line, protocol: toProtocol(version), view, answers: values.answers }) }
            rows.push(row)
            const told = ({ chunks, near, half, last, waited }) => `${chunks} chunks, 25 in ${near}, half in ${half}, all in ${last} ms, others waited ${waited}`
            console.log(`${build.slice(-24).padEnd(12)} ${version.padEnd(7)} ${line.padEnd(7)} joins: ${told(row.join)} | goes far: ${told(row.teleport)} | answered ${row.answered} of ${row.asked}`)
          }
        }
      } finally { await backend.stop() }
      writeJson(values.out || path.join(dir, 'report.json'), { view, answers: values.answers, rows })
    }
  }
  const counts = new Set(rows.map(r => `${r.version} ${r.line} ${r.join.chunks} ${r.teleport.chunks}`))
  return counts.size === new Set(rows.map(r => `${r.version} ${r.line}`)).size ? 0 : 1
})
