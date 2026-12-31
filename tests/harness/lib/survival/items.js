// What a client shows for a stack, in its own registry and its own format for names and lore.
import { createRequire } from 'node:module'
import minecraftData from 'minecraft-data'
import { targetData } from '../registry-audit.js'
import { itemIndex, itemProblem } from '../accuracy.js'
import { loadVersion } from '../versions.js'
import { component, looks, plainText } from './text.js'
import { load } from '../../../../tools/registries/lists.mjs'

const nbt = createRequire(import.meta.url)('prismarine-nbt')
const registries = new Map()

export function itemRegistry (protocol) {
  if (!registries.has(protocol)) {
    const rows = targetData(loadVersion(protocol)).itemRows
    registries.set(protocol, { ...itemIndex(protocol, rows), rows: new Map(rows.map(r => [r.id, r])) })
  }
  return registries.get(protocol)
}

/** Whether the client's registry has the server item under its own name. */
export function isNative (protocol, name) {
  return itemRegistry(protocol).names.has(name)
}

// `LOOK_NOTE` in engine/types/substitute.calx: the wear times 16, and what was put on the stack.
const WORN_NOTE = 'Refract|worn'

const simple = tag => tag == null ? tag : (tag.type && 'value' in tag ? nbt.simplify(tag) : tag)

/** Whether a wire stack is empty, in any version's form. */
export function isEmpty (raw) {
  if (!raw || raw.present === false) return true
  const id = raw.itemId ?? raw.blockId
  return id == null || id === -1 || raw.itemCount === 0 || (id === 0 && raw.itemCount == null)
}

/**
 * Whether a click can say what these stacks are. Mojang's client sends a checksum for each component since 1.21.5, and the bots
 * know only that of `custom_data`. Up to 26.3 Refract sees to it (`types.hashed`). From 26.4 on the server compares them, and what it sends for a
 * wrong one can come after the stack was put down, so with one of these a bot asks for the whole window (no server has state -1).
 */
export const tellable = (protocol, stacks) => protocol < 778 || stacks.every(s => isEmpty(s) || !(s.components?.length || s.removeComponents?.length))

/**
 * A wire stack as the client reads it: `{ id, name, count, damage, customName, itemName, lore, badText }`.
 * `itemName` is the component 1.20.5 added: shown where there is no custom name, and not in italics.
 * `badText` lists names or lore in a format this version does not use, such as JSON shown as
 * plain text before 1.13. `real` is the wear Refract noted on a stack its pack gives a look by wear,
 * where `damage` is only near it.
 */
export function clientStack (protocol, raw) {
  if (isEmpty(raw)) return null
  const id = raw.itemId ?? raw.blockId
  const registry = itemRegistry(protocol)
  let name = registry.items.get(id) ?? null
  const variants = registry.rows.get(id)?.maxDurability == null
  if (protocol < 393 && variants) name = (minecraftData.legacy.pc.items[`${id}:${raw.itemDamage ?? 0}`] ?? name)?.replace(/^minecraft:/, '')
  const out = { id, name, count: raw.itemCount, damage: 0, customName: null, itemName: null, lore: [], badText: [] }
  if (protocol < 393) {
    if (variants) out.variant = raw.itemDamage ?? 0
    else out.damage = raw.itemDamage ?? 0
  }

  let title, lore
  if (protocol >= 766) {
    const patch = new Map((raw.components ?? []).map(c => [String(c.type).replace(/^minecraft:/, ''), c.data]))
    title = patch.get('custom_name')
    lore = patch.get('lore')
    out.damage = Number(patch.get('damage') ?? 0)
    if (title != null) out.customName = plainText(component(title))
    if (patch.has('item_name')) out.itemName = plainText(component(patch.get('item_name')))
    if (lore != null) out.lore = (Array.isArray(lore) ? lore : lore.lines ?? []).map(l => plainText(component(l)))
    return out
  }
  const tag = simple(raw.nbtData) ?? {}
  if (protocol >= 393) out.damage = tag.Damage ?? 0
  if (tag[WORN_NOTE] != null) out.real = tag[WORN_NOTE] >> 4
  title = tag.display?.Name
  lore = tag.display?.Lore ?? []
  const read = (value, json, what) => {
    const parsed = component(value)
    if (json && parsed === value) out.badText.push(`${what} is not JSON: ${value}`)
    if (!json && parsed !== value) out.badText.push(`${what} is JSON, which this version shows as it is: ${value}`)
    return plainText(json ? parsed : value)
  }
  if (title != null) out.customName = read(title, protocol >= 393, 'name')
  out.lore = lore.map((l, i) => read(l, protocol >= 477, `lore ${i + 1}`))
  return out
}

