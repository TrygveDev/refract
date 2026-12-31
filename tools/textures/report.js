// docs/BLOCK_LOOKS.md: which newer blocks each older game with a pack shows as they are, which it can't, and why.
import { WHY } from './match.js'
import { unseen } from './unseen.js'

/** What `made.json` keeps of what blocks.js chose for one version. `unseen` names the blocks that are right by showing nothing, which needs no pack. */
export function counts ({ missing, shown, left, spare, free }) {
  const none = left.filter(l => l.why === 'same' && unseen(l.block)).map(l => l.block.name)
  return {
    missing: missing.length,
    shown: shown.length,
    coats: left.filter(l => l.coat).length,
    left: Object.fromEntries(Object.keys(WHY).map(why => [why, left.filter(l => l.why === why && !l.coat).length]).filter(([, n]) => n)),
    ...none.length ? { unseen: none } : {},
    spare: spare.length,
    used: spare.length - free.length
  }
}

// Blocks by the last word of their names, where enough end alike: `stairs: deepslate_tile, mud_brick`.
function names (blocks) {
  const kinds = new Map()
  for (const b of blocks) {
    const at = b.name.lastIndexOf('_')
    const [first, last] = [b.name.slice(0, Math.max(at, 0)), b.name.slice(at + 1)]
    kinds.set(last, [...kinds.get(last) ?? [], first])
  }
  const large = [...kinds].filter(([, all]) => all.length > 3).sort((a, b) => b[1].length - a[1].length)
  const rest = [...kinds].filter(([, all]) => all.length <= 3).flatMap(([last, all]) => all.map(first => first ? `${first}_${last}` : last)).sort()
  return [...large.map(([last, all]) => `**${last}** (${all.length}): ${all.sort().map(first => first || 'plain').join(', ')}`), ...rest.length ? [rest.join(', ')] : []].join('<br>')
}

// The heads of the first table's columns.
const SHORT = {
  same: 'Look right already',
  code: 'Drawn by code',
  nothing: 'Invisible',
  unread: 'Model not readable',
  shape: 'None of its shape',
  clear: 'None see-through',
  light: 'Gives light',
  quick: 'Break at a touch',
  room: 'All taken',
  acts: 'Acts otherwise there'
}

// By the reason `coated` of coats.js gives, why a block has no display either.
const BARE = {
  shows: 'you would see the stand-in beside or through the model',
  code: 'the game draws the stand-in directly in code',
  unread: 'the game cannot read the rotation of the model',
  color: 'the color depends on the biome',
  cube: 'a transparent full block would look darker'
}

