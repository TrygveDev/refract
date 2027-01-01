// The mobs a pack shows as they are to a game that lacks them: which model class of the newest client has their boxes, and which of its parts move by
// themselves. The repository has these names and nothing of what the classes say. The plugin reads that on the server (engine/textures/shapes.calx),
// and makes an item model of each part (engine/textures/bones.calx), which item displays show, or in the games without them armor stands that nobody sees.
import { NUMBERED } from './coats.js'
import { itemId, items } from './data.js'
import { DEFINED, NAMED } from './items.js'
import { SINCE, addNumbers, copy, faint, isSquare, misread, mobPart, repaint, sheet, square, text } from './files.js'
import { paced, running } from './packing.js'
import { WORN } from './version.js'
import { wornModel } from './worn.js'

/** The first protocol with displays: 1.19.4. */
export const DISPLAYS = 762
// The first (1.11) whose small stands hold things as large ones do (`STRAIGHT` in engine/puppets.calx), the first (1.14) whose thrown snowballs carry an item, which may be another one (`ThrowableItemProjectile`), and the first (1.15) that draws an item on a head from the front only.
const STRAIGHT = 315
const ITEMS_THROWN = 477
const CULLS = 573
const LIT_BY_BOX = 751

/** The first number of a mob's model. Below are those of items and coats. */
export const MOB_NUMBERS = 14200000

/** What shows them: the only item without a use for which every game mixes a color into a model, which a hurt mob needs. */
export const CARRIER = 'leather_horse_armor'

// A hurt mob has seven tenths of its color and three of red (`OverlayTexture`). A game can only make a model darker by a color (`RED` in likeness.calx), so these have
// pictures of their own for that: all in the games that can't even do that, and in the others those that are too dark for it to be seen. So have those that shine all over.
const HURT = [0xB3B3B3, 77]
const DARK = `warden/warden sniffer/sniffer sniffer/snifflet tadpole/tadpole illager/evoker illager/pillager illager/vindicator illager/illusioner illager/ravager
  strider/strider strider/strider_baby strider/strider_cold strider/strider_cold_baby wandering_trader/wandering_trader zombie/drowned zombie/drowned_outer_layer
  zombie/drowned_baby phantom/phantom cow/cow_warm_baby wolf/wolf_black wolf/wolf_black_baby camel/camel_husk cow/cow_temperate_baby cow/mooshroom_red_baby
  horse/horse_markings_blackdots_baby horse/horse_darkbrown_baby horse/horse_black_baby horse/horse_brown_baby horse/horse_chestnut_baby horse/horse_gray_baby
  squid/squid_baby squid/glow_squid squid/glow_squid_baby illager/vex illager/vex_charging allay/allay
  horse/horse_creamy_baby horse/mule_baby horse/horse_zombie_baby cat/cat_all_black_baby cat/cat_black_baby rabbit/rabbit_black_baby villager/baby/swamp villager/baby/plains
  villager/baby/savanna zombie_villager/baby/swamp zombie_villager/baby/plains zombie_villager/baby/jungle zombie_villager/baby/savanna zombie_villager/baby/taiga`.split(/\s+/)

const MODELS = 'net/minecraft/client/model/'
const WALKS = 'net/minecraft/client/animation/definitions/'

