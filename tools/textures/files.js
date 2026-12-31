// What the files of a pack are made of, and which of the newest client's files a model needs.
//
// A pack holds the newest client's files under their own names, as they are, wherever the older
// client has no file of that name. What an older game can't read is changed where the pack is made,
// by the edits here: the repository has the edits, never the files.
import { SHADED, SHADERS } from './shaders.js'

/** The patterns of trims that engine/textures/trims.calx knows on copper armor. */
export const PATTERNS = ['coast', 'dune', 'eye', 'host', 'raiser', 'rib', 'sentry', 'shaper', 'silence', 'snout', 'spire', 'tide', 'vex', 'ward', 'wayfinder', 'wild', 'bolt', 'flow']

/** What a file of a pack is made of. The numbers are those of `Make` in recipe.calx. */
export const text = json => ({ kind: 0, json })
/** The same for what isn't a text, such as a plain picture of our own. */
export const bytes = all => ({ kind: 0, base64: all.toString('base64') })
export const copy = file => ({ kind: 1, file })
/** The picture `file` times `color`, and that much `redder`. */
export const tint = (file, color, redder) => ({ kind: 2, file, color, ...redder && { redder } })
/** The same, and as much brighter as games make a leaf darker that a stand wears (`LIT` in engine/textures/recipe.calx), or as far as a dot can without another color. */
export const lit = (file, color) => ({ kind: 12, file, color })
/** The same as `tint`, filled up to a square with nothing. */
export const square = (file, color, redder) => ({ kind: 10, file, color, ...redder && { redder } })
/** The same for a mob's picture, which stays as wide as it is. */
export const repaint = (file, color, redder) => ({ kind: 11, file, color, ...redder && { redder } })
export const isSquare = png => png.readUInt32BE(16) === png.readUInt32BE(20)
/** The picture `file`, whose dots that show let all but `alpha` of 255 through. */
export const faint = (file, alpha) => ({ kind: 3, file, alpha })
/** The picture in `file`, which has a list of its colors, with a gray where there is nothing: none of its models may show such a dot. */
export const filled = file => ({ kind: 14, file })
/** `file` with each [from, length, replacement] of `edits` done to its text, in order. */
export const edit = (file, edits) => edits.length ? { kind: 4, file, edits } : copy(file)

/**
 * The newest client's `file` of a model as an older one has it, which is `own`: with the parent and the pictures from there, held as there wherever that is another way now, and with
 * these `overrides`.
 */
export function asOlder (newest, file, own, overrides) {
  const s = newest.read(file).toString('utf8')
  const { parent, display = {} } = newest.json(file)
  const edits = parent ? [] : [[s.indexOf('{') + 1, 0, `"parent":${JSON.stringify(own.parent)},`]]
  const pictures = /"textures"\s*:\s*\{[^}]*\}/.exec(s)
  // A dragon's head has none of its own, then as now.
  if (pictures) edits.push([pictures.index, pictures[0].length, `"textures":${JSON.stringify(own.textures ?? {})}`])
  else if (own.textures) throw new Error(`${file} has no pictures now`)
  for (const [place, how] of Object.entries(display)) {
    const before = own.display[place]
    if (JSON.stringify(how) === JSON.stringify(before)) continue
    const its = `"${place}"\\s*:\\s*\\{[^}]*\\}`
    // One that goes takes the comma behind it along, or as the last one that before it.
    const { index, 0: whole } = before ? new RegExp(its).exec(s) : new RegExp(`${its}\\s*,`).exec(s) ?? new RegExp(`,\\s*${its}`).exec(s)
    edits.push([index, whole.length, before ? `"${place}":${JSON.stringify(before)}` : ''])
  }
  edits.sort((a, b) => a[0] - b[0]).push([s.lastIndexOf('}'), 0, `,"overrides":${JSON.stringify(overrides)}`])
  const made = JSON.parse(edits.reduceRight((all, [at, length, by]) => all.slice(0, at) + by + all.slice(at + length), s))
  const rest = ({ parent, textures, overrides, gui_light: _, ...more }) => JSON.stringify([bare(parent), more])
  if (rest(made) !== rest(own)) throw new Error(`${file} is another model now`)
  return edit(file, edits)
}

/**
 * Puts `overrides`, each with a number, into the model of `item` in `files`, the pack of a game whose own files are `client`, among those it may have there already. A game takes the last one that fits, so
 * the higher numbers come later.
 */
export function addNumbers (files, client, item, overrides) {
  const file = `assets/minecraft/models/item/${item}.json`
  const { parent, textures, overrides: own = [] } = client.json(`models/item/${item}.json`)
  const there = files.get(file)
  // As `text` or as an edit has it, whose last one that is.
  const had = !there ? own : there.kind === 0 ? there.json.overrides : JSON.parse(`{${there.edits.at(-1)[2].slice(1)}}`).overrides
  const number = ({ predicate }) => predicate.custom_model_data ?? 0
  files.set(file, text({ parent, textures, overrides: [...had, ...overrides].sort((a, b) => number(a) - number(b)) }))
}

