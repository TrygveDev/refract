// Independent client-side interpretation of block states and inventory slots.
// The engine's mapping tables are deliberately not used as expected results.
import fs from 'node:fs'
import minecraftData from 'minecraft-data'

// The numeric states minecraft-data names wrongly, as the game has them. The rules say where that is read.
const RIGHT = Object.fromEntries([...fs.readFileSync(new URL('../../../tools/datagen/mappings/borrow.txt', import.meta.url), 'utf8').matchAll(/^numeric (\d+:\d+) (\S+) --/gm)].map(([, key, state]) => [key, state]))

// A flattened ID is a mixed-radix index. The last property changes fastest.
export function properties (block, id) {
  const values = {}
  let index = id - block.minStateId
  for (let i = block.states.length - 1; i >= 0; i--) {
    const field = block.states[i]
    const digit = index % field.num_values
    values[field.name] = String(field.values?.[digit] ?? (field.type === 'bool' ? digit === 0 : digit))
    index = Math.floor(index / field.num_values)
  }
  return values
}

export function blockIndex (protocol, blocks) {
  const states = new Map()
  const names = new Set()
  if (protocol < 393) {
    const available = new Set(blocks.map(b => b.id))
    if (protocol === 210) for (let id = 213; id <= 217; id++) available.add(id)
    for (const [key, spec] of Object.entries({ ...minecraftData.legacy.pc.blocks, ...RIGHT })) {
      const [id, meta] = key.split(':').map(Number)
      if (!available.has(id)) continue
      const [name, fields] = spec.replace(/^minecraft:/, '').replace(/\]$/, '').split('[')
      const props = fields ? Object.fromEntries(fields.split(',').map(s => s.split('='))) : {}
      states.set(id * 16 + meta, { name, props })
      names.add(name)
    }
  } else {
    for (const block of blocks) {
      names.add(block.name)
      for (let id = block.minStateId; id <= block.maxStateId; id++) {
        states.set(id, { name: block.name, props: properties(block, id) })
      }
    }
  }
  return { states, names }
}

const TALL_PLANTS = new Set(['sunflower', 'lilac', 'tall_grass', 'large_fern', 'rose_bush', 'peony'])
const shapes = ['stairs', 'slab', 'door', 'trapdoor', 'button', 'bed', 'fence_gate']
function shape (name) {
  return shapes.find(s => name.endsWith('_' + s))
}

/** Whether something that grows on the sides of its place is on one a vine can be on. */
const on = props => ['north', 'east', 'south', 'west', 'up'].some(side => props[side] === 'true')

// Only compare properties carried on the wire. Numeric stairs derive corners
// from neighbours and a door carries different bits in each half.
export function stateProblem (protocol, source, target, names) {
  if (!target) return 'unrecognised state or metadata'
  const { name, props } = source
  const numeric = protocol < 393
  // An old client takes the kind of a tall plant's upper half from the half below it.
  if (numeric && props.half === 'upper' && TALL_PLANTS.has(name) && TALL_PLANTS.has(target.name) && target.props.half === 'upper') return
  // The upper half of a small one is nothing from 1.21.5 on. `block-states.js` knows which.
  if (name === 'pitcher_crop' && target.name === 'air') return
  if (name !== target.name && names.has(name) && !(numeric && name.startsWith('potted_'))) return 'changed native block'
  if (target.name === 'vine' && !on(target.props) && !(numeric && props.up === 'true') && (on(props) || props.down !== 'false' && name !== 'vine')) return 'a vine on no side'
  const kind = shape(name)
  // Two slabs on each other are a whole block, and may go as one.
  if (kind === 'slab' && props.type === 'double' && !shape(target.name)) return
  if (kind && kind !== shape(target.name)) return 'changed shape'
  let fields = []
  if (kind === 'door') {
    fields = numeric
      ? (props.half === 'upper' ? ['half', 'hinge', 'powered'] : ['half', 'facing', 'open'])
      : ['half', 'hinge', 'powered', 'facing', 'open']
  } else if (kind === 'button' || name === 'lever') {
    fields = ['face', 'powered']
    if (!numeric || props.face === 'wall') fields.push('facing')
    else if (name === 'lever' && axis(props.facing) !== axis(target.props.facing)) return 'changed lever axis'
  } else if (kind === 'stairs') fields = numeric ? ['half', 'facing'] : ['half', 'facing', 'shape']
  else if (kind === 'slab') fields = ['type']
  else if (kind === 'trapdoor') fields = ['half', 'facing', 'open']
  else if (kind === 'bed') fields = ['part', 'facing']
  else if (kind === 'fence_gate') fields = ['open', 'facing']
  else if (props.axis && target.props.axis) fields = ['axis']
  else if (target.name === 'pointed_dripstone') fields = ['vertical_direction', 'thickness']
  else if (name === 'command_block' && protocol < 107) fields = [] // it got a direction in 1.9
  else if (name === 'comparator') fields = ['facing', 'mode', 'powered']
  else if (name === target.name && props.facing && target.props.facing) fields = ['facing']
  for (const key of fields) {
    if (props[key] !== target.props[key]) return key + ': ' + props[key] + ' -> ' + target.props[key]
  }
  if (props.waterlogged && target.props.waterlogged && props.waterlogged !== target.props.waterlogged) return 'changed waterlogging'
}