// The parts of a mob on two legs that move by themselves. Its hat hangs on its head, and its body stays with the mob.
const LIMBS = ['head', 'right_arm', 'left_arm', 'right_leg', 'left_leg']
const PAWS = ['right_hind_leg', 'left_hind_leg', 'right_front_leg', 'left_front_leg']
const SKELETON = ['monster/skeleton/SkeletonModel', 'HumanoidModel']
const ZOMBIE = ['monster/zombie/ZombieModel', 'HumanoidModel']
// At a chest a golem gets something, finds nothing, puts something in or can't, in the order of `CopperGolemState`.
const GOLEM = {
  classes: ['animal/golem/CopperGolemModel'],
  method: 'createBodyLayer',
  walk: ['CopperGolemAnimation', 'COPPER_GOLEM_WALK'],
  acts: [...['NOITEM_GET', 'NOITEM_NOGET', 'ITEM_DROP', 'ITEM_NODROP'].map(name => `COPPER_GOLEM_CHEST_INTERACTION_${name}`), 'COPPER_GOLEM_IDLE']
}
const ARMADILLO = { classes: ['animal/armadillo/AdultArmadilloModel', 'animal/armadillo/ArmadilloModel'], method: 'createBodyLayer' }
const BABY_ARMADILLO = { ...ARMADILLO, classes: ['animal/armadillo/BabyArmadilloModel', 'animal/armadillo/ArmadilloModel'] }
const ALL_BUT_ITS_SHELL = ['body', 'tail', 'head', 'head_cube', 'right_ear', 'right_ear_cube', 'left_ear', 'left_ear_cube', ...PAWS]
const BREEZE = { classes: ['monster/breeze/BreezeModel'], walk: ['BreezeAnimation', 'IDLE'] }
const NAUTILUS = { classes: ['animal/nautilus/NautilusModel'], bones: ['upper_mouth', 'lower_mouth'], walk: ['NautilusAnimation', 'SWIMMING'] }
const TENTACLES = Array.from({ length: 9 }, (_, i) => `tentacle${i}`)
// `GhastModel.animateTentacles`: the sine of three tenths of a radian a tick, and each a radian ahead of the last.
const DANGLING = { round: 2 * Math.PI / 0.3, rest: 1, clock: 1, bones: Object.fromEntries(TENTACLES.map((name, i) => [name, [[0, 0.2, 1, i - Math.PI / 2, 0.4]]])) }
const GHAST = { classes: ['animal/ghast/HappyGhastModel'], method: 'createBodyLayer', bones: TENTACLES, waves: DANGLING }
// Farm animals of cold and warm places. Older games have the usual ones.
const COW = ['animal/cow/CowModel', 'QuadrupedModel']
const PIG = ['animal/pig/PigModel', 'QuadrupedModel']
const CHICKEN = ['animal/chicken/ChickenModel']
const FOUR_LEGS = { method: 'createBodyLayer', bones: ['head', ...PAWS] }
const BIRD = { method: 'createBodyLayer', bones: ['head', 'right_leg', 'left_leg'] }
// One cube in another, with nothing in it that moves by itself but what it has swallowed. `SulfurCubeRenderer.scale` draws both small and moves them down to the ground.
const SULFUR_CUBE = { scale: 0.999, lower: 14.681, bones: ['cube'] }
const SMALL_SULFUR_CUBE = { scale: 0.999, lower: 18.837, bones: ['cube'] }
// `CushionRenderer.submit` has it a quarter of a block above where it lies, and other mobs are one and a half.
const CUSHION = { classes: ['object/cushion/CushionModel'], method: 'createBodyLayer', lower: 20.016, bones: [] }
const DROWNED = { classes: ['monster/zombie/DrownedModel', ...ZOMBIE], method: 'createBodyLayerWithCustomLeftArmsAndLegs', bones: LIMBS }
const SMALL_DROWNED = { classes: ['monster/zombie/BabyDrownedModel', 'monster/zombie/BabyZombieModel', ...ZOMBIE], method: 'createBodyLayer', bones: LIMBS }
const PIGLIN = ['monster/piglin/PiglinModel', 'monster/piglin/AbstractPiglinModel', 'player/PlayerModel', 'HumanoidModel']
// What flies or swims goes by the clock, whether it gets anywhere or not. In degrees a tick, as the game counts it.
const hovering = (degrees, bones) => ({ round: 360 / degrees, rest: 1, clock: 1, bones })
// A pose is told every three ticks, so wings that beat faster than that would seem to stand still. In degrees a tick, about the most that can be seen.
const FLUTTER = 360 / 7
// Both wings are level in the air, and on the ground turned by `resting` the way they are made.
const beating = resting => hovering(FLUTTER, { right_wing: [[2, 0.15 * Math.PI], [1, 0, 1, 0, -resting]], left_wing: [[2, -0.15 * Math.PI], [1, 0, 1, 0, resting]] })
const BEE = { method: 'createBodyLayer', bones: ['right_wing', 'left_wing'], turned: Object.fromEntries(['front_legs', 'middle_legs', 'back_legs'].map(leg => [leg, [Math.PI / 4, 0, 0]])) }
// 16 degrees up and down, in place of the tenth of a radian they are made with.
const PHANTOM = { classes: ['monster/phantom/PhantomModel'], method: 'createBodyLayer', lower: 21 }
const flapping = side => [[2, side * 16 * Math.PI / 180, 1, 0, -side * 0.1]]
const BRISTLES = ['right', 'left'].flatMap(side => ['top', 'middle', 'bottom'].map(at => `${side}_${at}_bristle`))
const STRIDER = {
  method: 'createBodyLayer',
  bones: ['body', 'right_leg', 'left_leg'],
  waves: { round: 2 * Math.PI / 0.75, gain: 4, legs: 1, bones: { body: [[2, 0.1, 2, -Math.PI / 2]], right_leg: [[0, 0.5, 1, Math.PI / 2], [2, 0.0436, 1, Math.PI]], left_leg: [[0, 0.5, 1, -Math.PI / 2], [2, 0.0436]] } }
}
// What a layer on the very same shape needs, or either of the two is seen.
const OVER = 0.05
// `WardenModel.animateWalk`. Its head hangs on its body, and sways the other way.
const WARDEN = {
  classes: ['monster/warden/WardenModel'],
  bones: ['body', ...LIMBS],
  waves: {
    round: 2 * Math.PI / 0.8662,
    gain: 6,
    legs: 1,
    bones: {
      body: [[2, 0.05, 1, -Math.PI / 2], [0, 0.35]],
      head: [[2, 0.15, 1, -Math.PI / 2], [0, 0.42, 1, Math.PI / 2]],
      left_leg: [[0, 0.5]],
      right_leg: [[0, -0.5]],
      left_arm: [[0, -0.4]],
      right_arm: [[0, -0.4, 1, -Math.PI / 2]]
    }
  }
}
// An axolotl in water (`AdultAxolotlModel.setupWaterHoveringAnimation`): its legs lie along it, and its tail goes from side to side.
const trailing = (side, [x, y, z]) => [[0, 0, 1, 0, x], [1, 0, 1, 0, side * y], [2, 0, 1, 0, side * z]]
const AXOLOTL = hovering(0.075 * 180 / Math.PI, {
  tail: [[1, 0.5]],
  left_hind_leg: trailing(1, [2.356, 0.471, 1.728]),
  right_hind_leg: trailing(-1, [2.356, 0.471, 1.728]),
  left_front_leg: trailing(1, [0.785, 2.042, 0]),
  right_front_leg: trailing(-1, [0.785, 2.042, 0])
})
// Legs that swing by the way it has gone, but not as far as those of most mobs do (`Role.Leg` in bones.calx).
const walking = (bones, pace = 0.6662) => ({ round: 2 * Math.PI / pace, gain: 1, legs: 1, bones })
const paws = far => ({ right_hind_leg: [[0, far]], left_hind_leg: [[0, -far]], right_front_leg: [[0, -far]], left_front_leg: [[0, far]] })
const STROLLING = { right_leg: [[0, 0.7]], left_leg: [[0, -0.7]] }
// The arms are there twice: crossed, and at its sides. The hat is shown on illusioners alone (`IllusionerRenderer`).
const ILLAGER = { classes: ['monster/illager/IllagerModel'], method: 'createBodyLayer', scale: 0.9375 }
const DECOR = { method: 'createBodyLayer', bones: ['head'], without: ['right_chest', 'left_chest', ...PAWS] }
const HOGLIN = { ...FOUR_LEGS, waves: walking(paws(-1.2), 1) }
const DOLPHIN = { method: 'createBodyLayer', waves: { ...hovering(0.3 * 180 / Math.PI, { tail: [[0, -0.1]], tail_fin: [[0, -0.2]] }), gain: 10, rest: 0 } }
// Its legs go faster on land, and slower in water, where it is most. This is between the two.
const TURTLE = {
  ...FOUR_LEGS,
  waves: { ...walking({ right_front_leg: [[1, -0.8]], left_front_leg: [[1, 0.8]], right_hind_leg: [[1, -0.3]], left_hind_leg: [[1, 0.3]] }, 1.5), gain: 10 }
}
// A fish's tail beats all the time.
const tail = (bone, far) => hovering(0.6 * 180 / Math.PI, { [bone]: [[1, -far, 1, -Math.PI / 2]] })
const SALMON = { classes: ['animal/fish/SalmonModel'], method: 'createBodyLayer', bones: ['body_back'], waves: tail('body_back', 0.25) }
// A parrot's wings beat as strong as it is fast, and hang at its sides when it stands.
const fluttering = side => [[2, side], [2, side, 0], [2, 0, 1, 0, side * 0.0873]]
const EARS = ['right_ear', 'left_ear']
const CAMEL = { method: 'createBodyLayer', bones: ['head', ...PAWS] }
// The reins are there for who rides it.
const SIX_LEGS = ['right', 'left'].flatMap(side => ['front', 'mid', 'hind'].map(at => `${side}_${at}_leg`))
const SNIFFER = { method: 'createBodyLayer', bones: ['body', 'head', ...SIX_LEGS], walk: ['SnifferAnimation', 'SNIFFER_WALK', ...EARS] }
// What a nautilus wears is on its shell, which nothing moves. The rest of its body has no boxes there.
const ON_A_SHELL = { bones: [], without: ['body', 'upper_mouth', 'inner_mouth', 'lower_mouth'] }
const WOLF = { classes: ['animal/wolf/AdultWolfModel', 'animal/wolf/WolfModel'], method: 'createBodyLayer', given: [{ grow: 0 }], size: [64, 32], bones: ['head', ...PAWS, 'tail'] }
const SMALL_WOLF = { classes: ['animal/wolf/BabyWolfModel', 'animal/wolf/WolfModel'], method: 'createBodyLayer', bones: WOLF.bones }
// How high a wolf has its tail (`WolfRenderState.tailAngle`). A tame one lets it hang as it loses health, which isn't shown.
const TAILS = { wild: Math.PI / 5, angry: 1.5393804, tame: 0.55 * Math.PI }
const PADDING = walking({ ...paws(1.4), tail: [[1, 1.4]] })
// An angry one doesn't wag it.
const STALKING = walking(paws(1.4))
// `AdultWolfModel.setSittingPose` and that of `BabyWolfModel`. The body leans by 45 degrees, which a box in a model can.
const SITTING_WOLF = {
  body: [Math.PI / 4, 0, 0, 0, 4, -2],
  upper_body: [1.2566371, 0, 0, 0, 2, 0],
  right_hind_leg: [4.712389, 0, 0, 0, 6.7, -5],
  left_hind_leg: [4.712389, 0, 0, 0, 6.7, -5],
  right_front_leg: [5.811947, 0, 0, 0.01, 1, 0],
  left_front_leg: [5.811947, 0, 0, -0.01, 1, 0],
  tail: [TAILS.tame, 0, 0, 0, 9, -2]
}
const SITTING_PUP = {
  body: [-Math.PI / 4, 0, 0, 0, 2, -1],
  right_hind_leg: [4.712389, 0, 0, 0, 3.35, -2.5],
  left_hind_leg: [4.712389, 0, 0, 0, 3.35, -2.5],
  right_front_leg: [5.811947, 0, 0, 0.005, 0.5, 0],
  left_front_leg: [5.811947, 0, 0, -0.005, 0.5, 0],
  tail: [TAILS.tame, 0, 0, 0, 4.5, -1]
}
// `AdultFoxModel.setSittingPose` and `setSleepingPose`, and those of `BabyFoxModel` for one half as large. One that sleeps has its legs under it, where nobody sees them.
const SITTING_FOX = {
  body: [Math.PI / 6, 0, 0, 0, -7, 3],
  tail: [Math.PI / 4, 0, 0, 0, 0, -1],
  head: [0, 0, 0, 0, -6.5, 2.75],
  right_front_leg: [-Math.PI / 12, 0, 0, 0, 0, 0],
  left_front_leg: [-Math.PI / 12, 0, 0, 0, 0, 0],
  right_hind_leg: [-1.3089969, 0, 0, 0, 4, -0.25],
  left_hind_leg: [-1.3089969, 0, 0, 0, 4, -0.25]
}
const SLEEPING_FOX = { body: [Math.PI / 2, 0, -Math.PI / 2, 0, 5, 0], tail: [-2.6179938, 0, 0, 0, 0, 0], head: [0, -2.0943952, 0, 2, 2.99, 0] }
const SITTING_CUB = {
  body: [-0.959931, 0, 0, 0, 1.5, -2.25],
  tail: [0.95993114, 0, 0, 0, -0.6, -1],
  head: [0, 0, 0, 0, -0.75, 0],
  right_front_leg: [-Math.PI / 12, 0, 0, 0.01, 0, -1.5],
  left_front_leg: [-Math.PI / 12, 0, 0, -0.01, 0, -1.5],
  right_hind_leg: [0, 0, 0, 0.01, 0, -3.75],
  left_hind_leg: [0, 0, 0, -0.01, 0, -3.75]
}
const SLEEPING_CUB = { body: [-0.17453292, 0, -Math.PI / 2, -1.5, 1.5, -1.5], tail: [-2.1816616, 0, 0, -0.7, 0.9, 0.6], head: [0, -2.0943952, 0, -2, 2.8, -4] }
// `PandaRenderer.setupRotations` turns all of it by a quarter to sit, and by half to lie on its back, and `PandaModel.setupAnim` puts the parts right. One that sits nearly always eats.
const PANDA = { method: 'createBodyLayer', bones: ['body', 'head', ...PAWS] }
const SITTING_PANDA = {
  root: [-Math.PI / 2, 0, 0, 0, 11.216, 8.016],
  body: [1.7407963, 0, 0, 0, 0, 0],
  head: [Math.PI / 2, 0, 0, 0, 0, 0],
  right_front_leg: [-0.4, 0, -0.27079642, 0, 0, 0],
  left_front_leg: [-0.4, 0, 0.27079642, 0, 0, 0],
  right_hind_leg: [0, 0, 0.5707964, 0, 0, 0],
  left_hind_leg: [0, 0, -0.5707964, 0, 0, 0]
}
const onItsBack = low => ({ root: [Math.PI, 0, 0, 0, low, 0], head: [Math.PI / 2, 0, 0, 0, 0, 0], ...Object.fromEntries(PAWS.map(leg => [leg, [0, 0, 0, 0, 0, 0]])) })
const paddling = (far, times) => [[0, far, times, -Math.PI / 2]]
const PADDLING = hovering(0.05 * 180 / Math.PI, { right_hind_leg: paddling(-0.6, 3), left_hind_leg: paddling(0.6, 3), right_front_leg: paddling(0.3, 5), left_front_leg: paddling(-0.3, 5) })
// `CamelAnimation.CAMEL_SIT_POSE` and `CamelBabyAnimation.CAMEL_BABY_SIT_POSE`. It looks around all the same.
const degrees = n => n * Math.PI / 180
// What of a camel comes so low when it sits that another stand has to wear it up to 1.16.1.
const LOWER = ['head', 'right_hind_leg', 'right_front_leg']
const GROWN_PANDA = ['animal/panda/PandaModel', 'QuadrupedModel']
const SITTING_CAMEL = {
  body: [0, 0, 0, 0, 19.9, 0],
  tail: [degrees(50), 0, 0, 0, 0, 0],
  right_front_leg: [-Math.PI / 2, degrees(10), 0, 0, 20.6, 12],
  left_front_leg: [-Math.PI / 2, degrees(-10), 0, 0, 20.6, 12],
  right_hind_leg: [-Math.PI / 2, degrees(15), 0, -1, 20.5, 5],
  left_hind_leg: [-Math.PI / 2, degrees(-15), 0, 1, 20.5, 5]
}
const SITTING_SMALL_CAMEL = {
  body: [degrees(2.5), 0, 0, 0, 13.25, 0],
  tail: [degrees(52.5), 0, 0, 0, 0, 0],
  head: [degrees(-4.75), 0, 0, 0, 0, 1.22],
  right_front_leg: [-Math.PI / 2, degrees(10), 0, 0.1, 11, 6],
  left_front_leg: [-Math.PI / 2, degrees(-10), 0, 0, 11, 6],
  right_hind_leg: [-Math.PI / 2, degrees(11.89), degrees(0.54), -1.33, 11, 1.95],
  left_hind_leg: [-Math.PI / 2, degrees(-11.88), degrees(-0.54), 1.4, 10.95, 1.95]
}
// Its saddle lies on its hump, and its bridle is a part of its head. The reins are there only while somebody holds them.
const CAMEL_SADDLE = { classes: ['animal/camel/CamelSaddleModel', 'animal/camel/AdultCamelModel', 'animal/camel/CamelModel'], method: 'createSaddleLayer', bones: ['head'], without: ['body', 'hump', 'head', 'reins', 'tail', ...EARS, ...PAWS] }
const LAMB = { ...FOUR_LEGS, classes: ['animal/sheep/BabySheepModel', 'animal/sheep/SheepModel', 'QuadrupedModel'] }
// It hops, and the game says when only by an event. Here its front and its back come forward in turn.
const KIT = { classes: ['animal/rabbit/BabyRabbitModel', 'animal/rabbit/RabbitModel'], method: 'createBodyLayer', bones: ['head', 'frontlegs', 'backlegs'], waves: walking({ frontlegs: [[0, 0.6]], backlegs: [[0, -0.6]] }) }
const KITTEN = { classes: ['animal/feline/BabyFelineModel', 'animal/feline/AbstractFelineModel'], method: 'createBabyLayer', bones: ['head', ...PAWS] }
// `BabyFelineModel.setupAnim`. Its tail is turned by next to nothing then.
const SITTING_KITTEN = { body: [-0.43633232, 0, 0, 0, 1.25, 0], head: [0, 0, 0, 0, 0, 0.75], tail1: [0, 0, 0, 0, 4, -0.9], right_hind_leg: [0, 0, 0, 0, 0, -0.9], left_hind_leg: [0, 0, 0, 0, 0, -0.9] }
// `AbstractEquineModel.setupAnim`: the head is held up by 30 degrees, and that of a young donkey straight.
const FOAL = {
  classes: ['animal/equine/BabyHorseModel', 'animal/equine/HorseModel', 'animal/equine/AbstractEquineModel'],
  method: 'createBabyMesh',
  given: [{ grow: 0 }],
  size: [64, 64],
  bones: ['head_parts', ...PAWS],
  turned: { head_parts: [Math.PI / 6, 0, 0], tail: [-Math.PI / 3, 0, 0] },
  waves: walking({ right_hind_leg: [[0, -0.5]], left_hind_leg: [[0, 0.5]], right_front_leg: [[0, 0.8]], left_front_leg: [[0, -0.8]] })
}
const MARKED_FOAL = { ...FOAL, over: OVER }
const CHILD = { classes: ['npc/BabyVillagerModel', 'npc/VillagerModel'], method: 'createBodyModel', size: [64, 64], bones: ['head', 'right_leg', 'left_leg'], waves: walking(STROLLING) }
// What the clothes of a child show nothing on.
const HATS = ['head', 'hat', 'hat_rim', 'nose']
const SICK_CHILD = { classes: ['monster/zombie/BabyZombieVillagerModel', 'monster/zombie/ZombieVillagerModel', 'HumanoidModel'], method: 'createBodyLayer', bones: LIMBS }
// `AbstractBoatModel.animatePaddle`, which goes round once in 16 ticks.
const PULL = [0, Math.PI / 8, -1, -Math.PI / 2, -5 * Math.PI / 24]
const PADDLES = { left_paddle: [PULL, [1, Math.PI / 4, -1, 1 - Math.PI / 2]], right_paddle: [PULL, [1, -Math.PI / 4, -1, 1 - Math.PI / 2, Math.PI]] }
// How its renderer has a boat: above its place, and by a quarter to the side. And how armor stands wear it (`afloat`).
const AFLOAT = { lower: 18, turned: { root: [0, Math.PI / 2, 0] } }
const HULL = { ...AFLOAT, bones: Object.keys(PADDLES) }
const ON_BOARD = { ...AFLOAT, bones: [], afloat: {} }
const only = (part, shape) => ({ ...shape, bones: [], without: ['head', 'body', ...shape === WOLF ? ['upper_body'] : [], ...PAWS, 'tail'].filter(name => name !== part) })
const COLLAR = { ...only('upper_body', WOLF), over: OVER }
const SMALL_COLLAR = { ...only('body', SMALL_WOLF), over: OVER }
// Little of it is on the legs, and each of those would be an armor stand more.
const WOLF_ARMOR = { ...WOLF, given: [{ grow: 0.2 }], without: [...PAWS, 'tail'] }
const FROSTBITE = { classes: ['monster/zombie/FrostbiteModel', ...ZOMBIE], method: 'createBodyLayerWithCustomLeftArmsAndLegs', bones: LIMBS }

