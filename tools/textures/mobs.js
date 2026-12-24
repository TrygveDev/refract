// The mobs a pack shows as they are to a game that lacks them: which model class of the newest client has their boxes, and which of its parts move by
// themselves. The repository has these names and nothing of what the classes say. The plugin reads that on the server (engine/textures/shapes.calx),
// and makes an item model of each part (engine/textures/bones.calx), which item displays show, or in the games without them armor stands that nobody sees.
import { NUMBERED } from './coats.js'
import { itemId } from './data.js'
import { DEFINED, NAMED } from './items.js'
import { SINCE, copy, isSquare, misread, mobPart, square, text, tint } from './files.js'
import { WORN } from './version.js'
import { wornModel } from './worn.js'

/** The first protocol with displays: 1.19.4. */
export const DISPLAYS = 762
// The first (1.15) that draws an item on a head from the front only.
const CULLS = 573
const LIT_BY_BOX = 751

/** The first number of a mob's model. Below are those of items and coats. */
export const MOB_NUMBERS = 14200000

/** What shows them: the only item without a use for which every game mixes a color into a model, which a hurt mob needs. */
export const CARRIER = 'leather_horse_armor'

// What a hurt mob's color is mixed with (`RED` in likeness.calx), in the pictures of games that can't do it.
const RED = 0xFF8C8C

const MODELS = 'net/minecraft/client/model/'
const WALKS = 'net/minecraft/client/animation/definitions/'

// The parts of a mob on two legs that move by themselves. Its hat hangs on its head, and its body stays with the mob.
const LIMBS = ['head', 'right_arm', 'left_arm', 'right_leg', 'left_leg']
const PAWS = ['right_hind_leg', 'left_hind_leg', 'right_front_leg', 'left_front_leg']
const SKELETON = ['monster/skeleton/SkeletonModel', 'HumanoidModel']
const ZOMBIE = ['monster/zombie/ZombieModel', 'HumanoidModel']
const GOLEM = { classes: ['animal/golem/CopperGolemModel'], method: 'createBodyLayer', walk: ['CopperGolemAnimation', 'COPPER_GOLEM_WALK'] }
const ARMADILLO = { classes: ['animal/armadillo/AdultArmadilloModel', 'animal/armadillo/ArmadilloModel'], method: 'createBodyLayer' }
const BABY_ARMADILLO = { ...ARMADILLO, classes: ['animal/armadillo/BabyArmadilloModel', 'animal/armadillo/ArmadilloModel'] }
const ALL_BUT_ITS_SHELL = ['body', 'tail', 'head', 'head_cube', 'right_ear', 'right_ear_cube', 'left_ear', 'left_ear_cube', ...PAWS]
const BREEZE = { classes: ['monster/breeze/BreezeModel'], walk: ['BreezeAnimation', 'IDLE'] }
const NAUTILUS = { classes: ['animal/nautilus/NautilusModel'], bones: ['upper_mouth', 'lower_mouth'], walk: ['NautilusAnimation', 'SWIMMING'] }
const GHAST = { classes: ['animal/ghast/HappyGhastModel'], method: 'createBodyLayer', bones: Array.from({ length: 9 }, (_, i) => `tentacle${i}`) }
// Farm animals of cold and warm places. Older games have the usual ones.
const COW = ['animal/cow/CowModel', 'QuadrupedModel']
const PIG = ['animal/pig/PigModel', 'QuadrupedModel']
const CHICKEN = ['animal/chicken/ChickenModel']
const FOUR_LEGS = { method: 'createBodyLayer', bones: ['head', ...PAWS] }
const BIRD = { method: 'createBodyLayer', bones: ['head', 'right_leg', 'left_leg'] }
// One cube in another, with nothing in it that moves by itself but what it has swallowed. `SulfurCubeRenderer.scale` draws both small and moves them down to the ground.
const SULFUR_CUBE = { scale: 0.999, lower: 14.681, bones: ['cube'] }
const SMALL_SULFUR_CUBE = { scale: 0.999, lower: 18.837, bones: ['cube'] }
// What a nautilus wears is on its shell, which nothing moves. The rest of its body has no boxes there.
const ON_A_SHELL = { bones: [], without: ['body', 'upper_mouth', 'inner_mouth', 'lower_mouth'] }
const FROSTBITE = { classes: ['monster/zombie/FrostbiteModel', ...ZOMBIE], method: 'createBodyLayerWithCustomLeftArmsAndLegs', bones: LIMBS }

