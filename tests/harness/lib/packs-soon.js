// Lets a test that is about something else have its packs sooner.

// Of a server of its own pace. More would leave a step of the plugin, up to 2 ms, less of a tick than it may need (docs/dev/LEGACY_TEXTURES.md, "In small steps").
const HURRIED = 100
const USUAL = 20

/**
 * Lets a server that has just started tick five times as fast until `ready()`, which waits until the plugin says that its packs are made, and gives back what that does.
 *
 * The plugin makes its packs in some 600 steps and takes one a tick, so on every machine it takes 30 s at 20 ticks a second, with next to nothing to do. The packs
 * are the same. How a server makes them at its own pace is what `textures.js` plays, with all that can go wrong in between.
 */
export async function packsSoon (command, ready) {
  command(`tick rate ${HURRIED}`)
  try {
    return await ready()
  } finally {
    command(`tick rate ${USUAL}`)
  }
}
