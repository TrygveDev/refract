// Copper armor on who wears it, from 1.17 to 1.19.3. How that is done is in shaders.js. From 1.19.4 on it is a trim, and from 1.21.2 on an item says it itself (files.js).
import { enlarged, text } from './files.js'
import { FINER, MARKS, WITHIN, armored } from './shaders.js'
import { alpha } from './states.js'

/** How wide and high the pictures of armor are that is worn. */
const SIZE = [64, 32]
/** Where the mark goes. */
const CORNER = [0, 0, 1, 1]

/** Leather armor that is copper armor where it is dyed like that. */
export function dressArmor (files) {
  for (const [layer, old] of [['humanoid', 1], ['humanoid_leggings', 2]]) {
    const [leather, straps, copper] = ['leather', 'leather_overlay', 'copper'].map(name => `textures/entity/equipment/${layer}/${name}.png`)
    free(files.newest, leather, [CORNER, ...Object.values(WITHIN).flat().map(([,, width, height, x, y]) => [x, y, width, height].map(n => n / FINER))])
    free(files.newest, straps, [CORNER])
    const name = `assets/minecraft/textures/models/armor/leather_layer_${old}`
    files.files.set(`${name}.png`, enlarged(leather, FINER, MARKS.leather, [[copper, WITHIN.copper], [straps, WITHIN.straps]]))
    files.files.set(`${name}_overlay.png`, enlarged(straps, 1, MARKS.straps))
  }
  for (const [path, how] of Object.entries(armored(files.protocol))) files.files.set(path, text(how))
}

// What is put into a picture has to lie where it has nothing: `places` as [x, y, width, height].
function free (jar, file, places) {
  const { width, height, at } = alpha(jar.read(file))
  if (`${[width, height]}` !== `${SIZE}`) throw new Error(`${file} is ${width} by ${height}`)
  for (const [x, y, wide, high] of places) {
    for (let v = y; v < y + high; v++) for (let u = x; u < x + wide; u++) if (at[v * width + u]) throw new Error(`${file} has something at ${u}, ${v}`)
  }
}
