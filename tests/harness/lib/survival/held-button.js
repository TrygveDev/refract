// The left button held down, tick by tick as the games do it (`MultiPlayerGameMode.startDestroyBlock` and `continueDestroyBlock`;
// `PlayerControllerMP` before 1.14).
const TICK = 50
/** So many ticks the game rests after a dig it has finished. After a block it broke at one click it doesn't. */
const REST = 5

/** How much of a dig that takes `ms` a tick does. With no speed at a block without hardness that is 0/0, which never adds up to a whole. */
export const share = ms => ms === 0 ? 1 : ms === Infinity ? NaN : TICK / ms

/**
 * Holds the button at `pos` until `enough()`, or for `patience` milliseconds. A block that breaks at one click is hit again as soon as
 * it is back. Gives how often the game broke the block by itself, and for how long the button was down.
 */
export async function hold (driver, pos, { face = 1, enough = () => false, patience }) {
  const start = Date.now()
  const passed = () => Date.now() - start
  // How far the dig is, or null if there is none.
  let [broken, progress, rest] = [0, null, 0]
  const gone = sequence => { driver.remove(pos, sequence); broken++; progress = null }
  for (let tick = 1; !enough() && passed() < patience; tick++) {
    driver.alive()
    if (rest > 0) rest--
    else if (driver.block(pos)?.air) {
      if (progress !== null) driver.giveUp(pos, face)
      progress = null
    } else {
      driver.wave()
      const part = share(driver.digMs(pos))
      if (progress === null) {
        const sequence = driver.hit(pos, face)
        progress = 0
        if (part >= 1) gone(sequence)
      } else {
        progress += part
        if (progress >= 1) {
          gone(driver.finish(pos, face))
          rest = REST
        }
      }
    }
    await new Promise(resolve => setTimeout(resolve, Math.max(1, tick * TICK - passed())))
  }
  if (progress !== null) driver.giveUp(pos, face)
  return { broken, ms: passed() }
}
