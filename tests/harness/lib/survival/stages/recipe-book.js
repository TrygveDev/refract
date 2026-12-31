import { at } from '../context.js'
import { act, closeChecked, holdings, openBlock } from '../containers.js'
import { clientStack, describe, isEmpty, isNative } from '../items.js'
import { BOOK_FROM, recipeOf } from '../recipe-book.js'
import { MOVES_ITSELF, recipeMoves } from '../recipe-moves.js'

// `recipe` is the server's name for it, `have` what the player carries, `grid` how many the click puts in
// the grid or the furnace, and `makes` what a shift click on the result then gives. `all` clicks with shift.
const TABLE = [
  { recipe: 'furnace', have: { cobblestone: 10 }, grid: 8, makes: ['furnace', 1] },
  { recipe: 'stick', have: { oak_planks: 9 }, all: true, grid: 8, makes: ['stick', 16] },
  // More than a stack of one kind, and an ingredient that may be many things.
  { recipe: 'chest', have: { spruce_planks: 64, birch_planks: 20 }, all: true, grid: 80, makes: ['chest', 10] },
  { recipe: 'white_bed', have: { white_wool: 3, oak_planks: 2, birch_planks: 2, jungle_planks: 3 }, grid: 6, makes: ['white_bed', 1] },
  { recipe: 'furnace', have: { cobblestone: 5 }, ghost: true },
  // Newer than the oldest clients with a book.
  { recipe: 'pale_oak_planks', have: { pale_oak_log: 3 }, all: true, grid: 3, makes: ['pale_oak_planks', 12] },
  { recipe: 'poplar_planks', have: { poplar_log: 3 }, all: true, grid: 3, makes: ['poplar_planks', 12] },
  { recipe: 'copper_block', have: { copper_ingot: 18 }, grid: 9, makes: ['copper_block', 1] },
  { recipe: 'copper_block', have: { copper_ingot: 8 }, ghost: true },
  // A tag, with one of its newest and one of its oldest, and one that takes both a newer item and an old one.
  { recipe: 'crafting_table', have: { poplar_planks: 3, oak_planks: 1 }, grid: 4, makes: ['crafting_table', 1], quiet: () => true },
  { recipe: 'lightning_rod', have: { copper_ingot: 3 }, grid: 3, makes: ['lightning_rod', 1] },
  { recipe: 'spyglass', have: { copper_ingot: 2, amethyst_shard: 1 }, grid: 3, makes: ['spyglass', 1] },
  { recipe: 'spyglass', have: { copper_ingot: 3 }, ghost: true },
  { recipe: 'barrel', have: { oak_planks: 6, oak_slab: 2 }, grid: 8, makes: ['barrel', 1] }
]
const HAND = [
  // Vanilla shows no note for this one (`show_notification`).
  { recipe: 'crafting_table', have: { oak_planks: 5 }, grid: 4, makes: ['crafting_table', 1], quiet: () => true },
  { recipe: 'spruce_planks', have: { spruce_log: 5 }, all: true, grid: 5, makes: ['spruce_planks', 20] }
]
const COOKED = [
  { block: 'furnace', from: 393, recipe: 'iron_ingot_from_smelting_raw_iron', have: { raw_iron: 5 }, grid: 1 },
  { block: 'furnace', from: 393, recipe: 'glass', have: { sand: 5 }, all: true, grid: 5 },
  // From 1.17 to 1.20.4 the game hides a recipe to cook that takes nothing, so this one stays red there.
  { block: 'furnace', from: 393, recipe: 'charcoal', have: { pale_oak_log: 5 }, grid: 1, red: p => p >= 755 && p <= 765 },
  // Up to 1.13.2 the note is that of the furnace's recipe alone.
  { block: 'blast_furnace', from: 393, recipe: 'gold_ingot_from_blasting_raw_gold', have: { raw_gold: 4 }, all: true, grid: 4, quiet: p => p < 477 },
  { block: 'smoker', from: 393, recipe: 'cooked_beef_from_smoking', have: { beef: 4 }, grid: 1, quiet: p => p < 477 }
]

// How many recipes 26.4.1 has for each machine, and what a smoker makes.
const MACHINES = { furnace: 73, blast_furnace: 25, smoker: 9 }
const SMOKED = ['baked_potato', 'cooked_beef', 'cooked_chicken', 'cooked_cod', 'cooked_mutton', 'cooked_porkchop', 'cooked_rabbit', 'cooked_salmon', 'dried_kelp']

