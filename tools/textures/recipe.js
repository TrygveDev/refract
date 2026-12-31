// The recipe: what the plugin fetches and how it makes the packs from it, as bytes built into the
// engine. engine/textures/recipe.calx reads it and has the same layout in its comment.
//
// A pack is a set of entries, and each entry has everything its zip says of it: name, sizes and CRC. So
// the plugin computes nothing while it puts packs together, and can do it a few entries at a time. Nothing here has to be
// gone through to find something else: every table has rows of one length, or says where each thing is. The plugin has some
// milliseconds for a step, and a table it has to read from the start takes longer with every file more.
import { createHash } from 'node:crypto'
import { crc32, deflateRawSync } from 'node:zlib'
import { code, how, itemsOn, jsonOf, leads, looker, statesOn } from './stands.js'

export class Bytes {
  parts = []
  length = 0
  raw (bytes) { const b = Buffer.from(bytes); this.parts.push(b); this.length += b.length; return this }
  varint (n) {
    const out = []
    for (; n > 127; n = Math.floor(n / 128)) out.push((n % 128) | 128)
    return this.raw([...out, n])
  }

  /** In ten-thousandths, with the sign in the lowest bit. */
  part (number) {
    const n = Math.round(number * 10000)
    return this.varint(n < 0 ? -2 * n - 1 : 2 * n)
  }

  text (s) { const b = Buffer.from(s, 'utf8'); return this.varint(b.length).raw(b) }
  u16 (n) { return this.raw([n >> 8, n & 255]) }
  u24 (n) { return this.raw([n >> 16, (n >> 8) & 255, n & 255]) }
  u32 (n) { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return this.raw(b) }
  done () { return Buffer.concat(this.parts) }
}

const STORED = 0
const DEFLATED = 8

/** What an entry's bytes are: in the recipe itself, or in the plugin's files of what it fetched. */
const HERE = 1
const FETCHED = 2

/**
 * What the packs are made of lies in pieces of at most so many bytes, each a file of the plugin's. It reads one of them at a time and
 * adds what is in it to every pack, because reading everything at each step was most of what a step took.
 */
const PIECE = 84 * 1024
/**
 * What the changed files are made from lies in lots of at most so many bytes, but for one file that needs more. Each is for some changed files that follow
 * each other, and has all that those need, so what several lots need is in each of them. The plugin reads one for each step that changes files.
 */
const LOT = 64 * 1024
/** How many files of the packs the plugin goes through before it asks itself whether there is time for more. */
const BATCH = 128
/** And how many bytes they take in a zip at most, all of them together, so that a slow server gets through each (`a_slow_server_gets_there_in_smaller_steps`). */
const BATCH_BYTES = 110_000
/** How many batches the plugin has numbers for (`making.calx`). */
const MOST_BATCHES = 2047

// What isn't JSON is a text as it is, and what is neither is given in base 64.
const textOf = ({ json, base64 }) => base64 ?? (typeof json === 'string' ? json : JSON.stringify(json) + '\n')
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0
/** What is the same for two files that one change makes: all models of a mob's parts come out of one, a line each, and all colors of a picture that is laid out closer. */
export const keyOf = f => JSON.stringify(f.kind === 7 || f.kind === 13 ? { ...f, part: undefined } : f)

/** The files of the client that `f` of files.js is made from. */
export const filesOf = ({ file, files = [], pictures = [], more = [] }) => [file, ...files, ...pictures.map(p => p.file), ...more].filter(Boolean)

/** `file` of the client with `edits` done, as the plugin does them. */
function edited (jar, { file, edits }) {
  const from = jar.read(file)
  const out = []
  let at = 0
  for (const [start, length, by] of edits) {
    // Edits are found in the text, and count its characters.
    if (start < at) throw new Error(`${file}: edits out of order`)
    out.push(from.subarray(at, start), Buffer.from(by, 'utf8'))
    at = start + length
  }
  out.push(from.subarray(at))
  return Buffer.concat(out)
}

