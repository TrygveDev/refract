// docs/ITEMS.md, out of what the item sweep found.
import { lackedWorn } from '../../../tools/textures/version.js'
import { items as newest } from '../../../tools/textures/data.js'
import { restsFor, staysFor } from '../../../tools/textures/items.js'
import { IN_USE } from './item-acts.js'
import { gameVersionOf, PROTOCOLS, RELEASES, toProtocol } from './versions.js'

const COLORS = 'light_blue|light_gray|white|orange|magenta|yellow|lime|pink|gray|cyan|purple|blue|brown|green|red|black'
const COLOR = new RegExp(`^(${COLORS})_`)
const COPPER = /^(waxed_)?((exposed|weathered|oxidized)_)?(?=(cut_|chiseled_)?copper|lightning_rod)/
const family = name => name.replace(COLOR, '*_').replace(COPPER, '')
/** Names in one line, colours and stages of copper together when there are many. */
export const grouped = names => {
  const groups = new Map()
  for (const name of names) {
    const key = family(name)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(name)
  }
  return [...groups].flatMap(([key, own]) => own.length > 3 ? [`\`${key}\` (${own.length})`] : own.map(n => `\`${n}\``)).join(', ')
}
const oldest = p => RELEASES.get(p)[0]

/** Protocols as versions a player knows, runs of neighbours joined: "1.8 to 1.12.2, 1.21.4". */
export function versions (protocols) {
  const runs = []
  for (const p of [...new Set(protocols)].sort((a, b) => a - b)) {
    const at = PROTOCOLS.indexOf(p)
    if (runs.at(-1)?.[1] === at - 1) runs.at(-1)[1] = at
    else runs.push([at, at])
  }
  return runs.map(([a, b]) => {
    const [first, last] = [oldest(PROTOCOLS[a]), gameVersionOf(PROTOCOLS[b])]
    return first === last ? first : `${first} to ${last}`
  }).join(', ')
}

/** The protocols that `versions` made `text` of. */
export const protocolsOf = text => text.split(', ').flatMap(run => {
  const [first, last = first] = run.split(' to ').map(v => PROTOCOLS.indexOf(toProtocol(v)))
  return PROTOCOLS.slice(first, last + 1)
})

const tableOf = (head, body) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...body.map(r => `| ${r.join(' | ')} |`), '']

// What the items that became usable look like now. Read in Mojang's 1.8.9, 1.10.2 and 1.12.2: which picture each
// stand-in has. All of them, new and old, are flat pictures in the inventory and in the hand.
const TRADE = [
  '**Why some items look less like the original.** Through 1.12.2, a lantern shown as a torch cannot hang from the ceiling.',
  'Refract shows it as dust so you can hang it. It keeps its name and looks the same as before once placed.',
  'In your inventory, in your hand and on the ground you see a flat picture of the stand-in. The examples below apply to 1.8, 1.9 to 1.11.2 and 1.12.2.', '',
  ...tableOf(['Item', 'Looks like', 'Looked like', 'Better or worse'], [
    ['Lanterns, also soul and copper ones', 'A heap of glowstone dust', 'A torch', '**Worse.** All ten looked alike before too'],
    ['`candle`', 'A bone, held like a tool from 1.9 on', 'A torch', '**Worse**'],
    ['Colored candles', 'A dye of their color', 'A torch', 'The shape is worse. The color is right now, and tells the 16 apart'],
    ['Corals and their fans', 'A dye of their color', 'A flower of about that color', '**Worse**: the shape is gone, the color stays'],
    ['Dead corals and their fans', 'Gray dye', 'A dead bush', '**Worse**'],
    ['`crimson_roots`, `warped_roots`, `nether_sprouts`', 'Red or cyan dye', 'A dead bush', 'The shape is worse, the color better'],
    ['`hanging_roots`', 'A stick, held like a tool from 1.9 on', 'A dead bush', '**Worse**'],
    ['`weeping_vines`, `twisting_vines`', 'Red or cyan dye', 'Green vines', 'The shape is worse, the color better'],
    ['Campfires', 'Blaze powder', 'A torch', '**Worse**']
  ]),
  'From 1.9, the resource pack gives all these items their own look. The 1.8 pack is off by default and includes none of them.', ''
]

