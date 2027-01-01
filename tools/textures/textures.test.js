import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'
import { embedded, stale } from './build.js'
import { CLIENTS, meta } from './clients.js'
import { GUARD, LYING, OWN, blocks, items, stateOf, states, statesOf } from './data.js'
import { Files, PATTERNS, SINCE, bare, resolve } from './files.js'
import { NUMBERS, dressItems, dressWorn, looksRight, restsFor, staysFor } from './items.js'
import { MAPPINGS, sources } from './kept.js'
import { above, below } from './mappings.js'
import { BRUSH, placed as places, shape, SPEAR, TRIDENT } from './shapes.js'
import { shownOn, stateText } from './shown.js'
import { clouds, faults, slanted } from './verify.js'
import { lackedWorn, runs } from './version.js'
import { wornModel } from './worn.js'

const HERE = new URL('./', import.meta.url)
const engine = name => new URL(`../../engine/gen/${name}`, import.meta.url)
const made = JSON.parse(fs.readFileSync(new URL('made.json', HERE), 'utf8'))

test('the packs are made from what is here now', () => {
  assert.deepEqual(stale(made), [], 'run node tools/textures/build.js')
  const [recipe, looks] = ['textures.bin', 'looks.bin'].map(f => fs.readFileSync(engine(f)))
  const written = fs.readFileSync(engine('looks.calx'), 'utf8').replaceAll('\r\n', '\n')
  // Which letters there are only a client's files say.
  const letters = ['LETTERS', 'FEWER'].map(name => [...written.split(`pub const ${name}:`)[1].split('\n]\n')[0].matchAll(/^ {4}\((\d+), (\d+), (\d+)\),$/gm)].map(run => run.slice(1).map(Number)))
  const widths = written.split('pub const WIDTHS:')[1].split('= [')[1].match(/\d+/g).map(Number)
  assert.equal(widths.length, letters[0].reduce((n, [first, last]) => n + last - first + 1, 0))
  assert.equal(written, embedded(recipe.length, looks.length, widths, ...letters))
  // The engine's table names the packs by the SHA-1s written down here.
  for (const { sha1, cloudy = sha1, protocols } of made.packs) {
    assert.ok(looks.includes(Buffer.from(sha1 + cloudy, 'hex')), sha1)
    // One of those that leave a game its clouds, and it is another only for a game that would have none.
    assert.equal(cloudy !== sha1, protocols[0] < SINCE.sky, `${protocols}`)
  }
})

test('what the packs were made from and is another now is named', () => {
  const from = { ...made.from, 'tools/textures/match.js': '0', 'the mappings of 1.16.5': '0', 'tools/textures/gone.js': '0' }
  assert.deepEqual(stale({ from }).sort(), ['the mappings of 1.16.5', 'tools/textures/gone.js', 'tools/textures/match.js'])
})

test('a version is made again for a change in any file its pack goes by', t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-reads-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  // What the programs of lane.js open while they start. What they open for one version is in `keyOf`.
  const reads = pathToFileURL(fileURLToPath(new URL('../../tests/harness/lib/reads.js', HERE))).href
  const env = { ...process.env, NODE_OPTIONS: `--import=${reads}`, REFRACT_READS: folder, REFRACT_READS_FOR: 'lane.js' }
  const programs = ['version.js', 'verify.js', 'report.js'].map(f => `import '${new URL(f, HERE).href}'`).join('\n')
  execFileSync(process.execPath, ['--input-type=module', '-e', programs], { env })
  const opened = fs.readdirSync(folder).flatMap(f => fs.readFileSync(path.join(folder, f), 'utf8').split('\n').slice(1).filter(Boolean))
  assert.ok(opened.includes('tools/textures/match.js'))
  const known = sources('lane.js')
  // The mappings count by version, and the programs that ask for the facts by the folder of their answers.
  const apart = f => MAPPINGS.includes(f) || /^tools\/(textures\/facts|blocks)\//.test(f) || f === 'tests/harness/lib/reads.js' || f === '.git'
  assert.deepEqual(opened.filter(f => !(f in known) && !apart(f)), [])
})

test('every item a game from 1.14 on lacks has a look', () => {
  const all = CLIENTS.filter(c => c.protocols[0] >= 477)
  assert.deepEqual(made.packs.filter(p => p.protocols[0] >= 477).map(p => p.version), all.map(c => c.version))
  for (const p of made.packs.filter(p => p.protocols[0] >= 477)) assert.equal(p.items, p.missingItems, p.version)
})

test('from 1.9 to 1.13.2 an item is its stand-in in the hand if that one does more there than a sword', () => {
  const rests = (name, base) => restsFor({ name, base }, items)
  // Not a block, or shown as something that isn't one, or one that nobody can stand on.
  for (const [name, base] of [['copper_ingot', 'iron_ingot'], ['lantern', 'glowstone_dust'], ['white_cushion', 'white_carpet'], ['blue_egg', 'egg'], ['bee_spawn_egg', 'pig_spawn_egg'], ['music_disc_pigstep', 'music_disc_cat'], ['soul_torch', 'torch'], ['cornflower', 'blue_orchid'], ['warped_hanging_sign', 'oak_sign'], ['pitcher_pod', 'wheat_seeds']]) assert.equal(rests(name, base), undefined, name)
  // The server does what these do, and the game shows it when it hears of it.
  for (const [name, base] of [['blue_dye', 'lapis_lazuli'], ['creeper_banner_pattern', 'paper'], ['cherry_boat', 'oak_boat'], ['salmon_bucket', 'water_bucket'], ['shulker_box', 'trapped_chest']]) assert.equal(rests(name, base), undefined, name)
  // There at once, eaten, drunk, and a rest between two.
  for (const [name, base] of [['deepslate', 'stone'], ['lantern', 'torch'], ['cherry_door', 'birch_door'], ['sweet_berries', 'apple'], ['suspicious_stew', 'mushroom_stew'], ['honey_bottle', 'potion'], ['wind_charge', 'experience_bottle'], ['jungle_pyramid_map', 'filled_map'], ['blue_bed', 'red_bed']]) assert.ok(rests(name, base), name)
  // The game shows more of this than a picture. A box is just a block before there were any.
  assert.deepEqual([['jungle_pyramid_map', 'filled_map'], ['shulker_box', 'purple_shulker_box'], ['shulker_box', 'trapped_chest'], ['deepslate', 'stone']].map(([name, base]) => staysFor({ name, base })), [undefined, 'box', undefined, undefined])
})

test('from 1.9 to 1.13.2 every other item a game lacks has a look', () => {
  const all = CLIENTS.filter(c => c.protocols[0] > 47 && c.protocols[0] < 477)
  const packs = made.packs.filter(p => p.protocols[0] > 47 && p.protocols[0] < 477)
  assert.deepEqual(packs.map(p => p.version), all.map(c => c.version))
  const looks = protocol => lackedWorn(protocol).filter(i => !staysFor(i)).map(i => i.name)
  for (const { version, protocols, items: count, early } of packs) {
    const has = looks(protocols.at(-1))
    // With the box that is right as it is.
    assert.equal(count, lackedWorn(protocols.at(-1)).length, version)
    assert.equal(count + (early ?? 0), lackedWorn(protocols[0]).length, version)
    // 1.11 shares its pack with 1.11.2, which has iron nuggets.
    for (const p of protocols) assert.deepEqual(looks(p).filter(name => !has.includes(name)), p === 315 ? ['iron_nugget'] : [], `${p} in the pack of ${version}`)
  }
})

test('a shulker box without a color counts as right only while the older game draws the purple one with its very pictures', () => {
  // One row of dots, each as red, green, blue and how much of it shows.
  const png = (...dots) => {
    const chunk = (type, body) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length); head.write(type, 4, 'latin1'); return Buffer.concat([head, body, Buffer.alloc(4)]) }
    const size = Buffer.from([0, 0, 0, dots.length, 0, 0, 0, 1, 8, 6, 0, 0, 0])
    return Buffer.concat([Buffer.alloc(8), chunk('IHDR', size), chunk('IDAT', deflateSync(Buffer.from([0, ...dots.flat()])))])
  }
  const [purple, clear, white, gone] = [[151, 103, 151, 255], [255, 255, 255, 0], [255, 255, 255, 255], [0, 0, 0, 0]]
  const jar = files => ({ has: file => file in files, read: file => files[file] })
  const newest = jar({ 'textures/entity/shulker/shulker.png': png(purple, clear), 'textures/block/shulker_box.png': png(purple) })
  const right = (box, top, item = { name: 'shulker_box', base: 'purple_shulker_box' }) => looksRight({ newest, client: jar({ ...box && { 'textures/entity/shulker/shulker_purple.png': box }, 'textures/blocks/shulker_top_purple.png': top }) }, item)
  // Nobody sees what color a dot has that shows nothing.
  assert.ok(right(png(purple, clear), png(purple)) && right(png(purple, gone), png(purple)))
  for (const [box, top] of [[png(white, clear), png(purple)], [png(purple, white), png(purple)], [png(purple), png(purple)], [png(purple, clear), png(white)], [null, png(purple)]]) assert.equal(right(box, top), false)
  for (const item of [{ name: 'shulker_box', base: 'trapped_chest' }, { name: 'deepslate', base: 'stone' }]) assert.equal(right(png(purple, clear), png(purple), item), false)
})

