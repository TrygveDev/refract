// How each item an older game lacks gets its own look there.
//
// Up to 1.21.1 the stand-in item gets a number, its `custom_model_data`, on which the stand-in's own
// model picks another. From 1.21.2 a stack names its model itself (`item_model`), and from 1.21.4 the
// name is that of an item definition, which the pack can take from the newest client as it is. From 1.9
// to 1.13.2 there is only how worn an item is (worn.js).
import { places, use } from '../../tests/harness/lib/item-kinds.js'
import { clickedAs } from './clicks.js'
import { GUARD, LYING, OWN, RAISED, blocks } from './data.js'
import { HELD, SINCE, SPEARS, asOlder, bare, copy, edit, resolve, text, tint } from './files.js'
import { placed, shape, SPEAR, TRIDENT } from './shapes.js'
import { same } from './states.js'
import { held, wornModel } from './worn.js'

/** The first protocol whose stacks name their model, and the first with item definitions. */
export const NAMED = 768
export const DEFINED = 769

/** The first protocol whose game draws trims on armor: 1.19.4, whose experiment with them Refract turns on (`feature_flags` in engine/steps/s762_763). */
const TRIMS = 762
/** The materials of trims, as a game up to 1.21.3 numbers them for the picture in a slot (`trim_type`): the first is 0.1, and the last 1. */
const MATERIALS = ['quartz', 'iron', 'netherite', 'redstone', 'copper', 'gold', 'emerald', 'diamond', 'lapis', 'amethyst']

/** The first protocol (1.19.3) with iron trapdoors a pack can show as shelf mushrooms. Before it they are tripwires, whose item would put down string. */
const HUNG = 761

/** An item's `custom_model_data` is this plus its ID. */
export const NUMBERS = 14000000

// The parts of a set of armor: the slot each is worn in, as an `equippable` numbers them, and the layer it is drawn on.
const PARTS = { boots: [1, 'humanoid'], leggings: [2, 'humanoid_leggings'], chestplate: [3, 'humanoid'], helmet: [4, 'humanoid'], horse_armor: [6, 'horse_body'] }

// Items the game colors by itself, whatever model they have, up to 1.21.3 (`ItemColors`). A picture
// that has its colors already would get them twice, so those go on another item.
const COLORED = /^(vine|lily_pad|(short_|tall_)?grass|(large_)?fern|(oak|spruce|birch|jungle|acacia|dark_oak|mangrove)_leaves|leather_\w+)$/

// The item of 26.4 to send in place of the stand-in `base`, if that one's colors would be wrong.
function uncolored (base, definition, flat) {
  // Eggs come in two colors the game picks. The ghast's are nearly white.
  if (base.endsWith('_spawn_egg')) return 'ghast_spawn_egg'
  if (definition.model.tints?.[0].type === 'minecraft:grass') return 'short_grass'
  // The game colors every potion. Milk is drunk too, one to a slot.
  if (base === 'potion') return 'milk_bucket'
  return flat && COLORED.test(base) ? 'paper' : null
}

