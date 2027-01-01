// The numbers `engine/idle.calx` knows blocks and particles by are those of the registries.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { load } from '../../../tools/registries/lists.mjs'

const text = fs.readFileSync(new URL('../../../engine/idle.calx', import.meta.url), 'utf8')
const constant = name => {
  const value = new RegExp(`^(?:pub )?const ${name}: [^=]+= (.+)$`, 'm').exec(text)?.[1]
  assert.ok(value, `idle.calx has no ${name}`)
  return JSON.parse(value.replaceAll('(', '[').replaceAll(')', ']'))
}

// How many states a block has, by its properties: `[a;b=0-15;c=x,y]`.
const states = block => (/\[(.*)\]/.exec(block)?.[1].split(';') ?? []).reduce((n, property) => {
  const values = property.split('=')[1]
  if (!values) return n * 2
  const [from, to] = /^(\d+)-(\d+)$/.exec(values)?.slice(1).map(Number) ?? [1, values.split(',').length]
  return n * (to - from + 1)
}, 1)

// Every block of 26.4 with its first state and how many it has.
const blocks = new Map()
let next = 0
for (const block of load('block').get(779).list) {
  blocks.set(block.split('[')[0], [next, states(block)])
  next += states(block)
}
const first = name => blocks.get(name)[0]
const count = name => blocks.get(name)[1]
/** Blocks that follow each other, as one run. */
const run = (...names) => {
  names.reduce((end, name) => { assert.equal(first(name), end, `${name} doesn't follow`); return end + count(name) }, first(names[0]))
  return [first(names[0]), names.reduce((n, name) => n + count(name), 0)]
}

test('what is heard by itself is known by its number', () => {
  const kinds = [...text.matchAll(/^ {4}Kind \{ first: (\d+), count: (\d+), .*?sound: "([^"]+)"/gm)].map(m => [m[3], Number(m[1]), Number(m[2])])
  assert.deepEqual(kinds, [
    ['minecraft:block.deadbush.idle', ...run('dead_bush')],
    ['minecraft:block.dry_grass.ambient', ...run('short_dry_grass', 'tall_dry_grass')],
    ['minecraft:block.creaking_heart.idle', ...run('creaking_heart')],
    ['minecraft:block.pale_hanging_moss.idle', ...run('pale_hanging_moss')],
    ['minecraft:block.eyeblossom.idle', ...run('open_eyeblossom')],
    ['minecraft:block.firefly_bush.idle', ...run('firefly_bush')]
  ])
  const sounds = new Set(load('sound').get(779).list.map(name => `minecraft:${name.split(':')[0]}`))
  for (const [sound] of kinds) assert.ok(sounds.has(sound), `26.4 has no ${sound}`)
})

test('what has to be around it is known by its number', () => {
  const dyes = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
  assert.deepEqual(constant('DRY'), [run('sand'), run('red_sand'), run(...dyes.map(dye => `${dye}_terracotta`)), run('terracotta')])
  assert.deepEqual(constant('LOGS').toSorted(([a], [b]) => a - b), ['pale_oak_log', 'pale_oak_wood', 'stripped_pale_oak_log', 'stripped_pale_oak_wood'].map(name => run(name)).sort(([a], [b]) => a - b))
  assert.deepEqual(constant('LEAVES'), run('pale_oak_leaves'))
  assert.deepEqual([constant('SAND'), constant('PALE_MOSS')], [first('sand'), first('pale_moss_block')])
})

test('a firefly is known by its number', () => {
  assert.equal(load('particle').get(779).list[constant('FIREFLY')].split(':')[0], 'firefly')
})