/**
 * Shapes by name: the model class and what it needs besides, the method, what that is given, how large its picture is where the method doesn't
 * say, how much larger the game draws the mob and how much lower, in sixteenths of a block, how much further each box reaches in those (`over`), the parts that move and those whose boxes aren't shown. A part comes after what it hangs on. With `walk`, the class and
 * the field of its own walk, or of how it hovers, and what of that is left out: parts that are none of `bones` and hold still here, or `root` for all of the mob at once. `acts` are fields of the same class it goes through once in a while. Without, its legs swing as those of most mobs do. With `turned`, parts that its code holds another way than they are made,
 * and with `waves` how that has its bones go to and fro: how long a round is, how strong for its speed (`gain`) and at least (`rest`), how much its way (`legs`) and
 * each tick (`clock`) bring it on, and for each bone around which axis (or along, 3 to 5), how far, how often in a round, from where in it, and what is always there.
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
  squid: { classes: ['animal/squid/SquidModel'], method: 'createBodyLayer', bones: ['body', ...TENTACLES.slice(0, 8)] },
  squid_baby: { classes: ['animal/squid/BabySquidModel', 'animal/squid/SquidModel'], method: 'createBodyLayer', bones: ['body', ...TENTACLES.slice(0, 8)] },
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
  sulfur_cube_small_inner: { ...SMALL_SULFUR_CUBE, classes: ['monster/slime/SmallSulfurCubeModel'], method: 'createInnerBodyLayer' },
  cushion: CUSHION,
  // What only games without displays lack, for armor stands. Each part is one of those, so what hardly moves by itself, such as a piglin's ears, belongs to the part it is on.
  drowned: { ...DROWNED, given: [{ grow: 0 }] },
  drowned_clothes: { ...DROWNED, given: [{ grow: 0.25 }] },
  drowned_baby: { ...SMALL_DROWNED, given: [{ grow: 0 }] },
  drowned_baby_clothes: { ...SMALL_DROWNED, given: [{ grow: 0.25 }] },
  piglin: { classes: ['monster/piglin/AdultPiglinModel', ...PIGLIN], method: 'createBodyLayer', bones: LIMBS },
  piglin_baby: { classes: ['monster/piglin/BabyPiglinModel', ...PIGLIN], method: 'createBodyLayer', bones: LIMBS },
  fox: { ...FOUR_LEGS, classes: ['animal/fox/AdultFoxModel', 'animal/fox/FoxModel'] },
  fox_baby: { ...FOUR_LEGS, classes: ['animal/fox/BabyFoxModel', 'animal/fox/FoxModel'] },
  fox_sitting: { ...FOUR_LEGS, posed: 'fox', own: ['right_hind_leg', 'left_hind_leg'], classes: ['animal/fox/AdultFoxModel', 'animal/fox/FoxModel'], bones: ['body', 'head', ...PAWS], turned: SITTING_FOX },
  fox_sleeping: { ...FOUR_LEGS, posed: 'fox', own: ['', 'head'], classes: ['animal/fox/AdultFoxModel', 'animal/fox/FoxModel'], bones: ['head', 'tail'], without: PAWS, turned: SLEEPING_FOX },
  fox_sitting_baby: { ...FOUR_LEGS, posed: 'fox_baby', classes: ['animal/fox/BabyFoxModel', 'animal/fox/FoxModel'], bones: ['body', 'head', ...PAWS], turned: SITTING_CUB },
  fox_sleeping_baby: { ...FOUR_LEGS, posed: 'fox_baby', own: ['', 'head'], classes: ['animal/fox/BabyFoxModel', 'animal/fox/FoxModel'], bones: ['head'], without: PAWS, turned: SLEEPING_CUB },
  bee: { ...BEE, classes: ['animal/bee/AdultBeeModel', 'animal/bee/BeeModel'], waves: beating(-0.2618) },
  bee_baby: { ...BEE, classes: ['animal/bee/BabyBeeModel', 'animal/bee/BeeModel'], waves: beating(0.3491) },
  phantom: {
    ...PHANTOM,
    bones: ['body', 'left_wing_base', 'left_wing_tip', 'right_wing_base', 'right_wing_tip', 'head'],
    waves: hovering(7.448451, { left_wing_base: flapping(1), left_wing_tip: flapping(1), right_wing_base: flapping(-1), right_wing_tip: flapping(-1) })
  },
  phantom_eyes: { ...PHANTOM, bones: ['body', 'head'], without: ['body', 'tail_base', 'tail_tip', 'left_wing_base', 'left_wing_tip', 'right_wing_base', 'right_wing_tip'] },
  axolotl: { classes: ['animal/axolotl/AdultAxolotlModel'], method: 'createBodyLayer', bones: ['head', 'tail', ...PAWS], waves: AXOLOTL },
  axolotl_baby: { classes: ['animal/axolotl/BabyAxolotlModel'], method: 'createBodyLayer', bones: ['head', 'tail'], waves: hovering(0.075 * 180 / Math.PI, { tail: [[1, 0.5]] }) },
  goat: { ...FOUR_LEGS, classes: ['animal/goat/GoatModel', 'QuadrupedModel'], bones: ['head', 'nose', ...PAWS] },
  goat_baby: { ...FOUR_LEGS, classes: ['animal/goat/BabyGoatModel', 'animal/goat/GoatModel', 'QuadrupedModel'] },
  strider: { ...STRIDER, classes: ['monster/strider/AdultStriderModel', 'monster/strider/StriderModel'] },
  strider_baby: { ...STRIDER, classes: ['monster/strider/BabyStriderModel', 'monster/strider/StriderModel'] },
  strider_saddle: { ...STRIDER, classes: ['monster/strider/AdultStriderModel', 'monster/strider/StriderModel'], over: OVER, bones: ['body'], without: ['right_leg', 'left_leg', ...BRISTLES], waves: { ...STRIDER.waves, bones: { body: STRIDER.waves.bones.body } } },
  warden: { ...WARDEN, method: 'createBodyLayer' },
  warden_glow: { ...WARDEN, method: 'createBioluminescentLayer' },
  allay: {
    classes: ['animal/allay/AllayModel'],
    method: 'createBodyLayer',
    bones: ['head', 'right_wing', 'left_wing'],
    turned: { right_arm: [0, 0, 0.436], left_arm: [0, 0, -0.436] },
    waves: hovering(20, { right_wing: [[0, 0, 1, 0, 0.436], [1, 0.15 * Math.PI, 1, 0, -Math.PI / 4]], left_wing: [[0, 0, 1, 0, 0.436], [1, -0.15 * Math.PI, 1, 0, Math.PI / 4]] })
  },
  frog: { classes: ['animal/frog/FrogModel'], method: 'createBodyLayer', bones: ['body', 'right_arm', 'left_arm', 'right_leg', 'left_leg'], without: ['tongue', 'croaking_body'], walk: ['FrogAnimation', 'FROG_WALK'] },
  pillager: { ...ILLAGER, bones: LIMBS, without: ['hat', 'arms', 'left_shoulder'], waves: walking({ ...STROLLING, right_arm: [[0, -1]], left_arm: [[0, 1]] }) },
  illager: { ...ILLAGER, bones: ['head', 'right_leg', 'left_leg'], without: ['hat', 'right_arm', 'left_arm'], waves: walking(STROLLING) },
  illusioner: { ...ILLAGER, bones: ['head', 'right_leg', 'left_leg'], without: ['right_arm', 'left_arm'], waves: walking(STROLLING) },
  wandering_trader: { classes: ['npc/VillagerModel'], method: 'createBodyModel', size: [64, 64], scale: 0.9375, bones: ['head', 'right_leg', 'left_leg'], waves: walking(STROLLING) },
  hoglin: { ...HOGLIN, classes: ['monster/hoglin/HoglinModel'] },
  hoglin_baby: { ...HOGLIN, classes: ['monster/hoglin/BabyHoglinModel', 'monster/hoglin/HoglinModel'] },
  ravager: { classes: ['monster/ravager/RavagerModel'], method: 'createBodyLayer', bones: ['neck', 'head', ...PAWS], waves: walking(paws(0.4)) },
  panda: { ...PANDA, classes: GROWN_PANDA },
  panda_sitting: { ...PANDA, posed: 'panda', own: ['right_hind_leg'], classes: GROWN_PANDA, turned: SITTING_PANDA },
  panda_lying: { ...PANDA, posed: 'panda', classes: GROWN_PANDA, turned: onItsBack(27.232), waves: PADDLING },
  panda_baby: { ...PANDA, classes: ['animal/panda/BabyPandaModel', ...GROWN_PANDA] },
  dolphin: { ...DOLPHIN, classes: ['animal/dolphin/DolphinModel'], bones: ['left_fin', 'right_fin', 'tail', 'tail_fin'] },
  dolphin_baby: { ...DOLPHIN, classes: ['animal/dolphin/BabyDolphinModel', 'animal/dolphin/DolphinModel'], bones: ['left_fin', 'right_fin', 'tail', 'tail_fin'] },
  turtle: { ...TURTLE, classes: ['animal/turtle/AdultTurtleModel', 'animal/turtle/TurtleModel', 'QuadrupedModel'], without: ['egg_belly'] },
  turtle_baby: { ...TURTLE, classes: ['animal/turtle/BabyTurtleModel', 'animal/turtle/TurtleModel', 'QuadrupedModel'] },
  cod: { classes: ['animal/fish/CodModel'], method: 'createBodyLayer', bones: ['tail_fin'], waves: tail('tail_fin', 0.45) },
  salmon_small: { ...SALMON, scale: 0.5 },
  salmon: SALMON,
  salmon_large: { ...SALMON, scale: 1.5 },
  // The second shape of each has the pattern. The game makes it 0.008 larger, which is too little to tell two stands apart from afar.
  ...Object.fromEntries(['small', 'large'].flatMap(size => ['', '_pattern'].map(over => [`tropical_fish_${size}${over}`, {
    classes: [`animal/fish/TropicalFish${size === 'small' ? 'Small' : 'Large'}Model`],
    method: 'createBodyLayer',
    given: [{ grow: over ? 0.05 : 0 }],
    bones: ['tail'],
    waves: tail('tail', 0.45)
  }]))),
  pufferfish_small: { classes: ['animal/fish/PufferfishSmallModel'], method: 'createBodyLayer', bones: [] },
  pufferfish_mid: { classes: ['animal/fish/PufferfishMidModel'], method: 'createBodyLayer', bones: [] },
  pufferfish_big: { classes: ['animal/fish/PufferfishBigModel'], method: 'createBodyLayer', bones: [] },
  llama: { ...FOUR_LEGS, classes: ['animal/llama/LlamaModel'], given: [{ grow: 0 }], without: ['right_chest', 'left_chest'] },
  llama_baby: { ...FOUR_LEGS, classes: ['animal/llama/BabyLlamaModel', 'animal/llama/LlamaModel'], given: [{ grow: 0 }], without: ['right_chest', 'left_chest'] },
  // What a trader puts on one has nothing for the legs.
  llama_decor: { ...DECOR, classes: ['animal/llama/LlamaModel'], given: [{ grow: 0.5 }] },
  llama_baby_decor: { ...DECOR, classes: ['animal/llama/BabyLlamaModel', 'animal/llama/LlamaModel'], given: [{ grow: 0.2 }] },
  polar_bear: { ...FOUR_LEGS, classes: ['animal/polarbear/PolarBearModel', 'QuadrupedModel'] },
  polar_bear_baby: { ...FOUR_LEGS, classes: ['animal/polarbear/BabyPolarBearModel', 'animal/polarbear/PolarBearModel', 'QuadrupedModel'] },
  husk: { classes: ['HumanoidModel'], method: 'createMesh', given: [{ grow: 0 }, 0], size: [64, 64], scale: 1.0625, bones: LIMBS },
  stray_clothes: { classes: ['HumanoidModel'], method: 'createMesh', given: [{ grow: 0.25 }, 0], size: [64, 32], bones: LIMBS },
  parrot: {
    classes: ['animal/parrot/ParrotModel'],
    method: 'createBodyLayer',
    bones: ['head', 'left_wing', 'right_wing'],
    waves: { ...hovering(FLUTTER, { left_wing: fluttering(-1), right_wing: fluttering(1) }), rest: 0 }
  },
  vex: {
    classes: ['monster/vex/VexModel'],
    method: 'createBodyLayer',
    bones: ['head', 'left_wing', 'right_wing'],
    turned: { body: [0.1571, 0, 0], right_arm: [0, 0, 0.6283], left_arm: [0, 0, -0.6283] },
    waves: hovering(45.836624, {
      left_wing: [[1, 0.2827, 1, 0, 1.0996], [0, 0, 1, 0, 0.4712], [2, 0, 1, 0, -0.4712]],
      right_wing: [[1, -0.2827, 1, 0, -1.0996], [0, 0, 1, 0, 0.4712], [2, 0, 1, 0, 0.4712]]
    })
  },
  tadpole: { classes: ['animal/frog/TadpoleModel'], method: 'createBodyLayer', bones: ['tail'], waves: hovering(0.3 * 180 / Math.PI, { tail: [[1, -0.25, 1, -Math.PI / 2]] }) },
  camel: { ...CAMEL, classes: ['animal/camel/AdultCamelModel', 'animal/camel/CamelModel'], walk: ['CamelAnimation', 'CAMEL_WALK', 'root', 'tail', ...EARS] },
  camel_baby: { ...CAMEL, classes: ['animal/camel/BabyCamelModel', 'animal/camel/CamelModel'], walk: ['CamelBabyAnimation', 'CAMEL_BABY_WALK', 'root', 'body', 'tail', ...EARS] },
  camel_sitting: { ...CAMEL, posed: 'camel', own: ['', ...LOWER], classes: ['animal/camel/AdultCamelModel', 'animal/camel/CamelModel'], turned: SITTING_CAMEL },
  camel_sitting_baby: { ...CAMEL, posed: 'camel_baby', own: ['', ...LOWER], classes: ['animal/camel/BabyCamelModel', 'animal/camel/CamelModel'], turned: SITTING_SMALL_CAMEL },
  camel_saddle: { ...CAMEL_SADDLE, walk: ['CamelAnimation', 'CAMEL_WALK', 'root', 'tail', ...EARS] },
  camel_saddle_sitting: { ...CAMEL_SADDLE, posed: 'camel_saddle', own: ['', 'head'], turned: { body: SITTING_CAMEL.body } },
  sniffer: { ...SNIFFER, classes: ['animal/sniffer/SnifferModel'] },
  sniffer_baby: { ...SNIFFER, classes: ['animal/sniffer/SniffletModel', 'animal/sniffer/SnifferModel'] },
  // The young ones games before 26.1 have as small grown ones. A part that a layer over it hides isn't there, and neither is one of such a layer that shows nothing.
  sheep_baby: LAMB,
  sheep_baby_below: { ...LAMB, without: ['body'] },
  sheep_baby_wool: { ...LAMB, over: OVER },
  rabbit_baby: KIT,
  cat_baby: { ...KITTEN, waves: walking(paws(1)) },
  cat_sitting_baby: { ...KITTEN, posed: 'cat_baby', own: [''], turned: SITTING_KITTEN },
  cat_collar_baby: { ...KITTEN, over: OVER, bones: [], without: ['head', ...PAWS, 'tail1'] },
  cat_collar_sitting_baby: { ...KITTEN, posed: 'cat_collar_baby', own: [''], over: OVER, bones: [], without: ['head', ...PAWS, 'tail1'], turned: { body: SITTING_KITTEN.body } },
  horse_baby: FOAL,
  horse_baby_white: { ...MARKED_FOAL, without: ['body', 'tail', 'head_parts', ...EARS] },
  horse_baby_whitefield: { ...MARKED_FOAL, bones: ['head_parts'], without: [...PAWS, 'tail', 'head_parts', ...EARS], waves: undefined },
  horse_baby_whitedots: { ...MARKED_FOAL, without: ['tail', ...EARS] },
  horse_baby_blackdots: { ...MARKED_FOAL, bones: PAWS, without: ['tail', 'head_parts', 'head', ...EARS] },
  donkey_baby: {
    ...FOAL,
    classes: ['animal/equine/BabyDonkeyModel', 'animal/equine/DonkeyModel', 'animal/equine/AbstractEquineModel'],
    method: 'createBabyLayer',
    given: [],
    size: [0, 0],
    turned: { head_parts: [0, 0, 0], tail: [-Math.PI / 12, 0, 0] },
    without: ['right_chest', 'left_chest']
  },
  villager_baby: CHILD,
  villager_baby_clothes: { ...CHILD, over: OVER, bones: ['right_leg', 'left_leg'], without: HATS },
  zombie_villager_baby: SICK_CHILD,
  zombie_villager_baby_clothes: { ...SICK_CHILD, over: OVER, bones: LIMBS.filter(name => name !== 'head'), without: HATS },
  wolf: { ...WOLF, waves: PADDING },
  wolf_angry: { ...WOLF, posed: 'wolf', turned: { tail: [TAILS.angry, 0, 0] }, waves: STALKING },
  wolf_tame: { ...WOLF, posed: 'wolf', turned: { tail: [TAILS.tame, 0, 0] }, waves: PADDING },
  wolf_sitting: { ...WOLF, posed: 'wolf', own: ['', 'right_hind_leg', 'tail'], bones: ['upper_body', ...WOLF.bones], turned: SITTING_WOLF },
  wolf_baby: { ...SMALL_WOLF, turned: { tail: [TAILS.wild, 0, 0] }, waves: PADDING },
  wolf_angry_baby: { ...SMALL_WOLF, posed: 'wolf_baby', turned: { tail: [TAILS.angry, 0, 0] }, waves: STALKING },
  wolf_tame_baby: { ...SMALL_WOLF, posed: 'wolf_baby', turned: { tail: [TAILS.tame, 0, 0] }, waves: PADDING },
  wolf_sitting_baby: { ...SMALL_WOLF, posed: 'wolf_baby', own: ['', 'tail'], turned: SITTING_PUP },
  wolf_collar: COLLAR,
  wolf_collar_sitting: { ...COLLAR, posed: 'wolf_collar', bones: ['upper_body'], turned: { upper_body: SITTING_WOLF.upper_body } },
  wolf_collar_baby: SMALL_COLLAR,
  wolf_collar_sitting_baby: { ...SMALL_COLLAR, posed: 'wolf_collar_baby', own: [''], turned: { body: SITTING_PUP.body } },
  wolf_armor: { ...WOLF_ARMOR, bones: ['head'] },
  wolf_armor_sitting: { ...WOLF_ARMOR, posed: 'wolf_armor', own: [''], bones: ['upper_body', 'head'], turned: { body: SITTING_WOLF.body, upper_body: SITTING_WOLF.upper_body } },
  boat: { ...HULL, classes: ['object/boat/BoatModel'], method: 'createBoatModel', afloat: { rows: PADDLES, dry: true } },
  raft: { ...HULL, classes: ['object/boat/RaftModel'], method: 'createRaftModel', afloat: { rows: PADDLES } },
  boat_chest: { ...ON_BOARD, classes: ['object/boat/BoatModel'], method: 'createChestBoatModel', without: ['bottom', 'back', 'front', 'right', 'left', ...HULL.bones] },
  raft_chest: { ...ON_BOARD, classes: ['object/boat/RaftModel'], method: 'createChestRaftModel', without: ['bottom', ...HULL.bones] },
  // On stands each bone has its sides one by one: what is below, and four for each of its boxes, of which the wind has two (`panes` in engine/textures/bones.calx).
  wind_charge: { classes: ['object/projectile/WindChargeModel'], method: 'createBodyLayer', bones: ['wind', 'wind_charge'], panes: 1 + 2 * 4 + 1 + 4 }
}

const CLIMATES = ['temperate', 'cold', 'warm']
// The coats of wolves besides the one that is as old as they are, and how the number of a look says what a wolf is besides.
const COATS = ['ashen', 'black', 'chestnut', 'rusty', 'snowy', 'spotted', 'striped', 'woods']
const ANGRY = 9
const TAME = 18
const SITS = 36
// The kinds of cats, the first being the one of which nothing is said, and what more their numbers say.
const CATS = ['black', 'tabby', 'red', 'siamese', 'british_shorthair', 'calico', 'persian', 'ragdoll', 'white', 'jellie', 'all_black']
const CAT_TAME = 16
const CAT_SITS = 32
const FOX_SITS = 2
const FOX_SLEEPS = 4
const PANDA_SITS = 8
const PANDA_LIES = 16
// Two of a panda's genes only show if it has them twice (`Panda.Gene.getVariantFromGenes`): brown, 4, and weak, 5. What it has as its other gene.
const BROWN_TOO = 32
const WEAK_TOO = 64
const GENES = [
  { kinds: [...[0, BROWN_TOO, WEAK_TOO], 4, 4 + WEAK_TOO, 5, 5 + BROWN_TOO] },
  { kinds: [4 + BROWN_TOO], gene: 'brown', whole: true },
  { kinds: [5 + WEAK_TOO], gene: 'weak' },
  ...[[1, 'lazy'], [2, 'worried'], [3, 'playful'], [6, 'aggressive']].map(([kind, gene]) => ({ kinds: [kind, kind + BROWN_TOO, kind + WEAK_TOO], gene }))
]
const BIOMES = ['desert', 'jungle', 'plains', 'savanna', 'snow', 'swamp', 'taiga']

/**
 * What the engine has to know of a mob besides its looks: what of its data says which look it has (`says`) and whether it is a baby, both by minecraft-data's names,
 * and what it is `like` if it does more than walk: the arms of a `skeleton` aim, those of a `zombie` are stretched out, and a `cube` is squeezed when it jumps and lands,
 * and has 1 as its look with something inside it. A `mount` wears what is in `GEAR`.
 * A `cushion` lies the way it was put down, one of four, and nobody steers it.
 * A `piglin`, a `shooter` and an `allay` hold something, a `carrier` has a golem's hands for it, and a `fox` its mouth. A variant is the number of an entry in one of the
 * server's registries, which a data pack can change. `among` names that registry and its entries as `LOOKS` counts them. The first is what a mob is if nothing is said, or
 * if it is one of a data pack. What else its data says can make it another look (`also`): by which key, whether that has a `bit`, `is` a number or is a time `until` which it is
 * so, and how much that adds to the look's number. With `dye`, the key of the color its collar has and the usual one. With `acts`, the key of what it is at, as a number of the `acts` of its shapes from 1 on. The fifth is what it does by itself while it is at nothing (`RESTING` in engine/likeness.calx). With `strides`, how far its legs come for a block it goes and in a tick at most, if its class has an `updateWalkAnimation` of its own.
 */
