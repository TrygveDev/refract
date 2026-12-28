// What mobs-beside.js puts beside its players, and what happens to it there: a data pack of functions, so that the server changes all of it by itself.
import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from './paths.js'

const MOBS = ['mob', 'animal', 'living', 'ambient', 'hostile', 'water_creature', 'passive']
/** Everything that lives, by its name on the server. The dragon flies off, and a player can't be summoned. */
export const KINDS = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'data/supplement/pc/26.4/entities.json')))
  .filter(e => MOBS.includes(e.type) && !['ender_dragon', 'player'].includes(e.name)).map(e => e.name)

/** What doesn't live and has a look of its own with the pack, or carries what does. */
const THINGS = {
  poplar_boat: '', pale_oak_chest_boat: '', bamboo_raft: '', chest_minecart: '', end_crystal: '', text_display: 'text:"Beside"', item_display: 'item:{id:"minecraft:copper_golem_statue"}',
  block_display: 'block_state:"minecraft:copper_lantern"'
}

/** So many at a time that each is among the nearest that are drawn as they look: 16 up to 1.19.3 (`newer_mobs`), and some come twice. */
export const BATCH = 12

const FIRST = ['iron_sword', 'bow', 'crossbow', 'trident', 'copper_ingot', 'poppy', 'copper_spear', 'shield', 'oak_planks', 'sweet_berries']
const OTHER = ['torch', 'shield', 'totem_of_undying', 'gold_ingot', 'copper_lantern', 'moss_block']
const HEADS = ['copper_helmet', 'carved_pumpkin', 'turtle_helmet', 'piglin_head', 'copper_chest']
const BODIES = { wolf: 'wolf_armor', happy_ghast: 'red_harness', nautilus: 'copper_nautilus_armor', zombie_nautilus: 'iron_nautilus_armor', llama: 'red_carpet', trader_llama: 'blue_carpet', sulfur_cube: 'oak_planks' }
const of = (list, i) => list[i % list.length]

/** What a mob of `kind` has on, as the `equipment` of its data. The second of a kind has other things. */
export function wears (kind, i) {
  const parts = {
    mainhand: of(FIRST, i), offhand: of(OTHER, i), head: of(HEADS, i), chest: of(['copper_chestplate', 'elytra', 'iron_chestplate'], i), legs: 'copper_leggings', feet: 'copper_boots',
    body: BODIES[kind] ?? 'copper_horse_armor', saddle: 'saddle'
  }
  return `{${Object.entries(parts).map(([slot, name]) => `${slot}:{id:"minecraft:${name}"}`).join(',')}}`
}

/** Each kind grown and young, `BATCH` at a time. Every third comes with empty hands and nothing on, and gets it later. The last batch is things, with two mobs that get on them. */
export function batchesOf (kinds) {
  const mobs = [false, true].flatMap(baby => kinds.map((kind, i) => ({ kind, baby, wears: i % 3 === 2 ? null : wears(kind, baby ? i + 1 : i) })))
  const batches = Array.from({ length: Math.ceil(mobs.length / BATCH) }, (_, i) => mobs.slice(i * BATCH, (i + 1) * BATCH))
  return [...batches, [...Object.entries(THINGS).map(([kind, has]) => ({ kind, has })), { kind: 'copper_golem', wears: wears('copper_golem', 4) }, { kind: 'fox', wears: null }]]
}

/** The command for `mob`, at place `i` of a ring around the players. Slimes go by a size and not by an age. Nothing that happens to one may kill it. */
export function summonOf ({ kind, baby, has, wears }, i) {
  const [x, z] = [Math.cos(i / BATCH * 2 * Math.PI) * 8, Math.sin(i / BATCH * 2 * Math.PI) * 8].map(v => v.toFixed(2))
  const tags = `Tags:["beside"${i % 4 === 0 ? ',"again"' : ''}]`
  const lives = has != null ? has && `,${has}` : `,PersistenceRequired:1b,NoAI:1b,CanPickUpLoot:1b,Health:1000f,attributes:[{id:"minecraft:max_health",base:1000}]${baby ? ',Age:-24000,IsBaby:1b,Small:1b,Size:0' : ''}${wears ? `,equipment:${wears}` : ''}`
  return `summon minecraft:${kind} ${x} -60 ${z} {${tags}${lives}}`
}

