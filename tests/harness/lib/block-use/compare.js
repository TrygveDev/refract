// What a client's clicks did against what the same clicks do for a 26.4.1 player.
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const sorted = o => Object.fromEntries(Object.entries(o ?? {}).sort(([a], [b]) => a < b ? -1 : 1))

/** `{ rows, counts }`: one row per case that differs, `kind` saying how. */
export function compareUse (reference, results) {
  const rows = []
  const add = (kind, key, detail) => rows.push({ kind, key, ...detail })
  for (const [key, r] of Object.entries(results)) {
    const want = reference[key]
    if (!want) { add('not in the reference', key, {}); continue }
    const clicks = r.clicks ?? { click: r.click }
    const unanswered = Object.entries(clicks).filter(([, c]) => c?.hit && !c.answered).map(([n, c]) => `${n} ${c.hit}`)
    if (unanswered.length) add('no answer for the client\'s guess', key, { unanswered })
    if (want.varies) continue
    if (r.click && !r.click.hit) { add('can\'t be clicked', key, { start: r.start, want: want.changes }); continue }
    const [was, is] = [sorted(want.changes), sorted(r.changes)]
    if (!same(was, is)) {
      const [w, i] = [Object.keys(was), Object.keys(is)]
      const names = o => Object.values(o).map(s => s.replace(/\[.*/, '')).sort()
      const kind = !i.length ? 'nothing happens' : !w.length ? 'something happens' : !same(w, i) ? 'other places' : !same(names(was), names(is)) ? 'another block' : 'another state'
      add(kind, key, { want: was, got: is, clicks })
    } else if (r.left !== want.left || r.click?.spent !== want.spent) add('another count left', key, { want: want.left ?? -want.spent, got: r.left ?? -r.click?.spent })
    if (!!r.click?.window !== !!want.window) add(want.window ? 'no window' : 'an unexpected window', key, {})
    if (r.click && !same(r.click.heard, want.heard)) add('another effect', key, { want: want.heard, got: r.click.heard })
  }
  const counts = {}
  for (const { kind } of rows) counts[kind] = (counts[kind] ?? 0) + 1
  return { rows, counts }
}
