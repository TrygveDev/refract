// docs/ENTITIES.md, written from the table of lib/entity-table.js.

import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from './paths.js'
import { PROTOCOLS, RELEASES } from './versions.js'
import { FITS, fits, NEWEST } from './entity-table.js'
import { asAnother, BESIDE, SEEN } from './entity-looks.js'
import { enumNames } from './semantics.js'

export const PAGE = path.join(repoRoot(), 'docs', 'ENTITIES.md')
const newest = RELEASES.get(NEWEST).at(-1)
/** Which mobs each version's pack shows as themselves over their stand-ins, which it shows only the young of, and which only some kinds of, as the game has the others (tools/textures/mobs.js). */
const PACKS = JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools', 'textures', 'made.json'), 'utf8')).packs

// The English names, from the engine's own table.
const english = new Map([...fs.readFileSync(path.join(repoRoot(), 'engine', 'mappings', 'mobs.calx'), 'utf8').matchAll(/^ {4}\("(\w+)", "(.*)", \d+\),$/gm)].map(m => [m[1], m[2]]))
const WORDS = { potion: 'Splash Potion', boat: 'Oak Boat', chest_boat: 'Oak Boat with Chest', zombie_pigman: 'Zombie Pigman', breeze_wind_charge: 'Wind Charge of a breeze' }
const called = type => WORDS[type] ?? english.get(type) ?? type.replaceAll('_', ' ')
const beside = (row, protocol) => BESIDE.find(b => b.type.test(row.type) && b.as === row.as && protocol >= b.from && protocol < b.to)?.called

/** `[47, 107, 340]` as `1.8 to 1.9, 1.12.2`: runs of clients that follow each other. */
export function clients (protocols) {
  const runs = []
  for (const p of [...protocols].sort((a, b) => a - b)) {
    const at = PROTOCOLS.indexOf(p)
    if (runs.length && runs.at(-1)[1] === at - 1) runs.at(-1)[1] = at
    else runs.push([at, at])
  }
  return runs.map(([a, b]) => {
    const [first, last] = [RELEASES.get(PROTOCOLS[a])[0], RELEASES.get(PROTOCOLS[b]).at(-1)]
    return first === last ? first : `${first} to ${last}`
  }).join(', ')
}

const size = b => b.map(n => Math.round(n * 100) / 100).join(' × ')
const lines = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n')
/** Gathers `[key, protocol]` pairs into a Map from key to its protocols. */
const gather = pairs => { const out = new Map(); for (const [k, p] of pairs) (out.get(k) ?? out.set(k, []).get(k)).push(p); return out }

/** How many entities a client has itself, has stand-ins for, and does not see. */
export function counts (rows) {
  const other = rows.filter(r => r.spawned && !r.itself)
  const fit = other.filter(r => fits(r.box, r.real)).length
  return { itself: rows.filter(r => r.itself).length, fit, other: other.length - fit, none: rows.filter(r => !r.spawned).length }
}

const gear = (type, slot) => ({ hand: 'what it holds', armor: 'armour', saddle: 'saddle' })[slot] ?? (/llama/.test(type) ? 'carpet' : type === 'happy_ghast' ? 'harness' : 'armour')

// What is lost, one row an entity: `[name, 'baby (1.8 to 1.21.1); colour (...)']`.
function losses (table, which) {
  const all = new Map()
  for (const [protocol, rows] of table) {
    for (const row of rows.filter(which)) {
      const words = new Set(Object.entries(row.lost).flatMap(([kind, list]) => list.map(l => kind === 'wears' ? gear(row.type, l) : SEEN[kind][l.field])))
      if (row.made?.lost) words.add(row.made.lost)
      for (const w of words) (all.get(row.type) ?? all.set(row.type, []).get(row.type)).push([w, protocol])
    }
  }
  return [...all].sort(([a], [b]) => called(a).localeCompare(called(b), 'en')).map(([type, pairs]) => {
    // What goes on the same clients goes together.
    const by = gather([...gather(pairs)].map(([word, ps]) => [clients(ps), word]))
    return [called(type), [...by].map(([where, words]) => `${words.join(', ')} (${where})`).join('; ')]
  })
}

