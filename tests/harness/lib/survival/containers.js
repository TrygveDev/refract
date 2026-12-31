// What the container stages share: opening a window, reading what it shows against what the server
// has, and clicking in it.
import { serverStack } from './server.js'
import { clientStack, describe, seenAs, stackProblems } from './items.js'
import { component, languageOf, plainText, rawKeys } from './text.js'
import { spot } from './context.js'
import { goesOn } from './player.js'

/** The menu a client of this version should open for the server's, or null for none. */
export function shownMenu (protocol, menu) {
  const before = (version, other) => protocol < version ? other : menu
  switch (menu) {
    case 'shulker_box': return before(315, 'generic_9x3')
    case 'blast_furnace':
    case 'smoker': return before(477, 'furnace')
    // Two inputs, two panes and the result. An anvil has the slots too, but writes its own name over them and asks for levels.
    case 'grindstone':
    case 'cartography_table': return before(477, 'hopper')
    // Older clients read the book in their hand, without a window.
    case 'lectern': return before(477, null)
    // A chest whose lower rows are what can be made.
    case 'loom':
    case 'stonecutter': return before(477, 'generic_9x6')
    // The older smithing table has no slot for the template, and the oldest clients have no such table.
    case 'smithing': return before(762, 'hopper')
    case 'crafter_3x3': return before(765, 'crafting')
    case 'jukebox': return before(778, 'generic_9x3')
    default: return menu
  }
}

// Where a newer window's slots lie in the chest of three rows that carries its picture, for clients before `before`
// that have the pack. What can be chosen lies in four columns from column `choices` on, with a bar in column `bar`.
const PICTURED = {
  crafter_3x3: { before: 765, places: [1, 2, 3, 10, 11, 12, 19, 20, 21, 16] },
  smithing: { before: 762, places: [18, 19, 20, 23] },
  stonecutter: { before: 477, places: [9, 17], choices: 2, bar: 6 },
  loom: { before: 477, places: [9, 10, 18, 26], choices: 3, bar: 7 },
  grindstone: { before: 477, places: [2, 11, 16] },
  cartography_table: { before: 477, places: [0, 18, 16] },
  nautilus: { before: 774, places: [0, 9] }
}
// And in the window it is shown as without the pack.
const PLACES = {
  crafter_3x3: { crafting: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0], crafter_3x3: [0, 1, 2, 3, 4, 5, 6, 7, 8, 45] },
  smithing: { hopper: [0, 1, 2, 4] },
  grindstone: { hopper: [0, 1, 4] },
  cartography_table: { hopper: [0, 1, 4] },
  stonecutter: { generic_9x6: [0, 8] },
  loom: { generic_9x6: [0, 1, 2, 8] }
}

/**
 * What the server's menu opens as for this client: the `kind` of window, and the place `of(n)` of each of the
 * server's slots there. `pictured` when it has its own look, from the pack. `choices` are the places
 * with what can be chosen, for a client that has no list for it.
 */
export function layout ({ protocol, options }, menu) {
  const picture = options.packs && protocol >= 107 && protocol < (PICTURED[menu]?.before ?? 0) ? PICTURED[menu] : null
  const kind = picture ? 'generic_9x3' : menu === 'nautilus' ? (protocol < 774 ? 'hopper' : 'horse') : shownMenu(protocol, menu)
  const places = picture?.places ?? PLACES[menu]?.[kind]
  const choices = picture?.choices !== undefined
    ? Array.from({ length: 12 }, (_v, n) => 9 * Math.floor(n / 4) + picture.choices + n % 4)
    : kind === 'generic_9x6' && kind !== menu ? Array.from({ length: 45 }, (_v, n) => 9 + n) : null
  return { kind, pictured: Boolean(picture), of: n => places?.[n] ?? n, choices, bar: picture?.bar }
}

/** What can be chosen in a stonecutter or a loom that the client has no list for: stacks, which a click chooses. */
export class Choices {
  constructor (ctx, screen) {
    Object.assign(this, { ctx, screen, row: 0 })
  }