/**
 * Shapes by name: the model class and what it needs besides, the method, what that is given, how large its picture is where the method doesn't
 * say, how much larger the game draws the mob and how much lower, in sixteenths of a block, the parts that move and those whose boxes aren't shown. A part comes after what it hangs on. With `walk`, the class and
 * the field of its own walk, or of how it hovers. Without, its legs swing as those of most mobs do, and tentacles dangle.
 */
export const SHAPES = {
  copper_golem: { ...GOLEM, bones: ['body', ...LIMBS] },
  copper_golem_eyes: { ...GOLEM, bones: ['body', 'head'], without: ['body', ...LIMBS.slice(1)] },
  bogged: { classes: ['monster/skeleton/BoggedModel', ...SKELETON], method: 'createBodyLayer', bones: LIMBS },
  bogged_sheared: { classes: SKELETON, method: 'createBodyLayer', bones: LIMBS },
  bogged_clothes: { classes: ['HumanoidModel'], method: 'createMesh', given: [{ grow: 0.2 }, 0], size: [64, 32], bones: LIMBS },
  parched: { classes: SKELETON, method: 'createSingleModelDualBodyLayer', bones: LIMBS },
  frostbite: { ...FROSTBITE, given: [{ grow: 0 }] },
  frostbite_clothes: { ...FROSTBITE, given: [{ grow: 0.25 }] },
  frostbite_baby: { classes: ['monster/zombie/BabyZombieModel', ...ZOMBIE], method: 'createBodyLayer', given: [{ grow: 0 }], bones: LIMBS },
  armadillo: { ...ARMADILLO, bones: ['body', 'tail', 'head', ...PAWS], without: ['cube'], walk: ['ArmadilloAnimation', 'ARMADILLO_WALK'] },
  armadillo_shell: { ...ARMADILLO, bones: [], without: ALL_BUT_ITS_SHELL },
  armadillo_baby: { ...BABY_ARMADILLO, bones: ['body', 'tail', 'head', ...PAWS], without: ['cube'], walk: ['BabyArmadilloAnimation', 'ARMADILLO_BABY_WALK'] },
  armadillo_baby_shell: { ...BABY_ARMADILLO, bones: [], without: ALL_BUT_ITS_SHELL },
  creaking: { classes: ['monster/creaking/CreakingModel'], method: 'createBodyLayer', bones: ['upper_body', ...LIMBS], walk: ['CreakingAnimation', 'CREAKING_WALK'] },
  breeze: { ...BREEZE, method: 'createBodyLayer', bones: ['rods', 'head'], without: ['wind_mid', 'wind_top'] },
  breeze_wind: { ...BREEZE, method: 'createWindLayer', bones: ['wind_mid', 'wind_top'], without: ['rods', 'head'] },
  breeze_eyes: { ...BREEZE, method: 'createEyesLayer', bones: ['head'], without: ['rods', 'wind_mid', 'wind_top'] },
  nautilus: { ...NAUTILUS, method: 'createBodyLayer' },
  nautilus_baby: { ...NAUTILUS, method: 'createBabyBodyLayer' },
  nautilus_coral: { ...NAUTILUS, classes: ['monster/nautilus/ZombieNautilusCoralModel', ...NAUTILUS.classes], method: 'createBodyLayer' },
  happy_ghast: { ...GHAST, given: [false, { grow: 0 }] },
  nautilus_armor: { ...ON_A_SHELL, classes: ['animal/nautilus/NautilusArmorModel', ...NAUTILUS.classes], method: 'createBodyLayer' },
  nautilus_saddle: { ...ON_A_SHELL, classes: ['animal/nautilus/NautilusSaddleModel', ...NAUTILUS.classes], method: 'createSaddleLayer' },
  happy_ghast_baby: { ...GHAST, given: [true, { grow: 0 }] },
  happy_ghast_harness: { classes: ['animal/ghast/HappyGhastHarnessModel'], method: 'createHarnessLayer', given: [false], bones: ['goggles'] },
  cow_cold: { ...FOUR_LEGS, classes: ['animal/cow/ColdCowModel', ...COW] },
  cow_warm: { ...FOUR_LEGS, classes: ['animal/cow/WarmCowModel', ...COW] },
  cow_baby: { ...FOUR_LEGS, classes: ['animal/cow/BabyCowModel', ...COW] },
  pig_cold: { ...FOUR_LEGS, classes: ['animal/pig/ColdPigModel', ...PIG], given: [{ grow: 0 }] },
  pig: { ...FOUR_LEGS, classes: PIG, given: [{ grow: 0 }] },
  pig_baby: { ...FOUR_LEGS, classes: ['animal/pig/BabyPigModel', ...PIG], given: [{ grow: 0 }] },
  chicken_cold: { ...BIRD, classes: ['animal/chicken/ColdChickenModel', 'animal/chicken/AdultChickenModel', ...CHICKEN] },
  chicken: { ...BIRD, classes: ['animal/chicken/AdultChickenModel', ...CHICKEN] },
  chicken_baby: { ...BIRD, classes: ['animal/chicken/BabyChickenModel', ...CHICKEN], bones: ['right_leg', 'left_leg'] },
  creaking_eyes: { classes: ['monster/creaking/CreakingModel'], method: 'createEyesLayer', bones: ['upper_body', 'head'], without: LIMBS.slice(1), walk: ['CreakingAnimation', 'CREAKING_WALK'] },
  sulfur_cube: { ...SULFUR_CUBE, classes: ['monster/slime/SulfurCubeModel'], method: 'createOuterBodyLayer' },
  sulfur_cube_inner: { ...SULFUR_CUBE, classes: ['monster/slime/SulfurCubeModel'], method: 'createInnerBodyLayer' },
  sulfur_cube_small: { ...SMALL_SULFUR_CUBE, classes: ['monster/slime/SmallSulfurCubeModel'], method: 'createOuterBodyLayer' },
  sulfur_cube_small_inner: { ...SMALL_SULFUR_CUBE, classes: ['monster/slime/SmallSulfurCubeModel'], method: 'createInnerBodyLayer' }
}

