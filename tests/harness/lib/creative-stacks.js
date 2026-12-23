// What the game of a player in creative mode puts on a stack by itself, by version: what its own list of items has, and what a
// block picked with the control key held brings along. The server keeps such a stack as it is sent, and closes the connection
// over one it can't read. Up to 1.21.3 the game does this alone. After that it asks the server for the block.
import { createRequire } from 'node:module'
import { load } from '../../../tools/registries/lists.mjs'
import { withLengths } from './item-sweep.js'
import { serializePacket } from './protocol.js'

const t = createRequire(import.meta.url)('prismarine-nbt')
const PICKED = '(+NBT)'
/** The last version that makes a picked block's stack itself. */
export const PICKS = 768

/** A block with something in it: its item, the names of its data up to 1.10.2 and from 1.11 on, and that data. */
const BLOCKS = [
  ['sign', 'Sign', 'sign', p => p >= 763 ? sided() : Object.fromEntries([1, 2, 3, 4].map(n => [`Text${n}`, t.string(n === 1 ? '{"text":"A line","color":"red"}' : p < 107 ? '""' : '{"text":""}')]))],
  ['chest', 'Chest', 'chest', () => ({ Items: empty() })],
  ['trapped_chest', 'Chest', p => p < 393 ? 'chest' : 'trapped_chest', () => ({ Items: empty() })],
  ['ender_chest', 'EnderChest', 'ender_chest', () => ({})],
  ['furnace', 'Furnace', 'furnace', () => ({ BurnTime: t.short(0), CookTime: t.short(0), CookTimeTotal: t.short(0), Items: empty() })],
  ['dispenser', 'Trap', 'dispenser', () => ({ Items: empty() })],
  ['dropper', 'Dropper', 'dropper', () => ({ Items: empty() })],
  ['hopper', 'Hopper', 'hopper', () => ({ Items: empty(), TransferCooldown: t.int(-1) })],
  ['brewing_stand', 'Cauldron', 'brewing_stand', () => ({ BrewTime: t.short(0), Fuel: t.byte(0), Items: empty() })],
  ['enchanting_table', 'EnchantTable', 'enchanting_table', () => ({})],
  ['beacon', 'Beacon', 'beacon', p => p < 764 ? { Primary: t.int(-1), Secondary: t.int(-1), Levels: t.int(0) } : { primary_effect: t.string('minecraft:speed') }],
  ['comparator', 'Comparator', 'comparator', () => ({ OutputSignal: t.int(0) })],
  ['daylight_detector', 'DLDetector', 'daylight_detector', () => ({})],
  ['jukebox', 'RecordPlayer', 'jukebox', () => ({})],
  ['noteblock', 'Music', 'noteblock', () => ({ note: t.byte(3), powered: t.byte(0) })],
  ['flower_pot', 'FlowerPot', 'flower_pot', () => ({ Item: t.string('minecraft:red_flower'), Data: t.int(2) })],
  [p => p < 393 ? 'mob_spawner' : 'spawner', 'MobSpawner', p => p < 393 ? 'mob_spawner' : 'mob_spawner', p => ({
    Delay: t.short(20), MinSpawnDelay: t.short(200), MaxSpawnDelay: t.short(800), SpawnCount: t.short(4), SpawnRange: t.short(4), MaxNearbyEntities: t.short(6), RequiredPlayerRange: t.short(16),
    ...p < 107 ? { EntityId: t.string('Pig') } : p < 757 ? { SpawnData: t.comp({ id: t.string(p < 315 ? 'Pig' : 'minecraft:pig') }) } : { SpawnData: t.comp({ entity: t.comp({ id: t.string('minecraft:pig') }) }) }
  })],
  ['command_block', 'Control', 'command_block', p => ({ Command: t.string('say hi'), SuccessCount: t.int(0), CustomName: t.string(p < 393 ? '@' : '{"text":"@"}'), TrackOutput: t.byte(1), powered: t.byte(0), auto: t.byte(0), conditionMet: t.byte(1), UpdateLastExecution: t.byte(1) })],
  ['structure_block', 'Structure', 'structure_block', () => ({ name: t.string('minecraft:house'), author: t.string('Someone'), metadata: t.string(''), posX: t.int(0), posY: t.int(1), posZ: t.int(0), sizeX: t.int(5), sizeY: t.int(5), sizeZ: t.int(5), rotation: t.string('NONE'), mirror: t.string('NONE'), mode: t.string('SAVE'), ignoreEntities: t.byte(1), powered: t.byte(0), showair: t.byte(0), showboundingbox: t.byte(1), integrity: t.float(1), seed: t.long([0, 0]) })],
  ['white_banner', 'Banner', 'banner', p => ({ Patterns: t.list(t.comp([{ Pattern: t.string('cre'), Color: t.int(p < 393 ? 1 : 14) }])) })],
  ['white_shulker_box', 'none', 'shulker_box', () => ({ Items: empty() })],
  ['red_bed', 'none', 'bed', p => p < 393 ? { color: t.int(14) } : {}],
  ['conduit', 'none', 'conduit', () => ({})],
  ...['barrel', 'smoker', 'blast_furnace'].map(n => [n, 'none', n, () => ({ Items: empty() })]),
  ['campfire', 'none', 'campfire', () => ({ Items: empty(), CookingTimes: t.intArray([0, 0, 0, 0]), CookingTotalTimes: t.intArray([0, 0, 0, 0]) })],
  ['bell', 'none', 'bell', () => ({})],
  ['lectern', 'none', 'lectern', () => ({ Page: t.int(0) })],
  ['jigsaw', 'none', 'jigsaw', () => ({ name: t.string('minecraft:empty'), target: t.string('minecraft:empty'), pool: t.string('minecraft:empty'), joint: t.string('rollable'), final_state: t.string('minecraft:air') })],
  ['bee_nest', 'none', 'beehive', p => p < 766 ? { Bees: empty() } : { bees: empty() }],
  ['sculk_sensor', 'none', 'sculk_sensor', () => ({ last_vibration_frequency: t.int(0) })],
  ['sculk_shrieker', 'none', 'sculk_shrieker', () => ({ warning_level: t.int(0) })],
  ['sculk_catalyst', 'none', 'sculk_catalyst', () => ({ cursors: empty() })],
  ['chiseled_bookshelf', 'none', 'chiseled_bookshelf', () => ({ Items: empty(), last_interacted_slot: t.int(-1) })],
  ['decorated_pot', 'none', 'decorated_pot', p => p < 766 ? { sherds: t.list(t.string(['minecraft:brick', 'minecraft:angler_pottery_sherd', 'minecraft:brick', 'minecraft:brick'])) } : {}],
  ['oak_hanging_sign', 'none', 'hanging_sign', sided],
  ['suspicious_sand', 'none', 'brushable_block', () => ({})],
  ['trial_spawner', 'none', 'trial_spawner', () => ({})],
  ['vault', 'none', 'vault', () => ({})],
  ['crafter', 'none', 'crafter', () => ({ Items: empty(), crafting_ticks_remaining: t.int(0), triggered: t.int(0), disabled_slots: t.intArray([]) })]
]
const empty = () => t.list({ type: 'end', value: [] })
function sided () {
  const side = () => t.comp({ messages: t.list(t.string(['{"text":"A line"}', '""', '""', '""'])), color: t.string('black'), has_glowing_text: t.byte(0) })
  return { front_text: side(), back_text: side(), is_waxed: t.byte(0) }
}