  /** The stacks in view. */
  read () { return this.screen.layout.choices.map(n => this.screen.read(n)).filter(Boolean) }

  /** Clicks the lower or the upper end of the bar. Whether that brought others. */
  async turn (down) {
    const { ctx, screen } = this
    const { bar } = screen.layout
    if (bar === undefined) return false
    const keys = () => this.read().map(s => JSON.stringify(s))
    const before = keys()
    ctx.client.clickAs(bar + (down ? 18 : 0), 0, 0, screen)
    const turned = await ctx.until(() => keys().join() !== before.join(), 700)
    await ctx.idle(100)
    if (ctx.client.cursor()) ctx.problem(`the bar beside the choices stays on the cursor`)
    if (!turned) return false
    const [upper, lower] = down ? [before, keys()] : [keys(), before]
    const rows = [1, 2, 3].find(d => upper.slice(4 * d).every((k, n) => k === lower[n]))
    if (!rows) ctx.problem('the bar beside the choices brought others than the next ones')
    this.row += (down ? 1 : -1) * (rows ?? 3)
    return true
  }

  /** Every stack there is to choose. */
  async all () {
    await this.ctx.until(() => this.read().length, 1500)
    while (this.row && await this.turn(false));
    this.row = 0
    const all = this.read()
    while (await this.turn(true)) all.splice(4 * this.row, 12, ...this.read())
    return all
  }

  /** Clicks choice `n`, and gives the stack that was there. */
  async press (n) {
    await this.ctx.until(() => this.read().length, 1500)
    while (n < 4 * this.row && await this.turn(false));
    while (this.screen.layout.bar !== undefined && n >= 4 * this.row + 12 && await this.turn(true));
    const place = this.screen.layout.choices[n - 4 * this.row]
    const stack = this.screen.read(place)
    this.ctx.client.clickAs(place, 0, 0, this.screen)
    return stack
  }
}

/** Reads faults the window model found, such as more slots than the client has. */
export function screenFaults (ctx, what) {
  const { screens } = ctx.client
  for (const f of [...screens.faults.splice(0), ...(screens.current?.faults.splice(0) ?? [])]) ctx.problem(`${what}: ${f}`)
}

/**
 * Waits for the window `open()` should bring and checks its type and title. Returns the Screen, or
 * null with a problem recorded. `kind` null means the client has no such window: then it must stay
 * without one.
 */
export async function openScreen (ctx, what, open, { kind, title = null }) {
  const { client } = ctx
  const { opened } = client.screens
  await open()
  if (kind === null) {
    await ctx.idle(800)
    screenFaults(ctx, what)
    if (client.screens.opened !== opened) ctx.problem(`${what}: a ${client.screen?.kind} window opened, which this version cannot use for it`)
    return null
  }
  const screen = await ctx.until(() => client.screens.opened !== opened && client.screen?.filled ? client.screen : null, 3000)
  screenFaults(ctx, what)
  if (!screen) {
    ctx.problem(`${what}: ${client.screens.opened === opened ? 'no window opened' : 'the window opened without its contents'}`, ctx.packets(/window|slot/))
    return client.screen
  }
  if (screen.kind !== kind) ctx.problem(`${what}: opens as ${screen.kind}, not ${kind}`)
  checkTitle(ctx, what, screen, title)
  return screen
}

function checkTitle (ctx, what, screen, title) {
  if (screen.kind === 'horse' && ctx.protocol >= 477) return
  const language = languageOf(ctx.protocol)
  for (const k of rawKeys(screen.title, ctx.protocol, language)) ctx.problem(`${what}: the title shows the key ${k.key}`)
  const tree = component(screen.title)
  const shown = plainText(tree).replace(/<([^>]+)>/g, (all, key) => language?.[key] ?? tree.fallback ?? all)
  if (!shown.trim()) ctx.problem(`${what}: the window has no title`)
  // Nobody has the names of the newest game here.
  if (title && language && shown !== title) ctx.problem(`${what}: the title is "${shown}", not "${title}"`)
}