// Why an item is its stand-in with the pack on 1.9 to 1.13.2: always, by what `staysFor` calls it, and in the player's own hand,
// by what `restsFor` calls it.
const KEEPS = {
  box: ['An uncolored shulker box, from 1.11 on', 'Your game shows the contents when you point at it. It is the purple one there, which has the same pictures.']
}
const RESTS = {
  block: ['A block you can stand on, shown as a block', 'Your game places it immediately. A delay could make you fall while building a bridge.'],
  food: ['Food and drink', 'Your game lifts the item to your mouth.'],
  map: ['An explorer map', 'Your game draws the map in your hand. It draws it in a frame too, so there it is also the stand-in.'],
  rest: ['A wind charge', 'After you use one, every item shown as the same tool would show the cooldown too.'],
  stew: ['Suspicious stew', 'Your game lifts it to your mouth.'],
  bed: ['A bed that is not red, up to 1.11.2', 'Your game knows it as a bed. With a tool in your hand, a click would go on to your other hand too.']
}

/** What the pack leaves as it is on 1.9 to 1.13.2, and why. From 1.14 on it has every item. */
function kept (reports) {
  const some = reports.map(r => r.protocol).filter(p => p > 47 && p < 477)
  if (!some.length) return []
  const missing = some.map(p => lackedWorn(p).map(i => ({ stays: staysFor(i), rests: staysFor(i) ? undefined : restsFor(i, newest) })))
  const range = counts => Math.min(...counts) === Math.max(...counts) ? `${counts[0]}` : `${Math.min(...counts)} to ${Math.max(...counts)}`
  const per = is => range(missing.map(m => m.filter(is).length))
  const rows = (all, key) => Object.entries(all).map(([why, [what, because]]) => [what, per(i => i[key] === why), because])
  return [
    '## With the pack on 1.9 to 1.13.2', '',
    'From 1.14, the pack gives every item its own look. On 1.9 to 1.13.2, the game can only choose a different texture based on wear.',
    'Refract uses a sword, tool or piece of armor with a specific amount of wear for each newer item.',
    `That gives ${per(i => !i.stays)} missing items their own look. One keeps its usual stand-in because the game needs it to show more than a texture.`, '',
    ...tableOf(['Item', 'How many', 'Why'], rows(KEEPS, 'stays')),
    `Of the items that get their own look, ${per(i => i.rests)} switch back to a stand-in in your selected hotbar slot or off hand.`,
    'That lets you use them in ways a tool or sword would not allow. They keep their own look in other slots, chests, frames,',
    "on the ground and in other players' hands.", '',
    ...tableOf(['Item', 'How many', 'Why'], rows(RESTS, 'rests'))
  ]
}

/** Why the pack lets fewer items be used like the real ones there. */
export const PACKED = 'On 1.9 to 1.13.2 the pack shows newer items as tools. Those tools do not stack. Your hand moves late. The server still uses the item correctly.'

// The faults of a stand-in, each with its heading and what it means to a player.
const OF_A_STAND_IN = {
  kind: ['Another kind of thing', 'Compare the original item with what you see.'],
  places: ['A block for an item, or an item for a block', 'Your game places a block before the server replies only if it thinks you are holding a block.', TRADE],
  'held back': ['Not let go everywhere', 'Through 1.12.2, if your game thinks you cannot place a block somewhere, it never tells the server you tried.'],
  use: ['Used another way', 'What happens in your game when you hold the use button.'],
  stack: ['Another stack size', 'Your game limits the stack to what the stand-in allows.'],
  wear: ['Durability', 'Does the item have a durability bar? Does its length match when the item is new, worn and about to break?'],
  'made of': ['Another material', 'We identify the material by the best tool for digging it. The server sets the speed, so only the look and sound differ.'],
  language: ['A name the game has a word for', 'You see the English name.'],
  name: ['Another name', ''],
  replaced: ['Has the item, and gets another', '']
}
const BROKEN = ['failed', 'unreadable', 'unknown', 'count', 'text', 'inside', 'unread']
const BACK = ['lost', 'changed', 'added', 'other item', 'other count']

const inUse = r => new Set(r.faults.filter(f => IN_USE.includes(f.class) && f.variant === 'plain').map(f => f.item))

