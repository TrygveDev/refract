// What players with different games see of each other. Some of them do something, all at once, and the others stand before them and take
// a picture. Then they change places. So every picture has two or three others in it, each in another version of the game.

import { fromMiddle } from './player.js'

/** What everybody has on and in the hands at first. The number is the player's. */
const GEAR = [
  { head: 'copper_helmet', chest: 'copper_chestplate', legs: 'copper_leggings', feet: 'copper_boots', hand: 'copper_spear', other: 'shield' },
  { head: 'netherite_helmet[trim={pattern:"bolt",material:"resin"}]', chest: 'netherite_chestplate[trim={pattern:"flow",material:"gold"}]', legs: 'netherite_leggings', feet: 'netherite_boots', hand: 'mace', other: 'copper_torch' },
  { head: 'turtle_helmet', chest: 'elytra', legs: 'leather_leggings[dyed_color=3847130]', feet: 'chainmail_boots', hand: 'netherite_axe', other: 'pale_oak_sapling' },
  { head: 'piglin_head', chest: 'leather_chestplate[dyed_color=11546150]', legs: 'golden_leggings', feet: 'iron_boots', hand: 'crossbow', other: 'ominous_bottle' },
  { head: 'creaking_heart', chest: 'diamond_chestplate[trim={pattern:"sentry",material:"amethyst"}]', legs: 'diamond_leggings', feet: 'diamond_boots', hand: 'trident', other: 'copper_lantern' }
]

const SLOTS = { head: 'armor.head', chest: 'armor.chest', legs: 'armor.legs', feet: 'armor.feet', hand: 'weapon.mainhand', other: 'weapon.offhand' }
const wears = (name, things) => Object.entries(things).map(([slot, item]) => `item replace entity ${name} ${SLOTS[slot]} with minecraft:${item}`)

/** With the use button held, and something in the hand. */
const uses = (name, hand, ms, more = {}) => ({
  name,
  commands: (who) => [`clear ${who}`, ...wears(who, { hand, ...more }), ...(/bow/.test(hand) ? [`item replace entity ${who} hotbar.8 with minecraft:arrow 5`] : [])],
  begin: async (t) => { t.display.buttonDown(3); await t.sleep(ms) },
  end: (t) => t.display.buttonUp(3)
})

/** On something that is there for each of them. */
const rides = (name, mount, tag = '') => ({
  name,
  commands: (who, x, nr) => [`clear ${who}`, `summon minecraft:${mount} ${x} -60 0.5 {NoAI:1b,Silent:1b,Tags:["mount${nr}"]${tag}}`, `ride ${who} mount @e[tag=mount${nr},limit=1]`],
  begin: (t) => t.sleep(900),
  after: (who) => [`ride ${who} dismount`, 'kill @e[type=!minecraft:player]']
})

const SADDLE = ',Tame:1b,equipment:{saddle:{id:"minecraft:saddle",count:1}}'
const block = (x, z) => `${Math.floor(x)} -60 ${z}`

/**
 * `commands` get a player's name, the middle of their place and their number. `begin` and `end` are what they do with their hands. What is over
 * soon says after how many milliseconds the others take their picture.
 */