// By `by` of carriers.js, what a state says that shows nowhere.
export const OF = {
  NoteBlock: 'A note block\'s instrument and signal, for each of its 25 notes',
  DoorBlock: 'Whether a door has a redstone signal (for doors only)',
  WeatheringCopperDoorBlock: 'Whether a copper door has a redstone signal (for doors only)',
  TrapDoorBlock: 'Whether a trapdoor has a redstone signal (for trapdoors, and an iron one for a shelf mushroom)',
  WeatheringCopperTrapDoorBlock: 'Whether a copper trapdoor has a redstone signal (for trapdoors only)',
  FenceGateBlock: 'Whether a fence gate has a redstone signal (for fence gates only)',
  TripWireBlock: 'What touches a tripwire, what it connects to and whether it has been cut',
  LeavesBlock: 'How far leaves are from a log, and that a player placed them',
  CherryLeavesBlock: 'How far cherry leaves are from a log, and that a player placed them',
  MangroveLeavesBlock: 'How far mangrove leaves are from a log, and that a player placed them',
  TintedParticleLeavesBlock: 'How far leaves are from a log, and that a player placed them',
  UntintedParticleLeavesBlock: 'How far cherry and pale oak leaves are from a log, and that a player placed them',
  BeehiveBlock: 'Honey level in a hive or nest, except when full',
  WeightedPressurePlateBlock: 'Weight on a gold or iron pressure plate',
  RedStoneWireBlock: 'Redstone dust that runs to one side only, which never happens in the game',
  DaylightDetectorBlock: 'Signal strength of a daylight detector',
  TargetBlock: 'Signal strength of a target',
  LecternBlock: 'Signal from a lectern',
  HopperBlock: 'Whether a redstone signal locks a hopper',
  DispenserBlock: 'Whether a dispenser has a redstone signal',
  DropperBlock: 'Whether a dropper has a redstone signal',
  CrafterBlock: 'Whether a crafter has a signal or is crafting',
  SaplingBlock: 'Whether a sapling is about to grow',
  MangrovePropaguleBlock: 'Age of a planted propagule and whether it is about to grow',
  KelpBlock: 'The age of kelp',
  WeepingVines: 'The age of weeping vines',
  WeepingVinesBlock: 'The age of weeping vines',
  TwistingVines: 'The age of twisting vines',
  TwistingVinesBlock: 'The age of twisting vines',
  CaveVinesBlock: 'The age of cave vines',
  SugarCaneBlock: 'The age of sugar cane',
  CactusBlock: 'The age of a cactus',
  FireBlock: 'The age of a fire on the ground, for soul fire',
  FarmBlock: 'Farmland moisture, except at the highest level',
  FarmlandBlock: 'Farmland moisture, except at the highest level',
  CarrotBlock: 'The age of carrots, where two look the same',
  PotatoBlock: 'The age of potatoes, where two look the same',
  NetherWartBlock: 'The age of nether wart, where two look the same',
  ChorusFlowerBlock: 'Age of a living chorus flower',
  TntBlock: 'Whether TNT ignites when mined',
  CreakingHeartBlock: 'Whether a creaking heart grew naturally',
  SculkSensorBlock: 'Signal strength of a sculk sensor and whether it is resting',
  CalibratedSculkSensorBlock: 'Signal strength of a calibrated sculk sensor and whether it is resting',
  waxed: 'Waxed copper that looks the same without wax',
  infested: 'Stone with a silverfish in it',
  petrified: 'The oak slab from before 1.3',
  'two slabs': 'Two stacked slabs that look like one full block',
  'mushroom inside': 'A mushroom block with no skin on any side'
}

function said (by) {
  if (!OF[by]) throw new Error(`report.js doesn't know what ${by} is`)
  return OF[by]
}

