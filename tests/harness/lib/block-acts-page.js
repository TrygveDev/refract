// docs/BLOCKS.md: which blocks act otherwise on an older version, and in what way.
import { blocks } from '../../../tools/textures/data.js'
import { mostMet } from '../../../tools/blocks/met.mjs'
import { ACTS, actsOtherwise, formless, goesAs, outOfReach } from './block-acts.js'
import { grouped as byColor, versions } from './item-report.js'
import { PROTOCOLS } from './versions.js'

const WORDS = {
  touch: ['Breaks at one click', 'The block disappears on your first click. The server breaks it up to half a second later. If it takes longer than that by hand, you still have to hold the button down, as on 26.4.1. Those blocks are not in this list.'],
  open: ['Not solid', 'You can walk through the block on your screen. The server keeps you on top of it or beside it.'],
  closed: ['Solid only there', 'The block stops you even though players on 26.4.1 can walk through it.'],
  form: ['Another form', 'You may stand or stop a little to one side of where the server puts you. If the block is larger on the server, the server stops you at its edge.'],
  outline: ['Another outline', 'The area you can aim at differs. A click near the edge can hit something else.'],
  click: ['Another right click', 'From 1.9 on we try placing stone against this block in survival, standing up with a full stomach. Your game can take the click for itself, so you only see the new block once the server answers. The opposite happens too. A block can appear for a moment where the server opens a window instead.']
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
const SHORT = { touch: 'one click', open: 'not solid', closed: 'solid', form: 'form', outline: 'outline', click: 'right click' }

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
    'Some blocks already exist in your game but have an older shape. Only replacing the block can change that shape.',
    'For newer blocks, Refract shows a block your version knows. We call it a stand-in.', '',
    line(['Versions', 'Its own', 'of them only the outline', 'Newer', 'of them only the outline']), '|---|---:|---:|---:|---:|',
    ...COLUMNS.map(([, name], i) => line([name, own(of[i]).length, only(own(of[i])), newer(of[i]).length, only(newer(of[i]))])), '',
    `The next table starts with the most common of the ${MOST} blocks you are most likely to meet. We rank the ground first, then what grows or stands on it,`,
    'using the world generation files for the newest version (`tools/blocks/met.json`). A dash means the block acts the same. *Itself* means your game shows its own block.', '',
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
    'Your game decides where a block stops you, where you can aim at it, whether it breaks in one click and what happens when you right-click. It uses the block you see.',
    'If Refract shows you a different block, you may notice the difference even when the texture looks right.', '',
    `We compare every state of all ${blocks.size.toLocaleString('en')} blocks with 26.4.1. The table assumes you accept the resource pack except on 1.8, where it is off by default.`,
    "We **count from tables** using shapes from Mojang's own games and the blocks Refract sends.",
    'We also [tried some blocks in play](dev/ROADMAP.md#blocks). See [what each block looks like](BLOCK_LOOKS.md).', '',
    '- **Act the same** counts blocks that match in every state we check. A difference of one pixel counts. A smaller one does not.',
    '- **No block has its form** counts blocks with at least one state where no block in your version matches both the collision shape and the outline.',
    '  We [leave some out](COMPATIBILITY.md#what-isnt-counted) in whole or in part. If we could get closer, we still count the difference as missing.', '',
    'Before 1.13, the game works out how fences connect, stairs turn and doors open. On 1.9 to 1.12.2 it also lowers gates between walls.',
    'We skip the states the game works out itself. We leave out digging time because your game gets the speed from the server.', '',
    line(['Version', 'Act the same', 'No block has its form', ...ACTS.map(a => WORDS[a][0])]), `|---|${'---:|'.repeat(ACTS.length + 2)}`,
    ...rows.map(({ ids, cells }) => line([versions(ids), ...cells])), '',
    'All blocks match on 26.4 and 26.4.1. A block can appear in several columns.', '',
    ...rest(all, line),
    '## Which ones', '',
    'A `*` covers all colors, wood types or stone types. A number after a name tells you how many variants it covers, such as the stages of copper.', '',
    ...which,
    '### No block has its form', '',
    'A resource pack cannot change the shape of a block. From 1.20.5, an invisible mob could stop you at the right spot.',
    'But clicking a mob stops you from mining the block, so this would still feel different.', '',
    ...table((id, name) => none.get(id).has(name)),
    '### Nothing to aim at', '',
    'Refract shows underwater plants as water because no older block would keep the water around them. In older games your crosshair also passes through fire.',
    'You cannot aim at these blocks. We count them under **Another outline** too.', '',
    'We leave out light blocks. Refract shows them as air or water. Even on 26.4.1 you need a light block in your hand to aim at one.', '',
    'With the pack you can see underwater plants from 1.9 on. Through 1.12.2 you can still click to break them.',
    '[Refract checks what you saw](dev/LEGACY_TEXTURES.md#18-to-1122).', '',
    ...table((id, name) => reach.get(id).has(name))
  ].join('\n').trimEnd() + '\n'
}