// What a player rides and steers, the kinds of one sort once. Their own game moves it when it knows how, and
// it does with any of these. 1.8 never moves a mount (engine/mounts.calx).
const RIDDEN = ['horse', 'camel', 'pig', 'strider', 'oak_boat', 'bamboo_raft', 'happy_ghast', 'nautilus']
const STEERS = new Set([...RIDDEN, 'donkey', 'mule', 'boat'])

/** `[mount, whose game moves it, for which the server does]`, from what each client has it as. */
export function movers (table) {
  return RIDDEN.map(type => {
    const as = p => table.get(p).find(r => r.type === type)?.as
    const own = [...table.keys()].filter(p => p >= 107 && STEERS.has(as(p)))
    return [called(type), clients(own), clients([...table.keys()].filter(p => !own.includes(p)))]
  })
}

export function page (table) {
  const groups = []
  for (const [protocol, rows] of table) {
    const c = counts(rows)
    if (groups.length && JSON.stringify(groups.at(-1).c) === JSON.stringify(c)) groups.at(-1).ps.push(protocol)
    else groups.push({ c, ps: [protocol] })
  }
  const types = table.get(PROTOCOLS[0]).map(r => r.type)
  const row = (type, protocol) => table.get(protocol).find(r => r.type === type)
  const always = types.filter(t => [...table.keys()].every(p => row(t, p).itself))
  const shown = types.filter(t => !always.includes(t)).sort((a, b) => called(a).localeCompare(called(b), 'en')).map(type => {
    const older = [...table.keys()].filter(p => !row(type, p).itself)
    const own = [...table.keys()].filter(p => row(type, p).itself)
    const by = gather(older.map(p => {
      const r = row(type, p)
      return [r.spawned ? `${r.made?.called ?? beside(r, p) ?? called(r.as)}${fits(r.box, r.real) ? '' : `, **${size(r.box)}**`}` : '**not shown**', p]
    }))
    const names = older.filter(p => row(type, p).named)
    return [called(type), size(row(type, PROTOCOLS[0]).real), RELEASES.get(own[0] ?? NEWEST)[0], [...by].map(([as, ps]) => `${as} (${clients(ps)})`).join('; '), names.length ? names.length === older.length ? 'yes' : clients(names) : '']
  })
  const poses = [...enumNames('pose', NEWEST).values()].map(name => {
    const first = PROTOCOLS.find(p => p >= 477 && [...enumNames('pose', p)?.values() ?? []].includes(name))
    return [name.toLowerCase().replaceAll('_', ' '), RELEASES.get(first)[0]]
  })

  return `<!-- GENERATED by tests/harness/bin/entities.js. Do not edit by hand. -->

# Every entity on every version

Find your version to see which mobs, boats and other entities your game can show. We check each of the ${types.length} entity types from ${newest}.
For each one we send the spawn, every data value and the equipment it can wear through the same steps as a player connection.

These results are **schema-checked**. We read the data the way your game does. That cannot tell us how an entity looks, moves or sounds,
or whether your game interprets each value the same way. Sizes are hitboxes from each version's jar through 1.13.2 and from minecraft-data after that.

See [how to run the check](dev/TESTING.md#every-entity), [known problems](dev/ROADMAP.md) and
[what we saw in Mojang's own game](dev/TESTING.md#real-client-checks).

## How many

- **Itself** means your game has the entity. This includes older versions that treat it as a variant. A donkey was a kind of horse through 1.10.2, and a birch boat a kind of boat through 1.21.1.
- A **stand-in** is an entity your game shows in its place. We count it as the same size if both width and height are within ${Math.round((FITS - 1) * 100)} % of the original. This matters when you aim or hit.

${lines(['Client', 'Itself', 'Stand-in of its size', 'Stand-in of another size', 'Not shown'], groups.map(({ c, ps }) => [clients(ps), c.itself, c.fit, c.other, c.none]))}

## With the pack

If you accept [the resource pack](../plugin/README.md#newer-textures), some newer mobs look like themselves.
The stand-in is still there, hidden. Its size determines where your clicks and hits land. See [how Refract draws these mobs](dev/MOB_LOOKS.md).

Two cases work differently.

- An ice ball uses a snowball, or an egg on 1.20.5 to 1.21.3. Both look like the item they carry.
- A mannequin uses a player with the same skin, gear and pose. From 1.19.4 you also see its name and the line below it in the right place.

${lines(['Entity', 'Shown as itself on'], [...gather(PACKS.flatMap(p => p.protocols.flatMap(id => [...p.mobs ?? [], ...asAnother(id)].map(type => [type, id]))))].map(([type, ps]) => [called(type), clients(ps)]).sort(([a], [b]) => a.localeCompare(b, 'en')))}
${[...gather(PACKS.flatMap(p => (p.young ?? []).flatMap(type => p.protocols.map(id => [type, id]))))].map(([type, ps]) => `\nOn ${clients(ps)}, only the young ${called(type).toLowerCase()} looks like itself.`).join('')}
${[...gather(PACKS.flatMap(p => (p.kinds ?? []).flatMap(type => p.protocols.map(id => [type, id]))))].map(([type, ps]) => `\nA ${called(type).toLowerCase()} of a cold or a warm place looks so too, on ${clients(ps)}.`).join('')}

## What each one is shown as

${always.length} are themselves on every client: ${always.map(called).sort((a, b) => a.localeCompare(b, 'en')).join(', ')}.

If your version is older than **Itself from**, you see the stand-in under **Before that**. A size in bold differs from the original.
**Name** tells you whether the real name appears when you aim at it. Only mobs and boats get name tags.

${lines(['Entity', 'Size', 'Itself from', 'Before that', 'Name'], shown)}

## What an entity's own game can't show

Your game has these entities but cannot show some newer features or behavior.

${lines(['Entity', 'Lost'], losses(table, r => r.itself))}

## What a stand-in doesn't show

${lines(['Entity', 'Lost'], losses(table, r => r.spawned && !r.itself))}

## Riding

From 1.9 on, your game moves the mount you steer and reports its position to the server.
When your game cannot do that, the server uses the same rules, the keys you press and the direction you face.

${lines(['Mount', 'The player\'s game moves it', 'The server moves it'], movers(table))}

When the server moves your mount, speed, distance and jump height match the newest game. You see your key presses take effect one round trip later.
The server moves minecarts for everyone.

On 1.8.9 we measured the time from a key press to the first movement on screen. It took 0.06 to 0.16 seconds without added delay.
With a round trip of 100 ms it mostly took 0.15 to 0.27 seconds. Horses had the same delay on 1.8 servers. Boats responded sooner because 1.8 moved them itself.

- On 1.8, turn a boat with the left and right keys, as in the newest game. Looking around no longer steers it.
- On 1.8, camels walk and dash. They cannot run because 1.8 does not send the sprint key while you ride.
- On 1.9 to 1.19.2, your game treats a camel as a horse. Pressing jump makes it hop instead of dashing.
- Press the inventory key while riding a nautilus to open its window. From 1.9 you also see its hearts and dash bar. On 1.8 it cannot dash.

## Poses

If your game lacks a pose, Refract sends the standing pose. Before 1.14, games use flags for sneaking, gliding and, from 1.13, swimming.

${lines(['Pose', 'From'], poses)}

## Fighting

The server uses the newest combat rules for everyone. Refract translates what you send and see. The same hit deals the same damage on 1.8 and 26.4.

- **Wait between hits, even on 1.8.** A quick second hit does little damage. A sword takes about 0.6 seconds to recharge and an axe takes a second or more. On 1.8, Refract shows a thin line under the crosshair while your weapon recharges. Server titles hide it. You can turn it off with [\`attack_cooldown_1_8\`](../plugin/README.md#settings).
- **Use a shield to block.** A sword alone offers no protection. On 1.8 a shield looks like a sword. Hold the right mouse button to raise it. That also raises a shield in your off hand when you hold a sword in your main hand.
- **On 1.21.10 and older, aim a spear from 2 to 3 blocks away.** Spears reach from 2 to 4.5 blocks, but those games only target within 3 blocks. See [how spears charge](ITEMS.md).
- Critical hits, sweeps, falling hits with a mace, knockback, arrows, crossbows, tridents, wind charges, potions and fishing rods work as in the newest game. Other players see them too.
`
}
