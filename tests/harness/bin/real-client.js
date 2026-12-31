#!/usr/bin/env node
// Mojang's own client, on a hidden display, against a disposable server. Runs in CI only:
// .github/workflows/real-client.yml, and docs/dev/REAL_CLIENTS.md on how to ask for a run.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cli, need, run } from '../lib/cli.js'
import { putInTrial } from '../lib/trial-packs.js'
import { translationFaults, leftCleanly } from '../lib/e2e.js'
import { NEWEST } from '../lib/entity-table.js'
import { visit } from '../lib/pack-visitor.js'
import { withFiles } from '../lib/plugin-pack.js'
import { portsFor } from '../lib/ports.js'
import { toProtocol } from '../lib/versions.js'
import { GUI_SCALE, LOADED, REFUSED, serverList, sleep, startClient, within } from '../lib/real-client/client.js'
import { startDisplay, toolsReady } from '../lib/real-client/display.js'
import { galleryOf } from '../lib/real-client/gallery.js'
import { lineOf, startGate } from '../lib/real-client/gate.js'
import { asDrawn, compareLooks, looksOf, recordedLooks } from '../lib/real-client/looks.js'
import { allTurnedUp, asksWhatIsHeard, earsFor, recordingsOf, soundLines } from '../lib/real-client/heard.js'
import { connects, errors, inScene, inWords, newTroubles, rawKeys, troubles, withoutBroken, withoutLateItems, withoutSoundEngine, withoutUnread } from '../lib/real-client/logs.js'
import { install } from '../lib/real-client/mojang.js'
import { ANSWERS, BY_CHAT, COPIED, DISCS_FETCHED, DISCS_MADE, DROPPED, JOINED, LARGER_MADE, LARGER_WITH_OWN, OFFERED_LATE, OWN_SENT, READY, SAID_OF_A_PACK, SAYS_IT_FAILED, SEVERAL_PACKS, SOUNDS_KEPT, SOUNDS_MADE, SOUNDS_WITH_OWN, TAKES_ONE, THINKS_MS, answerPack, breaker, discsIn, expected, isAnswer, itemsOf, kindOf, largestDiscs, newerSounds, ownFiles, ownPack, packFor, putInByHand, putPlayersIn, readsTrace, serveOwn } from '../lib/real-client/packs.js'
import { another } from '../lib/real-client/other.js'
import { Crowd, besideEachOther, waits } from '../lib/real-client/waits.js'
import { onlineChat, startAccount, startKeys, takesAccount, takesChatKey } from '../lib/real-client/account.js'
import { fromMiddle, loading, makePlayer, meanOf } from '../lib/real-client/player.js'
import { SCENARIOS, sceneFrom } from '../lib/real-client/scenarios.js'
import { calciteServer, freshServer, vanillaServer, worldOf } from '../lib/real-client/server.js'
import { MOST, NAMES, meeting, sceneForAll, shared, together } from '../lib/real-client/several.js'
import { eachOther } from '../lib/real-client/each-other.js'
import { pairs } from '../lib/real-client/pairs.js'
import { FEET } from '../lib/real-client/tour.js'
import { serversBehindVelocity, velocityPort, visitBoth } from '../lib/real-client/velocity.js'
import { stopwatch, timesInWords } from '../lib/real-client/times.js'
import { packsIn, slowMojang } from '../lib/texture-fetch.js'

const USAGE = `usage: node bin/real-client.js --version <game version> --out <dir> [options]

Starts Mojang's client for one version on a display of its own, joins a server and plays the
scenarios. Linux only. Writes logs, screenshots, report.json and summary.md to --out.

  --scenario <a,b,...>  join, survival, or the path of a scene file (default join). Or tour, alone: a visit to a
                        server with nothing set up but refract.calcite in plugins/, with the pack accepted.
                        Or online-chat, alone: a server in online mode with a login service of ours, and
                        online-chat-any the same with enforce-secure-profile=false, and
                        online-chat-older with unsigned-chat-for-older-versions=true. From 1.16.5 to
                        1.21.11, but for 1.19.3 and 1.19.4.
                        Or velocity, alone: two servers behind a Velocity, with the pack accepted. The player goes
                        from one to the other and back. From 1.13.2
                        Or restart, alone and with --no-control: the server restarts twice under the player, who
                        stays on. Takes a Calcite that hands on players a plugin translates for
                        Or together, alone: --version is then several, separated by commas, on one server, and
                        their players leave it and join it again in the same second. each-other is the same,
                        but they sneak, eat, ride, sleep and so on, and take pictures of each other. In pairs two and two
                        of them fight, trade, write to each other, use a shelf and share boats. With one scene file
                        they play it beside each other. With --pack yes they all take the packs
  --no-control          skip the first run, on Mojang's own server of that version without
                        Refract, whose log says which warnings are the client's own
  --plugin <path>       default build/plugin/refract.calcite
  --calcite <exe>       default $REF/calcite-server/calcite/calcite
  --settings <file>     a config.toml for Refract (default: debug mode with the packet trace,
                        and no packs unless --pack is given)
  --stay <ms>           how long the join scenario stays, default 35000
  --size <w>x<h>        the screen, default 1280x720
  --downloads <dir>     where Mojang's files go; never upload or cache it (default: a temporary folder)
  --tools <file>        wait for this file before the display is started: install-display.sh is still at work
  --slot <n>            which ports and which hidden display to use, default 100. Two at once need one each
  --budget <ms>         on a tour: count a call of Refract that takes longer than this as a fault
  --latency <ms>        how late each way is, default 0. 100/10: and the way to the game carries 10 Mbit/s
  --pack <what>         wait for Refract's resource packs, and when the game asks about one say yes or
                        no. broken: say yes, and the download fails. once: say yes, and the first download
                        breaks off. sounds/sounds, own-sounds/textures+sounds: these break off, each as often as it is there. own: say yes, on a server that
                        has a pack of its own, with pink diamonds, and where a player with a game that
                        holds only one pack has been before. plugin: the same with another plugin that has
                        files for the game, in a scene with "beside": ["pack"]. early: say yes, and join
                        while the packs are still being made. late: the same, and they take so long that
                        the game asks in the middle of the scene, at its step 'question'. asked and by-hand: for scenes about the
                        message on 1.8. sounds: say yes, on a server where somebody with that version has been
                        before, so the pack with the newer sounds is there too. The settings have to turn the
                        packs on for the version, and but for yes, no, broken and once trace what is sent
  --against <file>      with --scenario waits: another refract.calcite. Both are played twice, in turns.
                        With a scene that has the step update: the older one its server begins with
  --others <n>          with --scenario waits: how many bots come in at the same moment, over the same line
  --slot <n>            picks the ports, default 100`

const NAME = 'RefractReal'
/** How many ms a join may stand still, with not a byte from the game, before the mouse moves. */
const STANDS_STILL = 5000

const minorOf = (version) => {
  const [major, minor] = version.split('.').map(Number)
  return major === 1 ? minor : major
}

/**
 * One client on one server. Everything it finds goes in the report it returns. With others on the same server it has a
 * `name` of its own, `serverLog` is theirs too, and it is started in its `turn`: `begin` says when, and it calls `over`.
 */