const total = stacks => stacks.reduce((n, raw) => n + (isEmpty(raw) ? 0 : raw.itemCount ?? raw.count ?? 1), 0)

/** Makes `recipe` the only one the player knows. Its ID on the client, or null where it has none. */
async function teach (ctx, recipe) {
  const { server, client: { book }, protocol } = ctx
  await server.order(`recipe take ${ctx.username} *`)
  if (!await ctx.until(() => !book.known.length)) ctx.problem(`${book.known.length} recipes are still in the book after the server took them all`)
  const before = book.changed
  book.noted = []
  await server.order(`recipe give ${ctx.username} minecraft:${recipe}`)
  // 1.12 has only the recipes it was built with.
  const id = await ctx.until(() => book.changed !== before && book.known[0], protocol < 393 ? 1000 : 3000)
  // One that takes newer items may give way to its other form, and is there twice between the two packets.
  if (!await ctx.until(() => new Set(book.known.map(recipeOf)).size <= 1 && book.known.length <= 1, 1000)) ctx.problem(`${recipe}: the client knows ${book.known.join(' and ')}, not one`)
  return id || id === 0 ? id : null
}

/** The packet a click on a recipe sends. */
function click ({ client, protocol }, screen, id, all = false) {
  const { book } = client
  if (protocol !== MOVES_ITSELF) return client.write('craft_recipe_request', book.click(id, screen.id, all))
  const moves = recipeMoves(id, screen.view(), { wide: screen.id ? 3 : 2, held: client.held(), all })
  // This client shows what is missing without asking.
  if (!moves.prepareEntry.length) book.ghosts.push({ windowId: screen.id, recipe: id })
  if (moves.returnEntry.length || moves.prepareEntry.length) client.write('prepare_crafting_grid', { windowId: screen.id, actionNumber: 0, ...moves })
}

/** Clicks one recipe in the book and checks what came of it. `parts` as for `act`. */
async function pick (ctx, screen, { recipe, have, all, grid, makes, ghost, quiet = () => false, red = () => ghost }, { cells, parts = [] }) {
  const { client, server, protocol } = ctx
  const { book } = client
  const what = `${recipe}${all ? ' with shift' : ''}${ghost ? ' with too little' : ''}${screen.id ? '' : ' by hand'}`
  await server.order(`clear ${ctx.username}`)
  await ctx.idle(200)
  for (const [i, [item, count]] of Object.entries(have).entries()) await ctx.give(36 + i, item, count)
  let id = await teach(ctx, recipe)
  if (id === null) {
    if (protocol >= 393 || Object.keys(have).concat(makes?.[0] ?? []).every(name => isNative(protocol, name))) ctx.problem(`${what}: the book does not have it`)
    return false
  }
  if (book.noted.map(recipeOf).includes(recipeOf(id)) === quiet(protocol)) ctx.problem(`${what}: the client shows ${quiet(protocol) ? 'a' : 'no'} note for the new recipe`)
  const shown = book.makes(id)
  const name = makes?.[0] ?? recipe
  if (shown && isNative(protocol, name) && makes && shown.name !== name) ctx.problem(`${what}: the book shows ${shown.name}`)
  // What can be made with newer items turns white within a few ticks.
  const filter = () => book.known.length === 1 ? book.craftable(id = book.known[0], client.slots().slice(9, 45)) : undefined
  if (red(protocol)) await ctx.idle(300)
  if (filter() !== null && !await ctx.until(() => filter() === !red(protocol), 1500)) ctx.problem(`${what}: the filter ${filter() ? 'shows' : 'hides'} it`)

  const before = await holdings(ctx, parts.map(p => p.pos))
  const inGrid = () => cells.map(n => screen.read(n))
  const ghosts = book.ghosts.length
  await act(ctx, `${what}, click the recipe`, screen, parts, () => click(ctx, screen, id, all), { exact: false })
  if (ghost) {
    if (book.ghosts.length === ghosts) ctx.problem(`${what}: the client never saw what is missing`)
    else if (book.ghosts.at(-1).windowId !== screen.id) ctx.problem(`${what}: what is missing is shown in window ${book.ghosts.at(-1).windowId}, not ${screen.id}`)
    else if (protocol < 768 && book.ghosts.at(-1).recipe !== recipeOf(id)) ctx.problem(`${what}: what is missing is shown for ${book.ghosts.at(-1).recipe}, not ${id}`)
    if (total(inGrid())) ctx.problem(`${what}: the grid has ${inGrid().filter(s => !isEmpty(s)).map(s => describe(clientStack(protocol, s))).join(', ')}`)
  } else {
    if (book.ghosts.length !== ghosts) ctx.problem(`${what}: the client was told that something is missing`)
    if (!await ctx.until(() => total(inGrid()) === grid, 1500)) ctx.problem(`${what}: ${total(inGrid())} items in the grid, not ${grid}`)
  }
  if (makes) {
    const made = { name, count: makes[1], components: {} }
    await ctx.until(() => !isEmpty(screen.read(0)), 1000)
    await act(ctx, `${what}, take the result`, screen, parts, () => client.clickAs(0, 0, 1, screen), { exact: false })
    if (await server.count(name) !== made.count) ctx.problem(`${what}: the server has ${await server.count(name)} ${name} after a shift click, not ${made.count}`)
  }
  return { before, id }
}

