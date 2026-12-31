// The largest music discs up to 1.20.2 end to end (docs/dev/LEGACY_TEXTURES.md, "The largest discs"): bots whose games hold one pack, who meet such a disc and have a larger pack with
// all of them from the next visit on. What a game plays then says only its own log (tests/harness/scenes/larger-pack.json).
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { soundsOf } from '../../../tools/registries/same.mjs'
import { read } from '../../../tools/textures/sounds.js'
import { removeDir, startCalcite } from './backend.js'
import { repoRoot } from './paths.js'
import { portsFor } from './ports.js'
import { JOINED, LARGER_MADE, LARGER_WITH_OWN, READY, SOUNDS_MADE, SOUNDS_WITH_OWN, ownPack, packFaults, serveOwn } from './real-client/packs.js'
import { READY_WITHIN, until } from './textures.js'
import { AGED, DECLINED, DROPPED, FAILED, LOADED, MADE_WITHIN, ON_1_8, UP, ageSounds, visit } from './textures-sounds.js'
import { PROTOCOLS, gameVersionOf } from './versions.js'

/** What a player takes in the server's files, and the most one of those has (engine/textures/met.calx). */
const EACH = 25
const LARGEST = 1000
/** How long somebody stays who isn't to have one made. */
const NOTHING_MADE = 8000

/** The table's pack with the discs in it too. */
export function largerOf (table) {
  const order = soundsOf(PROTOCOLS.at(-1))
  const at = new Map(order.map((sound, n) => [sound, n]))
  const files = new Map([...table.files, ...table.discs.files].map(f => [f.file, f]))
  return { ...table, sounds: [...table.sounds, ...table.discs.sounds].sort((a, b) => at.get(a) - at.get(b)), files: [...files.values()] }
}

/**
 * A new server, and players of each of `protocols`: one who never meets such a disc, one who does and comes back, one who says no to the larger pack, one whose game can't fetch it, and one whose
 * game had it and can't fetch it again. The last three have the usual pack from then on, and fetch nothing for nothing. Then the files that say who has met one are broken. The server restarts under
 * them, is stopped and started, finds its disk full, and gets another Refract. With `own` it has a resource pack of its own. Last the owner denies `data_folder`, and nobody gets a larger one.
 */
