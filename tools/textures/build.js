// Makes the engine's part of the packs: the recipe the plugin makes them by (engine/gen/textures.bin)
// and what the engine sends as what to a client that has one (engine/gen/looks.bin). It says what came of the
// blocks in docs/BLOCK_LOOKS.md.
//
// It reads which items and blocks each older game lacks from the engine's own mappings, and what they
// look like from Minecraft's clients, which it fetches to the folder of places.js. `--check` needs none of them
// and only says what of all it works by has changed since it last ran. `--only 1.16.5,1.21.1` makes those
// packs alone, to try something: what it leaves in engine/gen is not to be committed. A version nothing has changed for
// is as it was (kept.js); `--fresh` works through all of them again.
import fs from 'node:fs'
import path from 'node:path'
import { crc32 } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { aims } from './aims.js'
import { CLIENTS } from './clients.js'
import { LYING, entityHeight, entityId, entityKey, itemId, items, rarity } from './data.js'
import { factsOf } from './facts.js'
import { FACTS, facts } from './facts/all.mjs'
import { SINCE } from './files.js'
import { Jar, VERSION, clientFile, fetchJar, locate } from './jar.js'
import { clear, engine, keep, kept, keyOf, sources, tables } from './kept.js'
import { Lanes } from './lanes.js'
import { above, below } from './mappings.js'
import { FLAT } from './old.js'
import { LOOKS, MOB_NUMBERS, PLACES, SHEETS, TYPES, dressMobs } from './mobs.js'
import { atlas, isSquare, layOut, lost } from './packing.js'
import { MINECRAFT_DATA, OUT, ROOT } from './places.js'
import { Bytes, filesOf, finish, keyOf as sameChange, plan, recipe } from './recipe.js'
import { report } from './report.js'
import { letters, widths } from './signs.js'
import { how } from './stands.js'
import { untold } from './untold.js'
import { met } from './wanted.js'
import { dressWindows } from './windows.js'

const HERE = fileURLToPath(new URL('./', import.meta.url))
const GEN = path.join(ROOT, 'engine/gen')
const MADE = path.join(HERE, 'made.json')
const PAGE = path.join(ROOT, 'docs/BLOCK_LOOKS.md')
const AIMS = path.join(HERE, 'aims.json')

// The games that speak `protocols`, as `1.16.2 to 1.16.5`.
function spoken (protocols, newest, folder) {
  const all = JSON.parse(fs.readFileSync(path.join(folder, 'data/pc/common/protocolVersions.json'), 'utf8'))
  // The numbers started over with 1.7: 47 was 1.4.2 as well.
  const names = all.filter(v => protocols.includes(v.version) && v.usesNetty && /^\d+(\.\d+)+$/.test(v.minecraftVersion)).sort((a, b) => a.dataVersion - b.dataVersion).map(v => v.minecraftVersion)
  return !names.length || names[0] === newest ? newest : `${names[0]} to ${newest}`
}

// What is laid over stand-ins (coats.js), as the engine reads it.
function laid (one, coats) {
  const { items, unders, patterns, blocks } = coats ?? { items: [], unders: [], patterns: [], blocks: [] }
  one.varint(items.length)
  for (const id of items) one.varint(id)
  one.varint(unders.length)
  for (const id of unders) one.varint(id)
  one.varint(patterns.length)
  for (const pattern of patterns) {
    one.varint(pattern.length)
    for (const [under, ...models] of pattern) { one.varint(under).varint(models.length); for (const n of models) one.varint(n) }
  }
  one.varint(blocks.length)
  let last = 0
  for (const [first, pattern, model, item] of blocks) {
    one.varint(first - last).varint(pattern).varint(model).varint(item)
    last = first
  }
}

