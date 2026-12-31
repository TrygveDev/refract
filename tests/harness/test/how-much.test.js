import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { colourOf, howMuch, lowest, percent, protocolsOf, rowsOf } from '../lib/how-much.js'
import { blocks, stateOf } from '../../../tools/textures/data.js'
import { above } from '../../../tools/textures/mappings.js'
import { alike, outside } from '../../../tools/blocks/boxes.mjs'
import { known, mostMet } from '../../../tools/blocks/met.mjs'
import { shapesOf } from '../../../tools/blocks/shapes.mjs'
import { actsOtherwise, allItCan, formless, formsFor, goesAs, goingAs, nearerOnes, outOfReach, sentAs } from '../lib/block-acts.js'
import { blocksPage, everyBlock, withoutForm } from '../lib/block-acts-page.js'
import { atMost, bots, familyRows, holds, inShort, page, sentencesFor, share, shortTable, whatDiffers, withTable, wordsFor } from '../lib/compatibility-page.js'
import { asAnother } from '../lib/entity-looks.js'
import { FACTS } from '../lib/item-kinds.js'
import { chart } from '../lib/compatibility-chart.js'
import { listOf, notCounted, SINCE } from '../lib/not-counted.js'
import { repoRoot } from '../lib/paths.js'
import { PROTOCOLS } from '../lib/versions.js'

const acts = everyBlock()
const except = notCounted(acts)
const numbers = howMuch(acts, except)
const none = withoutForm(acts)

test('every protocol is counted, and the two that nothing is translated to have everything', () => {
  assert.deepEqual([...numbers.keys()], PROTOCOLS)
  for (const id of [778, 779]) {
    const { use, ...looks } = numbers.get(id)
    for (const n of [...Object.values(looks), ...Object.values(use)]) assert.equal(n.count, n.of)
  }
  // Of the older ones only these have all of something, with what the pack brings.
  const all = what => [...numbers].filter(([id, n]) => id < 778 && n[what].count === n[what].of).map(([id]) => id)
  assert.deepEqual({ blocks: all('blocks'), mobs: all('mobs'), sounds: all('sounds') }, { blocks: [477, 480, 485, 490, 498, 573, 575, 578, 735, 736, 751, 753, 754, 755, 756, 757, 758, 759, 760, 761, 762, 763, 764, 765, 766, 767, 768, 769, 770, 771, 772, 773, 774, 775, 776, 777], mobs: [762, 763, 764, 765, 766, 767, 768, 769, 770, 771, 772, 773, 774, 775, 776, 777], sounds: [759, 760, 761, 762, 763, 764, 765, 766, 767, 768, 769, 770, 771, 772, 773, 774, 775, 776, 777] })
})

test('a mob a game has by its name counts once, though the pack shows it as it looks today', () => {
  const pack = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools/textures/made.json'), 'utf8')).packs.find(p => p.protocols.includes(765))
  const itself = Number(rowsOf(fs.readFileSync(path.join(repoRoot(), 'docs/ENTITIES.md'), 'utf8'), ['Client', 'Itself']).find(r => r.Client === '1.20.3 to 1.20.4').Itself)
  assert.ok(pack.mobs.includes('wind_charge'))
  assert.equal(numbers.get(765).mobs.count, itself + pack.mobs.length - 1 + asAnother(765).length)
})

test('a marker, which no server tells anybody of, counts once on every version', () => {
  const { untold, packs } = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools/textures/made.json'), 'utf8'))
  assert.deepEqual(untold, ['marker'])
  const itself = Object.fromEntries(rowsOf(fs.readFileSync(path.join(repoRoot(), 'docs/ENTITIES.md'), 'utf8'), ['Client', 'Itself']).map(r => [r.Client, Number(r.Itself)]))
  assert.equal(numbers.get(47).mobs.count, itself['1.8 to 1.8.9'] + 1)
  // 1.17 is the first that has it by its name.
  const brought = packs.find(p => p.protocols.includes(755)).mobs.length + asAnother(755).length
  assert.ok(numbers.get(755).mobs.count <= itself[Object.keys(itself).find(row => row.startsWith('1.17'))] + brought)
})

test('1.8 is counted without the pack, and once more with it', () => {
  const twice = [...numbers].filter(([, n]) => n.withPack)
  assert.deepEqual(twice.map(([id]) => id), [47])
  const [[, { withPack, ...joins }]] = twice
  const alone = Number(rowsOf(fs.readFileSync(path.join(repoRoot(), 'docs/SOUNDS.md'), 'utf8'), ['Client', 'The same recordings']).find(r => r.Client === '1.8 to 1.8.9')['The same recordings'])
  assert.equal(joins.sounds.count, alone)
  assert.ok(withPack.sounds.count > alone)
  assert.ok(withPack.blocks.count > joins.blocks.count)
  assert.equal(withPack.use.blocks.of - withPack.use.blocks.count, actsOtherwise(47, true).size)
  assert.deepEqual(Object.keys(withPack), Object.keys(joins))
})

test('a share is rounded down and never gets a better colour than its number', () => {
  const of = count => ({ count, of: 1000 })
  assert.equal(percent(of(999)), 99)
  assert.deepEqual([1000, 900, 899, 750, 749, 500, 499, 0].map(n => colourOf(of(n))[0]), ['green', 'green', 'yellow', 'yellow', 'orange', 'orange', 'red', 'red'])
  assert.equal(share(null), 'not counted')
  assert.equal(share(of(899)), '🟨 89 %')
  assert.equal(lowest([of(900), of(500), of(700)]).count, 500)
  assert.equal(lowest([of(900), null]), null)
})

test('versions and tables of the other pages are read whole or not at all', () => {
  assert.deepEqual(protocolsOf('1.9 to 1.9.4'), [107, 108, 109, 110])
  assert.deepEqual(protocolsOf('1.16.5'), [754])
  assert.throws(() => protocolsOf('1.9 to 1.8'), /No such versions/)
  assert.throws(() => protocolsOf('1.7.10'), /No such versions/)
  const text = '# Page\n\n| A | B |\n|---|---|\n| 1 | x |\n\n| Client | Itself |\n|---|---:|\n| 1.8 | 71 |\n| 1.9 | 82 |\n\nEnd'
  assert.deepEqual(rowsOf(text, ['Client', 'Itself']), [{ Client: '1.8', Itself: '71' }, { Client: '1.9', Itself: '82' }])
  assert.throws(() => rowsOf(text, ['Client', 'Stand-in']), /No table with/)
})