export const TYPES = {
  copper_golem: { says: 'weather_state', like: 'carrier', acts: 'copper_golem_state' },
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
  sulfur_cube: { baby: true, like: 'cube' },
  cushion: { says: 'color', like: 'cushion' },
  squid: { baby: true, like: 'squid' },
  // It is dark for some seconds after it was hit.
  glow_squid: { baby: true, like: 'squid', also: [['dark_ticks_remaining', 'over', 5, 1]] },
  drowned: { baby: true, like: 'zombie' },
  piglin: { baby: true, like: 'piglin' },
  piglin_brute: { like: 'piglin' },
  fox: { says: 'type', baby: true, like: 'fox', also: [['flags', 'bit', 1, FOX_SITS], ['flags', 'bit', 32, FOX_SLEEPS]] },
  bee: { says: 'flags', baby: true },
  phantom: {},
  axolotl: { says: 'variant', baby: true },
  goat: { baby: true },
  strider: { says: 'suffocating', baby: true, like: 'mount' },
  warden: {},
  allay: { like: 'allay' },
  frog: { says: 'variant', among: ['frog_variant', 'temperate', 'warm', 'cold'], strides: [25, 1] },
  pillager: { like: 'shooter' },
  wandering_trader: {},
  hoglin: { baby: true },
  zoglin: { baby: true },
  ravager: {},
  panda: { says: 'main_gene', baby: true, also: [['flags', 'bit', 8, PANDA_SITS], ['flags', 'bit', 16, PANDA_LIES], ['hidden_gene', 'is', 4, BROWN_TOO], ['hidden_gene', 'is', 5, WEAK_TOO]] },
  dolphin: { baby: true },
  turtle: { baby: true },
  cod: {},
  // A small one is 0, but the server says nothing of one of the usual size.
  salmon: { says: 'type', usual: 1 },
  pufferfish: { says: 'puff_state' },
  vindicator: {},
  evoker: {},
  illusioner: {},
  llama: { says: 'variant', baby: true },
  polar_bear: { baby: true },
  husk: { baby: true, like: 'zombie' },
  stray: { like: 'skeleton' },
  trader_llama: { says: 'variant', baby: true },
  parrot: { says: 'variant' },
  vex: { says: 'flags' },
  tadpole: {},
  // `Pose.SITTING` has the number 10.
  camel: { baby: true, like: 'mount', strides: [6, 1], also: [['pose', 'is', 10, 1]] },
  camel_husk: { like: 'mount', strides: [6, 1], also: [['pose', 'is', 10, 1]] },
  sniffer: { baby: true },
  tropical_fish: { says: 'type_variant' },
  sheep: { baby: true, also: [['wool', 'bit', 16, 1]], dye: ['wool', 0] },
  mooshroom: { says: 'type', baby: true },
  rabbit: { says: 'type', baby: true },
  ocelot: { baby: true },
  cat: { says: 'variant', baby: true, among: ['cat_variant', ...CATS], also: [['flags', 'bit', 4, CAT_TAME], ['flags', 'bit', 1, CAT_SITS]], dye: ['collar_color', 14] },
  horse: { says: 'type_variant', baby: true },
  donkey: { baby: true },
  mule: { baby: true },
  skeleton_horse: { baby: true },
  zombie_horse: { baby: true },
  // What it wears by the place it is from, and in the plains if nothing is said (`VillagerType`).
  villager: { says: 'villager_data', usual: 2, baby: true },
  zombie_villager: { says: 'villager_data', usual: 2, baby: true, like: 'zombie' },
  zombie: { baby: true, like: 'zombie' },
  zombified_piglin: { baby: true, like: 'zombie' },
  wolf: {
    says: 'variant',
    baby: true,
    like: 'mount',
    among: ['wolf_variant', 'pale', ...COATS],
    also: [['anger_end_time', 'until', 0, ANGRY], ['flags', 'bit', 4, TAME], ['flags', 'bit', 1, SITS]],
    dye: ['collar_color', 14]
  }
}

// What the game colors the gray pictures of tropical fish with (`CommonColors.TEXTURE_TINT_COLORS`), and their patterns (`TropicalFish.Pattern`).
const DYES = {
  white: 0xF9FFFE,
  orange: 0xF9801D,
  magenta: 0xC74EBD,
  light_blue: 0x3AB3DA,
  yellow: 0xFED83D,
  lime: 0x80C71F,
  pink: 0xF38BAA,
  gray: 0x474F52,
  light_gray: 0x9D9D97,
  cyan: 0x169C9C,
  purple: 0x8932B8,
  blue: 0x3C44AA,
  brown: 0x835432,
  green: 0x5E7C16,
  red: 0xB02E26,
  black: 0x1D1D21
}
const PATTERNS = { small: ['kob', 'sunstreak', 'snooper', 'dasher', 'brinely', 'spotty'], large: ['flopper', 'stripey', 'glitter', 'blockfish', 'betty', 'clayfish'] }
// Nine in ten that the world makes are one of these (`TropicalFish.COMMON_VARIANTS`), but for the first, which stands for all others.
const FISH = `kob white white, stripey orange gray, flopper gray gray, flopper gray blue, clayfish white gray, sunstreak blue gray, kob orange white, spotty pink light_blue,
  blockfish purple yellow, clayfish white red, spotty white yellow, glitter white gray, clayfish white orange, dasher cyan pink, brinely lime light_blue, betty red white,
  snooper gray red, blockfish red white, flopper white yellow, kob red white, sunstreak gray white, dasher cyan yellow, flopper yellow yellow`.split(',').map(f => f.trim().split(' '))

