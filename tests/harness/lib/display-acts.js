// What a game before 1.19.4 can show of a display, whatever a server sends and whatever pack it takes, and what of that we show.
//
// Those games have no display. So its words, item or block have to be drawn by an entity they do have, and that has to leave clicks alone, as a display does: what is meant for the block
// behind it would hit it otherwise. `BEARERS` has every value of those games' entities that a word, an item, a block or a turn can go into, and `NOTHING` those of the same kinds that
// draw none. A value that is in neither stops the test, so nothing they have is forgotten.
//
// `PARTS` is what a player sees of a display. A part leaves the count only where no bearer has it. Where one has some of it, or the pack can add it, that is missing until it is done.
import { entityFields, entityTypes } from './semantics.js'

/** The oldest and the newest protocol that have stand-ins for displays here. 1.8 has no pack for most of its items and is not gone through. */
export const FIRST = 107
export const LAST = 761
/** From here on a pack can give an item more models, by a number in its data (`custom_model_data`), and from here on a text more fonts, by their name. */
export const MODELS = 477
export const FONTS = 735
/** Up to the one before a stand has the light of its feet, and a flat item is far above those. */
const LIT_AT_THE_HEAD = 751

/**
 * What draws words, an item or a block, by the values it takes for it: `shows` which of them, `turns` how (`any`, about its `yaw`, to the `player`, by `itself`, or `none`), `sizes` in blocks for a
 * whole one, `clicked` if it takes clicks, and `more` for what else a player would see. `state` says that a block is shown in any of its states and not as its item.
 */
export const BEARERS = {
  'a name': { values: ['Entity.custom_name'], shows: ['text'], turns: 'player', sizes: [1] },
  'worn by a stand': { values: ['ArmorStand.head_pose'], shows: ['item', 'block'], turns: 'any', sizes: [0.625, 0.4375], models: true },
  'held by a stand': { values: ['ArmorStand.left_arm_pose', 'ArmorStand.right_arm_pose'], shows: ['item', 'block'], turns: 'any', sizes: [0.375, 0.1875], models: true },
  'a dropped item': { values: ['ItemEntity.item'], shows: ['item', 'block'], turns: 'itself', sizes: [0.5, 0.25], models: true },
  'a thrown item': { values: ['ThrowableItemProjectile.item_stack'], shows: ['item'], turns: 'player', sizes: [0.5], models: true },
  'an eye of ender': { values: ['EyeOfEnder.item_stack'], shows: ['item'], turns: 'player', sizes: [0.5], models: true, more: 'the sparks of a portal' },
  'a fireball': { values: ['Fireball.item_stack'], shows: ['item'], turns: 'player', sizes: [1.5, 0.375], models: true, more: 'its smoke', clicked: true },
  'a rocket': { values: ['FireworkRocketEntity.fireworks_item'], shows: ['item'], turns: 'player', sizes: [0.5], models: true, more: 'its sparks' },
  'a frame': { values: ['ItemFrame.item'], shows: ['item', 'block'], turns: 'none', sizes: [0.5, 0.25], models: true, clicked: true },
  'a falling block': { values: ['FallingBlockEntity.start_pos'], shows: ['block'], state: true, turns: 'none', sizes: [1], clicked: true },
  'a minecart': { values: ['AbstractMinecart.display_block', 'AbstractMinecart.display_offset', 'AbstractMinecart.custom_display'], shows: ['block'], state: true, turns: 'yaw', sizes: [0.75], clicked: true, more: 'the cart' },
  'an enderman': { values: ['EnderMan.carry_state'], shows: ['block'], state: true, turns: 'yaw', sizes: [0.5], clicked: true }
}