// `MODEL_BASE` and `LYING` in engine/textures/looks.calx.
const MODELS = 14000000
const LOOKS = 10000

/**
 * What a player sees a stack as, by name. With the pack a goat horn is a shield in the hotbar and horse armor in a chest up to 1.18.2, with the same picture on both.
 * So two stacks with the same model of the pack are the same, whatever they are on.
 */
export function lookOf (protocol, raw) {
  const { name, id } = clientStack(protocol, raw)
  const model = protocol < 766 ? simple(raw.nbtData)?.CustomModelData - MODELS : NaN
  return model >= 0 && model < 4 * LOOKS ? `with look ${model % LOOKS}` : name ?? `${id}`
}

/** What a player sees of a stack: how many, and of what. */
export function seenAs (protocol, raw) {
  const stack = clientStack(protocol, raw)
  return stack ? `${stack.count} ${lookOf(protocol, raw)}` : 'nothing'
}

// What every client draws before a name of the stack's own and before a line of lore.
const SLANTED = { italic: true }
const LORE = { color: 'dark_purple', italic: true }

/** What the client draws a stack's name and lore from: letters with codes, or components. */
export function written (protocol, raw) {
  if (protocol >= 766) {
    const patch = new Map((raw.components ?? []).map(c => [String(c.type).replace(/^minecraft:/, ''), c.data]))
    const lore = patch.get('lore') ?? []
    return { name: component(patch.get('custom_name')), lore: (Array.isArray(lore) ? lore : lore.lines ?? []).map(component) }
  }
  const display = simple(raw.nbtData)?.display ?? {}
  return { name: protocol >= 393 ? component(display.Name) : display.Name, lore: (display.Lore ?? []).map(line => protocol >= 477 ? component(line) : line) }
}

/**
 * The color of a stack's own name, `plain` if it says none, or null without a name. The client colors a plain name by how
 * rare the item it was sent is, which from 1.20.5 on the stack may say itself.
 */
export function nameLook (protocol, raw) {
  const { name } = written(protocol, raw)
  const given = name ?? component((raw?.components ?? []).find(c => /^(minecraft:)?item_name$/.test(c.type))?.data)
  if (given == null) return null
  return looks(given)[0].look
}

// Where the name and the lore look otherwise than the server's, whose words they have.
function lookProblems (protocol, server, raw, text, enchanted, told) {
  const above = enchanted + told
  const [theirs, ours] = [written(protocol, raw), { name: text.customName ? server.components['minecraft:custom_name'] : null, lore: text.lore.length ? server.components['minecraft:lore'] : [] }]
  const out = []
  const compare = (what, want, got, base) => {
    const [a, b] = [JSON.stringify(looks(want, base, protocol < 735)), JSON.stringify(looks(got, base))]
    if (a !== b) out.push(`the ${what} should look like ${a}, and is ${b}`)
  }
  if (ours.name != null) compare('name', ours.name, theirs.name, SLANTED)
  ours.lore.forEach((line, i) => compare(`lore ${i + 1}`, line, theirs.lore[above + i], LORE))
  for (const line of theirs.lore.slice(told, above)) {
    const seen = [...new Set(looks(line, LORE).map(l => l.look))].join(', ')
    if (seen !== (/curse/i.test(plainText(line)) ? 'red' : 'gray')) out.push(`the line ${JSON.stringify(plainText(line))} of an enchantment is ${seen}`)
  }
  return out
}

const ENCHANTMENTS = load('enchantment')
const ONE_LEVEL = 'aqua_affinity binding_curse channeling flame infinity mending multishot silk_touch vanishing_curse'.split(' ')
const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const bare = name => name.replace(/^minecraft:/, '')
const title = name => bare(name).split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ').replace(/^(Binding|Vanishing) Curse$/, 'Curse of $1')

// Whether a game has an enchantment. From 1.21 on it has those the server names.
function knows (protocol, name) {
  if (protocol >= 767) return true
  const { list } = ENCHANTMENTS.get(protocol)
  return name.startsWith('minecraft:') && (list.includes(bare(name)) || (name === 'minecraft:sweeping_edge' && list.includes('sweeping')))
}

/**
 * The game's own enchantments on a server stack that the client's game lacks, as the lines Refract puts above the lore,
 * and whether the stack has to say by itself that it shines, as none of those on it is known.
 */