test('up to 1.11.2 the beds that are not red have a look of their own', () => {
  const beds = protocol => lackedWorn(protocol).filter(i => i.name.endsWith('_bed'))
  for (const protocol of [107, 110, 210, 315, 316]) {
    const [straw, ...others] = beds(protocol).sort((a, b) => (b.name === 'straw_bed') - (a.name === 'straw_bed'))
    assert.equal(straw.name, 'straw_bed')
    assert.equal(new Set(others.map(i => i.name)).size, 15)
    for (const { name, id, base } of others) assert.deepEqual([base, items.get(name).id], ['red_bed', id], name)
    assert.ok(!others.some(i => i.name === 'red_bed'))
  }
  for (const protocol of [335, 340, 404]) assert.deepEqual(beds(protocol).map(i => i.name), ['straw_bed'])

  // Two models of a block in the newest game, the foot moved behind the head, and one here.
  const half = (side, end) => ({
    textures: { particle: 'minecraft:block/oak_planks', up: `minecraft:block/blue_bed_${side}_up`, [end]: `minecraft:block/blue_bed_${side}_${end}` },
    elements: [{ from: [0, 3, 0], to: [16, 9, 16], faces: { up: { uv: [0, 0, 16, 16], texture: '#up' }, [end]: { uv: [0, 7, 16, 13], texture: `#${end}`, cullface: end } } }],
    display: { gui: { rotation: [30, 340, 0], translation: [2, 3, 0], scale: [0.5325, 0.5325, 0.5325] }, fixed: { rotation: [270, 180, 0], translation: [0, 4, -2], scale: [0.5, 0.5, 0.5] }, on_shelf: { rotation: [90, 0, 0] } }
  })
  const models = { 'models/block/blue_bed_head.json': half('head', 'north'), 'models/block/blue_bed_foot.json': half('foot', 'south') }
  const newest = { version: 'test', has: file => file in models, json: file => models[file], read: () => Buffer.alloc(40, 6) }
  const model = moved => ({ type: 'minecraft:composite', models: [{ type: 'minecraft:model', model: 'minecraft:block/blue_bed_head' }, { type: 'minecraft:model', model: 'minecraft:block/blue_bed_foot', transformation: { left_rotation: [0, 0, 0, 1], right_rotation: [0, 0, 0, 1], scale: [1, 1, 1], translation: [0, 0, 1], ...moved } }] })
  const files = new Files(newest, { has: () => true }, 316)
  assert.equal(shape(files, 'blue_bed', model()), 'refract:item/blue_bed')
  const { textures, elements, display } = files.files.get('assets/refract/models/item/blue_bed.json').json
  assert.deepEqual(elements.map(({ from, to }) => [from, to]), [[[0, 3, 0], [16, 9, 16]], [[0, 3, 16], [16, 9, 32]]])
  assert.deepEqual(elements.map(({ faces }) => Object.fromEntries(Object.entries(faces).map(([side, { texture, cullface }]) => [side, [textures[texture.slice(1)], cullface]]))), [
    { up: ['block/blue_bed_head_up', undefined], north: ['block/blue_bed_head_north', undefined] },
    { up: ['block/blue_bed_foot_up', undefined], south: ['block/blue_bed_foot_south', undefined] }
  ])
  assert.deepEqual([textures.particle, Object.keys(display)], ['block/oak_planks', ['gui', 'fixed']])
  // If it is turned one day, that has to be said here.
  assert.throws(() => shape(files, 'blue_bed', model({ scale: [2, 1, 1] })), /more than moved/)
})

test('a model goes by how worn a stack is, and a real one looks like itself', () => {
  const jar = json => ({ version: 'test', json: () => json, read: () => Buffer.from(JSON.stringify(json)) })
  // As the game does it: the last whose every number is reached.
  const seen = ({ json }, damage, damaged, more = {}, uses = 250) => {
    const has = { damage: damage / uses, damaged: damaged ? 1 : 0, ...more }
    return json.overrides.findLast(o => Object.entries(o.predicate).every(([k, v]) => (has[k] ?? 0) >= v))?.model ?? 'itself'
  }
  const own = { parent: 'item/handheld', textures: { layer0: 'item/x' } }
  const model = wornModel({ newest: jar(own), client: jar(own) }, 'x', 250, ['copper', 'disc'], 1)
  assert.deepEqual([0, 1, 2, 3, 200].map(n => seen(model, n, false)), ['itself', 'copper', 'disc', 'item/x', 'item/x'])
  // The numbers of engine/textures/worn.calx: a stretch is 10 long, and 3 to 5 of each show the look.
  assert.deepEqual([1, 2, 3, 5, 6, 10, 16, 18, 122, 123, 125, 126, 249].map(n => seen(model, n, true)),
    ['item/x', 'item/x', 'copper', 'copper', 'item/x', 'item/x', 'item/x', 'item/x', 'item/x', 'copper', 'copper', 'item/x', 'item/x'])
  // A bow that is drawn looks drawn, worn or not.
  const bow = { ...own, overrides: [{ predicate: { pulling: 1 }, model: 'drawn' }] }
  const both = wornModel({ newest: jar(own), client: jar(bow) }, 'x', 250, ['crossbow'], 1)
  assert.deepEqual([[0, false], [40, false], [40, true], [43, true]].map(([n, d]) => seen(both, n, d, { pulling: 1 })), ['drawn', 'drawn', 'drawn', 'crossbow'])
  assert.throws(() => wornModel({ newest: jar(own), client: jar(own) }, 'x', 20, Array(6).fill('y'), 6), /don't fit/)
  // The 55 uses of a cap leave room for thirteen stretches of four and three uses at the end.
  const cap = wornModel({ newest: jar(own), client: jar(own) }, 'leather_helmet', 55, ['copper', 'netherite'], 2)
  const leather = 'item/leather_helmet'
  assert.deepEqual([1, 2, 3, 4, 5, 49, 50, 51, 54].map(n => seen(cap, n, true, {}, 55)),
    ['copper', 'netherite', leather, leather, 'copper', 'copper', 'netherite', leather, leather])
  const stick = wornModel({ newest: jar(own), client: jar(own) }, 'carrot_on_a_stick', 25, ['fungus', 'brush'], 2)
  const carrot = 'item/carrot_on_a_stick'
  const shows = n => seen(stick, n, true, {}, 25)
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(shows), ['fungus', 'brush', 'fungus', carrot, 'brush', carrot, carrot])
  for (let n = 1; n <= 18; n++) assert.equal(shows(n + 7), shows(n))
  assert.deepEqual([0, 1, 2, 3].map(n => seen(stick, n, false, {}, 25)), ['itself', 'fungus', 'brush', carrot])
})

test('a picture a game before 1.13 misreads is written anew for it', () => {
  const png = (color, chunk = '') => Buffer.concat([Buffer.alloc(25), Buffer.from([color]), Buffer.from(chunk)])
  const pictures = { gray: png(0), clear: png(0, 'tRNS'), faint: png(4), hole: png(2, 'tRNS'), full: png(6), color: png(2), palette: png(3, 'tRNS') }
  const newest = { has: file => !file.endsWith('.mcmeta'), read: file => pictures[/(\w+)\.png$/.exec(file)[1]] }
  const kinds = protocol => {
    const files = new Files(newest, { has: () => false }, protocol)
    for (const name of Object.keys(pictures)) files.texture(`item/${name}`)
    return [...files.files.values()].map(f => f.kind)
  }
  assert.deepEqual(kinds(340), [2, 2, 2, 2, 1, 1, 1])
  assert.deepEqual(kinds(393), [1, 1, 1, 1, 1, 1, 1])
  // One that is wider than it is high has to be square up to 1.13.2.
  for (const picture of Object.values(pictures)) picture.writeUInt32BE(2, 16)
  assert.deepEqual([...new Set(kinds(404))], [2])
  assert.deepEqual([...new Set(kinds(477))], [1])
})

test('the page about blocks has the counts of the packs', () => {
  const page = fs.readFileSync(new URL('../../docs/BLOCK_LOOKS.md', import.meta.url), 'utf8')
  const rows = page.split('\n').filter(l => / \| \*\*\d+\*\* \| /.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim()))
  const packs = made.packs.filter(p => p.blocks)
  assert.ok(packs.length)
  assert.deepEqual(packs.map(p => p.version), CLIENTS.filter(c => c.blocks).map(c => c.version))
  for (const [i, { version, blocks: b }] of packs.entries()) {
    const [name, missing, shown, displays, ...rest] = rows[i]
    assert.ok(name.endsWith(version), `${name} is ${version}`)
    assert.deepEqual([Number(missing), shown, rest.at(-1)], [b.missing, `**${b.shown}**`, `${b.used} of ${b.spare}`])
    const left = Object.values(b.left).reduce((n, m) => n + m, 0)
    assert.equal(rest.slice(0, -1).reduce((n, c) => n + Number(c), 0), left)
    assert.equal(displays, b.coats ? `**${b.coats}**` : '')
    assert.equal(b.shown + b.coats + left, b.missing)
  }
})

test('nothing of Mojang\'s is here, and it is fetched from them', () => {
  const recipe = fs.readFileSync(engine('textures.bin')).toString('latin1')
  assert.match(recipe.slice(0, 200), /https:\/\/piston-data\.mojang\.com\/v1\/objects\/[0-9a-f]{40}\/client\.jar/)
  // How every picture begins. The three letters alone are in 4 MB of packed bytes by chance now and then.
  assert.equal(recipe.indexOf('\x89PNG\r\n\x1a\n'), -1)
  const here = fs.readdirSync(HERE, { recursive: true }).filter(f => /\.(png|jar|zip|class)$/.test(f))
  assert.deepEqual(here, [])
})

test('a game is told its own format, in the words it knows', () => {
  assert.deepEqual(Object.keys(meta(6).pack), ['pack_format', 'description'])
  assert.deepEqual(Object.keys(meta(69).pack), ['min_format', 'max_format', 'description'])
})

