// What a block does by itself in an older game while it stands for a newer one that doesn't. From tables in the repository: what each game's blocks do (`tools/blocks/does.mjs`), and what each state goes as.
import fs from 'node:fs'
import path from 'node:path'
import { blocks, states } from '../../../tools/textures/data.js'
import { above, below } from '../../../tools/textures/mappings.js'
import { shownOn } from '../../../tools/textures/shown.js'
import { sentAs } from './block-acts.js'
import { repoRoot } from './paths.js'

/** The first protocol whose game says what its blocks do (1.14), and the last that lacks a block (26.3). */
export const [FIRST, LAST] = [477, 777]
const NEWEST = 779
/** Today's names of the blocks that had another one, which `does.json` has by the game's own. */
const BEFORE = { iron_chain: 'chain', short_grass: 'grass', dirt_path: 'grass_path' }
/** What is said as a number, and what it is on stone. */
const ON_STONE = { friction: 0.6, speed: 1, jump: 1 }

const NOTHING = {}
let said, all
/** What the block `name` does in the game of `protocol`: { method: the class that has it }, and the numbers of `ON_STONE` that are others. */
function doneBy (name, protocol) {
  said ??= new Map(JSON.parse(fs.readFileSync(path.join(repoRoot(), 'tools/blocks/does.json'), 'utf8')).does.flatMap(({ blocks, from }) => blocks.map(b => [b, from])))
  const at = name => said.get(name)?.findLast(([from]) => protocol >= from)?.[1]
  return at(name) ?? at(BEFORE[name]) ?? NOTHING
}

/**
 * What the game of `protocol` does by itself where a block of 26.4.1 goes as another one: { what, block, as, props, how } for each state that is lent. `what` is a method and the class that has it, or a number as in `friction 0.98`,
 * and `props` those of the state that is lent. `how`: its `look`, `under` a display, or what it goes as `without` the pack.
 */
export function doneByItself (protocol) {
  const [down, up] = [below(protocol), above(protocol)]
  const { looks, real, under } = shownOn(protocol)
  const [sent, lent, lies] = [new Map(sentAs(protocol)), new Map([...looks, ...real]), new Map(under)]
  const found = []
  // Each state of 26.4.1 with its block and its properties. To look one up by itself goes through the block's others each time.
  all ??= [...blocks.values()].flatMap(block => [...states(block)].map(([id, props]) => ({ id, block: block.name, props }))).sort((a, b) => a.id - b.id)
  for (const { name: block, minStateId, maxStateId } of blocks.values()) {
    const its = doneBy(block, NEWEST)
    const seen = new Set()
    for (let id = minStateId; id <= maxStateId; id++) {
      for (const [how, as] of [['look', lent.get(id)], ['under', lies.get(id)], ['without', sent.get(id) ?? id]]) {
        if (as === undefined) continue
        const [older, key] = [down[as], `${how} ${down[as]}`]
        if (seen.has(key)) continue
        seen.add(key)
        const { block: name, props } = all[up[older]]
        if (name === block) continue
        const does = doneBy(name, protocol)
        for (const k in does) if (!(k in ON_STONE) && !(k in its)) found.push({ what: `${k} ${does[k]}`, block, as: name, props, how })
        for (const k in ON_STONE) if ((does[k] ?? ON_STONE[k]) !== (its[k] ?? ON_STONE[k])) found.push({ what: `${k} ${does[k] ?? ON_STONE[k]}`, block, as: name, props, how })
      }
    }
  }
  return found
}