/**
 * Lays out what all packs are made of. `packs` are [{ files: Map of path to what files.js makes }];
 * `where` is what `locate` gives for the files they need. `sheets` are changed files no pack has, [{ name, file }], which the plugin reads itself, and `layouts` those of packing.js.
 */
export function plan (jar, where, packs, sheets = [], layouts = []) {
  const texts = new Map()
  const made = new Map()
  const entries = new Map()
  for (const { files } of packs) {
    for (const [path, f] of files) {
      const id = `${path}\0${keyOf(f)}`
      if (entries.has(id)) continue
      if (f.kind === 0) {
        const s = textOf(f)
        if (!texts.has(s)) texts.set(s, Buffer.from(s, f.base64 ? 'base64' : 'utf8'))
      } else if (f.kind !== 1 && !made.has(keyOf(f))) made.set(keyOf(f), f)
      entries.set(id, { path, f })
    }
  }
  // The plugin reads one piece at a time. Keep the jar's order for the files it copies, and put
  // those it changes in order by source path and change. Which pack first needed one mustn't
  // decide where it goes in another pack's zip. The sheets the plugin reads itself stay last.
  const changed = [...made].map(([key, file]) => ({ key, file, path: filesOf(file)[0] ?? '' }))
    .sort((a, b) => order(a.path, b.path) || order(a.key, b.key)).map(({ file }) => file)
  for (const { file } of sheets) changed.push(file)
  // Where the plugin keeps each file: `at` among those that go into a pack as they are, and `from` among those it changes.
  const asIs = new Set([...entries.values()].filter(e => e.f.kind === 1).map(e => e.f.file))
  const lots = lotsOf(changed.map(filesOf), new Map(where.files.map(f => [f.name, f.packed])))
  const raw = new Map()
  const pieces = []
  let at = 0
  let next = 0
  for (const part of where.parts) {
    const files = where.files.slice(next, next += part.files)
    for (const f of files) {
      raw.set(f.name, { ...f, at: asIs.has(f.name) ? at : null })
      if (asIs.has(f.name)) at += f.packed
      for (const lot of lots) {
        if (!lot.needs.has(f.name)) continue
        lot.at.set(f.name, lot.bytes)
        lot.bytes += f.packed
      }
    }
    const last = pieces.at(-1)
    if (last && at - last.from <= PIECE) Object.assign(last, { to: at, parts: last.parts + 1 })
    else pieces.push({ from: last?.to ?? 0, to: at, parts: 1, changed: 0 })
  }
  return { jar, where, raw, pieces, lots, texts, made: changed, entries, packs, sheets, layouts }
}

// The files some changed files after each other need: `to` is the number behind the last of those, and `at` will say where in the lot each file is.
function lotsOf (needed, packed) {
  const lots = []
  for (const [i, files] of needed.entries()) {
    const last = lots.at(-1)
    const all = new Set([...last?.needs ?? [], ...files])
    if (last && [...all].reduce((n, name) => n + packed.get(name), 0) <= LOT) Object.assign(last, { to: i + 1, needs: all })
    else lots.push({ to: i + 1, needs: new Set(files), at: new Map(), bytes: 0 })
  }
  return lots
}

/** The files `plan` has the plugin change. `bytes` is what those changed by the engine came to. */
export function finish (p, bytes) {
  const made = new Map()
  const pieces = p.pieces.map(piece => ({ ...piece }))
  let at = pieces.at(-1).to
  for (const [i, f] of p.made.entries()) {
    const b = f.kind === 4 ? edited(p.jar, f) : bytes[i]
    if (f.kind === 4 && !b.equals(bytes[i])) throw new Error(`${f.file} is edited in two ways`)
    made.set(keyOf(f), { at, bytes: b })
    at += b.length
    const last = pieces.at(-1)
    if (last.changed && at - last.from <= PIECE) Object.assign(last, { to: at, changed: last.changed + 1 })
    else pieces.push({ from: last.to, to: at, parts: 0, changed: 1 })
  }
  return { ...p, pieces, done: made }
}