export async function runLarger ({ protocols, own = false, task, plugin, calcite, logDir, log }) {
  const { backend: port, spare: [web] } = portsFor(task)
  fs.mkdirSync(logDir, { recursive: true })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-larger-'))
  const made = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json'))).packs
  const [report, tables] = [{ ok: false, problems: [], runs: [], dropped: 0 }, read()]
  const files = path.join(dir, 'plugins', 'refract', 'files', 'textures')
  const met = path.join(dir, 'plugins', 'refract', 'discs', 'met')
  const theirs = own ? ownPack(gameVersionOf(protocols[0]), { files: 40 }) : undefined
  const served = own ? await serveOwn(web, theirs) : null
  // By protocol, the SHA-1 of the usual pack and of the larger one. One that is made anew has its recordings in another order.
  const [usual, larger] = [new Map(), new Map()]
  let backend
  const count = line => backend.proc.lines.filter(l => line.test(l)).length
  const [usualMade, largerMade] = own ? [SOUNDS_WITH_OWN, LARGER_WITH_OWN] : [SOUNDS_MADE, LARGER_MADE]
  const start = async (name, options) => {
    backend = await startCalcite({ port, calcite, dir, keep: true, sounds: true, pluginConfig: ON_1_8, properties: served?.properties, copyLogTo: path.join(logDir, `${name}.log`), ...options })
    if (!await until(() => count(READY), READY_WITHIN)) throw new Error(`${name}: the packs did not come`)
  }
  const what = (protocol, { hash }) => hash === usual.get(protocol) ? 'usual' : hash === larger.get(protocol) ? 'larger' : hash === served?.properties['resource-pack-sha1'] ? 'own' : 'another'
  /**
   * One player of each version, `who` is their name. They are offered `want`, answer with `says(what)`, and end up with `has`. They hear a disc when `plays`, and `stays` with what there is
   * to look at. All of the versions in `of` at once, unless what the log says has to be about one of them. `learns` is where the SHA-1 goes of a pack that nobody has had yet.
   */
  const each = async (when, who, { want, has = want, says = () => LOADED, plays = true, stays = async () => {}, inTurn = false, learns = null, of = protocols }) => {
    const one = async (protocol) => {
      const run = { protocol, answer: `${when}, ${gameVersionOf(protocol)}`, problems: [] }
      const table = tables.find(t => t.protocols.includes(protocol))
      try {
        const { packs, heard, faults } = await visit({
          protocol,
          port,
          backend,
          logDir,
          log,
          username: `${who}${protocol}`,
          newer: [table.sounds[0], ...plays ? table.discs.sounds : []],
          answers: offer => says(what(protocol, offer)),
          stays: () => stays({ protocol, run })
        })
        run.problems.push(...faults)
        const got = packs.at(-1)
        learns?.set(protocol, got?.sha1)
        if (learns === larger) {
          if (!got?.bytes || got.sha1 === usual.get(protocol)) throw new Error(`it was offered ${packs.map(p => what(protocol, p)).join(' ') || 'nothing'}, and no larger pack`)
          run.kb = Math.round(got.bytes.length / 1000)
          if (got.hash !== got.sha1) run.problems.push(`the pack was said to be ${got.hash} and is ${got.sha1}`)
          run.problems.push(...packFaults(got.bytes, largerOf(table), fs.readFileSync(path.join(files, `${made.find(p => p.protocols.includes(protocol)).sha1}.zip`)), theirs).slice(0, 5))
        }
        run.offers = packs.map(p => what(protocol, p)).join(' ')
        if (run.offers !== want) run.problems.push(`it was offered ${run.offers || 'nothing'}, not ${want || 'any'}`)
        const last = got?.result === LOADED ? what(protocol, got) : ''
        if (last !== has.split(' ').at(-1)) run.problems.push(`it ended up with ${last || 'nothing'}`)
        const right = sound => heard.includes(`refract:${sound}`)
        if (right(table.sounds[0]) !== ['usual', 'larger'].includes(last)) run.problems.push(`${table.sounds[0]} is ${right(table.sounds[0]) ? '' : 'not '}told by the pack's name`)
        if (plays) for (const disc of table.discs.sounds) if (right(disc) !== (last === 'larger')) run.problems.push(`${disc} is ${right(disc) ? '' : 'not '}told by the pack's name`)
      } catch (e) {
        run.problems.push(e.message)
      }
      log(`  ${run.answer}: ${run.problems.join(' | ') || 'ok'} (${run.offers}${run.kb ? `, ${run.kb} KB` : ''}${run.madeAfter ? `, made in ${run.madeAfter} ms` : ''})`)
      report.runs.push(run)
    }
    if (inTurn) for (const protocol of of) await one(protocol)
    else await Promise.all(of.map(one))
  }
  const written = () => fs.existsSync(met) ? fs.readdirSync(met).map(name => fs.statSync(path.join(met, name)).size).filter(size => size <= LARGEST).reduce((sum, size) => sum + size, 0) / EACH : 0
  const expect = (is, wanted, of) => { if (is !== wanted) report.problems.push(`${is} ${of}, not ${wanted}`) }
  try {
    await start('first', { plugin })
    // What there is at this visit is different with a pack of the server's own, and `--sounds` looks at it.
    for (const protocol of protocols) {
      const before = count(usualMade)
      const table = tables.find(t => t.protocols.includes(protocol))
      await visit({ protocol, port, backend, logDir, log, username: `First${protocol}`, newer: table.sounds[0], stays: async () => { if (!await until(() => count(usualMade) > before, MADE_WITHIN)) report.problems.push(`no pack was made for ${protocol}`) } })
    }
    await each('the second visit', 'Never', { want: 'usual', plays: false, learns: usual })
    await sleep(NOTHING_MADE)
    expect(count(LARGER_MADE), 0, 'larger packs were made before anybody met one of the discs')
    expect(written(), 0, 'players were written down who never met one')
    await each('meets a disc', 'Disc', {
      want: 'usual',
      inTurn: true,
      stays: async ({ run }) => {
        const [began, before] = [Date.now(), report.runs.filter(r => r.answer.startsWith('meets a disc')).length]
        if (!await until(() => count(largerMade) > before, MADE_WITHIN)) run.problems.push('no larger pack was made')
        run.madeAfter = Date.now() - began
      }
    })
    expect(written(), protocols.length, 'players were written down')
    await each('who never met one', 'Never', { want: 'usual', plays: false })
    await each('the next visit', 'Disc', { want: 'larger', learns: larger })
    await each('again', 'Disc', { want: 'larger' })
    for (const [who, says] of [['No', DECLINED], ['Lost', FAILED], ['Gone', FAILED]]) {
      await each(`${who} meets a disc`, who, { want: 'usual' })
      // Their game has it, and has lost the file by the next visit.
      if (who === 'Gone') await each('Gone has the larger one', who, { want: 'larger' })
      const no = who === 'No'
      await each(no ? 'a no' : 'the download fails', who, { want: no ? 'larger' : 'larger larger usual', has: no ? '' : 'usual', says: which => which === 'larger' ? says : LOADED })
      await each(`${who} comes back`, who, { want: 'usual' })
    }
    // Files that aren't Refract's own any more are begun again, and nobody waits for them to be read.
    for (const name of fs.readdirSync(met)) fs.writeFileSync(path.join(met, name), crypto.randomBytes(1e6))
    await each('what was written down is lost', 'Disc', { want: 'usual' })
    expect(written(), protocols.length, 'players were written down again')
    await each('and is there again', 'Disc', { want: 'larger' })
    expect(count(largerMade), protocols.length, 'larger packs were made')
    if (process.platform !== 'win32') {
      let restarted = null
      await each('through a restart', 'Disc', {
        want: 'larger',
        stays: async ({ protocol, run }) => {
          restarted ??= sleep(1000).then(async () => {
            backend.command('restart')
            if (!await until(() => count(/Took over \d+ players?/), 60000)) throw new Error('the server did not restart')
            await sleep(5000)
          })
          await restarted
          // Their games go on with what they have, so the discs are told by the pack's names in the new process too.
          run.after = tables.find(t => t.protocols.includes(protocol)).discs.sounds[0]
          backend.command(`playsound minecraft:${run.after} master Disc${protocol} ~ ~ ~`)
          await sleep(1500)
        }
      })
    }
    report.dropped += count(DROPPED)
    await backend.stop()
    await start('again')
    if (!await until(() => count(UP) && (!own || count(JOINED) >= protocols.length), READY_WITHIN)) report.problems.push('the packs from before were not put up again')
    await sleep(3000)
    await each('after a stop and a start', 'Disc', { want: 'larger' })
    await each('and who never met one', 'Never', { want: 'usual', plays: false })
    expect(count(SOUNDS_MADE) + count(LARGER_MADE), 0, 'packs were made again after a stop and a start')
    // Nothing more can be written there, as on a full disk: Calcite writes a file beside the old one first. What a player says to an offer would be forgotten, so there are no more of them.
    const inTheWay = path.join(met, '.calcite-tmp')
    fs.mkdirSync(inTheWay)
    await each('a no that cannot be written down', 'Disc', { want: 'larger', has: '', says: () => DECLINED, of: protocols.slice(0, 1) })
    await each('is not forgotten', 'Disc', { want: 'usual' })
    fs.rmdirSync(inTheWay)
    await backend.stop()
    if (!own) {
      ageSounds(path.join(files, 'sounds'))
      await start('updated')
      if (!await until(() => count(SOUNDS_MADE) >= protocols.length && count(LARGER_MADE) >= protocols.length, MADE_WITHIN + 40000 * protocols.length)) report.problems.push('the packs of an older Refract were not made anew')
      await each('who never met one, after an update', 'Never', { want: 'usual', plays: false, learns: usual })
      await each('after an update', 'Disc', { want: 'larger', learns: larger })
      const old = fs.readdirSync(path.join(files, 'sounds')).filter(name => name.includes(AGED))
      if (old.length) report.problems.push(`what an older Refract had made is still there: ${old.join(', ')}`)
      report.dropped += count(DROPPED)
      await backend.stop()
    }
    // An owner who doesn't let Refract have the folder.
    await start('without-notes', { capabilities: '[plugins.refract]\ndeny = ["data_folder"]\n' })
    if (!await until(() => count(UP) && (!own || count(JOINED) >= protocols.length), READY_WITHIN)) report.problems.push('the packs were not put up without the capability')
    await sleep(3000)
    await each('without data_folder', 'Disc', { want: 'usual' })
  } catch (e) {
    report.problems.push(e.stack)
  } finally {
    await backend?.stop()
    await served?.stop()
    await removeDir(dir)
  }
  report.ok = report.problems.length === 0 && report.runs.length >= 21 * protocols.length && report.runs.every(r => r.problems.length === 0)
  return report
}
