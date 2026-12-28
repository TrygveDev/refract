// Several of Mojang's clients on one server, each another version of the game, who join it in the same second. Whatever
// Refract keeps for a player must stay that player's, also when it begins for all of them at once.

import { expect } from './player.js'
import { sceneFrom } from './scenarios.js'

/** The most clients one machine draws the game for. */
export const MOST = 5

/** What each is called. No name is the beginning of another, as the logs are searched for them. */
export const NAMES = ['RealAnna', 'RealBert', 'RealCora', 'RealDave', 'RealElla']
const COLORS = ['red', 'blue', 'yellow', 'lime', 'white']
// What Minecraft calls the same colors in a team, a text and the place of a team's own sidebar.
const TEXT_COLORS = ['red', 'blue', 'yellow', 'green', 'white']

/**
 * What a server with teams and scores sends about `names`: each in a team with a color and a word before and after the name, a
 * number under each name, hearts beside it in the player list, and a sidebar that only the first one's team sees.
 */
export const scoresOf = names => [
  ...names.flatMap((name, i) => [
    `team add side_${i}`,
    `team modify side_${i} color ${TEXT_COLORS[i]}`,
    `team modify side_${i} prefix {text:"[${i + 1}] ",color:"gold"}`,
    `team modify side_${i} suffix {text:" *",color:"aqua"}`,
    `team join side_${i} ${name}`
  ]),
  'scoreboard objectives add kills dummy {text:"kills",color:"light_purple"}',
  'scoreboard objectives add lives dummy "lives"',
  'scoreboard objectives modify lives rendertype hearts',
  'scoreboard objectives add own dummy {text:"Only side 1",color:"red"}',
  ...names.flatMap((name, i) => [`scoreboard players set ${name} kills ${10 + i}`, `scoreboard players set ${name} lives ${20 - 3 * i}`]),
  'scoreboard players set coins own 5',
  'scoreboard objectives setdisplay below_name kills',
  'scoreboard objectives setdisplay list lives',
  `scoreboard objectives setdisplay sidebar.team.${TEXT_COLORS[0]} own`
]

/** Where `size` players wait for each other. Nobody waits for one who has left. */
export function meeting (size) {
  let here = 0
  let left = 0
  let open
  let door = new Promise(resolve => { open = resolve })
  const look = () => {
    if (!here || here + left < size) return
    const all = open
    here = 0
    door = new Promise(resolve => { open = resolve })
    all()
  }
  return {
    all () {
      const mine = door
      here++
      look()
      return mine
    },
    leave () {
      left++
      look()
    }
  }
}

/** The same server for all of them: one question to its console at a time, and only `end` stops it. */
export function shared (server) {
  let last = Promise.resolve()
  return {
    ...server,
    ask: (...question) => {
      const answer = last.then(() => server.ask(...question))
      last = answer.catch(() => {})
      return answer
    },
    stop: async () => {},
    end: server.stop
  }
}

/**
 * What each of `names` does: with the others in a ring, say something, put down a block, and then leave and join
 * again in the same second, `rounds` times. They wait for each other between the checks and never in one, so that a
 * check that fails holds nobody up.
 */