const POSES = [
  { name: 'dressed', commands: (who, x, nr) => [`clear ${who}`, ...wears(who, GEAR[nr])] },
  { name: 'sneaking', begin: (t) => t.display.keyDown('shift'), end: (t) => t.display.keyUp('shift') },
  { name: 'swinging', begin: async (t) => { t.client.leftClick(); await t.sleep(130) }, soon: 130 },
  { name: 'hurt', commands: (who) => [`damage ${who} 1 minecraft:generic`], soon: 130 },
  uses('eating', 'golden_apple', 900),
  uses('behind a shield', 'copper_sword', 900, { other: 'shield' }),
  uses('with a bow drawn', 'bow', 1200),
  uses('loading a crossbow', 'crossbow', 700),
  uses('with a spear held out', 'copper_spear', 900),
  uses('with a trident held up', 'trident', 900),
  uses('looking through a spyglass', 'spyglass', 900),
  { name: 'in a fire', commands: (who, x) => [`clear ${who}`, `effect give ${who} fire_resistance 30 0 true`, `setblock ${block(x, 0)} minecraft:fire`], begin: (t) => t.sleep(900), after: (who, x) => [`setblock ${block(x, 0)} minecraft:water`] },
  // The water of the pose before has put the fire out by then. All of it goes: what is between two of them is a spring too, and its stream carries everybody off.
  { name: 'invisible, with a helmet', commands: (who) => ['fill -12 -60 -12 12 -60 12 minecraft:air replace minecraft:water', ...wears(who, { head: 'copper_helmet' }), `effect give ${who} invisibility 20 0 true`], after: (who) => [`effect clear ${who}`, `clear ${who}`] },
  { name: 'glowing', commands: (who) => [`effect give ${who} glowing 20 0 true`], after: (who) => [`effect clear ${who}`] },
  rides('in a cherry boat', 'cherry_boat', ',Rotation:[0f,0f]'),
  rides('in a poplar boat with a chest', 'poplar_chest_boat', ',Rotation:[0f,0f]'),
  rides('on a horse', 'horse', SADDLE),
  rides('on a camel', 'camel', SADDLE),
  rides('on a happy ghast', 'happy_ghast', ',equipment:{body:{id:"minecraft:blue_harness",count:1}}'),
  rides('on a nautilus', 'nautilus', SADDLE),
  {
    name: 'in bed',
    commands: (who, x) => ['time set 18000', `setblock ${block(x, 1)} minecraft:cyan_bed[part=foot,facing=south]`, `setblock ${block(x, 2)} minecraft:cyan_bed[part=head,facing=south]`],
    look: (x) => [x, 0.4, 1.6],
    begin: async (t) => { await t.client.rightClick(); await t.sleep(1500) },
    end: (t) => t.display.key('Escape'),
    after: (who, x) => ['time set 6000', `setblock ${block(x, 1)} minecraft:air`, `setblock ${block(x, 2)} minecraft:air`, 'kill @e[type=minecraft:item]']
  },
  {
    name: 'at a chest',
    commands: (who, x, nr) => [`setblock ${block(x, 2)} minecraft:${['chest', 'copper_chest', 'barrel[facing=up]', 'shulker_box', 'ender_chest'][nr]}`],
    look: (x) => [x, 0.5, 2.5],
    begin: async (t) => { await t.client.rightClick(); await t.seesWindow(); await t.sleep(600) },
    end: (t) => t.display.key('Escape'),
    after: (who, x) => [`setblock ${block(x, 2)} minecraft:air`]
  },
  {
    name: 'digging',
    commands: (who, x, nr) => [`clear ${who}`, `setblock ${block(x, 2)} minecraft:${['pale_oak_log', 'tuff_bricks', 'resin_bricks', 'cherry_planks', 'copper_block'][nr]}`],
    look: (x) => [x, 0.6, 2.5],
    begin: async (t) => { t.display.buttonDown(1); await t.sleep(1600) },
    end: (t) => t.display.buttonUp(1),
    after: (who, x) => [`setblock ${block(x, 2)} minecraft:air`, 'kill @e[type=minecraft:item]']
  },
  {
    name: 'putting down blocks',
    commands: (who, x, nr) => [`clear ${who}`, ...wears(who, { hand: ['pale_oak_planks 3', 'copper_bulb 3', 'cherry_stairs 3', 'resin_brick_wall 3', 'copper_golem_statue 3'][nr] })],
    look: (x) => [x, 0, 2.5],
    begin: async (t) => { await t.client.rightClick(); await t.sleep(700) },
    after: (who, x) => [`setblock ${block(x, 2)} minecraft:air`]
  },
  {
    name: 'throwing things down',
    commands: (who, x, nr) => [`clear ${who}`, ...wears(who, { hand: ['copper_spear', 'pale_oak_log 5', 'wind_charge 9', 'mace', 'resin_brick 33'][nr] })],
    begin: async (t) => { t.display.key('q'); await t.sleep(1400) },
    after: () => ['kill @e[type=minecraft:item]']
  },
  {
    // The front ones are hidden by nobody, as each has a lane of its own.
    name: 'swimming',
    commands: (who, x, nr) => [`clear ${who}`, 'fill -8 -62 -6 8 -61 1 minecraft:water', `effect give ${who} water_breathing 60 0 true`, `tp ${who} -6 -62 ${0.5 - nr} -90 5`],
    own: true,
    begin: async (t) => { for (const key of ['ctrl', 'w']) t.display.keyDown(key); await t.sleep(1100) },
    end: (t) => { for (const key of ['w', 'ctrl']) t.display.keyUp(key) },
    after: (who) => ['fill -8 -62 -6 8 -62 1 minecraft:dirt', 'fill -8 -61 -6 8 -61 1 minecraft:grass_block', `effect clear ${who}`]
  },
  {
    name: 'gliding',
    commands: (who, x, nr) => [`clear ${who}`, `effect give ${who} resistance 30 4 true`, ...wears(who, { chest: 'elytra' }), `tp ${who} ${-5 - 2 * nr} -47 ${-4 - 2 * nr} -90 0`],
    own: true,
    // The first press opens them. 1.8 needs both, the others don't mind the second.
    begin: async (t) => { await t.sleep(300); t.display.key('space'); t.display.key('space'); await t.sleep(600) },
    soon: 1000,
    lookers: [0, 12, -6],
    after: (who) => [`tp ${who} 0 -60 0`, `clear ${who}`, `effect clear ${who}`]
  },
  { name: 'dead', commands: (who) => ['gamerule immediate_respawn false', `clear ${who}`, `damage ${who} 100 minecraft:generic`], begin: (t) => t.sleep(350), soon: 500, end: async (t) => { await t.sleep(1500); await t.clickAt(fromMiddle(t.display, [0, Math.floor(t.display.height / 8) + 82 - t.display.height / 4])); await t.seesGame() } }
]