/**
 * What a mob looks like: its type, for which of what it `says` (0 if nothing, and a yes is 1), whether as a baby, the first protocol that has it, how far its shadow
 * reaches (what its renderer tells `MobRenderer`), how high it is where its type doesn't say it, and its layers, one over the other: each a picture on a shape, and
 * whether it shines in the dark. One that `runs` has its picture go so many dots to the side in each tick, and one that is `unshaded` is as bright on all sides as what looks up. One with a `color` has that times its picture, and one that is `dyed` has that of its mob's `collar`, which stays as it is when the mob turns red, or of its `wool`. A layer without a picture is what the mob has inside, in the middle of that shape. A mob that older games have too has no look for 0,
 * and is drawn by them.
 */
// Since 26.1 the young have shapes of their own, and are no small grown ones any more. These had one from the start.
const YOUNG = 775
const YOUNG_ALREADY = ['sniffer', 'happy_ghast', 'nautilus', 'sulfur_cube']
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
  }))),
  // By the numbers of `DyeColor`.
  ...Object.keys(DYES).map((color, kind) => ({ type: 'cushion', kinds: [kind], since: 777, shadow: 0, layers: [{ shape: 'cushion', picture: `cushion/${color}_cushion` }] })),
  ...['', '_baby'].map(age => ({
    type: 'drowned',
    kinds: [0],
    baby: !!age,
    since: 393,
    shadow: age ? 0.25 : 0.5,
    layers: [{ shape: `drowned${age}`, picture: `zombie/drowned${age}` }, { shape: `drowned${age}_clothes`, picture: `zombie/drowned_outer_layer${age}` }]
  })),
  { type: 'piglin', kinds: [0], since: 735, shadow: 0.5, layers: [{ shape: 'piglin', picture: 'piglin/piglin' }] },
  { type: 'piglin', kinds: [0], baby: true, since: 735, shadow: 0.25, layers: [{ shape: 'piglin_baby', picture: 'piglin/piglin_baby' }] },
  { type: 'piglin_brute', kinds: [0], since: 751, shadow: 0.5, layers: [{ shape: 'piglin', picture: 'piglin/piglin_brute' }] },
  ...['fox', 'fox_snow'].flatMap((picture, kind) => ['', '_baby'].flatMap(age => [['', 0], ['_sitting', FOX_SITS], ['_sleeping', FOX_SLEEPS, FOX_SITS + FOX_SLEEPS]].map(([how, ...adds]) =>
    ({ type: 'fox', kinds: adds.map(n => kind + n), baby: !!age, since: 477, shadow: age ? 0.2 : 0.4, layers: [{ shape: `fox${how}${age}`, picture: `fox/${picture}${age}`, ...how === '_sleeping' && { face: `fox/${picture}_sleep${age}` } }] })))),
  // A bee's bits: 2 rolls, 4 has stung, 8 carries nectar.
  ...['bee', 'bee_nectar'].flatMap((picture, nectar) => ['', '_baby'].map(age => ({
    type: 'bee',
    kinds: [0, 2, 4, 6].map(bits => bits + 8 * nectar),
    baby: !!age,
    since: 573,
    shadow: age ? 0.2 : 0.4,
    layers: [{ shape: `bee${age}`, picture: `bee/${picture}${age}` }]
  }))),
  { type: 'phantom', kinds: [0], since: 393, shadow: 0.75, layers: [{ shape: 'phantom', picture: 'phantom/phantom' }, { shape: 'phantom_eyes', picture: 'phantom/phantom_eyes', shines: true }] },
  ...['lucy', 'wild', 'gold', 'cyan', 'blue'].flatMap((color, kind) => ['', '_baby'].map(age => ({
    type: 'axolotl',
    kinds: [kind],
    baby: !!age,
    since: 755,
    shadow: age ? 0.25 : 0.5,
    layers: [{ shape: `axolotl${age}`, picture: `axolotl/axolotl_${color}${age}` }]
  }))),
  ...['', '_baby'].map(age => ({ type: 'goat', kinds: [0], baby: !!age, since: 755, shadow: age ? 0.35 : 0.7, layers: [{ shape: `goat${age}`, picture: `goat/goat${age}` }] })),
  // One out of lava is cold.
  ...['strider', 'strider_cold'].flatMap((picture, kind) => ['', '_baby'].map(age => ({ type: 'strider', kinds: [kind], baby: !!age, since: 735, shadow: age ? 0.25 : 0.5, layers: [{ shape: `strider${age}`, picture: `strider/${picture}${age}` }] }))),
  { type: 'warden', kinds: [0], since: 759, shadow: 0.9, layers: [{ shape: 'warden', picture: 'warden/warden' }, { shape: 'warden_glow', picture: 'warden/warden_bioluminescent_layer', shines: true }] },
  { type: 'allay', kinds: [0], since: 759, shadow: 0.4, layers: [{ shape: 'allay', picture: 'allay/allay', shines: true }] },
  ...['temperate', 'warm', 'cold'].map((climate, kind) => ({ type: 'frog', kinds: [kind], since: 759, shadow: 0.3, layers: [{ shape: 'frog', picture: `frog/frog_${climate}` }] })),
  { type: 'pillager', kinds: [0], since: 477, shadow: 0.5, layers: [{ shape: 'pillager', picture: 'illager/pillager' }] },
  { type: 'wandering_trader', kinds: [0], since: 477, shadow: 0.5, layers: [{ shape: 'wandering_trader', picture: 'wandering_trader/wandering_trader' }] },
  ...['hoglin', 'zoglin'].flatMap(type => ['', '_baby'].map(age => ({ type, kinds: [0], baby: !!age, since: 735, shadow: age ? 0.35 : 0.7, layers: [{ shape: `hoglin${age}`, picture: `hoglin/${type}${age}` }] }))),
  { type: 'ravager', kinds: [0], since: 477, shadow: 1.1, layers: [{ shape: 'ravager', picture: 'illager/ravager' }] },
  ...GENES.flatMap(({ kinds, gene, whole }) => ['', '_baby'].flatMap(age => (age ? [['', 0, PANDA_SITS, PANDA_LIES, PANDA_LIES + PANDA_SITS]] : [['', 0], ['_sitting', PANDA_SITS], ['_lying', PANDA_LIES, PANDA_LIES + PANDA_SITS]]).map(([how, ...adds]) => ({
    type: 'panda',
    kinds: kinds.flatMap(kind => adds.map(n => kind + n)),
    baby: !!age,
    since: 477,
    shadow: age ? 0.45 : 0.9,
    // A brown one is brown all over.
    layers: [{ shape: `panda${how}${age}`, picture: `panda/panda${age}`, ...gene && { [whole ? 'picture' : 'face']: `panda/${age ? `${gene}_panda_baby` : `panda_${gene}`}` } }]
  })))),
  ...['dolphin', 'turtle'].flatMap(type => ['', '_baby'].map(age => ({ type, kinds: [0], baby: !!age, since: 393, shadow: age ? 0.35 : 0.7, layers: [{ shape: `${type}${age}`, picture: `${type}/${type}${age}` }] }))),
  { type: 'cod', kinds: [0], since: 393, shadow: 0.3, layers: [{ shape: 'cod', picture: 'fish/cod' }] },
  ...['salmon_small', 'salmon', 'salmon_large'].map((shape, kind) => ({ type: 'salmon', kinds: [kind], since: 393, shadow: 0.4, layers: [{ shape, picture: 'fish/salmon' }] })),
  ...['small', 'mid', 'big'].map((size, kind) => ({ type: 'pufferfish', kinds: [kind], since: 393, shadow: 0.1 + 0.1 * kind, layers: [{ shape: `pufferfish_${size}`, picture: 'fish/pufferfish' }] })),
  ...[['vindicator', 315], ['evoker', 315], ['illusioner', 335]].map(([type, since]) => ({ type, kinds: [0], since, shadow: 0.5, layers: [{ shape: type === 'illusioner' ? type : 'illager', picture: `illager/${type}` }] })),
  ...['creamy', 'white', 'brown', 'gray'].flatMap((color, kind) => ['', '_baby'].flatMap(age => [['llama', 315], ['trader_llama', 477]].map(([type, since]) => ({
    type,
    kinds: [kind],
    baby: !!age,
    since,
    shadow: age ? 0.35 : 0.7,
    layers: [{ shape: `llama${age}`, picture: `llama/llama_${color}${age}` }, ...type === 'llama' ? [] : [{ shape: `llama${age}_decor`, picture: `equipment/llama_body/trader_llama${age}` }]]
  })))),
  ...['', '_baby'].map(age => ({ type: 'polar_bear', kinds: [0], baby: !!age, since: 210, shadow: age ? 0.45 : 0.9, layers: [{ shape: `polar_bear${age}`, picture: `bear/polarbear${age}` }] })),
  { type: 'husk', kinds: [0], since: 210, shadow: 0.5, layers: [{ shape: 'husk', picture: 'zombie/husk' }] },
  { type: 'husk', kinds: [0], baby: true, since: 210, shadow: 0.25, layers: [{ shape: 'frostbite_baby', picture: 'zombie/husk_baby' }] },
  { type: 'stray', kinds: [0], since: 210, shadow: 0.5, layers: [{ shape: 'bogged_sheared', picture: 'skeleton/stray' }, { shape: 'stray_clothes', picture: 'skeleton/stray_overlay' }] },
  ...['red_blue', 'blue', 'green', 'yellow_blue', 'grey'].map((color, kind) => ({ type: 'parrot', kinds: [kind], since: 335, shadow: 0.3, layers: [{ shape: 'parrot', picture: `parrot/parrot_${color}` }] })),
  // It is red in the face while it charges.
  ...['vex', 'vex_charging'].map((picture, kind) => ({ type: 'vex', kinds: [kind], since: 315, shadow: 0.3, layers: [{ shape: 'vex', picture: `illager/${picture}`, shines: true }] })),
  { type: 'tadpole', kinds: [0], since: 759, shadow: 0.14, layers: [{ shape: 'tadpole', picture: 'tadpole/tadpole' }] },
  ...['', '_sitting'].flatMap((how, kind) => [
    ...['', '_baby'].map(age => ({ type: 'camel', kinds: [kind], baby: !!age, since: 761, shadow: age ? 0.35 : 0.7, layers: [{ shape: `camel${how}${age}`, picture: `camel/camel${age}` }] })),
    { type: 'camel_husk', kinds: [kind], since: 774, shadow: 0.7, layers: [{ shape: `camel${how}`, picture: 'camel/camel_husk' }] }
  ]),
  ...['', '_baby'].map(age => ({ type: 'sniffer', kinds: [0], baby: !!age, since: 762, shadow: age ? 0.55 : 1.1, layers: [{ shape: `sniffer${age}`, picture: `sniffer/${age ? 'snifflet' : 'sniffer'}` }] })),
  ...FISH.map(([pattern, own, other]) => {
    const size = PATTERNS.small.includes(pattern) ? 'small' : 'large'
    const [at, picture] = [PATTERNS[size].indexOf(pattern), `fish/tropical_${size === 'small' ? 'a' : 'b'}`]
    const dyes = Object.keys(DYES)
    return {
      type: 'tropical_fish',
      // `TropicalFish.packVariant`
      kinds: [(size === 'small' ? 0 : 1) + at * 256 + dyes.indexOf(own) * 65536 + dyes.indexOf(other) * 16777216],
      since: 393,
      shadow: 0.15,
      layers: [{ shape: `tropical_fish_${size}`, picture, color: DYES[own] }, { shape: `tropical_fish_${size}_pattern`, picture: `${picture}_pattern_${at + 1}`, color: DYES[other] }]
    }
  }),
  // Lambs with their wool and without it.
  { type: 'sheep', kinds: [0], baby: true, since: YOUNG, shadow: 0.35, layers: [{ shape: 'sheep_baby_below', picture: 'sheep/sheep_baby' }, { shape: 'sheep_baby_wool', picture: 'sheep/sheep_wool_baby', dyed: 'wool' }] },
  { type: 'sheep', kinds: [1], baby: true, since: YOUNG, shadow: 0.35, layers: [{ shape: 'sheep_baby', picture: 'sheep/sheep_baby' }] },
  ...['red', 'brown'].map((color, kind) => ({ type: 'mooshroom', kinds: [kind], baby: true, since: YOUNG, shadow: 0.35, layers: [{ shape: 'cow_baby', picture: `cow/mooshroom_${color}_baby` }] })),
  ...[['brown', 0], ['white', 1], ['black', 2], ['white_splotched', 3], ['gold', 4], ['salt', 5], ['caerbannog', 99]].map(([color, kind]) =>
    ({ type: 'rabbit', kinds: [kind], baby: true, since: YOUNG, shadow: 0.15, layers: [{ shape: 'rabbit_baby', picture: `rabbit/rabbit_${color}_baby` }] })),
  // Up to 1.16.5 the grown one is a squid. The two share their models, also those in red: it is hurt while it still shines.
  ...['', '_baby'].flatMap(age => [1, 0].map(kind => ({ type: 'glow_squid', kinds: [kind], baby: !!age, since: 755, shadow: age ? 0.35 : 0.7, layers: [{ shape: `squid${age}`, picture: `squid/glow_squid${age}`, ...!kind && { shines: true } }] }))),
  { type: 'squid', kinds: [0], baby: true, since: YOUNG, shadow: 0.35, layers: [{ shape: 'squid_baby', picture: 'squid/squid_baby' }] },
  { type: 'ocelot', kinds: [0], baby: true, since: YOUNG, shadow: 0.2, layers: [{ shape: 'cat_baby', picture: 'cat/ocelot_baby' }] },
  ...CATS.flatMap((cat, kind) => [[0, 'cat_baby'], [CAT_TAME, 'cat_baby', 'cat_collar_baby'], [CAT_TAME + CAT_SITS, 'cat_sitting_baby', 'cat_collar_sitting_baby']].map(([adds, shape, collar]) => ({
    type: 'cat',
    kinds: [kind + adds],
    baby: true,
    since: YOUNG,
    shadow: 0.2,
    layers: [{ shape, picture: `cat/cat_${cat}_baby` }, ...collar ? [{ shape: collar, picture: 'cat/cat_collar_baby', dyed: 'collar' }] : []]
  }))),
  // `Variant` and behind it `Markings`.
  ...['white', 'creamy', 'chestnut', 'brown', 'black', 'gray', 'darkbrown'].flatMap((color, kind) => ['', 'white', 'whitefield', 'whitedots', 'blackdots'].map((marks, i) => ({
    type: 'horse',
    kinds: [kind + 256 * i],
    baby: true,
    since: YOUNG,
    shadow: 0.375,
    layers: [{ shape: 'horse_baby', picture: `horse/horse_${color}_baby` }, ...marks ? [{ shape: `horse_baby_${marks}`, picture: `horse/horse_markings_${marks}_baby` }] : []]
  }))),
  ...['donkey', 'mule', 'skeleton_horse', 'zombie_horse'].map(type => {
    const undead = type.split('_horse')[0]
    const [shape, picture] = undead === type ? ['donkey_baby', type] : ['horse_baby', `horse_${undead}`]
    return { type, kinds: [0], baby: true, since: YOUNG, shadow: 0.375, layers: [{ shape, picture: `horse/${picture}_baby` }] }
  }),
  ...['villager', 'zombie_villager'].flatMap(type => BIOMES.map((biome, kind) => ({
    type,
    kinds: [kind],
    baby: true,
    since: YOUNG,
    shadow: 0.25,
    layers: [{ shape: `${type}_baby`, picture: `${type}/${type}_baby` }, { shape: `${type}_baby_clothes`, picture: `${type}/baby/${biome}` }]
  }))),
  { type: 'zombie', kinds: [0], baby: true, since: YOUNG, shadow: 0.25, layers: [{ shape: 'frostbite_baby', picture: 'zombie/zombie_baby' }] },
  { type: 'zombified_piglin', kinds: [0], baby: true, since: YOUNG, shadow: 0.25, layers: [{ shape: 'piglin_baby', picture: 'piglin/zombified_piglin_baby' }] },
  ...['cow', 'pig', 'chicken'].map(type => ({ type, kinds: [0], baby: true, since: YOUNG, shadow: type === 'chicken' ? 0.15 : 0.35, layers: [{ shape: `${type}_baby`, picture: `${type}/${type}_temperate_baby` }] })),
  // A pale wolf has a look as long as it is young.
  ...['', '_angry', '_tame', '_sitting'].map((how, i) => ({
    type: 'wolf',
    kinds: [[0], [ANGRY], [TAME, TAME + ANGRY], [TAME + SITS, TAME + ANGRY + SITS]][i],
    baby: true,
    since: YOUNG,
    shadow: 0.25,
    layers: [{ shape: `wolf${how}_baby`, picture: 'wolf/wolf_baby', face: `wolf/wolf${i < 2 ? how : '_tame'}_baby` }, ...i < 2 ? [] : [{ shape: `wolf_collar${i === 2 ? '' : how}_baby`, picture: 'wolf/wolf_collar_baby', dyed: 'collar' }]]
  })),
  // One that is tame looks so while it is angry too.
  ...COATS.flatMap((coat, i) => ['', '_baby'].flatMap(age => [
    { how: '', kinds: [0] },
    { how: '_angry', kinds: [ANGRY] },
    { how: '_tame', kinds: [TAME, TAME + ANGRY], collar: 'wolf_collar' },
    { how: '_sitting', kinds: [TAME + SITS, TAME + ANGRY + SITS], collar: 'wolf_collar_sitting' }
  ].map(({ how, kinds, collar }) => ({
    type: 'wolf',
    kinds: kinds.map(k => k + i + 1),
    baby: !!age,
    since: 766,
    shadow: age ? 0.25 : 0.5,
    layers: [
      { shape: `wolf${how}${age}`, picture: `wolf/wolf_${coat}${age}`, face: `wolf/wolf_${coat}${collar ? '_tame' : how}${age}` },
      ...collar ? [{ shape: `${collar}${age}`, picture: `wolf/wolf_collar${age}`, dyed: 'collar' }] : []
    ]
  })))),
  // Every wood has the same chest. A game that has the boat but not its chest shows that boat itself.
  ...[['mangrove', 759], ['cherry', 762], ['bamboo', 761], ['pale_oak', 768], ['poplar', 777], ...['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak'].map(wood => [wood])].flatMap(([wood, since]) => {
    const shape = wood === 'bamboo' ? 'raft' : 'boat'
    const hull = since ? [{ shape, picture: `boat/${wood}` }] : []
    return [
      ...since ? [{ type: `${wood}_${shape}`, kinds: [0], since, shadow: 0.8, high: 0.5625, layers: hull }] : [],
      { type: `${wood}_chest_${shape}`, kinds: [0], since: since ?? 759, shadow: 0.8, high: 0.5625, layers: [...hull, { shape: `${shape}_chest`, picture: 'chest_boat/oak' }] }
    ]
  }),
  // They fly by themselves (engine/charges.calx), and 1.20.3 and 1.20.4 draw them another way. Its picture runs by 0.03 of itself in a tick (`WindChargeRenderer.xOffset`).
  ...['wind_charge', 'breeze_wind_charge'].map(type => ({
    type,
    kinds: [0],
    since: 766,
    shadow: 0,
    high: 0.3125,
    layers: [{ shape: 'wind_charge', picture: 'projectiles/wind_charge', runs: 2, unshaded: true }]
  }))
].map(look => look.baby && !YOUNG_ALREADY.includes(look.type) ? { ...look, since: Math.max(look.since, YOUNG) } : look)

