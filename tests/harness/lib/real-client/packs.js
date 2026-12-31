// Refract's resource packs in a real client's run: what the player says to the game's question about
// them, and the two things that can be different on the way: a download that fails, and a server that
// has a pack of its own.

import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import zlib from 'node:zlib'
import { CLIENTS, meta } from '../../../../tools/textures/clients.js'
import { items } from '../../../../tools/textures/data.js'
import { Jar } from '../../../../tools/textures/jar.js'
import { above, below } from '../../../../tools/textures/mappings.js'
import { read as soundPacks } from '../../../../tools/textures/sounds.js'
import { packsIn } from '../texture-fetch.js'
import { toProtocol } from '../versions.js'
import { GUI_SCALE, sleep } from './client.js'

/** What Refract logs when the server hands them all out. */
export const READY = /Newer textures are ready/
/** What it logs when it has made one pack out of the server's own, or a plugin's, and its own, for a game that holds only one. */
export const JOINED = /resource pack(?: of a plugin)? and the newer textures in one/
/** What it logs when it has made a copy of such a pack that 1.20.3 to 1.21.8 can read. */
export const COPIED = /get a copy of the .*resource pack/
/** What a game from 1.20.3 on logs when it can't read what a pack says of itself. It drops all of the server's then, and still says that it stands in the world. */
export const DROPPED = /Invalid pack metadata in .*ignoring all/

