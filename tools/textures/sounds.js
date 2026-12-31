// The newer sounds an older game gets with its pack: which recordings, and under which names. Nothing of Mojang's is in the
// repository: a recording is known here by its name, its size and the SHA-1 Mojang lists it under, and the plugin fetches
// it from there. `sounds.txt` says what a sound is worth.
//
//   node tools/textures/sounds.js            what each version gets
//   node tools/textures/sounds.js 1.16.5     and every sound it lacks, with what is heard
//   node tools/textures/sounds.js --write    writes engine/gen/sounds.bin; --check says whether it is up to date
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { crc32 } from 'node:zlib'
import { VERSIONS } from '../registries/collect.mjs'
import { SILENT, sameAs, soundsOf } from '../registries/same.mjs'
import { CLIENTS } from './clients.js'
import { VERSION, about, fetched } from './jar.js'
import { ROOT, SHARED } from './places.js'
import { Bytes } from './recipe.js'

export const RECORDINGS = 'https://resources.download.minecraft.net'
export const addressOf = hash => `${RECORDINGS}/${hash.slice(0, 2)}/${hash}`

/** What a recording has to be worth for each KB, and how many bytes of those a player downloads at most. */
const LEAST = 0.6
const MOST = 5e6
/** The largest that comes for one sound alone, which else would have none: 100 KB. A music disc is one to three megabytes. */
const ONE = 1e5
/** The most a recording may come to for each sound that has none, whatever those are worth, so that only discs and long pieces of music and noise are left: 256 KB. */
const SMALL = 262144
/** The first protocol (1.9) for which they come. 1.8 has the most to download already. They take 0.3 MB of the room a server's own pack has (`has_room` in engine/textures/gathering.calx). */
const SMALL_FROM = 107
/** Up to how much a pack is filled with what is left, discs too, so that a game that lacks little hears everything: 8 MB. Older ones have more than that without. */
const FILLED = 8e6
/** The first protocol whose game holds several packs of a server's, and can fetch one while its player goes on playing. The music discs that find no room come in a pack of their own there. An older game gets them with all the rest, in a larger one (engine/textures/sounds.calx). */
const APART = 765
/** What comes along whatever else does, for a game that holds one pack: the newer song most players know, 1.4 MB. The other newer discs would be up to 18 MB more, before anybody is in the world. */
const ALWAYS = ['music_disc.lava_chicken']
/** What else such a game lacks but the discs comes along too if all of it is no more than this: 3 MB. On 1.19 to 1.19.4 that is the music of the cherry groves, 2.1 MB, and with it they have every sound but the discs. Older ones lack 11 to 19 MB of such music and hums. */
const ALONG = 3e6
/** A longer recording is fetched in parts of so many bytes, as engine/textures/sounds.calx has it. */
const PART = 262144

const plain = name => name.replace(/^minecraft:/, '')
const NEWEST = Math.max(...Object.keys(VERSIONS).map(Number))

/** What `version` has: `files`, its recordings by name with their SHA-1 and size, and `sounds`, its sounds.json. */
export async function gameOf (version) {
  const { url, sha1 } = (await about(version)).assetIndex
  const kept = (hash, address) => fetched(path.join(SHARED, 'sounds', `${hash}.json`), address, hash).then(file => JSON.parse(fs.readFileSync(file, 'utf8')))
  const { objects } = await kept(sha1, url)
  const { hash } = objects['minecraft/sounds.json']
  const files = new Map()
  for (const [name, { hash, size }] of Object.entries(objects)) {
    const file = /^minecraft\/sounds\/(.*)\.ogg$/.exec(name)?.[1]
    if (file) files.set(file, { hash, size })
  }
  return { files, sounds: await kept(hash, addressOf(hash)) }
}

/** The recordings `sound` plays, each with how it is played: `{ file, volume, pitch, weight, stream }`. */
export function entriesOf ({ sounds }, sound, depth = 0) {
  return (sounds[sound]?.sounds ?? []).flatMap(s => {
    const { name, type, volume = 1, pitch = 1, weight = 1, stream = false } = typeof s === 'string' ? { name: s } : s
    if (type !== 'event') return [{ file: plain(name), volume, pitch, weight, stream }]
    // A parrot that imitates a zombie is the zombie's sound, higher and quieter.
    if (depth === 4) return []
    return entriesOf({ sounds }, plain(name), depth + 1).map(e => ({ ...e, volume: e.volume * volume, pitch: e.pitch * pitch }))
  })
}

