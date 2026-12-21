#!/usr/bin/env node
// Survival digging through the packaged plugin: the console places one block at a time beside a
// bot of each client version, the bot digs it as its own client would (start, a swing each tick,
// finish after the time its version computes), and the server's console says whether the block is
// gone. Mineflayer's view alone proves nothing here: it removes the block locally when it sends
// the finish, so every result is the server's.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { cli, run, writeJson } from '../lib/cli.js'
import { startCalcite } from '../lib/backend.js'
import { consoleLiftFor, translationFaults } from '../lib/e2e.js'
import { portsFor, taskFrom } from '../lib/ports.js'
import { cacheRoot, repoRoot } from '../lib/paths.js'
import { clientLibrary, gameVersionOf, toProtocol } from '../lib/versions.js'
import { prepareRegistry } from '../lib/bot.js'

const require = createRequire(import.meta.url)
const mineflayer = require('mineflayer')

const DEFAULT_BLOCKS = 'birch_log,birch_planks,birch_leaves,oak_log,oak_planks,oak_leaves,dirt,sand,cobblestone'

const USAGE = `usage: node bin/dig-probe.js (--task <name> | --slot <n>) [options]

Digs blocks in survival, one client version after another, each on a fresh Calcite server with
Refract installed. Passes when the server's own console reports every block gone.

  --clients <a,b,...>  client versions, default 47
  --blocks <a,b,...>   server block names to place and dig, default ${DEFAULT_BLOCKS}
  --cancel             also start and cancel a dig, which must leave the block in place
  --early              also finish a dig after a tenth of its time, which the server must refuse
  --drops              also throw one held item and then the stack (the digging packet's other actions)
  --plugin <path>      default build/plugin/refract.calcite
  --calcite <exe>      default $REF/calcite-server/calcite/calcite[.exe]
  --timeout <ms>       per block, on top of its dig time, default 8000
  --log-dir <dir>      default tests/harness/.cache/dig-probe/<time>, one folder per client
  --out <file>         where the summary goes (default standard output)`

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

/** Runs `command` on the console and returns the first new log line matching `re`. */
async function ask (backend, command, re, timeoutMs = 5000) {
  const from = backend.proc.lines.length
  backend.command(command)
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const hit = backend.proc.lines.slice(from).find(l => re.test(l))
    if (hit) return hit
    if (Date.now() > deadline) throw new Error(`no answer to "${command}"`)
    await sleep(25)
  }
}

/** Whether the server has `block` at that place, by its own `execute if block`. */
async function serverHas (backend, at, block) {
  const line = await ask(backend, `execute if block ${at.x} ${at.y} ${at.z} minecraft:${block}`, /Test (passed|failed)/)
  return line.includes('Test passed')
}

function tracer (client, file) {
  const t0 = Date.now()
  const fd = fs.openSync(file, 'w')
  const brief = new Set(['map_chunk', 'map_chunk_bulk', 'registry_data', 'tags', 'declare_commands', 'declare_recipes', 'unlock_recipes', 'advancements', 'update_light', 'player_info'])
  const text = (data) => {
    const s = JSON.stringify(data, (_k, v) => typeof v === 'bigint' ? v.toString() : (v && v.type === 'Buffer' ? `<${v.data.length} bytes>` : v))
    return s.length > 300 ? s.slice(0, 300) + '...' : s
  }
  const line = (dir, name, data) => fs.writeSync(fd, `${String(Date.now() - t0).padStart(6)} ${dir} ${name}${brief.has(name) ? '' : ' ' + text(data)}\n`)
  client.on('packet', (data, meta) => { if (meta.state === 'play') line('S>C', meta.name, data) })
  const write = client.write
  client.write = function (name, params) {
    if (client.state === 'play') line('C>S', name, params)
    return write.call(this, name, params)
  }
  client.once('end', () => { try { fs.closeSync(fd) } catch {} })
}