/** What it logs when it has made a pack with the newer sounds, for the first player who could use one, and as 0.3.0 and 0.4.0 said it. */
export const SOUNDS_MADE = /(?:get newer sounds when they join\. The pack includes|who join from now on hear newer sounds as they are:) (\d+) recordings/
/** What it logs after a start when it still has the ones from before, so also after an update that changes none of them. */
export const SOUNDS_KEPT = /Newer sounds are ready for players on/
/** What it logs when it has made the pack with the largest music discs, which a game fetches while its player goes on. */
export const DISCS_MADE = /also download the largest music discs while their players play\. The pack includes (\d+) recordings/
/** What it logs when it has made the larger pack with them, for who has met one of them on a game that holds one pack, and with the server's own in it too. */
export const LARGER_MADE = /largest music discs get those discs when they join\. The pack includes (\d+) recordings/
export const LARGER_WITH_OWN = /largest music discs get those discs when they join\. .* with the (?:server's own resource pack|resource pack of a plugin)/
/** What a game from 1.20.3 on says as it begins to fetch that one, whose name is another than those of the textures and the sounds (`PACK` and `SOUNDS` in engine/steps/s777_778/packs.calx). Not where the server has a pack of its own too. */
export const DISCS_FETCHED = /Existing file \S*\/downloads\/(?!5e7a0c1b-6f2d-4e83-a4d3-82e1b0c5946[78]\/)[0-9a-f-]{36}\/\S+ not found/
/** The same, if the server's own pack is in it too. */
export const SOUNDS_WITH_OWN = /get newer sounds when they join\. .* with the (?:server's own resource pack|resource pack of a plugin)/

/** The server's own pack on its way to the game, in Refract's trace. */
export const OWN_SENT = /S>C \w+ add_resource_pack/
/** What the server logs when Refract offers its pack to a player who waited for it, or came to the server before it. */
export const OFFERED_LATE = /S>C play custom_payload .*=> .*(?:resource_pack_send|add_resource_pack)/

/** What a game says of a pack it was offered, in Refract's trace. */
export const SAID_OF_A_PACK = /C>S \w+ resource_pack_receive/

/**
 * What a run can be about. `yes` and `no`: what the player says. `broken`: yes, and the download is
 * not there. `once`: yes, and the first download breaks off. `own`: yes, on a server that has a pack of its own. `plugin`: yes, on one where another plugin has files for the game. `early`: yes, and the player comes while the packs are
 * made. `late`: the same, and that takes so long that the question comes in the middle of the scene. `asked`, on 1.8: nothing at join, and yes
 * once the scene has clicked its way there in the chat. `by-hand`, on 1.8: the player has put the pack in themselves.
 * `sounds`: yes, on a server where somebody with such a game has been before, so the newer sounds are there too. In the others they are off.
 * `own-sounds`, `own-early`, `own-late` and `own-once` are those on a server that has a pack of its own (`kindOf`). `own-first`: nobody with such a game has been
 * there, so a game that holds one pack gets the server's alone, and the one of both in the world. `own-dead`: the server's own isn't where it
 * says, and the newer sounds are there.
 *
 * Behind a slash stand the packs whose download breaks off, each as often as it does: with `sounds/sounds` the one of the newer sounds, which has the textures too up to 1.20.2, does once, with
 * `own-sounds/textures+sounds+sounds` that one twice and the textures once. `once` is `yes/first`: whichever comes first.
 */
export const ANSWERS = ['yes', 'no', 'broken', 'once', 'own', 'plugin', 'early', 'late', 'asked', 'by-hand', 'sounds', 'own-sounds', 'own-early', 'own-late', 'own-first', 'own-once', 'own-dead']

/** Whether a run can be about `text`: one of `ANSWERS`, and for a player who says yes to what is there which downloads break off. */
export function isAnswer (text) {
  const [answer, downloads] = text.split('/')
  return ANSWERS.includes(answer) && (!text.includes('/') || (['yes', 'sounds', 'own', 'own-sounds'].includes(answer) && downloads.split('+').every(pack => ['textures', 'sounds'].includes(pack))))
}

/** What one of `ANSWERS` comes down to: what the player does, whether the newer sounds are there, and when the player comes if that is before the packs are ready. */
export function kindOf (answer) {
  const [, own, when, downloads] = /^(?:(own)-(?=.))?(.+?)(?:\/(.+))?$/.exec(answer)
  const breaks = when === 'once' ? ['first'] : downloads?.split('+')
  return { answer: own ?? when, sounds: ['sounds', 'dead'].includes(when), comes: ['early', 'late', 'first'].includes(when) ? when : null, ...(breaks && { breaks }), ...(when === 'dead' && { dead: true }) }
}
/** Whether what a visit with this answer waits for (`OWN_SENT`, `OFFERED_LATE`) stands only in Refract's trace. One who comes when the packs are ready, and says yes or no to them, waits for none of it. */
export const readsTrace = ({ answer, comes }) => Boolean(comes) || !['yes', 'no', 'broken', 'once'].includes(answer)
/** Those that begin with the message in 1.8's chat, on a server with the settings it comes with. */
export const BY_CHAT = ['asked', 'by-hand']

// 1.20.3 is the first that holds several server packs and is asked about each.
export const SEVERAL_PACKS = 765
/** The last protocol whose game gets no other pack in the world while it has one on (`TAKES_ONE` in engine/steps/s777_778/packs.calx). */
export const TAKES_ONE = 404

/**
 * How long the player thinks about the server's own pack. The server waits in its configuration phase for
 * the answer, and a game leaves that hears nothing for 30 seconds.
 */
export const THINKS_MS = 35000

/**
 * Whether the game says over the whole screen that a pack couldn't be applied, and asks whether to go on
 * without it or to leave: 1.17 to 1.20.2.
 */
export const SAYS_IT_FAILED = (version) => { const protocol = toProtocol(version); return protocol >= 755 && protocol < SEVERAL_PACKS }

/** The pack Refract has for the game `version`, as tools/textures/build.js noted it, or undefined. */
export function packFor (version) {
  const made = JSON.parse(fs.readFileSync(new URL('../../../../tools/textures/made.json', import.meta.url), 'utf8'))
  return made.packs.find(p => p.protocols.includes(toProtocol(version)))
}

const soundsFor = (version) => soundPacks().find(p => p.protocols.includes(toProtocol(version)))
/** The newer sounds the game `version` gets with its pack, by their names, or none. */
export const newerSounds = (version) => soundsFor(version)?.sounds ?? []
/** And those it fetches while its player goes on, and has from the next visit on. */
export const largestDiscs = (version) => toProtocol(version) < SEVERAL_PACKS ? [] : soundsFor(version)?.discs?.sounds ?? []
/** The files of the packs with these that the server in `dir` has for the game `version`. Their names say what is in them. */
export function discsIn (dir, version) {
  const folder = path.join(packsIn(dir), 'sounds')
  return fs.existsSync(folder) ? fs.readdirSync(folder).filter(file => file.startsWith(`discs${packFor(version).protocols[0]}-`)) : []
}

/**
 * What is wrong with the pack a client got, which has the recordings of `want` and, if it is the only one, all of the textures' pack too, and all
 * of the server's `own` if that has one.
 */
export function packFaults (bytes, want, textures, own) {
  const pack = new Jar('sounds', '', bytes)
  const out = []
  for (const { file, sha1 } of want.files) {
    const name = `assets/refract/sounds/${file}.ogg`
    if (!pack.files.has(name)) out.push(`${file} isn't in it`)
    else if (crypto.createHash('sha1').update(pack.readPath(name)).digest('hex') !== sha1) out.push(`${file} isn't what Mojang has`)
  }
  const list = JSON.parse(pack.readPath('assets/refract/sounds.json'))
  const [has, lacks] = [new Set(Object.keys(list)), want.sounds.filter(sound => !list[sound])]
  if (lacks.length || has.size !== want.sounds.length) out.push(`it lists ${has.size} sounds, not ${want.sounds.length}, and lacks ${lacks.join(' ') || 'none'}`)
  for (const [sound, { sounds }] of Object.entries(list)) {
    for (const { name } of sounds) if (name.startsWith('refract:') && !pack.files.has(`assets/refract/sounds/${name.slice(8)}.ogg`)) out.push(`${sound} plays ${name}, which isn't there`)
  }
  const other = new Jar('textures', '', textures)
  const theirs = want.protocols[0] < SEVERAL_PACKS ? [...other.files.keys()] : ['pack.mcmeta']
  const servers = own ? new Jar('own', '', own).files : new Map()
  // The server's own files count where both have one, and they begin the pack as they are.
  if (own && !bytes.subarray(0, own.readUInt32LE(own.length - 6)).equals(own.subarray(0, own.readUInt32LE(own.length - 6)))) out.push("the server's own files are not in it as they were")
  for (const name of theirs.filter(n => !servers.has(n))) if (!pack.files.has(name) || !pack.readPath(name).equals(other.readPath(name))) out.push(`${name} of the textures isn't in it as it was`)
  const more = pack.files.size - want.files.length - new Set([...theirs, ...servers.keys()]).size - 1
  if (more) out.push(`it has ${more} files too many`)
  return out
}

/**
 * Whether Refract offers `pack`, one of made.json, on a server that has one of its own: wherever the game holds
 * several. It lies beneath the server's, without what stands on a file that one changes.
 */
export const besideOwn = (pack) => pack.protocols[0] >= SEVERAL_PACKS

/**
 * Whether Refract makes one pack of the server's own and `pack` there: where the game holds only one. The first
 * player with such a game still gets the server's alone.
 */
export const oneOfBoth = (pack) => !besideOwn(pack)

/**
 * Whether the game with `pack` can't read the one Calcite makes of its plugins' files, which says its format as 1.21.9 and later do. The first
 * player with such a game loses Refract's with it, and the next get a copy that says it the old way.
 */
export const needsCopy = (pack) => besideOwn(pack) && pack.protocols[0] <= 772

/** Whether Refract looks into the server's own pack for what the two have in common. */
export const looksIntoOwn = (pack) => besideOwn(pack) && (pack.protocols[0] < 768 || pack.states > 0)

/** Says of each download, by the name of its pack, whether it breaks off. `breaks` are those that do, and `textures` is the SHA-1 of the pack without sounds. */
export function breaker (breaks, textures) {
  const left = [...breaks]
  return (name) => {
    const at = left.findIndex(pack => pack === 'first' || pack === (name.startsWith(textures) ? 'textures' : 'sounds'))
    if (at >= 0) left.splice(at, 1)
    return at >= 0
  }
}

/**
 * What a game that holds one pack fetches when `breaks` break off, the last of which it has if there is `has`. The one with the newer sounds is offered twice, and then the textures
 * alone. Without the sounds those are offered twice.
 */
export function oneAfterFailures (sounds, breaks) {
  const [offers, broken] = [sounds ? ['sounds', 'sounds', 'textures'] : ['textures', 'textures'], breaker(breaks, 'textures')]
  const at = offers.findIndex(pack => !broken(pack))
  return { fetched: offers.slice(0, at < 0 ? offers.length : at + 1), has: at < 0 ? [] : [offers[at]] }
}

/**
 * What a game that holds several packs does when it is offered `packs` and the downloads `breaks` break off: which it fetches, and which it has in the end.
 * One that fails takes the others offered with it along, so what is left comes again. What the game has fetched it doesn't fetch again, and what
 * failed twice isn't offered any more.
 */
export function afterFailures (packs, breaks) {
  const [has, failed, broken] = [new Set(), [], breaker(breaks, 'textures')]
  const fetched = []
  let offered = packs
  for (;;) {
    let whole = true
    for (const pack of offered.filter(p => !has.has(p))) {
      fetched.push(pack)
      if (!broken(pack)) has.add(pack)
      else { failed.push(pack); whole = false }
    }
    if (whole) return { fetched, has: offered }
    offered = offered.filter(p => failed.filter(f => f === p).length < 2)
  }
}

/**
 * What `version` ought to do in such a run: how many questions come before the player is in the
 * world and how many after, how many packs the game then loads without a question, how many of
 * the packs on the game's port it fetches, with `own` how often it asks for the server's, with `copy` whether that is a copy, with `packs` which of them that are, and with `none` whether it has none in the end. `alone`: Refract makes no packs, and the server's own is all there is. 1.8 is offered none unless the settings say so: `untouched` for a server whose
 * settings are as they came.
 */
export function expected (version, answer, { untouched = false, sounds = false, comes = null, breaks = [], alone = false } = {}) {
  if (alone) return { early: 1, late: 0, unasked: 0, fetched: 0, own: 1 }
  const pack = untouched && toProtocol(version) === 47 ? undefined : packFor(version)
  const one = pack ? 1 : 0
  if (answer === 'late' || BY_CHAT.includes(answer)) return { early: 0, late: 0, unasked: 0, fetched: 0 }
  // Calcite sends a plugin's in the world, and Refract's goes right before it. A game that holds only one gets one of both.
  if (answer === 'plugin') return { early: 0, late: 1, unasked: 0, fetched: pack && besideOwn(pack) ? 2 : 1, own: pack && oneOfBoth(pack) ? 0 : 1, copy: Boolean(pack && needsCopy(pack)) }
  // A game that holds several has the sounds in a pack beside it, and asks once about both.
  const heard = one && sounds && newerSounds(version).length
  const several = toProtocol(version) >= SEVERAL_PACKS
  // Refract offers what couldn't be fetched once more, and the game doesn't ask again. Where one pack has the sounds too, the second is the one without them.
  if (answer === 'broken') return { early: 0, late: one, unasked: 0, fetched: 2 * one }
  const { fetched: packs, has } = !one ? { fetched: [], has: [] } : several ? afterFailures(['textures', ...(heard ? ['sounds'] : [])], breaks) : oneAfterFailures(heard, breaks)
  const fetched = packs.length
  const names = breaks.length ? { packs } : {}
  if (answer !== 'own') return { early: 0, late: one, unasked: 0, fetched: answer === 'no' ? 0 : fetched, ...names, ...(one && !has.length && { none: true }) }
  // Who comes before Refract's pack is made has the server's own by then, and gets the other one later without a question: beneath it, or one of both in its
  // place where a game holds only one. With `late` that is in the middle of the scene. Up to 1.13.2 it is at the next join.
  if (comes && toProtocol(version) <= TAKES_ONE) return { early: 1, late: 0, unasked: 0, fetched: 0, own: 1 }
  if (comes && (comes !== 'first' || (pack && oneOfBoth(pack)))) return { early: 1, late: 0, unasked: comes === 'late' ? 0 : one, fetched: comes === 'late' ? 0 : one, own: 1 }
  // Every version is asked about the server's own before it is in the world. That yes counts for the server,
  // so where Refract offers its pack as well the game asks no more. Where Refract's lies beneath, both come
  // with that question and are loaded at once. A game that holds only one gets one of both.
  // When a download breaks off, Refract's come once more where they lie beneath, and the server's own isn't fetched again. A game that holds only one
  // gets the server's alone.
  const both = pack && oneOfBoth(pack)
  return { early: 1, late: 0, unasked: pack && besideOwn(pack) && !looksIntoOwn(pack) ? 1 : 0, fetched: both ? 1 : fetched, own: both && !breaks.length ? 0 : 1, ...(!both && names) }
}

/**
 * Says yes or no to the question the game opens over itself. Up to 1.16 its two buttons sit in the
 * same place. Later they move with the length of the text, and the keyboard reaches them: yes first.
 */
export async function answerPack ({ client, display, version, answer }) {
  const [major, minor] = version.split('.').map(Number)
  if (major > 1 || minor > 16) {
    for (const key of answer === 'no' ? ['Tab', 'Tab', 'Return'] : ['Tab', 'Return']) {
      display.key(key)
      await sleep(300)
    }
    return
  }
  const width = display.width / GUI_SCALE
  const height = display.height / GUI_SCALE
  const x = width / 2 - 155 + (answer === 'no' ? 235 : 75)
  const y = Math.floor(height / 6) + 106
  display.pointer(x * GUI_SCALE, y * GUI_SCALE)
  await sleep(300)
  await client.leftClick()
}

/** Puts the pack the server at `port` has for `version` in the game's folder, and returns the option that turns it on. */
export async function putInByHand ({ version, port, game }) {
  const { sha1 } = packFor(version)
  const response = await fetch(`http://127.0.0.1:${port}/${sha1}.zip`)
  if (!response.ok) throw new Error(`the server answers ${response.status} for its pack`)
  const folder = path.join(game, 'resourcepacks')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, `${sha1}.zip`), Buffer.from(await response.arrayBuffer()))
  return { resourcePacks: `["${sha1}.zip"]` }
}