// Which items are used another way with the pack than without it, for better and for worse.
function withThePack (reports) {
  const some = reports.filter(r => r.pack).map(r => ({ ...r, was: inUse(r), is: inUse(r.pack) }))
  const table = (from, wanted) => {
    const changed = some.map(r => {
      const why = Map.groupBy(from(r).faults.filter(f => IN_USE.includes(f.class) && f.variant === 'plain' && wanted(r, f.item)), f => f.item)
      return { protocol: r.protocol, rows: r.pack.rows, faults: [...why].map(([item, all]) => ({ item, detail: all.map(f => f.detail).join(', ') })) }
    })
    return rows(changed, () => true, f => f.detail).map(r => [grouped(r.items), r.key, r.span])
  }
  const [worse, better] = [table(r => r.pack, (r, item) => !r.was.has(item)), table(r => r, (r, item) => !r.is.has(item))]
  if (!worse.length && !better.length) return []
  return [
    '## Used another way with the pack', '',
    PACKED, '',
    ...worse.length ? ['These items work like the original only without the pack.', '', ...tableOf(['Items', 'What the pack changes it to', 'Versions'], worse)] : [],
    ...better.length ? ['These items work like the original only with the pack.', '', ...tableOf(['Items', 'What it is without the pack', 'Versions'], better)] : []
  ]
}

/** The items that the game of `r` with the pack uses like the real ones on a mount, and on foot it doesn't. */
function onlyRiding (r) {
  if (!r.mount) return []
  // Only some items are asked for again there, and what wasn't is no better.
  const [asked, still] = [new Set(r.mount.rows.map(([item]) => item)), inUse(r.mount)]
  return [...inUse(r.pack)].filter(item => asked.has(item) && !still.has(item))
}

function onAMount (reports) {
  const found = rows(reports.map(r => ({ ...r, faults: onlyRiding(r).map(item => ({ item })) })), () => true, () => '')
  if (!found.length) return []
  return [
    '## Used like the original on a mount', '',
    'From 1.9 to 1.21.10, every version slows you to a fifth of your walking speed while you hold something up. That is why a spear is a sword in your hand on foot.',
    'On a mount you are not slowed. With the pack your game holds these up there for as long as you hold the button.',
    'From 1.9 to 1.13.2 it does too, but the spear has no durability bar while it is up, so it isn\'t counted there.', '',
    ...tableOf(['Items', 'Versions'], found.map(r => [grouped(r.items), r.span]))
  ]
}

const LEFT = '## Used another way even with the pack'
/** The first protocol whose items have looks of their own with the pack. Before that hundreds are swords and tools, and `PACKED` says so. */
const OWN_LOOKS = 477

/** The items that are used another way with the pack, on a mount too, by their whole names: `leftIn` reads them for the count. */
function leftOver (reports) {
  const some = reports.filter(r => r.pack && r.protocol >= OWN_LOOKS).map(r => {
    const riding = new Set(onlyRiding(r))
    const why = Map.groupBy(r.pack.faults.filter(f => IN_USE.includes(f.class) && f.variant === 'plain' && !riding.has(f.item)), f => f.item)
    const said = (all, what) => IN_USE.flatMap(c => all.filter(f => f.class === c)).map(what).join(', ')
    return { protocol: r.protocol, rows: r.pack.rows, faults: [...why].map(([item, all]) => ({ item, detail: `${said(all, f => OF_A_STAND_IN[f.class][0])}\t${said(all, f => f.detail)}` })) }
  })
  const found = rows(some, () => true, f => f.detail)
  if (!found.length) return []
  return [
    LEFT, '',
    'From 1.14 on, everything else is used like the original with the pack, but for [what you can only hold up on a mount](#used-like-the-original-on-a-mount).',
    'Some of these are the best your version can do. [What isn\'t counted](COMPATIBILITY.md#what-isnt-counted) names them and says why.', '',
    ...tableOf(['Items', 'In what', 'How', 'Versions'], found.map(r => [r.items.map(name => `\`${name}\``).join(', '), ...r.key.split('\t'), r.span]))
  ]
}

