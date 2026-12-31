// docs/COMPATIBILITY.md: how much works on each version, one row for each protocol.
import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from './paths.js'
import { RELEASES, PROTOCOLS } from './versions.js'
import { COLOURS, colourOf, lowest, percent, protocolsOf } from './how-much.js'
import { listOf, SINCE } from './not-counted.js'

const releases = [...RELEASES.values()].flat()
const at = version => {
  const i = releases.indexOf(version)
  if (i < 0) throw new Error(`docs/what-differs.json: no version ${version}`)
  return i
}
/** A sentence about blocks can name one with what it does in docs/BLOCKS.md, and then has to go for just the versions the block does it on. */
export function holds (facts, acts) {
  for (const { what, as, last } of facts) {
    if (!as) continue
    const [kind, name] = as.split(' ')
    const newest = Math.max(0, ...[...acts].filter(([, found]) => found.get(name)?.includes(kind)).map(([id]) => id))
    if (RELEASES.get(newest)?.at(-1) !== last) {
      throw new Error(`docs/what-differs.json says "${what}" up to ${last}, and by the tables ${newest ? `it is up to ${RELEASES.get(newest).at(-1)}` : 'no version does that any more'}. Change or take out that line`)
    }
  }
  return facts
}

const HOW = {
  measured: "We checked in Mojang's own game, with a bot or by counting what Refract sends.",
  'read in code': "We checked the tables or the game's files. We have not tried this in play.",
  'its own game': 'This version has the same limit on any server.'
}

const written = () => JSON.parse(fs.readFileSync(path.join(repoRoot(), 'docs/what-differs.json'), 'utf8'))

/**
 * What the short table says works differently, newest first: the lines of docs/what-differs.json with `readme`, each in whole sentences. `pack` is
 * for the version with two rows: `off` for who has no pack, `on` for who has it.
 */
export function inShort (list = written()) {
  return list.filter(f => 'readme' in f).map(f => {
    const { up_to: last, from: first = releases[0], readme, pack, ...rest } = f
    if (typeof readme !== 'string' || ![undefined, 'on', 'off'].includes(pack) || Object.keys(rest).length) throw new Error(`docs/what-differs.json: ${JSON.stringify(f)}`)
    if (at(first) > at(last)) throw new Error(`docs/what-differs.json: ${first} is newer than ${last}`)
    if (!/^[A-Z].*\.$/.test(readme) || readme.includes('|')) throw new Error(`docs/what-differs.json: write "${readme}" as a sentence`)
    return { first, last, readme, pack }
  })
}

/** The sentences for a row of the short table with the versions `names`, those that go for the fewest newer versions first. One that isn't for all of them says so. */
export function sentencesFor (short, names, pack) {
  const [oldest, newest] = [names[0], names.at(-1)]
  return short.filter(f => at(f.first) <= at(newest) && at(f.last) >= at(oldest) && (!f.pack || f.pack === pack)).sort((a, b) => at(a.last) - at(b.last)).map(({ first, last, readme }) => {
    const only = [at(first) > at(oldest) && `${first} and newer`, at(last) < at(newest) && `${last} and older`].filter(Boolean)
    return only.length ? `${readme.slice(0, -1)} (${only.length === 2 ? range([first, last]) : only[0]}).` : readme
  }).join(' ')
}

/** What a player notices beside the numbers, newest first: docs/what-differs.json, with the versions each goes for. */
export function whatDiffers (list = written()) {
  const facts = list.filter(f => !('readme' in f)).map(f => {
    const { up_to: last, from: first = releases[0], what, how, while: as, ...rest } = f
    if (typeof what !== 'string' || !(how in HOW) || Object.keys(rest).length) throw new Error(`docs/what-differs.json: ${JSON.stringify(f)}`)
    if (at(first) > at(last)) throw new Error(`docs/what-differs.json: ${first} is newer than ${last}`)
    if (!/^[a-z1-9]/.test(what) || /[.;|]$/.test(what) || what.includes('|')) throw new Error(`docs/what-differs.json: write "${what}" as part of a sentence`)
    return { first, last, what, how, as }
  })
  if (facts.some((f, i) => i && at(facts[i - 1].last) < at(f.last))) throw new Error('docs/what-differs.json: the newest versions go first')
  return facts
}