/**
 * Puts a pack of the player's own in the game's folder, and returns the option that turns it on. Its pictures are not as large as the game's: a diamond of 8 by 8 dots, with which
 * the game makes one smaller copy less of every picture, and stone, dirt and sand of 128. So all others lie elsewhere on its large picture.
 */
export function putPlayersIn ({ version, game }) {
  const { format } = CLIENTS.find(c => c.protocols.includes(toProtocol(version)))
  const [items, blocks] = format < 4 ? ['items', 'blocks'] : ['item', 'block']
  const pictures = [[`${items}/diamond`, [255, 0, 200], 8], [`${blocks}/stone`, [90, 90, 120], 128], [`${blocks}/dirt`, [120, 80, 40], 128], [`${blocks}/sand`, [230, 220, 150], 128]]
  const folder = path.join(game, 'resourcepacks')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'mine.zip'), zip([
    ['pack.mcmeta', Buffer.from(JSON.stringify({ pack: { ...meta(format).pack, description: 'The pack of the player' } }))],
    ...pictures.map(([name, color, side]) => [`assets/minecraft/textures/${name}.png`, plain(color, side)])
  ]))
  return { resourcePacks: `["${format < 4 ? '' : 'file/'}mine.zip"]` }
}

/** The items the game `version` lacks, which it sees by the pack or as stand-ins. */
export function newerItems (version) {
  const protocol = toProtocol(version)
  const [down, up] = [below(protocol, 'item'), above(protocol, 'item')]
  // The newest game has no table: it lacks nothing.
  return down ? [...items.values()].filter(i => up[down[i.id]] !== i.id).map(i => i.name) : []
}

