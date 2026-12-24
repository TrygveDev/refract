// A mob the client does not have is shown as another one. Its real name must come with it, shown only
// when the player aims at it, but for those 1.8 shows as something they aren't at all (engine/stand_ins.calx, `MISTAKEN`), and a name tag must still win.
import { HOME } from '../context.js'
import { listen, summon } from '../entities.js'

/** Mobs, each with its name and the first protocol whose client has it. */
const MOBS = [
  ['cow', 'Cow', 0], ['donkey', 'Donkey', 0], ['husk', 'Husk', 210], ['polar_bear', 'Polar Bear', 210], ['parrot', 'Parrot', 335],
  ['pufferfish', 'Pufferfish', 393], ['fox', 'Fox', 477], ['bee', 'Bee', 573], ['hoglin', 'Hoglin', 735], ['axolotl', 'Axolotl', 755],
  ['warden', 'Warden', 759], ['camel', 'Camel', 761], ['sniffer', 'Sniffer', 762], ['breeze', 'Breeze', 765], ['armadillo', 'Armadillo', 766],
  ['creaking', 'Creaking', 768], ['happy_ghast', 'Happy Ghast', 771], ['copper_golem', 'Copper Golem', 773], ['nautilus', 'Nautilus', 774],
  ['sulfur_cube', 'Sulfur Cube', 776], ['frostbite', 'Frostbite', 778]
]

/** Those whose name always shows on 1.8. */
const MISTAKEN = ['polar_bear', 'hoglin', 'axolotl', 'warden', 'happy_ghast', 'sulfur_cube']

/** Fish there are an item on a stand. Nobody can aim at the mob below it, so the stand shows their name too (engine/steps/s047_107/fish.calx). */
const FISH = ['pufferfish']

/** Fish there are an item on a stand. Nobody can aim at the mob below it, so the stand shows their name too (engine/steps/s047_107/fish.calx). */
const FISH = ['pufferfish']

/** The ID of the stand over entity 0 that shows its name there. */
const STANDS = -1610612736

const PLAYER_NAME = 'Bob'

/** The custom name the client has for entity `id` as text with the keys in it, null if none, and whether it always shows. */
export function nameOf (client, id) {
  const data = client.bot ? client.bot.entities[id]?.metadata : client.world.mobs.get(id)?.metadata
  const [name, always] = client.bot ? [data?.[2], data?.[3]] : [data?.get('custom_name'), data?.get('custom_name_visible')]
  return { name: name === undefined || name === null || name === '' ? null : typeof name === 'string' ? name : JSON.stringify(name), always: Boolean(always) }
}

/** Whether `name` tells the player that the mob is a `english`: the word, or a key of the game's for it. */
export const says = (name, english, type, protocol) =>
  Boolean(name) && (name.includes(english) || (protocol >= 393 && new RegExp(`entity\\.(minecraft\\.)?${type}\\b`).test(name)))

/** When the name over a mob on 1.8 is gone, as it is in the newest game, and that it comes back. */
async function hiddenNames (ctx, heard, at) {
  const { server, client } = ctx
  const mob = await summon(ctx, heard, 'cow', { ...at, nbt: `,CustomName:"${PLAYER_NAME}",CustomNameVisible:1b` })
  const rider = await summon(ctx, heard, 'chicken', at)
  const isOver = () => Boolean(client.bot.entities[STANDS + mob.id])
  if (!await ctx.until(isOver, 1500)) ctx.problem('a cow whose name always shows has none over it')
  await server.order('team add unseen')
  await server.order('team modify unseen nametagVisibility never')
  for (const [what, off, on] of [
    ['is ridden', `ride ${rider.selector} mount ${mob.selector}`, `ride ${rider.selector} dismount`],
    ['is invisible', `effect give ${mob.selector} invisibility 60`, `effect clear ${mob.selector}`],
    ['is in a team that hides it', `team join unseen ${mob.selector}`, `team leave ${mob.selector}`]
  ]) {
    await server.order(off)
    if (!await ctx.until(() => !isOver(), 1500)) ctx.problem(`the name over a cow stays while it ${what}`)
    await server.order(on)
    if (!await ctx.until(isOver, 1500)) ctx.problem(`the name over a cow doesn't come back after it ${what}`)
  }
  await server.order('team remove unseen')
  await server.ask(`kill ${mob.selector}`)
  if (!await ctx.until(() => !client.bot.entities[mob.id] && !isOver(), 3000)) ctx.problem('the name over a cow stays when it has died')
  await server.ask(`kill ${rider.selector}`)
}

