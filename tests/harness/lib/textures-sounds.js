// The newer sounds end to end: a server whose plugin fetches the recordings from Mojang when a player comes, makes the pack and has the server
// hand it out, and bots that take it, refuse it or lose it. It shows what a client is told to play and that its pack has the right
// recordings. What a game plays says only its own log (docs/dev/REAL_CLIENTS.md, `hears`).
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { removeDir, startCalcite } from './backend.js'
import { repoRoot } from './paths.js'
import { portsFor } from './ports.js'
import { JOINED, READY, SEVERAL_PACKS, SOUNDS_MADE as MADE, SOUNDS_WITH_OWN, TAKES_ONE, ownPack, packFaults, serveOwn } from './real-client/packs.js'
import { faultLines } from './survival/diagnostics.js'
import { MineflayerDriver } from './survival/driver-mineflayer.js'
import { ModernDriver } from './survival/driver-modern.js'
import { READY_WITHIN, until } from './textures.js'
import { gameVersionOf } from './versions.js'
import { read } from '../../../tools/textures/sounds.js'

/** What the plugin says when it couldn't make a pack with sounds. */
const NOT_MADE = /hear older sounds because (.*)/
/** What it says after a start, when the packs from before are up again. */
export const UP = /Newer sounds are ready for players on/
/** A call that took too long, so nothing it did has happened. Making a pack goes on after one, but late. */
export const DROPPED = /Plugin refract ran over its time budget/
/** A game that has no folder for packs crashes at the question, so by itself 1.8 isn't asked. A bot has none to lack. */
export const ON_1_8 = 'newer_textures_1_8 = true\n'
/** How long making one may take on a slow line. */
export const MADE_WITHIN = 240000

export const FAILED = 1 + 1
export const DECLINED = 1
export const LOADED = 0

/**
 * Joins as a game of `protocol` that says `answers(offer)` about each pack it is offered, and hears it as the server plays the sound `newer`, or all of a list.
 * Gives the offers, each with its pack, and `heard`, the names of the sounds.
 */
export async function visit ({ protocol, port, backend, logDir, log, username, newer, answers = () => LOADED, stays = async () => {} }) {
  const report = { protocol, parseErrors: [], handlerErrors: [] }
  const modern = protocol > 775
  const client = new (modern ? ModernDriver : MineflayerDriver)({ port, protocol, username, trace: path.join(logDir, `${username}.txt`), report, log })
  const [offers, heard] = [[], []]
  const packet = (name, p) => {
    if (name === 'resource_pack_send' || name === 'add_resource_pack') offers.push(take(p))
    // A client of 1.19.3 and later is told the name in place of the number, an older one in a packet of its own.
    const sound = { named_sound_effect: () => p.soundName, custom_sound_effect: () => p.soundName, sound_effect: () => p.sound?.data?.soundName ?? p.sound?.soundName ?? p.soundEvent?.resource }[name]?.()
    if (sound) heard.push(sound)
  }
  const take = async offer => {
    const reply = result => (modern ? client.client.send.bind(client.client) : client.wire.write.bind(client.wire))('resource_pack_receive', { hash: offer.hash, uuid: offer.uuid, result })
    const result = answers(offer)
    if (result === DECLINED) { reply(DECLINED); return { ...offer, result } }
    reply(3)
    const bytes = result === LOADED ? Buffer.from(await (await fetch(offer.url)).arrayBuffer()) : null
    reply(result)
    return { ...offer, result, bytes, sha1: bytes && crypto.createHash('sha1').update(bytes).digest('hex') }
  }
  if (modern) {
    client.observe = function (name, p) { packet(name, p); return ModernDriver.prototype.observe.call(this, name, p) }
  }
  const joined = client.connect(60000)
  if (!modern) for (const name of ['resource_pack_send', 'add_resource_pack', 'named_sound_effect', 'custom_sound_effect', 'sound_effect']) client.wire.on(name, p => packet(name, p))
  try {
    await joined
    await until(() => offers.length, 10000)
    // A second one comes right behind, or not at all.
    await sleep(1000)
    const packs = await Promise.all(offers)
    await sleep(500)
    for (const sound of [newer].flat()) {
      backend.command(`playsound minecraft:${sound} master ${username} ~ ~ ~`)
      await sleep(100)
    }
    await sleep(600)
    await stays()
    client.alive()
    return { packs: offers.length === packs.length ? packs : await Promise.all(offers), heard, faults: [...faultLines(backend.proc.lines, username), ...report.parseErrors.map(e => JSON.stringify(e)), ...report.handlerErrors.map(e => JSON.stringify(e))] }
  } finally {
    await client.quit()
  }
}

