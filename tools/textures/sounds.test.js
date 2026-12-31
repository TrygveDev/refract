import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { choose, entriesOf, groupOf, read, rulesFrom, table } from './sounds.js'

const recording = (hash, kb) => ({ hash: hash.repeat(20), size: kb * 1024 })
const newest = {
  files: new Map([['stone1', recording('01', 5)], ['tuff1', recording('02', 5)], ['tuff2', recording('03', 5)], ['song', recording('04', 6000)], ['horn', recording('05', 40)], ['opera', recording('06', 3000)]]),
  sounds: {
    'block.stone.step': { sounds: ['stone1'], subtitle: 'subtitles.block.generic.footsteps' },
    'block.tuff.step': { sounds: [{ name: 'minecraft:tuff1', volume: 0.5 }, 'tuff2'], subtitle: 'subtitles.block.generic.footsteps' },
    'music.new': { sounds: [{ name: 'song', stream: true }] },
    'ambient.old': { sounds: [{ name: 'opera', stream: true }] },
    'item.horn': { sounds: [{ name: 'horn', weight: 3 }] },
    'entity.parrot.imitate.tuff': { sounds: [{ name: 'block.tuff.step', type: 'event', pitch: 1.8 }] }
  }
}

test('the first rule that fits says what a sound is worth', () => {
  const worthOf = rulesFrom('# a comment\n10 0.6 block.*.step\n1 0 block.tuff.* item.horn # rare\n')
  assert.deepEqual([worthOf('block.tuff.step').worth, worthOf('block.tuff.hit').worth, worthOf('item.horn').again, worthOf('music.new').worth], [10, 1, 0, 0])
  assert.equal(worthOf('blocks.tuff.step').worth, 0)
  assert.throws(() => rulesFrom('much 1 block.*'))
})

test('a sound that plays another has its recordings, as loud and as high as both say', () => {
  assert.deepEqual(entriesOf(newest, 'entity.parrot.imitate.tuff').map(e => [e.file, e.volume, e.pitch]), [['tuff1', 0.5, 1.8], ['tuff2', 1, 1.8]])
})

test('a recording comes along for what it is worth, a second one for less, and none the game has', () => {
  const lacked = ['block.tuff.step', 'music.new', 'ambient.old', 'item.horn']
  const worthOf = rulesFrom('10 0.5 block.*\n1000000 0 music.*\n1 0 item.*')
  // The horn isn't worth its 40 KB, but it is the only one of its sound. The opera is worth nothing and comes last, as there is room, and with it there is none for the song.
  assert.deepEqual([...choose(newest, new Map(), lacked, worthOf)], ['tuff1', 'tuff2', 'horn', 'opera'])
  assert.deepEqual([...choose(newest, new Map(), ['block.tuff.step', 'music.new'], worthOf)], ['tuff1', 'tuff2', 'song'])
  // What is worth nothing comes only there.
  assert.deepEqual([...choose(newest, new Map(), lacked, rulesFrom('10 0.2 block.*'))], ['tuff1', 'horn', 'opera'])
  assert.deepEqual([...choose(newest, new Map([[newest.files.get('tuff1').hash, 'old/tuff']]), lacked, worthOf)], ['tuff2', 'horn', 'opera'])
})

test('what is worth nothing comes along if it is small, or is so for each of the sounds that share it', () => {
  const named = (names, size) => names.map((name, i) => [name, { hash: name.padEnd(40, '0'), size }])
  // As much as a pack is filled up to, so that nothing comes for the room that is left.
  const bits = Array.from({ length: 31 }, (_, i) => `bit${i}`)
  const files = new Map([...named(['much'], 4950000), ...named(bits, 99000), ...named(['wind'], 262144), ...named(['cave'], 700 * 1024), ...named(['song'], 262145)])
  const sounds = Object.fromEntries([...['much', ...bits].map(name => [`item.${name}`, name]), ['wind', 'wind'], ['cave.1', 'cave'], ['cave.2', 'cave'], ['cave.3', 'cave'], ['song', 'song']].map(([name, file]) => [name, { sounds: [file] }]))
  const chosen = left => [...choose({ files, sounds }, new Map(), Object.keys(sounds).filter(name => name !== left), rulesFrom('1000000 0 item.much\n1 0 item.*'))]
  assert.deepEqual(chosen(), ['much', ...bits, 'wind', 'cave'])
  assert.deepEqual(chosen('cave.2'), ['much', ...bits, 'wind'])
  assert.deepEqual([...choose({ files, sounds }, new Map(), Object.keys(sounds), rulesFrom('1000000 0 item.much\n1 0 item.*'), 0)], ['much', ...bits])
})