const ALL = '@e[tag=beside]'
const gets = (slot, name) => `item replace entity ${ALL} ${slot} with minecraft:${name}`
const each = command => `execute as ${ALL} at @s run ${command}`
// Whatever a kind doesn't have it leaves alone.
const looks = (n, own) => [
  each(`data merge entity @s {Age:${n % 2 ? -24000 : 0},IsBaby:${n % 2}b,Small:${n % 2}b,Size:${n},Color:${n * 5}b,Sheared:${n % 2}b,Variant:${n},variant:"minecraft:${of(['warm', 'cold', 'temperate'], n)}",RabbitType:${n},PuffState:${n},Peek:${n * 40}b,powered:${n % 2}b,HasNectar:${n % 2}b,HasStung:${n % 2}b,Pumpkin:${n % 2}b,HasLeftHorn:${n % 2}b,Sitting:${n % 2}b,Sleeping:${n === 1 ? 1 : 0}b,Crouching:${n === 2 ? 1 : 0}b,CollarColor:${n}b,ShowArms:${n % 2}b,weather_state:"${of(['unaffected', 'exposed', 'oxidized'], n)}",state:"${of(['idle', 'rolling', 'scared'], n)}",type:"${of(['small', 'medium', 'large'], n)}"}`),
  ...Object.entries(own).map(([kind, data]) => `execute as @e[tag=beside,type=${kind}] run data merge entity @s {${data}}`)
]

/** What happens to them, one after the other, over and over. */
const TURNS = [
  [gets('weapon.mainhand', 'copper_ingot'), gets('weapon.offhand', 'torch'), gets('armor.head', 'copper_helmet')],
  ['execute as @e[tag=beside,sort=random,limit=5] at @s run ride @s mount @e[tag=beside,distance=0.1..,sort=nearest,limit=1]', gets('armor.body', 'copper_horse_armor'), gets('saddle', 'saddle')],
  looks(1, { fox: 'Type:"red"', mooshroom: 'Type:"red"', cat: 'variant:"minecraft:red"', wolf: 'variant:"minecraft:ashen"', villager: 'VillagerData:{type:"minecraft:snow",profession:"minecraft:farmer",level:2}', enderman: 'carriedBlockState:"minecraft:copper_lantern"', mannequin: 'pose:"crouching"' }),
  [gets('weapon.mainhand', 'bow'), gets('armor.head', 'carved_pumpkin'), each('damage @s 1 minecraft:generic')],
  [each('ride @s dismount'), gets('weapon.offhand', 'shield'), gets('armor.chest', 'air'), gets('armor.body', 'air'), gets('saddle', 'air')],
  looks(2, { fox: 'Type:"snow"', mooshroom: 'Type:"brown"', cat: 'variant:"minecraft:tabby"', wolf: 'variant:"minecraft:snowy"', villager: 'VillagerData:{type:"minecraft:desert",profession:"minecraft:mason",level:5}', enderman: 'carriedBlockState:"minecraft:dirt"', mannequin: 'pose:"swimming"' }),
  [gets('weapon.mainhand', 'air'), gets('armor.head', 'air'), each('summon minecraft:item ~ ~ ~ {Item:{id:"minecraft:iron_sword",count:1}}'), each('summon minecraft:item ~ ~ ~ {Item:{id:"minecraft:copper_helmet",count:1}}')],
  [each('tp @s ~0.3 ~ ~ 90 20'), `effect give ${ALL} minecraft:glowing 1`, each('data modify entity @s CustomName set value "Beside"')],
  [gets('weapon.mainhand', 'copper_spear'), gets('armor.chest', 'elytra'), `effect give ${ALL} minecraft:invisibility 1`, each('tp @s ~-0.3 ~ ~ 0 0')],
  [...looks(0, { cat: 'variant:"minecraft:black"', wolf: 'variant:"minecraft:pale"', villager: 'VillagerData:{type:"minecraft:plains",profession:"minecraft:none",level:1}', mannequin: 'pose:"standing"' }), each('data remove entity @s CustomName'), 'kill @e[type=item]']
]

/**
 * The functions for `batches`, by their names: for each batch, and for all of them as `all`, `<batch>/summon` puts them there, and `<batch>/turn0` begins what goes on until `<batch>/end`.
 * `<batch>/gone` takes away whatever is there. Each turn is four ticks after the one before, ten for all of them, and a quarter of them goes and comes again once a round.
 */
