// TRIAL, not for main. Packs with more models than today's: a size more for each item, three more, and those for blocks in states unlike their item.
import fs from 'node:fs'
import path from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { Jar } from '../../../tools/textures/jar.js'
import { packFor, zip } from './real-client/packs.js'

/** How many items 26.4.1 has, about, and how many models the states of blocks take that look unlike their item. */
const ITEMS = 1500
const STATES = 2900
export const VARIANTS = { today: [0, 0], before: [0, 0], after: [0, 0], one: [1, 0], three: [3, 0], states: [0, STATES], all: [3, STATES] }

const json = value => Buffer.from(JSON.stringify(value))

/** The pack `bytes` for the game in the file `jar`, with so many more models. */
export function more (bytes, jar, variant) {
  const [sizes, states] = VARIANTS[variant]
  const pack = new Jar('the pack', '', bytes)
  const game = new Jar('the game', '', fs.readFileSync(jar))
  const files = new Map([...pack.files.keys()].filter(f => !f.endsWith('/')).map(f => [f, pack.readPath(f)]))
  const at = name => `assets/minecraft/models/${name}.json`
  const model = name => JSON.parse(files.get(at(name)) ?? game.readPath(at(name)))
  const list = folder => [...game.files.keys()].filter(f => f.startsWith(at(folder).replace('.json', '/')) && f.endsWith('.json')).map(f => f.slice('assets/minecraft/models/'.length, -5))
  // Those that are an item's own, and draw something.
  const items = list('item').filter(n => { const m = model(n); return m.parent && !/builtin\/entity|template/.test(m.parent) && !/template|generated|handheld/.test(n) })
  const drawn = list('block').filter(n => { const m = model(n); return m.parent && m.textures && !/template/.test(n) })
  const own = new Map()
  const say = (item, number, name) => {
    if (!own.has(item)) own.set(item, model(item))
    const m = own.get(item)
    m.overrides = [...(m.overrides ?? []), { predicate: { custom_model_data: number }, model: `refract:${name}` }]
  }
  const head = scale => ({ display: { head: { rotation: [0, 180, 0], translation: [0, 6, 0], scale: [scale, scale, scale] } } })
  let made = 0
  for (let size = 0; size < sizes; size++) {
    for (let i = 0; i < ITEMS; i++) {
      const item = items[i % items.length]
      const name = `size/${size}/${i}`
      files.set(`assets/refract/models/${name}.json`, json({ parent: `minecraft:${item}`, ...head(1.6 + size) }))
      say(item, 7000000 + size * ITEMS + i, name)
      made++
    }
  }
  for (let i = 0; i < states; i++) {
    const name = `state/${i}`
    files.set(`assets/refract/models/${name}.json`, json({ parent: `minecraft:${drawn[i % drawn.length]}`, ...head(1.6 + i % 3) }))
    say(items[i % items.length], 8000000 + i, name)
    made++
  }
  for (const [item, m] of own) files.set(at(item), json(m))
  const packed = [...files].reduce((sum, [name, data]) => sum + Math.min(deflateRawSync(data).length, data.length) + 2 * name.length + 76, 0)
  return { bytes: zip([...files]), made, files: files.size, packed }
}

/** Puts it into the game's folder in place of the one the server at `port` has for `version`, once that has made it. */
export async function putInTrial ({ version, port, game, jar, variant }) {
  // The build says itself which pack it has, as this table is of the branch the trial is on.
  const sha1 = process.env.TRIAL_SHA1 ?? packFor(version).sha1
  let bytes
  for (let i = 0; i < 180 && !bytes; i++) {
    const response = await fetch(`http://127.0.0.1:${port}/${sha1}.zip`).catch(() => null)
    if (response?.ok) bytes = Buffer.from(await response.arrayBuffer())
    else await new Promise(resolve => setTimeout(resolve, 1000))
  }
  if (!bytes) throw new Error('the server has no pack')
  const all = more(bytes, jar, variant)
  const folder = path.join(game, 'resourcepacks')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'trial.zip'), all.bytes)
  return { ...all, bytes: bytes.length }
}