/** Opens all four books or closes them, with the filter on or off. */
function set ({ client, protocol }, open, filter) {
  if (protocol >= 751) for (const bookId of [0, 1, 2, 3]) client.write('recipe_book', { bookId, bookOpen: open, filterActive: filter })
  else {
    client.write('crafting_book_data', {
      type: 1, craftingBookOpen: open, craftingFilter: filter, smeltingBookOpen: open, smeltingFilter: filter,
      blastingBookOpen: open, blastingFilter: filter, smokingBookOpen: open, smokingFilter: filter
    })
  }
}

/**
 * Up to 1.13.2 a blast furnace and a smoker open as a furnace, and have to have the book of what they make. The player knows every recipe.
 * However the smoker closes, the furnace has its own after it, with the same marks and without a note.
 */
async function machines (ctx) {
  const { client, server } = ctx
  const { book } = client
  const [pos, beside] = [at(0, 0, 2), at(2, 0, 2)]
  const cooked = () => book.known.filter(id => book.recipes.get(id).type === 'smelting').map(recipeOf).sort()
  const marked = () => cooked().filter(id => book.marked.has(id))
  const shown = {}
  const same = (a, b) => a.join() === b.join()
  const check = async (what, block, { gone = 0 } = {}) => {
    if (!await ctx.until(() => cooked().length === MACHINES[block] - gone, 1500)) { ctx.problem(`${what}: the book of the ${block} has ${cooked().length} recipes, not ${MACHINES[block] - gone}`); return }
    if (block === 'smoker' && cooked().some(id => !SMOKED.includes(book.makes(id)?.name))) ctx.problem(`${what}: the smoker's book has ${cooked().map(id => book.makes(id)?.name).join(', ')}`)
    if (!same([...book.tabs].filter(id => book.recipes.get(id)?.type === 'smelting').map(recipeOf).sort(), cooked())) ctx.problem(`${what}: the tabs of the ${block}'s book are those of another`)
    if (gone) return
    shown[block] ??= { cooked: cooked(), marked: marked() }
    if (!same(cooked(), shown[block].cooked)) ctx.problem(`${what}: the book of the ${block} has other recipes than before`)
    if (!same(marked(), shown[block].marked)) ctx.problem(`${what}: ${marked().length} recipes of the ${block} are marked as new, not ${shown[block].marked.length}`)
  }
  const open = async (what, block, where = pos) => {
    const screen = await openBlock(ctx, where, block, block)
    if (screen) await check(what, block)
    return screen
  }

  await server.order(`clear ${ctx.username}`)
  // The player has looked at one of the new ones.
  if (!await openBlock(ctx, pos, 'furnace', 'furnace')) return
  const [seen] = cooked()
  client.write('crafting_book_data', { type: 0, displayedRecipe: seen })
  book.marked.delete(seen)
  await check('the first time', 'furnace')
  client.closeWindow()
  await open('the first time', 'blast_furnace')
  client.closeWindow()
  book.noted = []

  const back = async () => { await server.order(`tp ${ctx.username} 8.5 -60 8.5 0 0`); await ctx.idle(500) }
  const ways = {
    'closed by the player': () => client.closeWindow(),
    'the smoker breaks': () => server.setBlock(pos, 'air'),
    'taken far away': async () => { await server.order(`tp ${ctx.username} 8.5 -60 -14.5 0 0`); await ctx.until(() => !client.screen, 2000); await back() },
    'a second window': () => {},
    'to the nether and back': async () => {
      // There is nothing to stand on up there.
      await server.order(`effect give ${ctx.username} minecraft:slow_falling 20 0 true`)
      await server.order(`execute in minecraft:the_nether run tp ${ctx.username} 8.5 200 8.5`)
      await ctx.idle(1500)
      await server.order(`execute in minecraft:overworld run tp ${ctx.username} 8.5 -60 8.5 0 0`)
      await ctx.idle(1500)
      await server.order(`effect clear ${ctx.username} minecraft:slow_falling`)
    },
    death: async () => {
      await server.order(`kill ${ctx.username}`)
      if (!await ctx.until(async () => !client.dead() && await server.data('Health') > 0, 6000)) ctx.problem('death: the client did not respawn')
      await back()
    }
  }
  for (const [what, close] of Object.entries(ways)) {
    if (!await open(what, 'smoker')) continue
    await close()
    await open(what, 'furnace', beside)
    client.closeWindow()
    if (book.noted.length) ctx.problem(`${what}: ${book.noted.splice(0).length} notes about new recipes`)
  }

  // What the player learns and forgets while the smoker is open.
  if (await open('before the change', 'smoker')) {
    const learn = async (verb, ...recipes) => { for (const name of recipes) await server.order(`recipe ${verb} ${ctx.username} minecraft:${name}`) }
    await learn('take', 'glass', 'cooked_beef_from_smoking')
    await check('two are taken away', 'smoker', { gone: 1 })
    await learn('give', 'glass', 'cooked_beef_from_smoking')
    await check('and given back', 'smoker')
    if (book.noted.length !== 1 || book.makes(book.noted[0])?.name !== 'glass') ctx.problem(`and given back: ${book.noted.length} notes about new recipes, not one for glass`)
    book.noted = []
    client.closeWindow()
    await open('and given back', 'furnace')
    client.closeWindow()
    if (book.noted.length) ctx.problem(`and given back: ${book.noted.length} notes about new recipes in the furnace`)
  }
  for (const where of [pos, beside]) await server.setBlock(where, 'air')
}