/** The document. `packs` are [{ version, versions, chosen }], newest last, with what blocks.js chose. */
export function report (packs) {
  const coats = ({ left }) => left.filter(l => l.coat).map(l => l.block)
  const rest = ({ left }, why) => left.filter(l => l.why === why && !l.coat).map(l => l.block)
  const bare = ({ left }, why) => left.filter(l => l.bare === why).map(l => l.block)
  const reasons = Object.keys(WHY).filter(why => packs.some(p => rest(p.chosen, why).length))
  const kinds = [...new Set(packs.flatMap(p => p.chosen.spare.map(s => said(s.by))))]
  const of = (list, kind) => list.filter(s => said(s.by) === kind).length
  const used = ({ spare, free }, kind) => of(spare, kind) ? `${of(spare, kind) - of(free, kind)} of ${of(spare, kind)}` : ''
  const total = kind => packs.reduce((n, p) => n + of(p.chosen.spare, kind), 0)
  const row = cells => `| ${cells.join(' | ')} |`
  return `<!-- GENERATED by tools/textures/build.js. Do not edit by hand. -->

# Newer blocks on older versions, as they are

With \`newer_textures\`, Refract builds a resource pack from Minecraft's own models and textures.
It lets you see newer blocks in an older game. When the pack cannot show a block, you see the closest block your game has. We call it a *stand-in*.

**How the pack gives a block its own look**

Some blocks have two states that look and act alike. Refract uses one for the original block.
The pack gives the other, a *spare state*, the look of a newer block. [How Refract chooses states](dev/LEGACY_TEXTURES.md).

Your game has a limited number of spare states. A block needs room for all its states.
It must also do at least as well as the stand-in for collision, lighting and digging time.
Common blocks come first, including the ground, what grows or stands on it, what lies in it and what players craft.

Lichen, sculk veins and resin clumps can cover any of six sides. Pale moss can climb any of four.
That can take 64 or more looks. When there is too little room, you may see just one or two of the sides a block covers. From 1.19.4 on you see all of them within 16 blocks.

**Why a block can look different from farther away**

From 1.9 on, when spare states run out, Refract can [draw the newer block over its stand-in](dev/LEGACY_TEXTURES.md#displays-over-a-stand-in).
The new model must cover the stand-in completely. Refract starts with the nearest blocks.
Beyond these limits you see the stand-in.

- **1.19.4 and newer** use up to 1,024 displays within 256 blocks.
- **1.13 to 1.19.3** use up to 512 invisible armor stands within 64 blocks.
- **1.9 to 1.12.2** use up to 512 within 32 blocks, as each one slows those games down more.
- On all of these, small blocks you can walk through, such as flowers, have one within 16 blocks. Up to 32 blocks away they get the stands that others leave.
  On 1.9 to 1.13.2 the new block can be smaller than its usual stand-in because [Refract can change what sits under the armor stand](dev/LEGACY_TEXTURES.md#something-else-under-a-coat).
- **1.8** uses up to 256 armor stands for [whole blocks with one picture per side](dev/LEGACY_TEXTURES.md#whole-blocks-on-18).
  Each picture needs an item to carry it, so the game limits how many pictures the pack can use.
  Each side you might see needs a stand. For a wall, that gives a range of about 9 blocks.

Through 1.12.2, Refract gives spare states first to blocks that look most different from a distance, such as red leaves.
The server owner can lower the limit or turn displays off with [\`newer_textures_displays\`](../plugin/README.md#settings).

These tables show what Refract sends. See [what we checked in Mojang's own game](dev/LEGACY_TEXTURES.md#how-it-works).

## By version

${row(['Version', 'Not in that game', 'Shown as they are', 'By displays', ...reasons.map(why => SHORT[why]), 'Spare states used'])}
${row(Array(5 + reasons.length).fill('---'))}
${packs.map(({ versions, chosen: c }) => row([versions, c.missing.length, `**${c.shown.length}**`, coats(c).length ? `**${coats(c).length}**` : '', ...reasons.map(why => rest(c, why).length), `${c.spare.length - c.free.length} of ${c.spare.length}`])).join('\n')}

## Where the spare states come from

Each row names a difference you cannot see in the game. Each cell shows how many spare states Refract uses out of the total available.

${row(['What', ...packs.map(p => p.versions)])}
${row(Array(1 + packs.length).fill('---'))}
${kinds.sort((a, b) => total(b) - total(a)).map(kind => row([kind, ...packs.map(p => used(p.chosen, kind))])).join('\n')}

${packs.map(({ versions, chosen: c }) => `## ${versions}

| | Blocks |
|---|---|
${[['Shown as they are', c.shown.filter(s => !s.fewer).map(s => s.block)], ['Shown on fewer sides than they are on', c.shown.filter(s => s.fewer).map(s => s.block)], ['Shown by displays over the stand-in', coats(c)], ...reasons.map(why => [WHY[why][0].toUpperCase() + WHY[why].slice(1), rest(c, why)]), ['Of these, shown by displays in most of their states', c.left.filter(l => l.some).map(l => l.block)], ...Object.entries(BARE).map(([why, says]) => [`Of these, no display either: ${says}`, bare(c, why)])].filter(([, blocks]) => blocks.length).map(([why, blocks]) => row([`${why} (${blocks.length})`, names(blocks)])).join('\n')}`).join('\n\n')}
`
}
