// Refract's resource packs in a real client's run: answers the game's question about them as a player
// would.

import { items } from '../../../../tools/textures/data.js'
import { above, below } from '../../../../tools/textures/mappings.js'
import { toProtocol } from '../versions.js'
import { GUI_SCALE, sleep } from './client.js'

/** What Refract logs when the server hands them all out. */
export const READY = /Newer textures are ready/

/**
 * Says yes or no to the question the game opens over itself. Up to 1.16 its two buttons sit in the
 * same place. Later they move with the length of the text, and the keyboard reaches them: yes first.
 */
export async function answerPack ({ client, display, version, answer }) {
  const [major, minor] = version.split('.').map(Number)
  if (major > 1 || minor > 16) {
    for (const key of answer === 'yes' ? ['Tab', 'Return'] : ['Tab', 'Tab', 'Return']) {
      display.key(key)
      await sleep(300)
    }
    return
  }
  const width = display.width / GUI_SCALE
  const height = display.height / GUI_SCALE
  const x = width / 2 - 155 + (answer === 'yes' ? 75 : 235)
  const y = Math.floor(height / 6) + 106
  display.pointer(x * GUI_SCALE, y * GUI_SCALE)
  await sleep(300)
  await client.leftClick()
}

/** The items the game `version` lacks, which it sees by the pack or as stand-ins. */
export function newerItems (version) {
  const protocol = toProtocol(version)
  const [down, up] = [below(protocol, 'item'), above(protocol, 'item')]
  return [...items.values()].filter(i => up[down[i.id]] !== i.id).map(i => i.name)
}