// The parts of the jar, 48 bytes each, and the files in them, 8 bytes each, so that the plugin finds any of them at once.
function rawTable (p) {
  const out = new Bytes().u32(p.where.parts.length)
  let first = 0
  for (const part of p.where.parts) {
    out.u32(part.from).u32(part.to - part.from).u32(first).u32(part.files).raw(Buffer.from(part.sha256, 'hex'))
    first += part.files
  }
  for (const f of p.where.files) {
    if (f.method !== STORED && f.method !== DEFLATED) throw new Error(`${f.name} is packed by method ${f.method}`)
    out.u32(f.from).u32(f.packed * 2 + (p.raw.get(f.name).at === null ? 0 : 1))
  }
  return out
}

// Which lots each part of the jar has files for, and which.
function lotTable (p) {
  let next = 0
  return indexed(p.where.parts.map(part => {
    const files = p.where.files.slice(next, next += part.files)
    const out = new Bytes()
    const given = [...p.lots.entries()].map(([n, lot]) => [n, lot, files.flatMap((f, i) => lot.at.has(f.name) ? [i] : [])]).filter(([, , its]) => its.length)
    out.varint(given.length)
    for (const [n, lot, its] of given) {
      out.varint(n * 2 + (lot.at.get(files[its[0]].name) === 0 ? 1 : 0)).varint(its.length)
      for (const [k, i] of its.entries()) out.varint(i - (k ? its[k - 1] : 0))
    }
    return out
  }))
}