// What stands in a pack's name for what is in it, for one that no Refract makes.
export const AGED = '0011223344556677'

/** Makes the packs in `folder` those of an older Refract, which had other sounds. */
export function ageSounds (folder) {
  // A larger one has what tells its discs from others behind that.
  const aged = text => text.replace(/-[0-9a-f]{16}((?:[0-9a-f]{16})?\.zip)/g, `-${AGED}$1`)
  for (const name of fs.readdirSync(folder)) if (name !== aged(name)) fs.renameSync(path.join(folder, name), path.join(folder, aged(name)))
  const known = path.join(folder, 'known.txt')
  fs.writeFileSync(known, aged(fs.readFileSync(known, 'utf8')))
}

/**
 * A new server, and a player of each of `protocols` who comes, goes and comes back. The first visit has the pack without sounds and is asked
 * nothing more. From the second one on they get the sounds, also after the server was stopped and started, when nothing is fetched again. After an
 * update of Refract the packs are made anew before anybody comes.
 */
export async function runSounds ({ protocols, task, plugin, calcite, logDir, log }) {
  const { backend: port } = portsFor(task)
  fs.mkdirSync(logDir, { recursive: true })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-sounds-'))
  const made = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json'))).packs
  const [report, tables] = [{ ok: false, problems: [], runs: [], dropped: 0 }, read()]
  const files = path.join(dir, 'plugins', 'refract', 'files', 'textures')
  let backend
  const start = async (name, options) => {
    backend = await startCalcite({ port, calcite, dir, keep: true, sounds: true, pluginConfig: ON_1_8, copyLogTo: path.join(logDir, `${name}.log`), ...options })
    if (!await until(() => count(READY), READY_WITHIN)) throw new Error(`${name}: the packs did not come`)
  }
  const count = line => backend.proc.lines.filter(l => line.test(l)).length
  // One after another where the server makes something, so that what the log says is about this one.
  const each = async (when, one, atOnce = 3) => {
    const waiting = [...protocols]
    const next = async () => { while (waiting.length) await turn(when, one, waiting.shift()) }
    await Promise.all(Array.from({ length: atOnce }, next))
  }
  const turn = async (when, one, protocol) => {
    const run = { protocol, answer: `${when}, ${gameVersionOf(protocol)}`, problems: [] }
    const table = tables.find(t => t.protocols.includes(protocol))
    const textures = made.find(p => p.protocols.includes(protocol)).sha1
    const several = protocol >= SEVERAL_PACKS
    const base = { protocol, port, backend, logDir, log, newer: table.sounds[0], username: `${when.replace(/\W/g, '').slice(0, 9)}${protocol}` }
    try {
      const { packs, heard, faults } = await one({ ...base, several, run, textures })
      run.problems.push(...faults)
      // `with` is what the client ends up with.
      const taken = packs.filter(p => p.result === LOADED)
      const hears = heard.includes(`refract:${base.newer}`)
      const withSounds = taken.find(p => p.sha1 !== textures)
      if (hears !== Boolean(withSounds)) run.problems.push(`${withSounds ? 'it has the sounds' : 'it has no sounds'}, and is told to play ${heard.join(', ') || 'nothing'}`)
      if (withSounds) {
        run.kb = Math.round(withSounds.bytes.length / 1000)
        if (withSounds.hash !== withSounds.sha1) run.problems.push(`the pack was said to be ${withSounds.hash} and is ${withSounds.sha1}`)
        run.problems.push(...packFaults(withSounds.bytes, table, fs.readFileSync(path.join(files, `${textures}.zip`))).slice(0, 5))
      }
      run.offers = packs.map(p => p.sha1 === textures || p.hash === textures ? 'textures' : 'sounds').join(' ')
    } catch (e) {
      run.problems.push(e.message)
    }
    log(`  ${run.answer}: ${run.problems.join(' | ') || 'ok'} (${run.offers}${run.kb ? `, ${run.kb} KB` : ''}${run.madeAfter ? `, made in ${run.madeAfter} ms` : ''})`)
    report.runs.push(run)
  }
  const expect = (run, packs, want) => {
    const got = packs.map(p => p.hash === run.textures ? 'textures' : 'sounds').join(' ')
    if (got !== want) run.problems.push(`it was offered ${got || 'nothing'}, not ${want}`)
  }
  try {
    await start('first', { plugin })
    await each('the first visit', async ({ several, run, textures, ...o }) => {
      const before = count(MADE)
      const began = Date.now()
      const seen = await visit({ ...o, stays: async () => { if (!await until(() => count(MADE) > before || count(NOT_MADE), MADE_WITHIN)) run.problems.push('no pack was made') } })
      run.madeAfter = Date.now() - began
      expect({ ...run, textures, problems: run.problems }, seen.packs, 'textures')
      return seen
    }, 1)
    for (const l of backend.proc.lines) { const why = NOT_MADE.exec(l)?.[1]; if (why) report.problems.push(why) }
    const back = async ({ several, run, textures, ...o }) => {
      const seen = await visit(o)
      expect({ ...run, textures, problems: run.problems }, seen.packs, several ? 'textures sounds' : 'sounds')
      return seen
    }
    report.dropped = count(DROPPED)
    await each('the second visit', back)
    await each('a no', async ({ several, run, textures, ...o }) => {
      const seen = await visit({ ...o, answers: () => DECLINED })
      expect({ ...run, textures, problems: run.problems }, seen.packs, several ? 'textures sounds' : 'sounds')
      return seen
    })
    await each('a pack that is lost', async ({ several, run, textures, ...o }) => {
      const seen = await visit({ ...o, answers: offer => offer.hash === textures ? LOADED : FAILED })
      // It is offered once more, and up to 1.20.2 the one without the sounds comes in its place after that.
      expect({ ...run, textures, problems: run.problems }, seen.packs, several ? 'textures sounds sounds' : 'sounds sounds textures')
      return seen
    })
    await backend.stop()
    await start('again')
    if (!await until(() => count(UP), READY_WITHIN)) report.problems.push('the packs from before were not put up again')
    await each('after a restart', back)
    if (count(MADE)) report.problems.push('packs were made again after a restart')
    await backend.stop()
    ageSounds(path.join(files, 'sounds'))
    await start('updated')
    if (!await until(() => count(MADE) >= protocols.length || count(NOT_MADE), MADE_WITHIN + 20000 * protocols.length)) report.problems.push('the packs of an older Refract were not made anew')
    await each('after an update', back)
    const old = fs.readdirSync(path.join(files, 'sounds')).filter(name => name.includes(AGED))
    if (old.length) report.problems.push(`what an older Refract had made is still there: ${old.join(', ')}`)
    await backend.stop()
    await start('off', { pluginConfig: `newer_sounds = false\n${ON_1_8}` })
    await each('turned off', async ({ several, run, textures, ...o }) => {
      const seen = await visit(o)
      expect({ ...run, textures, problems: run.problems }, seen.packs, 'textures')
      return seen
    })
  } catch (e) {
    report.problems.push(e.stack)
  } finally {
    await backend?.stop()
    await removeDir(dir)
  }
  report.ok = report.problems.length === 0 && report.runs.length === 7 * protocols.length && report.runs.every(r => r.problems.length === 0)
  return report
}