// The item of 26.4 whose use is the nearest, for one that is used another way than its stand-in. It looks nothing like the item, so only a client with the
// pack gets it. A game puts a carpet down by itself, which is gone when the server has answered. An armor stand it leaves to the server, and as many go in a slot.
// A shelf mushroom goes as the block it is there, an iron trapdoor, which the game puts down facing away from the wall it is clicked on, as the newest one does with the mushroom
// (`TrapDoorBlock.getStateForPlacement`, `ShelfMushroomBlock.getStateForPlacement`). The engine has the item say that it is an open one (`AT_THE_CLICK` in engine/steps/s777_778/items.calx), as it does with
// some plants (clicks.js).
// Of a goat horn one goes in a slot, and of armor for a horse, which does nothing by itself. Its cooldown is one of that (`RESTS_AS` in engine/steps/s777_778/clientbound.calx), so it is one that nothing else goes as.
// Of what does nothing by itself only a fungus on a stick wears out, so wolf armor goes as one up to 1.20.4, whose stacks can't say that they wear. Before 1.16 that is a carrot on one. In the hand of who rides a strider or a
// pig it would steer that (`Strider.getControllingPassenger`, `Pig.canBeControlledByRider`), so at hand it is the armor of a horse again as long as the player rides (`onAMount`).
// A spyglass goes one to a slot too, so up to 1.16.5 it is armor for a horse. The game hears from the server that the player looks through it (engine/spyglass.calx).
// A sulfur cube is let out of its bucket by a click on any block, which swings the arm (`MobBucketItem.emptyContents`, 26.4.1 jar). An empty bucket would take up water there, and every other one pours something out. A boat
// swings the arm, and leaves the rest to the server (`BoatItem.use`, 1.14.4 to 1.20.4 jars). So it does for powder snow, which a click on any block puts there (`SolidBucketItem.useOn`, 26.4.1 jar).
// From 1.17 an empty map swings the arm and leaves the sound, stack and map to the server (EmptyMapItem.use). It stacks to 64 like a wind charge. A bottle o' enchanting always glints.
const usedAs = (name, protocol) => name === 'wind_charge' && protocol >= 755 && protocol <= 765 ? 'map' :
  name.endsWith('_cushion') ? 'armor_stand' : name === 'shelf_mushroom' && protocol >= HUNG ? 'iron_trapdoor' : /^(sulfur_cube|powder_snow)_bucket$/.test(name) ? 'oak_boat' : name === 'goat_horn' ? 'golden_horse_armor' :
  name === 'spyglass' ? 'iron_horse_armor' : wearsAsStick(name, protocol) ? 'warped_fungus_on_a_stick' : clickedAs(name, protocol)

/** The last protocol whose stacks can't say that they wear out. */
const SILENT = 765
const wearsAsStick = (name, protocol) => name === 'wolf_armor' && protocol <= SILENT

// The look of an item that goes as its usual stand-in while the player rides, as `further` has those of a spear.
const onAMount = (name, protocol, model) => wearsAsStick(name, protocol) ? [[GUARD, model]] : []

/** The first protocol (1.17) with a bundle, which every newer one goes as there. */
const BUNDLES = 755
const TOOTING = 'item/tooting_goat_horn'
// A bow brings both hands up. Its front hand reaches farther than when blowing a horn, and in 1.13.1 and 1.13.2 its
// other hand lacks the quarter turn that keeps a crossbow level. Change only those third-person transforms in the pack.
function raised (files, name) {
  const horn = name === 'goat_horn'
  const file = `models/${horn ? TOOTING : 'item/crossbow'}.json`
  const s = files.newest.read(file).toString('utf8')
  const edits = files.copied(file).edits ?? []
  const which = horn
    ? /"thirdperson_(?:left|right)hand"[^}]*?"translation"\s*:\s*\[\s*[-.\d]+,\s*[-.\d]+,\s*([-.\d]+)/g
    : /"thirdperson_lefthand"[^}]*?"rotation"\s*:\s*\[\s*[-.\d]+,\s*[-.\d]+,\s*([-.\d]+)/g
  const hands = [...s.matchAll(which)]
  if (hands.length !== (horn ? 2 : 1)) throw new Error(`${name} is held differently now`)
  for (const { index, 0: full, 1: z } of hands) edits.push([index + full.length - z.length, z.length, String(Number(z) + (horn ? 1.25 : -90))])
  const model = horn ? 'blowing' : 'aiming'
  files.put(`assets/refract/models/item/${model}.json`, edit(file, edits.sort((a, b) => a[0] - b[0])))
  return `refract:item/${model}`
}