test('1.8 has a newer sound with those of its own kind', () => {
  const groups = { 'block.tuff.step': 'neutral', 'block.tuff.break': 'block', 'block.note_block.flute': 'record', 'music_disc.pigstep': 'record', 'entity.warden.roar': 'hostile', 'entity.strider.hurt': 'neutral', 'entity.player.attack.crit': 'player', 'item.shield.block': 'player', 'ui.stonecutter.take_result': 'block', 'ui.toast.in': 'master' }
  for (const [sound, group] of Object.entries(groups)) assert.equal(groupOf(sound), group, sound)
})

test('the table reads back', () => {
  const own = new Map([[newest.files.get('stone1').hash, 'older/stone']])
  const sounds = ['ambient.old', 'block.tuff.step', 'item.horn']
  // A long recording, in parts, is behind the others.
  const parts = new Map([['opera', { crc: 7, sums: ['06'.repeat(20), '07'.repeat(20)] }]])
  const none = { sounds: [], there: new Set() }
  const [pack, later] = read(table({ newest, packs: [{ protocols: [340, 393], own, there: new Set(['tuff1', 'horn', 'opera']), sounds, discs: none }, { protocols: [47], own, there: new Set(), sounds: [], discs: none }, { protocols: [765], own, there: new Set(['tuff1']), sounds: ['block.tuff.step'], discs: { sounds: ['music.new'], there: new Set(['song']) } }], parts }))
  // What tells it from another one is the same whatever others there are, and with other discs, and another one with one sound less.
  const alone = more => read(table({ newest, packs: [{ protocols: [765], own, there: new Set(['tuff1']), sounds: ['block.tuff.step'], discs: none, ...more }], parts }))[0].mark
  assert.deepEqual([alone(), new Set([alone(), pack.mark, alone({ there: new Set(['tuff1', 'horn']), sounds: ['block.tuff.step', 'item.horn'] })]).size], [later.mark, 3])
  assert.deepEqual([pack.protocols, pack.sounds, pack.files.map(f => f.file), pack.bytes, pack.discs], [[340, 393], sounds, ['horn', 'tuff1', 'opera'], 3045 * 1024, null])
  assert.deepEqual([later.files.map(f => f.file), later.discs.sounds, later.discs.files.map(f => f.file), later.discs.bytes], [['tuff1'], ['music.new'], ['song'], 6000 * 1024])
})

/** All that 1.19 to 1.19.4 lack besides the discs. */
const CHERRIES = 'music.overworld.cherry_grove'

test('no client has more to download than was said, and nobody takes the recordings along', () => {
  const packs = read()
  assert.ok(packs.length > 25)
  for (const { protocols, bytes, sounds, discs } of packs) {
    assert.ok(bytes < 17e6 && sounds.length > 20, `${protocols}: ${bytes}`)
    // A game that holds one pack has this song in it, whatever the others are.
    if (protocols[0] < 765) assert.ok(sounds.includes('music_disc.lava_chicken'), `${protocols}`)
    // What a game fetches while its player goes on playing, or up to 1.20.2 in a larger pack before its player is in, and nothing but discs and one piece of music.
    if (discs) assert.ok(discs.bytes < (protocols[0] < 765 ? 18e6 : 12e6) && discs.sounds.every(s => (s.startsWith('music_disc.') || s === CHERRIES) && !sounds.includes(s)), `${protocols}: ${discs.bytes}`)
  }
  assert.equal(fs.readFileSync(new URL('../../engine/gen/sounds.bin', import.meta.url)).indexOf('OggS'), -1)
})

test('a sound that goes on and on has the one recording whose length the engine knows', () => {
  // `HUMS`, `HUMS_ANGRILY`, `RIDES_GHAST` and `RIDES_NAUTILUS` in engine/voices.calx.
  const lasts = { 'entity.bee.loop': [/bee\/loop/, 'mob/bee/loop5'], 'entity.bee.loop_aggressive': [/bee\/aggressive/, 'mob/bee/aggressive1'], 'entity.happy_ghast.riding': [/ghast_ride/, 'mob/happy_ghast/ghast_ride'], 'entity.nautilus.riding': [/\/nautilus\/ride/, 'mob/nautilus/ride'] }
  for (const { protocols, sounds, files } of read()) {
    for (const [sound, [like, file]] of Object.entries(lasts)) assert.deepEqual(files.map(f => f.file).filter(f => like.test(f)), sounds.includes(sound) ? [file] : [], `${protocols}: ${sound}`)
  }
})