function axis (direction) {
  return ['east', 'west'].includes(direction) ? 'x' : 'z'
}

export function itemIndex (protocol, rows) {
  const items = new Map(rows.map(row => [row.id, row.name]))
  const names = new Set()
  if (protocol < 393) {
    for (const [key, value] of Object.entries(minecraftData.legacy.pc.items)) {
      if (items.has(Number(key.split(':')[0]))) names.add(value.replace(/^minecraft:/, ''))
    }
  } else for (const name of items.values()) names.add(name)
  return { items, names }
}

export function itemProblem (protocol, source, slot, { items, names }) {
  const id = slot?.itemId ?? slot?.blockId
  if (!items.has(id) || items.get(id) === 'air') return 'missing or unknown item ' + id
  if (slot.itemCount !== source.count) return 'wrong stack size'
  const name = source.name
  let expected = names.has(name) ? name : null
  if (name === 'structure_void' && protocol < 210) expected = 'barrier'
  // The table is 1.12's; the dragon head came in 1.9.
  if (name === 'dragon_head' && protocol < 107) expected = 'wither_skeleton_skull'
  if (name.endsWith('_cushion') && protocol < 777) expected = name.replace(/_cushion$/, '_carpet')
  // With the pack one goes as a tool up to 1.13.2, wherever nobody looks at what is drawn on it (`LOOK_NOTE` in engine/types/substitute.calx).
  if (name.endsWith('_map') && !names.has(name) && !slot.nbtData?.value?.['Refract|worn']) expected = 'filled_map'
  if (name === 'happy_ghast_spawn_egg' && protocol < 771 && protocol >= 393) expected = 'ghast_spawn_egg'
  let actual = items.get(id)
  if (protocol < 393) {
    // Different colours can share an ID. Use the metadata for variants.
    const variant = minecraftData.legacy.pc.items[id + ':' + slot.itemDamage]
    if (variant) actual = variant.replace(/^minecraft:/, '')
    // Before 1.12 the bed has only a single inventory variant.
    if (protocol < 335 && name.endsWith('_bed')) return id === 355 && slot.itemDamage === 0 ? undefined : 'wrong bed'
    if (name === 'pig_spawn_egg' || name === 'ghast_spawn_egg' || name === 'happy_ghast_spawn_egg') {
      const pig = name === 'pig_spawn_egg'
      const mob = slot.nbtData?.value?.EntityTag?.value?.id?.value
      if (id !== 383 || mob?.toLowerCase().replace(/^minecraft:/, '') !== (pig ? 'pig' : 'ghast')) return 'wrong egg entity'
      if (protocol === 47 && slot.itemDamage !== (pig ? 90 : 56)) return 'wrong egg metadata'
      return
    }
  }
  if (expected && expected !== actual) return 'expected ' + expected + ', got ' + actual
}