// What a goat horn and a bundle are in the player's own hands where the game has neither, as `further` has those of a spear: a shield, the one thing that such a game holds up as long as the button is down and that does nothing
// else by itself (`ShieldItem.use`, 1.9 to 1.18.2 jars). Somebody else raises a horn or a spyglass like a bow. Its pulling predicate chooses the second model only while they use it.
function heldUp (files, name, model) {
  // Up to 1.10.2 the game dyes the first layer of a shield like a banner (ItemColors). Keep the way the horn is held, too.
  const shield = look => files.protocol < 315 ? overDye(files, look.slice('item/'.length), look) : look
  if (name === 'goat_horn') {
    files.model(TOOTING)
    return [[GUARD, [shield(model), shield(TOOTING)]], [RAISED, [model, raised(files, name)]]]
  }
  if (name === 'crossbow' && files.protocol >= 401) return [[RAISED, [model, raised(files, name)]]]
  if (name === 'spyglass') {
    const parent = files.named('item/spyglass_in_hand')
    // A bow turns about the shoulder. Let the eyepiece reach the face when the player looks down too.
    const thirdperson_righthand = { rotation: [92, 0, 0], translation: [-1, files.protocol < 477 ? 3.5 : 2.75, 0.5], scale: [1, 1.25, 1] }
    files.put('assets/refract/models/item/looking.json', text({ parent, display: { thirdperson_righthand, thirdperson_lefthand: thirdperson_righthand } }))
    return [[RAISED, [model, 'refract:item/looking']]]
  }
  return /(^|_)bundle$/.test(name) && files.protocol < BUNDLES ? [[GUARD, shield(model)]] : []
}

/**
 * The leather armor a newer piece goes as in the player's own windows, dyed in the color of the piece, or undefined. The engine has the
 * same rule, and why (`own_leather` in engine/steps/s777_778/armor.calx).
 */
export function leatherFor (name, protocol) {
  const [, kind, part] = /^(copper|netherite)_(boots|leggings|chestplate|helmet)$/.exec(name) ?? []
  const is = kind === 'copper' ? protocol < TRIMS && !(part === 'boots' && protocol >= 755) : kind && protocol > 47 && protocol < 735
  return is ? `leather_${part}` : undefined
}

// The game dyes the first layer of leather armor and, through 1.10.2, a shield. The second covers the first.
function overDye (files, name, parent = 'item/generated') {
  const { textures: { layer0, ...others }, elements } = resolve(files.newest, `item/${name}`)
  if (elements || Object.keys(others).length) throw new Error(`${name} is drawn another way now`)
  files.texture(layer0)
  files.put(`assets/refract/models/item/${name}.json`, text({ parent, textures: { layer0, layer1: layer0 } }))
  return `refract:item/${name}`
}

// Whether the item definition `model` is that of a spear: it has another model in the hand than in a slot, held as spears are.
const isSpear = ({ newest }, { type, fallback }) => bare(type) === 'select' && bare(fallback.type) === 'model' && bare(newest.json(`models/${bare(fallback.model)}.json`).parent ?? '') === 'item/spear_in_hand'

// The model of a spear for a game that has one model for an item wherever it is, or null for any other item.
function spear (files, name, model) {
  if (!isSpear(files, model)) return null
  for (const [m, wanted] of [[mainModel(model).model, name], [model.fallback.model, `${name}_in_hand`]]) {
    const { layer0, ...others } = resolve(files.newest, m).textures
    if (bare(m) !== `item/${wanted}` || Object.keys(others).length) throw new Error(`${name} is drawn another way now`)
    files.texture(layer0)
  }
  files.put(`assets/${HELD.model.replace(':', '/models/')}.json`, text({ ...SPEAR, display: placed(files, SPEAR.display) }))
  return files.spearModel(name, 'held')
}

// The further looks of the spear `name` whose model for all places is `model`, as [what to add to its ID, model or models]. From 1.21.2 on the light is right in all of them.
function further (files, name, model) {
  const out = [[GUARD, [model, files.spearModel(name, 'charged')]], [OWN, files.spearModel(name, 'own')]]
  if (files.protocol >= NAMED) return out
  const lying = bare(mainModel(files.newest.json(`items/${name}.json`).model).model)
  files.model(lying)
  return [[LYING, lying], ...out]
}

