// The blocks of one version's pack: which states they go on, and the files that give those their looks.
import { carriers, idle, strays } from './carriers.js'
import { keptForClicks } from './clicks.js'
import { stateOf } from './data.js'
import { apartBy, colorOf, nearest } from './far.js'
import { fewer, least } from './fewer.js'
import { bare, faint, lastOf, lit, resolve, text, tint } from './files.js'
import { OWN, hung, match, prepare } from './match.js'
import { FLAT, joined, oldCarriers, partsOfLine, readLine, said as told, toldOf, upright } from './old.js'
import { SHADERS, UNSHADED } from './shaders.js'
import { applies, drawer, drawings, halved, holed, locks, still, texture } from './states.js'
import { COLORS, tintOf } from './tint.js'
import { setAside } from './under.js'
import { asUnseen } from './unseen.js'
import { fromAfar, inOrder, wanted } from './wanted.js'

/** The protocols that first read a form of model or blockstate that older games fail on. */
const SINCE = {
  // A model turned around the z axis in a blockstates file.
  z: 778,
  // Parts turned by any angle, and around several axes at once.
  turns: 776
}

/**
 * What `version` shows of the blocks it lacks. `newest` and `client` are { jar, facts }, `list` the
 * version's blocks as minecraft-data has them, `down` and `up` its mappings, and `often` what `met` gives. Before
 * 1.13 `old` are its states, as old.js gives them, in place of `list` and the client's facts.
 * Returns match.js's answer, the carriers that are kept to lie under coats (`empty`), if there can be `coats`, those for plants at the click (`clicks`, clicks.js), the block states a client with the pack gets as others (`pairs`), and
 * `without`, which gives the same for when some blocks, by their names, are to have no carriers.
 */
export function chooseBlocks ({ newest, client, list, old, protocol, down, up, often, coats = false }) {
  const { spare, states } = old ? { spare: oldCarriers(client.jar, old, down), states: old } : carriers(client.jar, client.facts, list)
  // A state the mappings never give, or give as another, is no use.
  const mapped = old ? spare : spare.filter(s => down[up[s.id]] === s.id && down[up[s.to]] === s.to)
  // From 1.9 to 1.13.2 we have coats for the plants that would otherwise take a crop's age.
  // Keep every height a player can aim at, even when two ages have the same picture.
  const keepAges = coats && protocol < OWN
  const usable = mapped.filter(s => !strays(s.facts, protocol, coats) && !(keepAges && ['carrots', 'potatoes', 'nether_wart'].includes(s.block)))
  // In 1.13 a change next door can remove a cane growing away from water. Send its block again as for saplings.
  if (keepAges && !old) for (const s of usable) if (s.block === 'sugar_cane') s.turns = true
  const now = look => states[down[look.states[0]]]
  const lacks = wanted(newest.jar, newest.facts, down, up, idle, protocol < SINCE.z ? halved : undefined).map(prepare)
  const unlike = block => {
    const look = block.looks.find(l => l.usual) ?? block.looks[0]
    const state = now(look)
    const [mine, its] = [colorOf(newest.jar, look.parts, block.name, block.facts), state.line && colorOf(client.jar, partsOfLine(client.jar, state.line), state.block, state.facts)]
    return mine && its ? apartBy(mine, its) : null
  }
  const missing = old ? coats ? fromAfar(lacks.map(upright), often, unlike) : inOrder(lacks.map(upright), often, true) : inOrder(lacks, often, false, protocol >= OWN ? needs : undefined)
  const right = alreadyRight(newest.jar, client.jar, now, up)
  for (const b of missing) {
    if (old && !coats) settle(b)
    // Both halves of a door have to be of one kind.
    if (old && idle(b.facts.class)) b.alike = true
    if (toldOf(b.name, protocol) || asUnseen(b, now) || b.looks.every(l => right(b, l))) b.why = 'same'
    else if (!b.why && b.looks.some(l => !reads(newest.jar, l, protocol))) b.why = 'unread'
  }
  const { spare: rest, empty } = coats ? setAside(usable, states, id => up[id], protocol) : { spare: usable, empty: [] }
  const clicks = keptForClicks(rest, missing, protocol)
  const lend = rest.filter(c => !strays(c.facts, protocol) && !clicks.some(({ carrier }) => carrier === c))
  // The upper half of a small pitcher crop is nothing, and goes as air. Any other block would have a frame around it, with nothing in it.
  const whole = new Map(missing.map(b => [b, b.looks]))
  const seen = l => l.shape.shape !== 'none' || l.is.outline.length || now(l)?.block !== 'air'
  const answer = () => {
    for (const [b, looks] of whole) if (looks.some(seen)) b.looks = looks.filter(seen)
    const found = hung(match(missing, lend, now, protocol), lend, now, protocol)
    for (const [b, looks] of whole) b.looks = looks
    pairUp(found.shown, lend, newest.jar, client.jar)
    // Give mud the full pile itself. A swamp would otherwise take a stand for every block.
    // Do this after matching so the other blocks keep the same pictures.
    const snow = empty.find(one => one.carrier.by === 'snow')
    if (snow) {
      const mud = found.shown.find(one => one.block.name === 'mud')
      if (mud) mud.looks[0].carrier = snow.carrier
    }
    return { ...found, spare: usable, empty, clicks, states, missing, pairs: pairs(found, down, up), without }
  }
  const without = names => {
    for (const b of missing) if (names.includes(b.name)) b.why = 'acts'
    return answer()
  }
  return answer()
}