const CLIMATES = ['temperate', 'cold', 'warm']

/**
 * What the engine has to know of a mob besides its looks: what of its data says which look it has (`says`) and whether it is a baby, both by minecraft-data's names,
 * and what it is `like` if it does more than walk: the arms of a `skeleton` aim, those of a `zombie` are stretched out, and a `cube` is squeezed when it jumps and lands,
 * and has 1 as its look with something inside it. A `mount` wears what is in `GEAR`. A variant is the number of an entry in one of the
 * server's registries, which a data pack can change. `among` names that registry and its entries as `LOOKS` counts them. The first is what a mob is if nothing is said, or
 * if it is one of a data pack. With `strides`, how far its legs come for a block it goes and in a tick at most, if its class has an `updateWalkAnimation` of its own.
 */
export const TYPES = {
  copper_golem: { says: 'weather_state' },
  bogged: { says: 'sheared', like: 'skeleton' },
  parched: { like: 'skeleton' },
  frostbite: { baby: true, like: 'zombie' },
  armadillo: { says: 'armadillo_state', baby: true },
  creaking: { says: 'is_active', strides: [25, 3] },
  breeze: {},
  nautilus: { baby: true, like: 'mount' },
  zombie_nautilus: { says: 'variant', like: 'mount', among: ['zombie_nautilus_variant', 'temperate', 'warm'] },
  happy_ghast: { baby: true, like: 'mount' },
  cow: { says: 'variant', baby: true, among: ['cow_variant', ...CLIMATES] },
  pig: { says: 'variant', baby: true, among: ['pig_variant', ...CLIMATES] },
  chicken: { says: 'variant', baby: true, among: ['chicken_variant', ...CLIMATES] },
  sulfur_cube: { baby: true, like: 'cube' }
}

/**
 * What a mob looks like: its type, for which of what it `says` (0 if nothing, and a yes is 1), whether as a baby, the first protocol that has it, how far its shadow
 * reaches (what its renderer tells `MobRenderer`), how high it is where its type doesn't say it, and its layers, one over the other: each a picture on a shape, and
 * whether it shines in the dark. A layer without a picture is what the mob has inside, in the middle of that shape. A mob that older games have too has no look for 0,
 * and is drawn by them.
 */
