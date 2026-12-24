// The mobs a pack shows as they are to a game that lacks them: which model class of the newest client has their boxes, and which of its parts move by
// themselves. The repository has these names and nothing of what the classes say. The plugin reads that on the server (engine/textures/shapes.calx),
// and makes an item model of each part (engine/textures/bones.calx), which item displays show.
import { DEFINED, NAMED } from './items.js'
import { copy, mobPart, text } from './files.js'

/** The first protocol with displays: 1.19.4. */
export const DISPLAYS = 762

/** The first number of a mob's model. Below are those of items and coats. */
export const MOB_NUMBERS = 14200000

/** What shows them: the only item without a use for which every game mixes a color into a model, which a hurt mob needs. */
export const CARRIER = 'leather_horse_armor'

const MODELS = 'net/minecraft/client/model/'
const WALKS = 'net/minecraft/client/animation/definitions/'

const GOLEM_WALK = ['CopperGolemAnimation', 'COPPER_GOLEM_WALK']

/**
 * Shapes by name: the model class and what it needs besides, the method, what that is given, how large its picture is where the method doesn't
 * say, how much larger the game draws the mob, the parts that move and those whose boxes aren't shown. A part comes after what it hangs on. With `walk`, the class and
 * the field of its own walk. Without, its legs swing as those of most mobs do.
 */
export const SHAPES = {
  copper_golem: { classes: ['animal/golem/CopperGolemModel'], method: 'createBodyLayer', bones: ['body', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'], walk: GOLEM_WALK },
  copper_golem_eyes: { classes: ['animal/golem/CopperGolemModel'], method: 'createBodyLayer', bones: ['body', 'head'], without: ['body', 'left_arm', 'right_arm', 'left_leg', 'right_leg'], walk: GOLEM_WALK }
}

/**
 * What a mob looks like: its type, which of its looks it is (`LOOKS` in engine/likeness.calx), the first protocol that has it, how far its shadow
 * reaches (what its renderer tells `MobRenderer`), and its layers, one over the other: each a picture on a shape, and whether it shines in the dark.
 */
export const LOOKS = [
  ...['', '_exposed', '_weathered', '_oxidized'].map((worn, kind) => ({
    type: 'copper_golem',
    kind,
    since: 773,
    shadow: 0.5,
    layers: [
      { shape: 'copper_golem', picture: `copper_golem/copper_golem${worn}` },
      { shape: 'copper_golem_eyes', picture: `copper_golem/copper_golem_eyes${worn}`, shines: true }
    ]
  }))
]

const shapeNames = Object.keys(SHAPES)

// Where the numbers of a layer's models start. They are the same in every pack.
let next = MOB_NUMBERS
const numbered = LOOKS.map(look => ({
  ...look,
  layers: look.layers.map(layer => {
    const number = next
    next += SHAPES[layer.shape].bones.length + 1
    return { ...layer, number }
  })
}))

/** What the plugin makes of a shape: the model of bone `part`, or with none the sheet that says where all of them are joined. */
export function made (name, picture, part) {
  const { classes, method, given = [], size = [0, 0], scale = 1, bones, without = [], walk } = SHAPES[name]
  const files = classes.map(c => `/${MODELS}${c}.class`)
  const how = { method, given, size, scale, bones, without, picture }
  if (part !== 'sheet') return mobPart(files, how, part)
  return mobPart(walk ? [...files, `/${WALKS}${walk[0]}.class`] : files, { ...how, walk: walk?.[1] ?? '' }, part)
}

/** The sheets, in the order the engine has the shapes in. */
export const SHEETS = shapeNames.map(name => ({ name, file: made(name, '', 'sheet') }))

/** Adds to `pack` what it needs to show the mobs its game lacks, and says which. */
export function dressMobs (pack, client) {
  const protocol = pack.protocols[0]
  pack.mobs = []
  if (protocol < DISPLAYS) return
  const entries = []
  const own = pack.protocols.at(-1)
  // The first model of a shape has its boxes, and the others are that one with another picture.
  const boxes = new Map()
  for (const { type, kind, since, shadow, layers } of numbered) {
    if (own >= since) continue
    for (const { shape, picture, number } of layers) {
      const short = picture.replaceAll('/', '_')
      const name = `refract:item/mob/${short}`
      pack.files.set(`assets/refract/textures/${name.slice(8)}.png`, copy(`textures/entity/${picture}.png`))
      if (!boxes.has(shape)) boxes.set(shape, picture)
      for (let part = 0; part <= SHAPES[shape].bones.length; part++) {
        const first = `refract:item/mob/${shape}/${part}`
        const is = boxes.get(shape) === picture
        const model = is ? first : `refract:item/mob/${shape}/${short}_${part}`
        pack.files.set(`assets/refract/models/${model.slice(8)}.json`, is ? made(shape, name, part) : text({ parent: first, textures: { 0: name, particle: name } }))
        entries.push([number + part, model])
      }
    }
    pack.mobs.push({ type, kind, shadow, layers: layers.map(({ shape, shines, number }) => ({ shape: shapeNames.indexOf(shape), shines, number })) })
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