// Every door of wood does for every newer one, so they go by color: a light one on a light one. What flies off a door that breaks is of the old one, and one that is put down by a signal
// is the newer one until the server has answered. The gates the same.
export function pairUp (shown, spare, newest, client) {
  const lent = Map.groupBy(spare.filter(c => c.alone), c => c.facts.class)
  for (const [type, carriers] of lent) {
    const kinds = [...Map.groupBy(carriers, c => c.block).values()]
    const newer = shown.filter(({ looks }) => looks[0].carrier.alone && looks[0].carrier.facts.class === type)
    const plain = c => { const { file, variant } = readLine(c.line); return partsOfLine(client, `${file}#${variant}`) }
    const theirs = kinds.map(all => colorOf(client, all.flatMap(plain), all[0].block, all[0].facts))
    const taken = nearest(newer.map(({ block }) => {
      const mine = colorOf(newest, block.looks.flatMap(l => l.parts), block.name, block.facts)
      return theirs.map(color => apartBy(mine, color))
    }))
    for (const [i, { looks }] of newer.entries()) {
      for (const l of looks) l.carrier = kinds[taken[i]].find(c => readLine(c.line).variant === readLine(l.carrier.line).variant)
    }
  }
}

/** The block states a client gets as others, by what match.js found and what is drawn as nothing (`emptied` in under.js). */
export const pairs = ({ shown, doubles }, down, up, empty = []) => pairsOf([...shown, ...empty, { looks: doubles }], down, up)

// 1.8 has nothing to lay over a stand-in, and a campfire is where people live. So there it may go on a flat block that is hardly lower, and one that shows black where a picture has holes:
// its flames are cut out as they are for a moment, and stand still.
function settle (block) {
  if (!/Campfire/.test(block.facts.class)) return
  block.alike = true
  for (const look of block.looks) look.settles = true
}

// Whether a look is what the client draws of the stand-in anyway: a cauldron of water where water has no
// cauldron of its own yet, or copper with wax where it is known without.
function alreadyRight (newest, client, now, up) {
  const theirs = drawings(newest, true)
  const [by, line] = [drawings(client, true), drawer(client, true)]
  const its = state => state.line === undefined ? by(state.block, state.props) : state.line && line(partsOfLine(client, state.line))
  return (block, look) => {
    const drawn = theirs(block.name, look.props)
    const state = now(look)
    return drawn !== null && (drawn === its(state) || drawn === theirs(...stateOf(up[state.id])))
  }
}

// Whether the game of `protocol` can read what draws a look.
function reads (jar, look, protocol) {
  if (protocol < FLAT && look.parts.length > 1 && !joined(jar, look.parts)) return false
  return look.parts.flat().every(({ model, x, y, uvlock, weight, ...rest }) => {
    if (Object.keys(rest).some(k => k !== 'z' || protocol < SINCE.z)) return false
    return protocol >= SINCE.turns || (resolve(jar, model).elements ?? []).every(({ rotation: r }) => !r || (r.axis && r.angle % 22.5 === 0 && Math.abs(r.angle) <= 45))
  })
}