/** The engine's table, as engine/textures/looks.calx reads it. */
export function table (packs, sizes) {
  const named = new Map()
  for (const { items: list, protocols } of packs) {
    for (const { id, name, as, worn, key = name } of list) {
      const known = named.get(id) ?? { key: '', title: '', rare: 0 }
      if (worn && known.worn && worn[1] !== known.worn[1]) throw new Error(`${name} is worn as ${known.worn[1]} and as ${worn[1]}`)
      if (worn) known.worn = worn
      if (how(protocols[0]) === 2) known.key = key
      if (as) {
        known.title = items.get(name).displayName
        known.rare = Math.max(known.rare, rarity(name, as))
      }
      if (known.key || known.title) named.set(id, known)
    }
  }
  const names = new Bytes().varint(named.size)
  let last = 0
  for (const [id, { key, title, rare, worn }] of [...named].sort((a, b) => a[0] - b[0])) {
    names.varint(id - last).text(key).text(title).varint(rare).varint(worn ? worn[0] : 0)
    if (worn) names.text(worn[1])
    last = id
  }
  const out = new Bytes()
  out.varint(packs.length)
  for (const [i, { protocols, items: list, bases, states, turns = [], coats, mobs = [], full = [] }] of packs.entries()) {
    const one = new Bytes().varint(protocols.length)
    for (const p of protocols) one.varint(p)
    one.raw(Buffer.from(sizes[i].sha1 + sizes[i].cloudy, 'hex')).varint(sizes[i].size)
    one.varint(turns.length)
    last = 0
    for (const [first, count] of turns) { one.varint(first - last).varint(count); last = first + count }
    one.raw([how(protocols[0])])
    // The stand-ins of these items when the pack was made, as items of 26.4 where the protocols that share
    // it number them differently. A test compares them with the mappings.
    const [down, up] = [below(protocols[0], 'item'), above(protocols[0], 'item')]
    one.u32(crc32(list.filter(({ id, early }) => id < LYING && !early).reduce((b, { id }) => b.varint(how(protocols[0]) === 3 ? up[down[id]] : down[id]), new Bytes()).done()))
    one.varint(list.length)
    last = 0
    for (const { id, as, look, carried, rests, uses, early } of list) {
      one.varint(id - last).varint(as ? itemId(as) + 1 : 0)
      if (how(protocols[0]) === 3) one.varint(look * 8 + (early ? 4 : 0) + (rests ? 2 : 0) + (carried ? 1 : 0)).varint(uses)
      last = id
    }
    if (how(protocols[0]) === 3) {
      one.varint(bases.length)
      for (const { id, uses, looks, worn } of bases) one.varint(id).varint(uses).varint(looks).varint(worn)
    }
    one.varint(states.length)
    last = 0
    for (const [first, count, target, step] of states) {
      if (step < 0) throw new Error('a run of states goes backwards')
      one.varint(first - last).varint(count).varint(target).varint(step)
      last = first
    }
    laid(one, coats)
    one.varint(mobs.length)
    const drawn = layers => {
      one.varint(layers.length)
      for (const { shape, shines, dyed, reddens, stays, placed, number, item } of layers) {
        one.varint(shape * 32 + (placed === undefined ? 0 : 16) + (stays ? 8 : 0) + (reddens ? 4 : 0) + (dyed ? 2 : 0) + (shines ? 1 : 0)).varint(!number || item ? number ?? 0 : number - MOB_NUMBERS + 1)
        if (how(protocols[0]) === 3 && number) one.varint(item)
        if (placed !== undefined) one.varint(placed)
      }
    }
    for (const { type, kind, baby, shadow, high = entityHeight(type) / (baby ? 2 : 1), layers, gear } of mobs) {
      one.varint(entityId(type)).varint(kind * 2 + (baby ? 1 : 0)).varint(Math.round(shadow * 100)).varint(Math.round(high * 100))
      drawn(layers)
      one.varint(gear.length)
      for (const { slot, item, fits: [by, from] = [1, 0], layers } of gear) {
        one.varint(slot).varint(itemId(item)).varint(Math.round(by * 10000)).varint(Math.round(from * 1000))
        drawn(layers)
      }
    }
    one.varint(full.length)
    last = 0
    for (const [first, count] of full) { one.varint(first - last).varint(count); last = first + count }
    out.varint(one.length).raw(one.done())
  }
  const head = new Bytes().raw('RFLK').raw([16])
  return head.u32(head.length + 4 + out.length).raw(out.done()).raw(names.done()).done()
}

