// Fails when a commit adds a file of Mojang's, which may not be handed on, or one that is larger than anything of ours: docs/dev/CI.md, "Nothing of Mojang's".
// It looks at every commit from <base> to <head>, as a file that a later one takes out again can still be read in the branch.
//
//   node .github/scripts/not-ours.mjs <base> <head>
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Nothing of ours is larger, but for LARGE: the largest other one had 1.0 MB on 31 December 2026. */
const MOST = 2 * 1024 * 1024
/** What we make ourselves that is. */
const LARGE = ['engine/gen/textures.bin', 'engine/mappings/mappings.bin', 'plugin/profiles/arm64.profdata', 'plugin/profiles/x64.profdata']
/** So many lines alike are a list of the game's, and no example in a text of ours. */
const MANY = 10

const many = (text, line) => { let n = 0; for (const _ of text.matchAll(line)) if (++n >= MANY) return true; return false }

/** Why a file `file` with these `bytes` can't be in the repository, or null. */
export function whyNot (file, bytes) {
  if (/\.(jar|class)$/i.test(file)) return 'is a program of Java'
  // Each byte as a letter, so that names inside a zip can be looked for too.
  const text = bytes.toString('latin1')
  // A zip lists the names of its files in plain letters.
  if (text.startsWith('PK\x03\x04') && /(net\/minecraft|com\/mojang|assets\/minecraft)\//.test(text)) return 'is a zip with the game\'s files'
  if (text.startsWith('\xCA\xFE\xBA\xBE')) return 'is a program of Java'
  if (/^#[^\n]*\(c\)[^\n]*(Microsoft|Mojang)/.test(text) || many(text, /^[\w$.]+ -> [\w$.]+:\r?$/gm)) return 'is a list of the names in the game\'s code'
  if (/^package (net\.minecraft|com\.mojang)\b/m.test(text) || /^Compiled from "\w+\.java"\r?$/m.test(text)) return 'is code of the game'
  if (many(text, /"hash":\s*"[0-9a-f]{40}"/g)) return 'is a list of the game\'s assets'
  if (bytes.length > MOST && !LARGE.includes(file)) return `has ${(bytes.length / 1024 / 1024).toFixed(1)} MB, and nothing of ours but ${LARGE.map(f => path.posix.basename(f)).join(', ')} has more than ${MOST / 1024 / 1024}`
  return null
}

/** Each file that a commit from `base` to `head` adds or changes in the repository `at`, as `[id, path, bytes]`. */
export function * added (base, head, at = '.') {
  const git = (args, input) => execFileSync('git', args, { cwd: at, input, maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'inherit'] })
  const paths = new Map()
  for (const line of git(['rev-list', '--objects', head, '--not', base]).toString().split('\n')) {
    // A commit has no path, and the top folder an empty one.
    const [, id, file] = /^([0-9a-f]{40,}) (.+)$/.exec(line) ?? []
    if (id) paths.set(id, file)
  }
  if (!paths.size) return
  // `ci` has a copy without what is in the files, and would fetch them one by one.
  if (spoken(git, 'remote.origin.promisor') === 'true') git(['fetch', '-q', '--no-tags', '--no-write-fetch-head', '--filter=blob:none', '--stdin', 'origin'], [...paths.keys()].join('\n') + '\n')
  // One at a time, as a branch may have the textures many times over.
  for (const [id, file] of paths) if (kinds(git, paths).get(id) === 'blob') yield [id, file, git(['cat-file', 'blob', id])]
}

function spoken (git, key) { try { return git(['config', '--get', key]).toString().trim() } catch { return '' } }

const known = new WeakMap()
function kinds (git, paths) {
  if (!known.has(paths)) known.set(paths, new Map(git(['cat-file', '--batch-check=%(objectname) %(objecttype)'], [...paths.keys()].join('\n') + '\n').toString().trim().split('\n').map(l => l.split(' '))))
  return known.get(paths)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, head] = process.argv.slice(2)
  if (!head) throw new Error('usage: not-ours.mjs <base> <head>')
  let files = 0
  let wrong = 0
  for (const [id, file, bytes] of added(base, head)) {
    files++
    const why = whyNot(file, bytes)
    if (!why) continue
    wrong++
    const commit = execFileSync('git', ['log', '--format=%h', `--find-object=${id}`, head, '--not', base]).toString().trim().split('\n').at(-1)
    console.log(`${file}, in ${commit}: ${why}`)
  }
  if (wrong) console.log('\nThis repository is public. Take it out of the commit itself, not in a new one, and push the branch anew. If it was pushed already, say so: docs/dev/CI.md, "Nothing of Mojang\'s".')
  else console.log(`${files} files looked at, all ours`)
  process.exitCode = wrong ? 1 : 0
}
