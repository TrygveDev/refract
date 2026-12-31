// Packs on the disk of a server that was ended by force while it made them, or had an older Refract before
// (docs/dev/LEGACY_TEXTURES.md): the next start makes what is missing, whole and only once.
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { removeDir, startCalcite } from './backend.js'
import { repoRoot } from './paths.js'
import { portsFor } from './ports.js'
import { packsIn } from './texture-fetch.js'
import { READY_WITHIN, dropIn, packFiles, packsAfterUpdate } from './textures.js'

const READY = /Newer textures are ready/
const FETCHES = /Fetching the textures/
const OLDER = 'the older version'

/**
 * What a server that makes its packs is in the middle of, told by the files it has written since it started. `sizes` has how large
 * each is, by its name, `most` is the most lots there have been, and `all` how large the packs of this version are together. An older
 * Refract may call its files something else and make smaller packs, so `fetching` and `packing` ask for little.
 */
export const MOMENTS = {
  fetching: ({ sizes }) => [...sizes.keys()].some(f => f.endsWith('.bin')),
  // What the changed files are made from comes in lots, and each is deleted as soon as its files are made.
  changing: ({ sizes, most }) => lotsIn(sizes) < most,
  packing: ({ sizes, all }) => [...sizes].reduce((sum, [f, size]) => sum + (f.endsWith('.zip') ? size : 0), 0) > all / 3
}

export const lotsIn = sizes => [...sizes.keys()].filter(f => f.startsWith('originals-')).length

/** Whether nothing is under way in the folder: each of `pieces`, which says how large they are, is there, and neither a lot nor what stands there while packs are written. */
export function isWhole (sizes, pieces) {
  const there = new Map([...sizes].filter(([f]) => f.endsWith('.bin')).map(([f, size]) => [Number(/^piece-(\d+)-\d+\.bin$/.exec(f)?.[1] ?? -1), size]))
  return there.size === pieces.length && pieces.every((size, i) => there.get(i) === size)
}

/** The files in the folder of the packs that aren't what their name says, which is their SHA-1. */
export function cutShort (folder) {
  return fs.readdirSync(folder).filter(f => f.endsWith('.zip') && crypto.createHash('sha1').update(fs.readFileSync(path.join(folder, f))).digest('hex') !== f.slice(0, -4))
}

/** The files in `folder` that were written after `since`. What an earlier start left behind lies there until this one has looked. */
function sizesIn (folder, since = 0) {
  const sizes = new Map()
  for (const f of fs.existsSync(folder) ? fs.readdirSync(folder) : []) {
    // It may be deleted between the two.
    try {
      const { mtimeMs, size } = fs.statSync(path.join(folder, f))
      if (mtimeMs > since) sizes.set(f, size)
    } catch {}
  }
  return sizes
}

/**
 * One folder of a server. It has `before`, an older `refract.calcite`, which is done with its packs or, with `older`, ended by
 * force in that moment. Then it gets `plugin` and is ended by force in each of the moments `ends`, one start after the other. The start
 * after that has to make all that is missing and fetch no more than once, one player of each protocol gets their pack, and one
 * more start finds everything there.
 */
export async function runEnded ({ older, ends = [], protocols, before, plugin, task, calcite, logDir, log }) {
  const { backend: port } = portsFor(task)
  fs.mkdirSync(logDir, { recursive: true })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-ended-'))
  const folder = packsIn(dir)
  const { packs, pieces } = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json')))
  const all = packs.reduce((sum, p) => sum + p.size, 0)
  const report = { ok: false, problems: [], runs: [], ended: [], took: {} }
  let began
  const start = (name, options) => {
    began = Date.now()
    return startCalcite({ port, calcite, dir, keep: true, pluginConfig: 'newer_textures_1_8 = true\n', copyLogTo: path.join(logDir, `${name}.log`), ...options })
  }
  const said = (backend, line) => backend.proc.lines.filter(l => line.test(l)).length

  // Packs that an older version left are ready at once, while the pieces may still be fetched. An older version may have none.
  const isDone = (backend, older) => said(backend, READY) > 0 && (older || isWhole(sizesIn(folder), pieces))
  /** Lets a server go on until it is in `moment`, and ends it there. False if it was done before. */
  const end = async (backend, moment, name) => {
    let most = 0
    for (const from = Date.now(); Date.now() - from < READY_WITHIN; await sleep(20)) {
      if (isDone(backend, name === OLDER)) return false
      const sizes = sizesIn(folder, began)
      most = Math.max(most, lotsIn(sizes))
      if (!MOMENTS[moment]({ sizes, most, all })) continue
      backend.proc.kill()
      await backend.proc.exited
      const left = sizesIn(folder)
      report.ended.push(`${name} ${moment}, with ${left.size} files of ${Math.round([...left.values()].reduce((a, b) => a + b, 0) / 1e6)} MB`)
      return true
    }
    throw new Error(`${name} was never ${moment}`)
  }
  const finish = async (backend, name) => {
    const from = Date.now()
    while (!isDone(backend, name === 'older')) {
      if (Date.now() - from > READY_WITHIN || !backend.proc.alive()) throw new Error(`${name} made no packs`)
      await sleep(50)
    }
    report.took[name] = Date.now() - from
  }

  let backend
  try {
    backend = await start('older', { plugin: before })
    if (!older) await finish(backend, 'older')
    else if (!await end(backend, older, OLDER)) report.problems.push(`the older version was never ${older}`)
    await backend.stop()
    fs.rmSync(path.join(dir, 'plugins', 'refract.calcite'))
    const there = packFiles(dir)

    // An older version that was done and has the same packs leaves none to make, and with the same pieces nothing to fetch and change either.
    const same = packs.every(p => there.has(p.sha1))
    const none = { packing: same, fetching: same && isWhole(sizesIn(folder), pieces) }
    none.changing = none.fetching
    let [first, written] = [true, !!older]
    for (const [i, moment] of ends.entries()) {
      backend = await start(`${i + 1}-${moment}`, first ? { plugin } : {})
      first = false
      const ended = await end(backend, moment, 'the new version')
      await backend.stop()
      if (ended) { written ||= moment === 'packing'; continue }
      report.ended.push(`the new version was done before it could be ended ${moment}`)
      if (older || !none[moment]) report.problems.push(report.ended.at(-1))
    }

    backend = await start('made', first ? { plugin } : {})
    await finish(backend, 'made')
    if (said(backend, FETCHES) > 1) report.problems.push('it fetched the textures more than once')
    const { problems, ...made } = packsAfterUpdate(there, packFiles(dir), packs.map(p => p.sha1), !written)
    report.packs = made
    report.problems.push(...problems, ...cutShort(folder).map(f => `${f} isn't what its name says`))
    for (const protocol of protocols) report.runs.push(await dropIn({ protocol, port, backend, packs, logDir, log, name: 'Ended', on18: true }))
    await backend.stop()

    const kept = packFiles(dir)
    backend = await start('again')
    await finish(backend, 'again')
    if (said(backend, FETCHES)) report.problems.push('it fetched the textures again after they were made')
    report.problems.push(...packsAfterUpdate(kept, packFiles(dir), packs.map(p => p.sha1)).problems.map(p => `after one more start ${p}`))
  } catch (e) {
    report.problems.push(e.stack)
  } finally {
    await backend?.stop()
    await removeDir(dir)
  }
  report.ok = report.problems.length === 0 && report.runs.length === protocols.length && report.runs.every(r => r.problems.length === 0)
  return report
}
