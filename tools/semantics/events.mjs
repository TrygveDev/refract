// Writes data/semantics/entity_events.json: which numbers of `entity_event` each entity acts on in each version. The server only
// sends the number, so an older game that shows a mob as another one does what that one does with it, or nothing.
//
//   node tools/semantics/events.mjs --raw <folder extract.mjs wrote> --jars <folder with the clients, as 1.8.9.jar, and 1.16.5.jar with 1.16.5.txt>
//
// It takes the clients, as the servers up to 1.16.5 have these methods taken out. The text beside one is Mojang's mappings, which 1.14.4 to
// 1.21.11 need. What every living thing acts on isn't in it. 1.14 to 1.14.3 have no names and are taken to be as 1.14.4.
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { entityTypes } from '../../tests/harness/lib/semantics.js'
import { PROTOCOLS } from '../../tests/harness/lib/versions.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : process.argv[i + 1] }
const [raw, jars] = [arg('raw'), arg('jars')]
if (!raw || !jars) throw new Error('usage: events.mjs --raw <folder> --jars <folder>')
const read = file => JSON.parse(fs.readFileSync(path.join(raw, file)))

const NAMED = 498
const work = read('sources.json').filter(s => s.protocol <= 404 || s.protocol >= NAMED)
const queue = work.filter(s => !fs.existsSync(path.join(raw, `${s.protocol}.events.json`)))
await Promise.all([0, 1].map(async () => {
  for (let s; (s = queue.shift());) {
    const [jar, names] = ['jar', 'txt'].map(end => path.join(jars, `${s.version}.${end}`))
    await new Promise((resolve, reject) => execFile('java', ['-Xmx512m', path.join(here, 'java', 'Events.java'), jar, fs.existsSync(names) ? names : '-', path.join(raw, `${s.protocol}.events.json`)],
      (error, _, stderr) => error ? reject(new Error(`${s.version}: ${stderr.slice(0, 500)}`)) : resolve()))
  }
}))

// What the entities were called when the game had a list of names and classes, where that isn't today's name without its underscores.
const OLD = {
  donkey: 'entityhorse', evoker: 'evocation_illager', evoker_fangs: 'evocation_fangs', falling_block: 'fallingsand', firework_rocket: 'fireworksrocketentity fireworks_rocket',
  horse: 'entityhorse', illusioner: 'illusion_illager', iron_golem: 'villagergolem villager_golem', magma_cube: 'lavaslime', minecart: 'minecartrideable', mooshroom: 'mushroomcow', mule: 'entityhorse',
  ocelot: 'ozelot', skeleton_horse: 'entityhorse', snow_golem: 'snowman', tnt: 'primedtnt', tnt_minecart: 'minecarttnt', vindicator: 'vindication_illager', wither: 'witherboss', zombie_horse: 'entityhorse', zombie_pigman: 'pigzombie'
}
const table = {}
for (const { protocol } of work) {
  const { types, classes } = read(`${protocol}.events.json`)
  const named = protocol >= NAMED
  const classOf = named ? read(`${protocol}.json`).entities : types
  for (const type of new Set([...entityTypes(protocol), ...Object.keys(table)])) {
    // Its class isn't among the entities the game can make by a name.
    if (type === 'player') continue
    let at = [type, type.replaceAll('_', ''), ...(OLD[type] ?? '').split(' ')].map(n => classOf[n]).find(Boolean)
    const numbers = new Set()
    for (; at && classes[at]; at = classes[at].parent) {
      const mine = Object.keys(classes[at].events ?? {}).map(Number)
      // 2 and 3 are that somebody is hurt and dies, which is where what every living thing does begins.
      if (named ? /\/(LivingEntity|Entity)$/.test(at) : mine.includes(2) && mine.includes(3)) break
      for (const n of mine) numbers.add(n)
    }
    const text = [...numbers].sort((a, b) => a - b).join(' ')
    const all = Object.values(table[type] ?? {})
    if ((all.at(-1) ?? '') !== text) (table[type] ??= {})[protocol === NAMED ? 477 : protocol] = text
  }
}
const lines = Object.entries(table).sort(([a], [b]) => a < b ? -1 : 1).map(([type, by]) => `  ${JSON.stringify(type)}: ${JSON.stringify(by)}`)
fs.writeFileSync(path.join(here, '..', '..', 'data', 'semantics', 'entity_events.json'), `{\n${lines.join(',\n')}\n}\n`)
console.log(lines.length, 'entities')