async function session ({ installed, version, kind, options = {}, scenarios, out, work, port, number, size, latencyMs, mbit, startServer, to = port, account, keys, tools, baseline, pack = null, ears = null, untouched = false, scene = false, belongs = [], name = NAME, serverLog = path.join(out, 'server.log'), turn, others = null, discs = true, newer = null, log }) {
  const report = { version, server: kind, java: installed.java.name, ok: false, error: null, joinedMs: null, checks: [], shots: [], troubles: [], rawKeys: [], faults: [], crashes: [], cleanLeave: null, stages: [] }
  const stage = stopwatch(report.stages)
  fs.mkdirSync(out, { recursive: true })
  const clientLog = path.join(out, 'client.log')
  let display, server, client, gate, own, mojang, crowd
  let played = 0
  // How many downloads a scene lets break off.
  let broke = 0
  let player = null
  const recorded = recordedLooks()[version]
  // Where in the client's log its player went out of the game.
  const leaves = []
  const want = pack ? expected(version, pack.answer, { untouched, sounds: pack.sounds, comes: pack.comes, breaks: pack.breaks, alone: pack.alone }) : null
  try {
    stage('the server and its packs')
    const dir = path.join(work, `server-${kind}`)
    if (pack?.answer === 'own') own = await serveOwn(port + 2, pack.dead ? undefined : ownPack(version, pack.changes))
    const joined = new RegExp(`${name}.* joined the game`)
    // The last parts of the file the packs are made from are there two seconds after the player, who waits for the
    // pack until then. All of it at that point is too much for a machine that draws the game with its processor.
    // `late`: each of them takes eight seconds, so the player is let in and looks around before the pack is there.
    // Who asks sooner is told to come again: the plugin takes a fetch for lost after ten seconds, and its next ones are smaller.
    const late = pack?.comes === 'late'
    const early = late || pack?.comes === 'early'
    let comes
    const came = new Promise(resolve => { comes = resolve })
    if (early) mojang = await slowMojang(port + 3, () => came.then(() => sleep(late ? 8000 : 2000)), { atOnce: 16, most: 8800 })
    server = await startServer({ port, dir, logFile: serverLog, properties: own?.properties, source: mojang?.source })
    if (early) server.waitFor(joined, 600000).then(comes, () => {})
    else if (pack && !pack.alone) await server.waitFor(READY, 60000)
    const heard = pack?.sounds && newerSounds(version).length
    if (want?.own === 0 || want?.copy || heard) {
      // The pack of both, the copy and the one with the newer sounds are made for the first player with such a game, who doesn't have them yet.
      const { bot } = await visit({ port, protocol: toProtocol(version), name: 'First' })
      if (want.own === 0) await server.waitFor(JOINED, 60000).catch(() => { throw new Error('no pack of both was made') })
      if (want.copy) await server.waitFor(COPIED, 60000).catch(() => { throw new Error('no copy of the other pack was made') })
      if (heard) await server.waitFor(want.own === 0 ? SOUNDS_WITH_OWN : SOUNDS_MADE, 120000).catch(() => { throw new Error('no pack with the newer sounds was made') })
      if (heard && discs && largestDiscs(version).length) await server.waitFor(DISCS_MADE, 120000).catch(() => { throw new Error('no pack with the largest music discs was made') })
      await bot.quit()
    }
    stage('the display')
    if (tools) await toolsReady(tools)
    for (const line of ['time set 6000', 'weather clear']) server.command(line)
    display = await startDisplay({ ...size, dir: path.join(work, 'display'), number })
    await turn?.begin
    stage('the game, until it is in')
    const began = Date.now()
    // Another player may have been there. What is said of the client begins here.
    const before = server.lines.length
    log(`starting the client on ${installed.java.name}`)
    // The client gives up on a silent server after 30 seconds, and one that is let in before it has loaded crashes or can't be
    // asked anything. So on a machine that takes longer it starts again without a server, and joins by its menu when it has loaded.
    let starting = false
    const covered = () => loading(meanOf(display.part(2, 2, 8, 8)))
    const open = async () => {
      const loaded = await client.waitFor(LOADED, 25000).then(() => true, () => false)
      if (loaded || !client.alive()) return await sleep(1000)
      log('the game has not loaded after 25 s, so it starts again and joins by its menu')
      starting = true
      await client.proc.stop(5000)
      gate.hangUp()
      start({ byMenu: true })
      starting = false
      await client.joinByMenu(() => within(30000, () => !covered())).catch(e => log(`it could not join by its menu: ${e.message}`))
    }
    gate = await startGate({ port: port + 1, to, latencyMs, mbit, open, losePacks: pack?.answer === 'broken', breaks: pack?.breaks && breaker(pack.breaks, packFor(version).sha1) })
    // 1.8.7 to 1.8.9 crash on their first server pack if this folder is missing (docs/dev/LEGACY_TEXTURES.md).
    const game = path.join(work, `client-${kind}`, 'game')
    if (others !== null) crowd = new Crowd({ count: others, port: port + 4, to, protocol: toProtocol(version), line: { latencyMs, mbit, road: gate.road }, log })
    // They come from the servers themselves then, and not through the proxy.
    if (server.packs) gate.packs = server.packs
    const makeFolder = () => fs.mkdirSync(path.join(game, 'server-resource-packs'), { recursive: true })
    if (pack && !untouched && minorOf(version) === 8 && !BY_CHAT.includes(pack.answer)) makeFolder()
    // From 1.20 on the game finds the server it joins at first in the list, and keeps the yes to its pack there. Up
    // to 1.16.5 it crashes on a yes to any server's pack if it joined that way and the list has a server in it.
    const usesList = untouched && toProtocol(version) >= 763
    const writeList = () => {
      fs.mkdirSync(game, { recursive: true })
      fs.writeFileSync(path.join(game, 'servers.dat'), serverList('Refract', `127.0.0.1:${gate.port}`))
    }
    if (usesList) writeList()
    const byHand = pack?.answer === 'by-hand' ? await putInByHand({ version, port, game }) : pack?.playersOwn ? putPlayersIn({ version, game }) : {}
    const trialPack = process.env.TRIAL_PACK ? await putInTrial({ version, port, game, jar: installed.values.classpath.split(':').at(-1), variant: process.env.TRIAL_PACK }) : null
    if (trialPack) byHand.resourcePacks = '["file/trial.zip"]'
    const start = (more) => {
      report.starts = (report.starts ?? 0) + 1
      client = startClient(installed, { display, dir: path.join(work, `client-${kind}`), logFile: clientLog, name, server: { host: '127.0.0.1', port: gate.port }, account: account?.client, keys: keys?.origin, options: { ...options, ...byHand }, sounds: Boolean(ears), ...more })
    }
    // A game up to 1.19.4 that is told its server at start forgets the yes to a pack, and asks again when another comes in the world.
    // One that joins by its menu keeps it, as a player's does.
    if (crowd) await server.handlers()
    start({ byMenu: Boolean(pack && (pack.answer === 'own' && pack.comes || pack.answer === 'broken' || pack.breaks || pack.byMenu) && toProtocol(version) < 763) })
    await client.joinByMenu()
    const picture = (name) => { display.shot(path.join(out, 'shots', name)); report.shots.push(name) }
    let questions = 0
    const loadedMs = []
    const faults = []
    // Where in the client's log the last pack was loaded.
    let loadedAt = 0
    const loads = async (from, why) => {
      await client.waitFor(LOADED, crowd ? 300000 : 60000, from).catch(() => { throw new Error(why) })
      loadedAt = client.lines.findIndex((l, i) => i >= from && LOADED.test(l)) + 1
    }
    // A game that holds one pack puts the old one away before it fetches the next, and says then too that it has loaded.
    const loadsFetched = async (packs, why) => {
      if (!await within(60000, () => gate.packs.length >= packs)) throw new Error('the client did not fetch the pack')
      await loads(client.lines.length, why)
      // The screen that hides the world meanwhile goes away slowly, and pictures come next. 1.16.5 loads all of it once more after that
      // when a pack comes before the one it had is loaded.
      await within(10000, () => !covered())
      const again = () => client.lines.findIndex((l, i) => i >= loadedAt && /Reloading ResourceManager/.test(l))
      if (await within(4000, () => again() >= 0)) {
        await loads(again(), why)
        await within(10000, () => !covered())
      }
    }
    // It has the pack by now, and must not say any longer that one couldn't be fetched: a game under that question does nothing the scene asks for.
    const afterAll = async () => {
      await within(10000, () => !covered())
      await sleep(1500)
      picture('00-fetched-after-all.png')
    }
    const reply = async (thinksMs = 2000) => {
      // Nobody can answer under the screen the game loads its own things behind, which goes away slowly on a slow machine.
      await within(10000, () => !covered())
      await sleep(thinksMs)
      client.focus()
      questions++
      picture(`00-question-${questions}.png`)
      const trial = process.env.TRIAL_LOADS && questions === 1 ? { ...weighGame(client, 'before') } : null
      const [from, asked, fetched] = [client.lines.length, Date.now(), gate.packs.length]
      crowd?.go()
      const timed = trial && timesLoad(client, server, from)
      await answerPack({ client, display, version, answer: pack.answer })
      // On a busy machine the question can come after the answer, which then goes nowhere. One that arrived shows: the
      // client fetches the pack, or loads the one it has. The server's own pack doesn't come through the gate.
      const taken = () => gate.packs.length > fetched || client.lines.slice(from).some(l => LOADED.test(l))
      for (let again = 0; !['no', 'own'].includes(pack.answer) && !await within(6000, taken) && again < 5; again++) {
        log('the client does not fetch the pack, answering again')
        await answerPack({ client, display, version, answer: pack.answer })
      }
      await sleep(1000)
      picture(`00-question-${questions}-answered.png`)
      if (pack.answer === 'no' && trialPack) {
        // It loads all of it again with F3 and T, as it does when a server's pack comes.
        const all = []
        for (let i = 0; i < 4; i++) {
          await sleep(3000)
          const timed = timesLoad(client, server, client.lines.length)
          display.keyDown('F3')
          await sleep(100)
          display.key('t')
          await sleep(100)
          display.keyUp('F3')
          all.push(await timed)
        }
        await sleep(3000)
        fs.writeFileSync(process.env.TRIAL_LOADS, JSON.stringify({ all, ...weighGame(client, 'rss'), models: trialPack.made, files: trialPack.files, bytes: trialPack.bytes, packed: trialPack.packed }))
      }
      if (pack.answer === 'no') return
      if (want.none || pack.answer === 'broken') {
        // Both tries. A game that says so asks then whether the player goes on: once, as the second fetch takes that away.
        await within(10000, () => gate.packs.length >= want.fetched)
        await sleep(1500)
        picture('00-download-failed.png')
        if (SAYS_IT_FAILED(version)) await answerPack({ client, display, version, answer: 'yes' })
        return
      }
      // What follows is about the game with the pack, so not before it has it.
      await loads(from, 'the client said yes and had not loaded the pack a minute later').catch((e) => {
        // The scene then shows what a player is left with whose download broke off.
        if (!pack.breaks && !pack.dead) throw e
        faults.push(e.message)
      })
      if (pack.breaks && pack.answer !== 'own') await afterAll()
      loadedMs.push(Date.now() - asked)
      await sleep(500)
      if (trial) {
        Object.assign(trial, await timed)
        await sleep(5000)
        Object.assign(trial, weighGame(client, 'rss'))
        trial.more = trial.rss - trial.before
        trial.bytes = (await (await fetch(`http://127.0.0.1:${gate.port}/${gate.packs[0]}`)).arrayBuffer().catch(() => null))?.byteLength
        fs.writeFileSync(process.env.TRIAL_LOADS, JSON.stringify(trial))
      }
    }
    if (want?.early) {
      // Refract has nothing to do for the server's own version, so its trace doesn't say that the pack went out. The game asks a moment after it has connected.
      const untold = toProtocol(version) === NEWEST
      await (untold ? client.waitFor(/Connecting to /, 300000) : server.waitFor(OWN_SENT, 300000, before))
      if (untold) await sleep(8000)
      // Who comes while the packs are made answers soon: Mojang's file waits for them, and the plugin gives a fetch less time than that.
      await (pack.comes ? reply() : reply(THINKS_MS))
    }
    // Some versions show why they left and log nothing, so the server's word counts too. The
    // reason is then in the picture.
    const left = new RegExp(`${name}.* lost connection: `)
    // Where this visit begins in the two logs. A player can leave and join again.
    let since = { client: 0, server: 0 }
    // For whoever wonders later why somebody never got in: where the game stands, and what came through its door.
    const stuck = async (at) => {
      const told = gate.told(at)
      fs.appendFileSync(path.join(out, 'join-that-hangs.txt'), `${new Date().toISOString()}: not in. What each thread does stands in client.log, from line ${client.lines.length + 1}.\n${told.join('\n') || 'The game has not come to the door.'}\n`)
      await client.threads()
    }
    // Not before the join has stood still for a while, and with a line each time, so that one can count how often it does (client.js).
    let moved = 0
    const moveOn = (at) => {
      if (Date.now() - moved < STANDS_STILL || !gate.silent(at, STANDS_STILL) || !client.moveOn()) return
      moved = Date.now()
      report.stoodStill = (report.stoodStill ?? 0) + 1
      log(`a join stood still for ${STANDS_STILL / 1000} s ${kind === 'calcite' ? 'with Refract' : 'on Mojang\'s own server'}, so the mouse moves: number ${report.stoodStill} of this visit`)
    }
    const gaveUp = () => client.lines.slice(since.client).find(l => REFUSED.test(l)) ?? server.lines.slice(since.server).find(l => left.test(l))
    while (!server.lines.some(l => joined.test(l))) {
      if (!client.alive() && !starting) throw new Error('the client ended before it joined')
      if (gaveUp()) throw new Error(`the client did not get in: ${gaveUp().slice(0, 400)}`)
      if (Date.now() - began > 300000) {
        await stuck(began)
        throw new Error('the client did not join within 5 minutes')
      }
      moveOn(began)
      await sleep(200)
    }
    if (pack) {
      if (early && !late && (want.late || want.unasked)) {
        await server.waitFor(OFFERED_LATE, 60000).catch(() => { throw new Error('the client was let in without a pack: they took too long to make') })
      }
      await crowd?.come()
      for (let i = 0; i < want.late; i++) await reply()
      for (let i = want.unasked; i > 0; i--) {
        const why = 'the client had not loaded the pack beside the server\'s own a minute after it joined'
        await (pack.comes ? loadsFetched(want.fetched - i + 1, why) : loads(loadedAt, why))
      }
      if (pack.breaks && pack.answer === 'own') {
        // The one of both broke off. A game that holds one pack then loads the server's own again and says so: that it takes the one, that it
        // couldn't fetch it, that it takes the other and that it has it. 1.20.1 and 1.20.2 ask in between whether to go on without it.
        const said = () => {
          const lines = server.lines.slice(before)
          const at = lines.findIndex(l => OFFERED_LATE.test(l))
          return at < 0 ? 0 : lines.slice(at).filter(l => SAID_OF_A_PACK.test(l)).length
        }
        if (toProtocol(version) < SEVERAL_PACKS && !await within(180000, () => said() >= 4)) throw new Error('the client did not say that it has the server\'s own pack again')
        await afterAll()
      }
      if (!questions) {
        await sleep(3000)
        client.focus()
        picture('00-no-question.png')
      }
    }
    // A word from the server that comes out in the client's own log: the client is in the game,
    // reads what it is sent and shows it.
    const hears = async () => {
      for (let i = 0; i < 30; i++) {
        server.command(`say ready ${i}`)
        if (await client.waitFor(/\[CHAT\].*ready \d/, 2000, since.client).then(() => true, () => false)) return
        if (!client.alive()) throw new Error('the client ended as it joined')
        if (gaveUp()) throw new Error(`the client left again: ${gaveUp().slice(0, 400)}`)
      }
      throw new Error('the client joined, but never showed what the server said')
    }
    await hears().finally(() => { report.joinedMs = Date.now() - began })
    if (pack) {
      const wrong = [...faults]
      if (gate.packs.length !== want.fetched) wrong.push(`the client fetched ${gate.packs.length} of Refract's packs, not ${want.fetched}`)
      // Refract offers the one that broke off once more, and no other in its place. A game fetches those of one offer in an order of its own.
      const names = gate.packs.map(name => name.startsWith(packFor(version)?.sha1) ? 'textures' : 'sounds').sort().join(', ')
      if (want.packs && names !== [...want.packs].sort().join(', ')) wrong.push(`the client fetched ${names}`)
      const at = (line) => server.lines.findIndex(l => line.test(l))
      if (early && at(READY) >= 0 && at(READY) < at(joined)) wrong.push('the packs were ready before the client joined')
      if (client.lines.some(l => DROPPED.test(l))) wrong.push('the client dropped all packs, as it could not read one')
      if (own && own.asked() !== want.own) wrong.push(`the client asked ${own.asked()} times for the server's own pack, not ${want.own}`)
      report.checks.push({ name: `pack: ${pack.answer}`, ok: !wrong.length, error: wrong.join('; ') || null, notes: { questions, loadedMs } })
    }
    client.focus()
    await sleep(1500)
    turn?.over()
    log(`in the game after ${Math.round(report.joinedMs / 1000)} s`)
    // Another pack is there by the time `made` is over, and a game up to 1.13.2 hears nothing of it while its player is in the world.
    const keepsPack = async (before, made) => {
      const from = client.lines.length
      await made()
      await sleep(10000)
      const loaded = client.lines.slice(from).find(l => /Reloading ResourceManager/.test(l))
      if (gate.packs.length !== before || loaded) throw new Error(`the game took its pack off in the world: ${loaded ?? 'it fetched another'}`)
    }
    // A player who has read the message makes the folder while the game runs, and then says yes.
    const question = async () => {
      makeFolder()
      const before = gate.packs.length
      if (own && toProtocol(version) <= TAKES_ONE) return keepsPack(before, () => server.waitFor(JOINED, 180000))
      // It is there some 100 s after the join, and the scene can be at this step 15 s after that.
      if (late) await server.waitFor(OFFERED_LATE, 180000).catch(() => { throw new Error('the client was not offered the pack in the world') })
      // Who has the server's own by then has said yes already.
      if (own) await loadsFetched(before + 1, 'the client had not loaded the pack a minute after it was offered')
      else await reply()
      if (gate.packs.length !== before + 1) throw new Error('the client did not fetch the pack')
    }
    const shotsDir = path.join(out, 'shots')
    // Without a record there is nothing to wait for.
    player = makePlayer({ client, server, display, shotsDir, report, log, question, lost: gaveUp, fits: asDrawn(recorded, shotsDir) })
    player.ears = ears
    // How many packs the game has asked for on the game's port, and how often it has loaded its things since line `from` of its log.
    player.packs = () => gate.packs.length
    player.discs = () => client.lines.filter(l => DISCS_FETCHED.test(l)).length
    player.loads = (from) => client.lines.slice(from).filter(l => /Reloading ResourceManager/.test(l)).length
    player.loadedMs = loadedMs
    player.largerMade = async (ms) => {
      const asked = Date.now()
      await server.waitFor(own ? LARGER_WITH_OWN : LARGER_MADE, ms).catch(() => { throw new Error('no larger pack was made') })
      return Date.now() - asked
    }
    player.breaksOff = (times) => {
      broke += times
      gate.breaksOff(() => times-- > 0)
    }
    player.answers = (answer) => { pack.answer = answer }
    player.other = another(name => visit({ port, protocol: kind === 'calcite' ? NEWEST : toProtocol(version), name }))
    const seesList = async ({ byTitle } = {}) => {
      // The game takes the server's pack off first, and says when it has read its own things again. The loading screen goes
      // away slowly then and takes no clicks. Several games on one machine take longer to get there.
      const [began, most, from] = [Date.now(), turn ? 9000 : 5000, leaves.at(-1)]
      const reloads = () => client.lines.findIndex((l, i) => i >= from && /Reloading ResourceManager/.test(l))
      if (!turn && await within(1500, () => reloads() >= 0)) await client.waitFor(LOADED, most, reloads()).catch(() => {})
      if (turn) await sleep(most)
      else await player.sees([2, 2], colour => !loading(colour), Math.max(0, most - (Date.now() - began)))
      await sleep(300)
      if (byTitle) {
        await player.clickAt(fromMiddle(display, [0, Math.floor(size.height / GUI_SCALE / 4) + 82 - size.height / GUI_SCALE / 2]))
        await sleep(1500)
      }
      player.shot('the server list')
      since = { client: client.lines.length, server: server.lines.length }
    }
    // In by the first server of the list, which is on the screen. `ready` is waited for before the click that joins.
    player.enter = async ({ joined: heard, ready, seen } = {}) => {
      // Out of the game its pack goes, and on a slow machine the list is still under the loading screen, which takes no
      // clicks. A player clicks again. The game says "Connecting to" as soon as it has taken one. A double click on the
      // server would do too, but a game that draws slowly may not take it as one.
      const taken = () => client.lines.slice(since.client).some(connects)
      const half = size.height / GUI_SCALE / 2
      const clicks = Date.now()
      for (let n = 0; n < 6 && !taken(); n++) {
        if (n) log('the game took no click on the server, so once more')
        await player.clickAt(fromMiddle(display, [0, 54 - half]))
        if (!n) await ready?.()
        await player.clickAt(fromMiddle(display, [-104, half - 42]))
        for (let waited = 0; waited < 4000 && !taken(); waited += 100) await sleep(100)
      }
      const asks = questions && !usesList
      // About a server's own pack the game asks on the way in, from 1.20.2 on.
      if (asks && want.early) {
        await server.waitFor(OWN_SENT, 60000, since.server)
        await reply()
      }
      const watch = setInterval(() => moveOn(clicks), 500)
      await server.waitFor(joined, 60000, since.server).catch(async e => {
        await stuck(clicks)
        throw e
      }).finally(() => clearInterval(watch))
      heard?.()
      if (asks && !want.early) await reply()
      await hears()
      await player.seesGame()
      seen?.()
      await sleep(1000)
    }
    // Out by the last button of the game's menu, to the list of servers.
    player.leave = async () => {
      const middle = [0, Math.floor(size.height / GUI_SCALE / 4) + 114 - size.height / GUI_SCALE / 2]
      const from = server.lines.length
      if (!usesList) writeList()
      // A game that still loads the world takes no key, and one that is busy opens its menu late.
      await player.seesGame()
      for (let n = 0; n < 3; n++) {
        display.key('Escape')
        if (await player.seesWindow(4000)) break
      }
      player.shot('the game\'s menu')
      since = { client: client.lines.length, server: Infinity }
      leaves.push(client.lines.length)
      await player.clickAt(fromMiddle(display, middle))
      player.worldChanged()
      await server.waitFor(new RegExp(`${name} lost connection: Disconnected`), 10000, from)
      // 1.8.0 goes to its title screen, 1.8.9 to the list.
      await seesList({ byTitle: version === '1.8' })
    }
    player.leaveAndJoin = async () => {
      await player.leave()
      await player.enter()
      player.shot('joined again')
    }
    // To another server behind the same proxy, as a player asks for it. Gives back how long that took, in ms.
    player.toServer = async (where) => {
      const from = server.servers[where].lines.length
      await client.say(`/server ${where}`)
      const asked = Date.now()
      server.goes(where)
      since = { client: client.lines.length, server: from }
      // 1.20.2 forgets its pack on the way, and may ask about the next.
      if (!await within(8000, () => server.lines.slice(from).some(l => joined.test(l)))) {
        picture(`00-question-on-the-way-to-${where}.png`)
        await answerPack({ client, display, version, answer: 'yes' })
      }
      await server.waitFor(joined, 40000, from)
      const took = Date.now() - asked
      await hears()
      player.worldChanged()
      await player.seesGame()
      await sleep(1500)
      return took
    }
    // On while the server goes on in a new process. Gives back how long the player was away from the game, in ms.
    player.throughRestart = async () => {
      const from = server.lines.length
      since = { client: client.lines.length, server: from }
      server.command('restart')
      const asked = Date.now()
      await server.waitFor(/Took over \d+ players?/, 60000, from)
      const back = hears().then(() => true)
      // Some games ask again about the pack they have.
      if (!await Promise.race([back, sleep(10000)]) && pack) {
        picture(`00-question-after-the-restart-${from}.png`)
        await answerPack({ client, display, version, answer: 'yes' })
      }
      await back
      const took = Date.now() - asked
      player.worldChanged()
      await player.seesGame()
      await sleep(1500)
      return took
    }
    // The owner puts this build in the place of the older one the server began with, and restarts. Its packs are made then, and the player who is still there gets
    // the textures at once, and the sounds when they join again. Up to 1.13.2 both come when they join again. When the older one had the same textures, nobody gets any again.
    player.throughUpdate = async () => {
      const [from, had, seen] = [server.lines.length, gate.packs.length, client.lines.length]
      const same = pack && fs.existsSync(path.join(packsIn(dir), `${packFor(version)?.sha1}.zip`))
      const discs = heard && largestDiscs(version).length ? discsIn(dir, version) : null
      const fetched = () => gate.packs.length > had
      // What the older one did wrong until now is no fault of this build's. The report has it beside.
      report.older = { crashes: server.crashes().map(file => path.basename(file)), lines: from }
      fs.copyFileSync(newer, path.join(dir, 'plugins', 'refract.calcite'))
      const took = await player.throughRestart()
      const made = async () => {
        await server.waitFor(READY, 120000, from)
        if (heard) await server.waitFor(new RegExp(`${SOUNDS_KEPT.source}|${(want.own === 0 ? SOUNDS_WITH_OWN : SOUNDS_MADE).source}`), 120000, from)
        // It says nothing of discs it still has. Those it makes otherwise now it has deleted by then.
        if (discs && !discsIn(dir, version).some(file => discs.includes(file))) await server.waitFor(DISCS_MADE, 120000, from)
      }
      if (pack && toProtocol(version) <= TAKES_ONE) {
        await keepsPack(had, made)
        return took
      }
      await made()
      if (same) {
        await sleep(10000)
        const again = gate.packs.slice(had).find(name => gate.packs.indexOf(name) < had)
        const loaded = client.lines.slice(seen).find(l => /Reloading ResourceManager/.test(l))
        if (again || loaded) throw new Error(`the packs are the same as before, and the game got them again: ${loaded ?? again}`)
        return took
      }
      // Up to 1.16.5 the game asks once more, in the world. Later ones know the answer.
      if (pack && !await within(10000, fetched)) await reply()
      if (pack && !fetched()) throw new Error('the player who stayed has fetched none of the newer packs')
      await sleep(8000)
      return took
    }
    // In again after the game has given up: whether that works, or the player is thrown out once more.
    player.returnAndSee = async () => {
      if (!usesList) writeList()
      leaves.push(client.lines.length)
      display.key('Tab')
      await sleep(300)
      display.key('Return')
      await seesList()
      const why = await player.enter().then(() => gaveUp(), e => gaveUp() ?? e.message)
      player.shot(why ? 'thrown out again' : 'in again')
      return why ? `thrown out again: ${why.slice(0, 300)}` : 'in again'
    }
    stage('the scenes')
    for (const scenario of scenarios) await scenario(player)
    if (crowd) await waits({ version, crowd, larger: discs })(player)
    // A client that was put out of the game still draws, and most of a scene's steps ask nothing of it.
    await player.check('still in the game', async () => { if (gaveUp()) throw new Error(gaveUp().slice(0, 400)) })
  } catch (e) {
    report.error = e.message
    log(`FAIL: ${e.message}`)
    try { display?.shot(path.join(out, 'shots', '99-at-the-failure.png')); report.shots.push('99-at-the-failure.png') } catch {}
    if (display) fs.writeFileSync(path.join(out, 'windows.txt'), display.tree())
  } finally {
    turn?.over()
    await player?.other.quit().catch(e => log(`the other player: ${e.message}`))
    stage('the game, until it has quit')
    if (client) {
      // A game that is closed while it still takes the pack off says that it can't read its own files.
      played = client.lines.length
      for (const file of client.crashes()) {
        report.crashes.push(path.basename(file))
        fs.copyFileSync(file, path.join(out, `${path.basename(file).replace(/\.\w+$/, '')}.txt`))
      }
      await client.stop()
      await sleep(1000)
    }
    stage('the server, until it has stopped')
    await crowd?.stop().catch(e => log(`the others: ${e.message}`))
    await gate?.stop()
    for (const file of (server?.crashes() ?? []).filter(file => !report.older?.crashes.includes(path.basename(file)))) {
      report.crashes.push(`server: ${path.basename(file)}`)
      fs.copyFileSync(file, path.join(out, `server-${path.basename(file).replace(/\.\w+$/, '')}.txt`))
    }
    await server?.stop()
    report.profile = server?.profile?.() ?? null
    await own?.stop()
    await mojang?.stop()
    stage('the sheets of pictures')
    report.toSee = [...report.shots.filter(f => /^(00|99)-/.test(f)), ...(player?.toSee ?? [])].sort()
    if (display && (untouched || server?.servers)) sheets(display, path.join(out, 'shots'), report.toSee)
    await display?.stop()
    stage(null)
    log(timesInWords(report))
  }
  report.troubles = baseline ? newTroubles(client?.lines ?? [], baseline) : troubles(client?.lines ?? [])
  report.rawKeys = rawKeys(client?.lines ?? [])
  if (player?.judged.length) {
    report.looks = looksOf(player.judged, path.join(out, 'shots'))
    const { places, most, wrong } = compareLooks(report.looks, recorded ?? {})
    const lateMs = Math.max(...player.judged.map(s => s.lateMs))
    report.checks.push({ name: 'newer blocks and items look as they should', ok: !wrong.length, error: wrong.join('; ') || null, notes: { places, most, lateMs } })
  }
  // The downloads this run has fail.
  const broken = (pack?.answer === 'broken' ? 2 : pack?.dead ? 1 : pack?.breaks?.length ?? 0) + broke
  if (untouched) {
    const changes = player?.worldChanges ?? []
    const { kept: told, late } = withoutLateItems(withoutBroken(withoutUnread((client?.lines ?? []).slice(0, played), leaves), broken), version)
    const { kept, heard } = withoutSoundEngine(told, changes, version)
    const { error, onlySound } = inWords(errors(troubles(kept)), heard, version)
    report.soundEngine = { heard, changes: changes.length, only: onlySound }
    report.checks.push({ name: 'no error in the client\'s log', ok: !error, error, notes: { ...Object.fromEntries(Object.entries(heard).map(([said, n]) => [`the sound engine: ${said}`, n])), ...(late && { 'items drawn before the game knew what they are': late }) } })
  }
  if (scene) {
    const error = inScene(withoutBroken(withoutUnread((client?.lines ?? []).slice(0, played), leaves), broken), version, belongs)
    report.checks.push({ name: 'no error in the client\'s log', ok: !error, error, notes: {} })
  }
  if (player?.sounds.length) report.sounds = player.sounds
  if (player?.waits) report.waits = player.waits
  report.gaveUp = client?.lines.find(l => REFUSED.test(l)) ?? (/did not get in|left again/.test(report.error ?? '') ? report.error : null)
  // Others are still on a server they share, and its log is there when it has stopped.
  const said = (file) => fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  return turn ? report : judge(report, said(serverLog), name, out, server?.servers ? said(serverLog.replace(/\.log$/, '-second.log')) : '')
}