async function settings (ctx) {
  const { server } = ctx
  for (const [open, filter] of [[true, true], [false, false]]) {
    set(ctx, open, filter)
    const kept = await ctx.until(async () => {
      const book = await server.data('recipeBook')
      return Boolean(book?.isGuiOpen) === open && Boolean(book?.isFilteringCraftable) === filter
    }, 1500)
    if (!kept) ctx.problem(`the server did not keep that the book is ${open ? 'open' : 'closed'} and the filter ${filter ? 'on' : 'off'}`)
  }
}

export default {
  name: 'recipe-book',
  timeoutMs: 240000,
  async run (ctx) {
    const { client, server, protocol } = ctx
    if (protocol < BOOK_FROM) return 'skipped'
    const { book } = client
    const detail = {}

    // Learned by holding an ingredient, as players learn them. That happens once, so whatever an earlier stage gave is forgotten.
    await server.ask(`advancement revoke ${ctx.username} everything`)
    await server.order(`recipe take ${ctx.username} *`)
    await ctx.idle(300)
    book.noted = []
    await ctx.give(36, 'cobblestone', 8)
    if (!await ctx.until(() => book.known.some(id => book.makes(id)?.name === 'furnace'))) ctx.problem('the furnace is not in the book of a player who holds cobblestone')
    detail.learned = book.noted.length

    await settings(ctx)
    // What can be made is only looked after where the player sees it.
    set(ctx, true, true)
    for (const recipe of HAND) await pick(ctx, client.mine, recipe, { cells: [1, 2, 3, 4] })
    const pos = at(0, 0, 2)
    const cells = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    for (const recipe of TABLE) {
      const screen = await openBlock(ctx, pos, 'crafting_table', 'crafting')
      if (!screen) return detail
      if (!await pick(ctx, screen, recipe, { cells })) { client.closeWindow(); continue }
      const left = await holdings(ctx)
      await closeChecked(ctx, `${recipe.recipe}, close the table`, left)
    }

    // The same recipe three times puts three in each slot.
    const table = await openBlock(ctx, pos, 'crafting_table', 'crafting')
    if (table) {
      const once = await pick(ctx, table, { recipe: 'furnace', have: { cobblestone: 30 }, grid: 8 }, { cells })
      for (const grid of [16, 24]) {
        if (!once) break
        await act(ctx, `a furnace again, ${grid} in the grid`, table, [], () => click(ctx, table, once.id), { exact: false })
        const inGrid = () => cells.map(n => table.read(n))
        if (!await ctx.until(() => total(inGrid()) === grid)) ctx.problem(`a furnace again: ${total(inGrid())} items in the grid, not ${grid}`)
      }
      if (once) await closeChecked(ctx, 'a furnace three times, close the table', once.before)
    }

    // A second recipe over the first: what was in the grid goes back.
    const screen = await openBlock(ctx, pos, 'crafting_table', 'crafting')
    if (screen) {
      const first = await pick(ctx, screen, { recipe: 'furnace', have: { cobblestone: 8, oak_planks: 2 }, grid: 8 }, { cells })
      const second = first && await teach(ctx, 'stick')
      if (second !== null && first) {
        await act(ctx, 'a stick over a furnace', screen, [], () => click(ctx, screen, second), { exact: false })
        const held = cells.map(n => screen.read(n))
        if (!await ctx.until(() => total(cells.map(n => screen.read(n))) === 2)) ctx.problem(`a stick over a furnace: ${total(held)} items in the grid, not 2`)
        if (await server.count('cobblestone') !== 8) ctx.problem(`a stick over a furnace: the player has ${await server.count('cobblestone')} cobblestone back, not 8`)
        await closeChecked(ctx, 'a stick over a furnace, close the table', first.before)
      }
    }

    for (const { block, from, ...recipe } of COOKED) {
      if (protocol < from) continue
      await server.setBlock(pos, 'air')
      const furnace = await openBlock(ctx, pos, block, block)
      if (!furnace) continue
      const parts = [{ pos, slots: 3 }]
      const done = await pick(ctx, furnace, recipe, { cells: [0], parts })
      if (done) await closeChecked(ctx, `${recipe.recipe}, close the ${block}`, done.before, [pos])
    }
    client.closeWindow()
    await server.setBlock(pos, 'air')

    // The whole book.
    await server.order(`recipe take ${ctx.username} *`)
    await ctx.until(() => !book.known.length)
    const { declared } = book
    const from = Date.now()
    const answer = await server.order(`recipe give ${ctx.username} *`)
    detail.server = Number(/(\d+) recipes?/.exec(answer.join('\n'))?.[1] ?? 0)
    // Quiet for a second is all of it.
    await ctx.until(() => book.known.length && Date.now() - book.changed > 1000, 15000)
    Object.assign(detail, { known: book.known.length, ms: book.changed - from, declared: book.declared - declared })
    const least = protocol < 393 ? 400 : 1200
    if (detail.known < least) ctx.problem(`the client knows ${detail.known} of the server's ${detail.server} recipes`)
    // This player stands still, so for a second at a time the client has nothing to say.
    if (detail.ms > 6000) ctx.problem(`all recipes together took ${detail.ms} ms to come`)
    if (protocol < 768) for (const f of new Set(book.faults.splice(0))) ctx.problem(f)
    // The filter over the whole book, for a player with cobblestone only.
    if (protocol >= 393 && protocol < 768) {
      await server.order(`clear ${ctx.username}`)
      await ctx.give(36, 'cobblestone', 8)
      const names = book.known.filter(id => book.craftable(id, client.slots().slice(9, 45))).map(id => book.makes(id)?.name)
      detail.craftable = names
      for (const name of ['furnace', 'cobblestone_stairs', 'lever']) if (names.includes(name) !== (name !== 'lever')) ctx.problem(`with cobblestone alone, the filter ${names.includes(name) ? 'shows' : 'hides'} the ${name}`)
      // The same with one that every client up to 1.16.5 lacks.
      await server.order(`clear ${ctx.username}`)
      await ctx.give(36, 'cobbled_deepslate', 8)
      const makes = () => book.known.filter(id => book.craftable(id, client.slots().slice(9, 45))).map(id => book.makes(id)?.name)
      if (!await ctx.until(() => makes().includes('furnace') && !makes().includes('lever'), 2000)) ctx.problem(`with cobbled deepslate alone, the filter shows ${makes().join(', ') || 'nothing'}`)
      detail.newer = makes()
    }
    if (protocol >= 393 && protocol < 477) await machines(ctx)
    set(ctx, false, false)
    return detail
  }
}