// Pairs of the newest version's state IDs. A look goes as its carrier, and whatever else would end up
// on that carrier goes as the carrier's twin.
function pairsOf (shown, down, up) {
  const map = new Map()
  const taken = new Map()
  for (const { looks } of shown) {
    for (const { look, carrier } of looks) {
      for (const [id, twin] of carrier.twins ?? [[carrier.id, carrier.to]]) taken.set(id, up[twin])
      // Only the bare vine, as one on the ceiling alone shares its number up to 1.12.2.
      if (carrier.farAs !== undefined) map.set(carrier.as, carrier.farAs)
      for (const id of look.states) map.set(id, carrier.as ?? up[carrier.id])
    }
  }
  for (const [id, end] of down.entries()) {
    if (taken.has(end) && !map.has(id)) map.set(id, taken.get(end))
  }
  return [...map].sort((a, b) => a[0] - b[0])
}

// One that may show fewer looks counts those, and any other all that act or look unlike.
const needs = block => fewer(block).length ? least(block) : block.looks.length

const keyOf = props => Object.entries(props).map(p => p.join('=')).join(',')

// A slab uses the light one block farther down where an ordinary cube gets none.
// Try a single light level on each face of a cube drawn on a double slab.
function evenLight (files, model) {
  const { textures, elements = [] } = resolve(files.newest, model)
  if (elements.length !== 1 || elements[0].from.join() !== '0,0,0' || elements[0].to.join() !== '16,16,16') return files.named(model)
  const faces = {}
  const pictures = { particle: texture(textures, '#particle') }
  for (const [side, face] of Object.entries(elements[0].faces)) {
    pictures[side] = texture(textures, face.texture)
    faces[side] = { texture: `#${side}`, cullface: side, ...face.rotation && { rotation: face.rotation } }
  }
  for (const name of Object.values(pictures)) files.texture(name)
  const path = `${bare(model)}_even`
  files.put(`assets/refract/models/${path}.json`, text({ ambientocclusion: false, textures: pictures, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces }] }))
  return `refract:${path}`
}

/** Puts the files for `shown` in the pack: the models, and for each block with carriers what they show. */
export function dressBlocks (files, shown) {
  const own = new Map()
  for (const { block, looks } of shown) {
    for (const { look, carrier, how } of looks) {
      const parts = look.parts.length ? look.parts : [{ model: nothing(files, look.bits, look.floor, look.cracks) }]
      const color = look.shape.tinted && tintOf(block.name, block.facts)
      const colored = color && !carrier.facts.tinted && color
      const bleached = look.shape.tinted && !color && carrier.facts.tinted
      const two = files.protocol >= 107 && files.protocol <= 404 && carrier.facts.class === 'SlabBlock' && carrier.props.type === 'double'
      const dress = model => !look.parts.length ? model : colored ? painted(files, model, colored) : bleached ? files.untinted(model) : two ? evenLight(files, model) : files.named(model)
      const one = carrier.line && parts.length > 1
      const drawn = one ? [together(files, parts, colored, bleached)] : parts.map(p => {
        const all = [p].flat().map(({ model, ...turned }) => {
          const { uvlock, ...free } = turned
          return how === 'pieces' ? { model: inPieces(files, model, colored, bleached, uvlock && free), ...free } : { model: dress(model), ...turned }
        })
        return all.length > 1 ? all : all[0]
      })
      const file = carrier.line ? readLine(carrier.line).file : carrier.block
      if (!own.has(file)) own.set(file, new Map())
      const said = own.get(file)
      if (said.has(carrier) && JSON.stringify(said.get(carrier)) !== JSON.stringify(drawn)) throw new Error(`two looks on ${carrier.block} ${keyOf(carrier.props)}`)
      said.set(carrier, drawn)
    }
  }
  for (const [name, said] of own) files.put(`assets/minecraft/blockstates/${name}.json`, text(stateFile(files, name, said)))
}

// The game takes each state from the topmost pack that says something of it, so a file needs the
// carriers only. But parts to put together are for all states of a block or for none: with those, the
// file repeats what the client says of the others, and the game goes by that first.
export function stateFile (files, name, said) {
  const states = [...said].sort((a, b) => a[0].id - b[0].id)
  // All of a block that joins what is beside it, whatever that is.
  if (states[0][0].lines === null) return { multipart: [{ apply: inBlocks(states[0][1][0]) }] }
  if (states[0][0].line) return lineFile(files, name, states.flatMap(([{ line, lines = [line], every }, [look]]) => lines.map(line => ({ ...readLine(line), every, look: inBlocks(look) }))))
  const variants = {}
  const multipart = []
  for (const [{ props }, parts] of states) {
    if (parts.length === 1) variants[keyOf(props)] = parts[0]
    else for (const apply of parts) multipart.push({ when: props, apply })
  }
  if (!multipart.length) return { variants }
  const file = files.client.json(`blockstates/${name}.json`)
  if (!file.variants) return { ...(Object.keys(variants).length && { variants }), multipart: [...partsLeft(file.multipart, states.map(([c]) => c)), ...multipart] }
  return { variants: { ...others(file.variants, states.map(([c]) => c)), ...variants }, multipart }
}