// How many more items it shows to the first of its games, which lacks some that the others have.
const earlyIn = ({ items }) => { const n = items.filter(({ id, early }) => id < LYING && early).length; return n && { early: n } }

// Which mobs a pack shows: those its game lacks, those of which it has only the young, and those it has only the usual kind of, which have no look for that (`LOOKS` in mobs.js).
function shownBy (mobs) {
  const types = of => new Set(mobs.filter(of).map(m => m.type))
  const lacked = types(m => m.kind === 0 && !m.baby)
  const young = types(m => m.kind === 0 && !lacked.has(m.type))
  const kinds = types(m => !lacked.has(m.type) && !young.has(m.type))
  return { ...(lacked.size && { mobs: [...lacked] }), ...(young.size && { young: [...young] }), ...(kinds.size && { kinds: [...kinds] }) }
}

const LIKE = [undefined, 'skeleton', 'zombie', 'cube', 'mount', 'piglin', 'shooter', 'allay', 'carrier', 'fox', 'cushion', 'squid']
// The first game that has every grown one of a mob itself, or every young one, and 0 if they never get a look.
const hasAll = (type, young) => Math.max(0, ...LOOKS.filter(l => l.type === type && !!l.baby === young).map(l => l.since))
const knownOf = ([type, { says, usual = 0, baby, like, strides = [4, 1], among = [] }]) => `    ("${type}", ${says ? entityKey(type, says) : 0}, ${usual}, ${baby ? entityKey(type, 'baby') : 0}, ${LIKE.indexOf(like)}, (${strides.join(', ')}), ${hasAll(type, false)}, ${hasAll(type, true)}, "${among.join(' ')}"),`

// What else makes a look another, a line for each mob and key, the color of a collar, and what a mob is at.
const TESTS = [undefined, 'bit', 'is', 'until', 'dye', 'acts', 'over']
const more = Object.entries(TYPES).flatMap(([type, { also = [], dye, acts }]) => [...also, ...dye ? [[dye[0], 'dye', dye[1], 0]] : [], ...acts ? [[acts, 'acts', 0, 0]] : []].map(([key, test, n, adds]) => `    ("${type}", ${entityKey(type, key)}, ${TESTS.indexOf(test)}, ${n}, ${adds}),`))