export const LOOKS = [
  ...['', '_exposed', '_weathered', '_oxidized'].map((worn, kind) => ({
    type: 'copper_golem',
    kinds: [kind],
    since: 773,
    shadow: 0.5,
    layers: [
      { shape: 'copper_golem', picture: `copper_golem/copper_golem${worn}` },
      { shape: 'copper_golem_eyes', picture: `copper_golem/copper_golem_eyes${worn}`, shines: true }
    ]
  })),
  ...['bogged', 'bogged_sheared'].map((shape, kind) => ({
    type: 'bogged',
    kinds: [kind],
    since: 766,
    shadow: 0.5,
    layers: [{ shape, picture: 'skeleton/bogged' }, { shape: 'bogged_clothes', picture: 'skeleton/bogged_overlay' }]
  })),
  { type: 'parched', kinds: [0], since: 774, shadow: 0.5, layers: [{ shape: 'parched', picture: 'skeleton/parched' }] },
  { type: 'frostbite', kinds: [0], since: 778, shadow: 0.5, layers: [{ shape: 'frostbite', picture: 'zombie/frostbite' }, { shape: 'frostbite_clothes', picture: 'zombie/frostbite_outer_layer' }] },
  { type: 'frostbite', kinds: [0], baby: true, since: 778, shadow: 0.25, layers: [{ shape: 'frostbite_baby', picture: 'zombie/frostbite_baby' }] },
  // One that rolls up, is frightened or comes out again is a ball (`Armadillo.ArmadilloState`).
  ...[false, true].flatMap(baby => ['', '_shell'].map(as => ({
    type: 'armadillo',
    kinds: as ? [1, 2, 3] : [0],
    baby,
    since: 766,
    shadow: baby ? 0.24 : 0.4,
    layers: [{ shape: `armadillo${baby ? '_baby' : ''}${as}`, picture: `armadillo/armadillo${baby ? '_baby' : ''}` }]
  }))),
  ...[0, 1].map(kind => ({
    type: 'creaking',
    kinds: [kind],
    since: 768,
    shadow: 0.6,
    layers: [{ shape: 'creaking', picture: 'creaking/creaking' }, ...kind ? [{ shape: 'creaking_eyes', picture: 'creaking/creaking_eyes', shines: true }] : []]
  })),
  { type: 'breeze', kinds: [0], since: 765, shadow: 0.5, layers: [{ shape: 'breeze', picture: 'breeze/breeze' }, { shape: 'breeze_wind', picture: 'breeze/breeze_wind' }, { shape: 'breeze_eyes', picture: 'breeze/breeze_eyes', shines: true }] },
  { type: 'nautilus', kinds: [0], since: 774, shadow: 0.7, layers: [{ shape: 'nautilus', picture: 'nautilus/nautilus' }] },
  { type: 'nautilus', kinds: [0], baby: true, since: 774, shadow: 0.35, layers: [{ shape: 'nautilus_baby', picture: 'nautilus/nautilus_baby' }] },
  // The usual one, and the one of warm water with corals on it.
  { type: 'zombie_nautilus', kinds: [0], since: 774, shadow: 0.7, layers: [{ shape: 'nautilus', picture: 'nautilus/zombie_nautilus' }] },
  { type: 'zombie_nautilus', kinds: [1], since: 774, shadow: 0.7, layers: [{ shape: 'nautilus_coral', picture: 'nautilus/zombie_nautilus_coral' }] },
  { type: 'happy_ghast', kinds: [0], since: 771, shadow: 2, layers: [{ shape: 'happy_ghast', picture: 'ghast/happy_ghast' }] },
  { type: 'happy_ghast', kinds: [0], baby: true, since: 771, shadow: 0.475, layers: [{ shape: 'happy_ghast_baby', picture: 'ghast/happy_ghast_baby' }] },
  ...[['cow', 'cow_cold', 'cow_warm', 0.7], ['pig', 'pig_cold', 'pig', 0.7], ['chicken', 'chicken_cold', 'chicken', 0.3]].flatMap(([type, cold, warm, shadow]) =>
    [cold, warm].flatMap((shape, i) => [false, true].map(baby => ({
      type,
      kinds: [i + 1],
      baby,
      since: 770,
      shadow: baby ? shadow / 2 : shadow,
      layers: [{ shape: baby ? `${type}_baby` : shape, picture: `${type}/${type}_${CLIMATES[i + 1]}${baby ? '_baby' : ''}` }]
    })))),
  // Older games have a slime for it. One of size 2 is as large as its shape, and a small one is a baby of size 1.
  ...[false, true].flatMap(baby => [0, 1].map(kind => ({
    type: 'sulfur_cube',
    kinds: [kind],
    baby,
    since: 776,
    shadow: baby ? 0.25 : 0.5,
    high: baby ? 0.49 : 0.98,
    layers: [
      { shape: `sulfur_cube${baby ? '_small' : ''}`, picture: `sulfur_cube/sulfur_cube_outer${baby ? '_small' : ''}` },
      { shape: `sulfur_cube${baby ? '_small' : ''}_inner`, ...kind === 0 && { picture: `sulfur_cube/sulfur_cube_inner${baby ? '_small' : ''}` } }
    ]
  })))
]