/** Puts a block entity down and opens it, with `both` as a game does that goes on with the other hand before the server has answered. */
export async function openBlock (ctx, pos, block, menu, { title, both = false } = {}) {
  await ctx.put(pos, block)
  const what = block.replace(/[[{].*$/, '')
  const shown = layout(ctx, menu)
  const open = () => both ? goesOn(ctx.client, () => ctx.client.use(pos), () => ctx.client.press(1, pos)) : ctx.client.use(pos)
  const screen = await openScreen(ctx, what, open, { kind: shown.kind, title })
  if (screen) screen.layout = shown
  return screen
}

/**
 * Differences between the server's container and the open window. `parts` are the blocks that hold
 * its slots, in order, as `{ pos, slots }`, with `of` where they lie elsewhere in the window, and `hide` the server slots this client has no place for.
 */
export async function containerDiff (ctx, screen, parts, hide = []) {
  const out = []
  let first = 0
  for (const { pos, slots, of } of parts) {
    const items = await ctx.server.items(pos)
    for (let slot = 0; slot < slots; slot++) {
      if (hide.includes(slot)) continue
      for (const p of stackProblems(ctx.protocol, items.get(slot) ?? null, screen.read(of ? of(slot) : first++))) out.push(`container slot ${slot}: ${p}`)
    }
  }
  const own = await ctx.server.inventory()
  for (let slot = 9; slot < 45; slot++) {
    for (const p of stackProblems(ctx.protocol, own[slot], screen.read(screen.at(slot)))) out.push(`slot ${slot}: ${p}`)
  }
  return out
}

const show = (ctx, raw) => { const s = clientStack(ctx.protocol, raw); return s ? `${s.count} ${s.name ?? s.id}` : 'nothing' }
const picture = (ctx, screen) => [...screen.view(), ctx.client.cursor()].map(s => ({ is: show(ctx, s), looks: seenAs(ctx.protocol, s) }))

/**
 * Does something in a window, then waits until the client and the server agree. `exact` also asks
 * that the server did what the client had shown at once.
 */
export async function act (ctx, what, screen, parts, fn, { hide, exact = true, ms = 1500 } = {}) {
  await fn()
  const want = picture(ctx, screen)
  let diff
  await ctx.idle(150)
  await ctx.until(async () => (diff = await containerDiff(ctx, screen, parts, hide)).length === 0, ms)
  await ctx.idle(100)
  if (ctx.client.screen !== screen && screen.id !== 0) { ctx.problem(`${what}: the window is gone`); return false }
  for (const d of diff) ctx.problem(`${what}: ${d}`)
  if (exact && !diff.length) {
    const got = picture(ctx, screen)
    const n = got.findIndex((s, i) => s.looks !== want[i].looks)
    if (n >= 0) ctx.problem(`${what}: the client showed ${want[n].is} ${n === got.length - 1 ? 'on the cursor' : `in window slot ${n}`}, and the server left ${got[n].is}`)
  }
  return !diff.length
}

/** Everything the player and the given blocks hold, by item, with the drops nearby. */
export async function holdings (ctx, blocks = []) {
  const total = {}
  const add = s => {
    if (!s) return
    total[s.name] = (total[s.name] ?? 0) + s.count
    for (const held of s.components?.['minecraft:bundle_contents'] ?? []) add(serverStack(held))
  }
  for (const s of await ctx.server.inventory()) add(s)
  for (const s of await ctx.server.drops()) add(s)
  for (const pos of blocks) for (const s of (await ctx.server.items(pos)).values()) add(s)
  return Object.fromEntries(Object.entries(total).sort())
}

/** Closes the window and checks that nothing was lost or made: `before` is from `holdings`. */
export async function closeChecked (ctx, what, before, blocks) {
  ctx.client.closeWindow()
  await ctx.idle(400)
  const after = await holdings(ctx, blocks)
  if (JSON.stringify(after) !== JSON.stringify(before)) ctx.problem(`${what}: had ${JSON.stringify(before)}, has ${JSON.stringify(after)} after closing`)
}

export { clientStack, describe, serverStack, spot }