const lore = p => t.comp({ Lore: t.list(t.string([p < 477 ? PICKED : `"${PICKED}"`])) })
const owner = p => t.comp({
  Id: p < 735 ? t.string('069a79f4-44e9-4726-a5be-fca90e38aaf5') : t.intArray([110787060, 1156138790, -1514210135, 238594805]), Name: t.string('Notch'),
  Properties: t.comp({ textures: t.list(t.comp([{ Value: t.string(Buffer.from('{"textures":{}}').toString('base64')) }])) })
})
const EFFECTS = ['night_vision', 'long_swiftness', 'strong_healing', 'turtle_master', 'slow_falling', 'luck', 'water', 'awkward', 'infested', 'wind_charged']

/** Stacks of the game's own list, up to 1.20.4: `[item, tag, damage]`. */
function listed (p) {
  const enchant = p < 393 ? [t.short(16), t.short(70), t.short(34)] : ['sharpness', 'mending', 'unbreaking', 'soul_speed', 'binding_curse'].map(n => t.string(`minecraft:${n}`))
  const mob = p < 315 ? 'Creeper' : 'minecraft:creeper'
  return [
    ...enchant.map(id => ['enchanted_book', { StoredEnchantments: t.list(t.comp([{ id, lvl: t.short(1) }])) }]),
    ...p < 107 ? [8193, 16417, 8229].map(d => ['potion', null, d]) : ['potion', 'splash_potion', 'lingering_potion', 'tipped_arrow'].flatMap(i => EFFECTS.map(e => [i, { Potion: t.string(`minecraft:${e}`) }])),
    ...p < 393 ? [['spawn_egg', ...p < 107 ? [null, 50] : [{ EntityTag: t.comp({ id: t.string(mob) }) }]], ['skull', { SkullOwner: t.string('Notch') }, 3], ['skull', { SkullOwner: owner(p) }, 3]] : [['player_head', { SkullOwner: owner(p) }], ['player_head', { SkullOwner: t.string('Notch') }]],
    ['firework_rocket', { Fireworks: t.comp({ Flight: t.byte(2) }) }],
    ['white_banner', { BlockEntityTag: t.comp({ ...p >= 757 && { id: t.string('minecraft:banner') }, Patterns: t.list(t.comp([['mr', 9], ['bs', 8], ['cs', 7], ['bo', 8], ['ms', 15], ['hh', 8], ['mc', 8], ['bo', 15]].map(([Pattern, Color]) => ({ Pattern: t.string(Pattern), Color: t.int(Color) })))) }), HideFlags: t.int(32), display: t.comp({ Name: t.string('{"color":"gold","translate":"block.minecraft.ominous_banner"}') }) }],
    ['shield', { BlockEntityTag: t.comp({ Base: t.int(4), Patterns: t.list(t.comp([{ Pattern: t.string('ss'), Color: t.int(0) }])) }) }],
    ['suspicious_stew', p < 764 ? { Effects: t.list(t.comp([{ EffectId: p < 759 ? t.byte(19) : t.int(19), EffectDuration: t.int(220) }])) } : { effects: t.list(t.comp([{ id: t.string('minecraft:poison'), duration: t.int(220) }])) }],
    ['goat_horn', { instrument: t.string('minecraft:sing_goat_horn') }],
    ['painting', { EntityTag: t.comp({ variant: t.string('minecraft:kebab') }) }],
    ['light', { BlockStateTag: t.comp({ level: t.string('7') }) }],
    ['bee_nest', { BlockStateTag: t.comp({ honey_level: t.string('5') }), BlockEntityTag: t.comp({ Bees: empty() }) }],
    ['axolotl_bucket', { Variant: t.int(2) }]
  ]
}