/** What the server's log says of the player, and with it whether all was well. `elsewhere` is the log of another server they were on. */
function judge (report, serverText, name, out, elsewhere = '') {
  // A server that was updated begins with an older build.
  const lines = serverText.split('\n')
  const from = report.older?.lines ?? 0
  if (from) report.older.faults = translationFaults(lines.slice(0, from).join('\n'))
  report.faults = [...translationFaults(lines.slice(from).join('\n')), ...translationFaults(elsewhere)]
  // The last time they were in.
  report.cleanLeave = leftCleanly(serverText.slice(Math.max(0, serverText.lastIndexOf(` ${name}[`))), name)
  const whole = !report.error && !report.crashes.length && !report.faults.length && (report.server === 'vanilla' || report.cleanLeave)
  report.ok = whole && report.checks.every(c => c.ok)
  if (report.soundEngine) report.soundEngine.only &&= whole && report.checks.filter(c => !c.ok).length === 1
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  return report
}

/** The pictures of a visit a person has to look at on a few large ones, nine on each, in order from the left and from the top. */
function sheets (display, dir, files) {
  for (let i = 0; i < files.length; i += 9) {
    display.tool('montage', ['+label', ...files.slice(i, i + 9).map(f => path.join(dir, f)), '-tile', '3x', '-geometry', '640x360+2+2', path.join(dir, `sheet-${i / 9 + 1}.png`)], { allowFail: true })
  }
}