async function probe ({ client, task, plugin, calcite, blocks, extras, timeoutMs, logDir, log }) {
  const protocol = toProtocol(client)
  const port = portsFor(task).backend
  fs.mkdirSync(logDir, { recursive: true })
  const report = { client: gameVersionOf(protocol), protocol, ok: false, error: null, digs: [], extras: [], faults: [] }
  const logFile = path.join(logDir, 'backend.log')
  const backend = await startCalcite({ port, calcite, plugin, gamemode: 'survival', copyLogTo: logFile })
  let bot = null
  try {
    if (!backend.proc.lines.some(l => /Loaded plugin refract /.test(l))) throw new Error('Refract failed to load')
    const lib = clientLibrary(protocol)
    const options = { host: '127.0.0.1', port, username: 'DigProbe', version: lib.version, auth: 'offline', hideErrors: true, checkTimeoutInterval: 60000 }
    bot = mineflayer.createBot(options)
    prepareRegistry(bot.registry, protocol)
    if (lib.derived) options.protocolVersion = lib.announce
    tracer(bot._client, path.join(logDir, 'trace.txt'))
    let ended = null
    bot.on('kicked', (reason) => { ended = `kicked: ${typeof reason === 'string' ? reason : JSON.stringify(reason)}` })
    bot.on('end', (reason) => { ended ??= `ended: ${reason}` })
    bot.on('error', (e) => log(`bot error: ${e.message}`))
    await Promise.race([
      new Promise(resolve => bot.once('spawn', resolve)),
      sleep(20000).then(() => { throw new Error(ended ?? 'no spawn within 20 s') })
    ])
    await bot.waitForChunksToLoad()
    await sleep(1000)
    if (bot.game.gameMode !== 'survival') throw new Error(`the bot is in ${bot.game.gameMode}, not survival`)
    const lift = consoleLiftFor('calcite', protocol)
    const feet = bot.entity.position.floored()
    // Beside the bot, at the height of its feet: in reach, in view and on the ground.
    const seen = feet.offset(2, 0, 0)
    const at = { x: seen.x, y: seen.y - lift, z: seen.z }
    report.position = { client: { x: feet.x, y: feet.y, z: feet.z }, lift, target: at }

    const place = async (name) => {
      backend.command(`setblock ${at.x} ${at.y} ${at.z} minecraft:${name}`)
      const deadline = Date.now() + 5000
      while (bot.blockAt(seen)?.name === 'air') {
        if (Date.now() > deadline) throw new Error(`${name} never reached the client`)
        await sleep(25)
      }
      await sleep(250)
      return bot.blockAt(seen)
    }
    const packets = (since) => fs.readFileSync(path.join(logDir, 'trace.txt'), 'utf8').split('\n').slice(since)
    const traceLength = () => fs.readFileSync(path.join(logDir, 'trace.txt'), 'utf8').split('\n').length - 1

    for (const name of blocks) {
      if (ended) throw new Error(ended)
      const dig = { block: name, shown: null, digMs: null, serverBroke: false, clientSawAir: false, restored: false, error: null }
      report.digs.push(dig)
      try {
        const block = await place(name)
        dig.shown = block.name + (block.metadata ? `:${block.metadata}` : '')
        dig.digMs = bot.digTime(block)
        const mark = traceLength()
        let update = null
        const onUpdate = (_old, now) => { update = now?.name ?? null }
        bot.on(`blockUpdate:${seen}`, onUpdate)
        // mineflayer's dig resolves on the server's air update; one that never comes is the fault.
        const dug = bot.dig(block, true).then(() => true, (e) => { dig.error = e.message; return false })
        const done = await Promise.race([dug, sleep(dig.digMs + timeoutMs).then(() => false)])
        if (!done && !dig.error) {
          dig.error = 'the server never sent the block as air'
          try { bot.stopDigging() } catch {}
        }
        await sleep(500)
        bot.off(`blockUpdate:${seen}`, onUpdate)
        dig.clientSawAir = done
        dig.serverBroke = await serverHas(backend, at, 'air')
        dig.restored = update !== null && update !== 'air'
        dig.sent = packets(mark).filter(l => / C>S block_dig /.test(l)).map(l => l.trim())
        dig.received = packets(mark).filter(l => / S>C (block_change|multi_block_change|acknowledge_player_digging|block_break_animation) /.test(l)).map(l => l.trim())
      } catch (e) {
        dig.error = e.message
      }
      log(`${name} (shown as ${dig.shown}, ${dig.digMs} ms): ${dig.serverBroke ? 'broken' : 'NOT broken'}${dig.error ? ` (${dig.error})` : ''}`)
      backend.command(`setblock ${at.x} ${at.y} ${at.z} minecraft:air`)
      backend.command('kill @e[type=minecraft:item]')
      await sleep(300)
    }

    if (extras.cancel) {
      const extra = { name: 'cancel', ok: false, error: null }
      report.extras.push(extra)
      try {
        const block = await place('oak_planks')
        bot._client.write('block_dig', { status: 0, location: block.position, face: 1, sequence: bot._nextSequence?.() ?? 0 })
        await sleep(600)
        bot._client.write('block_dig', { status: 1, location: block.position, face: 1, sequence: 0 })
        // Longer than the block's whole dig time: a cancel taken for anything else would show.
        await sleep(bot.digTime(block) + 1500)
        extra.ok = await serverHas(backend, at, 'oak_planks')
        if (!extra.ok) extra.error = 'the block broke after a cancelled dig'
      } catch (e) { extra.error = e.message }
      log(`cancel: ${extra.ok ? 'pass' : `FAIL (${extra.error})`}`)
      backend.command(`setblock ${at.x} ${at.y} ${at.z} minecraft:air`)
      await sleep(300)
    }

    if (extras.early) {
      const extra = { name: 'early finish', ok: false, error: null, restoredAs: null }
      report.extras.push(extra)
      try {
        const block = await place('oak_planks')
        const full = bot.digTime(block)
        let update = null
        const onUpdate = (_old, now) => { update = now?.name ?? null }
        bot._client.write('block_dig', { status: 0, location: block.position, face: 1, sequence: bot._nextSequence?.() ?? 0 })
        await sleep(Math.round(full / 10))
        bot._client.write('block_dig', { status: 2, location: block.position, face: 1, sequence: bot._nextSequence?.() ?? 0 })
        // What a client does on finishing: it takes the block out of its own world.
        bot._updateBlockState(block.position, 0)
        bot.on(`blockUpdate:${seen}`, onUpdate)
        await sleep(1000)
        const still = await serverHas(backend, at, 'oak_planks')
        extra.restoredAs = update
        // Vanilla keeps an early finish and breaks the block once it is dug through (its
        // delayed destroy), so either the block stands and the client was told, or it went.
        await sleep(full + 1500)
        bot.off(`blockUpdate:${seen}`, onUpdate)
        const later = await serverHas(backend, at, 'air')
        extra.afterOneSecond = still ? 'standing' : 'gone'
        extra.afterDigTime = later ? 'gone' : 'standing'
        extra.clientSees = bot.blockAt(seen)?.name ?? null
        extra.ok = extra.clientSees === (later ? 'air' : block.name)
        if (!extra.ok) extra.error = `the server has ${later ? 'air' : 'the block'}, the client ${extra.clientSees}`
      } catch (e) { extra.error = e.message }
      log(`early finish: ${extra.ok ? 'pass' : `FAIL (${extra.error})`}`)
      backend.command(`setblock ${at.x} ${at.y} ${at.z} minecraft:air`)
      backend.command('kill @e[type=minecraft:item]')
      await sleep(300)
    }

    if (extras.drops) {
      const count = async () => {
        const line = await ask(backend, 'clear DigProbe minecraft:cobblestone 0', /Found (\d+) matching|No items were found/)
        const m = /Found (\d+) matching/.exec(line)
        return m ? Number(m[1]) : 0
      }
      const extra = { name: 'drops', ok: false, error: null, counts: [] }
      report.extras.push(extra)
      try {
        // Far enough that the thrown items are not picked straight back up while counting.
        backend.command('item replace entity DigProbe hotbar.0 with minecraft:cobblestone 16')
        await sleep(600)
        bot.setQuickBarSlot(0)
        await sleep(300)
        extra.counts.push(await count())
        bot._client.write('block_dig', { status: 4, location: { x: 0, y: 0, z: 0 }, face: 0, sequence: 0 })
        await sleep(400)
        extra.counts.push(await count())
        bot._client.write('block_dig', { status: 3, location: { x: 0, y: 0, z: 0 }, face: 0, sequence: 0 })
        await sleep(400)
        extra.counts.push(await count())
        extra.ok = extra.counts.join(',') === '16,15,0'
        if (!extra.ok) extra.error = `held cobblestone went ${extra.counts.join(' → ')}, expected 16 → 15 → 0`
      } catch (e) { extra.error = e.message }
      log(`drops: ${extra.ok ? 'pass' : `FAIL (${extra.error})`}`)
    }
    if (ended) throw new Error(ended)
  } catch (e) {
    report.error = e.message
  } finally {
    try { bot?.quit() } catch {}
    await sleep(300)
    await backend.stop()
  }
  report.faults = translationFaults(fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '')
  report.ok = !report.error && report.faults.length === 0 && report.digs.every(d => d.serverBroke && !d.error) && report.extras.every(e => e.ok)
  fs.writeFileSync(path.join(logDir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  return report
}

run(async () => {
  const { values } = cli(USAGE, {
    task: { type: 'string' },
    slot: { type: 'string' },
    clients: { type: 'string', default: '47' },
    blocks: { type: 'string', default: DEFAULT_BLOCKS },
    cancel: { type: 'boolean' },
    early: { type: 'boolean' },
    drops: { type: 'boolean' },
    plugin: { type: 'string' },
    calcite: { type: 'string' },
    timeout: { type: 'string', default: '8000' },
    'log-dir': { type: 'string' },
    out: { type: 'string' }
  })
  const log = (m) => process.stderr.write(`[dig-probe] ${m}\n`)
  const task = taskFrom(values)
  const plugin = values.plugin || path.join(repoRoot(), 'build', 'plugin', 'refract.calcite')
  if (!fs.existsSync(plugin)) throw new Error('Run bash plugin/build.sh first or supply --plugin')
  const logDir = values['log-dir'] || path.join(cacheRoot(), 'dig-probe', String(Date.now()))
  const summary = { ok: true, plugin, logDir, clients: [] }
  for (const client of values.clients.split(',').map(s => s.trim()).filter(Boolean)) {
    const protocol = toProtocol(client)
    log(`${gameVersionOf(protocol)} (${protocol})`)
    const report = await probe({
      client,
      task,
      plugin,
      calcite: values.calcite,
      blocks: values.blocks.split(',').map(s => s.trim()).filter(Boolean),
      extras: { cancel: values.cancel, early: values.early, drops: values.drops },
      timeoutMs: Number(values.timeout),
      logDir: path.join(logDir, String(protocol)),
      log: (m) => log(`  ${m}`)
    })
    summary.clients.push(report)
    if (!report.ok) summary.ok = false
    log(`${report.client}: ${report.ok ? 'PASS' : 'FAIL'}${report.error ? ` (${report.error})` : ''}`)
  }
  writeJson(values.out, summary)
  return summary.ok ? 0 : 1
})