// The model of a trident for a game that has one model for an item wherever it is, or null for any other item. How it is aimed goes by the names `aimed` has.
function trident (files, name, { type, fallback }) {
  if (bare(type) !== 'select' || bare(fallback.type) !== 'condition' || bare(fallback.on_true.model?.type ?? '') !== 'trident') return null
  const { all, slot } = TRIDENT.textures
  files.put('assets/refract/textures/item/trident_in_hand.png', copy(`textures/${all}.png`))
  files.texture(slot)
  const put = (model, what) => files.put(`assets/${model.replace(':', '/models/')}.json`, text(what))
  const model = `refract:item/${name}`
  const as = { textures: { all: 'refract:item/trident_in_hand', slot, particle: slot }, display: placed(files, TRIDENT.display) }
  for (const [end, elements] of [['', TRIDENT.elements], ['_held', TRIDENT.held]]) put(model + end, { ...as, elements })
  for (const [end, like] of [['_charged', '_held'], ['_own', '']]) put(model + end, { parent: model + like, display: TRIDENT[end.slice(1)] })
  return model
}

// The further looks of the trident `name`, as `further` has those of a spear.
function aimed (files, name, model) {
  files.model(`item/${name}`)
  return [[LYING, `item/${name}`], [GUARD, [`${model}_held`, `${model}_charged`]], [OWN, `${model}_own`]]
}

/**
 * The model of a block that keeps its own colors on the stand-in `base`: where the game would color it by
 * that one, it gets a copy the game leaves alone. A color of the item's own is put on its picture.
 */
function kept (files, name, base, model, definition) {
  const colored = resolve(files.newest, model).elements?.some(e => Object.values(e.faces).some(f => f.tintindex !== undefined))
  if (!COLORED.test(base) || !colored) return model
  const own = definition.model.tints?.[0]
  if (!own) return files.untinted(model)
  if (own.type !== 'minecraft:constant') throw new Error(`${name} has the color ${own.type} on ${base}`)
  return inColor(files, name, model, own.value)
}

// `model` with its one picture in the color `value`, for an item the game doesn't color.
function inColor (files, name, model, value) {
  const { parent, textures } = files.newest.json(`models/${bare(model)}.json`)
  const [key, picture] = Object.entries(textures)[0]
  files.put(`assets/refract/textures/item/${name}.png`, tint(`textures/${bare(picture)}.png`, value & 0xFFFFFF))
  files.put(`assets/refract/models/item/${name}.json`, text({ parent: resolve(files.newest, model).elements ? files.untinted(parent) : parent, textures: { [key]: `refract:item/${name}` } }))
  return `refract:item/${name}`
}

/**
 * How item `name` looks when worn, for a stack that says so itself: `[slot, equipment asset]`, or nothing. The asset gets
 * its place in the pack. From 1.19.4 to 1.21.1 copper armor is iron armor with a trim (engine/textures/trims.calx), and a horse's has none.
 */
function worn (files, name) {
  const [, asset, part] = /^(\w+?)_(boots|leggings|chestplate|helmet|horse_armor)$/.exec(name) ?? []
  if (!part || files.protocol < TRIMS) return
  const [slot, layer] = PARTS[part]
  if (files.protocol < NAMED) {
    if (part === 'horse_armor') return
    files.trims(asset)
    return [slot, `minecraft:${asset}`]
  }
  const id = files.equipment(asset, layer)
  return id && [slot, id]
}

// What an item looks like in a slot with a trim of each material: [[model, what of the stack it goes by]].
function withTrims (files, { type, property, cases }) {
  if (files.protocol < TRIMS || bare(type) !== 'select' || bare(property) !== 'trim_material') return []
  return MATERIALS.map((material, i) => {
    const { model } = cases.find(c => bare(c.when) === material).model
    files.model(model)
    return [model, { trim_type: (i + 1) / 10 }]
  })
}

/** The one model of an item definition that shows best what the item is. */
export function mainModel (model) {
  switch (bare(model.type)) {
    case 'model': return model
    case 'condition': return mainModel(model.on_false)
    case 'select': return mainModel(shown(model))
    case 'range_dispatch': return mainModel(model.fallback ?? model.entries[0].model)
    default: throw new Error(`no single model shows an item that is ${model.type}`)
  }
}

// What an item looks like in the inventory where that depends on where it is seen.
function shown (select) {
  const inventory = select.cases.find(c => [c.when].flat().includes('gui'))
  return inventory && bare(inventory.model.type) === 'model' ? inventory.model : select.fallback
}