/** The rules of sounds.txt, and what they say of a sound: `{ worth, again }`. */
export function rulesFrom (text) {
  const rules = text.split('\n').map(line => line.replace(/#.*/, '').trim()).filter(Boolean).map(line => {
    const [worth, again, ...sounds] = line.split(/\s+/)
    if (!(worth >= 0) || !(again >= 0) || !sounds.length) throw new Error(`sounds.txt can't be read: ${line}`)
    const fits = new RegExp(`^(?:${sounds.map(s => s.replaceAll('.', '\\.').replaceAll('*', '.*')).join('|')})$`)
    return { worth: Number(worth), again: Number(again), fits }
  })
  return sound => rules.find(r => r.fits.test(sound)) ?? { worth: 0, again: 0 }
}

/** What 1.8 can turn down by itself, in the order of its settings. Its pack has to say which of them a sound belongs to. */
const GROUPS = ['master', 'music', 'record', 'weather', 'block', 'hostile', 'neutral', 'player', 'ambient']
/** Whose sounds the newest game has among its hostile ones (`getSoundSource`), by the first part of their names behind `entity.`. */
const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/supplement/pc/26.4/entities.json'), 'utf8'))
const HOSTILE = new Set(['hostile', ...entities.filter(e => e.category === 'Hostile mobs').map(e => e.name)])
// It keeps these beside the monsters, and their sounds elsewhere.
for (const name of ['end_crystal', 'strider', 'sulfur_cube']) HOSTILE.delete(name)
const GROUP_OF = [
  [/^music_disc\.|^block\.note_block\./, 'record'], [/^music\./, 'music'], [/^ambient\.|^entity\.firework_rocket\./, 'ambient'], [/^weather\.|^entity\.lightning_bolt\./, 'weather'],
  // 1.8 has all steps among the friendly mobs, a player's too.
  [/^block\.[^.]+\.(step|fall|hit)$/, 'neutral'], [/^(block|event\.raid|particle)\.|^ui\.(?!button|toast|hud)/, 'block'],
  [/^(item|enchant|event\.mob_effect|entity\.player)\./, 'player'], [/^entity\./, 'neutral']
]

/** Which of `GROUPS` 1.8 has a sound of the newest game in, or would. */
export function groupOf (sound) {
  if (HOSTILE.has(/^entity\.([^.]+)\./.exec(sound)?.[1])) return 'hostile'
  return GROUP_OF.find(([fits]) => fits.test(sound))?.[1] ?? 'master'
}

/**
 * The recordings a game gets that has `own`, their names there by SHA-1, and lacks the sounds `lacked`: a set of files of
 * the newest game. The best for its size comes first, and what it is worth depends on what is there already. Then each sound that is worth
 * anything and has none yet gets its smallest one, and so does any other for which that has no more than `small` bytes. Those that still have none get theirs as long as there is room, the smallest first.
 */
export function choose (newest, own, lacked, worthOf, small = SMALL) {
  const sizeOf = file => newest.files.get(file).size / 1024
  const there = new Set()
  const sounds = lacked.map(sound => ({ ...worthOf(sound), files: [...new Set(entriesOf(newest, sound).map(e => e.file))], has: 0 }))
  const users = new Map()
  for (const s of sounds) {
    for (const file of s.files) (users.get(file) ?? users.set(file, []).get(file)).push(s)
    s.has = s.files.filter(file => own.has(newest.files.get(file).hash)).length
  }
  const left = new Set([...users.keys()].filter(file => !own.has(newest.files.get(file).hash)))
  const take = file => { there.add(file); left.delete(file); for (const s of users.get(file)) s.has++ }
  for (let room = MOST; ;) {
    let best = null; let most = LEAST
    for (const file of left) {
      if (newest.files.get(file).size > room) continue
      const worth = users.get(file).reduce((sum, s) => sum + s.worth * s.again ** s.has, 0) / sizeOf(file)
      if (worth > most || (worth === most && best && file < best)) { best = file; most = worth }
    }
    if (!best) break
    room -= newest.files.get(best).size
    take(best)
  }
  for (const s of sounds) {
    if (!s.worth || s.has) continue
    const [file] = s.files.filter(f => newest.files.get(f).size <= ONE).sort((a, b) => sizeOf(a) - sizeOf(b) || (a < b ? -1 : 1))
    if (file) take(file)
  }
  const bytes = file => newest.files.get(file).size
  const smallest = s => s.files.reduce((a, b) => bytes(b) < bytes(a) || (bytes(b) === bytes(a) && b < a) ? b : a)
  for (const [file, its] of Map.groupBy(sounds.filter(s => !s.has), smallest)) if (bytes(file) / its.length <= small) take(file)
  let size = [...there].reduce((sum, file) => sum + bytes(file), 0)
  for (const [s, file] of sounds.map(s => [s, smallest(s)]).sort(([, a], [, b]) => bytes(a) - bytes(b) || (a < b ? -1 : 1))) {
    if (s.has || size + bytes(file) > FILLED) continue
    size += bytes(file)
    take(file)
  }
  return there
}