export default {
  name: 'mob-names',
  timeoutMs: 90000,
  async run (ctx) {
    const { server, client } = ctx
    const heard = listen(client)
    const shown = {}
    const at = { x: HOME.x + 0.5, z: HOME.z + 3.5 }
    try {
      for (const [type, english, since] of MOBS) {
        const mob = await summon(ctx, heard, type, at)
        const lacks = ctx.protocol < since
        const right = () => { const { name, always } = nameOf(client, mob.id); return always === (ctx.protocol < 107 && MISTAKEN.includes(type)) && (lacks ? says(name, english, type, ctx.protocol) : name === null) }
        // 1.8 shows no name over a mob by itself, so a stand does (engine/steps/s047_107/names.calx).
        const over = () => nameOf(client, STANDS + mob.id)
        if (ctx.protocol < 107 && !await ctx.until(() => MISTAKEN.includes(type) || FISH.includes(type) ? over().always && over().name === nameOf(client, mob.id).name : !client.bot.entities[STANDS + mob.id], 1000)) ctx.problem(`${type}: over it is ${JSON.stringify(over())}`)
        if (!await ctx.until(right, 1000)) ctx.problem(`${type}: the client ${lacks ? 'does not have it and' : 'has it, but'} is told ${JSON.stringify(nameOf(client, mob.id))}`)
        if (lacks) shown[type] = nameOf(client, mob.id).name
        if (type === 'frostbite' || type === 'cow') {
          await server.order(`data merge entity ${mob.selector} {CustomName:"${PLAYER_NAME}"}`)
          if (!await ctx.until(() => says(nameOf(client, mob.id).name, PLAYER_NAME), 1500)) ctx.problem(`${type}: named ${PLAYER_NAME}, but the client has ${nameOf(client, mob.id).name}`)
          await server.order(`data remove entity ${mob.selector} CustomName`)
          if (!await ctx.until(right, 1500)) ctx.problem(`${type}: its name was taken away, and the client has ${nameOf(client, mob.id).name}`)
        }
        await server.ask(`kill ${mob.selector}`)
      }
      // A mob that is named before the client meets it.
      const named = await summon(ctx, heard, 'frostbite', { ...at, nbt: `,CustomName:"${PLAYER_NAME}"` })
      await ctx.idle(300)
      const { name } = nameOf(client, named.id)
      if (!says(name, PLAYER_NAME) || name.includes('Frostbite')) ctx.problem(`a frostbite named ${PLAYER_NAME} reached the client as ${name}`)
      await server.ask(`kill ${named.selector}`)
      // And one named after something the game has a word for. Up to 1.12.2 a name is letters, so the word itself has to come.
      const after = await summon(ctx, heard, 'cow', { ...at, nbt: ',CustomName:{translate:"entity.minecraft.zombie"}' })
      const word = () => { const { name } = nameOf(client, after.id); return ctx.protocol <= 340 ? name === 'Zombie' : says(name, 'Zombie', 'zombie', ctx.protocol) }
      if (!await ctx.until(word, 1500)) ctx.problem(`a cow named after a zombie reached the client as ${nameOf(client, after.id).name}`)
      await server.ask(`kill ${after.selector}`)
      if (ctx.protocol < 107) await hiddenNames(ctx, heard, at)
    } finally {
      heard.stop()
      await server.ask('kill @e[type=!minecraft:player]')
    }
    return { shown }
  }
}
