// Text that floats in the world. From 1.19.4 on the client has text displays. An older one sees an armor
// stand for each line, invisible and without a size, whose name is the line. Over who carries the text the
// lines are on potion clouds and an evoker's fangs, which nobody sees (engine/steps/s761_762/captions.calx).
// Where those can't have them at the right height, and on 1.8, which has neither, they are on stands that go along.
import { HOME } from '../context.js'
import { listen, typeOf } from '../entities.js'
import { nameOf } from './mob-names.js'

/** How far the middle of a name is above the feet of a marker, and the middle of a display's last line above the display. */
const NAME = 0.4
const LETTERS = 0.125
const SPACING = 0.25
const NEAR = 0.05
/** How much what rides on each of them is lifted, how far the middle of a cloud's name is above its feet, and how much higher a rider of a cow is now than it was. */
export const LIFTS = { areaeffectcloud: 0.375, evocationfangs: 0.6, evokerfangs: 0.6 }
/** The numbers those games spawn them by that this program has no name for. */
const THINGS = { 3: 'areaeffectcloud', 79: 'evokerfangs' }
const CLOUD_NAME = 0.9
/** The radius with which a cloud's name is seen as far as any. Without one it is gone from eleven blocks on. */
const SEEN = 0.625
export const HIGHER = 0.32
/** How high above its place a cow has its riders in the newest game. */
export const COW = 1.3687
/** How far a line over somebody may be off. */
const OFF = 0.11
/** The first client whose names can have a font, by which the pack gives a text its own size, box and shadow (engine/steps/s761_762/printed.calx). All sizes stand on one line, so the middle of a larger one is higher: by this for each time the usual size. */
const FONTS = 735
const HIGHER_BY_SIZE = 0.075

/** The words of a name: a component as JSON or NBT, or a plain string with `§` codes. */
export function words (name) {
  if (name === null || name === undefined) return ''
  if (typeof name === 'string') {
    try { name = JSON.parse(name) } catch { return name.replace(/§./g, '') }
    if (typeof name === 'string') return name
  }
  if (Array.isArray(name)) return name.map(words).join('')
  const value = v => v && typeof v === 'object' && 'type' in v && 'value' in v ? value(v.value) : v
  const m = value(name)
  return typeof m === 'object' ? (value(m.text ?? m['']) ?? '') + (value(m.extra) ?? []).map(e => words(value(e))).join('') : String(m)
}

/** What a name says that may be written in the pack's fonts: its `text` without the letters that only lead or are a box, how many times the usual `size` it has, and whether it has a `box` of its own and a `shadow`. */
export function printed (name) {
  const runs = []
  const walk = (part, font) => {
    if (typeof part === 'string') return runs.push([font, part])
    if (Array.isArray(part)) return part.forEach((one, i) => walk(one, i ? part[0].font ?? font : font))
    runs.push([part.font ?? font, part.text ?? ''])
    for (const one of part.extra ?? []) walk(one, part.font ?? font)
  }
  let parsed
  try { parsed = JSON.parse(name) } catch {}
  if (!parsed || typeof parsed !== 'object' || !name.includes('refract:')) return { text: words(name), size: 1, box: false, shadow: false }
  walk(parsed)
  const of = prefix => runs.filter(([font]) => font?.startsWith(prefix))
  return {
    text: runs.filter(([font]) => font !== 'refract:text' && !font?.startsWith('refract:shadow_')).map(([, text]) => text.replace(/[\ue000-\uf8ff]/g, '')).join(''),
    size: Number(of('refract:text_')[0]?.[0].slice('refract:text_'.length) ?? 8) / 8,
    box: of('refract:text').some(([font, text]) => font === 'refract:text' && /[\ue100-\uf8ff]/.test(text)),
    shadow: of('refract:shadow_').length > 0
  }
}

/** Whether a name says `line` in the middle of spaces, which make each line as wide as the widest. The ends are alike but for one that is left over. */
const amid = (name, line) => name.trim() === line && Math.abs(name.indexOf(line) - (name.length - name.indexOf(line) - line.length)) <= 1

