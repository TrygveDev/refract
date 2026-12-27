// What small-packets.js makes of the loop turns it counted.

// More than so much over what is written down is too much. Calx puts functions in place a little differently after any change, which moves the
// turns by a few in a thousand.
const MORE = 1.02
// What comes with every mob and player that moves, two of three packets of an evening. No feature has much to do with them, so what they cost is
// mostly what every packet costs.
const COMMON = ['entity_velocity', 'entity_head_rotation', 'rel_entity_move', 'entity_move_look', 'entity_look']
const TOGETHER = 'together'

/** The turns that each of the common packets takes on average, and all of them together. */
export function sumUp (names, turns) {
  if (names.length !== turns.length) throw new Error(`${turns.length} packets were counted, and ${names.length} sent`)
  const mean = wanted => {
    const of = turns.filter((_, i) => wanted.includes(names[i]))
    return Math.round(of.reduce((a, b) => a + b, 0) / of.length)
  }
  const all = mean(COMMON)
  if (!all) throw new Error('xlate counts no loop turns: build it with calx build --release --fuel')
  return { [TOGETHER]: all, ...Object.fromEntries(COMMON.map(name => [name, mean([name])])) }
}

/** What is said of each version against what is `written`, and whether one of them is over. */
export function dearer (written, now) {
  const lines = []
  let over = false
  for (const [version, kinds] of Object.entries(now)) {
    const [before, after] = [written[version]?.[TOGETHER], kinds[TOGETHER]]
    if (!before) { lines.push(`${version}: ${after} turns a packet, and nothing written down`); over = true; continue }
    const share = 100 * (after / before - 1)
    lines.push(`${version}: ${after} turns a packet, ${before} written down (${share < 0 ? '' : '+'}${share.toFixed(1)} %)`)
    if (after <= before * MORE) {
      if (before > after * MORE) lines.push('  cheaper: small-packets.js --write keeps it so')
      continue
    }
    over = true
    for (const name of COMMON) if (kinds[name] > written[version][name]) lines.push(`  ${name}: ${written[version][name]} -> ${kinds[name]}`)
  }
  return { lines, over }
}
