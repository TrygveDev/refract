// docs/BLOCKS.md: which blocks act otherwise on an older version, and in what way.
import { blocks } from '../../../tools/textures/data.js'
import { mostMet } from '../../../tools/blocks/met.mjs'
import { ACTS, actsOtherwise, formless, goesAs, outOfReach } from './block-acts.js'
import { grouped as byColor, versions } from './item-report.js'
import { PROTOCOLS } from './versions.js'

const WORDS = {
  touch: ['Breaks at one click', 'The player\'s game takes the block away at the first click, and the server breaks it when its own time is up, half a second later at most. What takes longer than that by hand isn\'t here: it stays until the button has been down long enough, as on 26.4.1.'],
  open: ['Not solid', 'The player walks through. Meanwhile the server has them on it, or beside it.'],
  closed: ['Solid only there', 'The player can\'t walk through it, though everybody else can.'],
  form: ['Another form', 'The player stands or stops a little beside where the server has it. Where the server\'s is larger, it has them at its edge.'],
  outline: ['Another outline', 'The player has another box to aim at, so a click near its edge can meet something else.']
}

const WOOD = /^(dark_oak|pale_oak|oak|spruce|birch|jungle|acacia|cherry|mangrove|poplar|bamboo|crimson|warped)_/
/** Names in one line: all of one kind together when there are many, and the rest as in the other pages. */
export function grouped (names) {
  const [kinds, rest] = [new Map(), []]
  for (const name of names) {
    const kind = name.endsWith('_wall') ? '*_wall' : WOOD.test(name) ? name.replace(WOOD, '*_') : null
    if (kind) kinds.set(kind, [...kinds.get(kind) ?? [], name])
    else rest.push(name)
  }
  for (const [kind, own] of kinds) if (own.length < 4) { rest.push(...own); kinds.delete(kind) }
  return [...[...kinds].map(([kind, own]) => `\`${kind}\` (${own.length})`), ...rest.length ? [byColor(rest)] : []].join(', ')
}

/** The versions the list of what players meet most has a column for: the newest with those numbers, and what the column covers. */
const COLUMNS = [[754, '1.16.2 to 1.16.5'], [578, '1.14 to 1.15.2'], [404, '1.13 to 1.13.2'], [340, '1.9 to 1.12.2'], [47, '1.8 to 1.8.9']]
/** How many blocks that list has. */
const MOST = 70
const SHORT = { touch: 'one click', open: 'not solid', closed: 'solid', form: 'form', outline: 'outline' }

