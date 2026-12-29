// Which blocks are right by showing nothing. None of the games is here, so the blocks are made up, and what came of the real ones is in made.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { blocks } from './data.js'
import { below } from './mappings.js'
import { FLAT } from './old.js'
import { asUnseen, unseen } from './unseen.js'

const look = (own = {}) => ({ shape: { shape: 'none' }, is: { outline: [] }, wet: false, ...own })
const block = (name, looks = [look()], does = {}) => ({ name, facts: { does }, looks })
const [air, water, flows] = [{ block: 'air', props: {} }, { block: 'water', props: { level: '0' } }, { block: 'water', props: { level: '3' } }]

test('a block has nothing to see without a model, an outline, a mark, something that flies about it or a block entity', () => {
  assert.ok(unseen(block('cave_air')))
  assert.ok(!unseen(block('new_stone', [look(), look({ shape: { shape: 'cube' } })])))
  assert.ok(!unseen(block('structure_void', [look({ is: { outline: [[5, 5, 5, 11, 11, 11]] } })])))
  assert.ok(!unseen(block('light')), 'who holds one sees where the others are')
  assert.ok(!unseen(block('new_smoke', [look()], { animateTick: 'SmokeBlock' })))
  assert.ok(!unseen(block('moving_piston', [look()], { triggerEvent: 'BaseEntityBlock' })))
  assert.ok(unseen(block('bubble_column', [look({ wet: true })], { animateTick: 'BubbleColumnBlock' })), 'the server sends its bubbles')
})

test('it is right as air, or as still water if it is water', () => {
  const [dry, wet] = [block('cave_air'), block('bubble_column', [look({ wet: true })])]
  assert.deepEqual([air, water, undefined].map(state => asUnseen(dry, () => state)), [true, false, false])
  assert.deepEqual([air, water, flows].map(state => asUnseen(wet, () => state)), [false, true, false])
  assert.ok(!asUnseen(block('light'), () => air))
})

test('up to 1.12.2 that is air of another name and a column of bubbles, and newer games have them all', () => {
  const { packs } = JSON.parse(fs.readFileSync(new URL('made.json', import.meta.url), 'utf8'))
  for (const { version, protocols, blocks: its } of packs) assert.deepEqual(its?.unseen, protocols[0] < FLAT ? ['cave_air', 'void_air', 'bubble_column'] : undefined, version)
  for (const id of packs.flatMap(p => p.protocols).filter(id => id < FLAT)) {
    // Air, and water that stands still, by the numbers of these games.
    assert.deepEqual(['cave_air', 'void_air', 'bubble_column'].map(name => below(id)[blocks.get(name).minStateId]), [0, 0, 9 << 4], `${id}`)
  }
})
