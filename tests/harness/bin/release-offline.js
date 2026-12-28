#!/usr/bin/env node
// Trial, not for main: the first start of a server whose machine reaches nothing but itself. Linux, with sudo.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { startCalcite } from '../lib/backend.js'
import { cli, run, writeJson } from '../lib/cli.js'
import { repoRoot } from '../lib/paths.js'
import { portsFor, slotFor, taskFrom } from '../lib/ports.js'
import { MineflayerDriver } from '../lib/survival/driver-mineflayer.js'
import { ModernDriver } from '../lib/survival/driver-modern.js'
import { packsIn } from '../lib/texture-fetch.js'
import { until } from '../lib/textures.js'
import { gameVersionOf, toProtocol } from '../lib/versions.js'

run(async () => {
  const { values } = cli('usage: see the head of the file', { slot: { type: 'string' }, task: { type: 'string' }, inside: { type: 'string' }, clients: { type: 'string', default: '1.8.9,1.9.4,1.12.2,1.13.2,1.16.5,1.20.1,1.21.4,26.3,26.4.1' }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  const logDir = path.resolve(values['log-dir'])
  fs.mkdirSync(logDir, { recursive: true })
  const port = portsFor(slotFor(taskFrom(values))).backend
  const plugin = path.join(repoRoot(), 'build/plugin/refract.calcite')
  const problems = []
  const plain = lines => lines.filter(l => /refract/i.test(l)).map(l => l.replace(/\x1b\[[\d;]*m/g, '').slice(0, 500))
  const visits = async (backend, name) => {
    for (const protocol of values.clients.split(',').map(toProtocol)) {
      const rep = { parseErrors: [], handlerErrors: [] }
      const client = new (protocol > 775 ? ModernDriver : MineflayerDriver)({ port, protocol, username: `Off${protocol}`, trace: null, report: rep, log: console.log })
      const began = Date.now()
      let offers = 0
      if (protocol > 775) client.observe = function (n, p) { if (n === 'add_resource_pack') { offers++; client.client.send('resource_pack_receive', { uuid: p.uuid, result: 0 }) } return ModernDriver.prototype.observe.call(this, n, p) }
      try {
        const joined = client.connect(60000)
        if (protocol <= 775) client.wire.on(protocol < 765 ? 'resource_pack_send' : 'add_resource_pack', p => { offers++; client.wire.write('resource_pack_receive', { hash: p.hash, uuid: p.uuid, result: 0 }) })
        await joined
        const spawn = Date.now() - began
        await sleep(2000)
        client.alive()
        console.log(`  ${name}, ${gameVersionOf(protocol)}: in after ${spawn} ms, ${offers} packs`)
        if (spawn > 13000) problems.push(`${name}, ${gameVersionOf(protocol)} was in only after ${spawn} ms`)
      } catch (e) { problems.push(`${name}, ${gameVersionOf(protocol)}: ${e.message}`) }
      await client.quit()
      for (const e of [...rep.parseErrors, ...rep.handlerErrors]) problems.push(`${name}, ${gameVersionOf(protocol)}: ${JSON.stringify(e).slice(0, 300)}`)
    }
  }
  if (values.inside) {
    const dir = values.inside
    const gone = await fetch('https://piston-meta.mojang.com/').then(() => 'reached Mojang', e => e.cause?.code ?? e.message)
    console.log(`no network: ${gone}`)
    if (gone === 'reached Mojang') throw new Error('there is a network')
    const backend = await startCalcite({ port, dir, keep: true, sounds: true, plugin, copyLogTo: path.join(logDir, 'offline.log') })
    await visits(backend, 'offline')
    await sleep(100000)
    await visits(backend, 'offline, after a while')
    for (const l of plain(backend.proc.lines)) console.log(`  log: ${l}`)
    await backend.stop()
    fs.writeFileSync(path.join(logDir, 'inside.json'), JSON.stringify(problems))
    return 0
  }
  // Calcite's own first start takes Minecraft's data from the network, so another server has been there before.
  const first = await startCalcite({ port, copyLogTo: path.join(logDir, 'without-refract.log') })
  await first.stop()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-offline-'))
  const args = ['-E', 'env', `PATH=${process.env.PATH}`, 'unshare', '-n', 'sh', '-c', 'ip link set lo up && exec "$@"', 'sh', process.execPath, fileURLToPath(import.meta.url), '--slot', values.slot, '--clients', values.clients, '--inside', dir, '--log-dir', logDir]
  const { status } = spawnSync('sudo', args, { stdio: 'inherit' })
  spawnSync('sudo', ['chown', '-R', `${process.getuid()}:${process.getgid()}`, dir, logDir])
  if (status) problems.push(`the part without a network ended with ${status}`)
  if (fs.existsSync(path.join(logDir, 'inside.json'))) problems.push(...JSON.parse(fs.readFileSync(path.join(logDir, 'inside.json'), 'utf8')))
  // The network is back, and the server starts again.
  const again = await startCalcite({ port, dir, keep: true, sounds: true, copyLogTo: path.join(logDir, 'online.log') })
  const began = Date.now()
  if (!await until(() => again.proc.lines.some(l => /Newer textures are ready/.test(l)), 240000)) problems.push('no packs once the network was back')
  console.log(`the network is back: packs after ${Date.now() - began} ms, ${fs.readdirSync(packsIn(dir)).filter(f => f.endsWith('.zip')).length} of them`)
  await visits(again, 'online again')
  for (const l of plain(again.proc.lines)) console.log(`  log: ${l}`)
  await again.stop()
  writeJson(values.out, { problems })
  console.log(problems.length ? `\n${problems.length} problems:\n${problems.join('\n')}` : '\nnothing wrong')
  return problems.length ? 1 : 0
})
