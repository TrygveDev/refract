// The items of a plugin's menu, which a tooltip says no more of than the plugin wants: a pane that only fills a place and says nothing at
// all, a sword that is a button with a name, two lines and nothing of a sword's, a disc without what is on it, and one without its
// lore. A game before 1.21.5 has its own ways to leave a line out, or none, and then the stack goes without it. In creative mode
// the player moves them, and the server has the same stacks afterwards.
import { createRequire } from 'node:module'
import { clientStack } from '../items.js'
import { openScreen, shownMenu } from '../containers.js'
import { at, spot } from '../context.js'
import { moveInCreative } from './creative.js'

const nbt = createRequire(import.meta.url)('prismarine-nbt')

const SWORD = ['enchantments', 'attribute_modifiers', 'unbreakable']
const ITEMS = [
  { item: 'gray_stained_glass_pane[tooltip_display={hide_tooltip:true}]', all: true },
  { item: 'mace[lore=["Not for you"],tooltip_display={hide_tooltip:true}]', all: true },
  { item: `diamond_sword[custom_name="Duels",lore=["Two players","Click to join"],enchantments={sharpness:5},unbreakable={},tooltip_display={hidden_components:[${SWORD}]}]`, name: 'Duels', lore: ['Two players', 'Click to join'], hidden: SWORD },
  { item: 'music_disc_cat[custom_name="Music",tooltip_display={hidden_components:[jukebox_playable]}]', name: 'Music', lore: [], hidden: ['jukebox_playable'] },
  { item: 'stick[custom_name="Plain",lore=["For the plugin"],tooltip_display={hidden_components:[lore]}]', name: 'Plain', lore: [], hidden: [] }
]

// `HideFlags` up to 1.20.4. What is on a disc is among what an item writes by itself.
const FLAGS = { enchantments: 1, attribute_modifiers: 2, unbreakable: 4, jukebox_playable: 32 }

/** What the client's game doesn't write of a stack: `all`, or the names of components. */
function leftOut (protocol, raw) {
  if (protocol < 766) {
    const flags = nbt.simplify(raw.nbtData ?? { type: 'compound', value: {} }).HideFlags ?? 0
    return { all: false, parts: Object.keys(FLAGS).filter(name => flags & FLAGS[name]) }
  }
  const patch = new Map((raw.components ?? []).map(c => [String(c.type).replace(/^minecraft:/, ''), c.data]))
  if (protocol >= 770) return { all: patch.get('tooltip_display')?.hideTooltip === true, parts: patch.get('tooltip_display')?.hiddenComponents }
  const parts = Object.keys(FLAGS).filter(name => patch.has(name) && (patch.get(name) === false || Object.values(patch.get(name)).at(-1) === false))
  // Up to 1.20.6 a disc writes by itself what is on it.
  if (protocol === 766 && patch.has('hide_additional_tooltip')) parts.push('jukebox_playable')
  return { all: patch.has('hide_tooltip'), parts }
}

export default {
  name: 'menu-items',
  timeoutMs: 60000,
  async run (ctx) {
    const { client, protocol, server } = ctx
    const chest = at(0, 0, 2)
    const read = {}
    try {
      await ctx.put(chest, 'chest[facing=south]')
      for (const [i, { item }] of ITEMS.entries()) await server.order(`item replace block ${spot(chest)} container.${i} with ${item}`)
      const screen = await openScreen(ctx, 'the menu', () => client.use(chest), { kind: shownMenu(protocol, 'generic_9x3') })
      if (!screen) return
      await ctx.until(() => clientStack(protocol, screen.read(ITEMS.length - 1)), 3000)
      for (const [i, want] of ITEMS.entries()) {
        const raw = screen.read(i)
        const stack = clientStack(protocol, raw)
        const what = want.item.replace(/\[.*/, '')
        if (!stack) { ctx.problem(`the menu has no ${what}`); continue }
        const { all, parts } = leftOut(protocol, raw)
        read[what] = { name: stack.customName, lore: stack.lore, all, parts }
        if (want.all) {
          // An empty name is all that a game up to 1.20.4 can write as little of.
          const nothing = all || (protocol < 766 && stack.customName === '' && !stack.lore.length)
          if (!nothing) ctx.problem(`${what} should say nothing, and says ${JSON.stringify(read[what])}`)
          continue
        }
        if (stack.customName !== want.name) ctx.problem(`${what} is called ${JSON.stringify(stack.customName)}, not ${want.name}`)
        // From 1.21.5 on the game leaves out what the stack lists, by numbers.
        if (protocol >= 770) {
          const listed = want.hidden.length || 1
          if (parts?.length !== listed) ctx.problem(`${what} leaves out ${JSON.stringify(parts)}, not ${listed} components`)
          continue
        }
        if (stack.lore.join('\n') !== want.lore.join('\n')) ctx.problem(`the lines of ${what} are ${JSON.stringify(stack.lore)}, not ${JSON.stringify(want.lore)}`)
        const missing = want.hidden.filter(name => !parts.includes(name))
        if (missing.length) ctx.problem(`${what} writes its ${missing.join(' and ')}, which the server hides`)
      }
      client.closeWindow()
      await ctx.idle(200)
      const moved = await moveInCreative(ctx, ITEMS.map(({ item }) => [item, 1]))
      return { read, moved }
    } finally {
      await server.setBlock(chest, 'air')
    }
  }
}
