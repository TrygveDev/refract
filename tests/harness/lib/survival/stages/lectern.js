import { at } from '../context.js'
import { openBlock, screenFaults } from '../containers.js'
import { bookPages, clicks, component, plainText } from '../text.js'

const page = t => `{raw:"${t}"}`

export default {
  name: 'lectern',
  timeoutMs: 40000,
  async run (ctx) {
    const { server, client } = ctx
    const pos = at(0, 0, 2)
    const book = `{Page:0,Book:{id:"minecraft:written_book",count:1,components:{"minecraft:written_book_content":{title:{raw:"Tale"},author:"Someone",pages:[${['one', 'two', 'three'].map(page).join(',')}]}}}}`
    // A game without the window goes on with the other hand, before the server has answered.
    const both = ctx.protocol >= 107 && ctx.protocol < 477
    const from = client.read.length
    const screen = await openBlock(ctx, pos, `lectern[facing=south,has_book=true]${book}`, 'lectern', { both })
    if (!screen) {
      // No window: the book opens in the hand, which then is as it was.
      if (!await ctx.until(() => client.read.length > from, 1500)) ctx.problem('the book on the lectern never opened')
      const read = bookPages(client.read[from], client.stack(client.read[from] ?? null))
      if (read.slice(0, 3).map(plainText).join() !== 'one,two,three' || read.length !== 4) ctx.problem(`the client opened ${ctx.shownRaw(client.read[from])} with the pages ${read.map(plainText).join(' | ')}, not three and one for the lectern`)
      await ctx.compare(300)
      // That last page has the buttons of the window. A click on one says a command, as in the chat.
      const words = clicks(read.at(-1))
      const click = async (word, says) => {
        const from = client.texts.length
        if (!words.has(word)) return ctx.problem(`nothing to click for ${word}, only ${[...words.keys()].join(', ')}`)
        client.bot.chat(words.get(word))
        if (says && !await ctx.until(() => client.texts.slice(from).some(t => plainText(component(t.raw)).includes(says)), 2000)) ctx.problem(`a click on ${word} didn't say "${says}"`)
      }
      const { opened } = client.screens
      await click('3', 'page 3')
      if (await server.blockData(pos, 'Page') !== 2) ctx.problem(`the server's lectern is on page ${await server.blockData(pos, 'Page')}, not 2`)
      if (client.read.length !== from + 1 || client.screens.opened !== opened) ctx.problem('turning the page opened something')
      await click('Take the book')
      if (!await ctx.until(async () => await server.count('written_book') === 1, 1500)) ctx.problem('taking the book gave none')
      if (!await server.hasBlock(pos, 'lectern[has_book=false]')) ctx.problem('the book is still on the lectern')
      await ctx.compare(300)
      // Without a book there the same click would put the one in the hand on it, and without the lectern a block.
      await click('1', 'Open the lectern again')
      if (!await server.hasBlock(pos, 'lectern[has_book=false]') || await server.count('written_book') !== 1) ctx.problem('a click after that put the book back')
      await server.order(`clear ${ctx.username}`)
      // The player must still be able to do other things.
      await ctx.put(at(2, 0, 2), 'chest[facing=south]')
      ctx.touched.clear()
      await openBlock(ctx, at(2, 0, 2), 'chest[facing=south]', 'generic_9x3')
      client.closeWindow()
      return { opened: false }
    }
    if (!/written_book/.test(ctx.shownRaw(screen.read(0)))) ctx.problem(`the lectern shows ${ctx.shownRaw(screen.read(0))}, not a written book`)
    const press = n => client.write('enchant_item', { windowId: screen.id, enchantment: n })
    press(2)
    if (!await ctx.until(() => screen.props.get(0) === 1, 1500)) ctx.problem(`turning the page shows page ${screen.props.get(0)}, not 1`)
    if (await server.blockData(pos, 'Page') !== 1) ctx.problem(`the server's lectern is on page ${await server.blockData(pos, 'Page')}, not 1`)
    press(3)
    if (!await ctx.until(async () => await server.count('written_book') === 1, 1500)) ctx.problem('taking the book gave none')
    client.closeWindow()
    screenFaults(ctx, 'lectern')
    return { opened: true }
  }
}
