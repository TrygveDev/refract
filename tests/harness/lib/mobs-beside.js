// What mobs-beside.js puts beside its players, and what happens to it there: a data pack of functions, so that the server changes all of it every other tick by itself.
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
  block_display: 'block_state:{Name:"minecraft:copper_lantern"}', glow_item_frame: 'Fixed:1b,Facing:1b,Item:{id:"minecraft:copper_torch"}'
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
  each(`data merge entity @s {Age:${n % 2 ? -24000 : 0},IsBaby:${n % 2}b,Small:${n % 2}b,Size:${n},Color:${n * 5}b,Sheared:${n % 2}b,Variant:${n},variant:"minecraft:${of(['warm', 'cold', 'temperate'], n)}",RabbitType:${n},PuffState:${n},Peek:${n * 40}b,powered:${n % 2}b,HasNectar:${n % 2}b,HasStung:${n % 2}b,Pumpkin:${n % 2}b,HasLeftHorn:${n % 2}b,Sitting:${n % 2}b,Sleeping:${n === 1 ? 1 : 0}b,Crouching:${n === 2 ? 1 : 0}b,CollarColor:${n}b,ShowArms:${n % 2}b,weather_state:"${of(['unaffected', 'exposed', 'oxidized'], n)}",state:"${of(['idle', 'rolling', 'scared'], n)}",type:"${of(['small', 'medium', 'large'], n)}",Type:"${of(['snow', 'red', 'brown'], n)}"}`),
  ...Object.entries(own).map(([kind, data]) => `execute as @e[tag=beside,type=${kind}] run data merge entity @s {${data}}`)
]

/** What happens to them, one after the other, over and over. */
const TURNS = [
  [gets('weapon.mainhand', 'copper_ingot'), gets('weapon.offhand', 'torch'), gets('armor.head', 'copper_helmet')],
  ['execute as @e[tag=beside,sort=random,limit=5] at @s run ride @s mount @e[tag=beside,distance=0.1..,sort=nearest,limit=1]', gets('armor.body', 'copper_horse_armor'), gets('saddle', 'saddle')],
  looks(1, { cat: 'variant:"minecraft:red"', wolf: 'variant:"minecraft:ashen"', villager: 'VillagerData:{type:"minecraft:snow",profession:"minecraft:farmer",level:2}', enderman: 'carriedBlockState:{Name:"minecraft:copper_lantern"}', mannequin: 'pose:"crouching"' }),
  [gets('weapon.mainhand', 'bow'), gets('armor.head', 'carved_pumpkin'), each('damage @s 1 minecraft:generic')],
  [each('ride @s dismount'), gets('weapon.offhand', 'shield'), gets('armor.chest', 'air'), gets('armor.body', 'air'), gets('saddle', 'air')],
  looks(2, { cat: 'variant:"minecraft:tabby"', wolf: 'variant:"minecraft:snowy"', villager: 'VillagerData:{type:"minecraft:desert",profession:"minecraft:mason",level:5}', enderman: 'carriedBlockState:{Name:"minecraft:dirt"}', mannequin: 'pose:"swimming"' }),
  [gets('weapon.mainhand', 'air'), gets('armor.head', 'air'), each('summon minecraft:item ~ ~ ~ {Item:{id:"minecraft:iron_sword",count:1}}'), each('summon minecraft:item ~ ~ ~ {Item:{id:"minecraft:copper_helmet",count:1}}')],
  [each('tp @s ~0.3 ~ ~ 90 20'), `effect give ${ALL} minecraft:glowing 1`, each('data modify entity @s CustomName set value "Beside"')],
  [gets('weapon.mainhand', 'copper_spear'), gets('armor.chest', 'elytra'), `effect give ${ALL} minecraft:invisibility 1`, each('tp @s ~-0.3 ~ ~ 0 0')],
  [...looks(0, { cat: 'variant:"minecraft:black"', wolf: 'variant:"minecraft:pale"', villager: 'VillagerData:{type:"minecraft:plains",profession:"minecraft:none",level:1}', mannequin: 'pose:"standing"' }), each('data remove entity @s CustomName'), 'kill @e[type=item]']
]

/**
 * The functions for `batches`, by their names: for each batch, and for all of them as `all`, `<batch>/summon` puts them there, and `<batch>/turn0` begins what doesn't end by itself.
 * Each turn is two ticks after the one before, and a quarter of them goes and comes again once a round.
 */
export function functionsOf (batches) {
  const out = {}
  for (const [name, batch] of [...batches.map((b, n) => [`b${n}`, b.map((mob, i) => [mob, i])]), ['all', batches.flatMap(b => b.map((mob, i) => [mob, i]))]]) {
    const again = ['kill @e[tag=again]', ...batch.filter(([, i]) => i % 4 === 0).map(([mob, i]) => summonOf(mob, i))]
    out[`${name}/summon`] = batch.map(([mob, i]) => summonOf(mob, i))
    const turns = [...TURNS, again]
    for (const [n, turn] of turns.entries()) out[`${name}/turn${n}`] = [...turn, `schedule function beside:${name}/turn${(n + 1) % turns.length} 2t`]
    out[`${name}/end`] = turns.map((_, n) => `schedule clear beside:${name}/turn${n}`)
  }
  return out
}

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