// The same for lines. Some states of a line can only look otherwise than the others by parts with conditions. The client's own part comes first, because what flies off a block that breaks is
// always of the first.
function lineFile (files, name, lines) {
  const variants = Object.fromEntries(lines.filter(l => !l.besides).map(l => [l.variant, l.look]))
  const some = Map.groupBy(lines.filter(l => l.besides), l => l.variant)
  if (!some.size) return { variants }
  const multipart = []
  const own = files.client.json(`blockstates/${name}.json`).variants
  for (const [variant, lent] of some) {
    const [{ props, every }] = lent
    const rest = every.filter(all => !lent.some(l => told(l.besides) === all)).map(all => readLine(`${name}#${variant}?${all}`).besides)
    multipart.push({ when: either(rest.map(besides => ({ ...props, ...besides }))), apply: own[variant] }, ...lent.map(l => ({ when: { ...props, ...l.besides }, apply: l.look })))
  }
  const others = { ...Object.fromEntries(Object.entries(own).filter(([variant]) => !some.has(variant))), ...variants }
  return { ...(Object.keys(others).length && { variants: others }), multipart }
}

// One condition for all in `list`. Those that differ in one property only become one, such as `age: 0|2|3`.
function either (list) {
  const out = []
  for (const one of list) {
    const apart = out.map(o => [o, Object.keys({ ...o, ...one }).filter(key => o[key] !== one[key])])
    const [near, [key] = []] = apart.find(([o, [key, ...more]]) => !more.length && key in o && key in one) ?? []
    if (near) near[key] += `|${one[key]}`
    else out.push({ ...one })
  }
  return out.length > 1 ? { OR: out } : out[0]
}

/** The client's own `parts` of a block that is made of them already, as fire is, for all states but those in `taken`. */
export function partsLeft (parts, taken) {
  const busy = new Set(taken.map(c => keyOf(c.props)))
  const [{ all, free: [key] }] = taken
  const its = new Set(taken.map(c => c.props[key]))
  const rest = [...new Set(all.map(p => p[key]))].filter(v => !its.has(v)).join('|')
  // A condition that says yes to a taken one says it for the other values of what doesn't show, and for each state left.
  const legs = leg => !taken.some(c => applies(c.props, leg))
    ? [leg]
    : [{ ...leg, [key]: rest }, ...all.filter(p => its.has(p[key]) && !busy.has(keyOf(p)) && applies(p, leg))]
  return parts.map(({ when = {}, apply }) => {
    const all = (when.OR ?? [when]).flatMap(legs)
    return { when: all.length > 1 ? { OR: all } : all[0], apply }
  })
}