function summary (version, reports) {
  const out = [`## ${version}`, '']
  for (const r of reports) {
    out.push(`### ${r.server === 'calcite' ? 'Calcite with Refract' : 'Control: Mojang\'s server, no Refract'}: ${r.ok ? 'every check passed' : 'something failed'}`, '')
    out.push(`Java ${r.java}. ${r.joinedMs === null ? 'Did not join.' : `In the game after ${Math.round(r.joinedMs / 1000)} s.`} ${r.error ?? ''}`, '')
    if (r.checks.length) {
      out.push('| Check | Result | Notes |', '|---|---|---|')
      for (const c of r.checks) out.push(`| ${c.name.replaceAll('|', '\\|')} | ${c.ok ? 'pass' : `**${c.error.replaceAll('|', '\\|')}**`} | ${Object.entries(c.notes).map(([k, v]) => `${k} ${v}`).join(', ')} |`)
      out.push('')
    }
    if (r.joinedMs !== null && r.server === 'calcite') out.push(r.cleanLeave ? 'Left cleanly.' : '**Did not leave cleanly.**', '')
    if (r.stages.length) out.push(`Time: ${timesInWords(r)}`, '')
    if (r.profile) out.push(`${r.profile.calls} calls of Refract, ${r.profile.meanUs} µs each, the slowest ${r.profile.slowestMs} ms.`, '')
    if (r.looks) out.push(`To look at, on the sheets: ${r.toSee.map(f => f.replace(/^\d+-|\.png$/g, '').replaceAll('-', ' ')).join(', ')}.`, '')
    if (r.sounds) out.push(...soundLines(r.sounds), '')
    if (r.crashes.length) out.push(`Crash reports: ${r.crashes.join(', ')}`, '')
    if (r.faults.length) out.push('Translation faults:', '', '```', ...r.faults.slice(0, 20), '```', '')
    if (r.rawKeys.length) out.push(`Possible raw keys in chat: ${r.rawKeys.map(k => `\`${k}\``).join(', ')}`, '')
    out.push(`${r.server === 'calcite' && reports.length > 1 ? 'In the client\'s log and not in the control\'s' : 'Trouble in the client\'s log'}: ${r.troubles.length}`, '')
    if (r.troubles.length) out.push('```', ...r.troubles.slice(0, 40).flatMap(t => [`${t.count}x ${t.level} ${t.text}`.slice(0, 300), ...t.trace.slice(0, 3).map(l => `    ${l}`.slice(0, 300))]), '```', '')
  }
  return out.join('\n') + '\n'
}

run(async () => {
  const { values } = cli(USAGE, {
    version: { type: 'string' },
    out: { type: 'string' },
    scenario: { type: 'string', default: 'join' },
    'no-control': { type: 'boolean' },
    plugin: { type: 'string', default: 'build/plugin/refract.calcite' },
    calcite: { type: 'string' },
    settings: { type: 'string' },
    stay: { type: 'string', default: '35000' },
    size: { type: 'string', default: '1280x720' },
    downloads: { type: 'string' },
    tools: { type: 'string' },
    latency: { type: 'string', default: '0' },
    pack: { type: 'string' },
    against: { type: 'string' },
    others: { type: 'string', default: '0' },
    budget: { type: 'string' },
    // Low, so its ports lie below the ones Linux hands out to outgoing connections.
    slot: { type: 'string', default: '100' }
  })
  need(values, ['version', 'out'], USAGE)
  const { version } = values
  const versions = version.split(',').map(v => v.trim()).filter(Boolean)
  versions.forEach(v => toProtocol(v))
  const out = path.resolve(values.out)
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-real-client-'))
  const downloads = values.downloads ? path.resolve(values.downloads) : path.join(work, 'mojang')
  if (!path.relative(out, downloads).startsWith('..')) throw new Error('--downloads must be outside --out: what is in --out gets uploaded')
  const log = (m) => process.stderr.write(`[real-client ${version}] ${m}\n`)
  const [width, height] = values.size.split('x').map(Number)
  const ofScene = versions.length > 1 && /^[^,]+\.json$/.test(values.scenario.trim())
  const shares = ofScene ? sceneForAll(JSON.parse(fs.readFileSync(values.scenario.trim(), 'utf8'))) : { together, 'each-other': eachOther, pairs }[values.scenario.trim()]
  if (shares) return several({ values, versions, out, work, downloads, size: { width, height }, plays: shares })
  if (values.scenario.trim() === 'waits') return inTurns({ values, version, out, work, downloads, size: { width, height }, log })
  if (versions.length !== 1) throw new Error('several versions at once are for the scenarios together, each-other and pairs, and for one scene')
  // The hidden display has the slot's number, so two games on one machine have one each.
  const { backend: port, slot: number } = portsFor(values.slot)
  if (values.pack && !isAnswer(values.pack)) throw new Error(`--pack is one of ${ANSWERS.join(', ')}, or like sounds/textures+sounds`)
  const untouched = values.scenario.trim() === 'tour'
  if (!untouched && values.scenario.split(',').some(s => s.trim() === 'tour')) throw new Error('the tour goes alone: it is about a server with nothing set up')
  if (untouched && (values.settings || values.pack)) throw new Error('the tour takes no --settings and no --pack')
  if (values.budget && !untouched) throw new Error('--budget is for the tour')
  if (values.scenario.split(',').some(s => s.trim() === 'restart') && (values.scenario.trim() !== 'restart' || !values['no-control'])) throw new Error("restart goes alone and with --no-control: Mojang's own server has no such command")
  const scene = /\.json$/.test(values.scenario.trim())
  const behindVelocity = values.scenario.trim() === 'velocity'
  if (!behindVelocity && values.scenario.split(',').some(s => s.trim() === 'velocity')) throw new Error('velocity goes alone: it is about two servers behind a proxy')
  if (behindVelocity && toProtocol(version) < 393) throw new Error('Velocity itself turns away players before 1.13')
  if (behindVelocity) values.pack ??= 'yes'
  const pack = untouched ? { answer: 'yes' } : values.pack ? kindOf(values.pack) : null
  const control = !values['no-control']
  // What the server is told of its world, by a scene that isn't played on the flat one.
  const world = {}
  let operator = null
  // The test plugins a scene asks for (tests/harness/plugins), which are built into the folder Refract is in.
  const beside = []
  // Our own data packs it asks for (tests/harness/lib/data-pack.js).
  const dataPacks = []
  // The client's own settings, where a scene asks for others.
  const options = {}
  let listens = false
  let players = false
  // Whether a scene puts this build in the place of an older one.
  let updates = false
  // Parts of the errors its game is to log.
  const belongs = []
  const chat = { 'online-chat': { enforced: true }, 'online-chat-any': { enforced: false }, 'online-chat-older': { enforced: true, older: true } }[values.scenario.trim()]
  if (chat && !(takesAccount(version) && takesChatKey(version))) throw new Error('only the games from 1.16.5 to 1.21.11 can be told of a login service of ours, and 1.19.3 and 1.19.4 take no chat key from it')
  // Behind Velocity the player logs in online where the game can be told of our login service.
  const account = !chat && !(behindVelocity && takesAccount(version)) ? null : await startAccount(portsFor(values.slot).spare[1], NAME, { chatKey: takesChatKey(version, { behindVelocity }) })
  const scenarios = behindVelocity ? [visitBoth] : account ? [onlineChat(version, chat, account)] : values.scenario.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    if (s === 'join') return (t) => SCENARIOS.join(t, { stayMs: Number(values.stay) })
    if (Object.hasOwn(SCENARIOS, s)) return SCENARIOS[s]
    const scene = JSON.parse(fs.readFileSync(s, 'utf8'))
    if (scene.items) scene.items = itemsOf(scene.items, version)
    for (const part of ['gallery', 'clicks']) if (scene[part]) scene[part] = galleryOf(scene[part], version)
    if (scene.world) Object.assign(world, worldOf(scene.world))
    if (scene.protected) world['spawn-protection'] = scene.protected
    if (scene.operator) operator = NAME
    for (const id of scene.beside ?? []) beside.push(path.join(path.dirname(path.resolve(values.plugin)), `${id}.calcite`))
    dataPacks.push(...scene.data_packs ?? [])
    if (scene.subtitles) options.showSubtitles = true
    if (scene.max_fps) options.maxFps = scene.max_fps
    // Under the name it has up to 1.15.2 and the one it has since.
    if (scene.fast_graphics) Object.assign(options, { fancyGraphics: false, graphicsMode: 0 })
    if (scene.mipmaps !== undefined) options.mipmapLevels = scene.mipmaps
    if (scene.players_own && pack) pack.playersOwn = true
    if (scene.view) { options.renderDistance = scene.view; world['view-distance'] = scene.view }
    if (asksWhatIsHeard(scene)) {
      listens = true
      Object.assign(options, allTurnedUp(version))
    }
    if (scene.own && pack) pack.changes = scene.own
    if (scene.menu && pack) pack.byMenu = true
    if (scene.players) players = true
    if (scene.steps?.some(step => step.update)) updates = true
    belongs.push(...scene.errors ?? [])
    return sceneFrom(scene)
  })
  const keys = players && !account ? await startKeys(portsFor(values.slot).spare[1]) : null
  if (pack?.answer === 'plugin') {
    const at = beside.findIndex(file => path.basename(file) === 'pack.calcite')
    if (at < 0) throw new Error('--pack plugin needs a scene with "beside": ["pack"]')
    beside[at] = withFiles(beside[at], ownFiles(version, pack.changes), path.join(work, 'pack.calcite'))
  }
  if (updates && !values.against) throw new Error('the step update needs --against: the older refract.calcite its server begins with')
  // 1.8 is offered the pack only if its player asks for it, or the server's owner turns it on.
  // Without --pack nobody answers the game's question, and whether it comes would hang on how soon the packs are made.
  const packs = !values.pack ? 'newer_textures = false\n' : `${BY_CHAT.includes(values.pack) ? '' : 'newer_textures_1_8 = true\n'}newer_sounds = ${pack.sounds}\n`
  const settings = values.settings ? fs.readFileSync(values.settings, 'utf8') : `debug = true\ntrace = true\ntrace_lines_per_tick = 200\n${packs}`
  if (pack && readsTrace(pack) && !/^trace = true\s*$/m.test(settings)) throw new Error(`--pack ${values.pack} reads the trace, so the settings need \`trace = true\``)
  // The server's own pack without one of Refract's.
  if (pack?.answer === 'own') pack.alone = /^newer_textures = false\s*$/m.test(settings)

  const startServer = (o) => untouched ? freshServer({ ...o, calcite: values.calcite, plugin: path.resolve(values.plugin), feet: FEET, budgetMs: values.budget }) : calciteServer({ ...o, soon: pack && !pack.alone && !['early', 'late'].includes(pack.comes), calcite: values.calcite, plugin: path.resolve(updates ? values.against : values.plugin), beside, dataPacks, settings: o.source ? `${settings}\nnewer_textures_source = "${o.source}"\n` : settings, operator, args: account?.server.args, properties: { ...world, ...account?.server.properties, ...(chat ? { 'enforce-secure-profile': chat.enforced } : {}), ...o.properties }, calciteProperties: chat?.older ? { 'unsigned-chat-for-older-versions': true } : {} })
  const startBoth = (o) => serversBehindVelocity({ ...o, account, calcite: values.calcite, plugin: path.resolve(values.plugin), settings })
  // The server takes some seconds until it has its packs, and the game is downloaded meanwhile. Not when another server
  // comes first, or when it has to be told of a pack that isn't made yet. The session waits for it and says what went wrong.
  let ahead = null
  if (!control && !['own', 'early', 'late'].includes(pack?.answer)) {
    fs.mkdirSync(path.join(out, 'refract'), { recursive: true })
    const start = () => (behindVelocity ? startBoth : startServer)({ port, dir: path.join(work, 'server-calcite'), logFile: path.join(out, 'refract', 'server.log') })
    ahead = start().then(async server => {
      // Calcite counts a server nobody has set up after three minutes, and a visit takes two of them. So when the
      // display is late, this one goes and another comes when the display is there.
      if (!untouched || !values.tools || await toolsReady(values.tools, 40000).then(() => true, () => false)) return server
      log('the display is late, so the server starts again once it is there')
      await server.stop()
      await toolsReady(values.tools)
      return start()
    })
    ahead.catch(() => {})
  }

  const began = Date.now()
  const installed = await install(version, downloads, { server: control, log })
  log(`downloaded and checked in ${Math.round((Date.now() - began) / 1000)} s`)
  const common = { installed, version, work, port, number, size: { width, height }, ...lineOf(values.latency), tools: values.tools, log }
  const reports = []
  let baseline = null
  if (control) {
    const r = await session({
      ...common,
      kind: 'vanilla',
      out: path.join(out, 'control'),
      scenarios: [(t) => SCENARIOS.join(t, { stayMs: 15000 })],
      startServer: (o) => vanillaServer({ ...o, installed, minor: minorOf(version) })
    })
    reports.push(r)
    baseline = r.troubles.map(t => t.shape)
  }
  if (pack?.changes?.sounds) pack.changes.sounds = await recordingsOf(pack.changes.sounds)
  const ears = listens ? await earsFor(version, pack?.sounds ? newerSounds(version) : []) : null
  const visit = (o) => session({ ...common, kind: 'calcite', options, ears, out: path.join(out, 'refract'), scenarios, baseline, pack, untouched, scene, belongs, account, keys, ...(updates && { newer: path.resolve(values.plugin), discs: false }), ...(behindVelocity ? { to: velocityPort(port) } : {}), ...o })
  let main = await visit({ startServer: (o) => ahead ?? (behindVelocity ? startBoth : startServer)(o) })
  // Red for nothing but a line of the game's sound engine that other versions say by themselves: once more, and that one counts.
  if (main.soundEngine?.only) {
    const { error } = main.checks.find(c => !c.ok)
    log(`only the sound engine's line was wrong, so the visit is played once more: ${error}`)
    fs.renameSync(path.join(out, 'refract'), path.join(out, 'refract-first'))
    const first = main.soundEngine
    main = await visit({ startServer, work: path.join(work, 'again') })
    main.checks.push({ name: 'played once more', ok: true, error: null, notes: { 'the first visit was whole but for': error } })
    // Both count for how often it comes.
    if (main.soundEngine) {
      main.soundEngine.changes += first.changes
      for (const [said, n] of Object.entries(first.heard)) main.soundEngine.heard[said] = (main.soundEngine.heard[said] ?? 0) + n
    }
    fs.writeFileSync(path.join(out, 'refract', 'report.json'), JSON.stringify(main, null, 2) + '\n')
  }
  if (account) {
    log(`our login service was asked: ${[...new Set(account.asked)].join(', ')}`)
    await account.close()
  }
  await keys?.close()
  reports.push(main)
  const text = summary(version, reports)
  fs.writeFileSync(path.join(out, 'summary.md'), text)
  process.stdout.write(text)
  if (!values.downloads) fs.rmSync(work, { recursive: true, force: true })
  return main.ok ? 0 : 1
})