/** The text of docs/what-differs.json, one fact to a line, with the newest versions first and otherwise as it was. */
export function newestFirst (text) {
  const facts = text.split('\n').filter(l => /^\s*\{/.test(l)).map(l => l.replace(/,\s*$/, ''))
  const place = (line) => at(JSON.parse(line).up_to)
  return `[\n${facts.sort((a, b) => place(b) - place(a)).join(',\n')}\n]\n`
}

const range = names => names.length === 1 || names[0] === names.at(-1) ? names[0] : `${names[0]} to ${names.at(-1)}`
const sentence = text => text && text[0].toUpperCase() + text.slice(1)

/** Facts whose newest version is one of `names`, in words. Those of only some versions say which. */
export function wordsFor (facts, names) {
  return facts.filter(f => names.includes(f.last)).map(f => {
    if (f.first !== releases[0]) return `${f.what} (${range([f.first, f.last])})`
    return f.what + (f.last === names.at(-1) ? '' : ` (up to ${f.last})`)
  }).map((text, i) => i ? sentence(text) : text).join('. ')
}

export const share = s => s ? `${colourOf(s)[2]} ${percent(s)} %` : 'not counted'

/** What the bots did: a check mark if all of it, or what is missing. */
export function bots (record = {}) {
  const open = [['join', 'join'], ['play', 'play'], ['online', 'online login']].filter(([k]) => record[k] !== true)
  return open.length ? open.map(([k, name]) => `${name} ${record[k] === false ? 'failed' : 'not tried'}`).join(', ') : '✅'
}
const own = client => client ? `✅ ${client}` : client === false ? 'failed' : 'not played'

const colours = COLOURS.map(([, from, sign], i) => i === COLOURS.length - 1 ? `${sign} less` : `${sign} ${from} % or more`).join(' · ')
const line = cells => `| ${cells.join(' | ')} |`.replaceAll('|  |', '| |')

/** The versions that are near enough to each other to be one row for a player, newest first. */
const FAMILIES = ['26.4 to 26.4.1', '26.1 to 26.3', '1.21.9 to 1.21.11', '1.21.2 to 1.21.8', '1.19.4 to 1.21.1', '1.19 to 1.19.3', '1.17 to 1.18.2', '1.14 to 1.16.5', '1.13 to 1.13.2', '1.9 to 1.12.2', '1.8 to 1.8.9']

/** Why one version has two rows. No number is of both. */
const OLD_COUNT = 'We still count 1.8 the old way and will check its shapes and right clicks like the other versions.'
const TWICE = 'On 1.8 the pack is off by default. The two rows show what changes when you turn it on'
const WITH_PACK = 'with the pack turned on'

/**
 * One row for each family, for the short table and the picture. A number is the lowest of the family's versions, and `plays` only true
 * when the bots and Mojang's own game did all of it on every one. A family where the pack is off until the player turns it on has a second row, with it.
 */
export function familyRows (results, numbers, short) {
  const rows = FAMILIES.flatMap(name => {
    const ids = protocolsOf(name)
    const names = ids.flatMap(id => RELEASES.get(id))
    if (range(names) !== name) throw new Error(`${name} cuts a protocol in two`)
    const used = ({ use }) => Object.values(use).reduce((a, b) => ({ count: a.count + b.count, of: a.of + b.of }), { count: 0, of: 0 })
    const row = (name, all, words) => {
      const least = pick => lowest(all.map(pick))
      return {
        name,
        ids,
        plays: ids.every(id => bots(results[id]) === '✅' && typeof results[id].client === 'string'),
        blocks: least(n => n.blocks),
        items: least(n => n.items),
        mobs: least(n => n.mobs),
        sounds: least(n => n.sounds),
        use: least(used),
        words
      }
    }
    const all = ids.map(id => numbers.get(id))
    const turnedOn = all.map(n => n.withPack).filter(Boolean)
    if (turnedOn.length && turnedOn.length !== all.length) throw new Error(`The pack is off on some versions of ${name} only`)
    return [
      row(name, all, sentencesFor(short, names, 'off')),
      ...(turnedOn.length ? [{ ...row(`${name} ${WITH_PACK}`, turnedOn, sentencesFor(short, names, 'on')), short: `${name.split(' ')[0]} with pack`, withPack: true }] : [])
    ]
  })
  if (rows.filter(r => !r.withPack).flatMap(r => r.ids).sort((a, b) => a - b).join() !== PROTOCOLS.join()) throw new Error('The families don\'t have every version once')
  return rows
}

/** How far each of `rows`, newest first, can go at most, as `99 % from 1.21.9 to 26.3, 98 % on 1.21.8`. Each is { names, most }, and neighbours with the same percent are one. */
export function atMost (rows) {
  const spans = []
  for (const { names, most } of rows) {
    if (spans.at(-1)?.most === most) spans.at(-1).names = [...names, ...spans.at(-1).names]
    else spans.push({ names, most })
  }
  return spans.map(({ names, most }) => names.length === 1 ? `${most} % on ${names[0]}` : `${most} % from ${names[0]} to ${names.at(-1)}`).join(', ')
}

const without = ({ count: _, of }, n) => percent({ count: of - n, of })

/** The version before the oldest that has been gone through for what its game can't have, or undefined when all have been. */
const notYet = RELEASES.get(PROTOCOLS[PROTOCOLS.indexOf(SINCE) - 1])?.at(-1)

/** The front page table. `none` lists the block shapes each protocol lacks (`withoutForm`). */
export function shortTable (rows, none) {
  // Of a row the version that can go least far, as the numbers above are of the lowest too.
  const older = rows.filter(r => !r.withPack && r.ids.every(id => none.has(id) && id < SINCE))
  const far = older.map(r => ({ names: r.ids.flatMap(id => RELEASES.get(id)), most: Math.min(...r.ids.map(id => without(r.use, none.get(id).size))) }))
  return [
    line(['Version', 'Joins and plays', 'Blocks', 'Items', 'Mobs', 'Sounds', 'Use', 'What works differently']),
    '|---|:---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(r => line([r.name, r.plays ? '✅' : '⚠️ not all of it', ...[r.blocks, r.items, r.mobs, r.sounds, r.use].map(share), r.words || (r.name === FAMILIES[0] ? 'Nothing' : 'None listed here')])), '',
    `${colours}, rounded down. Each column shows the lowest score in that version range.`, '',
    'The last column gives examples. [See all known differences by version](docs/COMPATIBILITY.md#what-works-differently).', '',
    '**Use** counts blocks, items and windows that work the same as on 26.4.1.',
    'On 1.9 to 1.13.2, the pack gives newer items their own textures by showing them as tools. Those tools do not stack.',
    'The server still handles the item correctly. An item that works differently when you click still counts as missing.', '',
    '**100 % means everything that version can do.** [See which limits we exclude and why](docs/COMPATIBILITY.md#what-isnt-counted).',
    ...notYet ? [`On ${notYet} and older we still count everything, including what the game cannot do. Use can reach at most ${atMost(far)}.`] : [],
    ...SINCE > 47 ? [OLD_COUNT] : [],
    `${TWICE}.`
  ].join('\n')
}

const MARKS = ['<!-- The table of versions is made by tests/harness/bin/compatibility.js. Do not edit it by hand. -->', '<!-- End of the table of versions. -->']
/** `text` with the short table between its two marks. */
export function withTable (text, table) {
  const [start, end] = MARKS.map(m => text.indexOf(m))
  if (start < 0 || end < start) throw new Error('README.md no longer has the two marks around the table of versions')
  return `${text.slice(0, start + MARKS[0].length)}\n\n${table}\n\n${text.slice(end)}`
}

/** `text` with the short table that `other` has. */
export function withTableOf (text, other) {
  const [start, end] = MARKS.map(m => other.indexOf(m))
  return start < 0 || end < start ? text : withTable(text, other.slice(start + MARKS[0].length, end).trim())
}

export function page (results, numbers, facts, none, except) {
  const of = numbers.get(PROTOCOLS.at(-1))
  const count = n => n.toLocaleString('en')
  const rows = [...PROTOCOLS].reverse().flatMap(id => {
    const names = RELEASES.get(id)
    const row = (name, n, words) => {
      const windows = share(n.use.windows) + (n.use.windows.played ? ' ▸' : '')
      return [name, id, bots(results[id]), own(results[id]?.client), ...[n.blocks, n.items, n.mobs, n.sounds, n.use.blocks, n.use.items].map(share), windows, words]
    }
    const { withPack, ...n } = numbers.get(id)
    return [row(range(names), n, sentence(wordsFor(facts, names))), ...(withPack ? [row(`${range(names)} ${WITH_PACK}`, withPack, '')] : [])]
  })
  const far = [...none].filter(([id]) => id < SINCE).reverse().map(([id, found]) => ({ names: RELEASES.get(id), most: without(of.use.blocks, found.size) }))
  return [
    '<!-- GENERATED by tests/harness/bin/compatibility.js. Do not edit by hand. -->', '',
    '# How much works on each version', '',
    'Find your Minecraft Java version in the table. All versions from 1.8 to 26.4.1 can play together on one Calcite 26.4.1 server.',
    'When your game lacks a block, item or mob, Refract shows a similar one. Most still work the same way.', '',
    '- **Blocks, Items, Mobs and Sounds** measure how much looks or sounds like 26.4.1. Even with a red score, items can still work.',
    '- **Use** measures how much works the same way. [See what each column counts](#what-the-columns-say).',
    '- **What works differently** lists each difference once. Read down to your version. A difference also applies to every older version unless it gives a range.', '',
    'The scores assume you accept [the resource pack](../plugin/README.md#newer-textures).',
    `${TWICE}. Refract does not offer it automatically on 1.8. Minecraft 1.8.7 to 1.8.9 crashes if you accept a server pack without the right folder.`,
    '[Create the folder before you turn on the pack](../plugin/README.md#newer-textures-on-18).', '',
    `We round percentages down. ${colours}.`, '',
    'This page covers the latest code. The notes flag differences players may notice in the last release, 0.5.0.', '',
    line(['Version', 'Protocol', 'Bots', 'Mojang\'s own game', 'Blocks', 'Items', 'Mobs', 'Sounds', 'Use: blocks', 'Use: items', 'Use: windows', 'What works differently, from here down']),
    '|---|---:|:---:|---|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(line), '',
    ...SINCE > 47 ? [OLD_COUNT, ''] : [],
    'Versions in the same row use the same protocol to communicate with the server.', '',
    '**100 % means everything that version can do.** [See what we exclude and why](#what-isnt-counted).',
    ...notYet ? [`On ${notYet} and older we still count everything, even [shapes the game cannot reproduce](BLOCKS.md#no-block-has-its-form). That limits "Use: blocks" to at most ${atMost(far)}.`] : [], '',
    '## What the columns say', '',
    '- **Bots** use the same protocol as players. We compare their results with the server at every step. A check mark means the bot joined, loaded chunks,',
    '  passed 18 stages of play and left cleanly. The stages include movement, chat, blocks, chests, mobs, death and the Nether.',
    '  The bot also signed in using our own login service. This test uses no Mojang account.',
    "- **Mojang's own game** names the release we tested on a server with default settings. The player accepted the pack when offered, mined and placed newer blocks,",
    '  opened a chest, crafted, hit a mob, died, used a portal, left and rejoined without errors in the game log. *Failed* means a step failed. The version may still join.',
    `- **Blocks** counts how many of the ${count(of.blocks.of)} blocks have their own appearance in the game or [with the pack](BLOCK_LOOKS.md). Cave air, void air and bubble columns are only air and water, and count if your game shows that and the bubbles. [What we checked in game](dev/LEGACY_TEXTURES.md#how-it-works).`,
    `- **Items** counts how many of the ${count(of.items.of)} [items](ITEMS.md) look right both in a slot and in your hand.`,
    `- **Mobs** covers ${count(of.mobs.of)} [entity types](ENTITIES.md), including boats and arrows. It counts those that look right in the game or [with the pack](ENTITIES.md#with-the-pack). A marker counts everywhere, as nobody sees one on any version: the server never tells a player of it (\`Marker.getAddEntityPacket\` in 26.4.1 stops with "Markers should never be sent").`,
    `- **Sounds** counts how many of the ${count(of.sounds.of)} [sounds](SOUNDS.md) use the same recording. The pack adds sounds from your second visit. Your own footsteps and digging still depend on the block your game shows.`,
    `- **Use: blocks** compares collision, aiming and breaking for ${count(of.use.blocks.of)} [blocks](BLOCKS.md) down to the pixel. From 1.9 on it also checks right clicks. [Some blocks count only in part or drop out entirely](#what-isnt-counted).`,
    `- **Use: items** checks placement, stacking, durability and use for ${count(of.use.items.of)} items. On 1.9 to 1.13.2 the pack shows newer items as tools. They do not stack and the hand moves late,`,
    '  even though the server uses them correctly. [Compare scores without the pack](ITEMS.md#by-version) or [check individual differences](ITEMS.md#stand-ins-that-arent-like-the-real-thing).',
    `- **Use: windows** counts how many of the ${of.use.windows.of} window types open with their own layout. [Some count by the controls your game can show](#windows).`,
    '  A ▸ means bots ran [every window check](WINDOWS.md#what-has-been-tried) on a release in that row.', '',
    'The block, item, mob and sound figures are **schema-checked**. We read the data Refract sends the way each version reads it.',
    'That tells us what reached the game. It does not mean we saw every example on screen.',
    'For play tests, see [Mojang\'s own game](dev/REAL_CLIENTS.md) and [the bot tests](dev/TESTING.md).', '',
    ...listOf(except),
    '## What works differently', '',
    line(['What', 'Versions', 'How sure']), '|---|---|---|',
    ...facts.map(f => line([sentence(f.what), range([f.first, f.last]), f.how])), '',
    ...Object.entries(HOW).map(([word, says]) => `- **${sentence(word)}** ${says}`), '',
    'See [the roadmap](dev/ROADMAP.md#remaining-work) for the full list of known problems and where to start fixing them.', ''
  ].join('\n')
}
