// What a version's game can't have, whatever a server sends and whatever pack it takes. That leaves the count of the version (`how-much.js`), above the line and
// below it, so 100 % is everything that game can do. docs/COMPATIBILITY.md names all of it, so that nobody has to take our word.
//
// A block is here only by proof: a program has gone through every block of that game and found none that is right where the one a player gets is wrong
// (`allItCan` in `block-acts.js`). So one leaves this list by itself when a change makes more possible. What is hard, costs too much, isn't done yet or is a choice
// of ours is missing, and so is what is in doubt.
import { allItCan } from './block-acts.js'
import { grouped } from './block-acts-page.js'
import { versions } from './item-report.js'
import { PROTOCOLS, RELEASES } from './versions.js'

/** The oldest version that has been gone through. Everything of the newest version still counts on those before it. */
export const SINCE = 762

/**
 * For each protocol what isn't counted under "Use: blocks": `blocks` has by name what its game can't have of each (`allItCan`), and `gone` the names of those of which nothing is
 * left to count. The others count by the rest. `acts` has the blocks that act otherwise (`everyBlock`).
 */
export function notCounted (acts) {
  return new Map(PROTOCOLS.map(id => {
    const blocks = id >= SINCE && acts.has(id) ? allItCan(id, acts.get(id).keys()) : new Map()
    return [id, { blocks, gone: [...blocks].filter(([, lacks]) => lacks.both === lacks.of).map(([name]) => name) }]
  }))
}

/** What of a block isn't counted, and why: `[what, why]`. `both` of its states are in `body` and in `outline` too. */
function said ({ body, outline, both, of }) {
  const NONE = 'No block of that game has its form, neither to bump into nor to aim at.'
  const parts = [
    [both, 'All of it', both === of ? NONE : `${NONE} Its other states count.`],
    [outline - both, 'Its outline', 'No block of that game has that outline and is right to bump into as well. What one bumps into counts.'],
    [body - both, 'What one bumps into', 'No block of that game is right to bump into and has its outline as well. Its outline counts.']
  ].filter(([many]) => many)
  return [parts.map(([many, what]) => many === of ? what : `${what}, in ${many} of its ${of} states`).join('. '), parts.map(([, , why]) => why).join(' ')]
}

/** The section of docs/COMPATIBILITY.md that says what isn't counted, how much that is on each version, and why. */
export function listOf (all) {
  const line = cells => `| ${cells.join(' | ')} |`
  const some = [...all].filter(([id]) => id >= SINCE && id < 778).reverse()
  const counts = []
  for (const [id, { blocks, gone }] of some) {
    const cells = [gone.length, blocks.size - gone.length]
    if (counts.at(-1)?.cells.join() === cells.join()) counts.at(-1).ids.push(id)
    else counts.push({ ids: [id], cells })
  }
  const same = new Map() // the versions a block is out on for one reason
  for (const [id, { blocks }] of some) {
    for (const [name, lacks] of blocks) {
      const key = [name, ...said(lacks)].join('\n')
      same.set(key, [...same.get(key) ?? [], id])
    }
  }
  const rows = Map.groupBy(same, ([key, ids]) => [versions(ids), ...key.split('\n').slice(1)].join('\n'))
  const oldest = RELEASES.get(SINCE)[0]
  return [
    '## What isn\'t counted', '',
    '**100 % is everything that version\'s game can do.** What a game can\'t have, whatever a server sends and whatever pack it takes, isn\'t counted there. It is taken out of the number of things and out of',
    'those that are right, and is still told of under [what works differently](#what-works-differently) if a player notices it. Where a game can have a part of it, that part counts.', '',
    'Nobody picks these by hand. They are blocks with another form than any block of that game, to bump into or to aim at. The game takes the form from the block it is shown, a pack can\'t change it, and nothing else a',
    'server sends can be dug. A program goes through every block of that game, and one is here only when none of them is right where the one the player gets is wrong (`tests/harness/lib/not-counted.js`).',
    'So a block leaves this list by itself when more becomes possible. How near its stand-in comes isn\'t counted. That could be nearer for some, such as a copper golem statue, but never right.', '',
    '**Still counted as missing** is all that could be done and isn\'t: what is hard, what would cost more than it gives, what is a choice of ours, what nobody has tried, and what is in doubt. For example:', '',
    '- A red shrub on 26.2. Only a bush has its outline there, and players meet every state of a bush.',
    '- A block that one walks through and that is solid on 26.4.1, or the other way round, or that breaks too soon, whatever its form. That game has blocks for it.',
    '- A spear on 1.21.10. That game slows who walks and uses an item to a fifth of their speed, so on foot it can\'t be told that the spear is raised. On a horse it could.',
    '- The music discs some versions lack. They would make the join longer.', '',
    ...PROTOCOLS[0] < SINCE ? [`This is gone through from the newest version down. Before ${oldest} nothing has been taken out yet.`, ''] : [],
    line(['Version', 'Blocks not counted', 'Blocks counted by a part']), '|---|---:|---:|',
    ...counts.map(({ ids, cells }) => line([versions(ids), ...cells])), '',
    'All of these are under "Use: blocks". In the other columns nothing is taken out.', '',
    line(['Blocks', 'Versions', 'Not counted', 'Why']), '|---|---|---|---|',
    ...[...rows].map(([key, found]) => ({ key, names: found.map(([key]) => key.split('\n')[0]), newest: Math.max(...found[0][1]) })).sort((a, b) => b.newest - a.newest)
      .map(({ key, names }) => line([grouped(names), ...key.split('\n')])), ''
  ]
}