/** A scene's `items`: a list as it is, `newer` for what `version` lacks, `newer 1.14.4` for what that one lacks. */
export function itemsOf (wanted, version) {
  if (typeof wanted !== 'string') return wanted
  const [, other] = /^newer(?: ([\d.]+))?$/.exec(wanted) ?? (() => { throw new Error(`a scene's items are a list, "newer" or "newer <version>", not "${wanted}"`) })()
  return newerItems(other ?? version)
}

const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }

/** A picture of 16 by 16 pixels in one color, as a PNG. */
function plain (rgb, side = 16) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    return Buffer.concat([u32(data.length), body, u32(zlib.crc32(body))])
  }
  const row = Buffer.concat([Buffer.from([0]), ...Array(side).fill(Buffer.from(rgb))])
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(side), u32(side), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(side).fill(row)))),
    chunk('IEND', Buffer.alloc(0))
  ])
}

/** A zip of `files`, `[name, bytes]` each, not compressed. */
export function zip (files) {
  const parts = []
  const list = []
  let at = 0
  for (const [name, data] of files) {
    // What the file's own header and its line in the directory have in common.
    const head = Buffer.alloc(26)
    head.writeUInt16LE(10, 0)
    head.writeUInt16LE(0x21, 8)
    head.writeUInt32LE(zlib.crc32(data), 10)
    head.writeUInt32LE(data.length, 14)
    head.writeUInt32LE(data.length, 18)
    head.writeUInt16LE(name.length, 22)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(at, 10)
    parts.push(Buffer.from('504b0304', 'hex'), head, Buffer.from(name), data)
    list.push(Buffer.from('504b01020a00', 'hex'), head, tail, Buffer.from(name))
    at += 30 + name.length + data.length
  }
  const directory = Buffer.concat(list)
  const end = Buffer.alloc(18)
  end.writeUInt16LE(files.length, 4)
  end.writeUInt16LE(files.length, 6)
  end.writeUInt32LE(directory.length, 8)
  end.writeUInt32LE(at, 12)
  return Buffer.concat([...parts, directory, Buffer.from('504b0506', 'hex'), end])
}