export const embedded = (recipeSize, tableSize, widths, ...written) => `// GENERATED by tools/textures from Minecraft's clients and the engine's mappings. Do not edit: run
// \`node tools/textures/build.js\` again.

/// The resource packs that show newer blocks and items to older clients: how the plugin makes them
/// (\`textures/recipe.calx\`), and what a client that has one gets in place of what
/// (\`textures/looks.calx\`).
module gen.looks

pub const RECIPE: [u8; ${recipeSize}] = embed("textures.bin")
pub const LOOKS: [u8; ${tableSize}] = embed("looks.bin")

/// The mobs some packs show as themselves: where in its data one says which look it has, or 0, and which one that is while the server says nothing of it. Then where
/// it says whether it is a baby, or 0, and what it is like if it does more than walk: 1 a skeleton, which aims, 2 a zombie, which stretches out its arms, 3 a cube,
/// which is squeezed and has something inside, 4 a mount, which wears a saddle or a harness, 5 a piglin, 6 one that shoots with a crossbow and 7 an allay, which hold
/// something, 8 a golem, which carries it, 9 a fox, which has it in its mouth, and 10 a cushion, which lies one of four ways. Behind that how far its legs come for a block, and in a tick at most. Then the first
/// protocol whose game has all grown ones itself, and the same for the young ones, or 0 if they have no look. And if which look it has is an entry of one of
/// the server's registries: the registry, and what the looks 0, 1 and so on are called there.
pub const MOB_DATA: [(str, u8, i32, u8, u8, (u8, u8), i32, i32, str); ${Object.keys(TYPES).length}] = [
${Object.entries(TYPES).map(knownOf).join('\n')}
]

/// What else in a mob's data says which look it has: the mob, where that is, how it says so, a number, and how much it adds to the number of its look. It says so if it
/// 1 has that bit, 2 is that number, or 3 is a time that is still to come. With 4 it is the color of its collar, which is that number while the server says nothing of it, and
/// with 5 what the mob is at (\`textures.bones.Sheet.acts\`).
pub const MOB_STATES: [(str, u8, u8, i32, i32); ${more.length}] = [
${more.join('\n')}
]

/// Where the models of a layer are if they don't just follow each other, because others have some of them too: how many there are of its family, and which of them each of
/// its bones has, four bits for one, the first in the lowest.
pub const MOB_PLACES: [(i32, u64); ${PLACES.length}] = [
${PLACES.map(is => `    (${is}),`).join('\n')}
]

${written.map((runs, i) => `/// ${LETTERS[i][1]}
pub const ${LETTERS[i][0]}: [(i32, i32, i32); ${runs.length}] = [
${runs.map(run => `    (${run.join(', ')}),`).join('\n')}
]
`).join('\n')}
/// How wide each of \`LETTERS\` is, with the dot behind it, and what a map can show of it: 16 more for one that is higher than the usual ones, 32 more without a bold one, and 64 more for one that isn't there.
pub const WIDTHS: [u8; ${widths.length}] = [
${Array.from({ length: Math.ceil(widths.length / 50) }, (_, i) => `    ${widths.slice(50 * i, 50 * i + 50).join(', ')},`).join('\n')}
]
`

// What the engine has to know of letters.
const LETTERS = [
  ['LETTERS', 'The letters that the fonts for signs that hang have (tools/textures/signs.js): the first and the last of each run, and how many are in those before it.'],
  ['FEWER', 'Those of them that a game before 1.16 has too, each four times under a number that no language has.']
]

/** What the packs are made from, as { name: hash }: the programs, 26.4's names, what makes the packs of the engine, and what the mappings say of each version. */
export function inputs () {
  // stands.js reads the table through shown.js, and this writes it.
  const { 'engine/gen/looks.bin': _, ...programs } = sources('build.js')
  return {
    ...programs,
    ...engine(),
    ...Object.fromEntries(CLIENTS.map(c => [`the mappings of ${c.version}`, tables(c.protocols)]))
  }
}

/** The names in `inputs` that aren't what they were when made.json was written. */
export function stale (made = JSON.parse(fs.readFileSync(MADE, 'utf8'))) {
  const now = inputs()
  return [...new Set([...Object.keys(now), ...Object.keys(made.from)])].filter(name => now[name] !== made.from[name])
}