test('worn armor has the layers the game knows, in the file it reads', () => {
  const jar = files => ({ files, has: f => f in files, list: at => Object.keys(files).filter(f => f.startsWith(at)), json: f => files[f] })
  const copper = { layers: { humanoid: [{ texture: 'minecraft:copper' }], nautilus_body: [{ texture: 'minecraft:copper' }] } }
  for (const [protocol, folder] of [[768, 'models/equipment'], [769, 'equipment']]) {
    const files = new Files(jar({ 'equipment/copper.json': copper }), jar({ [`${folder}/iron.json`]: { layers: { humanoid: [] } } }), protocol)
    assert.equal(files.equipment('copper', 'horse_body'), undefined)
    assert.equal(files.files.size, 0)
    assert.equal(files.equipment('copper', 'humanoid'), 'minecraft:copper')
    assert.deepEqual([...files.files.keys()], [`assets/minecraft/${folder}/copper.json`, 'assets/minecraft/textures/entity/equipment/humanoid/copper.png'])
    assert.deepEqual(files.files.get(`assets/minecraft/${folder}/copper.json`).json, { layers: { humanoid: [{ texture: 'minecraft:copper' }] } })
    // One the game has a file for goes beside it.
    const own = new Files(jar({ 'equipment/copper.json': copper }), jar({ [`${folder}/copper.json`]: { layers: { humanoid: [] } } }), protocol)
    assert.equal(own.equipment('copper', 'humanoid'), 'refract:copper')
    assert.equal([...own.files.keys()][0], `assets/refract/${folder}/copper.json`)
  }
})

test('copper armor is a trim where a stack can\'t say what is worn', () => {
  const gold = 'trims/color_palettes/gold'
  const permutations = { gold, gold_darker: `${gold}_darker`, iron: 'trims/color_palettes/iron', iron_darker: 'trims/color_palettes/iron_darker', copper: 'trims/color_palettes/copper' }
  const jar = { has: () => true, list: folder => [`${folder}coast.png`], json: () => ({ sources: [{ type: 'paletted_permutations', textures: [], permutations }] }) }
  const files = new Files(jar, jar, 767)
  files.trims('copper')
  const at = 'assets/refract/textures/trims'
  const pictures = ['worn_copper', 'worn_leggings_copper', 'worn_coast', 'worn_coast_leggings']
  assert.deepEqual([...files.files.keys()], [...pictures.map(p => `${at}/models/armor/${p}.png`), `${at}/color_palettes/copper_darker.png`, 'assets/minecraft/atlases/armor_trims.json'])
  const [one, other, worn] = files.files.get('assets/minecraft/atlases/armor_trims.json').json.sources
  assert.deepEqual([one.resource, other.resource, ...worn.textures], pictures.map(p => `refract:trims/models/armor/${p}`))
  // To the game the armor is iron, and its own list has the darker colors for that.
  assert.deepEqual(worn.permutations, { gold, iron: permutations.iron, iron_darker: permutations.iron, copper: 'refract:trims/color_palettes/copper_darker' })
  // The pattern lies over the armor, on a picture that is twice as wide as high.
  const { kind, file, more, width, height } = files.files.get(`${at}/models/armor/worn_coast_leggings.png`)
  assert.deepEqual([kind, file, ...more, width, height], [9, 'textures/entity/equipment/humanoid_leggings/copper.png', 'textures/trims/entity/humanoid_leggings/coast.png', 64, 32])
  assert.throws(() => files.trims('bronze'), /no trim for bronze/)
})

test('a game without some patterns of trims gets their pictures beside copper armor', () => {
  const palettes = { palette_key: 'trims/color_palettes/trim_palette', permutations: { gold: 'trims/color_palettes/gold' } }
  const packed = (...patterns) => {
    const newest = { list: folder => ['bolt.png', 'bolt.png.mcmeta', 'coast.png', ...patterns].map(file => folder + file) }
    const client = {
      has: file => file === 'textures/trims/models/armor/coast.png',
      json: () => ({ sources: [{ type: 'paletted_permutations', textures: ['trims/models/armor/coast'], ...palettes }] })
    }
    const files = new Files(newest, client, 765)
    files.trims('copper')
    return files.files
  }
  const files = packed()
  const textures = ['refract:trims/models/armor/bolt', 'refract:trims/models/armor/bolt_leggings']
  assert.deepEqual(files.get('assets/minecraft/atlases/armor_trims.json').json.sources[2], { type: 'paletted_permutations', textures, ...palettes })
  assert.ok(files.has('assets/refract/textures/trims/models/armor/bolt_leggings.png'))
  assert.ok(!files.has('assets/refract/textures/trims/models/armor/coast.png'))
  assert.throws(() => packed('zigzag.png'), /no pattern zigzag/)
  // The engine has the same ones.
  const list = fs.readFileSync(new URL('../../engine/textures/trims.calx', import.meta.url), 'utf8').match(/ON_COPPER: [^=]*= \[([^\]]*)\]/)[1]
  assert.deepEqual([...list.matchAll(/"(\w+)"/g)].map(m => m[1]), PATTERNS)
})

test('copper armor shows its trim in a slot from 1.19.4 on, as the game numbers the materials', () => {
  const materials = ['quartz', 'iron', 'netherite', 'redstone', 'copper', 'gold', 'emerald', 'diamond', 'lapis', 'amethyst']
  const looks = Object.fromEntries(materials.map(m => [m, `item/copper_chestplate_${m}${m === 'copper' ? '_darker' : ''}_trim`]))
  const model = name => ({ type: 'minecraft:model', model: `minecraft:${name}` })
  const flat = (...layers) => ({ parent: 'minecraft:item/generated', textures: Object.fromEntries(layers.map((l, i) => [`layer${i}`, l])) })
  const jar = models => ({
    list: () => [],
    has: f => f in models || f.endsWith('.png'),
    json: f => models[f],
    read: f => f.endsWith('.png') ? Buffer.alloc(33) : Buffer.from(JSON.stringify(models[f]))
  })
  const shared = Object.fromEntries([['generated', {}], ...['iron', 'leather'].map(m => [`${m}_chestplate`, flat(`item/${m}_chestplate`)])].map(([name, own]) => [`models/item/${name}.json`, own]))
  const newest = jar({
    ...shared,
    'models/item/copper_chestplate.json': flat('item/copper_chestplate'),
    ...Object.fromEntries(materials.map(m => [`models/${looks[m]}.json`, flat('item/copper_chestplate', `trims/items/chestplate_trim_${m}`)])),
    'equipment/copper.json': { layers: { humanoid: [] } },
    // In another order than the numbers.
    'items/copper_chestplate.json': { model: { type: 'minecraft:select', property: 'minecraft:trim_material', cases: materials.toSorted().map(m => ({ when: `minecraft:${m}`, model: model(looks[m]) })), fallback: model('item/copper_chestplate') } }
  })
  const client = jar({ ...shared, 'atlases/armor_trims.json': { sources: [{ type: 'paletted_permutations', textures: [], permutations: { iron: 'iron' } }] } })
  const id = items.get('copper_chestplate').id
  // As the game does it: the last whose every number is reached.
  const seen = (protocol, file, has) => {
    const files = new Files(newest, client, protocol)
    dressItems(files, [{ name: 'copper_chestplate', id, base: 'iron_chestplate' }], name => name)
    const { edits = [] } = files.files.get(`assets/minecraft/models/item/${file}.json`)
    if (!edits.length) return
    return JSON.parse(`{${edits.at(-1)[2].slice(1)}}`).overrides.findLast(({ predicate }) => Object.entries(predicate).every(([key, n]) => (has[key] ?? 0) >= n))?.model
  }
  const numbered = { custom_model_data: NUMBERS + id }
  for (const protocol of [762, 763, 767]) {
    assert.equal(bare(seen(protocol, 'iron_chestplate', numbered)), 'item/copper_chestplate')
    materials.forEach((m, i) => assert.equal(bare(seen(protocol, 'iron_chestplate', { ...numbered, trim_type: (i + 1) / 10 })), looks[m]))
  }
  // 1.21.3 asks for the armor's own model.
  assert.equal(seen(768, 'copper_chestplate', {}), undefined)
  materials.forEach((m, i) => assert.equal(bare(seen(768, 'copper_chestplate', { trim_type: (i + 1) / 10 })), looks[m]))
})

test('up to 1.16.5 a pack takes the clouds away, and later none does', () => {
  const pack = (...paths) => ({ files: new Map(paths.map(p => [p, {}])) })
  const files = new Files({ has: () => true, read: () => Buffer.alloc(40, 6) }, { has: () => true }, 754)
  files.clearSky()
  const clear = pack(...files.files.keys())
  assert.deepEqual([47, 754].flatMap(p => clouds(clear, p)), [])
  assert.deepEqual([755, 777].flatMap(p => clouds(pack(), p)), [])
  assert.match(clouds(pack(), 754)[0], /at sea level/)
  assert.match(clouds(clear, 755)[0], /no clouds/)
})