/** `names` are the players, in the order of the versions, and `meet` is where they wait for each other. */
export function eachOther ({ names, meet }) {
  return async (t) => {
    const nr = names.indexOf(t.name)
    if (!nr) for (const line of ['gamerule spawn_mobs false', 'gamerule advance_time false', 'gamerule random_tick_speed 0', 'time set 6000', 'weather clear', 'kill @e[type=!minecraft:player]']) t.command(line)
    for (const turn of [0, 1]) {
      const doing = names.map((_, n) => n).filter(n => n % 2 === turn)
      const place = (n) => (doing.indexOf(n) - (doing.length - 1) / 2) * 2.4 + 0.5
      const does = doing.includes(nr)
      // The others stand beside each other too, and nobody before anybody.
      const watching = names.map((_, n) => n).filter(n => n % 2 !== turn)
      const spot = [(watching.indexOf(nr) - (watching.length - 1) / 2) * 1.2 + 0.5, 0, 6.5]
      for (const pose of POSES) {
        await meet.all()
        await t.check(`${pose.name}: ${does ? 'do it' : 'look at it'}`, async () => {
          const x = place(nr)
          if (does) {
            if (!pose.own) await t.stand([x, 0, 0.5], pose.look?.(x) ?? [x, 1.6, 6.5])
            if (!pose.soon) for (const line of pose.commands?.(t.name, x, nr) ?? []) t.command(line)
          } else await t.stand(spot, pose.lookers ?? [0.5, 1, 0.5])
          await t.sleep(1500)
        })
        await meet.all()
        // Whoever looks takes the picture while the others are at it.
        if (does) {
          await t.check(`${pose.name}: at it`, async () => {
            if (pose.soon) for (const line of pose.commands?.(t.name, place(nr), nr) ?? []) t.command(line)
            await pose.begin?.(t)
          })
        }
        // At once where it is over soon.
        if (!pose.soon) await meet.all()
        else if (!does) await t.sleep(pose.soon)
        await t.check(`${pose.name}: a picture`, async () => { t.shot(does ? `${pose.name}, oneself` : `${pose.name}, the others`) })
        await meet.all()
        if (does) {
          await t.check(`${pose.name}: no more`, async () => {
            await pose.end?.(t)
            await t.sleep(300)
            for (const line of pose.after?.(t.name, place(nr), nr) ?? []) t.command(line)
          })
        }
      }
    }
    await meet.all()
  }
}