/**
 * Gives the items `missing` ([{ name, id, base }]) their look, puts what that takes in `files`, and
 * returns what the engine must know: [{ id, name, as, worn, key }], the items with a look, the item of 26.4 one
 * goes as where that isn't its usual stand-in, what `worn` says, and what the pack calls the look if not by the item's name. `named` gives the client's name for an
 * item of 26.4. `more` has further numbers for some of the client's items: name to [[number, model]], and `last` adds some once all others are there.
 */
export function dressItems (files, missing, named, more = new Map(), last = () => {}) {
  const { newest, client, protocol } = files
  const out = []
  const numbers = new Map()
  const number = (as, id, look, more) => numbers.set(as, [...numbers.get(as) ?? [], [NUMBERS + id, look, more]])
  for (const { name, id, base } of missing) {
    const definition = newest.json(`items/${name}.json`)
    const nearest = usedAs(name, protocol)
    if (protocol >= DEFINED) {
      define(files, name, definition)
      out.push({ id, name, ...(nearest && { as: nearest }), worn: worn(files, name) })
      continue
    }
    const leather = leatherFor(name, protocol)
    const long = spear(files, name, definition.model)
    let model = leather ? overDye(files, name) : long ?? shape(files, name, definition.model)
    if (!model) model = kept(files, name, base, mainModel(definition.model).model, definition)
    files.model(model)
    const flat = !model.startsWith('refract:') && !resolve(newest, model).elements
    const other = leather ?? nearest ?? uncolored(base, definition, flat)
    const shownAs = other ? named(other) : base
    out.push({ id, name, ...(other && { as: other }), worn: worn(files, name) })
    const trims = withTrims(files, definition.model)
    const held = heldUp(files, name, model)
    const spares = long ? further(files, name, model) : [...onAMount(name, protocol, model), ...held]
    if (protocol >= NAMED) {
      const own = `models/item/${name}.json`
      const [[, [, up]] = [0, []], [, pointed] = []] = spares
      if (up) {
        const key = `${name}_own`
        out.push({ id: id + GUARD, name, as: 'shield' }, { id: id + OWN, name, key })
        files.put(`assets/minecraft/models/item/${key}.json`, text({ parent: pointed }))
      }
      if (bare(model) !== `item/${name}`) files.put(`assets/minecraft/${own}`, text({ parent: model, ...up && { overrides: [{ predicate: { blocking: 1 }, model: up }] } }))
      else if (trims.length) files.files.set(`assets/minecraft/${own}`, withOverrides(newest, own, trims.map(([model, predicate]) => ({ predicate, model }))))
      continue
    }
    const shows = [[shownAs, model], ...trims.map(([look, more]) => [shownAs, look, more])]
    for (const [add, look] of spares) {
      const as = add === RAISED ? 'bow' : add !== GUARD ? other : long || held.length ? 'shield' : null
      out.push({ id: id + add, name, ...(as && { as }) })
      number(as ? named(as) : base, id + add, look)
    }
    // Copper armor is shown by a trim (`trims` in files.js). A piece that has one of a data pack's goes as leather, as before there were trims.
    const trimmed = protocol >= TRIMS && leatherFor(name, TRIMS - 1)
    if (trimmed) shows.push([named(trimmed), overDye(files, name)])
    for (const [as, look, more] of shows) number(as, id, look, more)
  }
  for (const [base, list] of more) numbers.set(base, [...numbers.get(base) ?? [], ...list])
  last(numbers)
  for (const [base, list] of numbers) {
    files.files.set(`assets/minecraft/models/item/${base}.json`, withNumbers(files, base, list.sort((a, b) => a[0] - b[0])))
  }
  return out
}

// From 1.21.4: the newest client's own definition, or one of ours for what the game has no code for.
function define (files, name, { model }) {
  const own = known(files, model) ? null : shape(files, name, model)
  if (own) files.put(`assets/minecraft/items/${name}.json`, text({ model: { type: 'minecraft:model', model: own } }))
  else if (files.protocol < SPEARS && isSpear(files, model)) files.spearDefinition(name)
  else files.definition(name)
}