test('what a pack lacks is found', () => {
  const zip = files => ({ files: new Map(Object.keys(files).map(f => [`assets/minecraft/${f}`, {}])), readPath: p => Buffer.from(JSON.stringify(files[p.slice(17)])) })
  const client = zip({
    'textures/item/there.png': null, 'textures/entity/chest.png': null, 'atlases/a.json': { sources: [{ textures: ['trims/x'], permutations: { gold: 'y' } }] },
    'atlases/blocks.json': { sources: [{ type: 'directory', source: 'item', prefix: 'item/' }] }
  })
  const look = (model, protocol = 754) => faults(zip({ 'models/item/a.json': model }), client, protocol)
  assert.deepEqual(look({ parent: 'builtin/generated', textures: { layer0: 'item/there', layer1: 'minecraft:trims/x_gold' } }), [])
  assert.match(look({ parent: 'item/none' })[0], /item\/none, which is nowhere/)
  assert.match(look({ textures: { layer0: 'item/none' } })[0], /which is nowhere/)
  assert.match(look({ textures: { layer0: { sprite: 'item/there' } } })[0], /no text/)
  assert.deepEqual(look({ textures: { layer0: { sprite: 'item/there' } } }, 775), [])
  assert.match(look({ elements: [{ from: [0, 0, 0], to: [1, 1, 1], faces: {}, rotation: { angle: 30, axis: 'x' } }] })[0], /turned by 30/)
  assert.match(look({ textures: { particle: '#side', side: 'item/there' } }, 498)[0], /particle names a picture through another/)
  const list = (type, own) => faults(zip({ 'atlases/a.json': { sources: [{ type, textures: ['item/there'], palette_key: 'item/there', permutations: { gold: 'item/there' }, ...own }] } }), client, 765)
  assert.deepEqual(list('paletted_permutations'), [])
  for (const own of [{ textures: ['item/none'] }, { palette_key: 'item/none' }, { permutations: { gold: 'item/none' } }]) assert.match(list('paletted_permutations', own)[0], /item\/none, which is nowhere/)
  assert.match(list('directory')[0], /of the kind directory/)
  // From 1.19.3 on a model can only name what the game has put on the sheet of blocks.
  const chest = (protocol, more) => faults(zip({ 'models/item/a.json': { textures: { one: 'item/there', all: 'entity/chest' } }, ...more }), client, protocol)
  assert.deepEqual(chest(760), [])
  assert.match(chest(761).join(), /^[^,]*no list with the picture entity\/chest/)
  assert.deepEqual(chest(761, { 'atlases/blocks.json': { sources: [{ type: 'single', resource: 'minecraft:entity/chest' }] } }), [])
})

const jar = files => {
  const texts = new Map(Object.entries(files).map(([f, json]) => [`${f.startsWith('items/') ? '' : 'models/'}${f}.json`, JSON.stringify(json)]))
  return { has: f => texts.has(f), read: f => Buffer.from(texts.get(f)), json: f => JSON.parse(texts.get(f)) }
}

test('a model that reaches far out of its block has no soft shadow', () => {
  const petal = (angle, own) => ({ elements: [{ from: [8, 15.7, 0], to: [24, 15.7, 16], faces: {}, rotation: { origin: [8, 16, 0], axis: 'z', angle } }], ...own })
  const newest = jar({ 'block/far': petal(-22.5), 'block/up': petal(-90), 'block/said': petal(0, { ambientocclusion: true }) })
  const files = new Files(newest, jar({}), 754)
  const edits = name => { files.model(name); return files.files.get(`assets/minecraft/models/${name}.json`).edits }
  assert.deepEqual(edits('block/far'), [[1, 0, '"ambientocclusion": false,']])
  assert.equal(edits('block/up'), undefined)
  assert.equal(edits('block/said'), undefined)
})

test('half a turn around x and another around z are read as one around y', () => {
  const element = rotation => ({ from: [10, 11, 4], to: [13, 15, 4], faces: {}, rotation: { ...rotation, origin: [8, 0, 8] } })
  const read = rotation => resolve(jar({ 'block/chain': { elements: [element(rotation)] } }), 'block/chain').elements[0]
  assert.deepEqual(read({ x: 180, y: -67.5, z: -180 }), element({ axis: 'y', angle: -112.5 }))
  assert.deepEqual(read({ x: -180, y: 30, z: 180 }), element({ axis: 'y', angle: 150 }))
  for (const other of [{ axis: 'x', angle: 22.5 }, { x: 180, y: 10, z: 0 }]) assert.deepEqual(read(other), element(other))
})

test('before 1.15 a picture has its own name, and not that of another one', () => {
  const elements = [{ from: [0, 0, 0], to: [16, 16, 16], faces: { up: { texture: '#side' } } }]
  const textures = { particle: '#side', side: '#wall', wall: { sprite: 'block/wall' }, waits: '#waits', given: '#child' }
  const newest = { ...jar({ 'block/roots': { textures, elements } }), has: () => true }
  const read = protocol => {
    const files = new Files(newest, { has: () => false }, protocol)
    files.texture = () => {}
    files.model('block/roots')
    const { edits = [] } = files.files.get('assets/minecraft/models/block/roots.json')
    let s = newest.read('models/block/roots.json').toString()
    for (const [at, length, by] of [...edits].reverse()) s = s.slice(0, at) + by + s.slice(at + length)
    return JSON.parse(s)
  }
  const own = { particle: 'block/wall', side: 'block/wall', wall: 'block/wall', waits: '#waits', given: '#child' }
  assert.deepEqual(read(498).textures, own)
  assert.deepEqual(read(498).elements, elements)
  assert.deepEqual(read(573).textures, { ...own, particle: '#side', side: '#wall' })
})

test('what is made of a model that has changed shape since gets the newer one', () => {
  const bed = height => ({ elements: [{ from: [0, 0, 0], to: [16, height, 16], faces: {} }] })
  const newest = jar({ 'block/bed': bed(2), 'block/same': bed(1), 'block/a': { parent: 'minecraft:block/bed' }, 'block/b': { parent: 'block/same' } })
  const files = new Files(newest, jar({ 'block/bed': bed(1), 'block/same': bed(1) }), 763)
  files.model('block/a')
  files.model('block/b')
  assert.deepEqual([...files.files.keys()].sort(), ['assets/minecraft/models/block/a.json', 'assets/minecraft/models/block/b.json', 'assets/refract/models/block/bed.json'])
  assert.match(JSON.stringify(files.files.get('assets/minecraft/models/block/a.json').edits), /refract:block\/bed/)
  assert.equal(files.files.get('assets/minecraft/models/block/b.json').kind, 1)
})

// A client that lacks the iron spear and has a sword and a shield, and the newest one's files for these.
const spearIn = protocol => {
  const held = { rotation: [0, 0, 0], translation: [0, 0, 0], scale: [1, 1, 1] }
  const shared = { 'item/generated': {}, 'item/iron_sword': { parent: 'item/handheld' }, 'item/diamond_sword': { parent: 'item/handheld' } }
  const higher = { ...held, translation: [0, 1, 0] }
  const model = name => ({ type: 'minecraft:model', model: `minecraft:item/${name}` })
  const newest = jar({
    ...shared,
    'item/shield': { gui_light: 'front', textures: { particle: 'block/dark_oak_planks' }, display: { gui: higher, on_shelf: held, ground: held } },
    'item/spear_in_hand': { parent: 'item/generated', display: Object.fromEntries(['first', 'third'].flatMap(p => ['right', 'left'].map(h => [`${p}person_${h}hand`, held]))) },
    'item/trident': { parent: 'item/generated', textures: { layer0: 'item/trident' } },
    'items/trident': { model: { type: 'minecraft:select', fallback: { type: 'minecraft:condition', on_true: { model: { type: 'minecraft:trident' } } } } },
    'item/iron_spear': { parent: 'item/generated', textures: { layer0: 'item/iron_spear' } },
    'item/iron_spear_in_hand': { parent: 'item/spear_in_hand', textures: { layer0: 'item/iron_spear_in_hand' } },
    'items/iron_spear': { model: { type: 'minecraft:select', property: 'minecraft:display_context', cases: [{ when: ['gui'], model: model('iron_spear') }], fallback: model('iron_spear_in_hand') } }
  })
  const client = jar({ ...shared, 'item/shield': { parent: 'builtin/entity', display: { gui: held, ground: held }, overrides: [{ predicate: { blocking: 1 }, model: 'item/shield_blocking' }] } })
  const pictures = f => f.endsWith('.png')
  return new Files({ ...newest, has: f => newest.has(f) || pictures(f), read: f => pictures(f) ? Buffer.alloc(33) : newest.read(f) }, { ...client, version: 'test' }, protocol)
}
const SPEAR_ID = items.get('iron_spear').id

test('a spear is drawn charged for somebody the server says so of, and for the player while the button is down', () => {
  const files = spearIn(769)
  files.spearDefinition('iron_spear')
  const [[name, { edits: [[, , said]] }]] = [...files.files].filter(([name]) => name.includes('/items/'))
  assert.equal(name, 'assets/minecraft/items/iron_spear.json')
  const { property, on_true: others, on_false: { property: selected, on_true: mine, on_false: rests } } = JSON.parse(said)
  const hand = { type: 'minecraft:model', model: 'minecraft:item/iron_spear_in_hand' }
  assert.deepEqual([property, others.model, selected, rests], ['minecraft:using_item', 'refract:item/iron_spear_charged', 'minecraft:selected', hand])
  assert.deepEqual([mine.property, mine.keybind, mine.on_true.model, mine.on_false], ['minecraft:keybind_down', 'key.use', 'refract:item/iron_spear_own', hand])
})

