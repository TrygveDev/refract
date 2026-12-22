// A second player is made an operator and gets the big tree of commands. The client must be able to
// read all of it, complete a command with it, and use one.
import { paths, registriesIn, unreadable } from '../command-tree.js'
import { listen, send } from '../player.js'
import { component, plainText } from '../text.js'

const NAME = 'RefractOp'
// 1.8 to 1.12.2 have no tree and ask the server for every word.
const TREE = 393

export default {
  name: 'operator',
  timeoutMs: 60000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const report = { parseErrors: [], handlerErrors: [], announced: null }
    const guest = new client.constructor({ port: client.port, protocol, username: NAME, trace: null, report, log: () => {} })
    const registries = []
    const trees = []
    const answers = []
    const stop = listen(guest, (name, data) => {
      registries.push(...registriesIn(name, data))
      if (name === 'declare_commands') trees.push(data)
      if (name === 'tab_complete') answers.push(data)
    })
    const here = () => { if (guest.ended) throw new Error(`the operator lost the connection: ${guest.ended}`) }
    const until = (ready, ms) => ctx.until(() => { here(); return ready() }, ms)
    const complete = async (text, wanted) => {
      const from = answers.length
      send(guest, 'tab_complete', protocol < TREE ? { text, assumeCommand: false } : { transactionId: 7, text })
      const answer = await until(() => answers[from], 3000)
      const words = answer?.matches.map(m => typeof m === 'string' ? m : m.match) ?? []
      if (!words.includes(wanted)) ctx.problem(`"${text}" is not completed with ${wanted}: ${answer ? words.slice(0, 5).join(', ') || 'nothing' : 'no answer'}`)
      return words.length
    }
    const commands = tree => paths(tree).filter(([words]) => !words.includes(' ')).length
    let read = ''
    try {
      await guest.connect()
      if (protocol >= TREE && !await until(() => trees.length)) ctx.problem('a player gets no tree of commands')
      const before = trees.length
      await server.order(`op ${NAME}`)
      if (protocol >= TREE) {
        const tree = await until(() => trees[before], 5000)
        if (!tree) throw new Error('an operator gets no tree of commands')
        const wrong = unreadable(protocol, tree, registries)
        if (wrong.length) ctx.problem(`the client can't read ${wrong.length} arguments: ${wrong.slice(0, 5).join('; ')}`, wrong)
        if (commands(tree) <= commands(trees[0])) ctx.problem(`an operator has ${commands(tree)} commands, and a player ${commands(trees[0])}`)
        read = `${commands(tree)} commands of ${tree.nodes.length} nodes, `
      }
      if (protocol < TREE) await complete('/tim', '/time')
      const words = await complete('/advancement grant @s only ', 'minecraft:adventure/adventuring_time')
      const from = guest.texts.length
      if (protocol >= 759) send(guest, 'chat_command', { command: 'time set noon', timestamp: BigInt(Date.now()), salt: 0n, argumentSignatures: [], signedPreview: false, messageCount: 0, acknowledged: Buffer.alloc(3), previousMessages: [], checksum: 0 })
      else send(guest, 'chat', { message: '/time set noon' })
      const answer = await until(() => guest.texts[from], 3000)
      if (!answer) ctx.problem('/time set noon got no answer')
      if (protocol >= TREE) {
        const last = trees.length
        await server.order(`deop ${NAME}`)
        const tree = await until(() => trees[last], 5000)
        if (!tree) ctx.problem('the tree stays when the player is no operator any more')
        else if (commands(tree) !== commands(trees[0])) ctx.problem(`${commands(tree)} commands are left, and a player has ${commands(trees[0])}`)
      }
      for (const e of [...report.parseErrors, ...report.handlerErrors]) ctx.problem(`client error: ${JSON.stringify(e)}`)
      return { summary: `${read}${words} advancements to complete with, /time says "${answer ? plainText(component(answer.raw)) : ''}"` }
    } finally {
      stop()
      await server.ask(`deop ${NAME}`)
      await guest.quit().catch(() => {})
    }
  }
}