// What an item goes as from 1.9 to 1.13.2 that doesn't wear out: a sword does nothing on a right click
// there, and tells the server of each. The others dig, till, or are put on.
const CARRIER = 'stone_sword'

// What stacks go as, a share of them as each. They need a number for each of some 330 items, and a stone sword lasts 131 uses. A game goes through
// all the looks of an item each time it draws one, so they aren't all on the same.
const STACKS = ['diamond_sword', 'iron_sword']

// The same for the items of `restsFor`. In the hand they are their stand-in, so anything that lasts long will do.
const SHARES = ['diamond_pickaxe', 'diamond_axe', 'diamond_shovel', 'diamond_hoe']

// The grass of an item: `GrassColor.getDefaultColor`, of the temperature 0.5 and the downfall 1 its definitions name.
const GRASS = 0x7CBD6B

// Whether something can stand on the block of that name.
const solid = name => blocks.get(name)?.boundingBox === 'block'

// Why an item is its stand-in in the player's own hand from 1.9 to 1.13.2: that one does there what it does, and a sword
// can't. Everywhere else it is itself. The first are those that stack. `base` is the stand-in, both are named as in 26.4.
// A block that goes as a sword is there when the server has answered. Who bridges a gap steps on it before that and falls, so
// what can be stood on is a block in the hand. A torch, a flower or a sign can wait for the answer.
const RESTS = {
  block: (name, base) => places(name) && places(base) && solid(name),
  food: name => ['eat', 'drink'].includes(use(name)),
  rest: name => name === 'wind_charge',
  // The game draws what is on it, held in front of the player. In a frame it does too, so there it is its stand-in as well (`EntityMetadata` in engine/steps/s777_778/clientbound.calx).
  map: (name, base) => base === 'filled_map'
}
const RESTS_ALONE = {
  stew: name => name.endsWith('_stew'),
  // The game takes a click with a bed for its own, and so doesn't go on to the other hand (`ItemBed.onItemUse`, 1.9.4 and 1.11.2 jars).
  bed: name => name.endsWith('_bed')
}

/** Which of these an item of 26.4 is where `base` is its stand-in, or undefined if it is itself in the hand too. */
export const restsFor = ({ name, base }, items) =>
  Object.entries(items.get(name).stackSize > 1 ? RESTS : RESTS_ALONE).find(([, is]) => is(name, base))?.[0]

// Why an item is its stand-in everywhere, though it could have a look: the game shows more of that one than a picture.
const STAYS = {
  // What is in it, when the player points at it.
  box: base => base.endsWith('shulker_box')
}

/** Which of these an item of 26.4 is where `base` is its stand-in, or undefined if it gets a look. */
export const staysFor = ({ base }) => Object.entries(STAYS).find(([, is]) => is(base))?.[0]

// What the newest game draws such an item with, and what an older one draws its stand-in with. The box the game had first was the purple one, and when the dyed one got a color of its own in 1.13, the first kept its pictures.
const DRAWN = {
  shulker_box: [['entity/shulker/shulker', 'entity/shulker/shulker_purple'], ['block/shulker_box', 'blocks/shulker_top_purple']]
}

/** Whether an item that stays its stand-in looks like itself even so, as the client has the newest game's very pictures for that one. */
export const looksRight = ({ newest, client }, item) => Boolean(staysFor(item) && DRAWN[item.name]) &&
  DRAWN[item.name].every(([now, own]) => client.has(`textures/${own}.png`) && same(newest.read(`textures/${now}.png`), client.read(`textures/${own}.png`)))

/**
 * The same for 1.9 to 1.13.2, for the items `missing` ([{ name, id, base }], `base` an item of 26.4)
 * that `staysFor` has nothing on. `uses` gives how often the client lets an item of 26.4 be used, 0 if it doesn't wear
 * out. Returns { looks: [{ id, name, as, look, uses, carried, rests }], bases: [{ id, name, uses, looks, worn, models }] }: what each
 * goes as, its number there, how long it lasts itself, whether the two have nothing in common, whether it is its stand-in
 * in the hand, and what the numbers of each base are, with the model of each.
 */
