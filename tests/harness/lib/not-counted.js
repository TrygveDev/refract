// What a version's game can't have, whatever a server sends and whatever pack it takes. That leaves the count of the version (`how-much.js`), above the line and
// below it, so 100 % is everything that game can do. docs/COMPATIBILITY.md names all of it, so that nobody has to take our word.
//
// A block is here only by proof: a program has gone through every block of that game and found none that is nearer than the one a player gets, or only such as players meet
// themselves, which a pack would make wrong and a display wouldn't hide (`allItCan` in `block-acts.js`). So one leaves this list by itself when a change makes more possible.
// What is hard, costs too much, isn't done yet or is a choice of ours is missing, and so is what is in doubt.
//
// Of the items only spears are here, and of those only the charge on foot. A game slows whoever uses something, unless they ride: it was tried in Mojang's own games
// (`scenes/slowed-by-what-is-held-up.json`), and so was a server that makes up for it. On a mount they count, and `item-table.js` asks each version how it uses them there.
import { allItCan, hiddenBest } from './block-acts.js'
import { grouped } from './block-acts-page.js'
import { versions } from './item-report.js'
import { PROTOCOLS, RELEASES } from './versions.js'

/** The oldest version that has been gone through. Everything of the newest version still counts on those before it. */
export const SINCE = 762

// What was measured there on ten versions from 1.9.4 to 1.21.10 (run 52429815566): 8.6 to 9.1 blocks in two seconds, 1.7 to 1.8 with something held up, and 6.2 to 9.3 in the half
// second after letting go at five times the speed.
const WALKED = { free: 'about 9', slowed: 'less than 2', delay: 100, shot: '6 to 9' }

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

/** What of the block `name` isn't counted, and why: `[what, why]`. The rest is as `nearerOnes` has it: `both` of its states are in `body` and in `outline` too. */
function said (name, { body, outline, both, of, nearer, other, unfit }) {
  const parts = [
    [both, 'All of it', 'No block in this version matches both the collision shape and the outline.', both === of ? '' : 'Its other states count.'],
    [outline - both, 'Its outline', 'No block in this version matches the outline while keeping the right collision shape.', 'The collision shape counts.'],
    [body - both, 'What one bumps into', 'No block in this version matches the collision shape while keeping the right outline.', 'Its outline counts.']
  ].filter(([many]) => many)
  const why = []
  if (nearer.size) {
    const [who, seen] = hiddenBest(name, [...nearer.keys()].sort())
    why.push(nearer.size > 1 ? 'All closer matches are blocks players already see in the world.' : `The only closer match is \`${who}\`. Players already see that block in the world.`)
    why.push(nearer.size > 1 ? `A display hides \`${who}\` best, but ${Math.floor(seen)} % would still show through.` : `Even with a display, ${Math.floor(seen)} % would still show through.`)
  }
  if (other.size) why.push(`For ${grouped([...other].sort())}, one shape matches but the other is further off than with the current stand-in.`)
  if (unfit.size) why.push(`Using ${grouped([...unfit.keys()].sort())} would change how the block works. Each possible replacement ${[...new Set(unfit.values())].sort().join(' or ')}.`)
  if (!why.length) why.push(...parts.map(([, , none]) => none))
  return [parts.map(([many, what]) => many === of ? what : `${what}, in ${many} of its ${of} states`).join('. '), [...why, ...parts.map(([, , , rest]) => rest)].filter(Boolean).join(' ')]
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
      const key = [name, ...said(name, lacks)].join('\n')
      same.set(key, [...same.get(key) ?? [], id])
    }
  }
  const rows = Map.groupBy(same, ([key, ids]) => [versions(ids), ...key.split('\n').slice(1)].join('\n'))
  const oldest = RELEASES.get(SINCE)[0]
  return [
    '## What isn\'t counted', '',
    '**100 % means everything that version can do.** We exclude only what the game cannot do with any server or resource pack.',
    'We remove it from both sides of the fraction. If part of a block can work, we still count that part.',
    'You can still find the differences you might notice under [What works differently](#what-works-differently).', '',
    'Your game uses two shapes for a block. The collision shape stops you when you walk into it. The outline tells you where to aim.',
    'A resource pack cannot change either shape. Only a block can be mined.', '',
    'We check every block in your version (`tests/harness/lib/not-counted.js`). The table lists cases where no other block comes closer,',
    'or where players already see every closer match as itself. Giving one of those blocks a new texture would change it everywhere.',
    'Covering it with a display would still leave part of it visible.', '',
    'The list updates automatically when a better match becomes possible. We do not score how close a stand-in comes.',
    'A copper golem statue, for example, could be closer without ever matching exactly.', '',
    '**What still counts as missing?** Anything we could fix, even if it is hard, too costly, a deliberate choice or still untried. If in doubt, we count it as missing.', '',
    '- A solid block you can walk through, a block that stops you when it should not, or one that breaks too soon. A pale moss carpet on 1.21.1 is one example. Other blocks could fix that part even if the shape still differs.',
    '- Wildflowers on 1.21.4. Pink petals have the right outline. A display could hide them, but a field would need hundreds of displays and you would only see them up close.',
    '- Missing music discs. Adding them would make it take longer to join.', '',
    ...PROTOCOLS[0] < SINCE ? [`We check versions from newest to oldest. We still count everything before ${oldest}.`, ''] : [],
    line(['Version', 'Blocks not counted', 'Blocks counted by a part']), '|---|---:|---:|',
    ...counts.map(({ ids, cells }) => line([versions(ids), ...cells])), '',
    'These exclusions apply only to "Use: blocks". "Use: items" leaves out one thing, a spear\'s charge on foot. Every other column still counts everything.', '',
    '### Spears on foot', '',
    'Up to 1.21.10, a game slows you to a fifth of your walking speed while you hold an item up. A spear needs speed to hurt, so Refract doesn\'t let your game raise it by itself on foot.',
    'The charge still hurts. Your own arm hangs down meanwhile, and letting go counts about 0.3 seconds late.', '',
    `We tried it in Mojang's own games with a shield. In two seconds you walk ${WALKED.free} blocks, and ${WALKED.slowed} with the shield up.`,
    `A server can make you five times as fast to make up for it. But your game stops using the item as soon as you let go, and the server hears of it later. With a delay of only ${WALKED.delay} ms, you shot ${WALKED.shot} blocks ahead.`,
    'On a mount your game doesn\'t slow you. There it holds the spear up itself, and that is what we count.', '',
    '### Blocks', '',
    line(['Blocks', 'Versions', 'Not counted', 'Why']), '|---|---|---|---|',
    ...[...rows].map(([key, found]) => ({ key, names: found.map(([key]) => key.split('\n')[0]), newest: Math.max(...found[0][1]) })).sort((a, b) => b.newest - a.newest)
      .map(({ key, names }) => line([grouped(names), ...key.split('\n')])), ''
  ]
}