/** What `leftOver` says in the text of docs/ITEMS.md: by protocol the items that are used another way with the pack, each with in what (`IN_USE`). */
export function leftIn (page) {
  const lines = page.replaceAll('\r', '').split('\n')
  const at = lines.indexOf(LEFT)
  if (at < 0) throw new Error(`docs/ITEMS.md has no "${LEFT}"`)
  const classes = new Map(IN_USE.map(c => [OF_A_STAND_IN[c][0], c]))
  const out = new Map()
  const end = lines.findIndex((l, i) => i > at && l.startsWith('#'))
  for (const line of lines.slice(at, end < 0 ? undefined : end).filter(l => l.startsWith('| `'))) {
    const [names, what, , span] = line.slice(2, -2).split(' | ')
    // A heading has a comma of its own.
    const found = [...classes].filter(([title]) => what.includes(title)).map(([, c]) => c)
    if (!found.length) throw new Error(`docs/ITEMS.md: no such difference: ${what}`)
    for (const id of protocolsOf(span)) {
      if (!out.has(id)) out.set(id, new Map())
      for (const [, name] of names.matchAll(/`([^`]+)`/g)) out.get(id).set(name, found)
    }
  }
  return out
}

// Rows of the same fault, items and versions together.
function rows (reports, wanted, keyOf) {
  const found = new Map()
  for (const { protocol, faults, rows } of reports) {
    const shown = new Map(rows)
    for (const f of faults) {
      if (!wanted(f)) continue
      const id = `${keyOf(f, shown.get(f.item)?.shown)}\n${f.item}`
      if (!found.has(id)) found.set(id, new Set())
      found.get(id).add(protocol)
    }
  }
  const joined = new Map()
  for (const [id, protocols] of found) {
    const [key, item] = id.split('\n')
    const place = `${key}\n${versions(protocols)}`
    if (!joined.has(place)) joined.set(place, { key, span: versions(protocols), protocols: protocols.size, items: [] })
    joined.get(place).items.push(item)
  }
  return [...joined.values()].sort((a, b) => b.items.length * b.protocols - a.items.length * a.protocols || (a.key < b.key ? -1 : 1))
}

export function itemReport (reports, stacks, reasons) {
  const items = new Set(stacks.map(s => s.item)).size
  const plain = (r, c) => r.faults.filter(f => f.class === c && f.variant === 'plain').length
  const usedAlike = r => items - inUse(r).size
  const wrongBack = r => new Set(r.faults.filter(f => BACK.includes(f.class)).map(f => `${f.item} ${f.variant} ${f.nr}`)).size
  const out = [
    '<!-- GENERATED by tests/harness/bin/item-table.js. Do not edit by hand. -->', '',
    '# Every item on every version', '',
    'When your game lacks an item, Refract shows a different item under the original name. We call it a *stand-in*.',
    'The server still sees the original item.', '',
    `Each of the ${items.toLocaleString('en')} items in 26.4.1 makes a round trip to every older version, as if you moved a stack in creative mode.`,
    `We try plain items and items with components that change what they are or do. That makes ${stacks.length.toLocaleString('en')} stacks.`, '',
    'The results are **schema-checked**. We read each packet with the rules and item list for that version. We compare what comes back with what the server sent.',
    'This tells us what reaches the game. It cannot tell us what happens on screen. See [how to run the check](dev/TESTING.md#every-item).', '',
    '## By version', '',
    `- **Used alike** counts how many of the ${items.toLocaleString('en')} items match in all five columns from **Block or item** through **Durability**.`,
    '- **With the pack** counts the same things if you accept [the resource pack](../plugin/README.md#newer-textures). All other columns assume you play without it.',
    '- **On a mount** counts items that match with the pack only [while you ride](#used-like-the-original-on-a-mount).',
    '- **Another kind** through **Known word in English** count differences you might notice in a stand-in.',
    '- **Changed on the way back** counts stacks that change when you move them in creative mode.', '',
    ...tableOf(['Version', 'Not in that game', 'Used alike', 'With the pack', 'On a mount', 'Broken', 'Another kind', 'Block or item', 'Held back', 'Used another way', 'Stack size', 'Durability', 'Material', 'Known word in English', 'Changed on the way back'],
      reports.map(r => [
        versions([r.protocol]), r.rows.filter(([, x]) => !x.native).length, usedAlike(r), usedAlike(r.pack ?? r), onlyRiding(r).length, r.faults.filter(f => BROKEN.includes(f.class)).length,
        ...['kind', 'places', 'held back', 'use', 'stack', 'wear', 'made of', 'language'].map(c => plain(r, c)), `${wrongBack(r)} of ${r.sent}`
      ])),
    '**Broken** includes unreadable packets, unknown items, wrong counts and stacks Refract could not translate.', ''
  ]
  const broken = rows(reports, f => BROKEN.includes(f.class), f => `${f.class}\t${f.variant}: ${f.detail}`)
  if (broken.length) out.push('## Broken', '', ...tableOf(['Items', 'What', 'Versions'], broken.map(r => [grouped(r.items), r.key.split('\t').join(', '), r.span])))
  out.push('## Stand-ins that aren\'t like the real thing', '')
  for (const [name, [title, text, note = []]] of Object.entries(OF_A_STAND_IN)) {
    const found = rows(reports, f => f.class === name && f.variant === 'plain', (f, shown) => `${f.detail}\t${FAMILY(shown)}`)
    if (!found.length) continue
    const body = found.map(r => {
      const [detail, shown] = r.key.split('\t')
      return [grouped(r.items), detail, `\`${shown}\``, r.span, reasons(name, r.items, shown) ?? 'Open']
    })
    out.push(`### ${title}`, '', ...(text ? [text, ''] : []), ...tableOf(['Items', 'What', 'Shown as', 'Versions', 'Why'], body), ...note)
  }
  out.push(...kept(reports), ...withThePack(reports), ...onAMount(reports), ...leftOver(reports))
  out.push('## What a creative player\'s stack loses', '',
    'In creative mode, the server keeps the stack your game sends back. These losses cannot happen in survival because the server keeps its own copy.', '')
  const back = rows(reports, f => BACK.includes(f.class), f => `${f.variant}\t${f.class}\t${f.class === 'lost' ? f.detail : f.detail.split(':')[0]}`)
  out.push(...tableOf(['Stack', 'What', 'Component', 'Items', 'Versions'], back.map(r => {
    const [variant, what, detail] = r.key.split('\t')
    return [variant, what, detail, r.items.length > 20 ? r.items.length : grouped(r.items), r.span]
  })))
  return out.join('\n').trimEnd() + '\n'
}
// Stand-ins that come in as many colors as the real thing make one row.
const FAMILY = shown => shown?.replace(COLOR, '*_') ?? '?'