test('wolf armor goes as what wears out and does nothing, but for a rider, a bucket with a sulfur cube or powder snow as what only swings the arm, and a spyglass as what does nothing', () => {
  const [wolf, cube, snow, glass] = ['wolf_armor', 'sulfur_cube_bucket', 'powder_snow_bucket', 'spyglass'].map(name => items.get(name).id)
  const missing = [{ name: 'wolf_armor', id: wolf, base: 'iron_horse_armor' }, { name: 'sulfur_cube_bucket', id: cube, base: 'bucket' }, { name: 'powder_snow_bucket', id: snow, base: 'bucket' }, { name: 'spyglass', id: glass, base: 'compass' }]
  const flat = Object.fromEntries(['iron_horse_armor', 'bucket', 'compass', 'oak_boat', 'warped_fungus_on_a_stick'].map(name => [`item/${name}`, { parent: 'item/generated', textures: { layer0: `item/${name}` } }]))
  const newer = Object.fromEntries(missing.flatMap(({ name }) => [[`item/${name}`, { parent: 'item/generated', textures: { layer0: `item/${name}` } }], [`items/${name}`, { model: { type: 'minecraft:model', model: `minecraft:item/${name}` } }]]))
  const dressed = protocol => {
    const files = new Files({ ...jar({ 'item/generated': {}, ...flat, ...newer }), has: () => true }, { ...jar({ 'item/generated': {}, ...flat }), version: 'test' }, protocol)
    files.texture = () => {}
    return [dressItems(files, protocol < 766 ? missing : missing.slice(0, 1), name => name), base => JSON.stringify(files.files.get(`assets/minecraft/models/item/${base}.json`) ?? '')]
  }
  for (const protocol of [477, 735, 765]) {
    const stick = 'warped_fungus_on_a_stick'
    const [list, looks] = dressed(protocol)
    assert.deepEqual(list.map(i => [i.id, i.as]), [[wolf, stick], [wolf + GUARD, undefined], [cube, 'oak_boat'], [snow, 'oak_boat'], [glass, 'iron_horse_armor']], `protocol ${protocol}`)
    // It looks the same on a mount.
    for (const [base, id] of [['oak_boat', cube], ['oak_boat', snow], [stick, wolf], ['iron_horse_armor', wolf + GUARD], ['iron_horse_armor', glass]]) {
      assert.ok(looks(base).includes(`${NUMBERS + id}`), `${base} on ${protocol}`)
    }
  }
  // From 1.20.5 on a stack says itself that it wears out.
  assert.deepEqual(dressed(766)[0].map(i => [i.id, i.as]), [[wolf, undefined]])
})

test('light from the front falls right on what a slot shows straight on', () => {
  const turned = gui => ({ display: { gui: { rotation: gui } } })
  assert.deepEqual(['south', 'north', 'up', 'east'].map(side => slanted(side, undefined, {})), Array(4).fill(false))
  // A block in a slot, of which one sees three sides.
  assert.deepEqual(['up', 'north', 'south', 'east', 'west', 'down'].map(side => slanted(side, undefined, turned([30, 225, 0]))), [true, true, false, true, false, false])
  assert.deepEqual(['up', 'down', 'south'].map(side => slanted(side, undefined, turned([90, 0, 0]))), [false, false, false])
  assert.equal(slanted('south', { axis: 'y', angle: 22.5 }, {}), true)
  assert.equal(slanted('south', { axis: 'z', angle: 22.5 }, {}), false)
})

test('a goat horn, a bundle and a brush are held up as a shield at hand, by a game that has none', () => {
  const at = name => ({ name, id: items.get(name).id, base: name === 'goat_horn' ? 'bone' : 'saddle' })
  const [horn, plain, red, brush] = ['goat_horn', 'bundle', 'red_bundle', 'brush'].map(at)
  const flat = name => [`item/${name}`, { parent: 'item/generated', textures: { layer0: `item/${name}` } }]
  const own = { 'item/generated': {}, ...Object.fromEntries(['bone', 'golden_horse_armor', 'saddle', 'shield', 'bundle'].map(flat)) }
  const newer = { ...own, ...Object.fromEntries(['goat_horn', 'tooting_goat_horn', 'red_bundle', 'brush'].map(flat)), ...Object.fromEntries([horn, plain, red, brush].map(({ name }) => [`items/${name}`, { model: { type: 'minecraft:model', model: `minecraft:item/${name}` } }])) }
  const dressed = (protocol, missing) => {
    const files = new Files({ ...jar(newer), has: () => true }, { ...jar(own), version: 'test' }, protocol)
    files.texture = () => {}
    return [dressItems(files, missing, name => name).map(i => [i.id, i.as]), files.files.get('assets/minecraft/models/item/shield.json')?.edits.at(-1)[2] ?? '', files.files]
  }
  const all = [horn, plain, red]
  for (const protocol of [477, 754]) {
    const [list, shield] = dressed(protocol, all)
    assert.deepEqual(list, all.flatMap(({ name, id }) => [[id, name === 'goat_horn' ? 'golden_horse_armor' : undefined], [id + GUARD, 'shield']]), `protocol ${protocol}`)
    // Only the horn looks another way while it is used.
    const { overrides } = JSON.parse(`{${shield.slice(1)}}`)
    const up = overrides.filter(o => o.predicate.blocking && o.predicate.custom_model_data)
    assert.deepEqual(up, [{ predicate: { custom_model_data: NUMBERS + horn.id + GUARD, blocking: 1 }, model: 'item/tooting_goat_horn' }], `protocol ${protocol}`)
  }
  for (const protocol of [107, 210, 315, 340, 404]) {
    const game = { ...own, ...Object.fromEntries(['stone_sword', 'golden_sword'].map(flat)) }
    const files = new Files({ ...jar(newer), has: () => true }, { ...jar(game), version: 'test' }, protocol)
    files.texture = () => {}
    const { looks, bases } = dressWorn(files, all, name => name, name => items.get(name).maxDurability, items)
    const arms = bases.find(b => b.name === 'shield')
    const on = id => looks.find(i => i.id === id)
    for (const { name, id } of all) {
      assert.equal(on(id).as, name === 'goat_horn' ? 'golden_sword' : 'stone_sword')
      assert.equal(on(id + GUARD).as, 'shield')
      const held = [arms.models[on(id + GUARD).look - 1]].flat()
      const pictures = name === 'goat_horn' ? ['item/goat_horn', 'item/tooting_goat_horn'] : [`item/${name}`]
      assert.deepEqual(held, pictures.map(p => protocol < 315 ? `refract:${p}` : p))
      if (protocol < 315) for (const picture of pictures) {
        const { parent, textures } = files.files.get(`assets/refract/models/${picture}.json`).json
        assert.equal(parent, picture)
        assert.equal(textures.layer1, textures.layer0)
      }
    }
  }
  // 1.17 has a bundle, which the others go as there.
  assert.deepEqual(dressed(758, [horn, { ...red, base: 'bundle' }])[0], [[horn.id, 'golden_horse_armor'], [horn.id + GUARD, 'shield'], [red.id, undefined]])
  assert.deepEqual(dressed(759, [{ ...red, base: 'bundle' }])[0], [[red.id, undefined]])
  // The brush came with 1.19.4. At work it is six in one, and in each tick one of them is there.
  assert.deepEqual(dressed(762, [brush])[0], [[brush.id, undefined]])
  const [list, shield, made] = dressed(761, [brush])
  assert.deepEqual(list, [[brush.id, undefined], [brush.id + GUARD, 'shield']])
  assert.match(shield, /"blocking":1\},"model":"refract:item\/brushing"/)
  const { textures } = made.get('assets/refract/models/item/brushing.json').json
  const frames = [...Array(BRUSH.turns).keys()].map(i => made.get(`assets/${textures[i].replace(':', '/textures/')}.png.mcmeta`).json.animation.frames)
  for (let tick = 0; tick < 10; tick++) assert.deepEqual(frames.map(f => f[tick]), frames.map((_, i) => i === BRUSH.shows[tick] ? 1 : 0), `tick ${tick}`)
})

test('up to 1.21.3 a spear has another look where it lies and while the player charges, and one on a shield for somebody else, whose game holds that up', () => {
  const [own, lying, guard, using] = [SPEAR_ID, SPEAR_ID + LYING, SPEAR_ID + GUARD, SPEAR_ID + OWN]
  const missing = [{ name: 'iron_spear', id: SPEAR_ID, base: 'iron_sword' }]
  // As the game does it: the last whose every number is reached.
  const shown = (files, base, has) => {
    const { json, edits } = files.files.get(`assets/minecraft/models/item/${base}.json`)
    const { overrides } = json ?? JSON.parse(`{${edits.at(-1)[2].slice(1)}}`)
    return overrides.findLast(({ predicate }) => Object.entries(predicate).every(([key, n]) => (has[key] ?? 0) >= n))?.model
  }
  const [both, flat, charged, pointed] = ['refract:item/iron_spear', 'item/iron_spear', 'refract:item/iron_spear_charged', 'refract:item/iron_spear_own']

  const numbered = spearIn(767)
  const list = dressItems(numbered, missing, name => name)
  assert.deepEqual(list.map(i => [i.id, i.as]), [[own, undefined], [lying, undefined], [guard, 'shield'], [using, undefined]])
  const at = (base, id, more) => shown(numbered, base, { custom_model_data: NUMBERS + id, ...more })
  assert.deepEqual([at('iron_sword', own), at('iron_sword', lying), at('iron_sword', using), at('shield', guard), at('shield', guard, { blocking: 1 })], [both, flat, pointed, both, charged])
  // A real shield is still held up like one, and held as that game holds it.
  assert.deepEqual([shown(numbered, 'shield', {}), shown(numbered, 'shield', { blocking: 1 })], [undefined, 'item/shield_blocking'])
  const { file, edits } = numbered.files.get('assets/minecraft/models/item/shield.json')
  const whole = numbered.newest.read(file).toString()
  const { overrides, ...rest } = JSON.parse(edits.reduceRight((all, [at, length, by]) => all.slice(0, at) + by + all.slice(at + length), whole))
  const { overrides: _, ...theirs } = numbered.client.json(file)
  assert.deepEqual(rest, { ...theirs, gui_light: 'front', textures: {} })

  // 1.21.3 has the right light, and asks for a model by its name.
  const named = spearIn(768)
  assert.deepEqual(dressItems(named, missing, name => name).map(i => [i.id, i.as, i.key]), [[own, undefined, undefined], [guard, 'shield', undefined], [using, undefined, 'iron_spear_own']])
  assert.deepEqual(named.files.get('assets/minecraft/models/item/iron_spear_own.json').json, { parent: pointed })
  assert.deepEqual(named.files.get('assets/minecraft/models/item/iron_spear.json').json, { parent: both, overrides: [{ predicate: { blocking: 1 }, model: charged }] })

  const uses = name => ({ diamond_sword: 1561, shield: 336 })[name]
  const worn = spearIn(340)
  const { looks, bases } = dressWorn(worn, missing, name => name, uses, items)
  const looksOf = Object.fromEntries(looks.map(i => [i.id, i]))
  assert.deepEqual([own, lying, using, guard].map(id => (({ as, look, uses, carried }) => [as, look, uses, carried])(looksOf[id])), [['diamond_sword', 1, 250, true], ['diamond_sword', 3, 0, true], ['diamond_sword', 2, 250, true], ['shield', 1, 250, true]])
  assert.deepEqual(bases.map(b => [b.name, b.looks, b.worn]), [['diamond_sword', 3, 2], ['shield', 1, 1]])
  const by = (base, look, more) => shown(worn, base, { damage: look / uses(base), ...more })
  assert.deepEqual([by('diamond_sword', 1), by('diamond_sword', 2), by('diamond_sword', 3), by('shield', 1), by('shield', 1, { blocking: 1 }), by('shield', 2, { blocking: 1 })], [both, pointed, flat, both, charged, 'item/shield_blocking'])
  for (const start of [0, 780, 1495]) {
    assert.deepEqual([3, 6, 9].map(n => by('diamond_sword', start + n, { damaged: 1 })), [both, pointed, 'item/diamond_sword'])
  }
  // A spear has two pictures at every wear, and a real shield keeps both its own.
  for (const start of [0, 168, 322]) {
    const raised = n => by('shield', start + n, { damaged: 1, blocking: 1 })
    assert.deepEqual([raised(0), raised(1), raised(2)], ['item/shield_blocking', charged, 'item/shield_blocking'])
    assert.deepEqual([1, 2].map(n => by('shield', start + n, { damaged: 1 })), [both, 'item/shield'])
  }
})