const run = (...args) => execFileSync('calx', ['run', 'pack.calx', '--', ...args], { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

function write (made, packs, ...written) {
  const { bytes, packs: sizes, entries, pieces } = recipe(made)
  const looks = table(packs, sizes.length ? sizes : packs.map(() => ({ sha1: '0'.repeat(40), cloudy: '0'.repeat(40), size: 0 })))
  fs.writeFileSync(path.join(GEN, 'textures.bin'), bytes)
  fs.writeFileSync(path.join(GEN, 'looks.bin'), looks)
  fs.writeFileSync(path.join(GEN, 'looks.calx'), embedded(bytes.length, looks.length, ...written))
  return { sizes, entries, pieces, recipe: bytes.length, table: looks.length }
}

const listed = all => `{\n${Object.entries(all).map(e => `  ${e.map(v => JSON.stringify(v)).join(': ')}`).join(',\n')}\n}\n`

async function main () {
  const { values: options } = parseArgs({ options: { check: { type: 'boolean' }, fresh: { type: 'boolean' }, only: { type: 'string' }, 'minecraft-data': { type: 'string', default: MINECRAFT_DATA } } })
  if (options.check) {
    const not = stale()
    if (not.length) throw new Error(`what the packs are made from has changed since they were: ${not.join(', ')}`)
    return
  }
  const started = inputs()
  const asked = options.only?.split(',')
  const entries = CLIENTS.filter(c => !asked || asked.includes(c.version))
  await facts([VERSION, ...entries.map(c => c.version), ...entries.some(c => c.protocols.at(-1) < FLAT) ? ['1.13.2'] : []])
  const newest = await fetchJar(VERSION)
  // What came of a version before stays, unless something it goes by has changed.
  const programs = sources('lane.js')
  const keys = new Map(await Promise.all(entries.map(async e => [e, await keyOf(e, programs, options['minecraft-data'])])))
  const before = new Map(entries.map(e => [e, options.fresh ? undefined : kept('made', keys.get(e))]).filter(([, bytes]) => bytes))
  const lanes = new Lanes(entries.length - before.size, () => ({ minecraftData: options['minecraft-data'], often: met(newest) }))
  const packs = await Promise.all(entries.map(async entry => {
    const bytes = before.get(entry) ?? Buffer.from(JSON.stringify(await lanes.ask(entry)))
    if (!before.has(entry)) keep('made', keys.get(entry), bytes)
    const pack = JSON.parse(bytes)
    return pack && { ...pack, entry, files: new Map(pack.files) }
  }))
  const there = packs.filter(Boolean)
  const clients = new Map()
  for (const p of there) {
    const client = await fetchJar(p.version)
    clients.set(p, client)
    dressMobs(p, client, newest)
    dressWindows(p, client, newest)
  }
  // Which letters there are, as the engine has them.
  const few = [...new Set(there.filter(p => p.letters).map(p => JSON.stringify(p.letters)))]
  if (few.length > 1) throw new Error('two games before 1.16 have other letters')
  const written = [widths(newest), letters(newest), JSON.parse(few[0] ?? '[]')]
  const jar = await clientFile(VERSION)
  // The files the plugin changes are made by the engine's own code, which must have the recipe for them first.
  const changes = made => {
    write(made, there, ...written)
    const folder = path.join(OUT, 'changed')
    fs.rmSync(folder, { recursive: true, force: true })
    fs.mkdirSync(folder, { recursive: true })
    run('changed', jar, folder)
    return made.made.map((_, i) => fs.readFileSync(path.join(folder, String(i))))
  }
  // Which sides of a mob's picture its models show, only those say. So they are made once before the pictures are laid out, and then again.
  const parts = there.map(p => ({ ...p, files: new Map([...p.files].filter(([, f]) => isSquare(f))) }))
  const alone = plan(newest, locate(newest, parts.flatMap(p => [...p.files.values()]).flatMap(filesOf)), parts)
  const texts = alone.made.length ? changes(alone) : []
  const { layouts, sides } = layOut(there, newest, f => texts[alone.made.findIndex(m => sameChange(m) === sameChange(f))])
  const needed = [...there.flatMap(p => [...p.files.values()]), ...SHEETS.map(s => s.file)]
  const first = plan(newest, locate(newest, needed.flatMap(filesOf)), there, SHEETS, layouts)
  // With the changed files the packs can be put together, and the engine makes them all as a check.
  const changed = changes(first)
  const numbers = new Map(first.made.map((m, i) => [sameChange(m), i]))
  const hole = lost(sides, key => changed[numbers.get(key)])
  if (hole) throw new Error(hole)
  const second = finish(first, changed)
  const done = write(second, there, ...written)
  const said = new Map([...run('packs', jar, OUT).matchAll(/^(\d+) ([0-9a-f]{40}) ([0-9a-f]{40}) (\d+)$/gm)].map(m => [Number(m[1]), m.slice(2, 4)]))
  const versions = there.map((p, i) => {
    const { sha1, cloudy, size, files } = done.sizes[i]
    if (`${said.get(p.protocols[0])}` !== `${[sha1, cloudy]}`) throw new Error(`the engine makes other packs for ${p.version}: ${said.get(p.protocols[0])}, not ${[sha1, cloudy]}`)
    // Up to 1.13.2 a game stands still the longer the more there is (`atlas`).
    const large = p.protocols[0] < SINCE.widePictures && atlas(new Jar(p.version, '', fs.readFileSync(path.join(OUT, `${sha1}.zip`))), clients.get(p))
    return { version: p.version, protocols: p.protocols, missingItems: p.lacks, items: p.items.filter(({ id, early }) => id < LYING && !early).length - p.swaps + p.right, ...earlyIn(p), states: p.states.reduce((n, r) => n + r[1], 0), files, size, sha1, ...(cloudy !== sha1 && { cloudy }), ...(large && { atlas: large }), ...(p.chosen && { blocks: p.blocks }), ...shownBy(p.mobs ?? []) }
  })
  // Read back as the game would, unless the same pack made from the same was.
  const wrong = (await Promise.all(there.map(async (p, i) => {
    const well = `${keys.get(p.entry)}-${done.sizes[i].sha1}`
    if (!options.fresh && kept('made', well)) return []
    const said = await lanes.ask(p.entry, fs.readFileSync(path.join(OUT, `${done.sizes[i].sha1}.zip`)))
    if (!said.length) keep('made', well, 'read back')
    return said
  }))).flat()
  lanes.close()
  if (wrong.length) throw new Error(`${wrong.length} faults in the packs:\n${wrong.slice(0, 40).join('\n')}`)
  const { parts: fetched, files } = first.where
  if (!asked) fs.writeFileSync(PAGE, report(there.filter(p => p.chosen).map(p => ({ versions: spoken(p.protocols, p.version, options['minecraft-data']), chosen: p.chosen }))))
  if (!asked) fs.writeFileSync(AIMS, listed(aims(factsOf(FACTS, VERSION, newest), new Set(there.flatMap(p => p.chosen?.shown ?? []).filter(s => s.aimed).map(s => s.block.name)))))
  if (!asked) fs.writeFileSync(MADE, `{
  "version": ${JSON.stringify(VERSION)},
  "fetched": ${JSON.stringify({ parts: fetched.length, bytes: fetched.reduce((n, p) => n + p.to - p.from, 0), files: files.length, used: files.reduce((n, f) => n + f.packed, 0) })},
  "pieces": ${JSON.stringify(done.pieces)},
  "changed": ${first.made.length},
  "untold": ${JSON.stringify(untold(newest))},
  "packs": [
${versions.map(v => `    ${JSON.stringify(v)}`).join(',\n')}
  ],
  "from": {
${Object.entries(started).map(e => `    ${e.map(v => JSON.stringify(v)).join(': ')}`).join(',\n')}
  }
}
`)
  clear('made')
  console.log(`${lanes.done} versions worked through${before.size ? `, ${before.size} as they were` : ''}`)
  for (const v of versions) console.log(`${v.version}: ${v.items} of ${v.missingItems} items, ${v.files} files, ${v.size} bytes`)
  console.log(`${files.length} files in ${fetched.length} parts, ${fetched.reduce((n, p) => n + p.to - p.from, 0)} bytes to fetch; ${done.entries} entries; recipe ${done.recipe}, table ${done.table}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => {
    console.error(`${e.stack}\nRun node tools/textures/build.js`)
    process.exit(1)
  })
}
