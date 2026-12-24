// How loud and how high an older game has to be told to play a sound, to play it as the newest one does. Mojang has moved both, for buttons,
// pressure plates, anvils, saddles and others, from the server into the game's own list of sounds: today's server says "as it is" of a click
// that an older game's list has more than three times as loud. What the two lists say is compared here, for the sound each client really hears.
// Where another recording stands in, no list says how loud that is, so tools/textures/measured.txt does.
//
//   node tools/textures/loudness.js path/to/xlate            writes engine/gen/loudness.calx
//   node tools/textures/loudness.js path/to/xlate --check    fails if it is out of date
import fs from 'node:fs'
import { NEWEST, soundTable } from '../../tests/harness/lib/sound-table.js'
import { VERSIONS } from '../registries/collect.mjs'
import { entriesOf, gameOf } from './sounds.js'

const FILE = new URL('../../engine/gen/loudness.calx', import.meta.url)
export const MEASURED = new URL('measured.txt', import.meta.url)
/** What nobody hears: a difference of less than this, as a part of it. */
const VOLUME = 0.05; const PITCH = 0.02
/** From how many dB on a stand-in is told to be as loud as what it stands in for. That is twice the loudness, and what one hears at once. */
const FAR = 6
/** What a stand-in may be off by from one version to the next, 1 dB, before it gets a row of its own. */
const CLOSE = 0.05
/** A stand-in is never told to be softer or louder than this many times. */
const SOFTEST = 0.05; const LOUDEST = 4
/** Clicks were told their loudness by every server, so those of a newer wood need it although another recording stands in for them. */
const CLICKS = /_(button|pressure_plate)\.click_(on|off)$/

const mean = (entries, what) => entries.reduce((sum, e) => sum + e[what] * e.weight, 0) / entries.reduce((sum, e) => sum + e.weight, 0)
const rounded = n => Math.round(n * 1000) / 1000

/** What `measured.txt` has of a recording's SHA-1. */
export const short = hash => hash.slice(0, 12)
/** The dB of each recording that was measured. */
export const measured = () => new Map(fs.readFileSync(MEASURED, 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => l.split(' ')).map(([hash, dB]) => [hash, Number(dB)]))

/** How loud `entries` of `game` are on the whole, in dB, or null if one wasn't measured. A game plays nothing louder than its recording is. */
function dB (game, entries, levels) {
  const all = entries.map(e => ({ ...e, hash: game.files.get(e.file)?.hash })).filter(e => e.hash)
  // Every one is asked for, as measure.js goes by what is.
  const known = all.map(({ hash }) => { levels.has(hash); return levels.get(short(hash)) })
  if (!all.length || known.includes(undefined)) return null
  return all.reduce((sum, e, i) => sum + e.weight * (known[i] + 20 * Math.log10(Math.min(1, e.volume))), 0) / all.reduce((sum, e) => sum + e.weight, 0)
}

/** `{ volume, pitch }` for `sound` of the newest game where `heard` is played in another one, or null if there is nothing to change. `other` if that is another recording. */
export function apart (newest, game, sound, heard, levels) {
  const [theirs, ours] = [entriesOf(newest, sound), entriesOf(game, heard)]
  if (!theirs.length || !ours.length) return null
  const has = new Set(ours.flatMap(({ file }) => [file, game.files.get(file)?.hash]))
  const alike = theirs.filter(({ file }) => has.has(file) || has.has(newest.files.get(file)?.hash)).length
  if (alike * 2 < theirs.length && !CLICKS.test(sound)) {
    const [real, other] = [dB(newest, theirs, levels), dB(game, ours, levels)]
    if (real === null || other === null || Math.abs(real - other) < FAR) return null
    return { volume: Number(Math.min(LOUDEST, Math.max(SOFTEST, 10 ** ((real - other) / 20))).toPrecision(2)), pitch: 1, other: true }
  }
  const [volume, pitch] = ['volume', 'pitch'].map(what => rounded(mean(theirs, what) / mean(ours, what)))
  return Math.abs(volume - 1) < VOLUME && Math.abs(pitch - 1) < PITCH ? null : { volume, pitch, other: false }
}

/** The rows of the table: `{ number, sound, from, until, volume, pitch }`, for the clients from `from` to before `until`. */
export async function loudness (xlate, levels = measured()) {
  const newest = await gameOf(VERSIONS[NEWEST])
  const table = [...await soundTable(xlate)].sort(([a], [b]) => a - b)
  const games = await Promise.all(table.map(([protocol]) => gameOf(VERSIONS[protocol])))
  const rows = []
  table[0][1].forEach(({ sound }, number) => {
    // The game plays its music by itself.
    if (sound.startsWith('music')) return
    let last = null
    for (const [i, [protocol, sounds]] of table.entries()) {
      const { heard } = sounds[number]
      const is = heard && apart(newest, games[i], sound, heard, levels)
      if (last && is && last.pitch === is.pitch && last.other === is.other && (last.volume === is.volume || (is.other && Math.abs(Math.log10(last.volume / is.volume)) < CLOSE))) continue
      if (last) last.until = protocol
      last = is ? { number, sound, from: protocol, until: NEWEST, ...is } : null
      if (last) rows.push(last)
    }
  })
  return rows
}

const real = n => Number.isInteger(n) ? n.toFixed(1) : String(n)
const source = rows => `// GENERATED by tools/textures/loudness.js from Mojang's own lists of sounds. Do not edit: run it again.

/// How loud and how high an older game plays a sound of the newest one, for \`types.sound\`.
module gen.loudness

/// The number of a sound in 26.4.1 and its name, the first protocol this is for and the first it isn't for any more, and what to multiply its
/// volume and its pitch by. True if another recording stands in for it, which was measured.
pub const LOUDNESS: [(i32, str, i32, i32, f32, f32, bool); ${rows.length}] = [
${rows.map(r => `    (${r.number}, "${r.sound}", ${r.from}, ${r.until}, ${real(r.volume)}, ${real(r.pitch)}, ${r.other}),`).join('\n')}
]
`

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/textures/loudness.js')) {
  const [xlate, check] = process.argv.slice(2)
  if (!xlate || xlate.startsWith('--')) throw new Error('usage: loudness.js path/to/xlate [--check]')
  const levels = measured(); const lacks = new Set()
  const rows = await loudness(xlate, { get: key => levels.get(key), has: hash => { if (!levels.has(short(hash))) lacks.add(hash) } })
  if (lacks.size) throw new Error(`${lacks.size} recordings weren't measured yet: run tools/textures/measure.js`)
  console.log(`${new Set(rows.map(r => r.sound)).size} sounds, ${rows.length} rows`)
  if (check !== '--check') fs.writeFileSync(FILE, source(rows))
  else if (fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') !== source(rows)) throw new Error('engine/gen/loudness.calx is out of date')
}
