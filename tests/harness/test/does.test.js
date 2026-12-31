// What a block does by itself in an older game while it stands for a newer one that doesn't. A cactus that stood for a dried ghast took dropped items out of the player's world, in two releases, before anybody saw it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doneByItself, FIRST, LAST } from '../lib/does.js'
import { PROTOCOLS } from '../lib/versions.js'

const always = () => true
/**
 * What somebody has looked at, by the method and the class that has it: on which protocols (`from`, `to`), for which states (`when`), only `how` it goes, and why it may stay. All is read in the jars of the first and the last
 * version it is about, and of those between where the one differs from the other.
 */
const KNOWN = [
  // Nothing comes of it in the player's own game, which leaves it to the server.
  { what: ['entityInside BasePressurePlateBlock', 'entityInside TripWireBlock', 'stepOn SculkSensorBlock', 'attack NoteBlock', 'onProjectileHit AmethystBlock', 'onProjectileHit LightningRodBlock',
    'playerWillDestroy BeehiveBlock', 'playerWillDestroy DoublePlantBlock', 'playerWillDestroy TripWireBlock'], why: 'begins by asking whether it is the server' },
  { what: ['fallOn HayBlock', 'fallOn PointedDripstoneBlock', 'fallOn BedBlock'], why: 'how much a fall hurts, which the server says' },
  { what: ['entityInside CropBlock'], why: 'a ravager that tramples it, and mobs only do that on the server' },
  { what: ['entityInside CactusBlock'], from: 757, why: 'from 1.18 on what it hurts is left to the server. Before, it took items' },
  { what: ['onProjectileHit ChorusFlowerBlock'], from: 755, why: 'from 1.17 on the server alone breaks it' },
  // Stairs hand all of it on to the block they are of, and none of those does anything.
  { what: ['animateTick StairBlock', 'attack StairBlock', 'destroy StairBlock', 'stepOn StairBlock', 'use StairBlock'], why: 'what the whole block does' },
  // Only in a state that is never lent.
  { what: ['use BeehiveBlock', 'animateTick BeehiveBlock'], when: p => p.honey_level !== '5', why: 'only a full one drips and gives honey' },
  { what: ['animateTick SculkSensorBlock'], when: p => p.sculk_sensor_phase !== 'active', why: 'only one that hears something' },
  { what: ['use RedStoneWireBlock', 'animateTick RedStoneWireBlock'], from: 735, to: 754, when: p => p.power === '0' && ['north', 'south', 'west', 'east'].filter(side => p[side] !== 'none').length === 1, why: 'a click changes only a dot and a cross, and one without a signal doesn\'t spark' },
  { what: ['use TrapDoorBlock'], when: always, as: 'iron_trapdoor', why: 'no hand opens one of iron' },
  { what: ['entityInside LiquidBlock'], block: 'light', why: 'a light block in water is water' },
  // What a player can notice. `match.js` counts it as a cost, or there is nothing better.
  { what: ['use NoteBlock', 'use DispenserBlock', 'use DaylightDetectorBlock'], why: 'the game keeps the click for itself. The engine goes on with it when the server has answered (engine/taken.calx)' },
  { what: ['animateTick LeavesBlock'], why: 'a drop falls from it now and then in the rain, if there is air under it' },
  { what: ['animateTick LightningRodBlock'], why: 'sparks fly off it in a thunderstorm, if it is the highest block there' },
  { what: ['onProjectileHit ChorusFlowerBlock'], how: 'under', to: 754, why: 'gone under the picture once it is shot at, until the chunk comes again. Nothing else in those games is empty and stops the player' },
  // Without the pack, where a stand-in looks like what it is.
  { what: ['animateTick FurnaceBlock'], how: 'without', block: 'lava_cauldron', why: 'it is lit, and crackles' },
  { what: ['animateTick PointedDripstoneBlock'], how: 'without', block: 'sulfur_spike', why: 'it drips' },
  { what: ['animateTick TerracottaBlock'], how: 'without', why: 'the wind of the desert is heard over much of it, on 1.21.5' },
  { what: ['updateEntityAfterFallOn BedBlock'], how: 'without', block: 'straw_bed', why: 'one bounces on a bed' },
  { what: ['friction 0.98'], how: 'without', as: 'packed_ice', why: 'one slips on packed ice, and not on its bricks' },
  { what: ['speed 1', 'jump 1'], how: 'without', block: 'honey_block', to: 498, why: 'nothing in 1.14 slows who walks on it' }
]

const known = protocol => ({ what, block, as, props, how }) => KNOWN.some(k => k.what.includes(what) && protocol >= (k.from ?? 0) && protocol <= (k.to ?? Infinity) &&
  (k.how ?? how) === how && (k.block ?? block) === block && (k.as ?? as) === as && (k.when ?? always)(props))

test('no block stands for another one and does something by itself that the real one doesn\'t, unless it is known', () => {
  const found = new Map()
  for (const protocol of PROTOCOLS.filter(p => p >= FIRST && p <= LAST)) {
    for (const one of doneByItself(protocol)) {
      if (known(protocol)(one)) continue
      const said = `${one.block} goes as ${one.as} (${one.how}), which has ${one.what}`
      found.set(said, [...found.get(said) ?? [], protocol])
    }
  }
  assert.deepEqual([...found].map(([said, on]) => `${said}: ${on[0]} to ${on.at(-1)}`), [])
})

test('what is known is still so', () => {
  const all = PROTOCOLS.filter(p => p >= FIRST && p <= LAST).map(protocol => [protocol, doneByItself(protocol)])
  const gone = KNOWN.flatMap(k => k.what.filter(what => !all.some(([p, ones]) => p >= (k.from ?? 0) && p <= (k.to ?? Infinity) && ones.some(one => one.what === what && (k.how ?? one.how) === one.how && (k.block ?? one.block) === one.block && (k.as ?? one.as) === one.as))))
  assert.deepEqual(gone, [])
})
