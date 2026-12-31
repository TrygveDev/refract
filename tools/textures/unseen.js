// The blocks that have nothing of their own to see in the newest game, which a game without them shows right by showing nothing: air of another name, and water that is a column of bubbles.
import { hasMark } from './marks.js'

// What flies about a block is something to see too, and a game makes it by itself for a block it knows. These are the blocks a game without them is sent it for: the bubbles of
// a column (engine/steps/s340_393/fizz.calx).
const SENT = ['bubble_column']

/**
 * Whether there is nothing to see of `block`, as `wanted` of wanted.js gives it, but for the water it is in: it has no model, nothing to aim at, no mark for a player who holds one, and nothing that the game's code
 * draws in its place, as it does for what has a block entity.
 */
export const unseen = ({ name, facts: { does }, looks }) => !hasMark(name) && !does.triggerEvent && (!does.animateTick || SENT.includes(name)) &&
  looks.every(({ shape, is }) => shape.shape === 'none' && !is.outline.length)

/** Whether a game shows nothing of `block` either: `now` says what it has for a look, which is air, or water that stands still. */
export const asUnseen = (block, now) => unseen(block) && block.looks.every(look => {
  const state = now(look)
  return look.wet ? state?.block === 'water' && state.props.level === '0' : state?.block === 'air'
})
