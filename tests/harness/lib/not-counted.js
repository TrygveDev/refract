// What a version's game can't have, whatever a server sends and whatever pack it takes. That leaves the count of the version (`how-much.js`), above the line and
// below it, so 100 % is everything that game can do. docs/COMPATIBILITY.md names all of it, so that nobody has to take our word.
//
// A block is here only by proof: a program has gone through every block of that game and found none that is nearer than the one a player gets, or only such as players meet
// themselves, which a pack would make wrong and a display wouldn't hide (`allItCan` in `block-acts.js`). So one leaves this list by itself when a change makes more possible.
// What is hard, costs too much, isn't done yet or is a choice of ours is missing, and so is what is in doubt.
//
// An item is here when no item of that game does its work with the pack (`beyond` in `item-acts.js`), and counts by its use when only the size of its stack or its bar can't be right.
//
// Of the displays that plugins put up what no entity of that game can bear is here (`display-acts.js`), once we show all the rest. Until then they are missing.
//
// Of spears the charge on foot is here. A game slows whoever uses something, unless they ride: it was tried in Mojang's own games
// (`scenes/slowed-by-what-is-held-up.json`), and so was a server that makes up for it. On a mount they count, and `item-table.js` asks each version how it uses them there.
import fs from 'node:fs'
import path from 'node:path'
import { load } from '../../../tools/registries/lists.mjs'
import { allItCan, hiddenBest } from './block-acts.js'
import { grouped } from './block-acts-page.js'
import { allTheyCan } from './display-acts.js'
import { beyond, looksAtTheClick } from './item-acts.js'
import { kind, use } from './item-kinds.js'
import { leftIn, versions } from './item-report.js'
import { repoRoot } from './paths.js'
import { layout } from './survival/containers.js'
import { menuNames } from './survival/menu.js'
import { PROTOCOLS, RELEASES } from './versions.js'

/** The oldest version that has been gone through. Everything of the newest version still counts on those before it. */
export const SINCE = 107

// What was measured there on ten versions from 1.9.4 to 1.21.10 (run 52429815566): 8.6 to 9.1 blocks in two seconds, 1.7 to 1.8 with something held up, and 6.2 to 9.3 in the half
// second after letting go at five times the speed.
const WALKED = { free: 'about 9', slowed: 'less than 2', delay: 100, shot: '6 to 9' }

// Only the native controls are out. Check the same layout the bots use to put things in and take them out.
// The games played both furnaces and the book, including changing the shared page and taking the book (runs 52968949141 and 52970481153).
function windowsByUse (protocol) {
  const out = new Map()
  if (protocol < SINCE || protocol >= 477) return out
  for (const name of menuNames(779)) {
    const { kind, of } = layout({ protocol, options: { packs: true } }, name)
    const sameSlots = count => Array.from({ length: count }, (_, n) => of(n)).every((slot, n) => slot === n)
    if (name !== kind && kind === 'furnace' && sameSlots(3)) {
      out.set(name, ['A separate furnace type', 'Your game has one furnace screen. The title, slots, flames and progress arrow count. On 1.13 to 1.13.2 you also see the regular furnace recipe book.'])
    } else if (name === 'shulker_box' && kind === 'generic_9x3' && sameSlots(27)) {
      out.set(name, ['The height of your inventory', 'Your game has one screen for three rows of nine. It puts your inventory one pixel lower. The title and all 27 slots count.'])
    } else if (name === 'lectern' && kind === null) {
      out.set(name, ['Buttons beside the book', 'Only the book screen can show the pages. Its arrows turn your own pages and its only other button closes the book. Reading, changing the shared page and taking the book all count. Use the extra page at the end.'])
    }
  }
  const mounts = load('entity_type').get(protocol).list
  if (mounts.includes('EntityHorse') && !mounts.includes('llama')) {
    out.set('llama', ['The animal and the width of its chest', 'Your game draws the mount itself. A donkey always has five columns with a chest. The carpet and the slots the llama has count. Gray panes fill the rest.'])
  }
  return out
}