/**
 * A pack a server owner could have, of our own making: a diamond is all pink in it, so a picture shows
 * at once whether the game has it. Older games keep the pictures of items in a folder of another name.
 * The items and blocks in `changes` look like that diamond too, and `changes.sounds` has a recording for each sound (heard.js).
 * `changes.models` has models for an item by the number in its `custom_model_data`, as a pack with furniture has them: `{ "paper": { "1001": … } }`.
 */
export const ownPack = (version, changes) => zip(ownFiles(version, changes))

/** The files in it, `[path, bytes]` each. */
export function ownFiles (version, asked = {}) {
  const changes = { ...asked, pictures: asked.pictures?.[version] ?? asked.pictures }
  // The game the server itself speaks isn't in the list, as it needs nothing of Refract's. The newest one's files do for it.
  const last = CLIENTS.at(-1)
  const newer = toProtocol(version) > Math.max(...last.protocols)
  const client = newer ? last : CLIENTS.find(c => c.protocols.includes(toProtocol(version)))
  if (!client) throw new Error(`tools/textures/clients.js doesn't say what a pack for ${version} looks like`)
  const pink = plain([255, 0, 200])
  // Up to 1.12.2 the folders of pictures are called otherwise, and a block without states has a word for that.
  const old = client.format < 4
  const flat = client.format === 1 ? 'builtin/generated' : 'minecraft:item/generated'
  const [items, blocks, only, own] = old ? ['items', 'blocks', 'normal', 'own'] : ['item', 'block', '', 'minecraft:block/own']
  const json = (value) => Buffer.from(JSON.stringify(value))
  return [
    ['pack.mcmeta', Buffer.from(JSON.stringify({ pack: { ...meta(client.format).pack, ...(newer && { max_format: 999 }), description: 'The pack of the server itself' } }))],
    ['assets/minecraft/textures/item/diamond.png', pink],
    ['assets/minecraft/textures/items/diamond.png', pink],
    ...(changes.items ?? []).map(item => [`assets/minecraft/models/item/${item}.json`, json({ parent: flat, textures: { layer0: `minecraft:${items}/diamond` } })]),
    // 1.14 to 1.21.3 look for them in the item's model, and newer games in a file of its own.
    ...Object.entries(changes.models ?? {}).flatMap(([item, models]) => [
      [`assets/minecraft/models/item/${item}.json`, json({ parent: flat, textures: { layer0: `minecraft:${items}/${item}` }, overrides: Object.keys(models).map(n => ({ predicate: { custom_model_data: Number(n) }, model: `own:item/own_${n}` })) })],
      [`assets/minecraft/items/${item}.json`, json({ model: {
        type: 'minecraft:range_dispatch', property: 'minecraft:custom_model_data',
        entries: Object.keys(models).map(n => ({ threshold: Number(n), model: { type: 'minecraft:model', model: `own:item/own_${n}` } })),
        fallback: { type: 'minecraft:model', model: `minecraft:item/${item}` }
      } })],
      ...Object.entries(models).map(([n, model]) => [`assets/own/models/item/own_${n}.json`, json(model)])
    ]),
    // From 1.21.11 on a block can't have an item's picture.
    ...(changes.blocks?.length ? [[`assets/minecraft/textures/${blocks}/own.png`, pink], ['assets/minecraft/models/block/own.json', json({ parent: 'minecraft:block/cube_all', textures: { all: `minecraft:${blocks}/own` } })]] : []),
    ...(changes.blocks ?? []).map(block => [`assets/minecraft/blockstates/${block}.json`, json({ variants: { [only]: { model: own } } })]),
    // Sounds of a name of its own, as servers have them: `own:block.deepslate.step`.
    ...(changes.sounds ? [['assets/own/sounds.json', json(Object.fromEntries([...changes.sounds].map(([sound, { file }]) => [sound, { sounds: [`own:${file}`] }])))]] : []),
    ...[...changes.sounds?.values() ?? []].map(({ file, bytes }) => [`assets/own/sounds/${file}.ogg`, bytes]),
    // Many small ones, as a pack with items of its own has them.
    ...Array.from({ length: changes.files ?? 0 }, (_, i) => i % 2
      ? [`assets/minecraft/models/item/custom/weapon_${i}.json`, json({ parent: flat, textures: { layer0: `own:item/weapon_${i}` } })]
      : [`assets/own/textures/item/weapon_${i}.png`, pink]),
    // Large pictures the game loads, `pictures` of them with `side` dots each way, on the model of one item: what a pack with pictures of
    // that size costs it.
    ...(changes.pictures ? [
      [`assets/minecraft/models/item/nether_star.json`, json({
        textures: Object.fromEntries(Array.from({ length: changes.pictures }, (_, i) => [`t${i}`, `own:${items}/large_${i}`])),
        elements: Array.from({ length: Math.ceil(changes.pictures / 6) }, (_, i) => ({
          from: [0, 0, 0], to: [16, 16, 16],
          faces: Object.fromEntries(['down', 'up', 'north', 'south', 'west', 'east'].map((side, k) => [side, { uv: [0, 0, 16, 16], texture: `#t${Math.min(i * 6 + k, changes.pictures - 1)}` }]))
        }))
      })],
      ...Array.from({ length: changes.pictures }, (_, i) => [`assets/own/textures/${items}/large_${i}.png`, plain([i % 256, 255 - i % 256, i * 7 % 256], changes.side)])
    ] : []),
    // Files nothing uses, 64 KB each, to make the pack as large as an owner's, a little under so many megabytes.
    ...Array.from({ length: Math.floor((changes.megabytes ?? 0) * 1e6 / 66000) }, (_, i) => [`assets/own/textures/${i}.png`, crypto.randomBytes(65536)])
  ]
}

