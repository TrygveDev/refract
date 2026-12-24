// What a click with a bundle does in the game's own picture, before the server has answered, from 1.17 on (`BundleItem` and
// `BundleContents` in the jars of 1.17.1 to 26.4.1). Works on wire stacks of any version.
import { createRequire } from 'node:module'
import { itemRegistry } from './items.js'

const nbt = createRequire(import.meta.url)('prismarine-nbt')

/** The button that puts something into a bundle. The other one changes a bundle and a stack round. */
export const fillsWith = protocol => protocol < 768 ? 1 : 0

const numbers = new Map()
function numberOf (protocol, name) {
  if (!numbers.has(protocol)) numbers.set(protocol, new Map([...itemRegistry(protocol).items].map(([id, name]) => [name, id])))
  return numbers.get(protocol).get(name)
}
const nameOf = (protocol, stack) => itemRegistry(protocol).items.get(stack.itemId)
export const isBundle = (protocol, stack) => protocol >= 755 && !!stack && /(^|_)bundle$/.test(nameOf(protocol, stack) ?? '')

/** What is in a bundle, as stacks, the one that went in last first. */
export function inside (protocol, bundle) {
  if (protocol >= 766) return (bundle.components ?? []).find(c => c.type === 'bundle_contents')?.data.contents ?? []
  return (bundle.nbtData?.value?.Items?.value?.value ?? []).map(({ id, Count, tag }) =>
    ({ present: true, itemId: numberOf(protocol, id.value.replace(/^minecraft:/, '')), itemCount: Count.value, nbtData: tag && { ...tag, name: '' } }))
}

// The bundle with other stacks in it. An empty one says nothing of what is in it.
function filled (protocol, bundle, contents) {
  if (protocol >= 766) {
    const components = (bundle.components ?? []).filter(c => c.type !== 'bundle_contents')
    if (contents.length) components.push({ type: 'bundle_contents', data: { contents } })
    return { ...bundle, components, addedComponentCount: components.length }
  }
  const { Items, ...tag } = bundle.nbtData?.value ?? {}
  if (contents.length) {
    tag.Items = nbt.list(nbt.comp(contents.map(s => ({
      id: nbt.string(`minecraft:${nameOf(protocol, s)}`),
      Count: nbt.byte(s.itemCount),
      ...(s.nbtData ? { tag: nbt.comp(s.nbtData.value) } : {})
    }))))
  }
  return { ...bundle, nbtData: Object.keys(tag).length ? { ...nbt.comp(tag), name: '' } : undefined }
}

const mostOf = (protocol, stack) => stack.components?.find(c => c.type === 'max_stack_size')?.data ?? itemRegistry(protocol).rows.get(stack.itemId)?.stackSize ?? 64
// In parts of a 64th, as every game's limits divide it.
const weigh = (protocol, stack) => isBundle(protocol, stack) ? 4 + load(protocol, inside(protocol, stack)) : 64 / mostOf(protocol, stack)
const load = (protocol, contents) => contents.reduce((sum, s) => sum + weigh(protocol, s) * s.itemCount, 0)

/**
 * `{ there, held }` after a click on a slot with `there` and `held` on the cursor, null for nothing, or null if it is an ordinary click.
 * `same` says whether two stacks go on one pile.
 */
export function predictBundle (protocol, held, there, button, same) {
  const some = (stack, itemCount) => itemCount > 0 ? { ...stack, itemCount } : null
  const put = (bundle, stack) => {
    const contents = inside(protocol, bundle)
    const count = /shulker_box$/.test(nameOf(protocol, stack)) ? 0 : Math.min(stack.itemCount, Math.max(0, Math.floor((64 - load(protocol, contents)) / weigh(protocol, stack))))
    if (!count) return [bundle, stack]
    const pile = mostOf(protocol, stack) > 1 ? contents.find(s => same(s, stack)) : undefined
    return [filled(protocol, bundle, [some(stack, count + (pile?.itemCount ?? 0)), ...contents.filter(s => s !== pile)]), some(stack, stack.itemCount - count)]
  }
  const take = bundle => {
    const [first = null, ...rest] = inside(protocol, bundle)
    return [first ? filled(protocol, bundle, rest) : bundle, first]
  }
  const fills = button === fillsWith(protocol)
  if (isBundle(protocol, held)) {
    if (there && fills) { const [bundle, left] = put(held, there); return { there: left, held: bundle } }
    if (!there && button === 1) { const [bundle, out] = take(held); return { there: out, held: bundle } }
  }
  if (isBundle(protocol, there)) {
    if (held && fills) { const [bundle, left] = put(there, held); return { there: bundle, held: left } }
    if (!held && button === 1) { const [bundle, out] = take(there); return { there: bundle, held: out } }
  }
  return null
}