export function dressWorn (files, missing, named, uses, items) {
  const { newest } = files
  const groups = new Map()
  const all = missing.filter(i => !staysFor(i))
  const resting = all.filter(i => restsFor(i, items))
  const stacks = all.filter(i => !resting.includes(i) && !leatherFor(i.name, files.protocol) && items.get(i.name).stackSize > 1)
  // The one of `kinds` that `item` goes as, or undefined if it isn't in `list`.
  const share = (kinds, list, item) => kinds[Math.floor(list.indexOf(item) * kinds.length / list.length)]
  for (const item of all) {
    const { name, id, base } = item
    const { maxDurability = 0 } = items.get(name)
    const { model } = newest.json(`items/${name}.json`)
    const [long, pronged] = [spear(files, name, model), trident(files, name, model)]
    // A golden sword has only 32 uses. A diamond sword has room for all seven spears and the trident, up and down.
    // Nothing else borrows the golden sword, so a horn's cooldown leaves the shield and the other looks alone.
    const as = long || pronged ? 'diamond_sword' : name === 'goat_horn' ? 'golden_sword' : leatherFor(name, files.protocol) ?? share(SHARES, resting, item) ?? share(STACKS, stacks, item) ?? (maxDurability && uses(base) ? base : CARRIER)
    const picture = leatherFor(name, files.protocol) ? overDye(files, name) : dyed(files, name, model) ?? long ?? pronged ?? shape(files, name, model) ?? painted(files, name, mainModel(model))
    // Up to 1.12.2 `stone_stairs` is cobblestone, and `pumpkin` has a face.
    const look = picture.startsWith('refract:') ? picture : bare(files.named(picture))
    const own = { id, name, as, look, uses: maxDurability, carried: as !== base, rests: resting.includes(item) }
    const other = long ? further(files, name, long) : pronged ? aimed(files, name, pronged) : heldUp(files, name, look)
    const more = other.map(([add, look]) => {
      const hand = add === RAISED ? 'bow' : add === GUARD ? 'shield' : null
      const uses = add === OWN || (long && add === GUARD) ? maxDurability : 0
      return { ...own, id: id + add, uses, look, ...hand && { as: hand, carried: true } }
    })
    for (const one of [own, ...more]) {
      if (!groups.has(one.as)) groups.set(one.as, [])
      groups.get(one.as).push(one)
    }
  }
  const looks = []
  const bases = []
  for (const [as, group] of groups) {
    // Those that wear out come first.
    group.sort((a, b) => (b.uses > 0) - (a.uses > 0) || a.id - b.id)
    const worn = group.filter(i => i.uses).length
    const models = group.map(i => i.look)
    files.files.set(`assets/minecraft/models/item/${named(as)}.json`, wornModel(files, named(as), uses(as), models, worn))
    looks.push(...group.map((i, n) => ({ ...i, look: n + 1 })))
    bases.push({ id: items.get(as).id, name: as, uses: uses(as), looks: group.length, worn, models })
  }
  return { looks, bases: bases.sort((a, b) => a.id - b.id) }
}

// A model of an item that is dyed, in the color it has undyed: these games only color leather armor.
function dyed (files, name, { type, model, tints }) {
  if (bare(type) !== 'model' || bare(tints?.[0].type ?? '') !== 'dye') return null
  const { textures: { layer0, ...others }, elements } = resolve(files.newest, model)
  if (elements || tints.length > 1) throw new Error(`${name} is dyed another way now`)
  for (const t of Object.values(others)) files.texture(t)
  files.put(`assets/refract/textures/item/${name}.png`, tint(`textures/${layer0}.png`, tints[0].default & 0xFFFFFF))
  files.put(`assets/refract/models/item/${name}.json`, text({ parent: 'item/generated', textures: { layer0: `refract:item/${name}`, ...others } }))
  return `refract:item/${name}`
}