export function functionsOf (batches) {
  const out = {}
  // One that is large dies into several, each with its tags.
  const goes = which => [`execute as ${which} run data merge entity @s {Size:0}`, `kill ${which}`]
  for (const [name, batch] of [...batches.map((b, n) => [`b${n}`, b.map((mob, i) => [mob, i])]), ['all', batches.flatMap(b => b.map((mob, i) => [mob, i]))]]) {
    const again = [...goes('@e[tag=again]'), ...batch.filter(([, i]) => i % 4 === 0).map(([mob, i]) => summonOf(mob, i))]
    out[`${name}/summon`] = batch.map(([mob, i]) => summonOf(mob, i))
    const turns = [...TURNS, again]
    for (const [n, turn] of turns.entries()) out[`${name}/turn${n}`] = [...turn, `schedule function beside:${name}/turn${(n + 1) % turns.length} ${name === 'all' ? 10 : 4}t`]
    out[`${name}/end`] = turns.map((_, n) => `schedule clear beside:${name}/turn${n}`)
    out[`${name}/gone`] = goes('@e[type=!player]')
  }
  return out
}

const FRAMED = ['copper_torch', 'creaking_heart', 'filled_map', 'iron_sword', 'copper_golem_statue']
const DISPLAYED = ['copper_lantern', 'oak_shelf', 'resin_block', 'pale_moss_block']
const SET = [
  'oak_sign[rotation=8]{front_text:{messages:["Our","village","",{text:"since 1.8",color:"gold"}]}}', 'pale_oak_sign{front_text:{messages:["a","","",""],has_glowing_text:1b,color:"red"}}',
  'cherry_hanging_sign{front_text:{messages:["b","","",""]}}', 'skeleton_skull[rotation=4]', 'piglin_head', 'creeper_head', 'player_head{profile:"Notch"}', 'dragon_head', 'copper_golem_statue', 'oxidized_copper_golem_statue',
  'copper_chest', 'chest', 'decorated_pot{sherds:{front:"minecraft:angler_pottery_sherd"}}', 'oak_shelf{Items:[{Slot:0b,id:"minecraft:copper_sword",count:1},{Slot:2b,id:"minecraft:cake",count:1}]}',
  'red_banner{patterns:[{pattern:"minecraft:flow",color:"white"}]}', 'campfire{Items:[{Slot:0b,id:"minecraft:beef",count:1}]}', 'lectern[has_book=true]', 'chiseled_bookshelf[slot_0_occupied=true]', 'bell', 'vault', 'trial_spawner', 'creaking_heart',
  'enchanting_table', 'brewing_stand', 'red_bed', 'beehive', 'suspicious_sand', 'candle[candles=3,lit=true]', 'potted_open_eyeblossom', 'copper_lantern', 'copper_torch', 'sculk_shrieker', 'calibrated_sculk_sensor', 'conduit', 'end_portal_frame[eye=true]', 'jukebox'
]

/** What else is in a world somebody has lived in, near its middle: a wall of item frames and paintings, displays, rows of blocks that carry data, a boat with an animal in it, and a village with its people. */
export const LIVED_IN = [
  'gamerule minecraft:respawn_radius 0', 'gamerule minecraft:spawn_mobs false', 'time set noon', 'setworldspawn 0 -60 0', 'forceload add -48 -48 111 111',
  'fill -12 -60 -13 12 -56 -13 minecraft:oak_planks',
  ...FRAMED.map((item, i) => `summon minecraft:${i % 2 ? 'glow_' : ''}item_frame ${2 * i - 10} -58 -12 {Facing:3b,block_pos:[I;${2 * i - 10},-58,-12],Item:{id:"minecraft:${item}",count:1}}`),
  'summon minecraft:painting 4 -58 -12 {facing:0b,block_pos:[I;4,-58,-12],variant:"minecraft:kebab"}',
  ...DISPLAYED.map((block, i) => `summon minecraft:block_display ${3 * i - 6} -57 11 {block_state:"minecraft:${block}"}`),
  'summon minecraft:item_display 6 -57 11 {item:{id:"minecraft:copper_spear",count:1}}', 'summon minecraft:text_display 9 -57 11 {text:"Welcome"}',
  ...SET.map((block, i) => `setblock ${-11 + 2 * (i % 12)} -60 ${13 + 2 * Math.floor(i / 12)} minecraft:${block}`),
  'summon minecraft:oak_boat 4 -60 4 {Passengers:[{id:"minecraft:goat",NoAI:1b}]}',
  'place structure minecraft:village_plains 56 -60 56'
]

/** Lays them into the world in `folder` as a data pack. `format` is the server's. */
export function writeFunctions (folder, functions, format) {
  const pack = path.join(folder, 'datapacks', 'beside')
  for (const [name, commands] of Object.entries(functions)) {
    const to = path.join(pack, 'data', 'beside', 'function', `${name}.mcfunction`)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.writeFileSync(to, commands.join('\n') + '\n')
  }
  fs.writeFileSync(path.join(pack, 'pack.mcmeta'), JSON.stringify({ pack: { description: 'What is done to the mobs beside the players', min_format: format, max_format: format } }))
}