/**
 * For each protocol what isn't counted under "Use: blocks": `blocks` has by name what its game can't have of each (`allItCan`), and `gone` the names of those of which nothing is
 * left to count. The others count by the rest. `acts` has the blocks that act otherwise (`everyBlock`).
 * `displays` has under "Mobs" each display that counts by a part, with what of it doesn't. `items` is the same for "Use: items": `left` are those that docs/ITEMS.md has as used another way with the pack, `gone` those of them that leave the count, and `part` those that count by their use.
 */
export function notCounted (acts, used = leftIn(fs.readFileSync(path.join(repoRoot(), 'docs/ITEMS.md'), 'utf8'))) {
  return new Map(PROTOCOLS.map(id => {
    const blocks = id >= SINCE && acts.has(id) ? allItCan(id, acts.get(id).keys()) : new Map()
    const left = id >= SINCE && used.get(id) || new Map()
    return [id, { blocks, gone: [...blocks].filter(([, lacks]) => lacks.both === lacks.of).map(([name]) => name), items: { left, ...beyond(id, left) }, windows: windowsByUse(id), displays: allTheyCan(id) }]
  }))
}

/** The blocks `names` by name, or how many they are if that is more than one reads. The program tells which: `nearerOnes` in `block-acts.js`. */
const named = names => names.length > 8 ? `${names.length} blocks` : grouped([...names].sort())

/** What of the block `name` isn't counted on `protocol`, and why: `[what, why]`. The rest is as `nearerOnes` has it: `both` of its states are in `body` and in `outline` too. */
function said (protocol, name, { body, outline, both, hasty, of, nearer, other, unfit }) {
  const parts = [
    [both, 'All of it', 'No block in this version matches both the collision shape and the outline.', both === of ? '' : 'Its other states count.'],
    [outline - both, 'Its outline', 'No block in this version matches the outline while keeping the right collision shape.', 'The collision shape counts.'],
    [body - both, 'What one bumps into', 'No block in this version matches the collision shape while keeping the right outline.', 'Its outline counts.'],
    [both < of && hasty, 'How long it takes to dig', '', body + outline ? '' : 'Both of its shapes count.']
  ].filter(([many]) => many)
  const why = []
  if (nearer.size) {
    const [who, seen] = hiddenBest(protocol, name, [...nearer.keys()].sort())
    why.push(nearer.size > 1 ? 'All closer matches are blocks players already see in the world.' : `The only closer match is \`${who}\`. Players already see that block in the world.`)
    why.push(nearer.size > 1 ? `Laying the real one's picture over it hides \`${who}\` best, but ${Math.floor(seen)} % would still show through.` : `With the real one's picture laid over it, ${Math.floor(seen)} % would still show through.`)
  }
  if (other.size) why.push(`For ${named([...other])}, one shape matches but the other is further off than with the current stand-in.`)
  if (unfit.size) why.push(`Using ${named([...unfit.keys()])} would change how the block works. Each possible replacement ${[...new Set(unfit.values())].sort().join(' or ')}.`)
  if (hasty && !nearer.size) why.push('Where it breaks at one click, no block in this version is as near and takes about as long to dig.')
  if (!why.length) why.push(...parts.map(([, , none]) => none))
  return [parts.map(([many, what]) => many === of ? what : `${what}, in ${many} of its ${of} states`).join('. '), [...why, ...parts.map(([, , , rest]) => rest)].filter(Boolean).join(' ')]
}

const COUNTED = { stack: 'How many go in a slot', wear: 'The bar that shows how worn it is' }
/** The same of an item: `what` differs with the pack, and it counts by its use if it is in `part`. */
function saidOf (name, what, part, protocol) {
  if (protocol < 477 && part) {
    if (use(name) === 'drink') return [COUNTED.stack, 'Your game can drink milk and potions. Both take a slot each. Drinking counts.']
    if (kind(name) === 'bed') return [COUNTED.stack, 'Only a bed puts down both halves at once. Each bed takes a slot. Placing it counts.']
    return [COUNTED.stack, 'Only tools and other items that wear out have a spare look without putting down a block. Each takes a slot. Its use counts.']
  }
  if (part) return [what.map(w => COUNTED[w]).join('. '), 'In this version that belongs to the item your game shows, and no item that works the same has it right. Its use counts.']
  const looks = looksAtTheClick(name)
  if (looks === 1) return ['All of it', 'What goes down the same way in this version has no look to spare, and nothing else does the same when you click.']
  return ['All of it', `You can put several in one place. For the first two alone a pack needs ${looks} spare looks of a block that also goes down like that, and no block in this version has them.`]
}

