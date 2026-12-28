#!/usr/bin/env node
// Trial, not for main: a server that has run an older Refract, with its owner's settings, its packs and players who hold them, gets the new file.
//   release-update.js --slot 100 --before-url <address of refract.calcite> [--kill] --log-dir <dir> --out <file>
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { removeDir, startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { repoRoot } from '../lib/paths.js'
import { portsFor, slotFor, taskFrom } from '../lib/ports.js'
import { MineflayerDriver } from '../lib/survival/driver-mineflayer.js'
import { ModernDriver } from '../lib/survival/driver-modern.js'
import { packsIn } from '../lib/texture-fetch.js'
import { until } from '../lib/textures.js'
import { gameVersionOf, toProtocol } from '../lib/versions.js'

const READY = /Newer textures are ready/
const MADE = /who join from now on hear newer sounds as they are/
const NOT_MADE = /hear the closest old sounds for newer ones/
const UP = /Newer sounds are ready for players on/
const WITHIN = 300000
/** What stands in the world of 0.3.0 and has to stand there afterwards: put there, asked for. */
const WORLD = [
  ['forceload add 0 0 15 15'],
  ['fill 0 -51 0 15 -51 15 minecraft:stone'],
  ['setblock 2 -50 2 minecraft:copper_chest[facing=north]{Items:[{Slot:0b,id:"minecraft:mace",count:1,components:{"minecraft:enchantments":{"minecraft:density":3}}},{Slot:5b,id:"minecraft:resin_bricks",count:17}]}', 'data get block 2 -50 2'],
  ['setblock 4 -50 2 minecraft:pale_oak_sign[rotation=4]{front_text:{messages:["one","two","three","four"]}}', 'data get block 4 -50 2'],
  ['setblock 6 -50 2 minecraft:crafter{Items:[{Slot:4b,id:"minecraft:copper_ingot",count:9}]}', 'data get block 6 -50 2'],
  ['setblock 8 -50 2 minecraft:chest[facing=west]{Items:[{Slot:0b,id:"minecraft:diamond_sword",count:1,components:{"minecraft:custom_name":"Old friend","minecraft:damage":100}}]}', 'data get block 8 -50 2'],
  ['setblock 10 -50 2 minecraft:pale_oak_log[axis=x]', 'execute if block 10 -50 2 minecraft:pale_oak_log[axis=x]'],
  ['setblock 12 -50 2 minecraft:creaking_heart[axis=z]', 'execute if block 12 -50 2 minecraft:creaking_heart[axis=z]'],
  ['summon minecraft:copper_golem 4 -50 8 {NoAI:1b,PersistenceRequired:1b,CustomName:"Rusty",Tags:["mark"]}', 'data get entity @e[type=minecraft:copper_golem,tag=mark,limit=1] CustomName', 'data get entity @e[type=minecraft:copper_golem,tag=mark,limit=1] Pos'],
  ['summon minecraft:armor_stand 8 -50 8 {Tags:["mark"],equipment:{head:{id:"minecraft:copper_helmet",count:1}}}', 'data get entity @e[type=minecraft:armor_stand,tag=mark,limit=1] equipment']
]
const THINGS = ['give NAME minecraft:mace[minecraft:enchantments={"minecraft:density":2}] 1', 'give NAME minecraft:copper_ingot 33', 'give NAME minecraft:pale_oak_planks 64', 'give NAME minecraft:diamond_pickaxe[minecraft:damage=77,minecraft:custom_name="Digger"] 1', 'item replace entity NAME armor.chest with minecraft:copper_chestplate', 'item replace entity NAME weapon.offhand with minecraft:shield', 'experience set NAME 12 levels', 'spawnpoint NAME 7 -50 7']
const OF_PLAYER = ['Inventory', 'equipment', 'XpLevel', 'respawn', 'playerGameType']
/** What an owner of 0.3.0 may have changed. */
const OWNERS = { true_heights: 'true', newer_textures_displays: '300', newer_textures_1_8: 'true', newer_textures_1_8_message: 'false', newer_textures_joined_mb: '10', trace_lines_per_tick: '77', trace_skip: '["keep_alive", "map_chunk"]', trace_players: '["Steve"]' }

run(async () => {
  const { values } = cli('usage: see the head of the file', { slot: { type: 'string' }, task: { type: 'string' }, before: { type: 'string' }, 'before-url': { type: 'string', default: 'https://github.com/TrygveDev/refract/releases/download/v0.3.0/refract.calcite' }, clients: { type: 'string', default: '1.8.9,1.9.4,1.12.2,1.13.2,1.16.5,1.18.2,1.20.1,1.20.4,1.21.4,1.21.11,26.3' }, kill: { type: 'boolean', default: false }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  const logDir = path.resolve(values['log-dir'])
  fs.mkdirSync(logDir, { recursive: true })
  const port = portsFor(slotFor(taskFrom(values))).backend
  const plugin = path.join(repoRoot(), 'build/plugin/refract.calcite')
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-release-'))
  let before = values.before
  if (!before) { before = path.join(work, 'before.calcite'); fs.writeFileSync(before, Buffer.from(await (await fetch(values['before-url'])).arrayBuffer())) }
  const sum = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  console.log(`before ${sum(before)}, after ${sum(plugin)}, on ${os.cpus().length} x ${os.cpus()[0].model}`)
  const protocols = values.clients.split(',').map(toProtocol)
  const report = { problems: [], phases: [], visits: [] }
  const say = m => console.log(m)
  const wrong = m => { report.problems.push(m); say(`  WRONG ${m}`) }
  const calcite = undefined
  const files = dir => { const at = packsIn(dir); return fs.existsSync(at) ? fs.readdirSync(at).map(f => ({ f, bytes: fs.statSync(path.join(at, f)).size, at: fs.statSync(path.join(at, f)).mtimeMs })) : [] }
  const sizes = dir => { const all = files(dir); const zips = all.filter(x => x.f.endsWith('.zip')); return `${all.length} files of ${(all.reduce((n, x) => n + x.bytes, 0) / 1e6).toFixed(1)} MB, ${zips.length} packs of ${(zips.reduce((n, x) => n + x.bytes, 0) / 1e6).toFixed(1)} MB, the largest ${(Math.max(0, ...zips.map(x => x.bytes)) / 1e6).toFixed(1)}` }
  const start = async (dir, name, options = {}) => {
    const began = Date.now()
    const backend = await startCalcite({ port, calcite, dir, keep: true, sounds: true, viewDistance: 4, calciteProperties: { 'crash-guard': false }, copyLogTo: path.join(logDir, `${name}.log`), ...options })
    backend.began = began
    backend.count = re => backend.proc.lines.filter(l => re.test(l)).length
    if (backend.count(/refract didn't load/)) throw new Error(backend.proc.lines.find(l => /didn't load/.test(l)))
    say(`${name}: up after ${Date.now() - began} ms: ${backend.proc.lines.find(l => /Loaded plugin refract/.test(l))?.replace(/^.*?Loaded/, 'Loaded')}`)
    return backend
  }
  const ready = async (backend, name) => {
    if (!await until(() => backend.count(READY), WITHIN)) return wrong(`${name}: no packs within ${WITHIN / 1000} s`)
    say(`${name}: the packs are ready ${Date.now() - backend.began} ms after the start; ${sizes(backend.dir)}`)
  }
  const plain = lines => lines.filter(l => /refract/i.test(l) && !/trace /.test(l)).map(l => l.replace(/\x1b\[[\d;]*m/g, ''))
  const faults = (backend, name) => { for (const l of plain(backend.proc.lines).filter(l => /WARN|ERROR|fault|panick|budget|disabled/.test(l))) say(`  log of ${name}: ${l.slice(0, 400)}`) }

  /** Joins as a game that keeps packs by their hash, as Mojang's does, and fetches only those it hasn't. */
  const held = new Map(protocols.map(p => [p, new Set()]))
  const visit = async (backend, protocol, name, { stay = 2500, wait = null, inside = null } = {}) => {
    const offers = []
    const rep = { parseErrors: [], handlerErrors: [] }
    const username = `Up${protocol}`
    const client = new (protocol > 775 ? ModernDriver : MineflayerDriver)({ port, protocol, username, trace: null, report: rep, log: say })
    const got = { protocol, name, offers }
    const offered = async o => {
      const one = { hash: o.hash, at: Date.now() - began }
      offers.push(one)
      const reply = result => (protocol > 775 ? client.client.send.bind(client.client) : client.wire.write.bind(client.wire))('resource_pack_receive', { hash: o.hash, uuid: o.uuid, result })
      reply(3)
      if (held.get(protocol).has(o.hash)) one.had = true
      else {
        const bytes = Buffer.from(await (await fetch(o.url)).arrayBuffer())
        one.bytes = bytes.length
        const sha1 = crypto.createHash('sha1').update(bytes).digest('hex')
        if (sha1 !== o.hash) wrong(`${name}, ${gameVersionOf(protocol)}: ${o.url} is ${sha1}, said to be ${o.hash}`)
        held.get(protocol).add(o.hash)
      }
      reply(0)
    }
    const began = Date.now()
    if (protocol > 775) client.observe = function (n, p) { if (n === 'add_resource_pack') offered(p); return ModernDriver.prototype.observe.call(this, n, p) }
    try {
      const joined = client.connect(60000)
      if (protocol <= 775) client.wire.on(protocol < 765 ? 'resource_pack_send' : 'add_resource_pack', offered)
      await joined
      got.spawn = Date.now() - began
      await sleep(stay)
      if (wait) await until(wait, WITHIN)
      if (inside) await inside(username, protocol)
      await sleep(500)
      client.alive()
    } catch (e) { wrong(`${name}, ${gameVersionOf(protocol)}: ${e.message}`) }
    await client.quit()
    for (const e of [...rep.parseErrors, ...rep.handlerErrors]) wrong(`${name}, ${gameVersionOf(protocol)}: ${JSON.stringify(e).slice(0, 300)}`)
    got.fetched = offers.filter(o => !o.had).length
    report.visits.push(got)
    say(`  ${name}, ${gameVersionOf(protocol)}: in after ${got.spawn} ms, ${offers.map(o => `${o.hash.slice(0, 8)} ${o.had ? 'it has' : `fetched, ${(o.bytes / 1e6).toFixed(1)} MB`} at ${o.at}`).join(', ') || 'no pack'}`)
    return got
  }
  const each = async (backend, name, options) => { for (const p of protocols) await visit(backend, p, name, options?.(p)) }
  const config = dir => path.join(dir, 'plugins', 'refract', 'config.toml')
  const readConfig = dir => Object.fromEntries(fs.readFileSync(config(dir), 'utf8').split('\n').map(l => /^(\w+)\s*=\s*(.*?)\s*$/.exec(l)).filter(Boolean).map(m => [m[1], m[2]]))

  const ask = async (backend, line, re = /has the following (?:block|entity) data: (.*)$|(Test passed|Test failed.*|No entity was found|That position is not loaded|Found no elements.*)/) => {
    const from = backend.proc.lines.length
    backend.command(line)
    let hit = null
    await until(() => { for (const l of backend.proc.lines.slice(from)) { const m = re.exec(l.replace(/\x1b\[[\d;]*m/g, '')); if (m) { hit = m[1] ?? m[2]; return true } } return false }, 5000)
    return hit ?? 'no answer'
  }
  const world = async backend => { const seen = {}; for (const [, ...asks] of WORLD) for (const a of asks) seen[a] = await ask(backend, a); return seen }
  const things = async (backend, name) => { const seen = {}; for (const what of OF_PLAYER) seen[what] = await ask(backend, `data get entity ${name} ${what}`); return seen }
  const same = (was, is, of) => {
    let good = 0
    for (const [k, v] of Object.entries(was)) {
      if (/^(no answer|Test failed|No entity|That position|Found no)/.test(v)) wrong(`${of}: nothing to compare for "${k}" in 0.3.0: ${v}`)
      else if (is[k] !== v) wrong(`${of}: "${k}" was ${v.slice(0, 500)} and is ${String(is[k]).slice(0, 500)}`)
      else good++
    }
    say(`  ${of}: ${good} of ${Object.keys(was).length} the same as in 0.3.0`)
  }

  const main = async () => {
    const dir = path.join(work, 'server')
    let backend = await start(dir, 'old-1', { plugin: before })
    await ready(backend, 'old-1')
    // The first visit has Refract make the sounds of that version.
    await each(backend, 'old, first visit', p => { if (p === 47) return {}; const n = backend.count(MADE) + backend.count(NOT_MADE); return { wait: () => backend.count(MADE) + backend.count(NOT_MADE) > n } })
    await each(backend, 'old, second visit')
    say(`with sounds: ${sizes(dir)}`)
    faults(backend, 'old-1')
    await backend.stop()
    // The owner edits the file 0.3.0 wrote.
    let text = fs.readFileSync(config(dir), 'utf8')
    for (const [k, v] of Object.entries(OWNERS)) { const line = new RegExp(`^${k}\\s*=.*$`, 'm'); if (!line.test(text)) wrong(`0.3.0 wrote no ${k}`); text = text.replace(line, `${k} = ${v}`) }
    fs.writeFileSync(config(dir), text)
    backend = await start(dir, 'old-2')
    await ready(backend, 'old-2')
    for (const [line] of WORLD) { backend.command(line); await sleep(300) }
    const players = {}
    await each(backend, 'old, with settings', () => ({
      inside: async name => {
        backend.command(`tp ${name} 7.5 -50 7.5`)
        for (const line of THINGS) backend.command(line.replaceAll('NAME', name))
        await sleep(1500)
        players[name] = await things(backend, name)
      }
    }))
    await sleep(1000)
    const stood = await world(backend)
    say(`  the world of 0.3.0: ${JSON.stringify(stood).slice(0, 3000)}`)
    say(`  a player of 0.3.0: ${JSON.stringify(Object.values(players)[0]).slice(0, 2000)}`)
    faults(backend, 'old-2')
    await backend.stop()
    const old = files(dir)

    fs.rmSync(path.join(dir, 'plugins', 'refract.calcite'))
    backend = await start(dir, 'new-1', { plugin })
    // Whoever is there first comes while the packs are made.
    await visit(backend, 754, 'new, at once', { stay: 3000, wait: () => backend.count(READY) })
    await ready(backend, 'new-1')
    const wants = plain(backend.proc.lines).find(l => /Settings:/.test(l))
    say(`  ${wants}`)
    await until(() => backend.count(UP) + backend.count(MADE), 120000)
    let last = 0
    await until(() => { const n = backend.proc.lines.length; if (n !== last) { last = n; backend.quiet = Date.now() } return Date.now() - backend.quiet > 20000 }, 240000)
    for (const l of plain(backend.proc.lines).filter(l => /ound/.test(l))) say(`  ${l}`)
    say(`new-1: nothing more is made ${backend.quiet - backend.began} ms after the start; ${sizes(dir)}`)
    const now = files(dir)
    say(`  of ${old.length} files ${old.filter(o => now.some(n => n.f === o.f && n.at === o.at)).length} were kept, ${old.filter(o => !now.some(n => n.f === o.f)).length} are gone, ${now.filter(n => !old.some(o => o.f === n.f)).length} are new`)
    const [had, has] = [OWNERS, readConfig(dir)]
    for (const [k, v] of Object.entries(had)) if (has[k] !== v) wrong(`the owner's ${k} = ${v} is ${has[k]} after the update`)
    say(`  settings after the update: ${Object.entries(has).map(e => e.join('=')).join(', ')}`)
    same(stood, await world(backend), 'the world after the update')
    await each(backend, 'new, first visit', () => ({ inside: async (name, p) => { if (players[name]) same(players[name], await things(backend, name), `${gameVersionOf(p)}'s player after the update`) } }))
    await each(backend, 'new, second visit')
    await each(backend, 'new, third visit')
    faults(backend, 'new-1')
    await backend.stop()
    backend = await start(dir, 'new-2')
    await ready(backend, 'new-2')
    await sleep(3000)
    same(stood, await world(backend), 'the world after one more start')
    await each(backend, 'new, after a restart', () => ({ inside: async (name, p) => { if (players[name]) same(players[name], await things(backend, name), `${gameVersionOf(p)}'s player after one more start`) } }))
    faults(backend, 'new-2')
    await backend.stop()
    for (const v of report.visits.filter(v => /second|third|restart/.test(v.name) && v.name.startsWith('new') && v.fetched)) say(`  NOTE ${v.name}, ${gameVersionOf(v.protocol)} fetched ${v.fetched} more`)
  }

  const whole = dir => {
    for (const { f } of files(dir).filter(x => /^[0-9a-f]{40}\.zip$/.test(x.f))) {
      const got = crypto.createHash('sha1').update(fs.readFileSync(path.join(packsIn(dir), f))).digest('hex')
      if (`${got}.zip` !== f) wrong(`${f} is ${got}`)
    }
  }
  const kills = async () => {
    // From nothing, and in the middle of an update.
    for (const from of ['nothing', '0.3.0']) {
      for (const ms of [300, 1500, 4000, 8000]) {
        const dir = path.join(work, `kill-${from}-${ms}`)
        const name = `kill-${from}-${ms}`
        if (from !== 'nothing') {
          const old = await start(dir, `${name}-old`, { plugin: before })
          await ready(old, `${name}-old`)
          await old.stop()
          fs.rmSync(path.join(dir, 'plugins', 'refract.calcite'))
        }
        let backend = await start(dir, `${name}-1`, { plugin })
        const there = await until(() => backend.proc.lines.some(l => /Fetching the textures/.test(l)) || backend.count(READY), 20000)
        await sleep(ms)
        say(`${name}: ${there ? '' : 'never began to fetch, '}ended by force ${backend.count(READY) ? 'after' : 'before'} the packs were ready; ${sizes(dir)}`)
        backend.proc.child.kill('SIGKILL')
        await until(() => !backend.proc.alive(), 10000)
        await backend.stop()
        backend = await start(dir, `${name}-2`)
        await ready(backend, `${name}-2`)
        whole(dir)
        for (const p of [754, 769, 778]) { held.get(p)?.clear(); if (!held.has(p)) held.set(p, new Set()); const v = await visit(backend, p, name); if (!v.fetched) wrong(`${name}: no pack for ${gameVersionOf(p)}`) }
        faults(backend, `${name}-2`)
        await backend.stop()
        await removeDir(dir)
      }
    }
    // While the sounds of a version are made.
    for (const ms of [500, 2500, 6000]) {
      const [dir, name] = [path.join(work, `kill-sounds-${ms}`), `kill-sounds-${ms}`]
      let backend = await start(dir, `${name}-1`, { plugin })
      await ready(backend, `${name}-1`)
      const first = visit(backend, 754, `${name}, who is thrown out by it`, { stay: 60000 })
      await sleep(1500 + ms)
      say(`${name}: ended by force ${backend.count(MADE) ? 'after' : 'before'} the sounds were there; ${sizes(dir)}`)
      backend.proc.child.kill('SIGKILL')
      await first
      report.problems.pop()
      await backend.stop()
      backend = await start(dir, `${name}-2`)
      await ready(backend, `${name}-2`)
      whole(dir)
      const n = backend.count(MADE)
      await visit(backend, 754, `${name}, again`, { stay: 1000, wait: () => backend.count(MADE) > n || backend.count(UP) })
      const v = await visit(backend, 754, `${name}, and back`)
      if (!v.offers.length) wrong(`${name}: no pack`)
      faults(backend, `${name}-2`)
      await backend.stop()
      await removeDir(dir)
    }
  }
  try { await (values.kill ? kills() : main()) } catch (e) { wrong(e.stack) }
  writeJson(values.out, report)
  say(report.problems.length ? `\n${report.problems.length} problems:\n${report.problems.join('\n')}` : '\nnothing wrong')
  await removeDir(work)
  return report.problems.length ? 1 : 0
})