// The files to change: which one, where it is in its lot, and what to do. In front, where each ends.
function madeTable (p) {
  const all = p.made.map((f, i) => {
    const lot = p.lots.find(l => i < l.to)
    const place = (to, file) => {
      const { packed, size, method } = file ? p.raw.get(file) : { packed: 0, size: 0, method: STORED }
      return to.varint(file ? lot.at.get(file) : 0).varint(packed).varint(size).raw([method])
    }
    const body = place(new Bytes().raw([f.kind]), filesOf(f)[0])
    if ([2, 10, 11, 12].includes(f.kind)) body.raw([f.color >> 16, (f.color >> 8) & 255, f.color & 255, f.redder ?? 0])
    if (f.kind === 13) {
      body.varint(f.laid).varint(f.paints.length)
      for (const { color, redder = 0 } of f.paints) body.raw([color >> 16, (color >> 8) & 255, color & 255, redder])
    }
    if (f.kind === 3) body.raw([f.alpha])
    if (f.kind === 4) {
      // What the plugin reads at once is no longer than a text of the protocol may be, so a long one goes in as several.
      const edits = f.edits.flatMap(([start, length, by]) => (by.match(/[^]{1,8000}/g) ?? ['']).map((piece, i) => i ? [start + length, 0, piece] : [start, length, piece]))
      body.varint(edits.length)
      let at = 0
      for (const [start, length, by] of edits) { body.varint(start - at).varint(length).text(by); at = start + length }
    }
    if (f.kind === 5) {
      body.varint(f.how).varint(f.pictures.length)
      for (const { key, name, file } of f.pictures) place(body.text(key).text(name), file)
      body.varint(f.more?.length ?? 0)
      for (const file of f.more ?? []) place(body, file)
    }
    if (f.kind === 6) {
      body.varint(f.how).varint(f.turn).varint(f.grow).varint(f.without).varint(f.more?.length ?? 0)
      for (const [i, file] of (f.more ?? []).entries()) place(body, file).varint(f.turns[i][0]).varint(f.turns[i][1])
    }
    const cut = list => { body.varint(list.length); for (const n of list.flat()) body.varint(n) }
    if (f.kind === 15) {
      body.varint(f.times).raw(f.mark).varint(f.more.length)
      for (const [i, file] of f.more.entries()) { place(body, file); cut(f.pieces[i]) }
    }
    if (f.kind === 16) body.raw([...f.letters, f.rows, f.high, f.top, f.how])
    if (f.kind === 9) {
      body.varint(f.width).varint(f.height)
      cut(f.pieces[0])
      body.varint(f.more.length)
      for (const [i, file] of f.more.entries()) { place(body, file); cut(f.pieces[i + 1]) }
    }
    if (f.kind === 7 || f.kind === 8) {
      const { method, given, size, scale, lower, over, bones, without, turned = {}, picture, walk, waves, acts, worn, afloat, laid, shows } = f.how
      body.varint(f.files.length - 1)
      for (const file of f.files.slice(1)) place(body, file)
      body.text(method).varint(size[0]).varint(size[1]).varint(Math.round(scale * 10000)).varint(Math.round(lower * 1000)).varint(Math.round(over * 1000)).text(picture)
      body.varint(given.length)
      // How much larger every box is in thousandths, a yes or no, or a whole number.
      for (const g of given) typeof g === 'boolean' ? body.varint(1).varint(g ? 1 : 0) : g.grow === undefined ? body.varint(2).varint(g) : body.varint(0).varint(Math.round(g.grow * 1000))
      for (const names of [bones, without]) { body.varint(names.length); for (const name of names) body.text(name) }
      body.varint(Object.keys(turned).length)
      for (const [name, turn] of Object.entries(turned)) { body.text(name).varint(turn.length > 3 ? 1 : 0); for (const n of turn) body.part(n) }
      const swing = moved => {
        const all = Object.entries(moved).flatMap(([name, own]) => own.map(wave => [bones.indexOf(name), ...wave]))
        body.varint(all.length)
        for (const [bone, axis, far, times = 1, from = 0, more = 0] of all) {
          if (bone < 0) throw new Error(`${method} has a wave for what is no bone`)
          body.varint(bone).varint(axis).part(far).part(times).part(from).part(more)
        }
      }
      if (f.kind === 7) {
        body.varint(worn ?? 0)
        if (afloat) {
          const { free, lift, poses, called, dry, seats, rows } = afloat
          body.part(free).part(lift).varint(poses).text(called).text(dry).varint(seats.length)
          for (const n of seats) body.part(n)
          swing(rows)
        }
        // For a game that takes only square pictures: how that is laid out, and which pieces of it these models show.
        if (worn & 4) body.varint(laid === undefined ? 0 : laid + 1)
        if (laid !== undefined) { body.varint(shows.length); for (const n of shows) body.varint(n) }
      } else {
        body.text(walk).part(waves?.round ?? 0)
        if (waves) {
          const { faster = 1, gain = 1, rest = 0, legs = 0, clock = 0, bones: moved } = waves
          for (const n of [faster, gain, rest, legs, clock]) body.part(n)
          swing(moved)
        }
        body.text(acts)
      }
    }
    return body
  })
  return indexed(all)
}

// How the pictures of mobs are laid out for the games that take only square ones (packing.js).
const layoutTable = p => indexed(p.layouts.map(({ side, pieces }) => {
  if (pieces.flat().some(n => n > 255)) throw new Error('a piece of a picture is too far from its corner')
  return new Bytes().raw([side / 16]).raw(pieces.flat())
}))

// Things of any length one after another: how many, where each ends, and then they.
function indexed (all) {
  const out = new Bytes().u32(all.length)
  let end = 0
  for (const one of all) out.u32(end += one.length)
  for (const one of all) out.raw(one.done())
  return out
}

// What `f` has of the changed file it comes out of: all of it, a line, or as many bytes as each of the others.
function part ({ at, bytes }, { kind, part: n, paints }) {
  if (kind === 13) {
    const size = bytes.length / paints.length
    return { at: at + n * size, bytes: bytes.subarray(n * size, (n + 1) * size) }
  }
  if (kind !== 7) return { at, bytes }
  let from = 0
  for (let i = 0; i < n; i++) from = bytes.indexOf(10, from) + 1
  return { at: at + from, bytes: bytes.subarray(from, bytes.indexOf(10, from) + 1) }
}