test('the trident keeps its bar when the player aims it on 1.9 to 1.12.2', () => {
  const { id, maxDurability } = items.get('trident')
  for (const protocol of [107, 210, 316, 340]) {
    const files = spearIn(protocol)
    const { looks, bases } = dressWorn(files, [{ name: 'trident', id, base: 'iron_sword' }], name => name, name => items.get(name).maxDurability, items)
    const blade = bases.find(b => b.name === 'diamond_sword')
    assert.equal(blade.worn, 2)
    for (const [offset, picture] of [[0, 'trident'], [OWN, 'trident_own']]) {
      const item = looks.find(i => i.id === id + offset)
      assert.deepEqual([item.as, item.uses, blade.models[item.look - 1]], [blade.name, maxDurability, 'refract:item/' + picture])
    }
    for (const offset of [GUARD, LYING]) assert.equal(looks.find(i => i.id === id + offset).uses, 0)
  }
})

// Where the display `held` of a model puts the point `p`, as games from 1.9 on turn it: around z first, then y, then x.
const placed = ({ rotation, translation = [0, 0, 0], scale }, p) => {
  const [a, b, c] = rotation.map(n => n * Math.PI / 180)
  let [x, y, z] = p.map((n, i) => (n - 8) * scale[i])
  ;[x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]
  ;[x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)]
  ;[y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]
  return [x, y, z].map((n, i) => Math.round((n + translation[i]) * 100) / 100 + 0)
}
const near = (a, b, how) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 0.02, `${how}: ${a} and not ${b}`))

test('a trident is boxes in the hand and a picture in a slot up to 1.12.2, held and aimed as in the newest game', () => {
  // What `trident_in_hand` and `trident_throwing` say in 26.4.1. In the left hand a game turns it the other way around.
  const held = (rotation, translation) => ({ rotation, translation, scale: [1, 1, 1] })
  const eyes = { right: held([0, -90, 25], [-3, 17, 1]), left: held([0, 90, -25], [13, 17, 1]) }
  const rests = { first: eyes, third: { right: held([0, 60, 0], [11, 17, -2]), left: held([0, 60, 0], [3, 17, 12]) } }
  const thrown = { first: eyes, third: { right: held([0, 90, 180], [8, -17, 9]), left: held([0, 90, 180], [8, -17, -7]) } }
  const inLeft = ({ rotation: [x, y, z], translation: [a, ...rest], ...more }) => ({ ...more, rotation: [x, -y, -z], translation: [-a, ...rest] })
  // A point as `TridentModel` has it, with y down, in the newest game's item and in ours, whose boxes are nine times as wide and deep.
  const theirs = ([x, y, z]) => [x, -y, -z]
  const ours = ([x, y, z]) => [8 + 9 * x, 20 - y, 8 - 9 * z]
  const [tip, end, side] = [[0, -4, 0], [0, 27, 0], [2.5, 0, 0]]
  const turn = ([a, b], angle) => [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)]
  // Where something in a hand is from the shoulder on, with y down, if the arm is raised by `raised` and turned inward (`ItemInHandLayer`).
  const fromShoulder = ([x, y, z], out, raised, inward = 0) => {
    ;[x, y, z] = [-x, y, -z]
    ;[x, y, z] = [x - -out, y + 2, z - 10]
    return onArm([x - 2 * out, ...turn([y, z], -Math.PI / 2)], out, raised, inward)
  }
  const onArm = ([x, y, z], out, raised, inward) => {
    ;[y, z] = turn([y, z], -raised)
    ;[z, x] = turn([z, x], -out * inward)
    return [x, y, z]
  }
  const less = (a, b) => a.map((n, i) => n - b[i])
  for (const [hand, as, out] of [['right', d => d, 1], ['left', inLeft, -1]]) {
    const at = (how, person, p) => placed(as(how[`${person}person_${hand}hand`]), ours(p))
    for (const person of ['first', 'third']) for (const p of [tip, end, side]) near(at(TRIDENT.display, person, p), placed(as(rests[person][hand]), theirs(p)), `at rest, ${person}, ${hand}`)
    for (const p of [tip, end, side]) near(at(TRIDENT.charged, 'first', p), at(TRIDENT.display, 'first', p), hand)
    // Somebody who aims has the arm straight up. With an arm that holds up a shield, or one that hangs down, it points the same way, and the fist is around the same spot of it.
    const newest = p => fromShoulder(placed(as(thrown.third[hand]), theirs(p)), out, Math.PI)
    const fist = [0, 7, 0]
    for (const [how, ...arm] of [[TRIDENT.charged, 0.9424779, 0.5235988], [TRIDENT.own, Math.PI / 10, 0]]) {
      const now = p => fromShoulder(at(how, 'third', p), out, ...arm)
      for (const p of [tip, end, side]) near(less(now(p), now(fist)), less(newest(p), newest(fist)), `aimed, ${hand}, ${arm}`)
      near([Math.hypot(...now(fist))], [Math.hypot(...newest(fist))], `the fist, ${hand}, ${arm}`)
    }
    // Before the player's own eyes, ready to be thrown (`ItemInHandRenderer`): farther out and a fifth longer, which slants it by next to nothing.
    for (const p of [tip, end]) {
      let [x, y, z] = placed(as(thrown.first[hand]), theirs(p))
      ;[z, x] = turn([z, x], -out * Math.PI / 4)
      z = z * 1.2 + 3.2
      ;[x, y] = turn([x, y], -out * 9.785 * Math.PI / 180)
      ;[z, x] = turn([z, x], out * 35.3 * Math.PI / 180)
      ;[y, z] = turn([y, z], -55 * Math.PI / 180)
      assert.ok(Math.hypot(...less(at(TRIDENT.own, 'first', p), [x - 8 * out, y + 11.2, z + 1.6])) < 0.25, `the player's own, ${hand}`)
    }
  }
  const [slot, ...boxes] = TRIDENT.elements.toReversed()
  assert.ok(TRIDENT.elements.every(e => [...e.from, ...e.to].every(n => n >= -16 && n <= 32)))
  near(placed(TRIDENT.display.gui, slot.from).slice(0, 2), [-8, 8], 'slot')
  near(placed(TRIDENT.display.gui, slot.to).slice(0, 2), [8, -8], 'slot')
  assert.equal(slot.from[1], slot.to[1])
  // From the tip nobody sees a side of a box, and in the hand the picture for the slot is inside of the widest one. Somebody else's is in no slot, and has all sides.
  const [open, closed] = ['down,north,south,west,east', 'down,up,north,south,west,east']
  assert.deepEqual(boxes.toReversed(), TRIDENT.held.map(e => { const { up, ...faces } = e.faces; return { ...e, faces } }))
  assert.ok(boxes.every(e => Object.keys(e.faces).join() === open) && TRIDENT.held.every(e => Object.keys(e.faces).join() === closed))
  assert.ok(boxes.some(({ from, to }) => [0, 1, 2].every(i => from[i] < slot.from[i] && slot.to[i] < to[i])))
})