// A model of an item the newest game colors by itself, in that color.
function painted (files, name, { model, tints }) {
  if (!tints) return model
  const [{ type, value, temperature, downfall }, ...others] = tints
  const grass = bare(type) === 'grass' && temperature === 0.5 && downfall === 1
  if (others.length || !(grass || bare(type) === 'constant')) throw new Error(`${name} is colored another way now`)
  return inColor(files, name, model, grass ? GRASS : value)
}

// Whether the client can draw all of an item definition.
function known ({ protocol }, model) {
  const s = JSON.stringify(model)
  return !(protocol < 773 && s.includes('"minecraft:copper_golem_statue"')) && !(protocol < 775 && s.includes('"transformation"'))
}

// The newest client's `file` of a model with these.
const withOverrides = (newest, file, overrides) => edit(file, [[newest.read(file).toString('utf8').lastIndexOf('}'), 0, `,"overrides":${JSON.stringify(overrides)}`]])

/**
 * The model of item `base` as the client has it, with another for each [number, model, what else it goes by] of `list`.
 * The first files of the pack that take the place of the client's own: all of theirs must stay.
 */
function withNumbers ({ newest, client }, base, list) {
  const file = `models/item/${base}.json`
  const ours = [...list, [list.at(-1)[0] + 1, `item/${base}`]].flatMap(([n, look, by]) => held(look, base).map(([model, more]) => ({ predicate: { custom_model_data: n, ...by, ...more }, model })))
  const own = client.json(file)
  const overrides = [...theirs(base, own.overrides ?? []), ...ours]
  // The newest client mostly still has the file, but for the overrides.
  if (newest.has(file) && JSON.stringify(settled(newest.json(file))) === JSON.stringify(settled(own))) {
    return withOverrides(newest, file, overrides)
  }
  const { parent, textures, overrides: _, ...more } = own
  if (base === 'chest') {
    const kept = 'models/item/template_chest.json'
    const s = newest.read(kept).toString('utf8')
    if (JSON.stringify(newest.json(kept).display) !== JSON.stringify(own.display)) throw new Error('chests are held another way now')
    const head = { parent, textures, overrides }
    return edit(kept, [[s.indexOf('{'), 1, `${JSON.stringify(head).slice(0, -1)},`]])
  }
  if (Object.keys(more).length) return asOlder(newest, file, own, overrides)
  return text({ parent, textures, overrides })
}

const settled = ({ overrides, parent, textures = {}, ...more }) => ({ parent: parent && bare(parent), textures: Object.fromEntries(Object.entries(textures).map(([k, v]) => [k, bare(v.sprite ?? v)])), ...more })

// The overrides the client's own model has, written out by their rule, and checked to be just those.
function theirs (base, wanted) {
  if (!wanted.length) return []
  let made
  if (base === 'compass') {
    const at = i => i === 0 ? 0 : (2 * i - 1) / 64
    const frame = i => `item/compass${(16 + i) % 32 === 16 ? '' : `_${String((16 + i) % 32).padStart(2, '0')}`}`
    made = Array.from({ length: 33 }, (_, i) => ({ predicate: { angle: at(i) }, model: frame(i) }))
  } else if (base === 'bow') {
    made = [0, 0.65, 0.9].map((pull, i) => ({ predicate: { pulling: 1, ...pull && { pull } }, model: `item/bow_pulling_${i}` }))
  } else if (base === 'shield') {
    made = [{ predicate: { blocking: 1 }, model: 'item/shield_blocking' }]
  } else if (base === 'bundle') {
    made = [{ predicate: { filled: 1e-7 }, model: 'item/bundle_filled' }]
  } else {
    const own = base.split('_')[0]
    made = MATERIALS.map((m, i) => ({ predicate: { trim_type: (i + 1) / 10 }, model: `item/${base}_${m}${m === own ? '_darker' : ''}_trim` }))
  }
  const plainly = l => JSON.stringify(l.map(o => [bare(o.model), o.predicate]))
  if (plainly(made) !== plainly(wanted)) throw new Error(`the overrides of ${base} are others than its rule gives:\n${plainly(wanted)}\n${plainly(made)}`)
  return made
}