// minecraft-data has another word for the name in 1.21.
const state = (name, value) => ({ name, property: name, value })

/** The same from 1.20.5 on, as components. */
function componentsOf (p) {
  const nbt = (type, tag) => ({ type, data: t.comp(tag) })
  return [
    ['painting', [nbt('entity_data', { id: t.string('minecraft:painting'), variant: t.string('minecraft:kebab') })], p < 770],
    ['light', [{ type: 'block_state', data: { properties: [state('level', '7')] } }], true],
    ['bee_nest', [{ type: 'block_state', data: { properties: [state('honey_level', '5')] } }], true]
  ].filter(c => c[2])
}

const LEGACY = { sign: 323, brewing_stand: 379, comparator: 404, flower_pot: 390, red_bed: 355, white_banner: 425, noteblock: 25, spawn_egg: 383, skull: 397, firework_rocket: 401 }

/**
 * Stacks with every value of everything on them, as a server sends them and a creative player's game sends them back:
 * `sent` are the cases of `set_slot` in this version.
 */
export function sentBack (version, sent) {
  const out = []
  for (const { at, pick, data } of sent) {
    try {
      const item = version.protocol >= 770 ? withLengths(version, data.item) : data.item
      out.push({ packet: 'set_creative_slot', at, pick, payload: serializePacket(version, 'play', 'toServer', 'set_creative_slot', { slot: 36, item }) })
    } catch (e) { out.push({ packet: 'set_creative_slot', at, pick, failed: e.message }) }
  }
  return out
}

/** `[{ at, payload }]`: a packet for each of them, as a client of this version sends it. */
export function creativeStacks (version) {
  const p = version.protocol
  const { list } = load('item').get(p) ?? {}
  if (!list) return []
  const known = new Map(list.map((name, id) => [name?.split(/[:[]/)[0], id]))
  // Before 1.13 the list goes by number and damage.
  const number = name => p >= 393 ? known.get(name) : LEGACY[name] ?? (known.has(name) ? known.get(name) : undefined)
  const out = []
  const say = (at, item) => {
    try { out.push({ packet: 'set_creative_slot', at, pick: '', payload: serializePacket(version, 'play', 'toServer', 'set_creative_slot', { slot: 36, item: p >= 770 ? withLengths(version, item) : item }) }) } catch (e) { out.push({ packet: 'set_creative_slot', at, pick: '', failed: e.message }) }
  }
  const stack = (id, tag, damage = 0) => {
    const nbtData = tag ? { type: 'compound', name: '', value: tag } : undefined
    return p >= 404 ? { present: true, itemId: id, itemCount: 1, nbtData } : { blockId: id, itemCount: 1, itemDamage: damage, nbtData }
  }
  if (p <= PICKS) {
    for (const [names, old, now, data] of BLOCKS) {
      const name = typeof names === 'function' ? names(p) : names
      const id = number(name)
      const kind = p < 315 ? old : `minecraft:${typeof now === 'function' ? now(p) : now}`
      if (id === undefined || kind === 'none') continue
      const tag = { ...data(p), id: t.string(kind), ...p < 757 && { x: t.int(8), y: t.int(64), z: t.int(-8) } }
      if (p < 766) say(`${name}, picked with what is in it`, stack(id, { BlockEntityTag: t.comp(tag), display: lore(p) }))
      else say(`${name}, picked with what is in it`, { itemCount: 1, itemId: id, addedComponentCount: 2, removedComponentCount: 0, components: [{ type: 'block_entity_data', data: t.comp(tag) }, { type: 'lore', data: [t.string(PICKED)] }], removeComponents: [] })
    }
  }
  if (p < 766) {
    for (const [name, tag, damage] of listed(p)) if (number(name) !== undefined) say(`${name} ${JSON.stringify(t.simplify(t.comp(tag ?? {})))}`, stack(number(name), tag, damage))
  } else {
    for (const [name, components] of componentsOf(p)) say(`${name} with ${components[0].type}`, { itemCount: 1, itemId: number(name), addedComponentCount: components.length, removedComponentCount: 0, components, removeComponents: [] })
  }
  return out
}
