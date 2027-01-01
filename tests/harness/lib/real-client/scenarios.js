// What a real client is made to do. Each scenario gets the player from player.js.

import fs from 'node:fs'
import path from 'node:path'
import { showEntities } from './entities.js'
import { startFilm } from './film.js'
import { clickAll } from './clicks.js'
import { showGallery } from './gallery.js'
import { hears, playSounds } from './heard.js'
import { readPng, shining } from './picture.js'
import { expect, fromMiddle, slotPoint } from './player.js'
import { restart } from './restart.js'
import { tour } from './tour.js'

/**
 * Looks around, says something, walks a little and stays for a while. A server sends a keep-alive every 15 seconds, and throws out
 * who hasn't answered one by the next. A client leaves when nothing has come for 30. So 35 seconds see both.
 */
export async function join (t, { stayMs = 35000 } = {}) {
  await t.check('stand in the world', async () => {
    await t.stand([0.5, 0, 0.5], [6, 0, 6])
    await t.sleep(2000)
    t.shot('spawn')
    t.display.key('F3')
    await t.sleep(1500)
    t.shot('debug screen')
    t.display.key('F3')
  })
  await t.check('say something', async () => {
    const from = t.server.lines.length
    await t.client.say('hello from a real client')
    await t.server.waitFor(/hello from a real client/, 5000, from)
    await t.sleep(500)
    t.shot('chat')
  })
  await t.check('walk', async (notes) => {
    await t.stand([0.5, 0, 0.5], [0.5, 1.6, 10])
    t.display.keyDown('w')
    await t.sleep(1500)
    t.display.keyUp('w')
    await t.sleep(1000)
    t.shot('walked')
    // Mojang's older servers have no command that says where a player is.
    if (t.server.modern) {
      const at = /\[(-?[\d.]+)d, (-?[\d.]+)d, (-?[\d.]+)d\]/.exec(await t.server.ask(`data get entity ${t.name} Pos`, /entity data/))
      notes.blocks = Math.round((Number(at?.[3]) - 0.5) * 10) / 10
      expect(notes.blocks >= 3, `the server has the player ${notes.blocks} blocks on`)
    }
  })
  await t.check(`stay for ${Math.round(stayMs / 1000)} seconds`, async () => {
    await t.sleep(stayMs)
    expect(t.client.alive(), 'the client ended')
    const list = await t.server.ask('list', /players online/)
    expect(list.includes(t.name) || await t.server.waitFor(new RegExp(t.name), 2000, t.server.lines.length - 3), 'the server no longer lists the player')
    t.shot('after the stay')
  })
}

const PLAYER = [0.5, 0, 0.5]
// Two blocks east of the player, at the height of the feet, with grass under it.
const TARGET = [2, 0, 0]
const TARGET_MIDDLE = [2.5, 0.5, 0.5]

