// The line over the hotbar: its words and their colors, one without anything in it, and one the game itself writes there.
// A 1.8 to 1.10.2 client gets it as a chat message, of which it draws the letters alone, so the colors have to be codes in
// them. A later one is told by the `title` packet or one of its own, whose text it draws as it is.
import { at } from '../context.js'
import { component, looks } from '../text.js'
import { listen } from '../player.js'

const HEALTH = [{ text: '20', color: 'red' }, { text: ' of ', color: 'gray', bold: true }, { text: '40', color: '#5555f0' }]

/** The letters of a component, codes and all, with a translation as its key and what stands in it. */
function letters (c) {
  if (c == null) return ''
  if (typeof c !== 'object') return String(c)
  if (Array.isArray(c)) return c.map(letters).join('')
  return (c.translate ? `<${c.translate}|${letters(c.with)}>` : letters(c.text ?? c[''])) + letters(c.extra)
}

/** What a packet draws over the hotbar: a text as the client draws it, or undefined. */
function drawn (name, d, protocol) {
  if (name === 'chat' && d.position === 2) return protocol < 735 ? letters(component(d.message)) : component(d.message)
  if (name === 'title' && d.action === 2) return component(d.text)
  if (name === 'action_bar') return component(d.text)
  if (name === 'system_chat' && (d.isActionBar || d.type === 2)) return component(d.content)
}

export default {
  name: 'hotbar-line',
  timeoutMs: 30000,
  async run (ctx) {
    const { client, server, protocol } = ctx
    const lines = []
    const stop = listen(client, (name, data) => {
      const line = drawn(name, data, protocol)
      if (line !== undefined) lines.push(line)
    })
    const next = async (what, order) => {
      const from = lines.length
      await order()
      if (await ctx.until(() => lines.length > from, 3000)) return lines[from]
      ctx.problem(`${what}: nothing was drawn over the hotbar`, ctx.packets(/chat|title|action_bar/))
    }
    const tell = text => () => server.order(`title ${ctx.username} actionbar ${JSON.stringify(text)}`)
    const told = async (what, text) => {
      const line = await next(what, tell(text))
      const [want, got] = [JSON.stringify(looks(text, {}, protocol < 735)), JSON.stringify(looks(line))]
      if (line !== undefined && got !== want) ctx.problem(`${what}: the client draws ${got}, not ${want}`)
    }
    const chest = at(0, 0, 2)
    try {
      await told('a line of a plugin', HEALTH)
      await told('an empty line', { text: '' })
      await server.setBlock(chest, 'chest[facing=north]{lock:{items:"minecraft:diamond"},CustomName:{text:"Safe",color:"gold"}}')
      ctx.touch(chest, 'chest')
      // mineflayer clicks on a block only with something in its hand.
      await ctx.give(36, 'stick')
      const line = await next('a locked chest', () => client.place(chest, 1))
      const words = letters(line)
      if (line !== undefined && !/isLocked\|.*Safe/.test(words)) ctx.problem(`a locked chest: the client draws ${JSON.stringify(line)}`)
      return { summary: 'a line in three colors, an empty one and a locked chest', lines }
    } finally {
      stop()
      await server.setBlock(chest, 'air')
    }
  }
}
