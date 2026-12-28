// What mobs-beside.js puts beside its players, and what happens to it there.
import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from './paths.js'

/** Everything that lives, by its name on the server. The dragon flies off, and a player can't be summoned. */
export const KINDS = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'data/supplement/pc/26.4/entities.json')))
  .filter(e => (['mob', 'animal', 'living', 'ambient', 'hostile', 'water_creature', 'passive'].includes(e.type)) && !['ender_dragon', 'player'].includes(e.name))
  .map(e => e.name)

/** So many at a time that each is among the nearest that are drawn as they look: 16 up to 1.19.3 (`newer_mobs`), and some of them have a rider. */
export const BATCH = 12

const FIRST = ['iron_sword', 'bow', 'crossbow', 'trident', 'copper_ingot', 'poppy', 'copper_spear', 'shield', 'oak_planks', 'sweet_berries']
const OTHER = ['torch', 'shield', 'totem_of_undying', 'gold_ingot', 'copper_lantern', 'moss_block']
const HEADS = ['copper_helmet', 'carved_pumpkin', 'turtle_helmet', 'piglin_head', 'copper_chest']
const BODIES = { wolf: 'wolf_armor', happy_ghast: 'red_harness', nautilus: 'copper_nautilus_armor', zombie_nautilus: 'iron_nautilus_armor', llama: 'red_carpet', trader_llama: 'blue_carpet', sulfur_cube: 'oak_planks' }
const of = (list, i) => list[i % list.length]
const item = name => `{id:"minecraft:${name}"}`

/** What a mob of `kind` has on, as the `equipment` of its data. The second of a kind has other things. */
export function wears (kind, i) {
  const parts = {
    mainhand: of(FIRST, i), offhand: of(OTHER, i), head: of(HEADS, i), chest: of(['copper_chestplate', 'elytra', 'iron_chestplate'], i), legs: 'copper_leggings', feet: 'copper_boots',
    body: BODIES[kind] ?? 'copper_horse_armor', saddle: 'saddle'
  }
  return `{${Object.entries(parts).map(([slot, name]) => `${slot}:${item(name)}`).join(',')}}`
}

/** Each kind grown and young, `BATCH` at a time. Every third comes with empty hands and nothing on, and gets it later. */
export function batchesOf (kinds) {
  const mobs = [false, true].flatMap(baby => kinds.map((kind, i) => ({ kind, baby, wears: i % 3 === 2 ? null : wears(kind, baby ? i + 1 : i) })))
  return Array.from({ length: Math.ceil(mobs.length / BATCH) }, (_, i) => mobs.slice(i * BATCH, (i + 1) * BATCH))
}

/** The command for `mob`, at place `i` of a ring around the players. Slimes go by a size and not by an age. */
export function summonOf ({ kind, baby, wears }, i) {
  const [x, z] = [Math.cos(i / BATCH * 2 * Math.PI) * 8, Math.sin(i / BATCH * 2 * Math.PI) * 8].map(v => v.toFixed(2))
  const young = baby ? ',Age:-24000,IsBaby:1b,Small:1b,Size:0' : ''
  return `summon minecraft:${kind} ${x} -60 ${z} {Tags:["beside"],PersistenceRequired:1b,NoAI:1b,CanPickUpLoot:0b${young}${wears ? `,equipment:${wears}` : ''}}`
}

const ALL = '@e[tag=beside]'
const give = (slot, name) => `item replace entity ${ALL} ${slot} with minecraft:${name}`

/** What happens to them, one after the other, with a moment for everybody to see it. */
export const CHANGES = [
  [give('weapon.mainhand', 'copper_ingot'), give('weapon.offhand', 'torch')],
  [give('weapon.mainhand', 'air'), give('armor.head', 'copper_helmet')],
  [give('weapon.mainhand', 'bow'), give('weapon.offhand', 'air'), give('armor.head', 'air')],
  [`execute as ${ALL} at @s run tp @s ~1.5 ~ ~0.5 90 20`, `effect give ${ALL} minecraft:glowing 5`],
  // The first few carry the next ones.
  [`execute as @e[tag=beside,sort=nearest,limit=4] at @s run ride @e[tag=beside,distance=0.1..,sort=nearest,limit=1] mount @s`],
  [`execute as ${ALL} run damage @s 0.5 minecraft:generic`, `execute as ${ALL} run data modify entity @s NoAI set value 0b`],
  [`execute as ${ALL} run data modify entity @s CustomName set value "Beside"`, `effect give ${ALL} minecraft:invisibility 1`]
]