/** Values of the same kinds that draw no word, item or block, by what they are for. */
export const NOTHING = {
  'how it lives': ['LivingEntity.health', 'Wolf.health', 'Player.player_absorption', 'Boat.damage', 'AbstractMinecart.damage'],
  'how a stand holds what draws nothing': ['ArmorStand.body_pose', 'ArmorStand.left_leg_pose', 'ArmorStand.right_leg_pose'],
  'particles': ['AreaEffectCloud.radius', 'AreaEffectCloud.particle'],
  'the size of a mob of its own look': ['Slime.size', 'Phantom.size'],
  'what only a window shows': ['MinecartCommandBlock.command_name', 'MinecartCommandBlock.last_output'],
  'which of its own looks it has': ['MushroomCow.type', 'Painting.painting_variant'],
  'a potion, whatever it is given': ['ThrownPotion.item_stack'],
  'a parrot': ['Player.shoulder_left', 'Player.shoulder_right'],
  'where it was or goes': ['EndCrystal.beam_target', 'Shulker.attach_pos', 'LivingEntity.sleeping_pos', 'Dolphin.treasure_pos', 'Turtle.home_pos', 'Turtle.travel_pos']
}
const KINDS = ['float', 'rotations', 'item_stack', 'string', 'component', 'optional_component', 'optional_block_state', 'block_state', 'block_pos', 'optional_block_pos', 'compound_tag', 'particle', 'painting_variant', 'vector3', 'quaternion']

const valuesOf = protocol => new Map(entityTypes(protocol).flatMap(type => (entityFields(type, protocol) ?? []).map(f => [`${f.class}.${f.name}`, f.serializer])))

/** The values of `protocol`'s entities that something could go into and that nothing here says what they do. */
export function unknown (protocol) {
  const told = new Set([...Object.values(BEARERS).flatMap(b => b.values), ...Object.values(NOTHING).flat()])
  return [...valuesOf(protocol)].filter(([name, kind]) => (KINDS.includes(kind) || /size|radius|scale|display/.test(name)) && !told.has(name)).map(([name]) => name)
}

/** What of `protocol` can draw a display's `kind` (`text`, `item` or `block`) and leave clicks alone, with nothing else to see. */
export function bearers (kind, protocol) {
  const has = valuesOf(protocol)
  return Object.entries(BEARERS).filter(([, b]) => b.shows.includes(kind) && !b.clicked && !b.more && b.values.some(v => has.has(v))).map(([name, b]) => ({ name, ...b }))
}

const drawn = (kind, protocol, is) => bearers(kind, protocol).some(is)
/** Whether a stand can hold up an item turned in any way whose model the pack draws, so that there can be one for each letter, state or size. */
const models = protocol => protocol >= MODELS && drawn('item', protocol, b => b.turns === 'any' && b.models)

/**
 * What a player sees of a display, by the values of the newest game's that say it. `of` are the displays that have it, all three if it isn't there. `can(kind, protocol)` is how much of it the game can show: all of it,
 * `some` of it, or `never` any, and `why` what stands in the way of the rest. `left(kind, protocol)` is what of that isn't done, or nothing if all is.
 */
