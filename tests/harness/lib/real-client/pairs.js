// Two players with different games who fight, trade, write to each other and share a boat. Two and two of them, each pair in a lane of its
// own. The server is asked what came of it, and both take pictures of the same moment.

import { GUI_SCALE } from './client.js'
import { expect } from './player.js'

// So far apart that what one pair drops is never the nearest thing of another.
const LANE = 24
const SPEAR = 'copper_spear[custom_name="Long one"]'
// Of woods that most older games lack, one for each turn.
const BOATS = ['pale_oak_boat', 'poplar_boat']
const CHEST_BOATS = ['cherry_chest_boat', 'poplar_chest_boat']

/** `names` are the players, in the order of the versions, so the first and the second are a pair. One without another only waits. */
export function pairs ({ names, meet }) {
  return async (t) => {
    const nr = names.indexOf(t.name)
    const lane = Math.floor(nr / 2)
    const first = nr % 2 === 0
    const other = names[first ? nr + 1 : nr - 1]
    const x = lane * LANE
    // Three blocks from each other, and what is between them is at z 2. Not quite three: `tp` moves a whole number to the middle of its block.
    const place = (away = 2.9) => first ? [x + 0.5, 0, 2.5 - away / 2] : [x + 0.5, 0, 2.5 + away / 2]
    const at = (away = 2.9, height = 1.2) => first ? [x + 0.5, height, 2.5 + away / 2] : [x + 0.5, height, 2.5 - away / 2]
    const health = async (who) => Number(/([\d.]+)f/.exec(await t.server.ask(`data get entity ${who} Health`, new RegExp(`${who} has the following entity data`)))?.[1])
    const holds = (item, slot = 'weapon.mainhand', who = t.name) => t.command(`item replace entity ${who} ${slot} with minecraft:${item}`)
    const has = (item, who = t.name) => t.test(`items entity ${who} container.* ${item}`)
    /** Until something is so, for as long as the other player may need. */
    const until = async (test, ms = 9000) => { for (const end = Date.now() + ms; Date.now() < end; await t.sleep(300)) if (await test()) return true; return false }
    const boat = `@e[tag=b${lane},limit=1]`
    const middle = `${x} ${t.server.feet} 2`
    // A window's buttons that are counted from the top, as a book's are.
    const fromTop = (dx, y) => [t.display.width / 2 + dx * GUI_SCALE, y * GUI_SCALE]

    /** One thing the pair does: `does` by whom `turn` says, 0 for the first of the two, while the other `sees` to its part. Both are ready before, and wait after. */
    const act = async (name, turn, { before, away, height, does, sees, both, after }) => {
      const mine = other && (turn === 0) === first
      await meet.all()
      if (other) {
        await t.check(`${name}: ready`, async () => {
          t.command(`clear ${t.name}`)
          t.command(`effect clear ${t.name}`)
          t.command(`effect give ${t.name} instant_health 1 4 true`)
          await t.stand(place(away), at(away, height))
          if (mine) before?.()
          await t.sleep(1500)
        })
      }
      await meet.all()
      if (other) await t.check(name, () => (mine ? does : sees)?.())
      await meet.all()
      if (other && both) await t.check(`${name}: after`, both)
      await meet.all()
      if (other && mine) after?.()
      await meet.all()
    }
    const shot = (what) => t.shot(`${what}, ${first ? 'first' : 'second'}`)

    if (!nr) for (const line of ['difficulty normal', 'gamerule spawn_mobs false', 'gamerule advance_time false', 'gamerule random_tick_speed 0', 'gamerule natural_health_regeneration false', 'gamerule immediate_respawn false', 'time set 6000', 'weather clear', 'kill @e[type=!minecraft:player]']) t.command(line)

    for (const turn of [0, 1]) {
      const who = turn ? 'the second' : 'the first'
      let whole
      await act(`${who} hits with a sword`, turn, {
        before: () => holds('copper_sword'),
        does: async () => {
          await t.client.leftClick()
          await t.sleep(130)
          shot('a hit')
          await t.sleep(700)
          const left = await health(other)
          expect(left < 20, `${other} still has ${left}`)
        },
        sees: async () => { await t.sleep(230); shot('a hit') }
      })
      await act(`${who} hits a shield`, turn, {
        before: () => { holds('copper_sword'); holds('shield', 'weapon.mainhand', other) },
        does: async () => {
          await t.sleep(1200)
          await t.client.leftClick()
          await t.sleep(200)
          shot('a shield')
          await t.sleep(700)
          whole = await health(other)
          expect(whole === 20, `${other} has ${whole}, though behind a shield`)
        },
        sees: async () => {
          t.display.buttonDown(3)
          await t.sleep(700)
          shot('a shield, before the hit')
          await t.sleep(800)
          shot('a shield')
          await t.sleep(900)
          t.display.buttonUp(3)
        }
      })
      await act(`${who} shoots`, turn, {
        away: 8.9,
        height: 1.5,
        before: () => { holds('bow'); holds('arrow 5', 'hotbar.8') },
        does: async () => {
          t.display.buttonDown(3)
          await t.sleep(1400)
          t.display.buttonUp(3)
          await t.sleep(700)
          shot('an arrow')
          const left = await health(other)
          expect(left < 20, `${other} still has ${left}`)
        },
        sees: async () => { await t.sleep(2100); shot('an arrow') },
        after: () => t.command('kill @e[type=minecraft:arrow]')
      })
      await act(`${who} throws something over`, turn, {
        before: () => holds('pale_oak_log 5'),
        does: async () => { t.display.keyDown('ctrl'); await t.sleep(150); t.display.key('q'); await t.sleep(150); t.display.keyUp('ctrl'); await t.sleep(700); shot('five logs on the way') },
        sees: async () => {
          await t.sleep(1000)
          shot('five logs on the way')
          // To where they lie.
          await t.sleep(1500)
          for (const z of [2.5, 1.5, 3.5]) { await t.stand([x + 0.5, 0, z], [x + 0.5, 1, 9]); await t.sleep(400) }
          t.display.key('e')
          await t.sleep(900)
          shot('picked up')
          t.display.key('Escape')
          await t.sleep(300)
          // Without the ctrl key a game throws one of them, and it is on this one that it's asked for.
          expect(await has('pale_oak_log'), 'no log has come over')
        },
        after: () => t.command('kill @e[type=minecraft:item]')
      })
      await act(`${who} puts something in a chest both look into`, turn, {
        height: 0,
        before: () => { t.command(`setblock ${middle} minecraft:chest`); holds(SPEAR, 'hotbar.0') },
        does: async () => {
          await t.client.rightClick()
          await t.seesWindow()
          await t.sleep(1200)
          await t.click('chest', { hotbar: 0 }, 1, { held: 'shift' })
          await t.sleep(700)
          shot('in the chest')
          await t.sleep(2500)
          shot('out of the chest')
          t.display.key('Escape')
          await t.sleep(400)
          expect(!(await has('copper_spear')), 'the spear is still here')
        },
        sees: async () => {
          await t.client.rightClick()
          await t.seesWindow()
          await t.sleep(2600)
          t.display.pointer(5, 5)
          shot('in the chest')
          await t.click('chest', { chest: 0 }, 1, { held: 'shift' })
          await t.sleep(700)
          shot('out of the chest')
          t.display.key('Escape')
          await t.sleep(400)
          expect(await has(SPEAR), 'the spear has not come over')
        },
        after: () => t.command(`setblock ${middle} minecraft:air`)
      })
      await act(`${who} writes a sign`, turn, {
        height: 0,
        before: () => holds('oak_sign'),
        does: async () => {
          await t.stand(place(), [x + 0.5, 0, 2.5])
          await t.sleep(300)
          await t.client.rightClick()
          await t.sleep(900)
          t.display.type('Hello from')
          t.display.key('Return')
          await t.sleep(200)
          t.display.type(t.name)
          await t.sleep(400)
          shot('writing a sign')
          t.display.key('Escape')
          await t.sleep(900)
          expect(await t.has([x, 0, 2], 'oak_sign'), 'there is no sign')
          shot('the sign')
        },
        // From beside whoever wrote it. The server has no yes or no about the text of a block that has none, so the sign comes first.
        sees: async () => {
          await t.stand([x + 1.8, 0, first ? 3.9 : 1.1], [x + 0.5, 0.8, 2.5])
          const written = await until(async () => await t.has([x, 0, 2], 'oak_sign') && await t.test(`data block ${middle} {front_text:{messages:["Hello from"]}}`))
          await t.sleep(900)
          shot('the sign')
          expect(written, 'the server has no such text on the sign')
        },
        after: () => t.command(`setblock ${middle} minecraft:air`)
      })
      await act(`${who} writes a book`, turn, {
        before: () => holds('writable_book'),
        does: async () => {
          await t.client.rightClick()
          await t.sleep(900)
          t.display.type(`Dear ${other}, the cave is at 100 12`)
          await t.sleep(500)
          shot('writing a book')
          // Done, on the right below the page.
          await t.clickAt(fromTop(51, 206))
          await t.sleep(700)
          t.command(`item replace entity ${other} weapon.mainhand from entity ${t.name} weapon.mainhand`)
          await until(() => t.test(`items entity ${other} weapon.mainhand written_book`), 14000)
          t.command(`item replace entity ${t.name} weapon.mainhand from entity ${other} weapon.mainhand`)
          await t.sleep(700)
          await t.client.rightClick()
          await t.sleep(900)
          shot('the book signed')
          t.display.key('Escape')
          await t.sleep(300)
          expect(await t.test(`items entity ${t.name} weapon.mainhand written_book`), 'the book is not signed')
        },
        sees: async () => {
          await until(() => t.test(`items entity ${t.name} weapon.mainhand writable_book`))
          await t.sleep(700)
          await t.client.rightClick()
          await t.sleep(900)
          shot('reading it')
          await t.clickAt(fromTop(-51, 206))
          await t.sleep(400)
          t.display.type('Caves')
          await t.sleep(300)
          shot('signing it')
          await t.clickAt(fromTop(-51, 206))
          await t.sleep(400)
        }
      })
      await act(`${who} kills`, turn, {
        before: () => { holds('netherite_axe'); holds('copper_ingot 7', 'hotbar.3', other); t.command(`damage ${other} 19 minecraft:generic`) },
        does: async () => {
          await t.client.leftClick()
          await t.sleep(900)
          shot('killed')
          // What fell flies a few blocks, and can be picked up two seconds later.
          await t.sleep(1000)
          t.command(`execute at ${t.name} at @e[type=minecraft:item,distance=..9,limit=1,sort=nearest] run tp ${t.name} ~ ~ ~`)
          await until(() => has('copper_ingot'), 4000)
          shot('what was left')
          expect(await has('copper_ingot'), 'nothing was left of them')
        },
        sees: async () => {
          await t.sleep(1000)
          shot('killed')
          await t.sleep(1500)
          await t.clickAt(fromTop(0, Math.floor(t.display.height / GUI_SCALE / 4) + 82))
          expect(await t.seesGame(), 'no way back')
        }
      })
      await act(`${who} puts something on a shelf`, turn, {
        height: 0.5,
        // Its front is to whoever uses it first.
        before: () => { t.command(`setblock ${middle} minecraft:pale_oak_shelf[facing=${first ? 'north' : 'south'}]`); holds('copper_pickaxe') },
        // Shortly: a button that is held down takes it off again on a machine that is slow.
        does: async () => {
          await t.client.rightClick(10)
          await t.sleep(900)
          shot('on the shelf')
          expect(await t.test(`data block ${middle} Items[{id:"minecraft:copper_pickaxe"}]`), 'the shelf has no pickaxe')
          await until(() => has('copper_pickaxe', other))
          await t.sleep(700)
          shot('off the shelf')
        },
        // From beside the other one, on the same side of it.
        sees: async () => {
          await t.stand([x + 1.8, 0, first ? 3.9 : 1.1], [x + 0.5, 0.5, first ? 2.3 : 2.7])
          await until(() => t.test(`data block ${middle} Items[{id:"minecraft:copper_pickaxe"}]`))
          await t.sleep(1200)
          shot('on the shelf')
          await t.client.rightClick(10)
          await t.sleep(900)
          shot('off the shelf')
          expect(await has('copper_pickaxe'), 'the pickaxe has not come over')
        },
        after: () => t.command(`setblock ${middle} minecraft:air`)
      })
      await act(`${who} sits in a boat whose chest the other opens`, turn, {
        height: 0.4,
        before: () => {
          t.command(`summon minecraft:${CHEST_BOATS[turn]} ${x + 0.5} ${t.server.feet} 2.5 {Tags:["b${lane}"],Rotation:[90f,0f],Items:[{Slot:0b,id:"minecraft:resin_brick",count:5}]}`)
          t.command(`ride ${t.name} mount ${boat}`)
        },
        does: async () => {
          await t.sleep(900)
          shot('in a boat with a chest')
          await until(() => has('resin_brick', other))
          shot('the chest is empty')
        },
        sees: async () => {
          await t.sleep(900)
          shot('in a boat with a chest')
          // At its side, by the chest, as whoever sits in it would take the click.
          await t.stand(place(), [x + 1, 0.35, first ? 1.9 : 3.1])
          t.display.keyDown('shift')
          await t.sleep(300)
          await t.client.rightClick()
          await t.sleep(200)
          t.display.keyUp('shift')
          expect(await t.seesWindow(), 'no chest opened')
          await t.sleep(700)
          shot('what is in the chest')
          await t.click('chest', { chest: 0 }, 1, { held: 'shift' })
          await t.sleep(700)
          t.display.key('Escape')
          await t.sleep(400)
          expect(await has('resin_brick'), 'the bricks have not come over')
        },
        after: () => { t.command(`ride ${t.name} dismount`); t.command(`kill ${boat}`); t.command('kill @e[type=minecraft:item]') }
      })
      await act(`${who} rows the other`, turn, {
        before: () => { t.command(`fill ${x - 3} ${t.server.feet - 1} -3 ${x + 3} ${t.server.feet - 1} 9 minecraft:water`); t.command(`summon minecraft:${BOATS[turn]} ${x + 0.5} ${t.server.feet} 1.5 {Tags:["b${lane}"]}`) },
        does: async () => {
          t.command(`ride ${t.name} mount ${boat}`)
          await t.sleep(700)
          t.command(`ride ${other} mount ${boat}`)
          await t.sleep(1200)
          shot('in one boat')
          t.display.keyDown('w')
          await t.sleep(900)
          t.display.keyUp('w')
          await t.sleep(300)
          shot('rowed')
          await t.sleep(700)
          t.display.keyDown('shift')
          await t.sleep(300)
          t.display.keyUp('shift')
          await t.sleep(900)
          shot('the first is out')
          expect(await t.test(`entity ${other} as ${other} on vehicle if entity @s[tag=b${lane}]`), 'the other fell out with the first')
          t.command(`ride ${t.name} mount ${boat}`)
          await t.sleep(2000)
          shot('the other way round')
          t.command(`damage ${boat} 5 minecraft:player_attack by ${t.name}`)
          await t.sleep(1500)
          shot('the boat broke')
          expect(!await t.test(`entity ${boat}`), 'the boat is still there')
        },
        sees: async () => {
          for (const [ms, what] of [[2100, 'in one boat'], [1300, 'rowed'], [1400, 'the first is out'], [1900, 'the other way round'], [2100, 'the boat broke']]) {
            await t.sleep(ms)
            shot(what)
          }
        },
        after: () => {
          t.command(`kill ${boat}`)
          t.command(`fill ${x - 3} ${t.server.feet - 1} -3 ${x + 3} ${t.server.feet - 1} 9 minecraft:grass_block`)
        }
      })
    }
    await meet.all()
  }
}