// Where the plugin finds the sheets: the piece, where in it, and how long.
function sheetTable (p) {
  const out = new Bytes().u32(p.sheets.length)
  for (const { name, file } of p.sheets) {
    const { at, bytes } = p.done?.get(keyOf(file)) ?? { at: 0, bytes: [] }
    const piece = p.done ? p.pieces.findIndex(q => at >= q.from && at + bytes.length <= q.to) : 0
    if (piece < 0) throw new Error(`the sheet of ${name} is in no piece`)
    out.u32(piece).u32(p.done ? at - p.pieces[piece].from : 0).u32(bytes.length)
  }
  return out
}

/** An entry of a pack as its zip needs it, and its bytes. */
function zipped (p, { path, f }, texts) {
  if (f.kind === 0) return { path, ...texts.get(textOf(f)), in: HERE }
  if (f.kind === 1) {
    const r = p.raw.get(f.file)
    return { path, in: FETCHED, method: r.method, at: r.at, packed: r.packed, size: r.size, crc: r.crc, bytes: p.jar.bytes.subarray(r.from, r.from + r.packed) }
  }
  const { at, bytes } = part(p.done.get(keyOf(f)), f)
  return { path, in: FETCHED, method: STORED, at, packed: bytes.length, size: bytes.length, crc: crc32(bytes), bytes }
}

// One place can have several names. Files in the recipe itself can all be read at once, in path order.
const byPlace = (a, b) => b.in - a.in || (a.in === FETCHED && a.at - b.at) || order(a.path, b.path)

/** A path's place in the table of names: the last bits of its FNV-1a in 64 bits, as `short` of theirs.calx has it. */
export function short (path) {
  let h = 0xCBF29CE484222325n
  for (const b of Buffer.from(path, 'utf8')) h = ((h ^ BigInt(b)) * 0x100000001B3n) & 0xFFFFFFFFFFFFFFFFn
  return h
}

// Every path once, with the first of its entries, and a table to find it by its name. Each entry says which has the same path next.
function pathTable (entries) {
  const paths = new Map()
  for (const [i, e] of entries.entries()) {
    const known = paths.get(e.path)
    if (known) entries[known.last].next = i + 1
    else paths.set(e.path, { number: paths.size, first: i })
    paths.get(e.path).last = i
    e.name = paths.get(e.path).number
  }
  const [rows, texts] = [new Bytes().u32(paths.size), new Bytes()]
  for (const [path, { first }] of paths) {
    rows.u32(texts.length).u32(first)
    texts.u16(Buffer.byteLength(path)).raw(Buffer.from(path, 'utf8'))
  }
  let slots = 1024
  while (slots < paths.size * 2) slots *= 2
  const table = Buffer.alloc(slots * 3)
  for (const [path, { number }] of paths) {
    let at = Number(short(path) & BigInt(slots - 1))
    while (table.readUIntBE(at * 3, 3)) at = (at + 1) % slots
    table.writeUIntBE(number + 1, at * 3, 3)
  }
  return [rows.raw(texts.done()), new Bytes().raw(table)]
}

// The entries in batches of at most `BATCH` and `BATCH_BYTES`, none of which is in two pieces: the first entry of each, and its piece. Then one more behind the last.
function batchesOf (p, entries) {
  const pieceOf = e => e.in === HERE ? p.pieces.length : p.pieces.findIndex(piece => e.at >= piece.from && e.at + e.packed <= piece.to)
  const out = []
  let bytes = 0
  for (const [i, e] of entries.entries()) {
    const piece = pieceOf(e)
    if (piece < 0) throw new Error(`${e.path} is in no piece of the source`)
    const last = out.at(-1)
    const own = 30 + Buffer.byteLength(e.path) + e.packed
    bytes += own
    if (last && last.piece === piece && i - last.first < BATCH && bytes <= BATCH_BYTES) continue
    out.push({ first: i, piece })
    bytes = own
  }
  if (out.length > MOST_BATCHES) throw new Error(`the packs have files in ${out.length} batches, and the plugin has numbers for ${MOST_BATCHES}`)
  return [...out, { first: entries.length, piece: p.pieces.length + 1 }]
}

