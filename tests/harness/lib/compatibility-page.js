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
  measured: 'seen in Mojang\'s own game or with a bot, or counted in what is sent',
  'read in code': 'follows from the tables or the game\'s own files, not tried in play',
  'its own game': 'that game never had it, on any server'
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
  }).join('; ')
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
const TWICE = 'On 1.8 the resource pack is off until the player turns it on, so 1.8 has two rows: one without it and one with it'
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

/** The table for the two READMEs. `none` has for each protocol the blocks no block of its game has the form of (`withoutForm`), and `docs` is the way from there to the docs. */
export function shortTable (rows, none, docs = 'docs/') {
  // Of a row the version that can go least far, as the numbers above are of the lowest too.
  const older = rows.filter(r => !r.withPack && r.ids.every(id => none.has(id) && id < SINCE))
  const far = older.map(r => ({ names: r.ids.flatMap(id => RELEASES.get(id)), most: Math.min(...r.ids.map(id => without(r.use, none.get(id).size))) }))
  return [
    line(['Version', 'Joins and plays', 'Blocks', 'Items', 'Mobs', 'Sounds', 'Use', 'What works differently']),
    '|---|:---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(r => line([r.name, r.plays ? '✅' : '⚠️ not all of it', ...[r.blocks, r.items, r.mobs, r.sounds, r.use].map(share), r.words || 'Nothing'])), '',
    `${colours}, rounded down. A row for several versions has the lowest number of them. **Use** is how many blocks, items and windows work just like on 26.4.1.`,
    'On 1.9 to 1.13.2 the pack makes a newer item a tool with its picture, which that game stacks to one. The server still does with it what it should, but it doesn\'t count under Use.',
    `**100 % is everything that version's game can do.** What a game can't have, whatever a server sends and whatever pack it takes, isn't counted: [how much that is, and why](${docs}COMPATIBILITY.md#what-isnt-counted).`,
    ...notYet ? [`That has not been gone through on ${notYet} and older yet, so everything new counts there. Use could be at most ${atMost(far)}.`] : [],
    `${TWICE}.`
  ].join('\n')
}

