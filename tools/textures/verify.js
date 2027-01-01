// Looks a finished pack through the way the game it is for reads it: everything a file names must be in
// the pack or in the client, in a form that client knows. It only reads the zip, so it also finds what
// the rest of the tool got wrong.
import { states } from './data.js'
import { inner, LISTED, resolve, SINCE } from './files.js'
import { partsOfLine, whole } from './old.js'
import { drawer, dots, drawings, partsOf } from './states.js'
import { PAINTED } from './tint.js'

/** The first protocol that turns a model's element by any angle, and not just by steps of 22.5. */
const ANY_ANGLE = 776
/** The first (1.19) that has fonts which say how far a letter leads. */
const SPACED = 759

const OUT = { down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] }
/** Whether a slot shows the side `side` of an element, turned by `rotation`, of a model with places of its own or none, but not straight on. A slot has no depth, so what looks to the side or away isn't seen. */
export function slanted (side, rotation, { display }) {
  const by = (axis, degrees, v) => {
    const [i, j, [s, c]] = [...{ x: [1, 2], y: [2, 0], z: [0, 1] }[axis], [Math.sin, Math.cos].map(f => f(degrees * Math.PI / 180))]
    return v.map((n, k) => k === i ? n * c - v[j] * s : k === j ? v[i] * s + n * c : n)
  }
  const [x, y, z] = display?.gui?.rotation ?? [0, 0, 0]
  const ahead = by('x', x, by('y', y, by('z', z, by(rotation?.axis ?? 'x', rotation?.angle ?? 0, OUT[side]))))[2]
  return ahead > 1e-6 && ahead < 1 - 1e-6
}

const spread = name => name.includes(':') ? name.split(':') : ['minecraft', name]

/** Whether `pack` leaves the clouds of a game as they shouldn't be: up to 1.16.5 they would hang right above the sea. */
export function clouds (pack, protocol) {
  const gone = pack.files.has('assets/minecraft/textures/environment/clouds.png')
  return gone === protocol < SINCE.sky ? [] : [gone ? 'this game has no clouds, for no reason' : 'the clouds of this game are at sea level']
}