/**
 * The model in `file` cut along the holes in `pictures`: [{ key, name, file }], where a picture without holes
 * has no `file`. `how` as engine/textures/cutout.calx reads it. The models in the files `more` become part of it.
 */
export const pieces = (file, how, pictures, more = []) => ({ kind: 5, file, how, pictures, ...more.length && { more } })

/**
 * The model in `file` turned by `x` and `y` as a blockstates file does, with every element larger by `grow` thousandths of a sixteenth on each side and
 * without what only a block has. `how` says as engine/textures/turned.calx reads it how the pictures are turned first, and `without` which sides of the
 * block go, a bit for each, `ONE_SIDE` in it that a leaf has a picture on one side only, and `BRIGHT` that what it draws without shade goes. With `FLAT_X` in it an upright
 * plane from corner to corner is flat in x before it leans, and with `LEANS_BACK` it leans by -45 degrees. The models `more`, [{ file, how, x, y }],
 * become part of it.
 */
export const ONE_SIDE = 64
export const BRIGHT = 128
export const FLAT_X = 256
export const LEANS_BACK = 512
export const turnedBy = (file, how, x, y, grow, without, more = []) => ({ kind: 6, file, how, turn: x / 90 + y / 90 * 4, grow, without, ...more.length && { more: more.map(m => m.file), turns: more.map(m => [m.how, m.x / 90 + m.y / 90 * 4]) } })

/**
 * A part of a mob as a model, from the model classes in `files` and behind them its picture, by what `how` says of the shape (`SHAPES` in mobs.js): that of bone number
 * `part`. Or `sheet` for where all bones are joined, without a picture. One change makes all models of a shape, a line each.
 */
export const mobPart = (files, how, part) => ({ kind: part === 'sheet' ? 8 : 7, files, how, part })

/**
 * A picture `width` dots wide with pieces of others on it, and nothing in between. `parts` are [[file, pieces]], and a piece is where it is in
 * the picture, how large, and where it goes: [x, y, width, height, x, y]. Where it has nothing there is what the one before it has.
 */
export const sheet = (width, parts, height = width) => ({ kind: 9, file: parts[0][0], more: parts.slice(1).map(p => p[0]), width, height, pieces: parts.map(p => p[1]) })

/**
 * The picture in `file` with every dot `times` as wide and high, `mark` as [red, green, blue, strength] in its corner, and pieces of others in it as they are, over what is there: `parts` as `sheet`
 * has them. It gets a list of its colors.
 */
export const enlarged = (file, times, mark, parts = []) => ({ kind: 15, file, times, mark, more: parts.map(p => p[0]), pieces: parts.map(p => p[1]) })

/**
 * The letters in the first `rows` of `file`, a picture with so many beside and below each other, each in a cell of a font for maps (`CELLS` in texts.js), and `how` they are there: with a shadow to the right and below, a quarter as bright,
 * with 1, and bold with 2.
 */
export const celled = (file, letters, rows, { high, top }, how) => ({ kind: 16, file, letters, rows, high, top, how })

// In the order the engine has them.
const SIDES = ['down', 'up', 'north', 'south', 'west', 'east']

/** A name such as `minecraft:block/stone` or `block/stone` as a path: `block/stone`. */
export const bare = name => name.replace(/^minecraft:/, '')

/** The protocols that first read a form older games fail on or take for something else. */
export const SINCE = {
  // Light from the front on a model with sides, in a slot. 1.15.2 to 1.16.5 light the wrong sides then.
  front: 755,
  // A model that says how it is lit in a slot at all. Before, one with elements is lit from the side there. 1.15 and 1.15.1 pay no heed to it.
  lit: 573,
  // An item in a frame that is turned by its model alone.
  frames: 315,
  // All of the world's height, and so the clouds where they should be. The games before see the world 64 blocks too high
  // (docs/steps/notes/s754_755.md), and draw their clouds at a height of their own, which is right above the sea. Where a server
  // shows them the real heights the engine makes the same pack without that (engine/textures/recipe.calx, `CLOUDS`).
  sky: 755,
  // A texture of a model as {"sprite": ..., "force_translucent": ...}, not just its name.
  sprites: 775,
  // "shade_direction_override" in place of "shade": false.
  shade: 777,
  // A picture of a model that is named through another one of the same file, such as "particle": "#side". Before 1.15 the
  // game finds nothing then, and what breaks off the block is purple and black.
  inner: 573,
  // A model of an item for the hand alone, in its definition.
  hands: 769,
  // What is worn is told in `equipment` and not in `models/equipment`.
  equipment: 769,
  // How an item looks on a shelf: before 1.21.9 the name fails the whole definition.
  shelf: 773,
  // The darker copper of a copper trim on copper armor.
  darkerCopper: 773,
  // The folder and most names the pictures of blocks have now.
  pictures: 393,
  // A model with elements of its own that has a parent too: 1.8 takes one or the other.
  both: 107,
  // A PNG without a palette that is gray, or has one color for what is see-through. Before 1.13 the game
  // leaves its pictures to Java, which makes gray ones too bright and such a color black.
  plainPictures: 393,
  // A picture that is wider than it is high. Before 1.14 the game throws "broken aspect ratio and not an animation" over it.
  widePictures: 477
}