/** How long a player waits for the packs (waits.js), with this build and, in turns, another one. */
async function inTurns ({ values, version, out, work, downloads, size, log }) {
  const builds = { ours: values.plugin, ...(values.against ? { other: values.against } : {}) }
  const { backend: port, slot: number } = portsFor(values.slot)
  const installed = await install(version, downloads, { log })
  const [rows, reports] = [[], []]
  const pack = kindOf(values.pack || 'sounds')
  for (const name of values.against ? ['other', 'ours', 'ours', 'other'] : ['ours']) {
    const at = `${rows.length + 1}-${name}`
    log(`turn ${at}`)
    const report = await session({
      installed,
      version,
      kind: 'calcite',
      out: path.join(out, at),
      work: path.join(work, at),
      port,
      number,
      size,
      ...lineOf(values.latency),
      tools: values.tools,
      pack,
      scenarios: [],
      others: Number(values.others),
      // The other build may be one without them.
      discs: pack.sounds && name === 'ours',
      startServer: (o) => calciteServer({ ...o, calcite: values.calcite, plugin: path.resolve(builds[name]), settings: `debug = true\nnewer_textures_1_8 = true\nnewer_sounds = ${pack.sounds}\n` }),
      log
    })
    reports.push(report)
    rows.push({ name, waits: report.waits })
  }
  // How long a game loads says nothing without the processor.
  const text = `On ${os.cpus().length} x ${os.cpus()[0]?.model.trim()}.\n${besideEachOther(rows)}\n${summary(version, reports)}`
  fs.writeFileSync(path.join(out, 'waits.json'), JSON.stringify(rows, null, 2) + '\n')
  fs.writeFileSync(path.join(out, 'summary.md'), text)
  process.stdout.write(text)
  if (!values.downloads) fs.rmSync(work, { recursive: true, force: true })
  return reports.every(r => r.ok) ? 0 : 1
}