const COLORS = Object.keys(DYES)
// Wool is darker than what dyes it (`ColorLerper.Type.SHEEP`).
const WOOL = Object.fromEntries(COLORS.map(name => [name, name === 'white' ? 0xE6E6E6 : [16, 8, 0].reduce((all, by) => all * 256 + Math.floor((DYES[name] >> by & 255) * 0.75), 0)]))
const NAUTILI = ['nautilus', 'zombie_nautilus']

/** The slots of what a mount wears, as the server numbers them. */
const BODY = 6
const SADDLE = 7

/**
 * What a grown `mount` wears: which types do, up to which game if not in all (`until`), in which of their looks if not in all, in which slot, the item, and its layers over those of the mob. With `fits`, how much smaller the mob is below it, and
 * from how high up in blocks (`HappyGhastModel.setupAnim`).
 */
const GEAR = [
  ...COLORS.map(color => ({ types: ['happy_ghast'], slot: BODY, item: `${color}_harness`, fits: [0.9375, 2.004], layers: [{ shape: 'happy_ghast_harness', picture: `equipment/happy_ghast_body/${color}_harness`, around: true }] })),
  ...['copper', 'iron', 'gold', 'diamond', 'netherite'].map(of => ({
    types: NAUTILI,
    slot: BODY,
    item: `${of === 'gold' ? 'golden' : of}_nautilus_armor`,
    layers: [{ shape: 'nautilus_armor', picture: `equipment/nautilus_body/${of}` }]
  })),
  { types: NAUTILI, slot: SADDLE, item: 'saddle', layers: [{ shape: 'nautilus_saddle', picture: 'equipment/nautilus_saddle/saddle' }] },
  { types: ['strider'], slot: SADDLE, item: 'saddle', layers: [{ shape: 'strider_saddle', picture: 'equipment/strider_saddle/saddle' }] },
  ...['camel', 'camel_husk'].flatMap(type => ['', '_sitting'].map((how, sits) => ({
    types: [type],
    // An invisible camel of those games still has its saddle on.
    until: 770,
    of: kind => kind === sits,
    slot: SADDLE,
    item: 'saddle',
    layers: [{ shape: `camel_saddle${how}`, picture: `equipment/${type}_saddle/saddle` }]
  }))),
  ...['wolf_armor', 'wolf_armor_sitting'].map((shape, sits) => ({
    types: ['wolf'],
    of: kind => (kind >= SITS) === !!sits,
    slot: BODY,
    item: 'wolf_armor',
    layers: [{ shape, picture: 'equipment/wolf_body/armadillo_scute' }]
  }))
]

const shapeNames = Object.keys(SHAPES)

// What a layer's picture is called in a pack.
const calledAs = ({ picture, color }) => picture.replace(/^(\w+)\/(?=\1)/, '').replaceAll('/', '_') + (color === undefined ? '' : `_${color.toString(16)}`)

/**
 * What the layers of a look are made of. Layers of one picture whose shapes are one in several poses (`posed`) are a family, and share the models that are the same: all but those of the
 * bones that are `own` to a pose, '' being what hangs on none, those of bones the first lacks, and the head of one that has a `face`, another picture for that alone. So a wolf that
 * sits is two models more, and not seven. That counts: the oldest games have room for some 3500 models of mobs, and look through them for each they draw.
 */
const families = new Map()

/**
 * How far below the feet of the armor stand that wears it a boat is (`bones.afloat`), in blocks: of one on the head of who sits in it, and of one that stands. A player sits 0.45 deep in a boat and
 * has it three quarters up, and from 1.20.2 on 0.4125 deep and on top of the head (`Boat.positionRider`, `ArmorStand.getMyRidingOffset`, `EntityAttachment.PASSENGER`). The other is above the water.
 */
const liftOf = protocol => protocol < 764 ? 0.9 : 1.3875
const FREE = 0.6
/** How far ahead of the middle one sits: alone, the first and the second of two, and before a chest (`Boat.getSinglePassengerXOffset`), which up to 1.18.2 no game has. As `SEATS` in boats.calx. */
const SEATS = [0, 0.2, -0.6, 0.15]
const seatsOf = protocol => protocol < 759 ? SEATS.slice(0, 3) : SEATS
/** In how many poses a paddle is there, as `POSES` in boats.calx. */
const POSES = 8
const wornBoats = (bones, seats) => bones.length + 1 + seats.length * (1 + bones.length * POSES)
const DRY = 'refract:item/mob/dry'
const familiar = look => ({
  ...look,
  layers: look.layers.map(layer => {
    const { shape, picture, face = picture } = layer
    if (!picture) return layer
    const { posed = shape, own = [], bones, afloat } = SHAPES[shape]
    const all = ['', ...SHAPES[posed].bones]
    const called = `${posed} ${calledAs(layer)}`
    if (afloat) {
      // Behind the models with its boxes come those that are worn.
      const models = Array.from({ length: wornBoats(bones, SEATS) }, (_, i) => ({ shape, part: bones.length + 1 + i, picture }))
      if (!families.has(called)) families.set(called, { layer, models })
      return { ...layer, family: families.get(called), places: models.map((_, i) => i) }
    }
    // What has no shade has more models there than bones.
    const more = Array.from({ length: layer.unshaded ? SHAPES[shape].panes : 0 }, (_, i) => ({ shape, part: all.length + i, picture }))
    if (!families.has(called)) families.set(called, { layer, models: [...all.map((_, part) => ({ shape: posed, part, picture })), ...more] })
    const family = families.get(called)
    const places = ['', ...bones].map((bone, part) => {
      const at = own.includes(bone) ? -1 : all.indexOf(bone)
      const is = { ...at < 0 ? { shape, part } : { shape: posed, part: at }, picture: bone === 'head' ? face : picture }
      const there = family.models.findIndex(m => Object.keys(is).every(key => m[key] === is[key]))
      return there < 0 ? family.models.push(is) - 1 : there
    })
    return { ...layer, family, places: [...places, ...more.map(({ part }) => part)] }
  })
})
const looks = LOOKS.map(familiar)
const gear = GEAR.map(familiar)

// Where the numbers of a family start, the same in every pack. One that is dyed has those of each color in a row, and those in red are behind them all.
let next = MOB_NUMBERS
for (const family of families.values()) {
  family.number = next
  next += family.models.length * (family.layer.dyed ? COLORS.length : DARK.includes(family.layer.picture) ? 2 : 1)
}

/**
 * What a trial spawner has over it while it is ominous, for engine/omens.calx, which has the same numbers: a model without anything in it, the squares that fly into the item, and each item in all of its sizes, as the head
 * of a small armor stand wears it. The latter two are there once more for the second of several.
 */
