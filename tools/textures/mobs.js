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

/**
 * Shapes by name: the model class and what it needs besides, the method, what that is given, how large its picture is where the method doesn't
 * say, how much larger the game draws the mob, the parts that move and those that aren't shown. A part comes after what it hangs on.
 */
export const SHAPES = {
  copper_golem: { classes: ['animal/golem/CopperGolemModel'], method: 'createBodyLayer', bones: ['body', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'] }
}

/**
 * What a mob looks like: its type, which of its looks it is (`kind_of` in engine/steps/s777_778/mobs.calx), its shape, its picture and the
 * first protocol that has it.
 */
export const LOOKS = [
  { type: 'copper_golem', kind: 0, shape: 'copper_golem', picture: 'copper_golem/copper_golem', since: 773 }
]

const shapeNames = Object.keys(SHAPES)

// Where the numbers of a look's models start. They are the same in every pack.
const numbers = []
let next = MOB_NUMBERS
for (const { shape } of LOOKS) { numbers.push(next); next += SHAPES[shape].bones.length + 1 }

/** What the plugin makes of a shape: the model of bone `part`, or with none the sheet that says where all of them are joined. */
export function made (name, picture, part) {
  const { classes, method, given = [], size = [0, 0], scale = 1, bones, without = [] } = SHAPES[name]
  return mobPart(classes.map(c => `/${MODELS}${c}.class`), { method, given, size, scale, bones, without, picture }, part)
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
  for (const [i, { type, kind, shape, picture, since }] of LOOKS.entries()) {
    if (own >= since) continue
    const name = `refract:item/mob/${picture.replaceAll('/', '_')}`
    pack.files.set(`assets/refract/textures/${name.slice(8)}.png`, copy(`textures/entity/${picture}.png`))
    for (let part = 0; part <= SHAPES[shape].bones.length; part++) {
      const model = `refract:item/mob/${shape}/${kind}_${part}`
      pack.files.set(`assets/refract/models/${model.slice(8)}.json`, made(shape, name, part))
      entries.push([numbers[i] + part, model])
    }
    pack.mobs.push({ type, kind, shape: shapeNames.indexOf(shape), number: numbers[i] })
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