/** What makes up the rest: how many are a game's own, and the blocks players meet most, each with what it goes as and what differs. */
function rest (all, line) {
  const of = COLUMNS.map(([id]) => {
    const found = all.get(id)
    return { found, as: new Map([...found.keys()].map(name => [name, goesAs(id, name)])) }
  })
  const own = ({ found, as }) => [...found].filter(([name]) => as.get(name) === name)
  const newer = ({ found, as }) => [...found].filter(([name]) => as.get(name) !== name)
  const only = list => list.filter(([, what]) => what.join() === 'outline').length
  // A sign on a wall and a shelf are many blocks with one answer, so they'd fill the list.
  const names = mostMet(new Set(of.flatMap(({ found }) => [...found.keys()]))).slice(0, MOST)
  return [
    '## Why the rest acts otherwise', '',
    'A game has some of these blocks itself, with the shape they had in its day. That shape is part of the game, and only another block in its place would have another. The others are newer than the',
    'game and go as a block it has.', '',
    line(['Versions', 'Its own', 'of them only the outline', 'Newer', 'of them only the outline']), '|---|---:|---:|---:|---:|',
    ...COLUMNS.map(([, name], i) => line([name, own(of[i]).length, only(own(of[i])), newer(of[i]).length, only(newer(of[i]))])), '',
    `These are the ${MOST} a player meets most, the first one most: what the ground is made of, then what grows, lies or stands on it, counted by the files the newest game makes its worlds with`,
    '(`tools/blocks/met.json`). A dash is a block that acts the same. *Itself* is the game\'s own block.', '',
    line(['Block', ...COLUMNS.map(([, name]) => name)]), `|---|${'---|'.repeat(COLUMNS.length)}`,
    ...names.map(name => line([`\`${name}\``, ...of.map(({ found, as }) => !found.has(name) ? '–' : `${as.get(name) === name ? '*itself*' : `\`${as.get(name)}\``}: ${found.get(name).map(a => SHORT[a]).join(', ')}`)])), ''
  ]
}

/** The blocks that act otherwise, for each protocol something is translated for. */
export const everyBlock = () => new Map(PROTOCOLS.filter(id => id < 778).map(id => [id, actsOtherwise(id)]))

/** Those of `all` that no block of their game has the form for, by protocol: what no work on Refract can mend. A block that acts the same has one. */
export const withoutForm = all => new Map([...all].map(([id, found]) => [id, new Set(formless(id, [...found.keys()]))]))

export function blocksPage (all, none = withoutForm(all)) {
  const line = cells => `| ${cells.join(' | ')} |`
  const list = [...all].reverse()
  // Neighbours with the same counts are one row.
  const rows = []
  for (const [id, found] of list) {
    const cells = [blocks.size - found.size, none.get(id).size, ...ACTS.map(a => [...found.values()].filter(l => l.includes(a)).length)]
    if (rows.at(-1)?.cells.join() === cells.join()) rows.at(-1).ids.push(id)
    else rows.push({ ids: [id], cells })
  }
  const reach = new Map([...all.keys()].map(id => [id, new Set(outOfReach(id))]))
  const table = has => {
    const same = new Map() // the blocks with the same versions
    for (const name of blocks.keys()) {
      const on = [...all.keys()].filter(id => has(id, name))
      if (!on.length) continue
      const key = versions(on)
      if (!same.has(key)) same.set(key, { newest: Math.max(...on), names: [] })
      same.get(key).names.push(name)
    }
    const groups = [...same].sort(([, a], [, b]) => b.newest - a.newest || b.names.length - a.names.length)
    return [line(['Versions', 'Blocks']), '|---|---|', ...groups.map(([on, { names }]) => line([on, grouped(names)])), '']
  }
  const which = ACTS.flatMap(what => [`### ${WORDS[what][0]}`, '', WORDS[what][1], '', ...table((id, name) => all.get(id).get(name)?.includes(what))])
  return [
    '<!-- GENERATED by tests/harness/bin/compatibility.js. Do not edit by hand. -->', '',
    '# How every block acts on every version', '',
    'A game works out by itself what the player bumps into, what they aim at and what breaks at one click. An older game does that with the block it is',
    `shown, so where that one has another shape the player notices. Here all ${blocks.size.toLocaleString('en')} blocks are compared with what the server has, state by state, for a player who said`,
    'yes to the texture pack. On 1.8 it is without the pack, which is off there until the player turns it on.', '',
    'This is **counted from tables**: the shapes come from Mojang\'s own games, the rest is what Refract sends by. How it feels in play was tried on',
    '[some of them](dev/ROADMAP.md#blocks). [What each block looks like](BLOCK_LOOKS.md) is another page.', '',
    '**Act the same** is a block with none of the marks to its right in any of its states. One pixel off is enough for a mark, and less than one is not. Before 1.13 the game itself works out how fences join, stairs',
    'turn and doors open, and from 1.9 on that a gate between walls is lower, so those states are left out. How long a block takes to dig isn\'t here, since the player\'s game gets the server\'s speed for that.', '',
    '**No block has its form** is how many of the others can\'t be mended. Those are the blocks with a state that no block of that game is like, both to bump into and to aim at, whatever it looks like.',
    'Most of them [aren\'t counted](COMPATIBILITY.md#what-isnt-counted) in how much works, or only by the part that can be right. Those that could be nearer than they are still count as missing.', '',
    line(['Version', 'Act the same', 'No block has its form', ...ACTS.map(a => WORDS[a][0])]), `|---|${'---:|'.repeat(ACTS.length + 2)}`,
    ...rows.map(({ ids, cells }) => line([versions(ids), ...cells])), '',
    '26.4 and 26.4.1 have all of them right. A block can have more than one mark.', '',
    ...rest(all, line),
    '## Which ones', '',
    'A name with a `*` stands for every color, wood or stone of it, and the number behind a name says how many there are, such as the stages of copper.', '',
    ...which,
    '### No block has its form', '',
    'A game goes by the form of the block it is shown, and a resource pack can\'t change that. An invisible mob can stop a player from 1.20.5 on, but it can\'t be dug: a click on it ends the digging. So these stay a little off.', '',
    ...table((id, name) => none.get(id).has(name)),
    '### Nothing to aim at', '',
    'What grows under water goes as water, because no older block would have the water around it, and the crosshair of an older game passes fire. So the player can\'t aim at these there.',
    'These are among those with another outline too, and count as such. A light block isn\'t here: it goes as air or water, and on 26.4.1 nobody can aim at one either without one in the hand.',
    'With the pack, which shows what grows in the water from 1.9 on, a click on it picks it up to 1.12.2 all the same: Refract looks what the player saw ([how](dev/LEGACY_TEXTURES.md#18-to-1122)).', '',
    ...table((id, name) => reach.get(id).has(name))
  ].join('\n').trimEnd() + '\n'
}