/**
 * The same on a server that has a resource pack of its own, for those of `protocols` whose game holds only one. The first player of a version has the
 * server's own, and then one with the newer textures in it too. Whoever comes later has one pack with that, the newer textures and the newer sounds in it. A game that can't fetch it gets the
 * one without the sounds, and one that can't fetch that either gets the server's own.
 */
export async function runSoundsWithOwn ({ protocols, task, plugin, calcite, logDir, log }) {
  const { backend: port, spare: [web] } = portsFor(task)
  fs.mkdirSync(logDir, { recursive: true })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-sounds-own-'))
  const made = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json'))).packs
  const [report, tables] = [{ ok: false, problems: [], runs: [], dropped: 0 }, read()]
  const theirs = ownPack(gameVersionOf(protocols[0]), { files: 40 })
  const files = await serveOwn(web, theirs)
  const own = files.properties['resource-pack-sha1']
  // The SHA-1 of the pack with everything in it, for each version.
  const whole = new Map()
  let backend
  const count = line => backend.proc.lines.filter(l => line.test(l)).length
  const start = async (name, options) => {
    backend = await startCalcite({ port, calcite, dir, keep: true, sounds: true, pluginConfig: ON_1_8, properties: files.properties, copyLogTo: path.join(logDir, `${name}.log`), ...options })
    if (!await until(() => count(READY), READY_WITHIN)) throw new Error(`${name}: the packs did not come`)
  }
  const isWhat = (protocol, { hash }) => hash === own ? 'own' : hash === whole.get(protocol) ? 'everything' : 'both'
  /** One player of each version. `wanted` is what they are offered, one after the other, or says so of a protocol, and `lost(what)` says whether they can't fetch it. */
  const each = async (when, wanted, { lost = () => false, no = false, stays } = {}) => {
    for (const protocol of protocols) {
      const want = typeof wanted === 'string' ? wanted : wanted(protocol)
      const run = { protocol, answer: `${when}, ${gameVersionOf(protocol)}`, problems: [] }
      const table = tables.find(t => t.protocols.includes(protocol))
      const newer = table.sounds[0]
      try {
        const { packs, heard, faults } = await visit({
          protocol,
          port,
          backend,
          logDir,
          log,
          newer,
          username: `${when.replace(/\W/g, '').slice(0, 9)}${protocol}`,
          answers: offer => no ? DECLINED : lost(isWhat(protocol, offer)) ? FAILED : LOADED,
          stays: async () => { if (stays) await stays(run) }
        })
        run.problems.push(...faults)
        const got = packs.at(-1)
        if (when === 'the second visit') {
          run.kb = Math.round(got.bytes.length / 1000)
          whole.set(protocol, got.sha1)
          if (got.hash !== got.sha1) run.problems.push(`the pack was said to be ${got.hash} and is ${got.sha1}`)
          const textures = fs.readFileSync(path.join(dir, 'plugins', 'refract', 'files', 'textures', `${made.find(p => p.protocols.includes(protocol)).sha1}.zip`))
          run.problems.push(...packFaults(got.bytes, table, textures, theirs).slice(0, 5))
        }
        run.offers = packs.map(p => isWhat(protocol, p)).join(' ')
        if (run.offers !== want) run.problems.push(`it was offered ${run.offers || 'nothing'}, not ${want}`)
        const has = got?.result === LOADED && isWhat(protocol, got) === 'everything'
        if (heard.includes(`refract:${newer}`) !== has) run.problems.push(`${has ? 'it has the sounds' : 'it has no sounds'}, and is told to play ${heard.join(', ') || 'nothing'}`)
      } catch (e) {
        run.problems.push(e.message)
      }
      log(`  ${run.answer}: ${run.problems.join(' | ') || 'ok'} (${run.offers}${run.kb ? `, ${run.kb} KB` : ''}${run.madeAfter ? `, made in ${run.madeAfter} ms` : ''})`)
      report.runs.push(run)
    }
  }
  try {
    await start('own-first', { plugin })
    // Up to 1.13.2 a game that has a pack on gets no other one before it joins again.
    await each('the first visit', protocol => protocol <= TAKES_ONE ? 'own' : 'own both', {
      stays: async (run) => {
        const [began, before] = [Date.now(), report.runs.length]
        if (!await until(() => (count(JOINED) > before && count(SOUNDS_WITH_OWN) > before) || count(NOT_MADE), MADE_WITHIN)) run.problems.push('no pack with everything was made')
        run.madeAfter = Date.now() - began
      }
    })
    for (const l of backend.proc.lines) { const why = NOT_MADE.exec(l)?.[1]; if (why) report.problems.push(why) }
    // The first of all players comes before Refract knows that the server has a pack of its own, and one without it is begun for them.
    if (count(MADE) - count(SOUNDS_WITH_OWN) > 1) report.problems.push(`${count(MADE) - count(SOUNDS_WITH_OWN)} packs were made that nobody gets`)
    report.dropped = count(DROPPED)
    await each('the second visit', 'everything')
    await each('a no', 'everything', { no: true })
    await each('one is lost', 'everything everything both', { lost: what => what === 'everything' })
    await each('both lost', 'everything everything both own', { lost: what => what !== 'own' })
    await backend.stop()
    const asked = files.asked() + files.inParts()
    await start('own-again')
    if (!await until(() => count(UP) && count(JOINED) >= protocols.length, READY_WITHIN)) report.problems.push('the packs from before were not put up again')
    await sleep(3000)
    await each('after a restart', 'everything')
    if (count(MADE)) report.problems.push('packs were made again after a restart')
    if (files.asked() + files.inParts() !== asked) report.problems.push("the server's own pack was fetched again after a restart")
    await backend.stop()
    await start('own-off', { pluginConfig: `newer_sounds = false\n${ON_1_8}` })
    if (!await until(() => count(JOINED) >= protocols.length, READY_WITHIN)) report.problems.push('the packs without sounds were not put up again')
    await each('turned off', 'both')
  } catch (e) {
    report.problems.push(e.stack)
  } finally {
    await backend?.stop()
    await files.stop()
    await removeDir(dir)
  }
  report.ok = report.problems.length === 0 && report.runs.length === 7 * protocols.length && report.runs.every(r => r.problems.length === 0)
  return report
}
