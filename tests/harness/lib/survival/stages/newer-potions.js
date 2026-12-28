// Potions the client's game lacks, or with an effect it lacks: wind charging, the turtle master before 1.13, freezing, one a plugin
// put together, and an ominous bottle and honey, which are potions up to 1.14.4. Each says what it is called and what it does, in words the client has, and has the color it
// has in the newest game. A creative player moves them, and the server has the same potions afterwards.
import { createRequire } from 'node:module'
import minecraftData from 'minecraft-data'
import { loadVersion } from '../../versions.js'
import { written } from '../items.js'
import { hasPack } from '../packs.js'
import { component, looks } from '../text.js'
import { moveInCreative } from './creative.js'

const nbt = createRequire(import.meta.url)('prismarine-nbt')

/** What stands on each, by the clock of its time in seconds, and its color. `since` is the first protocol whose game has all of it, `potion` the first that shows it as something else than a potion, and `shines` those where a color would only make it shine. */
const POTIONS = [
  { item: 'potion[potion_contents="minecraft:wind_charged"]', since: 766, name: 'Potion of Wind Charging', lines: [['red', 'Wind Charged', 180]], color: 0xbdc9ff },
  { item: 'tipped_arrow[potion_contents="minecraft:infested"]', since: 766, name: 'Arrow of Infestation', lines: [['red', 'Infested', 22]], color: 0x8c9b8c },
  { item: 'splash_potion[potion_contents="minecraft:long_freezing"]', since: 778, name: 'Splash Potion of Freezing', lines: [['red', 'Freezing', 90]], color: 0x9eeeee },
  {
    item: 'lingering_potion[potion_contents="minecraft:turtle_master"]',
    since: 393,
    name: 'Lingering Potion of the Turtle Master',
    lines: [['red', 'Slowness IV', 5], ['blue', 'Resistance III', 5], [], ['dark_purple', 'When Applied:'], ['red', '-60% Speed']],
    color: 0x8d82e6
  },
  { item: 'potion[potion_contents={custom_color:16711680,custom_effects:[{id:"minecraft:oozing",duration:-1}]},custom_name={text:"Slime",italic:false}]', since: 766, name: 'Slime', lines: [['red', 'Oozing', Infinity]], color: 0xff0000 },
  { item: 'ominous_bottle[ominous_bottle_amplifier=2]', since: 766, name: 'Ominous Bottle', lines: [['blue', 'Bad Omen III', 6000]], color: 0x493348, potion: 573 },
  { item: 'honey_bottle', since: 573, name: 'Honey Bottle', lines: [], color: 0xff9116, potion: 573, shines: [107, 210] }
]

// Before 1.14 a line is letters, and the words in it Refract's own.
const OWN_WORDS = { 'When Applied:': 'When used:' }

const two = n => String(n).padStart(2, '0')
/** A time as the client's game writes it. */
const clock = (s, protocol) => s === Infinity
  ? protocol < 762 ? 'Infinite' : '∞'
  : protocol < 762 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${s < 3600 ? '' : `${two(Math.floor(s / 3600))}:`}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`

/** The words of a text, with what the client's own language has for each key or what the text has for one it lacks. */
function read (c, language) {
  if (c == null) return ''
  if (typeof c !== 'object') return String(c).replace(/§./g, '')
  if (Array.isArray(c)) return c.map(part => read(part, language)).join('')
  let own = c.text ?? c[''] ?? ''
  if (c.translate) {
    let n = 0
    const all = [c.with ?? []].flat()
    own = (language[c.translate] ?? c.fallback ?? `<${c.translate}>`).replace(/%(?:(\d)\$)?[sd]|%%/g, (what, at) => what === '%%' ? '%' : read(all[at ? at - 1 : n++], language))
  }
  return read(String(own)) + read(c.extra, language)
}

/** The color of the bottle and whether the game's own lines are hidden, from what the stack says. */
function bottle (protocol, raw) {
  if (protocol >= 766) {
    const patch = new Map((raw.components ?? []).map(c => [String(c.type).replace(/^minecraft:/, ''), c.data]))
    const hidden = patch.get('tooltip_display')?.hiddenComponents ?? []
    return { color: patch.get('potion_contents')?.customColor, quiet: patch.has('hide_additional_tooltip') || hidden.length > 0 }
  }
  const tag = raw.nbtData ? nbt.simplify(raw.nbtData) : {}
  // 1.8 has the potion in the number beside the item's.
  return { color: tag.CustomPotionColor, quiet: (tag.HideFlags & 32) !== 0, kind: protocol === 47 ? raw.itemDamage : tag.Potion }
}

export default {
  name: 'newer-potions',
  timeoutMs: 60000,
  async run (ctx) {
    const { client, protocol } = ctx
    // The bots' library has none for the newest.
    const language = protocol < 477 ? {} : (minecraftData(loadVersion(protocol).gameVersion)?.language ?? minecraftData('26.1').language)
    const shown = {}
    for (const [i, { item, since, name, lines, potion, shines = [], ...its }] of POTIONS.entries()) {
      // The pack has a picture of its own for a bottle.
      const plain = potion && (protocol >= potion || (protocol >= shines[0] && protocol <= shines[1]) || (ctx.options.packs && hasPack(protocol)))
      const color = plain ? undefined : its.color
      const slot = 9 + i
      if (!await ctx.give(slot, item)) continue
      const raw = client.slots()[slot]
      const drawn = written(protocol, raw)
      const got = {
        name: read(drawn.name ?? component((raw.components ?? []).find(c => /^(minecraft:)?item_name$/.test(c.type))?.data), language),
        lines: drawn.lore.map(line => { const all = looks(line, { color: 'dark_purple', italic: true }); return read(line, language) && `${all[0]?.look}: ${read(line, language)}` }),
        ...bottle(protocol, raw)
      }
      shown[item.replace(/\[.*/, '')] = got
      const knows = protocol >= since
      const want = knows ? [] : lines.map(([look, words, seconds]) => words ? `${look}: ${protocol < 477 ? OWN_WORDS[words] ?? words : words}${seconds ? ` (${clock(seconds, protocol)})` : ''}` : '')
      const problem = (what, a, b) => ctx.problem(`${item}: ${what} is ${JSON.stringify(a)}, not ${JSON.stringify(b)}`)
      if (!knows && got.name !== name) problem('the name', got.name, name)
      if (JSON.stringify(got.lines) !== JSON.stringify(want)) problem('what stands on it', got.lines, want)
      if (color && !knows && got.color !== color) problem('the color', got.color, color)
      if (!knows && color && !got.quiet) problem('what the game writes itself', 'shown', 'hidden')
    }
    const moved = await moveInCreative(ctx, POTIONS.map(p => [p.item, 1]))
    return { shown, moved }
  }
}