test('a brush at work is where the newest game has it in each tick, before the eyes of who holds it', () => {
  const turn = ([a, b], angle) => [a * Math.cos(angle * Math.PI / 180) - b * Math.sin(angle * Math.PI / 180), a * Math.sin(angle * Math.PI / 180) + b * Math.cos(angle * Math.PI / 180)]
  const inLeft = ({ rotation: [x, y, z], translation: [a, ...rest], ...more }) => ({ ...more, rotation: [x, -y, -z], translation: [-a, ...rest] })
  // `applyBrushTransform` around what `brush` and `generated` say, 26.4.1.
  const newest = {
    right (p, swing) {
      let [x, y, z] = placed({ rotation: [0, -90, 25], translation: [1.13, 3.2, 1.13], scale: [0.68, 0.68, 0.68] }, p)
      ;[y, z] = turn([y, z], swing)
      ;[z, x] = turn([z, x], 90)
      ;[y, z] = turn([y, z], -80)
      return [x - 4, y + 3.52, z + 5.6]
    },
    left (p, swing) {
      let [x, y, z] = placed(inLeft({ rotation: [55, -85, 0], translation: [8, 0.5, -5.5], scale: [1, 1, 1] }), p)
      ;[y, z] = turn([y + 3.52, z + 5.6], swing)
      ;[z, x] = turn([z, x - 4.8], -90)
      ;[y, z] = turn([y, z], -80)
      return [x + 1.6, y + 13.28, z + 5.6]
    }
  }
  // Which corner of a side has which of the picture (`FaceInfo` and `BlockFaceUV`), as [x, y] of the side and of the picture, that with y up.
  const corners = ({ from, to, faces, rotation }, side) => {
    const [[west, down], [east, up]] = [from, to]
    const { uv: [l, t, r, b], rotation: by = 0 } = faces[side]
    const at = side === 'south' ? [[west, up], [west, down], [east, down], [east, up]] : [[east, up], [east, down], [west, down], [west, up]]
    const pictures = [[l, t], [l, b], [r, b], [r, t]]
    return at.map(([x, y], i) => {
      if (rotation) {
        const { origin: [a, b], angle } = rotation
        ;[x, y] = turn([x - a, y - b], angle).map((n, k) => n + [a, b][k])
      }
      const [u, v] = pictures[(i + by / 90) % 4]
      return [[x, y], [u, 16 - v]]
    })
  }
  const all = BRUSH.elements.slice(0, -1)
  const many = all.length / BRUSH.turns
  // In the left hand the brush is half a swing on, and turns about a place a little beside.
  for (const [hand, as, on, most] of [['right', d => d, 0, 1.7], ['left', inLeft, 5, 3.6]]) {
    const how = as(BRUSH.display[`firstperson_${hand}hand`])
    for (let tick = 0; tick < 10; tick++) {
      const copies = all.slice(BRUSH.shows[tick] * many, (BRUSH.shows[tick] + 1) * many)
      const swing = -15 + 75 * Math.cos((tick + on) * Math.PI / 5)
      for (const [side, z, theirs] of [['south', copies.at(-1).to[2], 8.5], ['north', copies[0].from[2], 7.5]]) {
        for (const [[x, y], picture] of corners(side === 'south' ? copies.at(-1) : copies[0], side)) {
          const off = placed(how, [x, y, z]).map((n, i) => n - newest[hand]([...picture, theirs], swing)[i])
          assert.ok(Math.hypot(...off) < most, `${hand}, tick ${tick}, ${side}: ${off}`)
        }
      }
    }
  }
  // An element turns by a step a model may say, and lies where a game takes it.
  assert.ok(BRUSH.elements.every(e => [...e.from, ...e.to].every(n => n >= -16 && n <= 32) && [undefined, 22.5, 45, -22.5, -45].includes(e.rotation?.angle)))
  // In a slot the last piece fills it, and all others are looked at from the side, without any height.
  const slot = BRUSH.elements.at(-1)
  near(placed(BRUSH.display.gui, slot.from).slice(0, 2), [-8, 8], 'slot')
  near(placed(BRUSH.display.gui, slot.to).slice(0, 2), [8, -8], 'slot')
  for (const { from: [, , a], to: [, , b], faces } of all) assert.ok(a < b && Object.keys(faces).join() === 'south,north')
})

test('a spear is held upright in a game that does not lift the arm for it, and has a picture for a slot and one for the hand', () => {
  const held = (rotation, more = {}) => ({ rotation, translation: [0, 2, 2], scale: [1.7, 1.7, 0.85], ...more })
  const model = { gui_light: 'front', parent: 'item/generated', display: { firstperson_righthand: held([-20, 90, -35], { translation: [3.13, 2, 0.13] }), firstperson_lefthand: held([-20, -90, 35], { translation: [3.13, 2, 0.13] }), thirdperson_righthand: held([5, 270, -40]), thirdperson_lefthand: held([5, -270, 40]) } }
  const newest = jar({ 'item/spear_in_hand': model, 'item/generated': {} })
  const turned = (protocol, how) => {
    const files = new Files(newest, jar({ 'item/generated': {} }), protocol)
    const name = files.spear(how)
    const { edits } = files.files.get(`assets/${name.replace(':', '/models/')}.json`)
    let s = newest.read('models/item/spear_in_hand.json').toString()
    for (const [at, length, by] of [...edits].reverse()) s = s.slice(0, at) + by + s.slice(at + length)
    return JSON.parse(s)
  }
  // From 1.21.4 on a game has a model for the hand, which gets the arm's 26 degrees.
  const { gui_light: light, parent, display } = turned(769, 'held')
  assert.deepEqual([light, parent, ...Object.values(display).map(d => d.rotation.join(' '))], ['front', 'item/generated', '-20 90 -35', '-20 -90 35', '31 270 -40', '31 -270 40'])
  const older = turned(340, 'held')
  assert.deepEqual([older.gui_light, older.parent], [undefined, 'refract:item/spear'])

  // The corners of the picture for the hand are where the newest game has them. A game turns the left hand the other way around.
  const copies = SPEAR.elements.slice(0, -1)
  const [{ from }, { to }] = [copies[0], copies.at(-1)]
  const upright = ([x, y, z]) => [8 + ((x - 8) + (y - 8)) * Math.SQRT1_2, 8 + ((y - 8) - (x - 8)) * Math.SQRT1_2, z]
  const inLeft = ({ rotation: [x, y, z], translation: [a, ...rest], ...more }) => ({ ...more, rotation: [x, -y, -z], translation: [-a, ...rest] })
  for (const [hand, how] of Object.entries(older.display)) {
    const as = hand.includes('left') ? inLeft : d => d
    for (const [ours, theirs] of [[[from[0], to[1], to[2]], [0, 16, 8.5]], [[to[0], from[1], from[2]], [16, 0, 7.5]], [[to[0], to[1], to[2]], [16, 16, 8.5]]]) {
      near(placed(as(how), upright(ours)), placed(as(display[hand]), theirs), hand)
    }
  }
  // Who charges points it where they look. The arm of somebody else is raised by 54 degrees and turned inward by 30, as with a shield, and the player's own by 18.
  const [charged, own] = ['charged', 'own'].map(how => turned(769, how).display)
  // A player who rides holds it up themselves, and sees it where one on foot does.
  const eyes = how => ['right', 'left'].map(hand => turned(768, how).display[`firstperson_${hand}hand`])
  assert.deepEqual(eyes('charged'), eyes('own'))
  const turn = ([a, b], angle) => [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)]
  for (const [hand, as, out] of [['right', d => d, 1], ['left', inLeft, -1]]) {
    for (const [how, raised, inward] of [[charged, 54, 30], [own, 18, 0]]) {
      const { rotation } = as(how[`thirdperson_${hand}hand`])
      // From the end to the tip. An item lies in a hand turned around, and by a quarter.
      let [x, y, z] = placed({ rotation, scale: [1, 1, 1] }, [8 - 100 * Math.SQRT1_2, 8 + 100 * Math.SQRT1_2, 8])
      ;[x, z] = [-x, -z]
      ;[y, z] = turn([y, z], -Math.PI / 2 - raised * Math.PI / 180)
      ;[z, x] = turn([z, x], -out * inward * Math.PI / 180)
      near([x / 1000, y / 1000, z / 100], [0, 0, -1], `charging, ${hand}, ${raised}`)
    }
    // Before the player's eyes the newest game turns it by a quarter and then forward by 65 degrees, and has it a little farther out.
    for (const corner of [[0, 16, 8], [16, 0, 8], [16, 16, 8]]) {
      let [x, y, z] = placed(as(display[`firstperson_${hand}hand`]), corner)
      ;[z, x] = turn([z, x - 2.4 * out], out * Math.PI / 2)
      ;[y, z] = turn([y - 1.6, z], -65 * Math.PI / 180)
      near(placed(as(own[`firstperson_${hand}hand`]), corner), [x + 4 * out, y + 1.6, z], `the player's own, ${hand}`)
      // From 1.21.4 on the game turns what is held up and is no shield.
      let [a, b, c] = placed(as(charged[`firstperson_${hand}hand`]), corner)
      ;[a, b] = turn([a, b], out * 78.05 * Math.PI / 180)
      ;[c, a] = turn([c, a], out * 13.365 * Math.PI / 180)
      ;[b, c] = turn([b, c], -102.25 * Math.PI / 180)
      near([a - out * 0.14142136 * 16, b + 0.08 * 16, c + 0.14142136 * 16], [x + 4 * out, y + 1.6, z], `held up by the game, ${hand}`)
    }
  }
  // No game takes a model that reaches farther.
  assert.ok(SPEAR.elements.every(e => [...e.from, ...e.to].every(n => n >= -16 && n <= 32)))
  // In a slot that for the slot fills it.
  const slot = SPEAR.elements.at(-1)
  near(placed(SPEAR.display.gui, slot.from).slice(0, 2), [-8, 8], 'slot')
  near(placed(SPEAR.display.gui, slot.to).slice(0, 2), [8, -8], 'slot')
  assert.equal(slot.from[1], slot.to[1])
  // In the hand it is thinner than the spear and as wide as the head at most, which is five dots to each side there.
  assert.ok((slot.to[2] - slot.from[2]) < to[2] - from[2])
  assert.ok(slot.to[0] - 8 < 5 * (to[0] - from[0]) / 32 * Math.SQRT1_2)
  // The spear is as thick as the newest game's by copies of the whole picture, none of which has a side to be seen from the tip. From there they have no width.
  for (const { from: a, to: b, faces } of copies) {
    assert.deepEqual([a[0], a[1], b[0], b[1], Object.keys(faces)], [from[0], from[1], to[0], to[1], ['south', 'north']])
    for (const place of ['gui', 'ground', 'fixed', 'head']) {
      const corners = [a, [a[0], b[1], a[2]], [b[0], b[1], a[2]], [b[0], a[1], a[2]]].map(p => placed(SPEAR.display[place], upright(p)))
      for (const [, y, z] of corners) near([y, z], corners[0].slice(1), place)
    }
  }
  // Between two of them is less than a thirtieth of that, so that nobody looks through from the side.
  const at = copies.flatMap(e => [e.from[2], e.to[2]])
  assert.ok(at.every((z, n) => !n || z > at[n - 1] && z - at[n - 1] < (to[2] - from[2]) / 30))
})