/** The CRC-32 of a recording that is fetched in parts, and the SHA-1 of each. */
async function partsOf ({ hash }) {
  const all = fs.readFileSync(await fetched(path.join(SHARED, 'sounds', `${hash}.ogg`), addressOf(hash), hash))
  return { crc: crc32(all), sums: Array.from({ length: Math.ceil(all.length / PART) }, (_, i) => crypto.createHash('sha1').update(all.subarray(i * PART, (i + 1) * PART)).digest('hex')) }
}

/** What every group of clients gets, by `CLIENTS`: `{ version, protocols, lacked, own, there, sounds, discs }`, where `discs` is what comes later: `{ there, sounds }`. */
export async function soundPacks (clients = CLIENTS) {
  const worthOf = rulesFrom(fs.readFileSync(new URL('./sounds.txt', import.meta.url), 'utf8'))
  const newest = await gameOf(VERSION)
  const all = soundsOf(NEWEST)
  const silent = all.filter(sound => !entriesOf(newest, sound).length)
  if (silent.join() !== all.filter(sound => SILENT.has(sound)).join()) throw new Error(`SILENT in tools/registries/same.mjs should have ${silent.join(', ')}`)
  const packs = await Promise.all(clients.map(async ({ version, protocols }) => {
    const games = await Promise.all(protocols.map(p => gameOf(VERSIONS[p])))
    // Only what every game of the group has under the same name.
    const own = new Map([...games.at(-1).files].filter(([file, { hash }]) => games.every(g => g.files.get(file)?.hash === hash)).map(([file, { hash }]) => [hash, file]))
    const lacked = all.filter(sound => entriesOf(newest, sound).length && protocols.some((p, i) => {
      // 1.16 and 1.17 have the steps on roots in their list, and no recording for them.
      const known = sameAs(sound, p)
      return known === null || !entriesOf(games[i], known).length
    }))
    const there = choose(newest, own, lacked, worthOf, protocols[0] < SMALL_FROM ? 0 : SMALL)
    if (protocols[0] < APART) for (const sound of ALWAYS) for (const { file } of entriesOf(newest, sound)) there.add(file)
    const heard = file => there.has(file) || own.has(newest.files.get(file).hash)
    const sounds = lacked.filter(sound => entriesOf(newest, sound).some(e => heard(e.file)))
    const left = Object.groupBy(lacked.filter(sound => !sounds.includes(sound)), sound => sound.startsWith('music_disc.') ? 'discs' : 'others')
    const later = new Map((left.discs ?? []).map(sound => [sound, entriesOf(newest, sound).map(e => e.file)]))
    const size = file => newest.files.get(file).size
    const others = (left.others ?? []).map(sound => [sound, [entriesOf(newest, sound).map(e => e.file).reduce((a, b) => size(b) < size(a) ? b : a)]])
    if (protocols[0] < APART && others.reduce((sum, [, [file]]) => sum + size(file), 0) <= ALONG) {
      for (const [sound, [file]] of others) { sounds.push(sound); there.add(file) }
    }
    return { version, protocols, lacked, own, there, sounds, discs: { sounds: [...later.keys()], there: new Set([...later.values()].flat()) } }
  }))
  const long = [...new Set(packs.flatMap(p => [...p.there, ...p.discs.there]))].filter(file => newest.files.get(file).size > PART)
  const parts = new Map(await Promise.all(long.map(async file => [file, await partsOf(newest.files.get(file))])))
  return { newest, packs, parts }
}

/** How a recording is played, in the bits that go with it: what isn't there is 1, or no. */
const VOLUME = 1; const PITCH = 2; const WEIGHT = 4; const STREAM = 8
const FORMAT = 6
/** How many bytes tell a pack from another one. */
const MARK = 8
const PREFIX = 'subtitles.'

const bits = (list, chosen) => {
  const out = Buffer.alloc(Math.ceil(list.length / 8))
  for (const [i, one] of list.entries()) if (chosen.has(one)) out[i >> 3] |= 1 << (i & 7)
  return out
}
// How many there are, where each is behind these, and then each.
const indexed = bodies => {
  const out = new Bytes().raw(u16(bodies.length))
  let from = 0
  for (const body of bodies) { out.u32(from); from += body.length }
  for (const body of bodies) out.raw(body)
  return out.done()
}
const sha1 = what => crypto.createHash('sha1').update(what).digest('hex')
const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b }
const byBytes = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b))