// The files that each model, item and block's states lead to: where that is for each entry, or 0, and the table. Many lead to the same.
function leadsTable (entries, known) {
  const out = new Bytes().raw([0])
  const before = new Map()
  const at = entries.map(e => {
    if (!/^assets\/\w+\/(models|items|blockstates)\/.*\.json$/.test(e.path) || e.path.includes('/models/equipment/')) return 0
    const to = leads(e.path, jsonOf(e)).filter(path => known.has(path)).map(path => known.get(path))
    if (!to.length) return 0
    const key = to.join()
    if (!before.has(key)) {
      before.set(key, out.length)
      out.varint(to.length)
      for (const n of to) out.varint(n)
    }
    return before.get(key)
  })
  return [at, out]
}

// What the items, coats and states of a pack stand on (stands.js), as theirs.calx reads it.
function standsTable (groups, runs, number) {
  const out = new Bytes().varint(groups.length)
  for (const { on, things } of groups) {
    out.varint(on ? number(on) + 1 : 0).varint(things.length)
    let last = 0
    for (const [key, what] of things.toSorted((a, b) => a[0] - b[0])) { out.varint(key - last).varint(code(what, number)); last = key }
  }
  out.varint(runs.length)
  let before = ''
  for (const on of runs) {
    // As the one before, if it says none.
    const codes = on.map(what => code(what, number))
    out.varint(codes.join() === before ? 0 : codes.length)
    if (codes.join() !== before) for (const n of codes) out.varint(n)
    before = codes.join()
  }
  return out
}

/**
 * The recipe, and each pack's SHA-1 and size.
 *
 * Until `finish` has the changed files' bytes only the first tables are there, which is all the
 * engine needs to make them.
 */
export function recipe (p) {
  const texts = new Map()
  const packed = new Bytes()
  for (const [s, plain] of p.done ? p.texts : []) {
    const small = deflateRawSync(plain, { level: 9 })
    const bytes = small.length < plain.length ? small : plain
    texts.set(s, { at: packed.length, method: bytes === small ? DEFLATED : STORED, packed: bytes.length, size: plain.length, crc: crc32(plain), bytes })
    packed.raw(bytes)
  }
  const entries = p.done ? [...p.entries].map(([id, e]) => ({ id, ...zipped(p, e, texts) })).sort(byPlace) : []
  const number = new Map(entries.map((e, i) => [e.id, i]))
  const [paths, find] = pathTable(entries)
  const known = new Map(entries.map(e => [e.path, e.name]))
  const [led, on] = leadsTable(entries, known)
  const table = new Bytes()
  for (const [i, e] of entries.entries()) {
    table.raw([e.in === HERE ? e.method | 1 : e.method]).u24(e.name).u32(e.at).u32(e.next ?? 0).u32(led[i]).raw(about(e).subarray(10))
  }
  const batches = p.done ? batchesOf(p, entries) : []
  const packs = []
  const stands = []
  // The items whose definitions some game asks for by their name (`key` in the engine's table).
  const names = new Set(p.packs.filter(pack => how(pack.protocols[0]) === 2).flatMap(pack => pack.items.map(i => i.id)))
  const lists = new Bytes().u32(p.done ? p.packs.length : 0)
  for (const pack of p.done ? p.packs : []) {
    const { files } = pack
    const own = [...files].map(([path, f]) => number.get(`${path}\0${keyOf(f)}`)).sort((a, b) => a - b)
    const bits = Buffer.alloc(Math.ceil(entries.length / 8))
    for (const n of own) bits[n >> 3] |= 1 << (n & 7)
    lists.raw(bits)
    // How many files the pack has before each batch, how long they are in the zip, and their lines in its list.
    let [count, bytes, lines] = [0, 0, 0]
    for (const [i, { first }] of batches.entries()) {
      lists.u32(count).u32(bytes).u32(lines)
      while (count < own.length && own[count] < (batches[i + 1]?.first ?? first)) {
        const { path, packed } = entries[own[count++]]
        const name = Buffer.byteLength(path)
        bytes += 30 + name + packed
        lines += 46 + name
      }
    }
    const mine = own.map(n => entries[n])
    packs.push({ ...measure(mine), cloudy: measure(mine.map(e => e.path === CLOUDS ? { ...e, path: UNUSED } : e)).sha1 })
    const look = looker(mine)
    stands.push(standsTable(itemsOn(pack, look, names), statesOn(pack, look), path => known.get(path)))
  }
  const pieces = new Bytes().u32(p.pieces.length)
  for (const [i, { from, to, parts, changed }] of p.pieces.entries()) {
    const first = batches.findIndex(b => b.piece >= i)
    pieces.u32(to - from).u32(parts).u32(changed).u32(p.done ? crc32(sourceOf(p, i)) : 0).u32(Math.max(first, 0))
  }
  const rows = new Bytes()
  for (const { first, piece } of batches) rows.u32(first).u32(piece)
  const lots = new Bytes().u32(p.lots.length)
  for (const { to } of p.lots) lots.u32(to)
  const sections = [rawTable(p), madeTable(p), table, paths, find, packed, rows, lists, pieces, on, indexed(stands), sheetTable(p), lots, lotTable(p), layoutTable(p)]
  const head = new Bytes().raw('RFTX').raw([11]).text(p.where.version).text(p.where.url)
  // Where each section starts, counted from the start of the recipe.
  let at = head.length + 4 * sections.length
  for (const s of sections) { head.u32(at); at += s.length }
  for (const s of sections) head.raw(s.done())
  return { bytes: head.done(), packs, entries: entries.length, pieces: p.pieces.map(piece => piece.to - piece.from) }
}