/** The things the owner did within minutes of joining, in survival. */
export async function survival (t) {
  const { server, client, display } = t
  const reset = async () => {
    server.command(`setblock ${t.at(TARGET)} minecraft:air`)
    server.command('kill @e[type=!minecraft:player]')
    server.command(`clear ${t.name}`)
    await t.stand(PLAYER, TARGET_MIDDLE)
  }

  for (const [block, ms] of [['birch_log', 3000], ['oak_planks', 3000], ['dirt', 750], ['sand', 750], ['birch_leaves', 300], ['cobblestone', 10000]]) {
    await t.check(`dig ${block}`, async (notes) => {
      await reset()
      server.command(`setblock ${t.at(TARGET)} minecraft:${block}`)
      await t.sleep(700)
      t.shot(`${block} placed`)
      display.buttonDown(1)
      try {
        await t.sleep(ms / 2)
        t.shot(`${block} half dug`)
        notes.ms = Math.round(ms / 2) + await t.until(`${block} breaking on the server`, () => t.has(TARGET, 'air'), ms * 2 + 3000)
      } finally { display.buttonUp(1) }
      await t.sleep(700)
      t.shot(`${block} dug`)
    })
  }

  await t.check('pick up what was dug', async (notes) => {
    await reset()
    server.command(`setblock ${t.at(TARGET)} minecraft:birch_log`)
    await t.sleep(500)
    display.buttonDown(1)
    try { await t.until('the log breaking', () => t.has(TARGET, 'air'), 9000) } finally { display.buttonUp(1) }
    display.keyDown('w')
    await t.sleep(1200)
    display.keyUp('w')
    await t.sleep(1000)
    notes.count = await t.count('birch_log')
    t.shot('picked up')
    expect(notes.count === 1, `the server says the player has ${notes.count} birch logs`)
    await t.sameInventory('picked up')
  })

  await t.check('drop one, then the rest', async (notes) => {
    await reset()
    await t.give('hotbar.0', 'birch_log 16')
    display.key('1')
    await t.sleep(300)
    t.shot('sixteen logs')
    display.key('q')
    await t.sleep(700)
    notes.afterOne = await t.count('birch_log')
    t.shot('one dropped')
    display.keyDown('ctrl')
    display.key('q')
    display.keyUp('ctrl')
    await t.sleep(700)
    notes.afterAll = await t.count('birch_log')
    t.shot('all dropped')
    expect(notes.afterOne === 15 && notes.afterAll === 0, `the server counts ${notes.afterOne}, then ${notes.afterAll}`)
    await t.sameInventory('all dropped')
  })

  await t.check('place a block', async () => {
    await reset()
    await t.give('hotbar.0', 'birch_planks 5')
    display.key('1')
    await t.stand(PLAYER, [2.5, 0, 0.5])
    await client.rightClick()
    await t.sleep(700)
    t.shot('planks placed')
    expect(await t.has(TARGET, 'birch_planks'), 'the server has no planks there')
    expect(await t.count('birch_planks') === 4, 'the server did not take one from the hand')
  })

  await t.check('move an item into a chest', async (notes) => {
    await reset()
    server.command(`setblock ${t.at(TARGET)} minecraft:chest[facing=west]{Items:[{Slot:0b,id:"minecraft:emerald",count:5}]}`)
    await t.give('hotbar.0', 'birch_planks 5')
    await t.sleep(500)
    t.shot('chest closed')
    await client.rightClick()
    await t.sleep(1200)
    t.shot('chest open')
    await t.click('chest', { hotbar: 0 })
    t.shot('planks on the cursor')
    await t.click('chest', { chest: 1 })
    await t.click('chest', { chest: 0 })
    await t.click('chest', { hotbar: 3 })
    display.pointer(5, 5)
    await t.sleep(400)
    t.shot('chest after moving')
    display.key('Escape')
    await t.sleep(700)
    t.shot('chest closed again')
    notes.emeralds = await t.count('emerald')
    notes.planks = await t.count('birch_planks')
    expect(notes.emeralds === 5 && notes.planks === 0, `the player has ${notes.emeralds} emeralds and ${notes.planks} planks`)
    expect(await t.test(`items entity ${t.name} hotbar.3 minecraft:emerald`), 'the emeralds are not in the fourth slot of the hotbar')
    expect(await t.test(`items block ${t.at(TARGET)} container.1 minecraft:birch_planks`), 'the planks are not in the second slot of the chest')
    await t.sameInventory('after the chest')
  })

  await t.check('put out a fire', async () => {
    await reset()
    const above = [TARGET[0], TARGET[1] + 1, TARGET[2]]
    server.command(`setblock ${t.at(TARGET)} minecraft:netherrack`)
    server.command(`setblock ${t.at(above)} minecraft:fire`)
    await t.stand(PLAYER, [2.5, 1.05, 0.5])
    await t.sleep(500)
    t.shot('fire')
    await client.leftClick()
    await t.sleep(800)
    t.shot('fire put out')
    expect(await t.has(above, 'air'), 'the fire still burns on the server')
    expect(await t.has(TARGET, 'netherrack'), 'the netherrack is gone')
  })

  await t.check('open the inventory', async () => {
    await reset()
    await t.give('hotbar.0', 'birch_log 3')
    await t.give('inventory.0', 'oak_planks 7')
    display.key('e')
    await t.sleep(1000)
    t.shot('inventory')
    display.key('Escape')
    await t.sleep(400)
  })
  await reset()
}

const chunksOf = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