export function unseen (protocol, server) {
  const c = server.components
  const on = (key, hidden) => Object.entries(c[key]?.levels ?? c[key] ?? {}).filter(([name]) => !hidden || !knows(protocol, name))
  const line = ([name, level]) => title(name) + (Number(level) === 1 && ONE_LEVEL.includes(bare(name)) ? '' : ` ${NUMERALS[level] ?? level}`)
  const all = on('minecraft:enchantments', false)
  return {
    lines: ['minecraft:stored_enchantments', 'minecraft:enchantments'].flatMap(key => on(key, true).map(line).sort()),
    shines: all.length > 0 && all.every(([name]) => !knows(protocol, name)) && c['minecraft:enchantment_glint_override'] == null
  }
}

/** Whether a client draws the glint on a stack whose enchantments it doesn't know. */
export function glints (protocol, raw) {
  if (protocol >= 766) return (raw.components ?? []).some(c => /^(minecraft:)?enchantment_glint_override$/.test(c.type) && c.data === true)
  const tag = simple(raw.nbtData) ?? {}
  // 1.8 draws it for an empty list as well.
  return protocol >= 393 ? tag.Enchantments?.length > 0 : protocol === 47 ? tag.ench != null : tag.ench?.length > 0
}

/** The words of a line where the client looks up what an enchantment and its level are called. */
export const spoken = line => line.replace(/<enchantment\.minecraft\.(\w+)>/g, (_, name) => title(name)).replace(/<enchantment\.level\.(\d+)>/g, (_, n) => NUMERALS[n] ?? n)

/** The names and lore a server stack asks for. A game that writes what the server hides goes without it: the lore up to 1.21.4, the name up to 1.20.4. */
export function serverText (stack, protocol = Infinity) {
  const c = stack.components
  const { hide_tooltip: all, hidden_components: parts = [] } = c['minecraft:tooltip_display'] ?? {}
  if (all && protocol < 766) return { customName: '', lore: [] }
  if (parts.includes('minecraft:lore') && protocol < 770) return { ...serverText(stack), lore: [] }
  return {
    customName: c['minecraft:custom_name'] == null ? null : plainText(c['minecraft:custom_name']),
    lore: (c['minecraft:lore'] ?? []).map(plainText)
  }
}

// The first protocol that has what a potion is or does, for those younger than 1.8.
const BREWS = [[107, /^(luck|unluck|glowing|levitation)$/], [393, /^((long_|strong_)?turtle_master|strong_slowness|(long_)?slow_falling|conduit_power|dolphins_grace)$/],
  [477, /^(bad_omen|hero_of_the_village)$/], [759, /^darkness$/], [766, /^(wind_charged|weaving|oozing|infested|trial_omen|raid_omen)$/],
  [774, /^breath_of_the_nautilus$/], [778, /^(long_)?freezing$/]]

/** Whether the client's game lacks a potion or an effect of a server stack. Refract writes above the lore then what it does, and what it is called where that is its name. */
export function brewed (protocol, server) {
  const all = server.components['minecraft:potion_contents']
  if (all == null) return false
  const names = [typeof all === 'string' ? all : all.potion, ...(all.custom_effects ?? []).map(e => e.id)].filter(Boolean).map(bare)
  return BREWS.some(([since, which]) => protocol < since && names.some(name => which.test(name)))
}

// The first protocols whose game looks into a box and into a bundle. Refract writes above the lore of an older one what is in it.
const LOOKS_INTO = { 'minecraft:container': 315, 'minecraft:bundle_contents': 755 }

/** Whether a server stack has its tooltip say nothing of `part`, or nothing at all. */
function hides (server, part) {
  const { hide_tooltip: all, hidden_components: parts = [] } = server.components['minecraft:tooltip_display'] ?? {}
  return Boolean(all) || parts.includes(part)
}

/** The numbers that the lines about what is in a server stack have to say, one for each stack in it, or null where the game needs none. */
export function packed (protocol, server) {
  const c = server.components
  const key = Object.keys(LOOKS_INTO).find(k => protocol < LOOKS_INTO[k] && c[k]?.length)
  if (!key || hides(server, key)) return null
  return c[key].map(entry => Number((entry.item ?? entry).count ?? 1))
}