/**
 * What a page of `itemReport` says of `protocols`: `{ <version, heading, row and family of items>: <how many of them> }`.
 * A page of some versions joins its rows otherwise than the page of all, but says the same of each in this.
 */
export function saidOf (page, protocols) {
  const said = new Map()
  let heading, head
  for (const line of page.split('\n')) {
    if (line.startsWith('#')) heading = line
    if (!line.startsWith('| ')) { head = line.startsWith('|--') ? head : null; continue }
    const cells = line.slice(2, -2).split(' | ')
    if (!head) { head = cells; continue }
    const at = Object.fromEntries(head.map((name, i) => [name, cells[i]]))
    const span = at.Versions ?? at.Version
    if (span === undefined) continue
    // Why a stand-in is one is asked for a whole row, and hangs on the engine in nothing. A long list of items is only a number.
    const rest = head.filter(name => !['Version', 'Versions', 'Items', 'Why'].includes(name)).map(name => `${name}: ${at[name]}`).join(', ')
    const named = [...(at.Items ?? '').matchAll(/`([^`]+)`(?: \((\d+)\))?/g)].map(([, name, many]) => many ? [name, Number(many)] : [family(name), 1])
    const items = at.Items === undefined ? [['', 1]] : at.Stack === undefined ? named : [['', Number(at.Items) || named.reduce((sum, [, many]) => sum + many, 0)]]
    for (const protocol of protocolsOf(span).filter(p => protocols.includes(p))) {
      for (const [name, many] of items) {
        const key = `${versions([protocol])}, ${heading.replace(/^#+ /, '')}, ${name && `\`${name}\`, `}${rest}`
        said.set(key, (said.get(key) ?? 0) + many)
      }
    }
  }
  return said
}