const MARKS = ['<!-- The table of versions is made by tests/harness/bin/compatibility.js. Do not edit it by hand. -->', '<!-- End of the table of versions. -->']
/** `text` with the short table between its two marks. */
export function withTable (text, table) {
  const [start, end] = MARKS.map(m => text.indexOf(m))
  if (start < 0 || end < start) throw new Error('A README no longer has the two marks around the table of versions')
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
    'With Refract, players on every version from 1.8 to 26.4.1 play together on one Minecraft server that runs Calcite 26.4.1. An older game doesn\'t have everything',
    'that is new in 26.4.1. It shows the most similar thing it has instead, and most of that works like the real thing.', '',
    '**Red means "looks or sounds different", not "doesn\'t work".** The columns from Blocks to Sounds say how much of 26.4.1 a player sees or hears as it really is.',
    'The three columns called "Use" say how much works just like on 26.4.1. The numbers are for players who said yes to',
    '[the resource pack](../plugin/README.md#newer-textures) that the server offers them.',
    `They are rounded down: ${colours}.`, '',
    `**${TWICE}.**`,
    '1.8.7 to 1.8.9 crash on a server\'s resource pack until the player has made a folder for it. So Refract doesn\'t offer it to anybody on 1.8, and',
    '[players turn it on themselves](../plugin/README.md#newer-textures-on-18).', '',
    'This page is about the newest code. When the last release, 0.4.0, is behind it and a player notices, the line says so.', '',
    line(['Version', 'Protocol', 'Bots', 'Mojang\'s own game', 'Blocks', 'Items', 'Mobs', 'Sounds', 'Use: blocks', 'Use: items', 'Use: windows', 'What works differently, from here down']),
    '|---|---:|:---:|---|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(line), '',
    'Versions in one row speak to a server in the same way, by the same protocol number. The last column says each thing once, in the row of the newest version it is true for.',
    'It is true for all older versions below as well, unless it names the versions.', '',
    '**100 % is everything that version\'s game can do.** What a game can\'t have, whatever a server sends and whatever pack it takes, isn\'t counted. [How much that is on each version, and why](#what-isnt-counted), is further down.',
    ...notYet ? [`On ${notYet} and older everything new still counts, also what those games can't have, such as [the form of many blocks](BLOCKS.md#no-block-has-its-form). There "Use: blocks" could be at most ${atMost(far)}.`] : [], '',
    '## What the columns say', '',
    '- **Bots** are programs that speak a version\'s protocol, compared with the server at every step. A check mark means that one joined and got its chunks, went through 18 stages of',
    '  ordinary play, such as moving, chat, blocks, chests, mobs, death and the Nether, left cleanly, and also joined with an account at a login service of our own, not Mojang\'s.',
    '- **Mojang\'s own game**: the release named there played a whole visit on a server with nothing set up. It took the pack if its version gets one, dug and placed newer blocks, opened a',
    '  chest, crafted, hit a mob, died, went through a portal, left and joined again, with no error in its log. *Failed* means that a step of it went wrong, not that the version can\'t join.',
    `- **Blocks**: of the ${count(of.blocks.of)} blocks, those the game has or [the pack shows](BLOCK_LOOKS.md). What was looked at in Mojang's own game is in [LEGACY_TEXTURES](dev/LEGACY_TEXTURES.md#how-it-works).`,
    `- **Items**: of the ${count(of.items.of)} items, those that look like themselves in a slot and in the hand. [Every item](ITEMS.md).`,
    `- **Mobs**: of the ${count(of.mobs.of)} kinds of mobs, boats, arrows and everything else that moves, those that are themselves, or that [the pack shows](ENTITIES.md#with-the-pack) as they are. [Every one](ENTITIES.md).`,
    `- **Sounds**: of the ${count(of.sounds.of)} sounds, those a player hears with the same recordings, from their game or from the pack, which has them from a player's second visit on. A game plays the steps and the digging of its own player by itself, and there the block it shows decides. [Every sound](SOUNDS.md).`,
    `- **Use: blocks**: of the ${count(of.use.blocks.of)} blocks, those a player bumps into, aims at and breaks just as the server does, to the pixel. Some [aren't counted](#what-isnt-counted), or only by what can be right. [What the others do](BLOCKS.md).`,
    `- **Use: items**: of the ${count(of.use.items.of)} items, those that place, stack, wear out and are used like the real one. With the pack on 1.9 to 1.13.2 a newer item is held as a tool with a picture,`,
    '  which stacks to one in that game and moves the hand late, so fewer count there, though the server does the thing all the same. [ITEMS](ITEMS.md#by-version) has the numbers without the pack beside these, and [what the others do](ITEMS.md#stand-ins-that-arent-like-the-real-thing).',
    `- **Use: windows**: of the ${of.use.windows.of} kinds of window, such as a chest or an anvil, those that open as themselves. The others open as another one and work. ▸ means that bots also played`,
    '  [every check of windows](WINDOWS.md#what-has-been-tried) on a release of that row.', '',
    'Blocks, items, mobs and sounds are counted in the tables Refract sends by, and read back as each version reads them. That is **schema-checked**: it says what reaches the game, not that somebody',
    'has seen every one of them there. What was played is in the two columns behind the version, and on more pages than this one: [REAL_CLIENTS](dev/REAL_CLIENTS.md), [TESTING](dev/TESTING.md).', '',
    ...listOf(except),
    '## What works differently', '',
    line(['What', 'Versions', 'How sure']), '|---|---|---|',
    ...facts.map(f => line([sentence(f.what), range([f.first, f.last]), f.how])), '',
    ...Object.entries(HOW).map(([word, says]) => `- **${sentence(word)}**: ${says}`), '',
    'What is left to mend, in full and with where to start, is in [the roadmap](dev/ROADMAP.md#remaining-work).', ''
  ].join('\n')
}