export function together ({ names, meet, rounds = 3 }) {
  return async (t) => {
    const nr = names.indexOf(t.name)
    const others = names.filter(name => name !== t.name)
    const angle = 2 * Math.PI * nr / names.length
    const ring = (radius) => [0.5 + radius * Math.cos(angle), 0, 0.5 + radius * Math.sin(angle)]
    const block = ring(2).map(Math.floor)
    const color = `${COLORS[nr]}_wool`

    const play = async (when) => {
      t.command(`setblock ${t.at(block)} minecraft:air`)
      await t.give('hotbar.0', color)
      await meet.all()
      await t.check(`${when}: stand in a ring`, async () => {
        await t.stand(ring(4), [0.5, 1, 0.5])
        await t.sleep(2500)
        t.display.keyDown('Tab')
        await t.sleep(500)
        t.shot(`${when}, the others and their names`)
        t.display.keyUp('Tab')
      })
      const from = t.client.lines.length
      await meet.all()
      await t.check(`${when}: hear all of them`, async () => {
        await t.client.say(`${when} from ${t.name}`)
        for (const name of [t.name, ...others]) await t.client.waitFor(new RegExp(`\\[CHAT\\].*${when} from ${name}`), 15000, from)
      })
      await t.check(`${when}: look at the ground`, async () => {
        t.display.key('1')
        await t.stand(ring(4), [block[0] + 0.5, 0, block[2] + 0.5])
        await t.sleep(1000)
      })
      await meet.all()
      await t.check(`${when}: put down ${color}`, async () => {
        await t.client.rightClick()
        await t.sleep(1500)
        expect(await t.has(block, color), 'the server has no such block there')
      })
      await meet.all()
      await t.check(`${when}: see all the blocks`, async () => {
        await t.stand(ring(5), [0.5, 0, 0.5])
        await t.sleep(1500)
        t.shot(`${when}, everybody's block`)
      })
    }

    await play('first')
    await meet.all()
    // From here on: whoever joins again gets all of it with the join.
    await t.check('teams and scores', async () => {
      if (!nr) for (const command of scoresOf(names)) t.command(command)
      await t.stand(ring(4), [0.5, 1, 0.5])
      await t.sleep(2500)
      t.shot('the others with their teams and scores')
    })
    for (let round = 1; round <= rounds; round++) {
      await meet.all()
      await t.check(`round ${round}: leave`, () => t.leave())
      let began = Date.now()
      // One who fails before the others are ready still has to be there, or they would wait for good.
      let waited = false
      const ready = async () => {
        waited = true
        await meet.all()
        began = Date.now()
      }
      await t.check(`round ${round}: join with the others`, async (notes) => {
        await t.enter({ ready, joined: () => { notes.joinedMs = Date.now() - began } })
      })
      if (!waited) await meet.all()
      await play(`round ${round}`)
    }
    await meet.all()
    await t.check('all of them are in the game', async () => {
      const list = await t.server.ask('list', /players online/)
      const lost = names.filter(name => !list.includes(name))
      expect(!lost.length, `the server doesn't list ${lost.join(', ')}`)
    })
    // Nobody goes before all have asked.
    await meet.all()
  }
}

// So far apart that nobody is in another's body. They still see nearly the same.
const APART = 0.75

/**
 * What the player with number `nr` does in `scene`: the steps they all have, by the same numbers. The console does a thing once, for the first of them, unless it is
 * about `{player}`. The others wait for as long.
 */
export function partOf (scene, nr) {
  const odd = Object.keys(scene).filter(k => !['commands', 'steps', 'shots'].includes(k))
  if (odd.length) throw new Error(`a scene for several players has commands, steps and shots, and this one has ${odd.join(', ')}`)
  const mine = (command) => !nr || command.includes('{player}')
  return {
    ...scene,
    commands: (scene.commands ?? []).map(command => mine(command) ? command : 'list'),
    steps: (scene.steps ?? []).map(step => {
      if (step.command && !mine(step.command)) return { wait: 100 }
      return step.film ? { ...step, commands: step.commands.filter(one => typeof one === 'number' || mine(one)) } : step
    })
  }
}

/** A scene that all of `names` play beside each other, each step at the same time. */
export const sceneForAll = (scene) => ({ names, meet }) => {
  const parts = names.map((_, nr) => sceneFrom(partOf(scene, nr)))
  return async (t) => {
    const nr = names.indexOf(t.name)
    const aside = (nr - (names.length - 1) / 2) * APART
    await parts[nr](Object.assign(Object.create(t), {
      check: async (...one) => { await meet.all(); return t.check(...one) },
      // To the side of where they look.
      stand: ([x, y, z], look) => {
        const [dx, dz] = [look[0] - x, look[2] - z]
        const far = Math.hypot(dx, dz) || 1
        return t.stand([x - dz / far * aside, y, z + dx / far * aside], look)
      }
    }))
    await meet.all()
  }
}