const COLORS = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
const NAUTILI = ['nautilus', 'zombie_nautilus']

/** The slots of what a mount wears, as the server numbers them. */
const BODY = 6
const SADDLE = 7

/**
 * What a grown `mount` wears: which types do, in which slot, the item, and its layers over those of the mob. With `fits`, how much smaller the mob is below it, and
 * from how high up in blocks (`HappyGhastModel.setupAnim`).
 */
const GEAR = [
  ...COLORS.map(color => ({ types: ['happy_ghast'], slot: BODY, item: `${color}_harness`, fits: [0.9375, 2.004], layers: [{ shape: 'happy_ghast_harness', picture: `equipment/happy_ghast_body/${color}_harness` }] })),
  ...['copper', 'iron', 'gold', 'diamond', 'netherite'].map(of => ({
    types: NAUTILI,
    slot: BODY,
    item: `${of === 'gold' ? 'golden' : of}_nautilus_armor`,
    layers: [{ shape: 'nautilus_armor', picture: `equipment/nautilus_body/${of}` }]
  })),
  { types: NAUTILI, slot: SADDLE, item: 'saddle', layers: [{ shape: 'nautilus_saddle', picture: 'equipment/nautilus_saddle/saddle' }] }
]

const shapeNames = Object.keys(SHAPES)

// Those with a part that would have to be larger than an armor stand can wear it.
const LARGE = ['happy_ghast']

// Where the numbers of a layer's models start. They are the same in every pack.
let next = MOB_NUMBERS
const withNumbers = look => ({
  ...look,
  layers: look.layers.map(layer => {
    if (!layer.picture) return layer
    const number = next
    next += SHAPES[layer.shape].bones.length + 1
    return { ...layer, number }
  })
})
const numbered = LOOKS.map(withNumbers)
const gear = GEAR.map(withNumbers)

/**
 * What the plugin makes of a shape: the model of bone `part` with the picture `picture`, which is `file` in the jar, or the `sheet` that says where all of them are
 * joined. `worn` is 1 for the head of an armor stand, 2 more in a game that draws what it wears from behind too (up to 1.14.4, whose `LivingEntityRenderer` turns
 * culling off), 4 more in one that takes only square pictures (up to 1.13.2), 8 more in one that lights a stand without a size by the brightest place it would reach
 * (from 1.16.2 on, `ArmorStand.getLightProbePosition`), and 16 more for what shines, which lies on something of the same shape.
 */
export function made (name, picture, part, file, worn = 0) {
  const { classes, method, given = [], size = [0, 0], scale = 1, lower = 0, bones, without = [], walk } = SHAPES[name]
  const files = classes.map(c => `/${MODELS}${c}.class`)
  const how = { method, given, size, scale, lower, bones, without, picture }
  if (part !== 'sheet') return mobPart([...files, file], { ...how, ...worn && { worn } }, part)
  return mobPart(walk ? [...files, `/${WALKS}${walk[0]}.class`] : files, { ...how, walk: walk?.[1] ?? '' }, part)
}

/** The sheets, in the order the engine has the shapes in. */
export const SHEETS = shapeNames.map(name => ({ name, file: made(name, '', 'sheet') }))