/**
 * Hands out `bytes` on `port` and counts how often it is asked for them, by a game, and by Refract for their end, and
 * how many bytes go out in other parts. Without `bytes` nothing is there.
 */
export async function serveOwn (port, bytes) {
  let asked = 0
  let ends = 0
  let inParts = 0
  const server = http.createServer((req, res) => {
    const [, first, last] = /^bytes=(\d*)-(\d+)$/.exec(req.headers.range ?? '') ?? []
    if (!last) asked++; else if (!first) ends++
    if (!bytes) {
      res.writeHead(404)
      res.end()
      return
    }
    const from = !last ? 0 : first ? Number(first) : Math.max(0, bytes.length - last)
    const to = first ? Math.min(Number(last) + 1, bytes.length) : bytes.length
    if (first) inParts += to - from
    const range = last ? { 'content-range': `bytes ${from}-${to - 1}/${bytes.length}` } : {}
    res.writeHead(last ? 206 : 200, { 'content-type': 'application/zip', 'content-length': to - from, ...range })
    res.end(bytes.subarray(from, to))
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
  return {
    properties: { 'resource-pack': `http://127.0.0.1:${port}/own.zip`, 'resource-pack-sha1': crypto.createHash('sha1').update(bytes ?? '').digest('hex') },
    asked: () => asked,
    ends: () => ends,
    inParts: () => inParts,
    stop: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections() })
  }
}