// What piece `i` of the source is made of, as the plugin has it.
function sourceOf (p, i) {
  const { from, to } = p.pieces[i]
  p.source ??= Buffer.concat([
    ...p.where.files.filter(f => p.raw.get(f.name).at !== null).map(f => p.jar.bytes.subarray(f.from, f.from + f.packed)),
    ...p.made.map(f => p.done.get(keyOf(f)).bytes)
  ])
  return p.source.subarray(from, to)
}

// What a zip says of a file, both before it and in the list at the end.
function about ({ path, method, crc, packed, size }) {
  const out = Buffer.alloc(26)
  out.writeUInt16LE(method === STORED ? 10 : 20, 0)
  out.writeUInt16LE(method, 4)
  out.writeUInt16LE(0x21, 8)
  out.writeUInt32LE(crc, 10)
  out.writeUInt32LE(packed, 14)
  out.writeUInt32LE(size, 18)
  out.writeUInt16LE(Buffer.byteLength(path), 22)
  return out
}

// Where the picture that takes a game's clouds away goes, and where no game looks for it. The names are as long, so a pack that leaves the
// clouds differs in nothing else. engine/textures/recipe.calx has the same two.
const CLOUDS = 'assets/minecraft/textures/environment/clouds.png'
const UNUSED = 'assets/minecraft/textures/environment/unused.png'

// The zip of a pack, for its size and SHA-1. engine/textures/zip.calx writes the same.
function measure (entries) {
  const hash = createHash('sha1')
  const central = []
  let at = 0
  for (const e of entries) {
    const name = Buffer.from(e.path, 'utf8')
    const common = about(e)
    const start = Buffer.from('PK\x03\x04', 'latin1')
    for (const b of [start, common, name, e.bytes]) hash.update(b)
    const rest = Buffer.alloc(14)
    rest.writeUInt32LE(at, 10)
    central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, rest, name)
    at += 30 + name.length + e.packed
  }
  const list = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(list.length, 12)
  end.writeUInt32LE(at, 16)
  hash.update(list).update(end)
  return { sha1: hash.digest('hex'), size: at + list.length + end.length, files: entries.length }
}
