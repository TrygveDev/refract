// A dialog, on a game that has none: it is a book, and what the player clicks in it and writes in the chat gets to the server
// as an answer.
import { at } from '../context.js'
import { openBlock } from '../containers.js'
import { bookPages, clicks, component, plainText } from '../text.js'

const DIALOGS_FROM = 771
const QUESTION = {
  type: 'minecraft:multi_action',
  title: 'The shop',
  body: { type: 'minecraft:plain_message', contents: 'What do you want?' },
  inputs: [
    { type: 'minecraft:text', key: 'amount', label: 'How many' },
    { type: 'minecraft:single_option', key: 'kind', label: 'Of what', options: ['apples', 'pears'] }
  ],
  actions: [
    { label: 'Buy', action: { type: 'minecraft:dynamic/run_command', template: 'say I buy $(amount) $(kind)' } },
    { label: 'Leave' }
  ]
}

export default {
  name: 'question',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    if (protocol >= DIALOGS_FROM) return { summary: 'this game shows dialogs itself' }
    let from = client.texts.length
    let opened = client.read.length
    const lines = () => client.texts.slice(from).map(t => component(t.raw))
    const pages = () => bookPages(client.read.at(-1), client.stack?.(client.read.at(-1) ?? null))
    const linked = parts => new Map(parts.flatMap(part => [...clicks(part)]))
    // A word in the book is of several parts, one after the other with the same command.
    const inBook = () => {
      const found = new Map()
      for (const part of pages().flatMap(page => page.extra ?? [])) {
        const command = [...clicks(part).values()][0]
        if (command) found.set(command, (found.get(command) ?? '') + plainText(part))
      }
      return new Map([...found].map(([command, word]) => [word.trim(), command]))
    }
    const arrives = async text => {
      if (await ctx.until(() => lines().some(line => plainText(line).includes(text)), 3000)) return true
      ctx.problem(`"${text}" isn't in the chat, but ${lines().map(plainText).join(' | ') || 'nothing'}`)
      return false
    }
    // A book opens, says all of `texts`, and the hand is as the server knows it again.
    const opens = async (...texts) => {
      if (!await ctx.until(() => client.read.length > opened, 3000)) { ctx.problem(`no book opened with ${texts[0]}`); return false }
      const said = pages().map(plainText).join('\n')
      // Up to 1.15.2 a line ends before a word that doesn't fit, by a newline in place of the space (`steps.s765_766.pages`).
      for (const text of texts) if (!said.replaceAll('\n', ' ').includes(text)) ctx.problem(`"${text}" isn't in the book, but ${said || ctx.shownRaw(client.read.at(-1))}`)
      await ctx.compare(300)
      return true
    }
    const run = command => {
      from = client.texts.length
      opened = client.read.length
      if (client.bot) client.bot.chat(command)
      else client.send('chat_command', { command: command.slice(1) })
    }
    const click = word => {
      const command = inBook().get(word)
      if (!command) return ctx.problem(`nothing to click for ${word}, only ${[...inBook().keys()].join(' ')}`)
      run(command)
    }

    await server.order(`dialog show ${ctx.username} ${JSON.stringify(QUESTION)}`)
    if (!await opens('The shop', 'What do you want?', 'How many: [write]', '[apples] [pears]', '[Buy] [Leave]')) return { summary: 'nobody was asked' }
    const asked = pages().map(plainText)
    await arrives('The shop [open again]')
    const again = linked(lines()).get('[open again]')
    click('[write]')
    await arrives('Open the chat to click on that word')
    const write = linked(lines()).get('[write]')
    if (write !== '/refract answer amount ') ctx.problem(`[write] puts ${write} in the chat's line`)
    run(`${write ?? ''}12`)
    await opens('How many: 12 [change]')
    const buy = inBook().get('[Buy]')
    // From a line further up: each has the words of the same question.
    run('/refract answer 0.0')
    await arrives('That question is closed')
    click('[pears]')
    await opens('How many: 12 [change]')
    run(again)
    await opens('How many: 12 [change]')
    click('[Buy]')
    await arrives('I buy 12 pears')
    run(buy ?? '/refract answer 0.0')
    await arrives('That question is closed')
    if (client.read.length > opened) ctx.problem('a book opened after the answer')
    // It takes the place of a window, and the server takes clicks in the inventory afterwards.
    await ctx.give(20, 'stick', 7)
    await ctx.put(at(2, 0, 2), 'chest[facing=south]')
    await openBlock(ctx, at(2, 0, 2), 'chest[facing=south]', 'generic_9x3')
    opened = client.read.length
    await server.order(`dialog show ${ctx.username} ${JSON.stringify(QUESTION)}`)
    await opens('The shop')
    await client.click(20)
    await client.click(21)
    await ctx.idle(300)
    if ((await server.inventory())[21]?.name !== 'stick') ctx.problem('the server took no click in the inventory after the book')
    return { summary: 'the server heard "I buy 12 pears"', asked }
  }
}