test('up to 1.10.2 an item in a frame, which the game turns around by itself, shows its front', () => {
  // The slot's side of a spear, by its corners, and a model that isn't in the middle.
  const { from, to } = SPEAR.elements.at(-1)
  for (const [display, points] of [[SPEAR.display, [from, to]], [{ fixed: { rotation: [270, 0, 0], translation: [1, 4, -3], scale: [0.5, 0.5, 0.5] } }, [[3, 0, 9], [16, 5, 0]]]]) {
    assert.equal(places({ protocol: 315 }, display), display)
    const { fixed, ...others } = places({ protocol: 210 }, display)
    assert.deepEqual(others, (({ fixed, ...others }) => others)(display))
    for (const p of points) {
      const [x, y, z] = placed(fixed, p)
      near([-x, y, -z], placed(display.fixed, p), 'in a frame')
    }
  }
  assert.equal(places({ protocol: 210 }, undefined), undefined)
})

test('up to 1.12.2 an item whose model has the name of another one there gets the newer one', () => {
  const stairs = side => ({ elements: [{ from: [0, 0, 0], to: [16, 8, 16], faces: {} }], textures: { side } })
  const both = files => ({ ...jar(files), version: 'test' })
  const newest = both({ 'block/stone_stairs': stairs('minecraft:block/stone') })
  const definition = { model: { type: 'minecraft:model', model: 'minecraft:block/stone_stairs' } }
  newest.json = (json => f => f.startsWith('items/') ? definition : json(f))(newest.json)
  const files = new Files(newest, both({ 'block/stone_stairs': stairs('blocks/cobblestone'), 'item/diamond_pickaxe': {} }), 340)
  files.texture = () => {}
  const { id } = items.get('stone_stairs')
  dressWorn(files, [{ name: 'stone_stairs', id, base: 'cobblestone_stairs' }], name => name, () => 1561, items)
  assert.match(JSON.stringify(files.files.get('assets/minecraft/models/item/diamond_pickaxe.json')), /refract:block\/stone_stairs/)
  assert.ok(files.files.has('assets/refract/models/block/stone_stairs.json'))
})

test('runs and pairs say the same', () => {
  const pairs = [[1, 9], [2, 9], [3, 9], [7, 20], [8, 21], [9, 22], [10, 5]]
  const back = runs(pairs).flatMap(([first, count, target, step]) => Array.from({ length: count }, (_, i) => [first + i, target + i * step]))
  assert.deepEqual(back, pairs)
  assert.deepEqual(runs(pairs, id => id < 3 ? 'copper' : 'waxed_copper'), [[1, 2, 9, 0], [3, 1, 9, 0], [7, 3, 20, 1], [10, 1, 5, 0]])
})

test('what a player waits for looks another way once it is there, on every version', () => {
  const there = {
    wheat: p => p.age === '7',
    carrots: p => p.age === '7',
    potatoes: p => p.age === '7',
    beetroots: p => p.age === '3',
    nether_wart: p => p.age === '3',
    cocoa: p => p.age === '2',
    sweet_berry_bush: p => p.age > 1,
    cave_vines: p => p.berries === 'true',
    cave_vines_plant: p => p.berries === 'true',
    pitcher_crop: p => p.age === '4',
    beehive: p => p.honey_level === '5',
    bee_nest: p => p.honey_level === '5',
    composter: p => p.level > 6
  }
  for (const [protocol, down] of [47, ...CLIENTS.flatMap(c => c.protocols)].map(p => [p, below(p)])) {
    const seen = (name, is) => new Set([...states(blocks.get(name))].filter(([, props]) => is(props)).map(([id]) => down[id]))
    for (const [name, is] of Object.entries(there)) assert.ok(seen(name, is).isDisjointFrom(seen(name, p => !is(p))), `${name} on ${protocol}`)
    // These two become another block.
    assert.ok(seen('torchflower', () => true).isDisjointFrom(seen('torchflower_crop', () => true)), `torchflower on ${protocol}`)
    assert.ok(seen('lava_cauldron', () => true).isDisjointFrom(seen('cauldron', () => true)), `lava in a cauldron on ${protocol}`)
  }
})

test('the upper half of a small pitcher crop is nothing, up to 1.21.4', () => {
  // As in 26.4.1. On anything else a player would see a frame with nothing in it, and could break it.
  for (const protocol of CLIENTS.flatMap(c => c.protocols).filter(p => p < 770)) {
    const [down, { looks, under }] = [below(protocol), shownOn(protocol)]
    const on = new Map([...looks, ...under])
    for (const [id, { half, age }] of states(blocks.get('pitcher_crop'))) if (half === 'upper' && age < 3) assert.equal(down[on.get(id) ?? id], 0, `protocol ${protocol}`)
  }
})

// Else a click would shut the trapdoor of its own wood that the player's game has there. The one of iron has the form of the other.
test('each state of every shelf has a trapdoor for its front and one for its other sides, from 1.14 to 1.21.8, and the first is lent from 1.19 on', () => {
  const shelves = [...blocks.values()].filter(b => b.name.endsWith('_shelf')).flatMap(b => [...states(b)].map(([id]) => id))
  // An open trapdoor has one form, whichever half it hangs in.
  const formOf = id => { const [name, { facing, open, waterlogged }] = stateOf(id); assert.match(name, /_trapdoor$/); assert.equal(open, 'true'); return `${facing} ${waterlogged}` }
  for (const protocol of CLIENTS.flatMap(c => c.protocols).filter(p => p >= 477 && p < 773)) {
    const { under, asides } = shownOn(protocol)
    const [down, up] = [below(protocol), above(protocol)]
    const [at, aside] = [under, asides].map(pairs => new Map(pairs))
    for (const id of shelves) {
      assert.ok(aside.has(id) && at.has(id) === protocol >= 759, `${stateText(id)}, protocol ${protocol}`)
      assert.equal(...[at.get(id) ?? id, aside.get(id)].map(as => formOf(up[down[as]])), `${stateText(id)}, protocol ${protocol}`)
    }
  }
})

test('a bare vine has its own coat and four sides farther off, a ceiling vine stays on the ceiling', () => {
  const vine = (side, up) => statesOf('vine', { north: side, east: side, south: side, west: side, up })[0][0]
  const [bare, ceiling, sides] = [vine('false', 'false'), vine('false', 'true'), vine('true', 'false')]
  for (const protocol of [107, 108, 109, 110, 210, 315, 316, 335, 338, 340]) {
    const down = below(protocol)
    const { real, under } = shownOn(protocol)
    const far = new Map(real)
    const near = new Map(under)
    assert.equal(down[bare], down[ceiling])
    assert.ok(!far.has(ceiling) && !near.has(ceiling))
    assert.equal(near.get(bare), bare)
    assert.equal(far.get(bare), sides)
  }
})

test('before 1.13 a sapling is aimed at like a sapling', () => {
  for (const protocol of [110, 210, 315, 340]) {
    const [down, on] = [below(protocol), new Map(shownOn(protocol).looks)]
    for (const [id] of states(blocks.get('cherry_sapling'))) assert.equal(down[on.get(id) ?? id] >> 4, 6, `protocol ${protocol}`)
  }
})

test('no green shows between the gray leaves of a pale oak sapling', () => {
  for (const protocol of [110, 210, 315, 340]) {
    const { looks, under } = shownOn(protocol)
    const on = new Map([...looks, ...under])
    for (const [id] of states(blocks.get('pale_oak_sapling'))) assert.ok(on.has(id), `protocol ${protocol}`)
  }
})

test('no furnace shows where one looks down on the lava in a cauldron', () => {
  const [[lava]] = states(blocks.get('lava_cauldron'))
  const cauldrons = new Set(['cauldron', 'water_cauldron'].flatMap(name => [...states(blocks.get(name))].map(([id]) => id)))
  for (const protocol of [110, 210, 315, 340, 404, 498, 578, 754]) assert.ok(cauldrons.has(new Map(shownOn(protocol).under).get(lava)), `protocol ${protocol}`)
})

// A coat of a composter lies over the stand-in, and the game draws the water of that by itself.
test('the water in a cauldron stands no higher than the compost of the block it stands in for', () => {
  const down = below(340)
  for (const [id, { level }] of states(blocks.get('composter'))) {
    const [block, water] = [down[id] >> 4, down[id] & 15]
    assert.equal(block, 118)
    if (water) assert.ok(6 + 3 * water <= 1 + 2 * Math.min(level, 7), `composter ${level}`)
  }
})
