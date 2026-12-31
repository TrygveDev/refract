import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { clicksOf } from '../../../tools/textures/clicks.js'
import { load } from '../../../tools/registries/lists.mjs'
import { beyond, looksAtTheClick, usedLike } from '../lib/item-acts.js'
import { itemReport, leftIn } from '../lib/item-report.js'

const { again, spare } = JSON.parse(fs.readFileSync(new URL('../../../tools/blocks/again.json', import.meta.url), 'utf8'))

test('what is put down as an item of an older game at the click is found by the program that says what can\'t be', () => {
  for (const id of [736, 754, 756, 758, 759, 761, 762, 765, 767, 769]) {
    const plants = clicksOf(id)
    assert.equal(new Set(plants.map(c => c.name)).size, plants.length)
    for (const { name, as } of plants) {
      if (load('item').get(id).list.includes(name)) continue
      assert.ok(usedLike(id, name).includes(as), `${name} on ${id}`)
    }
  }
})

test('no block that goes several times in one place has the first two looks of wildflowers, leaf litter or resin to spare', () => {
  assert.deepEqual(['wildflowers', 'leaf_litter', 'resin_clump', 'cactus_flower'].map(looksAtTheClick), [8, 8, 21, 1])
  const most = Math.max(...Object.keys(again).flatMap(name => (spare[name] ?? []).map(([, many]) => many)))
  assert.ok(most < 8, `one has ${most}`)
  for (const id of [762, 765, 767, 768]) assert.deepEqual(['wildflowers', 'leaf_litter', 'resin_clump'].flatMap(item => usedLike(id, item)), [], `protocol ${id}`)
})

test('an item leaves the count only if no item of its game does its work, and counts by its use if only its stack or its bar is off', () => {
  const left = new Map([['wildflowers', ['places']], ['ominous_bottle', ['stack']], ['wolf_armor', ['wear']], ['cactus_flower', ['places']]])
  // A fungus on a stick wears and does nothing by itself, so wolf armor could go as one, and a cactus flower goes as a cactus. Both would be missing.
  assert.deepEqual(beyond(765, left), { part: ['ominous_bottle'], gone: ['wildflowers'] })
  assert.ok(usedLike(765, 'wolf_armor').includes('warped_fungus_on_a_stick'))
  // What isn't only the size of a stack is no part.
  assert.deepEqual(beyond(765, new Map([['ominous_bottle', ['use', 'stack']]])).part, [])
  // From 1.20.5 on a stack says its own size.
  assert.deepEqual(beyond(766, new Map([['ominous_bottle', ['stack']]])), { part: [], gone: [] })
})

test('what is held while the button is down stays missing where a game has a shield, as that is held up too', () => {
  for (const id of [477, 754, 761]) assert.deepEqual(beyond(id, new Map([['brush', ['use']], ['goat_horn', ['use', 'stack']], ['bundle', ['use']]])), { part: [], gone: [] }, `protocol ${id}`)
})

test('wear gives a newer item its own picture, but only a stack limit can leave the count on 1.9 to 1.13.2', () => {
  const left = new Map(['copper_ingot', 'iron_ingot', 'wind_charge', 'honey_bottle', 'straw_bed'].map(name => [name, ['stack']]))
  left.set('lantern', ['places', 'stack'])
  left.set('blue_egg', ['use', 'stack'])
  left.set('brush', ['use', 'wear'])
  for (const id of [107, 108, 109, 110, 210, 315, 316, 335, 338, 340, 393, 401, 404]) {
    const { gone, part } = beyond(id, left)
    assert.deepEqual(gone, [])
    assert.deepEqual(part.sort(), ['copper_ingot', 'honey_bottle', 'straw_bed'])
  }
})

test('the item page names what is used another way with the pack, and it can be read back', () => {
  const fault = (item, name, detail) => ({ class: name, item, variant: 'plain', nr: 0, detail })
  const rows = ['iron_spear', 'wildflowers', 'leaf_litter', 'wolf_armor'].map(item => [item, { native: false, shown: 'stick' }])
  const pack = { rows, faults: [fault('iron_spear', 'use', 'some'), fault('wildflowers', 'places', 'a block as an item'), fault('leaf_litter', 'places', 'a block as an item'), fault('wolf_armor', 'wear', '64 as none'), fault('wolf_armor', 'stack', '1 as 64'), fault('wolf_armor', 'name', 'x')] }
  const reports = [47, 107, 393, 401, 404, 765].map(protocol => ({ protocol, sent: 4, rows, faults: pack.faults, pack, mount: { rows: rows.slice(0, 1), faults: [] } }))
  const page = itemReport(reports, rows.map(([item]) => ({ item, variant: 'plain' })), () => null)
  assert.deepEqual([...leftIn(page)], [107, 393, 401, 404, 765].map(id => [id, new Map([['wildflowers', ['places']], ['leaf_litter', ['places']], ['wolf_armor', ['stack', 'wear']]])]))
  assert.throws(() => leftIn('# Items\n'), /has no/)
})