/** Adds to `pack` what it needs to show the mobs its game lacks, and says which. The jars are its client's and the newest one's. */
export function dressMobs (pack, client, newest) {
  const protocol = pack.protocols[0]
  pack.mobs = []
  if (protocol < WORN) return
  const stands = protocol < DISPLAYS
  const how = !stands ? 0 : protocol < NUMBERED ? 7 : protocol < CULLS ? 3 : protocol < LIT_BY_BOX ? 1 : 9
  const wears = protocol < NUMBERED && wearing(pack)
  const entries = []
  const own = pack.protocols.at(-1)
  const painted = (name, file, color) => {
    const made = wears && !isSquare(newest.read(file)) ? square(file, color ?? 0xFFFFFF) : color === undefined ? copy(file) : tint(file, color)
    pack.files.set(`assets/refract/textures/${name.slice(8)}.png`, made)
  }
  // The first model of a shape has its boxes, and the others are that one with another picture.
  const boxes = new Map()
  const known = new Map()
  // Puts the models of some layers into the pack, and gives the layers as the engine has them. What a mob wears isn't red with it.
  const drawn = (layers, isWorn = false) => {
    for (const { shape, picture, number, shines } of layers) {
      if (!picture) continue
      const short = picture.replaceAll('/', '_')
      const name = `refract:item/mob/${short}`
      const file = `textures/entity/${picture}.png`
      painted(name, file, protocol < SINCE.plainPictures && misread(newest.read(file)) ? 0xFFFFFF : undefined)
      if (!boxes.has(shape)) boxes.set(shape, picture)
      const parts = (called, name) => Array.from({ length: SHAPES[shape].bones.length + 1 }, (_, part) => {
        const first = `refract:item/mob/${shape}/${part}`
        const is = called === boxes.get(shape).replaceAll('/', '_')
        const model = is ? first : `refract:item/mob/${shape}/${called}_${part}`
        pack.files.set(`assets/refract/models/${model.slice(8)}.json`, is ? made(shape, name, part, file, stands && shines ? how + 16 : how) : text({ parent: first, textures: { 0: name, particle: name } }))
        return model
      })
      const models = parts(short, name)
      if (!wears) entries.push(...models.map((model, part) => [number + part, model]))
      else if (!known.has(`${shape} ${short}`)) {
        // What shines stays as it is.
        const stays = shines || isWorn
        if (!stays) painted(`${name}_red`, file, RED)
        known.set(`${shape} ${short}`, wears.add(stays ? models : [...models, ...parts(`${short}_red`, `${name}_red`)]))
      }
    }
    return layers.map(({ shape, picture, shines, number }) => ({ shape: shapeNames.indexOf(shape), shines, number, ...wears && picture && known.get(`${shape} ${picture.replaceAll('/', '_')}`) }))
  }
  for (const { type, kinds, baby = false, since, shadow, high, layers } of numbered) {
    if (own >= since || (stands && layers.some(l => LARGE.includes(l.shape)))) continue
    const shown = drawn(layers)
    for (const kind of kinds) pack.mobs.push({ type, kind, baby, shadow, high, layers: shown, gear: [] })
  }
  for (const { types, slot, item, fits, layers } of gear) {
    const wearers = pack.mobs.filter(m => types.includes(m.type) && !m.baby)
    if (!wearers.length) continue
    const worn = { slot, item, fits, layers: drawn(layers, true) }
    for (const m of wearers) m.gear.push(worn)
  }
  if (wears) {
    for (const { named, uses, models, worn } of pack.bases) pack.files.set(`assets/minecraft/models/item/${named}.json`, wornModel({ newest, client }, named, uses, models, worn))
    return
  }
  if (!entries.length) return
  const usual = `minecraft:item/${CARRIER}`
  const all = [...entries, [entries.at(-1)[0] + 1, usual]]
  const overrides = all.map(([n, model]) => ({ predicate: { custom_model_data: n }, model }))
  if (protocol >= DEFINED) {
    const model = name => ({ type: 'minecraft:model', model: name, ...name !== usual && { tints: [{ type: 'minecraft:dye', default: -1 }] } })
    pack.files.set('assets/refract/items/mob.json', text({ model: { type: 'minecraft:range_dispatch', property: 'minecraft:custom_model_data', entries: entries.map(([n, name]) => ({ threshold: n, model: model(name) })), fallback: model(usual) } }))
  } else if (protocol >= NAMED) {
    pack.files.set('assets/refract/models/item/mob.json', text({ parent: usual, overrides }))
  } else {
    const file = `assets/minecraft/models/item/${CARRIER}.json`
    if (pack.files.has(file)) throw new Error(`${CARRIER} shows something else already`)
    const { parent, textures, overrides: old = [] } = client.json(`models/item/${CARRIER}.json`)
    pack.files.set(file, text({ parent, textures, overrides: [...old, ...overrides] }))
  }
}

// Where the games up to 1.13.2 have the models: as looks of an item that wears out, behind those it has already (worn.js). A model is as red as it is there,
// so each part has two, but for what shines. `mobs` says of an item which of its looks is the first of these. Those of one layer are on one item, the plain ones first.
function wearing ({ bases }) {
  return {
    add (models) {
      const base = bases.reduce((most, b) => b.uses - b.looks > most.uses - most.looks ? b : most)
      if (base.looks + models.length >= base.uses) throw new Error(`no item has room for ${models.length} more models of mobs`)
      base.mobs ??= base.looks + 1
      base.models.push(...models)
      base.looks += models.length
      return { number: base.looks - models.length + 1, item: itemId(base.name) }
    }
  }
}