/** Rows of up to seven blocks on the grass in front of the player, one picture a row. */
async function showBlocks (t, blocks, on) {
  // On the ground every other block is left free, so no block hides or joins the next.
  const place = (i) => [-6 + i * 2, 0, -4]
  for (const [n, row] of chunksOf(blocks, 7).entries()) {
    await t.check(`blocks ${n + 1}: ${row.join(', ')}`, async () => {
      for (const [i, block] of row.entries()) {
        const [x, y, z] = place(i)
        t.command(`setblock ${t.at([x, y - 1, z])} minecraft:${on}`)
        t.command(`setblock ${t.at([x, y, z])} minecraft:${block}`)
      }
      await t.stand([0.5, 0, 1.5], [0.5, 0.8, -4])
      await t.sleep(1500)
      t.shot(`blocks ${n + 1}`)
      const gone = []
      for (const [i, block] of row.entries()) if (!await t.has(place(i), block)) gone.push(block)
      for (const i of row.keys()) t.command(`setblock ${t.at(place(i))} minecraft:air`)
      expect(!gone.length, `the server did not keep ${gone.join(', ')}`)
    })
  }
}

/** Chests full of items, 27 a picture, then the pointer on each item whose name is asked for. */
async function showItems (t, items, names) {
  const at = [2, 0, 0]
  for (const [n, page] of chunksOf(items, 27).entries()) {
    await t.check(`items ${n + 1}: ${page.join(', ')}`, async () => {
      t.command(`setblock ${t.at(at)} minecraft:chest[facing=west]`)
      for (const [slot, item] of page.entries()) t.command(`item replace block ${t.at(at)} container.${slot} with minecraft:${item}`)
      await t.stand([0.5, 0, 0.5], [2.5, 0.5, 0.5])
      await t.client.rightClick()
      await t.sleep(1200)
      t.display.pointer(5, 5)
      await t.sleep(300)
      t.shot(`items ${n + 1}`)
      if (names) {
        for (const [slot, item] of page.entries()) {
          t.display.pointer(...slotPoint(t.display, 'chest', { chest: slot }))
          await t.sleep(300)
          t.shot(`item ${item}`)
        }
      }
      t.display.key('Escape')
      await t.sleep(500)
      t.command(`setblock ${t.at(at)} minecraft:air`)
      t.command('kill @e[type=minecraft:item]')
    })
  }
}

/**
 * A scene somebody asked for. `scene` is `{ world, own, commands, gallery, pages, clicks, blocks, on, items, names, sounds, steps, shots }`,
 * each part optional and played in that order. See docs/dev/REAL_CLIENTS.md.
 */
export function sceneFrom (scene) {
  const known = ['world', 'protected', 'beside', 'files', 'data_packs', 'operator', 'menu', 'subtitles', 'max_fps', 'mipmaps', 'fast_graphics', 'view', 'own', 'players_own', 'slow', 'players', 'errors', 'commands', 'gallery', 'pages', 'clicks', 'entities', 'blocks', 'on', 'items', 'names', 'sounds', 'steps', 'shots']
  const odd = Object.keys(scene).filter(k => !known.includes(k))
  if (odd.length) throw new Error(`a scene has no ${odd.join(', ')}; it has ${known.join(', ')}`)
  const before = (scene.commands ?? []).map(command => ({ command }))
  const steps = [...(scene.steps ?? [])]
  for (const s of scene.shots ?? []) steps.push({ stand: s.from, look: s.look }, { wait: s.wait ?? 1000 }, { shot: s.name })
  return async (t) => {
    await play(t, before)
    if (scene.gallery) await showGallery(t, scene.gallery, scene.pages)
    if (scene.clicks) await clickAll(t, scene.clicks)
    if (scene.entities) await showEntities(t, scene.entities)
    if (scene.blocks) await showBlocks(t, scene.blocks, scene.on ?? 'grass_block')
    if (scene.items) await showItems(t, scene.items, scene.names)
    if (scene.sounds) await playSounds(t, scene.sounds)
    await play(t, steps)
  }
}

// How far the player turns with a pixel of the mouse, in degrees, as it is set when a game starts for the first time.
const PIXEL = 0.15