/** Each of `versions` on one server, with a display, a door and a name of its own. */
async function several ({ values, versions, out, work, downloads, size, plays }) {
  if (versions.length < 2 || versions.length > MOST) throw new Error(`together is for 2 to ${MOST} versions`)
  if (values.budget || (values.pack && values.pack !== 'yes')) throw new Error('together takes no --budget, and of --pack only yes')
  const say = (who) => (m) => process.stderr.write(`[real-client ${who}] ${m}\n`)
  // One after the other, as they share files.
  const installed = []
  for (const version of versions) installed.push(await install(version, downloads, { log: say(version) }))
  const serverLog = path.join(out, 'server.log')
  // With the pack a session reads the trace for when its player is asked.
  const settings = values.settings ? fs.readFileSync(values.settings, 'utf8') : values.pack ? 'debug = true\ntrace = true\ntrace_lines_per_tick = 200\nnewer_textures_1_8 = true\nnewer_sounds = false\n' : 'debug = true\nnewer_textures = false\n'
  const first = Number(values.slot)
  const { backend: port } = portsFor(first)
  const server = shared(await calciteServer({ port, dir: path.join(work, 'server'), calcite: values.calcite, plugin: path.resolve(values.plugin), settings, logFile: serverLog }))
  let reports
  try {
    server.command('difficulty peaceful')
    const names = NAMES.slice(0, versions.length)
    const meet = meeting(versions.length)
    // Starting takes a machine all it has, so the next one starts when the last is in the game.
    let begin = Promise.resolve()
    reports = await Promise.all(versions.map((version, i) => {
      const turn = { begin }
      begin = new Promise(resolve => { turn.over = resolve })
      const at = portsFor(first + i)
      return session({
        installed: installed[i],
        version,
        kind: 'calcite',
        name: names[i],
        out: path.join(out, version, 'refract'),
        work: path.join(work, version),
        serverLog,
        port: at.backend,
        to: port,
        number: at.slot,
        size,
        ...lineOf(values.latency),
        tools: values.tools,
        turn,
        // They all draw on the same processor.
        options: { maxFps: 10 },
        pack: values.pack ? kindOf(values.pack) : null,
        scenarios: [plays({ names, meet })],
        startServer: () => server,
        log: say(`${version} ${names[i]}`)
      }).finally(meet.leave)
    }))
  } finally {
    await server.end()
  }
  const serverText = fs.readFileSync(serverLog, 'utf8')
  for (const [i, report] of reports.entries()) {
    judge(report, serverText, NAMES[i], path.join(out, versions[i], 'refract'))
    const text = summary(versions[i], [report])
    fs.writeFileSync(path.join(out, versions[i], 'summary.md'), text)
    process.stdout.write(text)
  }
  if (!values.downloads) fs.rmSync(work, { recursive: true, force: true })
  return reports.every(r => r.ok) ? 0 : 1
}