/** The engine's table, as engine/textures/sounds.calx reads it, which has the format. */
export function table ({ newest, packs, parts }) {
  const made = packs.filter(p => p.there.size)
  const names = [...new Set(made.flatMap(p => [...p.sounds, ...p.discs.sounds]))].sort(byBytes)
  const wanted = new Set(names.flatMap(name => entriesOf(newest, name).map(e => e.file)))
  const hashOf = file => newest.files.get(file).hash
  // Those that come in parts are the last ones, so that nothing gets between the parts.
  const recordings = [...wanted].filter(file => made.some(p => p.there.has(file) || p.discs.there.has(file) || p.own.has(hashOf(file)))).sort((a, b) => parts.has(a) - parts.has(b) || byBytes(a, b))
  const at = new Map(recordings.map((file, i) => [file, i]))
  const ids = soundsOf(NEWEST)

  const numbers = [u16(ids.length), ...ids.map(name => u16(names.indexOf(name) + 1))]
  const bodies = names.map(name => {
    const { subtitle = '' } = newest.sounds[name]
    if (subtitle && !subtitle.startsWith(PREFIX)) throw new Error(`${name}: the subtitle ${subtitle}`)
    const entries = entriesOf(newest, name).filter(e => at.has(e.file))
    const out = new Bytes().text(name).text(subtitle.slice(PREFIX.length)).raw([GROUPS.indexOf(groupOf(name))]).varint(entries.length)
    for (const { file, volume, pitch, weight, stream } of entries) {
      out.varint(at.get(file)).raw([(volume !== 1 ? VOLUME : 0) | (pitch !== 1 ? PITCH : 0) | (weight !== 1 ? WEIGHT : 0) | (stream ? STREAM : 0)])
      if (volume !== 1) out.varint(Math.round(volume * 1000))
      if (pitch !== 1) out.varint(Math.round(pitch * 1000))
      if (weight !== 1) out.varint(weight)
    }
    return out.done()
  })
  // What a pack has, whatever the others have and wherever it stands here.
  const markOf = ({ protocols, own, there, sounds }) => sha1(JSON.stringify([protocols, [...sounds].sort(byBytes).map(name => [name, newest.sounds[name].subtitle, groupOf(name), entriesOf(newest, name).map(({ file, ...how }) => {
    const hash = hashOf(file)
    return there.has(file) ? [hash, file, how] : own.has(hash) ? [own.get(hash), how] : null
  })])]))
  const list = new Bytes().varint(made.length)
  for (const pack of made) {
    const { protocols, own, there, sounds, discs } = pack
    const one = new Bytes().raw(Buffer.from(markOf(pack).slice(0, 2 * MARK), 'hex')).varint(protocols.length)
    for (const p of protocols) one.varint(p)
    const its = new Set(recordings.filter(file => own.has(hashOf(file))))
    one.raw(bits(names, new Set(sounds))).raw(bits(recordings, there)).raw(bits(recordings, its))
    // Those it has under another name.
    const other = [...its].filter(file => own.get(hashOf(file)) !== file)
    one.varint(other.length)
    for (const file of other) one.varint(at.get(file)).text(own.get(hashOf(file)))
    if (discs.there.size) one.raw(bits(names, new Set(discs.sounds))).raw(bits(recordings, discs.there))
    list.varint(one.length).raw(one.done())
  }
  const files = indexed(recordings.map(file => {
    const out = new Bytes().raw(Buffer.from(hashOf(file), 'hex')).varint(newest.files.get(file).size).text(file)
    if (parts.has(file)) out.u32(parts.get(file).crc).raw(Buffer.from(parts.get(file).sums.join(''), 'hex'))
    return out.done()
  }))

  const sections = [Buffer.concat(numbers), indexed(bodies), list.done(), files]
  const out = new Bytes().raw(Buffer.from('RFSN')).raw([FORMAT])
  let start = 5 + 4 * sections.length
  for (const s of sections) { out.u32(start); start += s.length }
  for (const s of sections) out.raw(s)
  return out.done()
}