/** Turns the player with the mouse, so many degrees to the right and down, over `ms`. */
async function turn ({ display, sleep }, by, ms) {
  const steps = Math.max(1, Math.round(ms / 50))
  const began = Date.now()
  let at = [0, 0]
  for (let n = 1; n <= steps; n++) {
    const to = by.map(degrees => Math.round(degrees / PIXEL * n / steps))
    display.moves(to[0] - at[0], to[1] - at[1])
    at = to
    await sleep(began + ms * n / steps - Date.now())
  }
}

const BUTTONS = { left: 1, middle: 2, right: 3 }

/**
 * Sends the player a line of chat every `every` milliseconds, and `end` gives how many milliseconds later each was in the game's log: how long what the
 * server says takes to arrive just then. -1 is one that never came, and those that were still on their way are left out.
 */
export function howLate ({ client, server, name }, every) {
  const [sent, came] = [[], []]
  let seen = client.lines.length
  const look = () => {
    for (; seen < client.lines.length; seen++) {
      const n = /CHAT\] late (\d+)/.exec(client.lines[seen])?.[1]
      if (n) came[n] ??= Math.round(performance.now() - sent[n])
    }
  }
  const watch = setInterval(look, 5)
  const says = setInterval(() => { sent.push(performance.now()); server.command(`tellraw ${name} "late ${sent.length - 1}"`) }, every)
  return {
    end () {
      look()
      clearInterval(watch)
      clearInterval(says)
      const now = performance.now()
      return sent.map((at, n) => came[n] ?? (now - at < 1000 ? null : -1)).filter(ms => ms !== null)
    }
  }
}

/** What `howLate` measured, in short: the usual one, and the longest before and from line `at` on. One that never came counts as the longest there is. */
function lateness (each, at) {
  const all = each.map(ms => ms < 0 ? Infinity : ms)
  const most = (list) => Math.max(0, ...list)
  return { 'chat late, ms': [...all].sort((a, b) => a - b)[all.length >> 1], 'the most before': most(all.slice(0, at)), 'the most from then on': most(all.slice(at)) }
}