/** Takes the lines about what is in a stack off its lore, up to five and one that counts the others, and says what is wrong with them. */
function unpacked (counts, lore) {
  const told = []
  const keys = []
  while (told.length < 5 && /^\d+ x \S/.test(lore[0] ?? '')) {
    // Up to 1.13.2 a game shows lore as it stands, and a key to translate is no name there.
    if (/^\d+ x (?:tile|item|block|entity|potion)\.\S+$/.test(lore[0])) keys.push(lore[0])
    told.push(Number.parseInt(lore.shift(), 10))
  }
  // Read as a translation, the last line keeps its number to itself.
  const more = /^(?:and (\d+) more|<container\.shulkerBox\.more>)/.exec(lore[0] ?? '')
  if (more) lore.shift()
  const others = more ? Number(more[1] ?? counts.length - told.length) : 0
  const right = told.length >= Math.min(4, counts.length) && told.every((n, i) => n === counts[i]) && told.length + others === counts.length
  return { lines: told.length + (more ? 1 : 0), problems: [...keys.map(line => `a line about what is in it has no name, only a key: ${line}`), ...right ? [] : [`${counts.length} stacks are in it, ${counts.slice(0, 5)} of the first, and its lines say ${told}${others ? ` and ${others} more` : ''}`]] }
}

export const describe = s => s ? `${s.count} ${s.name}${s.variant ? `:${s.variant}` : ''}${s.customName ?? s.itemName ? ` "${s.customName ?? s.itemName}"` : ''}` : 'nothing'

// The mace of 1.20.5 and 1.20.6 hits otherwise than today's, so its stack says today's numbers itself, as lines (`numbers.calx`), unless
// its tooltip says nothing of them.
const MACE_OF_ITS_OWN = 766
const NUMBERS = ['', '<item.modifiers.mainhand>', ' <attribute.modifier.equals.0>', ' <attribute.modifier.equals.0>']

/**
 * How the client's stack differs from the server's, as a list of sentences; empty when it is the
 * item, count, damage, name and lore this version should show. A substitute may carry a name of
 * its own, since the engine may label it with the real item's.
 */
export function stackProblems (protocol, server, raw) {
  const client = clientStack(protocol, raw)
  if (!server && !client) return []
  if (!server || !client) return [`server has ${server ? describe({ ...server, ...serverText(server) }) : 'nothing'}, client shows ${describe(client)}`]
  const out = []
  if (client.count !== server.count) out.push(`server count ${server.count}, client count ${client.count}`)
  const wrong = itemProblem(protocol, server, { ...raw, itemCount: server.count }, itemRegistry(protocol))
  if (wrong) out.push(`server item ${server.name}: ${wrong}`)
  const damage = server.components['minecraft:damage'] ?? 0
  if (isNative(protocol, server.name)) {
    const { real = client.damage } = client
    if (damage !== real) out.push(`server damage ${damage}, client damage ${real}`)
    // The bar is 13 pixels wide, and no more than one of them may be wrong.
    const most = itemRegistry(protocol).rows.get(client.id)?.maxDurability
    if (Math.abs(client.damage - real) * 13 > most) out.push(`the wear is ${real} of ${most}, and the bar shows ${client.damage}`)
  }
  const text = serverText(server, protocol)
  const { lines, shines } = unseen(protocol, server)
  // What a potion does comes first. `newer-potions` reads what that says.
  const brew = brewed(protocol, server)
  const told = brew ? client.lore.splice(0, Math.max(0, client.lore.length - text.lore.length - lines.length)).length : 0
  if (brew && !told) out.push(`nothing says what ${server.name} does, which this version lacks`)
  const inside = packed(protocol, server)
  const { lines: listed, problems } = inside ? unpacked(inside, client.lore) : { lines: 0, problems: [] }
  out.push(...problems)
  const above = client.lore.splice(0, lines.length).map(spoken)
  if (server.name === 'mace' && protocol === MACE_OF_ITS_OWN && !hides(server, 'minecraft:attribute_modifiers')) {
    const numbers = client.lore.splice(-NUMBERS.length)
    if (numbers.join('\n') !== NUMBERS.join('\n')) out.push(`a mace should say its damage and speed of today below everything else, and says ${JSON.stringify(numbers)}`)
  }
  if ([...above].sort().join('\n') !== [...lines].sort().join('\n')) out.push(`the enchantments this version lacks should be the lines ${JSON.stringify(lines)}, and are ${JSON.stringify(above)}`)
  if (shines && !glints(protocol, raw)) out.push('the server\'s stack is enchanted, and this one has no glint')
  if (text.customName !== client.customName && (text.customName || (isNative(protocol, server.name) && !brew))) {
    out.push(`server name ${JSON.stringify(text.customName)}, client name ${JSON.stringify(client.customName)}`)
  }
  if ((text.lore.length || isNative(protocol, server.name)) && text.lore.join('\n') !== client.lore.join('\n')) {
    out.push(`server lore ${JSON.stringify(text.lore)}, client lore ${JSON.stringify(client.lore)}`)
  }
  if (!out.length && !client.badText.length) out.push(...lookProblems(protocol, server, raw, text, lines.length, told + listed))
  return out.concat(client.badText)
}