/** What the engine's table says: for each pack `{ mark, protocols, sounds, files, bytes, discs }`, with what tells it from another one, the names of its sounds and recordings, and `discs` the same of the pack that comes later, or null. */
export function read (bytes = fs.readFileSync(TABLE)) {
  let at = 0
  const varint = () => { let n = 0; for (let k = 1; ; k *= 128) { const b = bytes[at++]; n += (b & 127) * k; if (b < 128) return n } }
  const text = () => { const n = varint(); at += n; return bytes.toString('utf8', at - n, at) }
  const start = i => bytes.readUInt32BE(5 + 4 * i)
  const many = (n, one) => Array.from({ length: n }, one)
  const chosen = list => { const from = at; at += Math.ceil(list.length / 8); return list.filter((_, i) => bytes[from + (i >> 3)] & 1 << (i & 7)) }
  const heavy = files => files.reduce((sum, f) => sum + f.size, 0)
  // Each of a section that says first where they are.
  const indexed = (section, one) => {
    const count = bytes.readUInt16BE(start(section))
    const places = start(section) + 2
    return many(count, (_, i) => { at = places + 4 * count + bytes.readUInt32BE(places + 4 * i); return one() })
  }
  const names = indexed(1, text)
  const files = indexed(3, () => { at += 20; const sha1 = bytes.toString('hex', at - 20, at); const size = varint(); return { sha1, size, file: text() } })
  at = start(2)
  return many(varint(), () => {
    const next = varint() + at
    const mark = bytes.toString('hex', at, at += MARK)
    const protocols = many(varint(), varint)
    const sounds = chosen(names)
    const there = chosen(files)
    // What the game has itself.
    chosen(files)
    many(varint(), () => [varint(), text()])
    const later = at < next ? { sounds: chosen(names), files: chosen(files) } : null
    return { mark, protocols, sounds, files: there, bytes: heavy(there), discs: later && { ...later, bytes: heavy(later.files) } }
  })
}

const TABLE = path.join(ROOT, 'engine/gen/sounds.bin')
/** The discs of all the larger packs up to 1.20.2 (`textures.sounds.has_larger`), as `textures.met` tells them from those of another Refract. */
const discsOf = bytes => sha1(JSON.stringify(read(bytes).filter(p => p.protocols[0] < APART).map(p => [p.protocols, p.discs?.sounds, p.discs?.files.map(f => f.sha1)])))
const moduleOf = bytes => `// GENERATED by tools/textures from Mojang's lists of recordings. Do not edit: run \`node tools/textures/sounds.js --write\` again.

/// The newer sounds an older client gets with its pack: which recordings, by their SHA-1, and under which names
/// (\`textures/sounds.calx\`).
module gen.sounds

pub const SOUNDS: [u8; ${bytes.length}] = embed("sounds.bin")

/// Another one as soon as any of the discs is that a larger pack up to 1.20.2 has besides the usual one (\`textures.sounds.has_larger\`).
pub const LARGER_MARK: str = "${discsOf(bytes)}"
`

async function main (only) {
  const found = await soundPacks()
  const { newest, packs } = found
  const all = soundsOf(NEWEST).length
  if (only === '--write' || only === '--check') {
    const bytes = table(found)
    const files = [[TABLE, bytes], [TABLE.replace(/bin$/, 'calx'), Buffer.from(moduleOf(bytes))]]
    for (const [file, now] of files) {
      if (only === '--write') fs.writeFileSync(file, now)
      else if (!fs.existsSync(file) || !fs.readFileSync(file).equals(now)) throw new Error(`${path.relative(ROOT, file)} is out of date: run node tools/textures/sounds.js --write`)
    }
    console.log(`${only === '--write' ? 'wrote' : 'as it should be:'} ${bytes.length} bytes for ${read(bytes).length} packs`)
    return
  }
  for (const { version, protocols, lacked, there, sounds, own, discs } of packs) {
    if (only && version !== only) continue
    const mb = [...there].reduce((sum, file) => sum + newest.files.get(file).size, 0) / 1e6
    const right = soundsOf(NEWEST).filter(s => protocols.every(p => sameAs(s, p) !== null)).length
    console.log(`${version.padEnd(8)} ${String(there.size).padStart(4)} recordings, ${mb.toFixed(1)} MB: ${Math.round(right / all * 100)} % of the sounds are right without them and ${Math.round((right + sounds.length) / all * 100)} % with them${discs.there.size ? `, and later ${discs.sounds.length} more, ${([...discs.there].reduce((sum, file) => sum + newest.files.get(file).size, 0) / 1e6).toFixed(1)} MB` : ''}`)
    if (!only) continue
    for (const sound of lacked) {
      const files = [...new Set(entriesOf(newest, sound).map(e => e.file))]
      const size = f => `${f} ${Math.round(newest.files.get(f).size / 1024)}`
      console.log(`  ${sound}: ${files.filter(f => there.has(f)).map(size).join(', ')}${files.some(f => own.has(newest.files.get(f).hash)) ? ' (and its own)' : ''} | ${files.filter(f => !there.has(f)).map(size).join(', ')}`)
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2])