/** TRIAL: the server says something five times a second, and the game shows it again once it reads. */
function timesLoad (client, server, from) {
  return new Promise((resolve) => {
    const seen = {}
    let [n, gap, last, read] = [0, 0, 0, from]
    const began = Date.now()
    const says = setInterval(() => server.command(`say tick ${++n}`), 200)
    const end = () => {
      clearInterval(says)
      clearInterval(looks)
      resolve({ picture: seen.picture && seen.picture - seen.reloading, reads: seen.reads && seen.reads - seen.reloading, gap, atlas: seen.atlas, ticks: n })
    }
    const looks = setInterval(() => {
      const now = Date.now()
      if (now - began > 90000) return end()
      for (; read < client.lines.length; read++) {
        const line = client.lines[read]
        const tick = /\[CHAT\].*tick \d+/.test(line)
        if (!seen.reloading && /Reloading ResourceManager/.test(line)) Object.assign(seen, { reloading: now })
        else if (seen.reloading && !seen.reads && LOADED.test(line)) Object.assign(seen, { picture: now, atlas: line })
        if (!seen.reloading || !tick) continue
        gap = Math.max(gap, now - (last || seen.reloading))
        last = now
        if (seen.picture) seen.reads ??= now
      }
      // Two seconds longer, as the letters and the models may be handed to the graphics card later.
      if (seen.reads && now - began > seen.reads - began + 2000) end()
    }, 20)
  })
}

/** TRIAL: how much memory the game holds once Java has cleared up. */
function weighGame (client, name) {
  const pid = client.proc.child.pid
  const jcmd = (...args) => spawnSync(`${process.env.JAVA_HOME_17_X64}/bin/jcmd`, [String(pid), ...args], { encoding: 'utf8', timeout: 60000 })
  jcmd('GC.run')
  jcmd('GC.run')
  const all = jcmd('GC.class_histogram')
  const total = /^Total\s+\d+\s+(\d+)/m.exec(all.stdout ?? '')
  const kb = Number(/VmRSS:\s+(\d+) kB/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1])
  return { [name]: kb * 1024, ...(name === 'rss' ? { heap: total ? Number(total[1]) : null } : { heapBefore: total ? Number(total[1]) : null }) }
}