const OMENS = next
const SQUARE_SIZES = [0.02, 0.035, 0.05, 0.065, 0.08]
const ITEM_SIZES = 25
const OVER_IT = ['arrow', 'lingering_potion', 'fire_charge', 'wind_charge']
const SEVERAL = ['fire_charge', 'wind_charge']
// How large a block is on such a head, and how far above its middle an item on the ground is, how large it is, and where the second of two is from the first (`FIRST` and `SECOND` in spawners.calx).
const ON_SMALL = 0.4375
const UP = 0.125
const LIES = 0.5
const SECOND = [0.0233, -0.0101, 0.0468]
// What is ahead of an item is behind it on a head.
const BEHIND = [-SECOND[0], SECOND[1], -SECOND[2]]
// Their joint is so far below what a model without a place of its own has in the middle, in the sixteenths a model counts.
const RAISED = 6.4
const TILTED = Math.sin(Math.PI / 8)

// A plane that looks to the west, up and nearly flat in the model, so that it has the light of what looks up (`ALONG` in engine/textures/bones.calx). It is drawn as thin as a sheet, and turned to where the stand looks.
const LONG = 40
const spark = wide => ({ from: [8 - LONG / 2, 8, 8 - wide / 2], to: [8 + LONG / 2, 8, 8 + wide / 2], rotation: { origin: [8, 8, 8], axis: 'z', angle: 22.5 }, faces: { up: { uv: [7, 7, 9, 9], texture: '#0', tintindex: 0 } } })
const sixteenths = n => Math.round(n * 1e5) / 1e5
/**
 * The squares for the games from `protocol` on, from the smallest: the plane, and how large it is along each axis. Up to 1.14.4 the graphics card lights a side, and it does as much more as a model is larger along z than along
 * y, until each color is white. There the plane is so wide that what looks up has all of its color and no more. The games after them reckon it out of all three sizes, and with a narrow one they have that.
 */
export function squares (protocol, sizes = SQUARE_SIZES) {
  const wide = protocol < CULLS ? 24.8 : 1
  // As large as it looks, over how large it is in the model: along x it is only as deep as it must be, and z is how wide it is.
  return sizes.map(size => ({ plane: spark(wide), scale: [0.002, size / (LONG * TILTED / 16 * ON_SMALL), size / (wide / 16 * ON_SMALL)].map(sixteenths) }))
}

// Where an item that is so `large` of its size is on the head, when it is `off` the middle.
function over (large, off) {
  const size = sixteenths(LIES * large / ON_SMALL)
  return { rotation: [0, 180, 0], translation: [off[0], off[1] + UP, off[2]].map(by => sixteenths(by * large / ON_SMALL * 16)), scale: [size, size, size] }
}

function hangOver (pack, entries, protocol) {
  const add = json => {
    const n = entries.length - before
    pack.files.set(`assets/refract/models/item/omen/${n}.json`, text(json))
    entries.push([OMENS + n, `refract:item/omen/${n}`])
  }
  const before = entries.length
  for (const [name, file] of [['square', 'particle/ominous_spawning'], ['wind_charge', 'item/wind_charge']]) pack.files.set(`assets/refract/textures/item/omen/${name}.png`, copy(`textures/${file}.png`))
  const textures = { 0: 'refract:item/omen/square', particle: 'refract:item/omen/square' }
  add({ textures, elements: [] })
  for (const { plane, scale } of squares(protocol)) add({ textures, elements: [plane], display: { head: { rotation: [0, -90, 0], translation: [0, -RAISED, 0], scale } } })
  const item = (name, off) => {
    const is = name === 'wind_charge' ? { parent: 'minecraft:item/generated', textures: { layer0: 'refract:item/omen/wind_charge' } } : { parent: `minecraft:item/${name}` }
    for (let n = 1; n <= ITEM_SIZES; n++) {
      add({ ...is, display: { head: over(n / ITEM_SIZES, off) } })
    }
  }
  for (const name of OVER_IT) item(name, [0, 0, 0])
  for (const name of SEVERAL) item(name, BEHIND)
  pack.mobs.push({ type: 'ominous_item_spawner', kind: 0, baby: false, shadow: 0, high: 0.25, layers: [{ shape: shapeNames.indexOf('wind_charge'), number: OMENS }], gear: [] })
}

/**
 * The same for the games up to 1.13.2, whose models go by how worn a tool is (`worn` in engine/omens.calx). There are fewer numbers then, so each item has 13 sizes, each for four ticks, and each square 4. They mix no color into
 * a model, so a square has pictures in 5 colors from blue to white, and the potion one of each that a trial spawner has (`items_to_drop_when_ominous`, 26.4.1 jar): wind charging, oozing, weaving, infestation, strength,
 * speed and slow falling.
 */
export const WORN_SQUARES = [0.02, 0.04, 0.06, 0.08]
export const SHADES = Array.from({ length: 5 }, (_, n) => [0x45, 0xAE, 0xFE].reduce((all, from) => all * 256 + Math.round(from + (255 - from) * (n + 0.5) / 5), 0))
export const WORN_SIZES = Array.from({ length: 13 }, (_, n) => (4 * n + 2) / 50)
export const BREWS = [0xBDC9FF, 0x99FFA3, 0x78695A, 0x8C9B8C, 0xFFC700, 0x33EBFF, 0xF3CFB9]
export function hangWorn (pack, wears, protocol) {
  const models = []
  const add = json => {
    const name = `item/omen/${models.length}`
    pack.files.set(`assets/refract/models/${name}.json`, text(json))
    models.push(`refract:${name}`)
  }
  const picture = (name, file, color) => {
    pack.files.set(`assets/refract/textures/item/omen/${name}.png`, color === undefined ? copy(`textures/${file}.png`) : repaint(`textures/${file}.png`, color))
    return `refract:item/omen/${name}`
  }
  const shades = SHADES.map((color, n) => picture(`square_${n}`, 'particle/ominous_spawning', color))
  for (const { plane, scale } of squares(protocol, WORN_SQUARES)) {
    for (const shade of shades) add({ textures: { 0: shade, particle: shade }, elements: [plane], display: { head: { rotation: [0, -90, 0], translation: [0, -RAISED, 0], scale } } })
  }
  const bottle = picture('bottle', 'item/lingering_potion')
  if (!pack.files.has('assets/minecraft/textures/item/wind_charge.png')) throw new Error('there is no wind charge in the pack')
  const generated = (...layers) => ({ parent: 'minecraft:item/generated', textures: Object.fromEntries(layers.map((name, n) => [`layer${n}`, name])) })
  const [arrow, fire, wind] = [{ parent: 'minecraft:item/arrow' }, { parent: 'minecraft:item/fire_charge' }, generated('minecraft:item/wind_charge')]
  const potions = BREWS.map((color, n) => generated(picture(`brew_${n}`, 'item/potion_overlay', color), bottle))
  for (const [is, off] of [...[arrow, ...potions, fire, wind].map(is => [is, [0, 0, 0]]), [fire, BEHIND], [wind, BEHIND]]) for (const large of WORN_SIZES) add({ ...is, display: { head: over(large, off) } })
  pack.mobs.push({ type: 'ominous_item_spawner', kind: 0, baby: false, shadow: 0, high: 0.25, layers: [{ shape: shapeNames.indexOf('wind_charge'), ...wears.add(models) }], gear: [] })
}

/**
 * What somebody has thrown or spat, for engine/thrown.calx, which has the same numbers: on the games up to `until`, tilted by each of `TILTS` degrees, from straight down to straight up, as the head of a small armor stand
 * wears it. The place it is at is at the feet of that stand, whose neck is `NECK` sixteenths higher. `from` is how far that is from the middle of the model, up and to the back of a stand that looks up by the angle.
 */
export const TILTS = Array.from({ length: 19 }, (_, n) => n * 10 - 90)
const NECK = 0.72575 * 16
const FULL = 1 / ON_SMALL
// The spit is seven cubes, each two sixteenths large and with these places in the model of 1.11 and newer (`LlamaSpitModel`, 26.4.1 jar). All of their picture has one colour, but its corner, which is clear.
const SPAT = [[-4, 0, 0], [0, -4, 0], [0, 0, -4], [0, 0, 0], [2, 0, 0], [0, 2, 0], [0, 0, 2]]
const spat = ([x, y, z]) => ({ from: [8 + z, 8 + y, 6 - x], to: [10 + z, 10 + y, 8 - x], faces: Object.fromEntries(['down', 'up', 'north', 'south', 'west', 'east'].map(side => [side, { uv: [2, 2, 4, 4], texture: '#0' }])) })
export const FLUNG = [
  // Its boxes are nine times as thick as they are (`TRIDENT` in shapes.js), with the place it is at in their row 20. The tips of a model that stands upright are up.
  { type: 'trident', until: 340, turn: up => [up - 90, -90, 0], scale: [FULL / 9, FULL, FULL / 9], from: up => [-12 * Math.sin(up), 12 * Math.cos(up)], model: () => ({ parent: 'refract:item/trident_held' }) },
  {
    type: 'llama_spit', until: 210, turn: up => [up, 0, 0], scale: [FULL, FULL, FULL], from: () => [2.4, 0],
    model: files => {
      files.set('assets/refract/textures/item/spit.png', sheet(16, [['textures/entity/llama/llama_spit.png', [[0, 0, 8, 4, 0, 0]]]]))
      return { textures: { 0: 'refract:item/spit', particle: 'refract:item/spit' }, elements: SPAT.map(spat) }
    }
  },
  // It faces the player, half as large as it is and two sixteenths higher, as on the ground (`item/generated`).
  {
    type: 'ice_ball', until: 404, turn: up => [up, 180, 0], scale: [FULL / 2, FULL / 2, FULL / 2], from: up => [2 * Math.cos(up), 2 * Math.sin(up)],
    model: files => {
      if (!files.has('assets/minecraft/textures/item/ice_ball.png')) throw new Error('there is no ice ball in the pack')
      return { parent: 'minecraft:item/generated', textures: { layer0: 'minecraft:item/ice_ball' } }
    }
  }
]
/** Where such a model is on the head that looks up by `degrees`. */
export function flying ({ turn, scale, from }, degrees) {
  const [up, back] = from(degrees * Math.PI / 180)
  return { rotation: turn(degrees), translation: [0, (up - NECK) / ON_SMALL - RAISED, back / ON_SMALL].map(sixteenths), scale: scale.map(sixteenths) }
}

function fling (pack, wears, protocol) {
  for (const thing of FLUNG) {
    if (protocol > thing.until) continue
    const is = thing.model(pack.files)
    const models = TILTS.map((degrees, n) => {
      const name = `item/${thing.type}/${n}`
      // The first has what is the same in all.
      const same = n ? { parent: `refract:item/${thing.type}/0` } : is
      pack.files.set(`assets/refract/models/${name}.json`, text({ ...same, display: { head: flying(thing, degrees) } }))
      return `refract:${name}`
    })
    pack.mobs.push({ type: thing.type, kind: 0, baby: false, shadow: 0, high: 0, layers: [{ shape: shapeNames.indexOf('wind_charge'), ...wears.add(models) }], gear: [] })
  }
}

/**
 * An evoker's fangs for engine/fangs.calx, which has the same numbers: on the games up to 1.10.2 a small armor stand wears what is in the ground and holds a jaw in each hand. First are those in their own size, with the jaws from
 * open to closed, and then all of it in the two sizes it gets small by. Their place is so many sixteenths below the feet of the stand as `TOP` says, where the jaws are joined to the rest (`EvokerFangsModel`, 26.4.1 jar).
 */
const TOP = -6.4
const LAST_FANGS = 210
// By how many degrees the jaws are open in the middle of each tick, but for the first two, in which they hardly move.
export const JAWS = [1.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10].map(tick => 63 * (1 - (tick / 10) ** 3))
export const SMALLER = [0.75, 0.25]
// How high above its feet such a stand holds something, how far to its side and how far before it, in sixteenths, and how large it is there (`LEANING` in engine/textures/bones.calx).
const HAND = [3, 8.0768, 0.6576]
const IN_A_HAND = 0.5
// The box of a model that begins at `u` in its picture and is `wide`, `high` and `deep`, with one of its corners at `from`. The picture is square.
const boxed = ([x, y, z], [wide, high, deep], u) => {
  const [a, b, c, d] = [u + deep, u + deep + wide, u + 2 * deep + wide, u + 2 * deep + 2 * wide]
  const uv = (...at) => ({ uv: at.map(n => n / 4), texture: '#0' })
  return {
    from: [x, y, z],
    to: [x + wide, y + high, z + deep],
    faces: { north: uv(a, deep, b, deep + high), south: uv(c, deep, d, deep + high), east: uv(u, deep, a, deep + high), west: uv(b, deep, c, deep + high), up: uv(b, deep, a, 0), down: uv(b + wide, 0, b, deep) }
  }
}
/** Where what is in the ground is on the head when it is `large`, and where a jaw that is open by `degrees` is in each hand. */
export const grounded = large => ({ head: { rotation: [0, 0, 0], translation: [0, (TOP - 6 * large - NECK) / ON_SMALL - RAISED, 0].map(sixteenths), scale: Array(3).fill(sixteenths(FULL * large)) } })
export const jaw = (degrees, large) => {
  // The other hand has everything the other way around, and the lower jaw is the upper one turned by half.
  const held = (turn, ahead) => ({ rotation: turn.map(sixteenths), translation: [-1.5 * large - HAND[0], ahead * large - HAND[2], TOP - HAND[1]].map(n => sixteenths(n / IN_A_HAND)), scale: Array(3).fill(sixteenths(large / IN_A_HAND)) })
  return { thirdperson_righthand: held([90, 0, 180 - degrees], 4), thirdperson_lefthand: held([90, -180, degrees - 180], -4) }
}

