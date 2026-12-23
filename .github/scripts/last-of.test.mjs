import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// `gh` as the script asks it, from a folder of its own: `lists` has what the list of artifacts says each time it is asked for, the last one from
// then on, and null for no answer. No wait takes any time.
async function last (lists, names = ['items-1', 'items-2', 'items-3']) {
  const dir = mkdtempSync(join(tmpdir(), 'last-of-'))
  try {
    const put = (name, body) => writeFileSync(join(dir, name), body.replaceAll('\r\n', '\n'), { mode: 0o755 })
    lists.forEach((names, i) => { if (names) put(`list${i + 1}`, names.map(n => `${n}\n`).join('')) })
    put('gh', `#!/usr/bin/env bash
case "$2" in
  */artifacts\\?per_page=*)
    echo asked >> asked
    n=$(wc -l < asked); [ "$n" -le ${lists.length} ] || n=${lists.length}
    cat "list$n" ;;
  */artifacts\\?name=*) echo "\${2##*=}" ;;
  */zip) name="\${2%/zip}"; echo "\${name##*/}" ;;
esac
`)
    put('unzip', '#!/usr/bin/env bash\ncp "$2" "$4/$(cat "$2").json"\n')
    put('sleep', '#!/usr/bin/env bash\n')
    for (const script of ['last-of.sh', 'wait-for-artifact.sh']) put(script, readFileSync(fileURLToPath(new URL(script, import.meta.url)), 'utf8'))
    return await new Promise(resolve => execFile('bash', ['-c', `PATH="$PWD:$PATH" bash last-of.sh into ${names.join(' ')}`], {
      cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'a/b', GITHUB_RUN_ID: '1', RUNNER_TEMP: '.' }
    }, (failed, stdout, stderr) => resolve({ status: failed ? failed.code : 0, said: stdout + stderr, got: existsSync(join(dir, 'into')) ? readdirSync(join(dir, 'into')).sort() : [] })))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const all = ['calx', 'items-3', 'items-1', 'items-2']

test('the last one gets what all have made, and one that isn\'t leaves it to the others', async () => {
  const [whole, first, late, unanswered, silent, alike] = await Promise.all([
    last([all]), last([['items-1', 'calx']]), last([['items-3'], all]), last([null, all]), last([null]), last([['items-1', 'items-2', 'items-30']])
  ])
  assert.deepEqual([whole.status, whole.got], [0, ['items-1.json', 'items-2.json', 'items-3.json']], whole.said)
  assert.deepEqual([first.status, first.got], [3, []], first.said)
  assert.match(first.said, /Not the last: items-2 items-3 is still to come/)
  // The list was behind, or GitHub didn't answer.
  assert.deepEqual([late.status, late.got.length, unanswered.status, unanswered.got.length], [0, 3, 0, 3], late.said + unanswered.said)
  assert.equal(silent.status, 1)
  assert.match(silent.said, /::error::GitHub doesn't say/)
  assert.equal(alike.status, 3)
})