test('what differs is told in the row of the newest version it goes for', () => {
  const facts = whatDiffers([
    { up_to: '26.3', from: '1.21.5', what: 'a is so', how: 'measured' },
    { up_to: '1.21.1', what: 'b is so', how: 'read in code' },
    { up_to: '1.21.1', readme: 'That is for the READMEs.' }
  ])
  assert.equal(facts.length, 2)
  assert.equal(wordsFor(facts, ['26.3']), 'a is so (1.21.5 to 26.3)')
  assert.equal(wordsFor(facts, ['1.21', '1.21.1']), 'b is so')
  assert.equal(wordsFor(facts, ['1.21', '1.21.1', '1.21.2', '1.21.3']), 'b is so (up to 1.21.1)')
  assert.equal(wordsFor(facts, ['1.8']), '')
  assert.equal(wordsFor(facts, ['1.21.1', '26.3']), 'a is so (1.21.5 to 26.3). B is so (up to 1.21.1)')
  const wrong = change => () => whatDiffers([{ up_to: '1.21.1', what: 'b is so', how: 'measured', ...change }])
  assert.throws(wrong({ up_to: '1.21.99' }), /no version/)
  assert.throws(wrong({ from: '26.3' }), /newer than/)
  assert.throws(wrong({ how: 'heard' }), /what-differs/)
  assert.throws(wrong({ what: 'A sentence.' }), /part of a sentence/)
  assert.throws(wrong({ sure: 'yes' }), /what-differs/)
  assert.throws(() => whatDiffers([...facts].reverse().map(f => ({ up_to: f.last, what: f.what, how: f.how }))), /newest versions go first/)
})

test('the short table says all that goes for a row, in whole sentences', () => {
  const short = inShort([
    { up_to: '26.3', what: 'that is for the page', how: 'measured' },
    { up_to: '26.3', from: '1.9', readme: 'A is so.' },
    { up_to: '1.21.10', from: '1.21.2', readme: 'B is so.' },
    { up_to: '1.8.9', readme: 'C is so.', pack: 'off' },
    { up_to: '1.8.9', readme: 'D is so.', pack: 'on' }
  ])
  assert.equal(sentencesFor(short, ['26.4', '26.4.1']), '')
  assert.equal(sentencesFor(short, ['1.21.9', '1.21.10', '1.21.11']), 'B is so (1.21.10 and older). A is so.')
  assert.equal(sentencesFor(short, ['1.21.1', '1.21.2', '1.21.3']), 'B is so (1.21.2 and newer). A is so.')
  assert.equal(sentencesFor(short, ['1.20', '1.20.1']), 'A is so.')
  assert.equal(sentencesFor(short, ['1.8', '1.8.9'], 'off'), 'C is so.')
  assert.equal(sentencesFor(short, ['1.8', '1.8.9'], 'on'), 'D is so.')
  const wrong = change => () => inShort([{ up_to: '1.21.1', readme: 'B is so.', ...change }])
  assert.throws(wrong({ readme: 'b is so' }), /as a sentence/)
  assert.throws(wrong({ from: '26.3' }), /newer than/)
  assert.throws(wrong({ how: 'measured' }), /what-differs/)
  assert.throws(wrong({ pack: 'yes' }), /what-differs/)
})

test('a row says what the bots did, and nothing passes that did not', () => {
  assert.equal(bots({ join: true, play: true, online: true }), '✅')
  assert.equal(bots({ join: true, play: false }), 'play failed, online login not tried')
  assert.equal(bots(), 'join not tried, play not tried, online login not tried')
  const text = page({ 47: { join: true, play: true, online: true, client: false } }, numbers, whatDiffers(), none, except)
  assert.equal(text.split('## What the columns say')[0].split('\n').filter(l => /^\| [\d.]+( to [\d.]+)? \| \d+ \|/.test(l)).length, PROTOCOLS.length)
  assert.match(text, /\| 1\.8 to 1\.8\.9 \| 47 \| ✅ \| failed \|/)
  assert.match(text, /\| 1\.8 to 1\.8\.9 with the pack turned on \| 47 \| ✅ \| failed \|/)
  assert.match(text, /\| 1\.12\.2 \| 340 \| join not tried, play not tried, online login not tried \| not played \|/)
})

test('a family has the numbers of its lowest version, and passes only when every version did', () => {
  const passed = Object.fromEntries(PROTOCOLS.map(id => [id, { join: true, play: true, online: true, client: 'yes' }]))
  const short = inShort([
    { up_to: '26.3', from: '1.9', readme: 'A is so.' },
    { up_to: '1.16.5', readme: 'C is so.' }
  ])
  const rows = familyRows(passed, numbers, short)
  assert.equal(rows.length, 12)
  const row = name => rows.find(r => r.name === name)
  for (const r of rows) {
    assert.ok(r.plays)
    for (const what of ['blocks', 'items', 'mobs', 'sounds']) for (const id of r.ids) assert.ok(percent(r[what]) <= percent((r.withPack ? numbers.get(id).withPack : numbers.get(id))[what]), `${what} on ${id}`)
  }
  const [joins, turnedOn] = rows.slice(-2)
  assert.deepEqual([joins.name, turnedOn.name], ['1.8 to 1.8.9', '1.8 to 1.8.9 with the pack turned on'])
  assert.equal(joins.sounds, numbers.get(47).sounds)
  assert.equal(turnedOn.sounds, numbers.get(47).withPack.sounds)
  assert.equal(row('26.4 to 26.4.1').use.count, row('26.4 to 26.4.1').use.of)
  const line = name => shortTable(rows, none).split('\n').find(l => l.startsWith(`| ${name} |`))
  assert.match(line('26.4 to 26.4.1'), /\| Nothing \|$/)
  assert.match(shortTable(rows.map(r => ({ ...r, words: '' })), none), /\| 26\.1 to 26\.3 \| .*\| None listed here \|/)
  assert.match(line('26.1 to 26.3'), /\| A is so\. \|$/)
  assert.match(line('1.14 to 1.16.5'), /\| C is so\. A is so\. \|$/)
  assert.match(line('1.8 to 1.8.9'), /\| C is so\. \|$/)
  assert.equal(familyRows({ ...passed, 47: { ...passed[47], client: false } }, numbers, short).at(-1).plays, false)
  assert.equal(familyRows({ ...passed, 47: { ...passed[47], play: false } }, numbers, short).at(-1).plays, false)
})