function bite (pack, wears, protocol) {
  if (protocol > LAST_FANGS) return
  pack.files.set('assets/refract/textures/item/fangs.png', sheet(64, [['textures/entity/illager/evoker_fangs.png', [[0, 0, 64, 32, 0, 0]]]]))
  const textures = { 0: 'refract:item/fangs', particle: 'refract:item/fangs' }
  const shapes = [{ textures, elements: [boxed([3, 2, 3], [10, 12, 10], 0)] }, { textures, elements: [boxed([4, -6, 8], [4, 14, 8], 40)] }]
  const all = [[0, grounded(1)], ...JAWS.map(degrees => [1, jaw(degrees, 1)]), ...SMALLER.flatMap(large => [[0, grounded(large)], [1, jaw(0, large)]])]
  const models = all.map(([shape, display], n) => {
    // The first two have the boxes.
    pack.files.set(`assets/refract/models/item/fangs/${n}.json`, text({ ...n > 1 ? { parent: `refract:item/fangs/${shape}` } : shapes[shape], display }))
    return `refract:item/fangs/${n}`
  })
  pack.mobs.push({ type: 'evoker_fangs', kind: 0, baby: false, shadow: 0, high: 0, layers: [{ shape: shapeNames.indexOf('wind_charge'), ...wears.add(models) }], gear: [] })
}

/** Where the models of a layer are that don't just follow each other: how many its family has, and which of them each of its bones has, four bits for one, the first in the lowest. */
export const PLACES = []
for (const layer of [...looks, ...gear].flatMap(look => look.layers)) {
  if (!layer.family) continue
  const many = layer.family.models.length
  if (many === layer.places.length && layer.places.every((place, i) => place === i)) continue
  if (many > 16) throw new Error(`a family of ${many} models of ${layer.picture}`)
  const is = `${many}, 0x${layer.places.reduceRight((all, place) => all * 16n + BigInt(place), 0n).toString(16).toUpperCase()}`
  if (!PLACES.includes(is)) PLACES.push(is)
  layer.placed = PLACES.indexOf(is)
}

// One color on another.
const times = (a, b) => [16, 8, 0].reduce((all, by) => all * 256 + Math.round((a >> by & 255) * (b >> by & 255) / 255), 0)

/**
 * What the plugin makes of a shape: the model of bone `part` with the picture `picture`, which is `file` in the jar, or the `sheet` that says where all of them are
 * joined. `worn` is 1 for the head of an armor stand, 2 more in a game that draws what it wears from behind too (up to 1.14.4, whose `LivingEntityRenderer` turns
 * culling off), 4 more in one that takes only square pictures and no color (up to 1.13.2), 8 more in one that lights a stand without a size by the brightest place it would reach
 * (from 1.16.2 on, `ArmorStand.getLightProbePosition`), and 16 more for what shines, which lies on something of the same shape, and for what is `around` something that a display makes smaller for it (`fits`). 32 more is a boat for the game of `protocol`. 64 more has no shade on
 * its sides (`UNSHADED` in engine/textures/bones.calx), and 64 alone is that in a display. 128 more is for a game whose small stands lean back what they hold (`LEANING`).
 */
export function made (name, picture, part, file, worn = 0, protocol) {
  const { classes, method, given = [], size = [0, 0], scale = 1, lower = 0, over = 0, bones, without = [], turned = {}, walk, acts = [], waves, afloat } = SHAPES[name]
  const files = classes.map(c => `/${MODELS}${c}.class`)
  const how = { method, given, size, scale, lower, over, bones, without, turned, picture }
  if (part !== 'sheet' && afloat) {
    const { rows = {}, dry } = afloat
    const as = { free: FREE, lift: liftOf(protocol), poses: POSES, seats: seatsOf(protocol), rows, called: `refract:item/mob/${name}/`, dry: dry ? DRY : '' }
    return mobPart([...files, file], { ...how, worn: worn + 32, afloat: as }, part)
  }
  if (part !== 'sheet') return mobPart([...files, file], { ...how, ...worn && { worn } }, part)
  return mobPart(walk ? [...files, `/${WALKS}${walk[0]}.class`] : files, { ...how, walk: walk?.slice(1).join(' ') ?? '', waves, acts: acts.join(' ') }, part)
}

/** The sheets, in the order the engine has the shapes in. */
export const SHEETS = shapeNames.map(name => ({ name, file: made(name, '', 'sheet') }))

/** Adds to `pack` what it needs to show the mobs its game lacks, and says which. The jars are its client's and the newest one's. */
export function dressMobs (pack, client, newest) {
  const protocol = pack.protocols[0]
  pack.mobs = []
  if (protocol < WORN) return
  const stands = protocol < DISPLAYS
  const how = !stands ? 0 : protocol < STRAIGHT ? 135 : protocol < NUMBERED ? 7 : protocol < CULLS ? 3 : protocol < LIT_BY_BOX ? 1 : 9
  const wears = protocol < NUMBERED && wearing(pack)
  const entries = []
  const own = pack.protocols.at(-1)
  // The pictures that run, by the shape that has one: `layOut` makes them again with only what is shown.
  pack.runs = new Map()
  const runningAs = (shape, name, file, by) => {
    const png = newest.read(file)
    const [wide, high] = [png.readUInt32BE(16), png.readUInt32BE(20)]
    const path = `assets/refract/textures/${name.slice(8)}.png`
    pack.files.set(path, running(file, wide, by, [wide, high], [[0, 0, wide, high, 0, 0]]))
    pack.files.set(`${path}.mcmeta`, paced(wide, high))
    pack.runs.set(shape, { path, file, wide, by })
  }
  const painted = (name, file, color, redder) => {
    const made = wears && !isSquare(newest.read(file)) ? square(file, color ?? 0xFFFFFF, redder) : color === undefined ? copy(file) : repaint(file, color, redder)
    pack.files.set(`assets/refract/textures/${name.slice(8)}.png`, made)
  }
  // The first model of a part has its boxes, and the others are that one with another picture. A pack holds all names as they are, each four times, and there are
  // thousands of these. So the others go by a number, and say nothing that the first says for them.
  const boxes = new Map()
  // Which pictures of the jar each shape is drawn with, for `packing.js`.
  pack.drawn = new Map()
  const firsts = new Map()
  const known = new Map()
  // Puts the models of a family into the pack, with its pictures times `color`, and in `red` if it is hurt.
  const modelsOf = ({ models, layer: { shines, around, runs, unshaded } }, color, red) => models.map(({ shape, part, picture }) => {
    const { bones, afloat } = SHAPES[shape]
    if (afloat && part - bones.length > wornBoats(bones, seatsOf(protocol))) return undefined
    if (unshaded && !stands && part > bones.length) return undefined
    const short = calledAs({ picture, color })
    const file = `textures/entity/${picture}.png`
    const called = red ? `${short}_red` : short
    if (!boxes.has(shape)) boxes.set(shape, [])
    pack.drawn.set(shape, (pack.drawn.get(shape) ?? new Set()).add(file))
    const pictures = boxes.get(shape)
    if (!pictures.includes(called)) pictures.push(called)
    const name = `refract:item/mob/${called}`
    if (runs) runningAs(shape, name, file, runs)
    else if (red) painted(name, file, color === undefined ? HURT[0] : times(HURT[0], color), HURT[1])
    else painted(name, file, protocol < SINCE.plainPictures && misread(newest.read(file)) ? color ?? 0xFFFFFF : color)
    const n = pictures.indexOf(called)
    const model = `refract:item/mob/${shape}/${n ? `${n}_` : ''}${part}`
    const first = firsts.get(`${shape}/${part}`) ?? model
    firsts.set(`${shape}/${part}`, first)
    pack.files.set(`assets/refract/models/${model.slice(8)}.json`, first === model ? made(shape, name, part, file, unshaded ? how + 64 : stands && (shines || around) ? how + 16 : how, protocol) : text({ parent: first, textures: { 0: name } }))
    if (afloat && part === bones.length + 1 && first === model) {
      for (let bone = 0; bone <= bones.length; bone++) pack.files.set(`assets/refract/models/item/mob/${shape}/${bone}.json`, made(shape, name, bone, file, how, protocol))
      if (afloat.dry) pack.files.set(`assets/refract/textures/${DRY.slice(8)}.png`, faint('textures/block/spruce_planks.png', 28))
    }
    return model
  }).filter(Boolean)
  // Puts those of some layers into it, and gives the layers as the engine has them. What a mob wears isn't red with it, and eyes that shine stay as they are.
  const drawn = (layers, isWorn = false) => layers.map(layer => {
    const { shape, picture, color, shines, unshaded, dyed, family, placed } = layer
    const stays = dyed === 'collar'
    const reddens = (DARK.includes(picture) || (wears && !shines && !unshaded)) && !stays && !isWorn && !SHAPES[shape].afloat
    const as = { shape: shapeNames.indexOf(shape), shines, dyed: !!dyed, reddens, stays, placed }
    if (!family) return as
    if (!known.has(family)) {
      const colors = !dyed ? [color] : COLORS.map(name => (dyed === 'wool' ? WOOL : DYES)[name])
      const models = [...colors.flatMap(c => modelsOf(family, c)), ...reddens ? colors.flatMap(c => modelsOf(family, c, true)) : []]
      known.set(family, wears ? wears.add(models) : { number: family.number })
      if (!wears) entries.push(...models.map((model, i) => [family.number + i, model]))
    }
    return { ...as, ...known.get(family) }
  })
  for (const { type, kinds, baby = false, since, from = WORN, shadow, high, layers } of looks) {
    if (own >= since || protocol < from) continue
    const shown = drawn(layers)
    for (const kind of kinds) pack.mobs.push({ type, kind, baby, shadow, high, layers: shown, gear: [] })
  }
  for (const { types, until, of, slot, item, fits, layers } of gear) {
    const wearers = own >= until ? [] : pack.mobs.filter(m => types.includes(m.type) && !m.baby && (!of || of(m.kind)))
    if (!wearers.length) continue
    const worn = { slot, item, fits, layers: drawn(layers, true) }
    for (const m of wearers) m.gear.push(worn)
  }
  if (wears) {
    fling(pack, wears, protocol)
    bite(pack, wears, protocol)
    hangWorn(pack, wears, protocol)
    for (const { named, uses, models, worn } of pack.bases) pack.files.set(`assets/minecraft/models/item/${named}.json`, wornModel({ newest, client }, named, uses, models, worn))
    return
  }
  if (stands && protocol >= ITEMS_THROWN) hangOver(pack, entries, protocol)
  if (!entries.length) return
  // A look can have a layer of one before it that this game doesn't lack.
  entries.sort((a, b) => a[0] - b[0])
  const usual = `minecraft:item/${CARRIER}`
  const all = [...entries, [entries.at(-1)[0] + 1, usual]]
  const overrides = all.map(([n, model]) => ({ predicate: { custom_model_data: n }, model }))
  if (protocol >= DEFINED) {
    const model = name => ({ type: 'minecraft:model', model: name, ...name !== usual && { tints: [{ type: 'minecraft:dye', default: -1 }] } })
    pack.files.set('assets/refract/items/mob.json', text({ model: { type: 'minecraft:range_dispatch', property: 'minecraft:custom_model_data', entries: entries.map(([n, name]) => ({ threshold: n, model: model(name) })), fallback: model(usual) } }))
  } else if (protocol >= NAMED) {
    pack.files.set('assets/refract/models/item/mob.json', text({ parent: usual, overrides }))
  } else {
    addNumbers(pack.files, client, CARRIER, overrides)
  }
}

// Wears out in all games up to 1.13.2 that have models, and no item goes as it.
const SPARE = 'elytra'

// Where the games up to 1.13.2 have the models: as looks of an item that wears out, behind those it has already (worn.js). A model is as red as it is there,
// so each part has two, but for what shines. `mobs` says of an item which of its looks is the first of these. Those of one layer are on one item, the plain ones first.
// Not a helmet, which a stand would wear as one and not show the model of, nor armor of leather, which the game colors brown. What finds no room on these goes on
// a pair of elytra, which nothing else goes as.
export function wearing ({ bases }) {
  const shown = bases.filter(b => !/_helmet$|^leather_/.test(b.name))
  const most = () => shown.reduce((most, b) => b.uses - b.looks > most.uses - most.looks ? b : most)
  const holds = (base, many) => base.looks + many < base.uses
  return {
    add (models) {
      if (!holds(most(), models.length) && !shown.some(b => b.name === SPARE)) {
        const spare = { id: itemId(SPARE), name: SPARE, named: SPARE, uses: items.get(SPARE).maxDurability, looks: 0, worn: 0, models: [] }
        shown.push(spare)
        bases.push(spare)
      }
      const base = most()
      if (!holds(base, models.length)) throw new Error(`no item has room for ${models.length} more models of mobs`)
      base.mobs ??= base.looks + 1
      base.models.push(...models)
      base.looks += models.length
      return { number: base.looks - models.length + 1, item: itemId(base.name) }
    }
  }
}
