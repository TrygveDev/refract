import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// `gh` and `unzip` as the script asks them, from the folder `bin`: each call of `gh` is a line of `calls`, and `answers` has what it does for a
// part of an address. A wait takes no time, but the script's clock goes on by so many `seconds`.
function wait (answers, seconds = 0) {
  const dir = mkdtempSync(join(tmpdir(), 'artifact-'))
  try {
    const put = (name, body) => writeFileSync(join(dir, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 })
    put('gh', `echo "$2" >> calls\ncase "$2" in\n${Object.entries(answers).map(([part, does]) => `  *${part}*) ${does} ;;`).join('\n')}\nesac`)
    put('unzip', 'cp "$2" "$4/came"')
    copyIn(dir)
    const { status, stdout } = spawnSync('bash', ['-c', `sleep () { SECONDS=$((SECONDS + ${seconds})); }; export -f sleep; PATH="$PWD:$PATH" bash wait-for-artifact.sh items-1 into "Every item (1/3)"`], {
      cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'a/b', GITHUB_RUN_ID: '1', RUNNER_TEMP: '.' }
    })
    const came = join(dir, 'into/came')
    return { status, stdout, came: existsSync(came) ? readFileSync(came, 'utf8') : null, asked: readFileSync(join(dir, 'calls'), 'utf8').split('\n').filter(l => l.includes('/zip')).length }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const copyIn = dir => writeFileSync(join(dir, 'wait-for-artifact.sh'), readFileSync(fileURLToPath(new URL('wait-for-artifact.sh', import.meta.url)), 'utf8').replaceAll('\r\n', '\n'))

const missing = 'echo "gh: Not Found (HTTP 404)" >&2; exit 1'

test('a file that is in the list and not there yet is asked for again', () => {
  const { status, stdout, came, asked } = wait({ 'artifacts?name=': 'echo 7', '/zip': `[ "$(grep -c /zip calls)" -gt 2 ] || { ${missing}; }; echo all`, '/jobs?': 'echo success' })
  assert.deepEqual([status, came, asked], [0, 'all\n', 3], stdout)
})

test('the time in which the other job has no machine yet does not count', () => {
  // Ten minutes go by after each look at it but for a second, and three times it is still queued.
  const { status, stdout, came } = wait({ 'artifacts?name=': '[ "$(grep -c /jobs calls)" -le 3 ] || echo 7', '/zip': 'echo all', '/jobs?': 'if [ "$(grep -c /jobs calls)" -gt 3 ]; then echo in_progress; else echo queued; fi' }, 599)
  assert.deepEqual([status, came], [0, 'all\n'], stdout)
  assert.match(wait({ 'artifacts?name=': '', '/jobs?': 'echo in_progress' }, 599).stdout, /::error::items-1 did not come in ten minutes/)
})

test('it is red when the job that makes the file has failed, and an answer that does not come says nothing of that', () => {
  const { status, stdout } = wait({ 'artifacts?name=': missing, '/jobs?': `[ "$(grep -c /jobs calls)" -gt 1 ] || { ${missing}; }; echo failure` })
  assert.equal(status, 1)
  assert.match(stdout, /::error::items-1 does not come: the job "Every item \(1\/3\)" ended with failure/)
})