/** What rides on what for the client, told from what it has `heard`: the mount of each rider, what the client takes entity `id` for that a thing may be on, and how far those below `id` lift it. */
export function piles (client, heard, protocol) {
  const on = new Map()
  for (const { data } of heard.since(0, /^set_passengers$/)) {
    for (const [id, below] of on) if (below === data.entityId) on.delete(id)
    for (const id of data.passengers) on.set(id, data.entityId)
  }
  const under = id => protocol < 477 ? THINGS[heard.since(0, /^spawn_entity$/).findLast(p => p.data.entityId === id)?.data.type] : typeOf(client, id)
  const lift = id => { let up = 0; for (let it = on.get(id); it !== undefined; it = on.get(it)) up += LIFTS[under(it)] ?? 0; return up }
  return { on, under, lift }
}

export default {
  name: 'floating-text',
  timeoutMs: 40000,
  async run (ctx) {
    const { server, client, protocol } = ctx
    const heard = listen(client)
    const [x, y, z] = [HOME.x + 0.5, -57, HOME.z + 3.5]
    const mine = '@e[type=text_display,limit=1]'
    const fonts = Boolean(ctx.options.packs) && protocol >= FONTS
    /** The data spells the stand `ArmorStand`, `armorstand` or `armor_stand`.
     *  The lines the client shows near `x z`, from the top, with how high the middle of each is. */
    const shown = () => Object.values(client.bot.entities)
      .filter(e => /^armor_?stand$/i.test(e.name) && Math.hypot(e.position.x - x, e.position.z - z) < 1.5)
      .map(e => {
        const { name, always } = nameOf(client, e.id)
        const print = printed(name)
        return { ...print, always, hidden: Boolean(e.metadata?.[0] & 0x20), at: e.position.y - client.lift + NAME + HIGHER_BY_SIZE * (print.size - 1) }
      })
      .sort((a, b) => b.at - a.at)
    // Without the pack, and before 1.16, a text of another `size` has letters of the usual one, and neither a `box` of its own nor a `shadow`.
    const expect = async (what, lines, bottom, { size = 1, box = false, shadow = false } = {}) => {
      if (!fonts) [size, box, shadow] = [1, false, false]
      const right = () => {
        const now = shown()
        return now.length === lines.length && now.every((l, i) => amid(l.text, lines[i]) && l.always && l.hidden && l.size === size && l.box === box && l.shadow === shadow &&
          (bottom === null || Math.abs(l.at - (bottom + (LETTERS + (lines.length - 1 - i) * SPACING) * size)) < NEAR))
      }
      if (!await ctx.until(right, 1500)) {
        ctx.problem(`${what}: the client shows ${JSON.stringify(shown())}, and should show ${JSON.stringify(lines)}${bottom === null ? '' : ` ${size} times as large, with the last line ${LETTERS * size} above ${bottom}`}${box ? ', a box of its own' : ''}${shadow ? ', a shadow' : ''}`,
          ctx.packets(/entity|passengers/))
      }
    }
    /** The lines on a pile on who carries the text, from the top, with how high the middle of each is above where an older client has a rider. */
    const piled = () => {
      const { on, under, lift } = piles(client, heard, protocol)
      return Object.values(client.bot.entities).flatMap(e => {
        const { name, always } = nameOf(client, e.id)
        if (!name || !always || !words(name) || !on.has(e.id)) return []
        const cloud = under(e.id) in LIFTS
        const { text, size } = printed(name)
        return [{ text, size, at: lift(e.id) + (cloud ? CLOUD_NAME : NAME) + HIGHER_BY_SIZE * (size - 1), seen: !cloud || Object.values(e.metadata).includes(SEEN) }]
      }).sort((a, b) => b.at - a.at)
    }
    /** The same for the stands that go along with the cow. */
    const loose = () => shown().filter(l => l.text && l.always && l.hidden).map(({ text, size, at }) => ({ text, size, at: at + 60 - COW + HIGHER, seen: true }))
    const carried = () => { const now = piled(); return now.length ? now : loose() }
    const over = async (what, lines, size = 1) => {
      const right = () => {
        const now = carried()
        return now.length === lines.length && now.every((l, i) => amid(l.text, lines[i]) && l.seen && l.size === size &&
          Math.abs(l.at - (0.3 + HIGHER + (LETTERS + (lines.length - 1 - i) * SPACING) * size)) < OFF)
      }
      if (!await ctx.until(right, 1500)) ctx.problem(`${what}: the client shows ${JSON.stringify(carried())} over the cow, and should show ${JSON.stringify(lines)}`, ctx.packets(/entity|passengers/))
    }
    /** One that doesn't turn with the player is what a mark on a map says, in a frame nobody sees (engine/steps/s761_762/frames.calx). */
    const hangs = async () => {
      const start = Date.now()
      const frames = () => Object.values(client.bot.entities).filter(e => /item_?frame$/i.test(e.name) && e.metadata?.[0] & 0x20)
      const said = () => (heard.since(start, /^map$/).at(-1)?.data.icons ?? []).map(({ displayName: name = '' }) => printed(typeof name === 'string' ? name : JSON.stringify(name)).text.trim())
      const sees = async (what, lines) => {
        const right = () => frames().length === (lines.length ? 1 : 0) && (!lines.length || JSON.stringify(said()) === JSON.stringify(lines)) && !shown().some(l => l.text)
        if (!await ctx.until(right, 1500)) ctx.problem(`${what}: the client has ${frames().length} frames nobody sees and a map that says ${JSON.stringify(said())}, and should have ${JSON.stringify(lines)}`, ctx.packets(/entity|map/))
      }
      await server.order(`summon text_display ${x} -57 ${Math.floor(z) + 0.98} {text:"Hangs\\nstill",Rotation:[180f,0f]}`)
      await sees('a text that hangs still', ['Hangs', 'still'])
      await server.order(`data merge entity ${mine} {text:"Closed"}`)
      await sees('another text that hangs still', ['Closed'])
      await server.order(`data merge entity ${mine} {billboard:"center"}`)
      if (!await ctx.until(() => !frames().length && shown().filter(l => l.text).length === 1, 1500)) ctx.problem(`turned to the player: the client has ${frames().length} frames nobody sees and shows ${JSON.stringify(shown())}`, ctx.packets(/entity|map/))
      await server.order(`data merge entity ${mine} {billboard:"fixed"}`)
      await sees('hanging still again', ['Closed'])
      await server.order(`kill ${mine}`)
      await sees('removed from the wall', [])
    }
    try {
      const start = Date.now()
      await server.order(`summon text_display ${x} ${y} ${z} {text:{text:"Shop\\n",color:"gold",extra:[{text:"Open all day",color:"white"}]},billboard:"center"}`)
      if (protocol >= 762) {
        const here = () => heard.since(start, /^spawn_entity$/).some(p => Math.hypot(p.data.x - x, p.data.z - z) < 0.1)
        if (!await ctx.until(here, 1500)) ctx.problem('the text display never reached the client')
        return { shown: 'itself' }
      }
      await expect('two lines', ['Shop', 'Open all day'], y)
      await server.order(`data merge entity ${mine} {text:"Closed"}`)
      await expect('new text of one line', ['Closed'], y)
      // 200 pixels are 33 letters. `b` and `c` with the space between are 190.
      await server.order(`data merge entity ${mine} {text:"${'a'.repeat(30)} ${'b'.repeat(30)} c"}`)
      await expect('a text that is too wide', ['a'.repeat(30), `${'b'.repeat(30)} c`], y)
      await server.order(`data merge entity ${mine} {text:"up\\nhere"}`)
      await server.order(`tp ${mine} ${x} ${y + 1} ${z}`)
      await expect('moved up by one', ['up', 'here'], y + 1)
      await server.order(`data merge entity ${mine} {transformation:{translation:[0f,1f,0f],scale:[2f,2f,2f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}`)
      // At twice the size the middle of two lines, 0.25 up, is 0.5 up. Lines of the usual size are around that.
      await expect('moved and made larger by its transformation', ['up', 'here'], fonts ? y + 2 : y + 2.25, { size: 2, box: true })
      await server.order(`data merge entity ${mine} {shadow:1b,background:0}`)
      await expect('with a shadow and without a box', ['up', 'here'], fonts ? y + 2 : y + 2.25, { size: 2, shadow: true })
      await server.order(`data merge entity ${mine} {shadow:0b,background:1073741824}`)
      await server.order(`data merge entity ${mine} {transformation:{translation:[0f,0.3f,0f],scale:[1f,1f,1f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}`)
      await server.order(`summon cow ${x + 1} -60 ${z} {NoAI:1b,Silent:1b,Tags:["seat"]}`)
      await server.order(`ride ${mine} mount @e[tag=seat,limit=1]`)
      if (protocol < 107) {
        // One thing can be on another there and no more, so each line is on a stand of its own that goes along with the cow (engine/steps/s761_762/mounts.calx). What rides says nothing.
        const lines = () => shown().filter(l => l.text)
        const goes = async (what, words, low) => {
          const bottom = low + COW + 0.3
          const right = () => { const now = lines(); return now.length === words.length && now.every((l, i) => amid(l.text, words[i]) && l.always && l.hidden && Math.abs(l.at - (bottom + LETTERS + (words.length - 1 - i) * SPACING)) < NEAR) }
          if (!await ctx.until(right, 1500)) ctx.problem(`${what}: the client shows ${JSON.stringify(lines())}, and should show ${JSON.stringify(words)} with the last line ${LETTERS} above ${bottom}`, ctx.packets(/entity|passengers/))
        }
        await goes('riding a cow', ['up', 'here'], -60)
        await server.order(`data merge entity ${mine} {text:"up\\nand\\nhere"}`)
        await goes('a line more while it rides', ['up', 'and', 'here'], -60)
        await server.order(`tp @e[tag=seat,limit=1] ${x + 0.5} -59.5 ${z + 0.5}`)
        await goes('on a cow that went', ['up', 'and', 'here'], -59.5)
      } else {
        await over('riding a cow', ['up', 'here'])
        await server.order(`data merge entity ${mine} {text:"up\\nand\\nhere"}`)
        await over('a line more while it rides', ['up', 'and', 'here'])
        await server.order(`data merge entity ${mine} {text:"up\\nor\\nhere"}`)
        await over('another line while it rides', ['up', 'or', 'here'])
        await server.order(`ride ${mine} dismount`)
        // It stays where it was, and the cow goes.
        await server.order(`tp @e[tag=seat,limit=1] ${x + 0.5} -60 ${z + 0.5}`)
        const stays = () => Object.values(client.bot.entities).filter(e => /^armor_?stand$/i.test(e.name) && words(nameOf(client, e.id).name) && Math.hypot(e.position.x - x - 1, e.position.z - z) < NEAR).length
        if (!await ctx.until(() => piled().length === 0 && shown().filter(l => l.text).length === 3 && stays() === 3, 1500)) {
          ctx.problem(`off the cow: the client shows ${JSON.stringify(shown().map(l => l.text))} on stands, ${stays()} of them where the cow was, and ${JSON.stringify(piled())} over the cow`, ctx.packets(/entity|passengers/))
        }
        await server.order(`ride ${mine} mount @e[tag=seat,limit=1]`)
        await over('on the cow again', ['up', 'or', 'here'])
        if (fonts) {
          await server.order(`data merge entity ${mine} {transformation:{translation:[0f,0.3f,0f],scale:[0.5f,0.5f,0.5f],left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f]}}`)
          await over('half as large on the cow', ['up', 'or', 'here'], 0.5)
        }
      }
      await server.order(`kill ${mine}`)
      await server.order('kill @e[tag=seat]')
      await expect('removed', [], null)
      const left = () => Object.values(client.bot.entities).filter(e => piles(client, heard, protocol).under(e.id) in LIFTS)
      if (!await ctx.until(() => left().length === 0, 1500)) ctx.problem(`removed: the client still has ${left().map(e => e.name).join(', ')}`, ctx.packets(/entity|passengers/))
      if (fonts) await hangs()
    } finally {
      heard.stop()
      await server.ask('kill @e[type=!minecraft:player]')
    }
  }
}