/** The section of docs/COMPATIBILITY.md that says what isn't counted, how much that is on each version, and why. */
export function listOf (all) {
  const line = cells => `| ${cells.join(' | ')} |`
  const some = [...all].filter(([id]) => id >= SINCE && id < 778).reverse()
  const counts = []
  for (const [id, { blocks, gone, items, windows }] of some) {
    const cells = [gone.length, blocks.size - gone.length, items.gone.length, items.part.length, windows.size]
    if (counts.at(-1)?.cells.join() === cells.join()) counts.at(-1).ids.push(id)
    else counts.push({ ids: [id], cells })
  }
  /** A table of what is out, those together that are for one reason on the same versions. `found` has `[name, what, why]` for each on a protocol. */
  const table = (head, found, on = some) => {
    const same = new Map() // the versions one is out on for one reason
    for (const [id, all] of on) for (const cells of found(all, id)) same.set(cells.join('\n'), [...same.get(cells.join('\n')) ?? [], id])
    const rows = Map.groupBy(same, ([key, ids]) => [versions(ids), ...key.split('\n').slice(1)].join('\n'))
    return [
      line([head, 'Versions', 'Not counted', 'Why']), '|---|---|---|---|',
      ...[...rows].map(([key, found]) => ({ key, names: found.map(([key]) => key.split('\n')[0]), newest: Math.max(...found[0][1]) })).sort((a, b) => b.newest - a.newest)
        .map(({ key, names }) => line([grouped(names), ...key.split('\n')])), ''
    ]
  }
  const oldest = RELEASES.get(SINCE)[0]
  // These were gone through on every version that has none.
  const displays = [...all].filter(([, all]) => all.displays.size).reverse()
  return [
    '## What isn\'t counted', '',
    '**100 % means everything that version can do.** We exclude only what the game cannot do with any server or resource pack.',
    'We remove it from both sides of the fraction. If part of a block can work, we still count that part.',
    'You can still find the differences you might notice under [What works differently](#what-works-differently).', '',
    'Your game uses two shapes for a block. The collision shape stops you when you walk into it. The outline tells you where to aim.',
    'A resource pack cannot change either shape. Only a block can be mined.', '',
    'We check every block in your version (`tests/harness/lib/not-counted.js`). The table lists cases where no other block comes closer,',
    'or where players already see every closer match as itself. Giving one of those blocks a new texture would change it everywhere.',
    'Laying the picture of the new block over it would still leave part of it visible.', '',
    'Digging time matters too. Some stand-ins break at one click where the real block takes a moment. Another block only comes closer',
    'if you can aim at it as well and its digging time is no further off. A rail could hide under pale moss, for example, but it takes seven times as long to dig.', '',
    'The list updates automatically when a better match becomes possible. We do not score how close a stand-in comes.',
    'A copper golem statue, for example, could be closer without ever matching exactly.', '',
    '**What still counts as missing?** Anything we could fix, even if it is hard, too costly, a deliberate choice or still untried. If in doubt, we count it as missing.', '',
    '- A solid block you can walk through, a block that stops you when it should not. Other blocks could fix that part even if the shape still differs.',
    '- One that breaks too soon, if another block is as near and takes about as long to dig as the real one.',
    '- Missing music discs. Adding them would make it take longer to join.', '',
    ...PROTOCOLS[0] < SINCE ? [`We check versions from newest to oldest. We still count everything before ${oldest}${displays.length ? ', but for [displays](#displays)' : ''}.`, ''] : [],
    line(['Version', 'Blocks not counted', 'Blocks counted by a part', 'Items not counted', 'Items counted by a part', 'Windows counted by a part']), '|---|---:|---:|---:|---:|---:|',
    ...counts.map(({ ids, cells }) => line([versions(ids), ...cells])), '',
    'These limits apply to the three "Use" columns. A spear\'s charge on foot also leaves "Use: items". The other columns still count everything' + (displays.length ? ', but for displays in "Mobs".' : '.'), '',
    '### Spears on foot', '',
    'Up to 1.21.10, a game slows you to a fifth of your walking speed while you hold an item up. A spear needs speed to hurt, so Refract doesn\'t let your game raise it by itself on foot.',
    'The charge still hurts. Your own arm hangs down meanwhile, and letting go counts about 0.3 seconds late.', '',
    `We tried it in Mojang's own games with a shield. In two seconds you walk ${WALKED.free} blocks, and ${WALKED.slowed} with the shield up.`,
    `A server can make you five times as fast to make up for it. But your game stops using the item as soon as you let go, and the server hears of it later. With a delay of only ${WALKED.delay} ms, you shot ${WALKED.shot} blocks ahead.`,
    'On a mount your game doesn\'t slow you. There it holds the spear up itself, and that is what we count.', '',
    '### Blocks', '',
    'For 1.9 to 1.13.2 we read the shapes from all 17 server jars. We did not try every block in play.',
    'Some releases share a row. Farmland is a full block high in 1.10 and counts as missing, even though 1.10.1 fixed it.',
    'In 1.11.1 the wall under an icicle is one block high. The four icicle states that differ only in collision on 1.11.2 already match on 1.11.1.', '',
    ...table('Blocks', ({ blocks }, id) => [...blocks].map(([name, lacks]) => [name, ...said(id, name, lacks)])),
    '### Items', '',
    'For 1.9 to 1.13.2 we checked how all 17 games choose pictures and stack sizes in their client jars. We did not try every item in play.', '',
    'These you can use, and the server gets it right. Your game does something else until the server answers.',
    'A resource pack changes how an item looks, not what it does. So Refract sends you an item your game has, one that does the same when you click.',
    'What it puts down at the click must look right too. A pack can only change the look of a block your game has twice.', '',
    'On 1.9 to 1.13.2 a pack can tell two stacks of the same item apart by wear. The hand you use, the time, the compass direction and a cooldown cannot give each stack its own picture.',
    'Up to 1.12.2 your game also knows variants like charcoal and the colors of dye. Players already use those looks. Stones with silverfish have spare looks, but place a block when you click.',
    'We still count a missing action, such as placing a block, even when the stack size cannot match.', '',
    'From 1.14 on we ask every item in your version (`tests/harness/lib/item-acts.js`), and [the games themselves](dev/TESTING.md#what-isnt-counted) which of their blocks go several times in one place.',
    'Pink petals go down like wildflowers and leaf litter, but every one of their looks is a petal you can meet. You would see petals after each click.', '',
    ...table('Items', ({ items: { left, gone, part } }, id) => [...left].filter(([name]) => gone.includes(name) || part.includes(name)).map(([name, what]) => [name, ...saidOf(name, what, part.includes(name), id)])),
    '### Windows', '',
    'We count the parts you can use. A resource pack cannot add a window type or change what a button does.', '',
    'We checked the screens in the 1.9 to 1.13.2 client jars. We also [played with the furnaces, lectern, shulker box and llama](dev/TESTING.md#what-isnt-counted).', '',
    ...table('Windows', ({ windows }) => [...windows].map(([name, why]) => [name, ...why])),
    ...displays.length ? ['### Displays', '',
      'A display is text, a block or an item that a plugin or a command puts up. No game before 1.19.4 has them, so Refract shows them with entities that game does have.',
      'We went through all of those entities (`tests/harness/lib/display-acts.js`). A display counts once we show everything that one of them can.', '',
      ...table('Displays', ({ displays }) => [...displays].flatMap(([type, gone]) => gone.map(cells => [type, ...cells])), displays)] : []
  ]
}