// What a step to a picture takes from the game and from the step before it, and the files it reads: `uniform vec4 A, B;`, `in vec4 c;` and `#moj_import <d>`.
const taken = text => new Set([...text.matchAll(/^\s*((?:uniform|in)\s+\w+)\s+([^;]+);/gm)].flatMap(([, kind, names]) => names.split(',').map(n => `${kind.replace(/\s+/, ' ')} ${n.trim()}`)).concat([...text.matchAll(/^\s*#moj_import\s*(<[^>]+>)/gm)].map(m => m[1])))

/** What is wrong with `pack`, a jar.js `Jar` of the finished zip, on top of `client`. */
export function faults (pack, client, protocol) {
  const out = []
  const has = path => pack.files.has(path) || client.files.has(path)
  const made = recolored(client)
  const lists = protocol >= LISTED ? [client, pack].flatMap(listed) : []
  const need = (path, name, folder, end) => {
    const [space, rest] = spread(name)
    if (folder === 'textures' && made.has(rest)) return
    if (!has(`assets/${space}/${folder}/${rest}${end}`)) out.push(`${path} names ${name}, which is nowhere`)
  }
  const model = (path, name) => { if (!/^(minecraft:)?builtin\//.test(name)) need(path, name, 'models', '.json') }
  for (const [path] of pack.files) {
    const bytes = pack.readPath(path)
    if (path.endsWith('.png')) {
      const [width, height] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
      // The pictures of mobs are only for games that have oblong ones of their own among those of blocks and items, such as a sign's. A font's are for no model.
      if (width !== height && !path.includes('/entity/') && !path.includes('/item/mob/') && !path.includes('/trims/') && !path.includes('/models/armor/') && !path.includes('/textures/font/') && !has(`${path}.mcmeta`)) out.push(`${path} is ${width} by ${height}, and doesn't move`)
      // Before 1.13 Java's own reader opens it: gray without a palette comes out too bright, and what tRNS clears black.
      const gray = bytes[25] === 0 || bytes[25] === 4
      if (protocol < 393 && (gray || (bytes[25] === 2 && bytes.includes('tRNS')))) out.push(`${path} is kept in a way the game misreads`)
      continue
    }
    // What goes into it comes from the game, under the names the game's own file has.
    if (/\.[fv]sh$/.test(path)) {
      if (!client.files.has(path)) out.push(`${path} is nothing this game draws with`)
      else {
        const known = taken(client.readPath(path).toString())
        // A picture the game has for one of the two steps is there for the other too.
        const how = path.replace(/\.[fv]sh$/, '.json')
        if (client.files.has(how)) for (const { name } of JSON.parse(client.readPath(how)).samplers ?? []) known.add(`uniform sampler2D ${name}`)
        for (const name of taken(bytes.toString())) if (!known.has(name)) out.push(`${path}: the game gives it no ${name}`)
      }
      continue
    }
    let json
    try {
      json = JSON.parse(bytes)
    } catch (e) {
      out.push(`${path}: ${e.message}`)
      continue
    }
    if (path.includes('/equipment/')) {
      const folder = path.slice(0, path.lastIndexOf('/') + 1)
      if (folder.includes('/models/') !== protocol < SINCE.equipment) out.push(`${path} is where this game doesn't look`)
      const theirs = folder.replace(/^assets\/\w+\//, 'assets/minecraft/')
      const known = new Set([...client.files.keys()].filter(f => f.startsWith(theirs)).flatMap(f => Object.keys(JSON.parse(client.readPath(f)).layers)))
      for (const [layer, list] of Object.entries(json.layers)) {
        if (!known.has(layer)) out.push(`${path}: this game has no layer ${layer}`)
        for (const { texture } of list) need(path, texture.replace(/^(\w+:)?/, `$1entity/equipment/${layer}/`), 'textures', '.png')
      }
    } else if (path.includes('/models/')) {
      if (json.parent) model(path, json.parent)
      if (json.parent && json.elements && protocol < SINCE.both) out.push(`${path} has both a parent and elements`)
      for (const o of json.overrides ?? []) model(path, o.model)
      for (const [key, t] of Object.entries(json.textures ?? {})) {
        if (typeof t !== 'string' && protocol < SINCE.sprites) out.push(`${path}: ${key} is no text`)
        const name = t.sprite ?? t
        if (!name.startsWith('#')) need(path, name, 'textures', '.png')
        if (!name.startsWith('#') && protocol >= LISTED && !made.has(spread(name)[1]) && !lists.some(l => l(name))) out.push(`${path}: the game has no list with the picture ${name} for a model`)
      }
      if (protocol < SINCE.inner) for (const key of inner(json.textures ?? {})) out.push(`${path}: ${key} names a picture through another`)
      // The side that faces the player is lit as it should be, or nearly, as in a window that leans back. Another one seen at a slant isn't.
      if (json.gui_light === 'front' && protocol < SINCE.front && json.elements?.some(e => Object.keys(e.faces).some(side => side !== 'south' && slanted(side, e.rotation, json)))) out.push(`${path} is lit from the front`)
      for (const e of json.elements ?? []) {
        if (e.shade_direction_override && protocol < SINCE.shade) out.push(`${path}: its light is written the new way`)
        if ([...e.from, ...e.to].some(v => v < -16 || v > 32)) out.push(`${path}: an element is too large`)
        const { angle, axis } = e.rotation ?? { angle: 0, axis: 'x' }
        if (protocol < ANY_ANGLE && (!axis || angle % 22.5 !== 0 || Math.abs(angle) > 45)) out.push(`${path}: an element is turned by ${angle}`)
        for (const f of Object.values(e.faces)) if (!f.texture) out.push(`${path}: a face has no texture`)
      }
    } else if (path.includes('/atlases/')) {
      if (!client.files.has(path)) out.push(`${path} is a list this game doesn't have`)
      for (const { type, resource, textures, palette_key: key, permutations } of json.sources) {
        if (type === 'single') need(path, resource, 'textures', '.png')
        // One picture in the colors of others.
        else if (/^(minecraft:)?paletted_permutations$/.test(type)) for (const picture of [...textures, key, ...Object.values(permutations)]) need(path, picture, 'textures', '.png')
        else out.push(`${path} has a source of the kind ${type}`)
      }
    } else if (path.includes('/font/')) {
      for (const p of json.providers) {
        if (p.type === 'space' ? protocol < SPACED : p.type !== 'bitmap') out.push(`${path} has letters of the kind ${p.type}`)
        if (p.type !== 'bitmap') continue
        const [space, rest] = spread(p.file)
        const picture = [pack, client].find(j => j.files.has(`assets/${space}/textures/${rest}`))?.readPath(`assets/${space}/textures/${rest}`)
        if (!picture) { out.push(`${path} names ${p.file}, which is nowhere`); continue }
        const rows = p.chars.map(row => [...row].length)
        // A game says no to the whole font for either of these.
        if (p.ascent > (p.height ?? 8)) out.push(`${path}: letters of ${p.file} stand higher than they are`)
        if (new Set(rows).size !== 1 || picture.readUInt32BE(16) % rows[0] || picture.readUInt32BE(20) % rows.length) out.push(`${path}: the letters of ${p.file} don't fit its picture`)
      }
    } else if (path.includes('/items/')) {
      walk(json, (key, value) => { if (key === 'model' || key === 'base') model(path, value) })
      if (protocol < SINCE.shelf && JSON.stringify(json).includes('"on_shelf"')) out.push(`${path} says how it lies on a shelf`)
    } else if (path.includes('/blockstates/')) {
      walk(json, (key, value) => { if (key === 'model') model(path, protocol < 393 ? value.replace(/^(\w+:)?/, '$1block/') : value) })
    }
  }
  return out
}

// What the game colors: faces with a number there. In the text of `drawings` it comes after the turn.
const gray = drawn => drawn && drawn.replace(/,(\d+),\d+,(\\"[a-z0-9_/]+\\"\])/g, ',$1,null,$2')

// A picture painted in one color stands for the gray one.
const plain = drawn => drawn && drawn.replace(new RegExp(`${PAINTED}\\b`, 'g'), '$1')

/** The files of a pack on top of the client's, as resolve of files.js asks for them. */
export class Layers {
  constructor (pack, client) { Object.assign(this, { pack, client }) }

  find (file) {
    const own = file.match(/^(\w+)\/refract:(.*)$/)
    const path = own ? `assets/refract/${own[1]}/${own[2]}` : `assets/minecraft/${file}`
    return [this.pack, this.client].find(j => j.files.has(path))?.readPath(path)
  }

  has (file) { return this.find(file) !== undefined }
  json (file) { return JSON.parse(this.find(file)) }
}

/**
 * Reads the blocks of a finished pack back as the game does, state by state: the topmost file that says
 * something of a state wins, and in one file `variants` wins over `multipart`. Each carrier must be drawn as
 * the newest game draws its look, and every other state as the client draws it. `shown` is match.js's, `list`
 * the client's blocks as minecraft-data has them.
 */
export function strangers (pack, client, newest, shown, list) {
  const out = []
  const known = new Map(list.map(b => [b.name, b]))
  const files = new Layers(pack, client)
  const both = drawer(files, true)
  const [older, newer] = [drawings(client, true), drawings(newest, true)]
  const looks = new Map()
  for (const { block, looks: all } of shown) for (const { look, carrier, how } of all) looks.set(carrier.id, { look: [block.name, look.as ?? look.props], colored: block.facts?.tinted, colors: carrier.facts.tinted, cut: how === 'pieces' && look.parts, floor: look.floor, cracks: look.cracks })
  let found = 0
  for (const path of pack.files.keys()) {
    const [, name] = /^assets\/minecraft\/blockstates\/(\w+)\.json$/.exec(path) ?? []
    if (!name) continue
    const block = known.get(name)
    if (!block) { out.push(`${path} is for a block the game doesn't have`); continue }
    const every = [...states(block)]
    const file = JSON.parse(pack.readPath(path))
    for (const key of Object.keys(file.variants ?? {})) {
      const wanted = key ? key.split(',').map(p => p.split('=')) : []
      if (!every.some(([, props]) => wanted.every(([k, v]) => props[k] === v))) out.push(`${path}: the block is never ${key}`)
    }
    for (const [id, props] of every) {
      const said = file.variants ? partsOf({ variants: file.variants }, props) : []
      const parts = said.length || !file.multipart ? said : partsOf({ multipart: file.multipart }, props)
      const drawn = parts.length ? both(parts) : file.multipart ? null : older(name, props)
      const { look, colored, colors, cut, floor, cracks } = looks.get(id) ?? {}
      if (look) found++
      // A model in pieces shows dot for dot what the whole one does.
      if (cut) {
        if (dots(files, newest, parts) !== dots(newest, newest, cut, colors && !colored)) out.push(`${path}: ${JSON.stringify(props)} doesn't show ${look[0]} ${JSON.stringify(look[1])} dot for dot`)
        continue
      }
      if (floor) {
        if (!floored(files, parts, floor)) out.push(`${path}: ${JSON.stringify(props)} isn't drawn as a floor of ${floor} and nothing else`)
        continue
      }
      if (cracks) {
        const boxes = parts.flat().flatMap(({ model }) => resolve(files, model).elements)
        if (JSON.parse(dots(files, newest, parts)).flat().some(([, , seen]) => seen.length) || boxes.length !== cracks.length) out.push(`${path}: ${JSON.stringify(props)} hasn't the ${cracks.length} boxes for cracks, or shows them`)
        continue
      }
      // Nothing colors a block that has no color, whatever its model says.
      const wanted = !look ? older(name, props) : colors && !colored ? gray(newer(...look)) : newer(...look)
      if (plain(drawn) !== wanted) out.push(`${path}: ${JSON.stringify(props)} isn't drawn as ${look ? `${look[0]} ${JSON.stringify(look[1])}` : 'the client does'}`)
    }
  }
  if (found !== looks.size) out.push(`${looks.size - found} carriers have no file`)
  return out
}

/** The same for 1.8 to 1.12.2, where a file has lines and no states: the pack may say something of a carrier's line only. A file with parts says what the client does of all others. */
export function oldStrangers (pack, client, newest, shown) {
  const out = []
  const files = new Layers(pack, client)
  const [both, newer, older] = [drawer(files, true), drawer(newest, true), drawer(client, true)]
  // One that joins what is beside it has several lines, or its whole file.
  const linesOf = ({ line, lines }) => lines === null ? [] : lines ?? [line]
  const looks = new Map(shown.flatMap(({ block, looks }) => looks.flatMap(l => linesOf(l.carrier).map(line => [line, { ...l, name: block.name, colored: block.facts.tinted, colors: l.carrier.facts.tinted }]))))
  const alone = new Set(shown.flatMap(({ looks }) => looks.filter(l => l.carrier.lines === null).map(l => l.carrier.line.split('#')[0])))
  // What the states of a line can have besides it, for each line whose states don't all look alike.
  const every = new Map([...looks.values()].filter(l => l.carrier.every).flatMap(({ carrier }) => linesOf(carrier).map(line => [line.split('?')[0], carrier.every])))
  let found = 0
  for (const path of pack.files.keys()) {
    const [, name] = /^assets\/minecraft\/blockstates\/(\w+)\.json$/.exec(path) ?? []
    if (!name) continue
    const { variants = {}, multipart, ...more } = JSON.parse(pack.readPath(path))
    if (Object.keys(more).length) out.push(`${path} says more than its lines`)
    if (alone.delete(name)) {
      if (multipart?.length !== 1 || multipart[0].when || Object.keys(variants).length || !pointed(files, [whole(multipart[0].apply)])) out.push(`${path} doesn't draw all of it as nothing`)
      continue
    }
    // A block that the client puts together from parts has any line.
    const { variants: its, multipart: parted } = client.json(`blockstates/${name}.json`)
    const lines = Object.keys(multipart ? { ...its, ...variants } : variants).flatMap(variant => {
      const line = `${name}#${variant}`
      return multipart && !variants[variant] ? every.get(line)?.map(all => `${line}?${all}`) ?? line : line
    })
    for (const line of lines) {
      const variant = line.slice(name.length + 1)
      const said = looks.get(line)
      const parts = partsOfLine(files, line)
      if (!said && multipart && its?.[variant.split('?')[0]]) {
        if (both(parts) !== older(partsOfLine(client, line))) out.push(`${path}: ${variant} isn't drawn as the client does`)
        continue
      }
      if (!said || !(parted || its[variant.split('?')[0]])) { out.push(`${path}: nothing goes on ${variant}`); continue }
      found++
      const { look, how, colored, colors } = said
      const cut = how === 'pieces' || look.parts.length > 1
      const same = !look.parts.length ? pointed(files, parts) : cut
        ? together(dots(files, newest, parts, !colored)) === together(dots(newest, newest, look.parts, !colored))
        : plain(both(parts)) === (colors && !colored ? gray(newer(look.parts)) : newer(look.parts))
      if (!same) out.push(`${path}: ${variant} isn't drawn as ${said.name} ${JSON.stringify(look.props)}`)
    }
  }
  if (found !== looks.size || alone.size) out.push(`${looks.size - found + alone.size} carriers have no line in a file`)
  return out
}

// Whether a state shows the picture `floor` flat on the ground and nothing else (nothing() in blocks.js).
function floored (jar, parts, floor) {
  return parts.length === 1 && parts.flat().every(({ model }) => {
    const { elements = [], textures } = resolve(jar, model)
    return elements.length === 1 && textures.floor === floor && JSON.stringify([elements[0].from, elements[0].to, elements[0].faces]) === '[[0,0,0],[16,0,16],{"up":{"texture":"#floor"}}]'
  })
}

// Whether nothing of `parts` is seen: a box without size. One without any box these games show as a cube of pink and black.
function pointed (jar, parts) {
  return parts.flat().every(({ model }) => {
    const { elements = [] } = resolve(jar, model)
    return elements.length > 0 && elements.every(({ from, to }) => from.every((n, i) => n === to[i]))
  })
}

// What `dots` says of several parts, as if they were one.
function together (drawn) {
  const parts = JSON.parse(drawn)
  const [[[turn]]] = parts
  return JSON.stringify([turn, parts.some(([[, flat]]) => flat), parts.flatMap(([[, , all]]) => all).sort()])
}

// What says whether a picture is one the models of blocks and items may name, for each line of the game's lists for these.
function listed (jar) {
  return ['blocks', 'items'].map(name => `assets/minecraft/atlases/${name}.json`).filter(path => jar.files.has(path)).flatMap(path => JSON.parse(jar.readPath(path)).sources)
    .filter(({ type }) => /^(minecraft:)?(directory|single)$/.test(type))
    .map(({ resource, prefix }) => resource === undefined ? name => spread(name)[1].startsWith(prefix) : name => spread(name).join(':') === spread(resource).join(':'))
}

// The pictures the game makes itself by giving one of its own other colors: armor trims.
function recolored (client) {
  const names = new Set()
  for (const [path] of client.files) {
    if (!/^assets\/minecraft\/atlases\/.*\.json$/.test(path)) continue
    for (const { textures = [], permutations = {}, separator = '_' } of JSON.parse(client.readPath(path)).sources) {
      for (const t of textures) for (const p of Object.keys(permutations)) names.add(`${spread(t)[1]}${separator}${p}`)
    }
  }
  return names
}

// Every text in `json` with its key.
function walk (json, tell) {
  for (const [key, value] of Object.entries(json ?? {})) {
    if (typeof value === 'string') tell(key, value)
    else if (value && typeof value === 'object') walk(value, tell)
  }
}