/** Plays steps one after another. The first key of a step says what it does. */
async function play (t, steps) {
  const { display, client, server } = t
  // Where in the client's log the last thing was done that can make a sound.
  let from = 0
  let film = null
  // What must not shine through in the pictures from here on, and how much of each did.
  let shines = null
  let shone = []
  for (const [i, step] of steps.entries()) {
    const [kind] = Object.keys(step)
    if (!['wait', 'shot', 'hears'].includes(kind)) from = client.lines.length
    await t.check(`step ${i + 1}: ${JSON.stringify(step).slice(0, 120)}`, async (notes) => {
      switch (kind) {
        case 'command': server.command(step.command.replaceAll('{player}', t.name)); await t.sleep(100); break
        case 'stand': await t.stand(step.stand, step.look); break
        case 'wait': await t.sleep(step.wait); break
        case 'shot': {
          const file = t.shot(step.shot)
          if (shines) shone.push(Object.assign(notes, shining(readPng(fs.readFileSync(path.join(t.shotsDir, file))), shines.item, shines.picture)))
          break
        }
        case 'shines': [shines, shone] = [step.shines, []]; break
        case 'shone': {
          Object.assign(notes, { dots: shone.reduce((sum, s) => sum + s.dots, 0), patches: shone.filter(s => s.patch >= 20).length, pictures: shone.length })
          shines = null
          expect(notes.dots <= step.shone.dots && notes.patches <= step.shone.patches, `the item shines through on ${notes.dots} dots, and as a patch in ${notes.patches} of ${notes.pictures} pictures`)
          break
        }
        case 'film':
          notes.ms = await t.film(step.film, step.part ?? [480, 270], async () => {
            for (const one of step.commands) await (typeof one === 'number' ? t.sleep(one) : server.command(one.replaceAll('{player}', t.name)))
          })
          break
        case 'hears': notes.heard = await hears(t, step.hears, from, step.within, step.times); break
        case 'packs': {
          // One it fetches while the player goes on, or that it has them already. Neither may stop the game to load everything.
          const late = step.late && howLate(t, step.late)
          const began = Date.now()
          // How many there were before the discs can differ after an update: the older Refract may have made the same file of the sounds.
          const [count, want] = step.packs === 'discs' ? [t.discs, 1] : [t.packs, step.packs]
          while (count() < want && Date.now() - began < (step.within ?? 60000)) await t.sleep(50)
          notes.ms = Date.now() - began
          await t.sleep(step.then ?? 5000)
          Object.assign(notes, { packs: count(), loads: t.loads(from) })
          if (late) Object.assign(notes, lateness(late.end(), Math.floor(notes.ms / step.late)))
          expect(notes.packs === want && !notes.loads, `the game has fetched ${notes.packs} packs${want === step.packs ? '' : ' of discs'} and loaded them ${notes.loads} times meanwhile`)
          break
        }
        // The pack with the largest music discs too, which the server makes when a player of a game that holds one pack has met one of them.
        case 'larger': notes.ms = await t.largerMade(step.larger); break
        case 'breaks': t.breaksOff(step.breaks); break
        case 'answers': t.answers(step.answers); break
        case 'restart': notes.ms = await t.throughRestart(); break
        case 'update': notes.ms = await t.throughUpdate(); break
        case 'forget': fs.rmSync(path.join(client.game, step.forget), { recursive: true, force: true }); break
        case 'key': display.key(step.key); await t.sleep(300); break
        case 'hold': display.keyDown(step.hold); await t.sleep(step.ms); display.keyUp(step.hold); break
        case 'press': (BUTTONS[step.press] ? display.buttonDown(BUTTONS[step.press]) : display.keyDown(step.press)); break
        case 'release': (BUTTONS[step.release] ? display.buttonUp(BUTTONS[step.release]) : display.keyUp(step.release)); break
        case 'turn': await turn(t, step.turn, step.ms ?? 0); break
        case 'other': await (typeof step.other === 'string' ? t.other.does(step.other) : step.other.rows ? t.other.row(step.other) : step.other.says ? t.other.says(t, step.other.says) : t.other.stands(t, step.other)); break
        case 'left':
        case 'middle':
        case 'right':
          if (step.held) { display.keyDown(step.held); await t.sleep(300) }
          await client[`${kind}Click`](step[kind], step.shot && (() => t.shot(step.shot)))
          if (step.held) display.keyUp(step.held)
          break
        case 'click': await t.click(step.click, step.slot, step.button, step); break
        case 'point': await t.clickAt(fromMiddle(display, step.point), step.button, step); break
        case 'quick': await t.quick(step.quick, step.slots, step.gap ?? 150, step.shot, step); break
        case 'drag': await t.drag(step.drag, step.slots, step.button, step); break
        case 'say': await client.say(step.say); break
        case 'type': display.type(step.type); await t.sleep(300); break
        case 'chat': await t.clickInChat(step.chat); break
        case 'question': await t.question(); break
        case 'update': notes.ms = await t.throughUpdate(); break
        case 'rejoin': for (let n = 0; n < step.rejoin; n++) await t.leaveAndJoin(); break
        case 'return':
          expect(t.isOut(), 'the player was not thrown out')
          for (let n = 1; n <= step.return && t.isOut(); n++) notes[`try ${n}`] = await t.returnAndSee()
          expect(!t.isOut(), 'the player never got in again')
          break
        case 'record': {
          const running = startFilm(display, t.shotsDir, step.record)
          let seen = server.lines.length
          const marks = step.marks && new RegExp(step.marks)
          const watch = marks && setInterval(() => { for (; seen < server.lines.length; seen++) if (marks.test(server.lines[seen])) running.mark() }, 5)
          const late = step.late && howLate(t, step.late)
          film = { cut: async () => { clearInterval(watch); const cut = await running.cut(); return late ? { ...cut, late: late.end() } : cut } }
          break
        }
        case 'cut': {
          expect(film, 'no film to cut')
          Object.assign(notes, await film.cut())
          film = null
          for (const file of notes.files) t.filmed(file)
          break
        }
        case 'expect': expect(await t.test(step.expect.replaceAll('{player}', t.name)), 'the server says no'); break
        default: throw new Error(`unknown step ${kind}`)
      }
    }, { out: kind === 'return' })
  }
  await film?.cut()
}

export const SCENARIOS = { join, survival, tour, restart }