/** Whether a game before 1.13 shows a picture wrongly, by its bytes. */
export const misread = png => png[25] === 0 || png[25] === 4 || (png[25] === 2 && png.includes('tRNS'))

// The picture of an armor stand up to 26.4, and how much of 255 its dots have in the pack: the least that is more than a tenth, and some. From 1.15 on a
// game draws all that has more than one of 255, of a stand that can be seen too (`RenderType.entityCutoutNoCull`, 1.15.2 and 1.16.5 jars). From 1.17 on that is a tenth again, and the pack says what is left out of a ghost (shaders.js).
const GHOST = 'assets/minecraft/textures/entity/armorstand/wood.png'
const ghostly = protocol => protocol >= 573 && protocol < SHADERS ? 5 : 28

/** The first protocol (1.19.3) that has lists of the pictures it puts together on one sheet, by what they are for, and the one for the models of blocks and items. */
export const LISTED = 761
const BLOCKS_LIST = 'assets/minecraft/atlases/blocks.json'
/** Whether the game has the picture `name` for a model without a list. */
export const inFolder = name => /^(\w+:)?(block|item)\//.test(name)

/**
 * The first protocol (1.21.11) whose players lift the arm with a spear in it, by how many degrees more than with any other item, and the model that says how
 * a spear is held (`SpearAnimations.thirdPersonHandUse` and `HumanoidModel.poseRightArm` in its jar: 90 less 0.8 for 18).
 */
export const SPEARS = 774
const LIFTED = 26
const SPEAR = 'item/spear_in_hand'

/** The model of a spear in shapes.js, and what turns and shrinks it to the picture for the hand as the newest client has it. Its tip and its end are as far out as a model may reach. */
export const HELD = { model: 'refract:item/spear', turn: 45, scale: [0.48, 0.48, 1 / 4.4] }

/**
 * How somebody else holds a spear they charge with, in the arm of a game that holds up a shield (`charges` in engine/steps/s773_774/clientbound.calx), so that it is where
 * the newest game has it after a second: along the look and lying flat. Worked out from `SpearAnimations` (1.21.11) and `HumanoidModel.poseBlockingArm` (1.21.4 and 1.21.10).
 */
const CHARGED = { right: { rotation: [-50, -2, -69], translation: [4.3, 3, 2.2] }, left: { rotation: [130, 2, -111], translation: [4.3, 3, 2.2] } }

/**
 * And how the player's own is held while they charge on foot. Their arm stays at rest, as their game isn't told that they use anything (`engine/steps/s773_774/spears.calx`).
 * Before their eyes it is where the newest game has it after a second (`SpearAnimations.firstPersonUse`, 26.4.1), and from outside it lies along the look, in the fist.
 */
const OWN_CHARGED = {
  first: { right: { rotation: [115, 0, 125], translation: [4.13, 1.11, -0.67] }, left: { rotation: [-65, 0, 55], translation: [4.13, 1.11, -0.67] } },
  third: { right: { rotation: [-13.5, 0.3, -39.1], translation: [-0.4, 1.78, 0.09] }, left: { rotation: [166.5, -0.3, -140.9], translation: [-0.4, 1.78, 0.09] } }
}

/**
 * On a mount the player's own game holds a spear up, so it is `CHARGED` from outside, and before their eyes it belongs where `OWN_CHARGED` has it. From 1.21.4 on the game turns whatever is held up like
 * a shield and is none, so there this is the same place with that turn undone (`ItemInHandRenderer.renderArmWithItem`, `BLOCK`, 1.21.4 and 1.21.10 jars).
 */
const TURNS_FROM = 769
const HELD_UP = { right: { rotation: [175.96, 39.07, -160.04], translation: [4.105, -5.381, 1.921] }, left: { rotation: [-4.04, -39.07, -19.96], translation: [4.105, -5.381, 1.921] } }

const round = n => Math.round(n * 1e4) / 1e4
// The ways a spear is held in the pack: the name of the model, and what each hand's place in the newest client's becomes for the game of a protocol.
const HOLDS = {
  held: { name: `minecraft:${SPEAR}`, as: (held, person) => person === 'third' ? { ...held, rotation: held.rotation.map((n, i) => i ? n : n + LIFTED) } : held },
  charged: { name: 'refract:item/spear_charged', as: (held, person, hand, protocol) => ({ ...held, ...(person === 'third' ? CHARGED : protocol < TURNS_FROM ? OWN_CHARGED.first : HELD_UP)[hand] }) },
  own: { name: 'refract:item/spear_own_charged', as: (held, person, hand) => ({ ...held, ...OWN_CHARGED[person][hand] }) }
}
// One of them for a game that has a single model for an item wherever it is: that in shapes.js, turned and shrunk to the flat one for the hand. The game leaves its colors alone too: up to 1.10.2
// it colors a flat picture on a shield like a banner (`ItemColors`, 1.10.2 jar), and somebody else has a spear as a shield.
const forAll = ({ name, as }) => ({
  name: name.replace('minecraft:', 'refract:'),
  parent: HELD.model,
  as (held, person, hand, protocol) {
    const { rotation: [x, y, z], scale, ...more } = as(held, person, hand, protocol)
    return { ...more, rotation: [x, y, z + (hand === 'right' ? HELD.turn : -HELD.turn)], scale: scale.map((n, i) => round(n * HELD.scale[i])) }
  }
})