// Up to 1.12.2 a blockstates file leaves out that its models are in the folder `block`.
function inBlocks (look) {
  if (Array.isArray(look)) return look.map(inBlocks)
  const model = look.model.replace(/^(\w+:)block\//, '$1')
  if (model === look.model) throw new Error(`${look.model} is no model of a block`)
  return { ...look, model }
}

// The client's own `variants` for the states that aren't in `taken`, each state by its full name where one
// line of the file covers states of both kinds.
function others (variants, taken) {
  const out = {}
  const every = taken[0].all
  const busy = new Set(taken.map(c => keyOf(c.props)))
  for (const [key, look] of Object.entries(variants)) {
    const wanted = key ? key.split(',').map(p => p.split('=')) : []
    const those = every.filter(props => wanted.every(([k, v]) => props[k] === v))
    const free = those.filter(props => !busy.has(keyOf(props)))
    if (free.length === those.length) out[key] = look
    else for (const props of free) out[keyOf(props)] = look
  }
  return out
}

/** The keys of a model's pictures that the game colors by the biome. */
export function gray ({ elements = [], textures }) {
  return new Set(elements.flatMap(e => Object.values(e.faces)).filter(f => f.tintindex !== undefined).map(f => lastOf(textures, f.texture.slice(1))))
}

/** The picture `name` painted in one color, or in none, and `bright` for a leaf that a stand wears. Where the pack can say so, that is without shade. */
export function paint (files, name, kind, bright) {
  const picture = `${name}${bright ? '_bright' : ''}${kind ? `_${kind}` : ''}`
  const file = `textures/${name}.png`
  files.put(`assets/refract/textures/${picture}.png`, bright && !kind && files.protocol >= SHADERS ? faint(file, UNSHADED) : (bright ? lit : tint)(file, COLORS[kind] ?? 0xFFFFFF))
  return `refract:${picture}`
}

// A model with what the game would color by the biome painted in one color.
function painted (files, name, kind) {
  const model = resolve(files.newest, name)
  const keys = gray(model)
  if (!keys.size) return files.named(name)
  const parent = files.named(name)
  const path = `${bare(name)}_${kind}`
  files.put(`assets/refract/models/${path}.json`, text({
    parent,
    textures: Object.fromEntries([...keys].map(key => [key, paint(files, model.textures[key], kind)]))
  }))
  return `refract:${path}`
}

// Several models that are turned alike as one.
function together (files, parts, kind, plain) {
  const [{ model, uvlock, ...free }] = parts
  return { model: inPieces(files, model, kind, plain, uvlock && free, parts.slice(1).map(p => p.model)), ...free }
}

// A model cut along the holes in its pictures, in one color if `kind` names one. `locked`: how the model is turned,
// if its pictures aren't to turn with it.
function inPieces (files, name, kind, plain, locked, more = []) {
  const model = resolve(files.newest, name)
  if (!model.elements) return files.named(name)
  const keys = new Set(kind ? [model, ...more.map(m => resolve(files.newest, m))].flatMap(m => [...gray(m)]) : [])
  // One that moves has other holes in each of its frames, so of that there is the first alone.
  const moves = t => holed(files.newest, t) && !still(files.newest, t)
  const all = [model, ...more.map(m => resolve(files.newest, m))]
  const stands = all.some(m => m.elements.some(e => Object.values(e.faces).some(f => moves(texture(m.textures, f.texture)))))
  const as = keys.size || stands ? { as: (t, key) => keys.has(key) ? paint(files, t, kind) : moves(t) ? files.first(t) : `minecraft:${t}`, mark: `${keys.size ? `_${kind}` : ''}${stands ? '_still' : ''}` } : {}
  return files.pieces(name, t => holed(files.newest, t), { plain, lock: locked && locks(locked), more, ...as })
}

// A model without anything, and `bits` for the picture of what flies about when it breaks. Up to 1.12.2 a game that finds no box in a model shows a cube of pink and
// black for it (`ModelBakery`, 1.9.4 and 1.12.2 jars), so there it has one without size. With a picture for a `floor` it has that, where the game leaves the ground out. With `cracks` it has those
// boxes, all in a dot of a sapling's picture where nothing is.
const NO_DOT = { texture: '#clear', uv: [0, 0, 1, 1] }
const cracked = new WeakMap()
function nothing (files, bits, floor, cracks) {
  if (!cracked.has(files)) cracked.set(files, [])
  const all = cracked.get(files)
  if (cracks && !all.includes(cracks)) all.push(cracks)
  const name = cracks ? `block/cracks_${all.indexOf(cracks)}` : bits ? `block/nothing_${bare(bits).replace(/^block\//, '')}` : 'block/nothing'
  const clear = cracks && 'block/oak_sapling'
  for (const t of [bits, floor, clear]) if (t) files.texture(t)
  const flat = (from, to, side, texture) => [{ from, to, faces: { [side]: { texture } } }]
  const elements = cracks ? cracks.map(b => ({ ...JSON.parse(b), faces: Object.fromEntries(['down', 'up', 'north', 'south', 'west', 'east'].map(side => [side, NO_DOT])) })) : floor ? flat([0, 0, 0], [16, 0, 16], 'up', '#floor') : files.protocol < FLAT ? flat([8, 8, 8], [8, 8, 8], 'down', '#particle') : []
  files.put(`assets/refract/models/${name}.json`, text({ ...bits && { textures: { particle: bits, ...floor && { floor }, ...clear && { clear } } }, elements }))
  return `refract:${name}`
}