test('the picture has a number and a bar for every field, and says in words what it shows', () => {
  const rows = familyRows({}, numbers, inShort())
  const svg = chart(rows, 51, 52)
  assert.match(svg, /51 of 52 protocols join and play/)
  assert.match(chart(rows, 52, 52), /Every version from 1\.8 to 26\.4\.1 joins and plays/)
  assert.equal(svg.match(/<title>\d+ %<\/title>/g).length, rows.length * 5)
  const said = svg.match(/<desc id="description">([^<]+)</)[1]
  for (const { name } of rows) assert.ok(said.includes(`${name}: blocks `), name)
  const uncounted = chart(rows.map((r, i) => i ? r : { ...r, sounds: null }), 51, 52)
  assert.equal(uncounted.match(/<title>\?<\/title>/g).length, 1)
  assert.match(uncounted, /sounds not counted, use \d+ %/)
  // Nothing is drawn past the right edge.
  for (const [, x, w] of svg.matchAll(/d="M([\d.]+) [\d.]+h([\d.]+)v/g)) assert.ok(Number(x) + Number(w) <= 880)
})

test('the short table takes only the place between its two marks', () => {
  const [start, end] = ['<!-- The table of versions is made by tests/harness/bin/compatibility.js. Do not edit it by hand. -->', '<!-- End of the table of versions. -->']
  const text = `Before\n\n${start}\n\nold\n\n${end}\n\nAfter\n`
  const made = withTable(text, 'new')
  assert.equal(made, text.replace('old', 'new'))
  assert.equal(withTable(made, 'new'), made)
  assert.throws(() => withTable('Before\n', 'new'), /two marks/)
  assert.throws(() => withTable(`${end}\n${start}`, 'new'), /two marks/)
})

test('how blocks act is told from the shapes of both games', () => {
  const on = (id, name) => acts.get(id).get(name)
  assert.deepEqual(on(47, 'lantern'), ['open', 'outline']) // a torch, which the engine keeps until the button has been down long enough
  assert.ok(on(754, 'candle').includes('touch')) // the server is through in three ticks
  assert.ok(!on(754, 'poppy')?.includes('touch')) // it breaks at one click everywhere
  assert.equal(on(498, 'lantern'), undefined) // 1.14's own
  assert.deepEqual(on(340, 'cobblestone_wall'), ['outline'])
  for (const id of PROTOCOLS.filter(p => p >= 107 && p < 393)) {
    assert.equal(on(id, 'moving_piston'), undefined)
    const walls = [...acts.get(id).keys()].filter(name => name.endsWith('_wall'))
    assert.equal(walls.length, 37)
    for (const name of walls) {
      assert.equal(except.get(id).blocks.get(name).outline, 1)
      assert.ok(!except.get(id).gone.includes(name))
    }
    assert.ok(!except.get(id).blocks.has('honey_block'))
  }
  for (const gate of ['oak_fence_gate', 'poplar_fence_gate']) assert.deepEqual([47, 110, 210, 316, 340, 404].map(id => on(id, gate)), [['outline'], undefined, undefined, undefined, undefined, undefined]) // 1.9 lowers one between walls by itself
  assert.equal(on(754, 'infested_stone'), undefined) // sent as plain stone, engine/textures/alike.calx
  assert.deepEqual([47, 340, 578, 735].map(id => goesAs(id, 'iron_chain', false)), ['nether_brick_fence', 'iron_bars', 'iron_bars', 'iron_chain']) // from there too
  assert.deepEqual([340, 578, 735].map(id => goesAs(id, 'iron_chain')), ['brown_stained_glass_pane', 'brown_stained_glass_pane', 'iron_chain']) // the pane is under the pack's (`ALONE` and `lentOld` in tools/textures/under.js)
  for (const [id, found] of acts) for (const name of ['stone', 'oak_planks', 'air']) assert.ok(!found.has(name), `${name} on ${id}`)
  assert.equal(on(754, 'dragon_head'), undefined) // half a pixel off
  assert.ok(!on(754, 'light')?.includes('touch')) // it goes as air, which nobody can click
  const text = blocksPage(acts, none)
  assert.match(text, /\| 1\.8 to 1\.13\.2 \| .*`lantern`/)
  assert.doesNotMatch(text, /undefined|NaN/)
})

test('a different right click counts in both directions, even where both blocks are full cubes', () => {
  const differs = (id, name) => acts.get(id).get(name)?.includes('click') ?? false
  assert.ok(differs(404, 'cherry_planks')) // A note block takes the click.
  assert.ok(differs(340, 'fletching_table')) // A crafting table takes it.
  assert.ok(differs(340, 'stonecutter')) // The slab passes it on.
  assert.ok(differs(404, 'lectern')) // The real one with a book takes it.
  assert.ok(!differs(404, 'barrel')) // Its stand-in and the barrel both take it.
  assert.ok(!differs(769, 'copper_chest'))
  for (const id of [477, 480, 485, 490, 498, 573, 575, 578]) assert.ok(differs(id, 'smithing_table'))
  assert.ok(!differs(735, 'smithing_table'))
  assert.ok(![...acts.get(47).values()].some(what => what.includes('click')))
  const byClick = (id, name) => {
    assert.ok(differs(id, name), `${name} on ${id}`)
    const { blocks, gone } = except.get(id)
    assert.ok(blocks.get(name)?.click && !gone.includes(name), `${name} on ${id}`)
  }
  for (const id of [107, 210]) {
    for (const name of ['oak_fence', 'iron_door', 'iron_trapdoor', 'cake', 'flower_pot', 'potted_poppy']) byClick(id, name)
    assert.equal(except.get(id).blocks.get('iron_door').unfit.get('ladder'), 'is climbed')
    assert.equal(except.get(id).blocks.get('oak_fence').unfit.get('end_rod'), 'breaks at one click')
    assert.ok(nearerOnes(id, 'cocoa').nearer.has('skeleton_wall_skull'))
  }
  for (const id of [315, 340]) {
    for (const name of ['flower_pot', 'redstone_wire']) byClick(id, name)
    assert.ok(differs(id, 'potted_bamboo') && !except.get(id).blocks.has('potted_bamboo'))
    for (const name of ['potted_poppy', 'iron_door', 'iron_trapdoor', 'cake', 'oak_fence']) assert.ok(!differs(id, name))
  }
  for (const id of [477, 480, 485, 490, 498]) {
    assert.ok(differs(id, 'lectern') && !except.get(id).blocks.has('lectern'))
    if (id === 477) assert.ok(!differs(id, 'bell'))
    else byClick(id, 'bell')
  }
  for (const id of [573, 575, 578]) {
    assert.ok(!differs(id, 'lectern'))
    assert.ok(differs(id, 'redstone_ore') && !except.get(id).blocks.has('redstone_ore'))
  }
  for (const id of [757, 758, 762, 763, 764]) byClick(id, 'decorated_pot')
  assert.ok(!differs(765, 'decorated_pot'))
})

test('there are enough ordinary full blocks even if each newer one needs a separate state under its display', () => {
  // Count only one state of each material. Do not assume a block has to be absent from the world to lend its state.
  const plain = /(?:^|_)(?:log|wood|planks|wool|concrete|terracotta|bricks|sandstone|stone|ore|glass|prismarine|basalt|obsidian|granite|diorite|andesite|cobblestone|quartz_block|coal_block|gold_block|diamond_block|iron_block|emerald_block|lapis_block|purpur_block)$/
  const cube = boxes => boxes.length === 1 && boxes[0].every((n, i) => n === (i < 3 ? 0 : 16))
  const full = s => s && cube(s.hit) && cube(s.aim)
  const server = shapesOf(779)
  for (const [id, found] of [...acts, [47, actsOtherwise(47, true)]]) {
    const needs = [...found].filter(([name, what]) => {
      const block = blocks.get(name)
      return what.includes('click') && server.slice(block.minStateId, block.maxStateId + 1).some(full)
    })
    if (!needs.length) continue
    const up = above(id)
    const room = new Set()
    for (const [state, shape] of shapesOf(id).entries()) {
      if (!full(shape)) continue
      const [name] = stateOf(up[state])
      if (plain.test(name) && !/^infested_|redstone_ore$/.test(name)) room.add(name)
    }
    assert.ok(room.size >= needs.length, `${id} has ${room.size} plain blocks for ${needs.length} different clicks`)
  }
})

test('nothing goes as a cactus up to 1.17.1, whose game takes items that touch one out of sight', () => {
  const old = [107, 340, 393, 404, 477, 498, 573, 578, 735, 754, 755, 756]
  assert.deepEqual(old.flatMap(id => goingAs(id, 'cactus')), [])
  assert.deepEqual([47, 340, 404, 498, 578, 754, 756].flatMap(id => goingAs(id, 'cactus', false)), [])
  assert.ok(goingAs(757, 'cactus').includes('heavy_core')) // from 1.18 on the items stay
})

test('what can\'t act as in 26.4.1 is told from the forms the older game has', () => {
  // Red here is good news: a new version of the game, or another way to give a block its form, makes one of these possible. Then mend the block, and the list.
  assert.deepEqual(formless(777), ['icicle'])
  for (const id of [773, 774, 775, 776]) assert.deepEqual(formless(id).sort(), ['icicle', 'shelf_mushroom', 'straw_bed'], `protocol ${id}`)
  // Nothing in the list acts the same, or the count or the list is wrong.
  for (const id of [772, 754, 340]) for (const name of formless(id)) assert.ok(acts.get(id).has(name), `${name} on ${id}`)
  // Two more have their form on one block alone, each state of which a world is full of, and which would show under theirs.
  const only = (id, name) => new Set(formsFor(id, name).flat().map(state => stateOf(above(id)[state])[0]))
  for (const id of [772, 773, 774, 775, 776, 777]) assert.deepEqual([...only(id, 'ice_crystal')], ['amethyst_cluster'])
  for (const id of [772, 773, 774, 775, 776]) assert.deepEqual([...only(id, 'red_shrub')], ['bush'])
  const text = blocksPage(acts, none)
  assert.match(text, /\| 1\.8 to 26\.3 \| `icicle` \|/)
})

test('what matches on a block players meet, one drawn by code or one that acts by itself on 1.19.4 to 1.21.8', () => {
  // These can take a display on both the real block and the newer one.
  const met = ['dandelion', 'torchflower', 'poppy', 'blue_orchid', 'allium', 'azure_bluet', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'oxeye_daisy', 'cornflower', 'wither_rose', 'lily_of_the_valley',
    'brown_mushroom', 'red_mushroom', 'bush', 'pink_petals', 'wheat', 'carrots', 'potatoes', 'sunflower', 'lilac', 'rose_bush', 'peony', 'tall_grass', 'large_fern', 'pitcher_plant', 'frogspawn', 'resin_clump', 'pale_hanging_moss', 'amethyst_cluster']
  // The game draws these by code, so what lies over one shows no cracks.
  const byCode = ['skeleton_skull', 'wither_skeleton_skull', 'zombie_head', 'player_head', 'creeper_head', 'dragon_head']
  // And the older game does more with these by itself: it climbs them, is slowed or burnt by them, swims in them or draws a hole in the world.
  const does = ['cave_vines', 'cave_vines_plant', 'weeping_vines_plant', 'sweet_berry_bush', 'fire', 'soul_fire', 'kelp_plant', 'end_gateway']
  for (const id of PROTOCOLS.filter(id => id >= 762 && id <= 772)) {
    for (const [name, what] of acts.get(id)) {
      if (none.get(id).has(name) || what.every(w => w === 'click')) continue
      const lent = new Set(formsFor(id, name).flat().map(state => stateOf(above(id)[state])[0]).filter(its => its !== name && !(blocks.get(name).hardness === 0 && blocks.get(its).hardness > 0)))
      assert.deepEqual([...lent].filter(its => ![...met, ...byCode, ...does].includes(its)), [], `${name} on ${id}`)
    }
  }
})

const STATUES = [...blocks.keys()].filter(name => name.endsWith('copper_golem_statue'))

test('only what a game can\'t have leaves its count, and what it can have a part of counts by that', () => {
  const on = id => {
    const { blocks, gone } = except.get(id)
    return { gone: [...gone].sort(), part: [...blocks.keys()].filter(name => !gone.includes(name)).sort() }
  }
  // Red here is as in the test above: look what changed, and if one of these is nearer now, this list and the pages get shorter by it.
  const same = (ids, gone, part) => { for (const id of ids) assert.deepEqual(on(id), { gone: gone.toSorted(), part: part.toSorted() }, `protocol ${id}`) }
  same([770, 771, 772, 773, 774, 775, 776, 777], [], [])
  const plants = ['cactus_flower', 'short_dry_grass']
  same([768, 769], [], plants)
  const grass = [...plants, 'tall_dry_grass', 'pale_hanging_moss']
  same([765, 766, 767], [], grass)
  same([762, 763, 764], [], [...grass, 'decorated_pot'])
  // Before 1.19.4 more is out than is worth naming here, so these are the ones that are missing, with how many are out whole and by a part.
  const left = (ids, whole, some, missing) => {
    for (const id of ids) {
      const { gone, part } = on(id)
      const clicks = [...acts.get(id)].filter(([name, what]) => what.includes('click') && !except.get(id).blocks.has(name)).map(([name]) => name)
      assert.deepEqual({ gone: gone.length, part: part.length, missing: [...acts.get(id).keys()].filter(name => !except.get(id).blocks.has(name)).sort() }, { gone: whole, part: some, missing: [...new Set([...missing, ...clicks])].sort() }, `protocol ${id}`)
    }
  }
  const matching = pattern => [...blocks.keys()].filter(name => pattern.test(name))
  const always = ['leaf_litter', 'bush', 'wildflowers', 'shelf_mushroom', 'pink_petals', 'firefly_bush', 'torchflower', 'torchflower_crop',
    'pitcher_crop', 'icicle', 'closed_eyeblossom', 'red_shrub', 'ice_crystal', 'pale_moss_carpet', 'cactus_flower', 'straw_bed', ...STATUES,
    'golden_dandelion', 'resin_clump', 'pitcher_plant', 'dried_ghast', 'open_eyeblossom', 'sniffer_egg']
  // Neither chest nor cactus is as tall as a pot. Only the chest lets water in.
  left([761], 0, 3, [...always, 'decorated_pot', 'heavy_core'])
  const signs = [...always, ...matching(/_hanging_sign$/), 'piglin_head']
  left([759, 760], 1, 3, [...signs, 'decorated_pot', 'heavy_core'])
  const crops = [...signs, 'mud', 'nether_wart', 'mangrove_propagule', 'potatoes', 'carrots', 'sculk_vein', 'sculk_shrieker', 'frogspawn']
  left([757, 758], 1, 4, [...crops, 'heavy_core'])
  left([755, 756], 1, 3, [...crops, 'hanging_roots', 'decorated_pot'])
  const nether = ['sulfur_spike', ...crops.filter(name => !name.endsWith('_hanging_sign')), 'decorated_pot', 'powder_snow', 'azalea', 'cave_vines', 'flowering_azalea', 'big_dripleaf', 'big_dripleaf_stem',
    'small_dripleaf', 'cave_vines_plant', 'pointed_dripstone', 'glow_lichen', 'amethyst_cluster', 'large_amethyst_bud', 'medium_amethyst_bud',
    'small_amethyst_bud', ...matching(/^(.*_)?candle$/)]
  left([751, 753, 754], 31, 19, [...nether, 'moss_carpet'])
  const chains = [...nether, 'chorus_plant', ...matching(/_chain$/)]
  left([735, 736], 31, 19, [...chains, 'moss_carpet'])
  const vines = [...chains, 'warped_fungus', 'crimson_fungus', 'twisting_vines', 'pale_oak_sapling', 'weeping_vines', 'twisting_vines_plant',
    'weeping_vines_plant', 'crimson_roots', 'vine', 'nether_sprouts', 'warped_roots']
  left([573, 575, 578], 31, 59, [...vines, 'moss_carpet'])
  left([477], 31, 59, [...vines, 'moss_carpet', 'honey_block'])
  left([480, 485, 490, 498], 31, 60, [...vines, 'moss_carpet', 'honey_block'])
  const sea = [...matching(/_wall_hanging_sign$/), ...vines.filter(name => !['carrots', 'potatoes', 'nether_wart', 'vine', 'chorus_plant', 'mud', 'azalea', 'flowering_azalea'].includes(name)), 'honey_block', 'bamboo', 'sweet_berry_bush', 'lily_of_the_valley', 'cornflower', 'wither_rose', 'short_dry_grass',
    'hanging_roots', 'bell', 'grindstone', 'lectern', 'stonecutter', 'bamboo_sapling', ...matching(/^(soul_)?lantern$|copper_lantern$/)]
  left([401, 404], 43, 57, sea)
  const coral = [...sea, ...matching(/^dead_.*_coral$/)]
  left([393], 43, 57, coral)
  const absent = ['warped_roots', 'pale_oak_sapling', 'big_dripleaf_stem', 'small_dripleaf', 'cactus_flower', 'hanging_roots', 'piglin_head']
  const old = ['azalea', 'flowering_azalea', ...coral.filter(name => !/(_chain|vine|_vines|_vines_plant)$/.test(name) && !absent.includes(name)),
    'seagrass', 'melon_stem', 'pumpkin_stem', 'attached_pumpkin_stem', 'attached_melon_stem', 'tall_seagrass', 'sea_pickle', 'kelp', 'soul_fire',
    'kelp_plant', 'pale_hanging_moss', 'hopper', 'heavy_core', 'turtle_egg', 'brain_coral', 'bubble_coral', 'fire_coral', 'horn_coral',
    ...matching(/_button$|_coral_fan$/).filter(name => !['stone_button', 'oak_button'].includes(name))]
  left([315, 316, 335, 338, 340], 46, 89, [...old, 'conduit'])
  const before = [...old, 'poppy', 'dandelion', 'blue_orchid', 'cocoa', 'azure_bluet', 'allium', 'pink_tulip', 'red_tulip', 'orange_tulip', 'white_tulip', 'oxeye_daisy', 'farmland']
  assert.deepEqual(acts.get(210).get('farmland'), ['form']) // 1.10, fixed in 1.10.1
  left([210], 47, 145, before)
  left([107, 108, 109, 110], 47, 145, [...before, 'soul_soil', 'muddy_mangrove_roots', 'structure_void', 'bamboo_mosaic', 'bamboo_mosaic_slab', 'warped_planks', 'warped_slab'])
  for (const [id, { blocks: some, gone }] of except) {
    if (id < SINCE) assert.equal(some.size, 0, `protocol ${id}`)
    // No block of that game has the form of any of them, which another program says too, or it is said which.
    for (const [name, { nearer, unfit, click }] of some) assert.ok(none.get(id).has(name) || click || nearer.size || unfit.size || (id < 393 && name.endsWith('_wall')), `${name} on ${id}`)
    // What acts otherwise is out of the count, right in all that can be, or missing, and nothing is two of these.
    if (id >= 778) continue
    const { count, of } = numbers.get(id).use.blocks
    assert.equal(of, blocks.size - gone.length)
    assert.equal(of - count, acts.get(id).size - some.size, `protocol ${id}`)
  }
})

test('only items that no item of their game does the work of leave its count', () => {
  const on = id => {
    const { left, gone, part } = except.get(id).items
    return { gone: gone.toSorted(), part: part.toSorted(), missing: [...left.keys()].filter(name => !gone.includes(name) && !part.includes(name)).sort() }
  }
  // Red here is as above: if one of these can be used now, this list and the pages get shorter by it.
  const same = (ids, gone, part, missing) => { for (const id of ids) assert.deepEqual(on(id), { gone, part, missing }, `protocol ${id}`) }
  same([770, 771, 772, 773, 774, 775, 776, 777], [], [], [])
  same([769], ['leaf_litter', 'wildflowers'], [], [])
  same([766, 767, 768], ['leaf_litter', 'resin_clump', 'wildflowers'], [], [])
  const flowers = ['leaf_litter', 'resin_clump', 'wildflowers']
  same([762, 763, 764, 765], flowers, ['ominous_bottle', 'straw_bed'], [])
  // A shield is held up like a brush.
  const down = (ids, gone, part, missing) => same(ids, [...flowers, 'pink_petals', ...gone].sort(), ['ominous_bottle', 'straw_bed', ...part].sort(), ['brush', ...missing].sort())
  down([761], [], [], [])
  down([759, 760], [], [], ['shelf_mushroom'])
  down([755, 756, 757, 758], ['frogspawn', 'sculk_vein'], [], ['shelf_mushroom'])
  const seventeen = what => Object.keys(FACTS).filter(name => name === what || name.endsWith(`_${what}`))
  const caves = ['shelf_mushroom', 'amethyst_cluster', 'large_amethyst_bud', 'medium_amethyst_bud', 'small_amethyst_bud', 'big_dripleaf', 'small_dripleaf', 'glow_berries', 'light',
    'ice_crystal', ...seventeen('candle')]
  down([735, 736, 751, 753, 754], ['frogspawn', 'sculk_vein', 'glow_lichen'], [], caves)
  // Below 1.16 no vine is to spare for what is put down once, though other blocks are.
  const plants = ['cactus_flower', 'firefly_bush', 'pale_hanging_moss', 'short_dry_grass', 'tall_dry_grass', 'spore_blossom', 'hanging_roots', 'icicle', 'pointed_dripstone', 'sulfur_spike']
  const hot = [...caves, ...plants, 'crimson_roots', 'nether_sprouts', 'twisting_vines', 'warped_fungus', 'warped_roots', 'weeping_vines']
  down([573, 575, 578], ['frogspawn', 'sculk_vein', 'glow_lichen'], [], hot)
  down([477, 480, 485, 490, 498], ['frogspawn', 'sculk_vein', 'glow_lichen'], ['honey_bottle'], hot)
  for (const [ids, parts, lacks] of [
    [[401, 404], 84, 209], [[393], 84, 214], [[335, 338, 340], 88, 254], [[316], 88, 256],
    [[315], 89, 256], [[210], 90, 286], [[107, 108, 109, 110], 90, 288]
  ]) for (const id of ids) {
    const { gone, part, missing } = on(id)
    const { left } = except.get(id).items
    assert.deepEqual([gone.length, part.length, missing.length], [0, parts, lacks], `protocol ${id}`)
    assert.deepEqual(part, [...left].filter(([, what]) => what.join() === 'stack').map(([name]) => name).sort())
    for (const name of ['copper_helmet', 'copper_leggings', 'copper_boots', 'netherite_leggings', 'netherite_boots', 'warped_fungus_on_a_stick']) assert.ok(!left.has(name), name)
    for (const name of ['lantern', 'goat_horn', 'oak_hanging_sign', 'iron_spear', 'frogspawn', 'wildflowers']) assert.ok(missing.includes(name))
  }
  for (const [id, { items: { left, gone } }] of except) {
    if (id < SINCE || id >= 778) { assert.equal(left.size, 0, `protocol ${id}`); continue }
    const { count, of } = numbers.get(id).use.items
    assert.equal(of, numbers.get(id).items.of - gone.length)
    assert.equal(of - count, on(id).missing.length, `protocol ${id}`)
  }
})

test('the furnace slots and book controls count, and the hanging signs still lack their boards', () => {
  for (const [id, { windows }] of except) {
    const older = id >= 107 && id <= 404
    const before = id < 315 ? ['shulker_box', 'llama'] : []
    const furnaces = ['blast_furnace', 'smoker']
    assert.deepEqual([...windows.keys()].sort(), older ? ['lectern', ...furnaces, ...before].sort() : [])
    if (!older) continue
    const { blocks, use } = numbers.get(id)
    assert.deepEqual([use.windows.count, use.windows.of], [24, 24])
    assert.equal(blocks.of - blocks.count, 26)
    for (const [name, what] of acts.get(id)) if (what.includes('open') || what.includes('closed')) assert.ok(!except.get(id).blocks.has(name), name)
  }
})

test('a block stays missing as long as its game has one that is nearer and could be used', () => {
  // A skull fits the heavy core. A chest is nearer to a pot that stands in water, where a cactus would leave a hole.
  assert.equal(nearerOnes(754, 'decorated_pot').unfit.get('dragon_egg'), 'scatters sparks at each click')
  const pot = nearerOnes(761, 'decorated_pot')
  assert.equal(pot.unfit.get('cactus'), 'has no water around it')
  assert.equal(pot.nearer.get('chest'), false)
  assert.ok(![...nearerOnes(761, 'heavy_core').unfit.values()].includes('has no water around it'))
  assert.deepEqual([...allItCan(761, ['decorated_pot', 'heavy_core']).keys()], [])
  // Nobody bumps into what a shelf mushroom goes as without the pack, and they would into a real one. No block has its form, but one that stops a player is nearer, as with it.
  assert.ok(none.get(776).has('shelf_mushroom'))
  assert.deepEqual([true, false].map(pack => allItCan(776, ['shelf_mushroom'], pack).size), [0, 0])
  assert.deepEqual(['body', 'outline', 'both', 'of'].map(k => nearerOnes(763, 'pink_petals')[k]), [0, 8, 0, 16])
})

test('a display can give both blocks their look unless it would erase a mob too', () => {
  const nearer = (id, name) => Object.fromEntries(nearerOnes(id, name).nearer)
  assert.equal(nearer(777, 'ice_crystal').amethyst_cluster, false)
  assert.equal(nearer(777, 'icicle').chorus_plant, false)
  assert.equal(nearer(776, 'red_shrub').bush, false)
  assert.equal(nearerOnes(777, 'ice_crystal').unfit.get('piglin_head'), 'shares its picture with a mob')
  assert.equal(nearerOnes(777, 'icicle').unfit.get('copper_golem_statue'), 'shares its picture with a mob')
  assert.equal(allItCan(777, ['ice_crystal', 'icicle']).size, 0)
  // A rod that was struck looks like one that wasn't, but for a moment. A skull with a signal looks like one without, and there is none with it before 1.20.2: a heavy core lies over that one from there on, and over a real one on 1.19.4 to 1.20.1.
  assert.deepEqual([nearer(760, 'shelf_mushroom').lightning_rod, nearer(761, 'heavy_core').skeleton_skull], [true, false])
  assert.deepEqual([765, 762, 761].map(id => acts.get(id).has('heavy_core')), [false, false, true])
  // Snow is as low as a straw bed's foot, but a click on it is no click on a bed.
  for (const id of [764, 776]) assert.equal(nearerOnes(id, 'straw_bed').unfit.get('snow'), 'leaves a click to what the player holds')
  // A sugar cane is as thick as an icicle at its top, and there are sixteen of the same, but it breaks at one click.
  assert.equal(nearerOnes(777, 'icicle').unfit.get('sugar_cane'), 'breaks at one click')
  assert.equal(nearerOnes(769, 'tall_dry_grass').unfit.get('cave_vines'), 'is climbed')
})

test('what lies under a block is judged by the states it is nearer for', () => {
  const under = (id, name, who) => nearerOnes(id, name).where.get(who).map(([state]) => stateOf(state)[1])
  // Pink petals are for two wildflowers and more, and each kind of flower shows beside the other there.
  assert.deepEqual([...new Set(under(769, 'wildflowers', 'pink_petals').map(props => props.flower_amount))], ['2', '3', '4'])
  assert.deepEqual(['body', 'outline', 'of'].map(k => nearerOnes(769, 'wildflowers')[k]), [0, 12, 16])
  assert.equal(allItCan(762, ['pitcher_crop']).size, 0)
  // The upper slab fills the crown. Neither shape has a stem, and no other block comes closer.
  for (const id of [393, 401, 404]) for (const name of ['azalea', 'flowering_azalea']) {
    assert.equal(goesAs(id, name), 'petrified_oak_slab')
    assert.ok(except.get(id).gone.includes(name))
  }
  // Wheat doesn't slow the player down. Neither does the cane these plants go as.
  for (const name of ['powder_snow', 'sweet_berry_bush']) {
    const found = nearerOnes(404, name)
    assert.ok(found.nearer.has('wheat'))
    assert.ok(!found.nearer.has('cobweb'))
  }
  for (const name of ['pointed_dripstone', 'sulfur_spike']) assert.ok(!nearerOnes(754, name).nearer.has('bamboo'))
})

test('for what breaks at one click those are nearer that take about as long as the real one', () => {
  const moss = nearerOnes(767, 'pale_moss_carpet')
  // Flat and with one low side it lies over a moss carpet, which is dug like it. Most clicks on one with more would go past that, and the sugar canes it goes as have no body.
  assert.deepEqual(['bad', 'hasty', 'body', 'of'].map(k => moss[k]), [false, 157, 76, 162])
  // A rail hides under it and doesn't break at one click either, but takes a hand seven times as long. Lichen is dug in twice the time, and shows.
  assert.deepEqual(['rail', 'light_weighted_pressure_plate', 'moss_carpet', 'glow_lichen'].map(name => moss.nearer.get(name)), [undefined, undefined, undefined, false])
  assert.deepEqual([762, 763, 764, 765, 766, 767].map(id => allItCan(id, ['pale_moss_carpet']).size), Array(6).fill(0))
})

test('fire is out of the count where nobody can aim at what burns, and what hangs on no side isn\'t counted', () => {
  // Up to 1.15.2 the crosshair passes fire of every kind. From 1.16 on it doesn't, and fire acts as today.
  for (const id of [477, 578]) assert.deepEqual([...allItCan(id, ['fire', 'soul_fire'])].map(([name, { body, outline, of }]) => [name, body, outline, of]), [['fire', 0, 512, 512], ['soul_fire', 0, 1, 1]])
  assert.deepEqual([735, 754].map(id => acts.get(id).has('fire')), [false, false])
  assert.deepEqual(['vine', 'glow_lichen', 'resin_clump', 'sculk_vein'].map(name => nearerOnes(578, name).of), [31, 126, 126, 126])
})

test('the list says what left the count of each version, and why', () => {
  const text = listOf(except).join('\n')
  const versions = rowsOf(text, ['Version', 'Blocks not counted'])
  for (const [name, parts] of [['1.19.4 to 1.20.2', '5'], ['1.20.3 to 1.20.4', '4']]) {
    const row = versions.find(r => r.Version === name)
    assert.deepEqual([row['Blocks not counted'], row['Blocks counted by a part']], ['0', parts])
    assert.deepEqual([row['Items not counted'], row['Items counted by a part']], ['3', '2'])
  }
  const items = rowsOf(text, ['Items', 'Versions', 'Not counted', 'Why'])
  const early = items.filter(r => r.Versions.startsWith('1.9 to '))
  assert.deepEqual(early.map(r => r.Versions), ['1.9 to 1.13.2', '1.9 to 1.13.2', '1.9 to 1.13.2', '1.9 to 1.12.2', '1.9 to 1.11', '1.9 to 1.10.2'])
  assert.ok(early.every(r => r['Not counted'] === 'How many go in a slot'))
  assert.deepEqual(rowsOf(text, ['Windows', 'Versions', 'Not counted', 'Why']).map(r => [r.Windows, r.Versions]), [
    ['`blast_furnace`, `smoker`', '1.9 to 1.13.2'], ['`lectern`', '1.9 to 1.13.2'],
    ['`shulker_box`', '1.9 to 1.10.2'], ['`llama`', '1.9 to 1.10.2']
  ])
  assert.deepEqual(items.filter(r => !early.includes(r)).map(r => [r.Items, r.Versions, r['Not counted']]), [
    ['`wildflowers`, `leaf_litter`', '1.14 to 1.21.4', 'All of it'],
    ['`resin_clump`', '1.14 to 1.21.3', 'All of it'],
    ['`straw_bed`, `ominous_bottle`', '1.14 to 1.20.4', 'How many go in a slot'],
    ['`pink_petals`', '1.14 to 1.19.3', 'All of it'],
    ['`sculk_vein`', '1.14 to 1.18.2', 'All of it'],
    ['`frogspawn`', '1.14 to 1.18.2', 'All of it'],
    ['`glow_lichen`', '1.14 to 1.16.5', 'All of it'],
    ['`honey_bottle`', '1.14 to 1.14.4', 'How many go in a slot']
  ])
  // Each name is there with a reason, and for just the versions it goes for.
  const rows = rowsOf(text, ['Blocks', 'Versions', 'Not counted', 'Why'])
  assert.ok(rows.length >= 5)
  for (const r of rows) {
    const whole = ['Both shapes', 'Both shapes. Its right click'].includes(r['Not counted'])
    assert.equal(/ counts?\.$/.test(r.Why), !whole, r.Blocks)
  }
  assert.ok(!rows.some(r => /shelf` \(13\)/.test(r.Blocks)))
  assert.ok(!rows.some(r => /pink_petals/.test(r.Blocks)))
  assert.doesNotMatch(text, /undefined|NaN/)
})

test('a display counts among the mobs once all is shown that its game can show, and the list says what isn\'t', () => {
  const gone = [['Its size, in part', 'It has two.']]
  const having = ids => new Map([...except].map(([id, all]) => [id, { ...all, displays: new Map(ids.includes(id) ? [['block_display', gone], ['item_display', gone]] : []) }]))
  const [none, some] = [having([]), having([340, 498])]
  assert.doesNotMatch(listOf(none).join('\n'), /### Displays|but for displays in "Mobs"/)
  const text = listOf(some).join('\n')
  // It goes for versions too of which everything else still counts.
  assert.deepEqual(rowsOf(text, ['Displays', 'Versions', 'Not counted', 'Why']).map(r => Object.values(r)), [['`block_display`, `item_display`', '1.12.2, 1.14.4', 'Its size, in part', 'It has two.']])
  assert.match(text, /but for displays in "Mobs"/)
  const [before, after] = [howMuch(acts, none), howMuch(acts, some)]
  for (const id of [340, 498, 754]) assert.equal(after.get(id).mobs.count - before.get(id).mobs.count, id === 754 ? 0 : 2)
  assert.equal(after.get(340).mobs.of, before.get(340).mobs.of)
})

test('a solid mob, which can be of any size from 1.20.5 on, would give no block its form', () => {
  // It stops a player but can't be dug, so the block under it would need the right outline and a body that is too small.
  const server = shapesOf(779)
  for (const [id, found] of none) {
    if (id < 766) continue
    const theirs = new Set(shapesOf(id).filter(Boolean))
    for (const name of found) {
      const [first, last] = [blocks.get(name).minStateId, blocks.get(name).maxStateId]
      const shapes = [...new Set(server.slice(first, last + 1))]
      assert.ok(shapes.some(ours => ![...theirs].some(its => alike(ours.aim, its.aim) && !outside(its.hit, ours.hit).length)), `${name} on ${id}`)
    }
  }
})

test('how far a version can go is told for neighbours together', () => {
  assert.equal(atMost([{ names: ['1.21.9', '1.21.10'], most: 99 }, { names: ['1.21.8'], most: 99 }, { names: ['1.21.5'], most: 98 }]), '99 % from 1.21.8 to 1.21.10, 98 % on 1.21.5')
  const rows = familyRows({}, numbers, inShort())
  // Those that have been gone through for what their game can't have can be 100 %.
  for (const text of [shortTable(rows, none), page({}, numbers, whatDiffers(), none, except)]) assert.match(text, /1\.8\.9 and older .* at most \d+ % (on|from) [\d.]+/)
})

test('a chain goes as bars with their arms along it, as wet as it is', () => {
  const pairs = sentAs(340)
  assert.equal(pairs.length, 9 * 6)
  for (const [chain, bars] of pairs) {
    const [[name, { axis, waterlogged }], [as, arms]] = [stateOf(chain), stateOf(bars)]
    assert.match(name, /(iron|copper)_chain$/)
    const along = side => String({ x: ['east', 'west'], y: [], z: ['north', 'south'] }[axis].includes(side))
    assert.deepEqual([as, { ...arms }], ['iron_bars', { ...arms, waterlogged, ...Object.fromEntries(['north', 'east', 'south', 'west'].map(side => [side, along(side)])) }])
  }
})

test('dripstone, icicles and sulfur spikes go as the walls nearest to their color from 1.14 on', () => {
  const walls = { icicle: 'diorite_wall', pointed_dripstone: 'granite_wall', sulfur_spike: 'sandstone_wall' }
  for (const name of Object.keys(walls)) assert.deepEqual([404, 498, 754].map(id => goesAs(id, name, false)), ['cobblestone_wall', walls[name], walls[name]])
  // With the pack those near the player lie over a wall that is lent, dry dripstone and spikes over bamboo.
  const lent = { icicle: 'red_nether_brick_wall', pointed_dripstone: 'end_stone_brick_wall', sulfur_spike: 'red_sandstone_wall' }
  for (const name of Object.keys(lent)) assert.deepEqual([404, 498, 754].map(id => goesAs(id, name)), ['mossy_cobblestone_wall', lent[name], lent[name]])
  assert.equal(goesAs(755, 'pointed_dripstone'), 'pointed_dripstone')
  for (const [spike, wall] of sentAs(754).filter(([id]) => stateOf(id)[0] in walls)) {
    const [[name, { waterlogged }], [as, props]] = [stateOf(spike), stateOf(wall)]
    assert.deepEqual([as, { ...props }], [walls[name], { waterlogged, up: 'true', north: 'none', east: 'none', south: 'none', west: 'none' }])
  }
})

test('carrots, potatoes and nether wart keep every height a player aims at on 1.9 to 1.13.2', () => {
  for (const [id, found] of acts) if (id >= 107 && id < 477) {
    for (const name of ['carrots', 'potatoes', 'nether_wart']) assert.ok(!found.has(name), `${name} on ${id}`)
  }
})

test('a block nobody there can aim at is named, and counts as one that acts otherwise', () => {
  assert.ok(outOfReach(340).includes('seagrass'))
  assert.ok(!outOfReach(754).includes('seagrass'))
  for (const [id, found] of acts) for (const name of outOfReach(id)) assert.ok(found.get(name)?.includes('outline'), `${name} on ${id}`)
})

test('every block has a place in the order players meet them in, and a name for what it goes as', () => {
  assert.deepEqual([...known().keys()].sort(), [...blocks.keys()].sort()) // else run node tools/blocks/met.mjs
  assert.deepEqual(mostMet(['candle', 'poppy', 'mud', 'stone']), ['stone', 'mud', 'poppy', 'candle'])
  assert.equal(goesAs(47, 'lantern'), 'torch')
  assert.equal(goesAs(754, 'nether_wart'), 'nether_wart')
})

test('a sentence about a block goes for just the versions the tables say', () => {
  const says = up => whatDiffers([{ up_to: up, what: 'a candle breaks at one click', how: 'measured', while: 'touch candle' }])
  assert.equal(holds(says('1.16.5'), acts).length, 1)
  assert.throws(() => holds(says('1.18.2'), acts), /up to 1\.18\.2, and by the tables it is up to 1\.16\.5/)
  assert.throws(() => holds(whatDiffers([{ up_to: '1.8.9', what: 'stone breaks at one click', how: 'measured', while: 'touch stone' }]), acts), /no version does that/)
})