export const PARTS = [
  {
    part: 'what it shows', values: ['block_state', 'item_stack', 'item_display', 'text', 'line_width'],
    can: (kind, p) => kind !== 'block' || models(p) ? 'all' : 'some', why: 'A block is shown as its item. Nothing else that draws one leaves clicks alone.',
    left: (kind, p) => kind === 'block' && models(p) ? 'blocks that look unlike their item: lit, open, joined to others, or without an item' : null
  },
  { part: 'where it is', values: ['translation'], can: () => 'all', left: () => null },
  {
    part: 'its size', values: ['scale'],
    can: (kind, p) => kind === 'text' ? (p >= FONTS || models(p) ? 'some' : 'never') : 'some', why: 'A size is one of a stand\'s, or one that a model or a font of the pack was made in.',
    left: (kind, p) => kind === 'text' ? (p >= FONTS ? 'sizes in steps, by fonts of the pack' : null) : models(p) ? 'more than two sizes, by models of the pack' : null
  },
  {
    part: 'how it is turned', values: ['left_rotation', 'right_rotation', 'billboard_render_constraints'],
    can: (kind, p) => kind !== 'text' || models(p) ? 'all' : 'never', why: 'A name always faces the player.',
    left: (kind, p) => kind === 'text' ? (models(p) ? 'text that hangs still, by a stand for each letter' : null)
      : kind === 'block' ? 'blocks that face the player' : p < LIT_AT_THE_HEAD ? 'flat items that don\'t face the player' : null
  },
  { part: 'its light', values: ['brightness_override'], can: () => 'some', why: 'Those games light a thing by its place or as bright as can be.', left: kind => kind === 'item' ? 'flat items that face the player and shine' : null },
  {
    part: 'how it moves and grows', values: ['transformation_interpolation_start_delta_ticks', 'transformation_interpolation_duration', 'pos_rot_interpolation_duration'],
    can: () => 'some', why: 'It can go on 20 times a second and not with each picture.', left: () => 'going on in steps'
  },
  {
    part: 'riding', values: [], can: () => 'all',
    left: kind => kind === 'text' ? 'text beside or behind who carries it' : 'what is beside, behind or low on who carries it, and more than eight on one mob'
  },
  { part: 'how far it is seen', values: ['view_range'], can: () => 'all', left: () => 'being gone for who is too far away' },
  { part: 'its shadow', values: ['shadow_radius', 'shadow_strength'], can: () => 'some', why: 'Only half a block wide, under a falling block that has no look.', left: () => 'a shadow of half a block' },
  { part: 'its outline', values: ['glow_color_override'], of: ['item', 'block'], can: () => 'some', why: 'It has one of the 16 colors of a team.', left: () => 'an outline' },
  {
    part: 'the box behind it', values: ['background_color'], of: ['text'], can: (_, p) => p >= FONTS || models(p) ? 'some' : 'never', why: 'Every name has the same box.',
    left: (_, p) => p >= FONTS ? 'a box of another color, or none, by a font of the pack' : null
  },
  {
    part: 'its letters', values: ['text_opacity', 'style_flags'], of: ['text'], can: () => 'some', why: 'Every name shows through walls.',
    left: (_, p) => `lines that start or end together, by spaces${p >= FONTS ? ', and shadows and faint letters, by fonts of the pack' : ''}`
  },
  // The newest game draws no outline around a text either.
  { part: 'nothing', values: ['glow_color_override'], of: ['text'], can: () => 'all', left: () => null },
  // The game leaves out by it what is outside of the picture.
  { part: 'nothing', values: ['width', 'height'], can: () => 'all', left: () => null }
]

export const DISPLAYS = { block_display: 'block', item_display: 'item', text_display: 'text' }

/** For `protocol`, of each display what its game can't show (`never`), what it can show some of (`some`), and what is left to do (`left`, each `[part, what]`). */
export function displaysOn (protocol) {
  return new Map(Object.entries(DISPLAYS).map(([type, kind]) => {
    const parts = PARTS.filter(({ of }) => !of || of.includes(kind))
    const named = how => parts.filter(p => p.can(kind, protocol) === how).map(p => p.part)
    return [type, { never: named('never'), some: named('some'), left: parts.map(p => [p.part, p.left(kind, protocol)]).filter(([, what]) => what) }]
  }))
}

/**
 * The displays of which `protocol` shows all that its game can, each with what has left the count, as `[what, why]`. They count as the others do that are shown right.
 */
export const allTheyCan = protocol => new Map(protocol < FIRST || protocol > LAST ? [] : [...displaysOn(protocol)].filter(([, { left }]) => !left.length).map(([type, { never }]) =>
  [type, PARTS.filter(p => (!p.of || p.of.includes(DISPLAYS[type])) && p.can(DISPLAYS[type], protocol) !== 'all').map(p => [`${p.part[0].toUpperCase()}${p.part.slice(1)}${never.includes(p.part) ? '' : ', in part'}`, p.why])]))
