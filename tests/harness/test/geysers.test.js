// The numbers `engine/geysers.calx` knows blocks and particles by are those of the registries.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { load } from '../../../tools/registries/lists.mjs'

const constant = (file, name) => {
  const text = fs.readFileSync(new URL(`../../../engine/${file}`, import.meta.url), 'utf8')
  const value = new RegExp(`^(?:pub )?const ${name}: [^=]+= (.+)$`, 'm').exec(text)?.[1]
  assert.ok(value, `${file} has no ${name}`)
  return JSON.parse(value)
}

// How many states a block has, by its properties: `[a;b=0-15;c=x,y]`.
const states = block => (/\[(.*)\]/.exec(block)?.[1].split(';') ?? []).reduce((n, property) => {
  const values = property.split('=')[1]
  if (!values) return n * 2
  const [from, to] = /^(\d+)-(\d+)$/.exec(values)?.slice(1).map(Number) ?? [1, values.split(',').length]
  return n * (to - from + 1)
}, 1)

// The first and the last state of a block in a protocol.
function run (protocol, name) {
  let first = 0
  for (const block of load('block').get(protocol).list) {
    const n = states(block)
    if (block.split('[')[0] === name) return [first, first + n - 1]
    first += n
  }
  assert.fail(`no ${name} in ${protocol}`)
}

test('geysers know their blocks', () => {
  const [dry, last] = run(779, 'potent_sulfur')
  assert.deepEqual([constant('geysers.calx', 'DRY'), constant('geysers.calx', 'ERUPTING'), constant('geysers.calx', 'LAST')], [dry, dry + 3, last])
  assert.deepEqual([constant('geysers.calx', 'WATER'), constant('geysers.calx', 'FLOWING')], run(779, 'water'))
  const [up, down] = run(779, 'bubble_column')
  assert.deepEqual(constant('geysers.calx', 'AIR'), [...['air', 'void_air', 'cave_air'].map(name => run(779, name)[0]), up, down])
})

test('geysers know their particles', () => {
  const particles = load('particle').get(779).list.map(p => p.split(':')[0])
  assert.deepEqual(['CLOUD', 'SPLASH', 'GAS', 'BUBBLES'].map(name => particles[constant('geysers.calx', name)]), ['cloud', 'splash', 'noxious_gas', 'sulfur_bubbles'])
})

test('geysers know what a player steers', () => {
  const entities = load('entity_type').get(779).list.map(e => e.split(':')[0])
  const named = names => names.map(name => entities.indexOf(name)).sort((a, b) => a - b)
  const boats = entities.filter(name => /_(boat|raft)$/.test(name))
  assert.equal(boats.length, 22)
  assert.deepEqual(constant('geysers.calx', 'BOATS'), named(boats))
  const mounts = ['camel', 'camel_husk', 'donkey', 'happy_ghast', 'horse', 'mule', 'nautilus', 'pig', 'skeleton_horse', 'strider', 'zombie_horse', 'zombie_nautilus']
  const text = fs.readFileSync(new URL('../../../engine/geysers.calx', import.meta.url), 'utf8')
  const list = /^const MOUNTS: [^=]+= \[\n([^\]]+)\n\]/m.exec(text)?.[1]
  assert.ok(list, 'geysers.calx has no MOUNTS')
  assert.deepEqual([...list.matchAll(/\((\d+), /g)].map(m => Number(m[1])), named(mounts))
  assert.equal(constant('geysers.calx', 'FLIER'), entities.indexOf('happy_ghast'))
})