const wide = png => png.readUInt32BE(16) > png.readUInt32BE(20)

// Finds what `pattern` matches in the text and gives [from, length, replacement] for each.
const changes = (s, pattern, by) => [...s.matchAll(pattern)].map(m => [m.index, m[0].length, by(m)])

/** The keys of a model's `textures` that name another key of theirs. One that names itself waits for a model made of this one. */
export const inner = textures => Object.keys(textures).filter(key => {
  const name = textures[key]
  return typeof name === 'string' && name.startsWith('#') && name !== `#${key}` && name.slice(1) in textures
})

/** The edits that make a model of the newest client readable for `protocol`. */
function modelEdits (s, protocol) {
  const out = []
  if (protocol < SINCE.front) {
    out.push(...changes(s, /"gui_light"\s*:\s*"front"\s*,\s*|,\s*"gui_light"\s*:\s*"front"/g, () => ''))
  }
  if (protocol < SINCE.sprites) {
    out.push(...changes(s, /\{[^{}]*"sprite"\s*:\s*("[^"]+")[^{}]*\}/g, m => m[1]))
  }
  if (protocol < SINCE.shade) {
    out.push(...changes(s, /"shade_direction_override"\s*:\s*"[a-z]+"/g, () => '"shade": false'))
  }
  if (protocol < SINCE.darkerCopper) {
    out.push(...changes(s, /_copper_darker"/g, () => '_copper"'))
  }
  const { parent, elements, ambientocclusion, textures = {} } = JSON.parse(s)
  if (protocol < SINCE.both && parent && elements) {
    out.push(...changes(s, /"parent"\s*:\s*"[^"]+"\s*,\s*|,\s*"parent"\s*:\s*"[^"]+"/g, () => ''))
  }
  if (protocol < SINCE.inner) {
    const from = s.indexOf('"textures"')
    const to = s.indexOf('"elements"', from)
    for (const key of inner(textures)) {
      let last = textures[key]
      while (textures[last.slice?.(1)] && textures[last.slice(1)] !== last) last = textures[last.slice(1)]
      out.push(...changes(s, new RegExp(`("${key}"\\s*:\\s*)"${textures[key]}"`, 'g'), m => `${m[1]}"${last.sprite ?? last}"`).filter(([at]) => at > from && (to < 0 || at < to)))
    }
  }
  if (ambientocclusion === undefined && reachesOut(elements)) out.push([s.indexOf('{') + 1, 0, '"ambientocclusion": false,'])
  return out.sort((a, b) => a[0] - b[0])
}

// Where the list or the object is that the text of a model has for `key`: [from, length].
function inside (s, key) {
  const from = s.search(new RegExp(`(?<="${key}"\\s*:\\s*)[[{]`))
  let deep = 0
  for (let at = from; at < s.length; at++) {
    if ('[{'.includes(s[at])) deep++
    else if (']}'.includes(s[at]) && --deep === 0) return [from, at + 1 - from]
  }
  throw new Error(`a model has no end for its ${key}`)
}

// The edits that leave out `key`, if the text of a model has it and something behind it.
function without (s, key) {
  if (!(key in JSON.parse(s))) return []
  const start = s.indexOf(`"${key}"`)
  const [from, length] = inside(s, key)
  const [behind] = s.slice(from + length).match(/^\s*,\s*/)
  return [[start, from + length + behind.length - start, '']]
}

/** The edits that make an item definition of the newest client readable for `protocol`. */
function definitionEdits (s, protocol) {
  return protocol < SINCE.shelf ? changes(s, /,\s*"on_shelf"/g, () => '') : []
}

// A file as text, whose characters edits count and the plugin counts as bytes.
function source (jar, file) {
  const bytes = jar.read(file)
  const s = bytes.toString('utf8')
  if (s.length !== bytes.length) throw new Error(`${file} has letters of more than one byte`)
  return s
}

const resolved = new WeakMap()
/** What a model comes to: its textures, elements and the way it is held, parents included. */
export function resolve (jar, name) {
  if (!resolved.has(jar)) resolved.set(jar, new Map())
  const known = resolved.get(jar)
  if (!known.has(name)) known.set(name, whole(jar, name))
  return known.get(name)
}

function whole (jar, name) {
  const file = `models/${bare(name)}.json`
  if (!jar.has(file)) return { builtin: bare(name), textures: {}, display: {} }
  const m = jar.json(file)
  const parent = m.parent ? resolve(jar, m.parent) : { textures: {}, display: {} }
  const textures = Object.fromEntries(Object.entries(m.textures ?? {}).map(([k, v]) => [k, bare(v.sprite ?? v)]))
  return {
    ...parent,
    ...(m.elements && { elements: m.elements.map(plain) }),
    ...(m.gui_light && { light: m.gui_light }),
    ...((m.ambientocclusion === false || m.ambientocclusion === undefined && reachesOut(m.elements)) && { flat: true }),
    textures: { ...parent.textures, ...textures },
    display: { ...parent.display, ...m.display }
  }
}

// Whether a model reaches more than a quarter of a block out of its own. 1.16.5 works out the soft shadow of such a
// side past its end, where it turns black: the petals of a spore blossom did. The game's own pitcher plant goes without
// that shadow, so every such model does.
function reachesOut (elements = []) {
  return elements.some(({ from, to, rotation: r }) => {
    const turn = r?.axis && [Math.cos(r.angle * Math.PI / 180), Math.sin(r.angle * Math.PI / 180), ...{ x: [1, 2], y: [2, 0], z: [0, 1] }[r.axis]]
    for (let n = 0; n < 8; n++) {
      const p = [0, 1, 2].map(i => (n >> i & 1 ? to : from)[i])
      if (turn) {
        const [cos, sin, i, j] = turn
        const [a, b] = [p[i] - r.origin[i], p[j] - r.origin[j]]
        p[i] = r.origin[i] + a * cos - b * sin
        p[j] = r.origin[j] + a * sin + b * cos
      }
      if (p.some(v => v < -4.01 || v > 20.01)) return true
    }
    return false
  })
}

// How an element is turned, around one axis if that says it all: a hanging sign's chains have an angle for each, and half a turn around x and another around z
// are half a turn around y.
const around = r => Math.abs(r.x) === 180 && Math.abs(r.z) === 180 ? { angle: (r.y < 0 ? -180 : 180) - r.y, axis: 'y', origin: r.origin } : r

// An element without what only its author reads, and with the shade written the old way. The model of a heavy core names its picture without the hash.
function plain ({ name, __comment, comment, shade_direction_override: up, ...e }) {
  const faces = Object.fromEntries(Object.entries(e.faces).map(([side, f]) => [side, f.texture.startsWith('#') ? f : { ...f, texture: `#${f.texture}` }]))
  return { ...e, faces, ...e.rotation && { rotation: around(e.rotation) }, ...up && { shade: false } }
}

/** The file a model has its elements from: its own or one of its parents'. */
export function shaped (jar, name) {
  const file = `models/${bare(name)}.json`
  const m = jar.json(file)
  return m.elements ? file : shaped(jar, m.parent)
}

/** Collects the files one pack needs. `newest` and `client` are jars. */
export class Files {
  constructor (newest, client, protocol) {
    Object.assign(this, { newest, client, protocol, files: new Map(), differing: new Map(), listed: new Set() })
  }

  /** Puts a file of our own in the pack. */
  put (path, made) {
    const old = this.files.get(path)
    if (old && JSON.stringify(old) !== JSON.stringify(made)) throw new Error(`${path} would be two files in one pack`)
    this.files.set(path, made)
  }

  /** The model `name` of the newest game under the name it goes by in the pack. */
  named (name) {
    const own = this.protocol < SINCE.pictures && this.reshaped(name)
    if (own) return own
    this.model(name)
    return `minecraft:${bare(name)}`
  }

  /** Makes sure the client has the model `name` and everything it is made of. */
  model (name) {
    const path = bare(name)
    if (path.startsWith('builtin/') || path.startsWith('refract:')) return
    const file = `models/${path}.json`
    const at = `assets/minecraft/${file}`
    if (this.files.has(at)) return
    if (this.client.has(file)) {
      if (!this.newest.has(file)) return
      const [a, b] = [this.newest, this.client].map(j => JSON.stringify(resolve(j, path)))
      if (a !== b) this.differing.set(path, [a, b])
      return
    }
    this.files.set(at, this.copied(file))
  }

  // The newest game's model in `file`, with what it is made of in the pack or in the client.
  copied (file) {
    const s = source(this.newest, file)
    const m = this.newest.json(file)
    const alone = m.elements && this.protocol < SINCE.both
    if (alone && m.parent && Object.keys(resolve(this.newest, m.parent).textures).length) throw new Error(`${file} needs pictures of its parent's`)
    const parent = m.parent && !alone && this.reshaped(m.parent)
    if (m.parent && !parent && !alone) this.model(m.parent)
    for (const t of Object.values(m.textures ?? {})) this.texture(t.sprite ?? t)
    const edits = [...modelEdits(s, this.protocol), ...parent ? changes(s, /("parent"\s*:\s*)"[^"]+"/g, x => `${x[1]}"${parent}"`) : []]
    return edit(file, edits.sort((a, b) => a[0] - b[0]))
  }

  // A model may have got another shape since the client: `flowerbed_3` did after 1.20.1. What is made of it gets a
  // copy of the newer one. Returns the copy's name, or null where the client's own will do. Before 1.13 pictures had other
  // names, and the model `pumpkin` a face.
  reshaped (name) {
    const path = bare(name)
    const file = `models/${path}.json`
    if (!this.client.has(file) || !this.newest.has(file)) return null
    const [a, b] = [this.newest, this.client].map(j => {
      const { elements, textures } = resolve(j, path)
      return JSON.stringify(this.protocol < SINCE.pictures ? [elements, textures] : elements)
    })
    if (a === b) return null
    this.put(`assets/refract/models/${path}.json`, this.copied(file))
    return `refract:${path}`
  }

  /**
   * The model `name` without what the game colors by the biome: a face with a `tintindex` is colored on
   * any block that has a color, also when the model's own block has none. Returns the name of the copy.
   */
  untinted (name) {
    const path = bare(name)
    const file = `models/${path}.json`
    const m = this.newest.json(file)
    const s = source(this.newest, file)
    const parent = m.parent && resolve(this.newest, m.parent).elements && !m.elements ? this.untinted(m.parent) : null
    if (m.parent && !(m.elements && this.protocol < SINCE.both)) this.model(m.parent)
    for (const t of Object.values(m.textures ?? {})) this.texture(t.sprite ?? t)
    const edits = [
      ...modelEdits(s, this.protocol),
      ...changes(s, /"tintindex"\s*:\s*-?\d+\s*,\s*|,\s*"tintindex"\s*:\s*-?\d+/g, () => ''),
      ...parent ? changes(s, /("parent"\s*:\s*)"[^"]+"/g, x => `${x[1]}"${parent}"`) : []
    ].sort((a, b) => a[0] - b[0])
    this.put(`assets/refract/models/${path}_plain.json`, edit(file, edits))
    return `refract:${path}_plain`
  }

  /** The shape of the model `name` as the model `as` of Refract's own, with the elements `more` drawn behind its own, and without its pictures and how it is held. */
  carried (name, as, more) {
    const file = `models/${bare(name)}.json`
    const s = source(this.newest, file)
    const edits = [...modelEdits(s, this.protocol), ...without(s, 'display'), ...without(s, 'textures')]
    // The last bracket of a model is that of its elements, unless something comes behind them.
    const [from, length] = inside(s, 'elements')
    const end = s.slice(0, from + length - 1).trimEnd().length
    edits.push([end, 0, `,${JSON.stringify(more).slice(1, -1)}`])
    this.put(`assets/refract/models/${as}.json`, edit(file, edits.sort((a, b) => a[0] - b[0])))
  }

  /** The first frame of the moving picture `name`, as one that stands still. */
  first (name) {
    const picture = `${name}_still`
    this.files.set(`assets/refract/textures/${picture}.png`, sheet(16, [[`textures/${name}.png`, [[0, 0, 16, 16, 0, 0]]]]))
    return `refract:${picture}`
  }

  /**
   * The model `name` cut along the holes in its pictures, for blocks the client draws without. `holed` says
   * of a picture whether it has any, `as` gives the name of another picture in place of one, for `mark`, and `plain`
   * leaves out what the game colors by the biome. `lock` is what `locks` of states.js gives. The models `more` are
   * joined to it, which are drawn with the same pictures. Returns the model's name.
   */
  pieces (name, holed, { plain = false, as = t => `minecraft:${t}`, mark = '', lock = {}, more = [] } = {}) {
    const all = [name, ...more].map(n => resolve(this.newest, n))
    const elements = all.flatMap(m => m.elements)
    const flat = all.some(m => m.flat)
    const textures = Object.assign({}, ...all.map(m => m.textures))
    const keys = [...new Set([...elements.flatMap(e => Object.values(e.faces).map(f => f.texture.slice(1))), ...textures.particle ? ['particle'] : []])]
    const pictures = keys.map(key => {
      const last = lastOf(textures, key)
      const t = textures[last]
      const own = as(t, last)
      if (own === `minecraft:${t}`) this.texture(t)
      return { key, name: own, file: key !== 'particle' && holed(t) ? `textures/${t}.png` : null }
    })
    const turned = SIDES.map(side => elements.some(e => e.faces[side]) ? lock[side] ?? 0 : 0)
    const path = `${bare(name)}_pieces${more.length ? `_${more.length + 1}` : ''}${mark}${plain ? '_plain' : ''}${turned.some(Boolean) ? `_${turned.join('')}` : ''}`
    const how = turned.reduce((all, quarters, i) => all + (quarters << 2 + i * 2), (plain ? 1 : 0) + (flat ? 2 : 0))
    const files = [name, ...more].map(n => shaped(this.newest, n))
    this.put(`assets/refract/models/${path}.json`, pieces(files[0], how, pictures, files.slice(1)))
    return `refract:${path}`
  }

  /**
   * How a spear is held in a game that doesn't lift the arm for it, so that it is where it is in the newest. `how`: at rest (`held`), charged with by somebody else
   * or by a player who rides (`charged`), or by one on foot (`own`). Returns the model's name.
   */
  spear (how) {
    const { name, parent, as } = this.protocol < SINCE.hands ? forAll(HOLDS[how]) : HOLDS[how]
    const file = `models/${SPEAR}.json`
    this.model(this.newest.json(file).parent)
    const s = source(this.newest, file)
    const hands = changes(s, /(?<="(first|third)person_(right|left)hand"\s*:\s*)\{[^{}]*\}/g, ([held, ...which]) => JSON.stringify(as(JSON.parse(held), ...which, this.protocol)))
    const of = !parent ? [] : changes(s, /(?<="parent"\s*:\s*)"[^"]*"/g, () => JSON.stringify(parent))
    if (hands.length !== 4 || parent && of.length !== 1) throw new Error('a spear is held another way now')
    this.files.set(`assets/${name.replace(':', '/models/')}.json`, edit(file, [...modelEdits(s, this.protocol), ...hands, ...of].sort((a, b) => a[0] - b[0])))
    return name
  }

  /** The model of the spear `name`, held as `how` says (`spear`). Where a game has a single one for all places it has the picture for a slot in it too. */
  spearModel (name, how) {
    const [slot, hand] = [name, `${name}_in_hand`].map(n => resolve(this.newest, `item/${n}`).textures.layer0)
    const model = `refract:item/${name}${how === 'held' ? '' : `_${how}`}`
    // In a slot it has the light of a flat item, as the side that shows there is turned to the front.
    const both = { ...this.protocol >= SINCE.lit && { gui_light: 'front' }, textures: { slot, hand, particle: slot } }
    this.put(`assets/${model.replace(':', '/models/')}.json`, text({ parent: this.spear(how), ...this.protocol < SINCE.hands ? both : { textures: { layer0: hand } } }))
    return model
  }

  /**
   * The definition of the spear `name` for a game that has definitions and doesn't lift the arm for it. Somebody else charges
   * when the server says so. The player does as long as the button is down, if the spear is what they hold: a spear in the other hand may not be what they use.
   */
  spearDefinition (name) {
    this.spear('held')
    const model = how => ({ type: 'minecraft:model', model: this.spearModel(name, how) })
    const when = (property, yes, no, more) => ({ type: 'minecraft:condition', property: `minecraft:${property}`, ...more, on_true: yes, on_false: no })
    this.definition(name, s => {
      const out = changes(s, /(?<="fallback"\s*:\s*)\{[^{}]*\}/g, ([it]) => {
        const rests = JSON.parse(it)
        return JSON.stringify(when('using_item', model('charged'), when('selected', when('keybind_down', model('own'), rests, { keybind: 'key.use' }), rests)))
      })
      if (out.length !== 1) throw new Error(`${name} is drawn another way now`)
      return out
    })
  }

  texture (name) {
    if (name.startsWith('#') || name.startsWith('refract:')) return
    const file = `textures/${bare(name)}.png`
    if (this.client.has(file)) return
    // Armor trims are colored by the game itself, from a picture it has.
    if (bare(name).startsWith('trims/items/')) return
    this.files.set(`assets/minecraft/${file}`, this.readable(file))
    // How it moves.
    if (this.newest.has(`${file}.mcmeta`)) this.files.set(`assets/minecraft/${file}.mcmeta`, copy(`${file}.mcmeta`))
  }

  /** The picture `name` for a model of ours, from any folder. What isn't in those for blocks and items the game has for a model only if it is in a list, from 1.19.3 on. */
  onSheet (name) {
    this.texture(name)
    if (this.protocol < LISTED || inFolder(name)) return
    this.listed.add(bare(name))
    this.files.set(BLOCKS_LIST, text({ sources: [...this.listed].sort().map(resource => ({ type: 'single', resource })) }))
  }

  /** The definition of item `name`, which games read from 1.21.4 on, with its models. `more` gives further changes to its text. */
  definition (name, more = () => []) {
    const file = `items/${name}.json`
    const { model } = this.newest.json(file)
    const s = source(this.newest, file)
    this.files.set(`assets/minecraft/${file}`, edit(file, [...definitionEdits(s, this.protocol), ...more(s)].sort((a, b) => a[0] - b[0])))
    for (const m of modelsOf(model)) this.model(m)
    for (const t of picturesOf(model)) this.picture(t)
  }

  /**
   * What the armor `name` looks like when worn, from 1.21.2 on: a file that names a picture for each layer, such as
   * a horse's. The client drops a file with a layer it doesn't know. Returns what to call it, or nothing if the game doesn't
   * know `layer`. The game's own files stay: netherite had no horse armor yet.
   */
  equipment (name, layer) {
    // Where the file is, and which files the client has there.
    const at = (protocol, file) => `${protocol < SINCE.equipment ? 'models/' : ''}equipment/${file}`
    const known = new Set(this.client.list(at(this.protocol, '')).flatMap(file => Object.keys(this.client.json(file).layers)))
    if (!known.has(layer)) return
    const layers = Object.entries(this.newest.json(`equipment/${name}.json`).layers).filter(([key]) => known.has(key))
    const file = at(this.protocol, `${name}.json`)
    const space = this.client.has(file) ? 'refract' : 'minecraft'
    this.put(`assets/${space}/${file}`, text({ layers: Object.fromEntries(layers) }))
    for (const [key, list] of layers) for (const { texture } of list) this.picture(`textures/entity/equipment/${key}/${bare(texture)}.png`)
    return `${space}:${name}`
  }

  /**
   * The armor `name` as a trim that covers all of the armor beneath, for games that draw trims and go by the item for the rest: a picture for the
   * leggings and one for the other pieces, and their place in the list the game has of such pictures. The patterns of trims the game
   * lacks come along (engine/textures/trims.calx): it gives those the colors of each material itself, as it does its own. And each pattern comes on this armor, for a piece that has it.
   */
  trims (name) {
    if (name !== 'copper') throw new Error(`engine/textures/trims.calx has no trim for ${name} armor`)
    const pictures = { [`worn_${name}`]: 'humanoid', [`worn_leggings_${name}`]: 'humanoid_leggings' }
    for (const [own, layer] of Object.entries(pictures)) this.put(`assets/refract/textures/trims/models/armor/${own}.png`, copy(`textures/entity/equipment/${layer}/${name}.png`))
    const sources = Object.keys(pictures).map(own => ({ type: 'single', resource: `refract:trims/models/armor/${own}` }))
    const patterns = this.newest.list('textures/trims/entity/humanoid/').filter(file => file.endsWith('.png')).map(file => file.slice(file.lastIndexOf('/') + 1, -4))
    const strange = patterns.find(pattern => !PATTERNS.includes(pattern))
    if (strange) throw new Error(`engine/textures/trims.calx has no pattern ${strange}`)
    // The pictures of `which` patterns, for the leggings and for the rest, as `make` has them.
    const pictured = (which, mark, make) => which.flatMap(pattern => [[pattern, 'humanoid'], [`${pattern}_leggings`, 'humanoid_leggings']].map(([own, layer]) => {
      this.put(`assets/refract/textures/trims/models/armor/${mark}${own}.png`, make(`textures/trims/entity/${layer}/${pattern}.png`, layer))
      return `refract:trims/models/armor/${mark}${own}`
    }))
    const own = this.client.json('atlases/armor_trims.json').sources.find(source => /(^|:)paletted_permutations$/.test(source.type))
    const newer = patterns.filter(pattern => !this.client.has(`textures/trims/models/armor/${pattern}.png`))
    if (newer.length) sources.push({ ...own, textures: pictured(newer, '', file => copy(file)) })
    const all = [0, 0, 64, 32, 0, 0]
    const textures = pictured(patterns, 'worn_', (file, layer) => sheet(64, [[`textures/entity/equipment/${layer}/${name}.png`, [all]], [file, [all]]], 32))
    // The armor is iron to the game, which has a trim of iron darker there. On copper it is one of copper that is, by a list of colors only the newest game has.
    const palette = `trims/color_palettes/${name}_darker`
    this.put(`assets/refract/textures/${palette}.png`, copy(`textures/palettes/trim/${name}_darker.png`))
    const plain = Object.fromEntries(Object.entries(own.permutations).filter(([material]) => !material.endsWith('_darker')))
    sources.push({ ...own, textures, permutations: { ...plain, iron_darker: plain.iron, [name]: `refract:${palette}` } })
    this.put('assets/minecraft/atlases/armor_trims.json', text({ sources }))
  }

  /** The picture in `file`, written anew in full color where the client would misread it, and square where it has to be. */
  readable (file) {
    const { protocol } = this
    return (protocol < SINCE.plainPictures && misread(this.newest.read(file))) || (protocol < SINCE.widePictures && wide(this.newest.read(file))) ? tint(file, 0xFFFFFF) : copy(file)
  }

  /** No clouds: a picture of Minecraft's own with nothing in it in the place of theirs. */
  clearSky () {
    this.files.set('assets/minecraft/textures/environment/clouds.png', this.readable('textures/block/redstone_dust_overlay.png'))
  }

  /**
   * An armor stand that nobody can see is no ghost to a spectator. What a game draws of one has 0.15 of its picture's strength then. From 1.15 on it leaves out what has
   * less than one of 255, and anything more hides the coat behind it, as if it were solid. Up to 1.14.4 it draws next to nothing, and hides nothing. A stand that can be seen is drawn without letting anything through. The picture is the newest one: Mojang painted it anew in 1.14.
   */
  clearGhosts () {
    this.files.set(GHOST, faint('textures/entity/armorstand/armorstand.png', ghostly(this.protocol)))
  }

  /** How a game from 1.17 to 1.19.3 draws what an armor stand wears, and its ghost. */
  shade () {
    for (const [path, how] of Object.entries(SHADED)) this.files.set(path, text(how))
  }

  /** A picture that code draws with, such as a chest's. */
  picture (file) {
    if (!this.client.has(file)) this.files.set(`assets/minecraft/${file}`, this.readable(file))
  }
}

/** The name a face's texture goes by that has a picture, and no other name, behind it. */
export function lastOf (textures, key) {
  while (textures[key]?.startsWith('#')) key = textures[key].slice(1)
  return key
}

/** Every model an item definition names. */
export function modelsOf (model) {
  if (Array.isArray(model)) return model.flatMap(modelsOf)
  if (!model || typeof model !== 'object') return []
  if (model.type === 'minecraft:model') return [model.model]
  return [...(typeof model.base === 'string' ? [model.base] : []), ...Object.values(model).flatMap(modelsOf)]
}

/** The pictures that what an item definition has drawn by code is drawn with. */
function picturesOf (model) {
  if (Array.isArray(model)) return model.flatMap(picturesOf)
  if (!model || typeof model !== 'object') return []
  if (model.type === 'minecraft:chest') return [`textures/entity/chest/${bare(model.texture)}.png`]
  if (model.type === 'minecraft:copper_golem_statue') return [bare(model.texture)]
  return Object.values(model).flatMap(picturesOf)
}
