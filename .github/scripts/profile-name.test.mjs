import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const root = path.join(import.meta.dirname, '..', '..')

test('the library is compiled after the profile that is there now, and says which', { skip: process.platform === 'darwin' }, t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-name-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  const plugin = path.join(folder, 'plugin'), tools = path.join(folder, 'tools')
  fs.mkdirSync(path.join(plugin, 'profiles'), { recursive: true })
  fs.mkdirSync(tools)
  for (const file of ['library.sh', 'calx.sh']) fs.copyFileSync(path.join(root, 'plugin', file), path.join(plugin, file))
  fs.writeFileSync(path.join(plugin, 'get-sdk.sh'), '')
  // In Calx's place: says which profile it was given and what is in that.
  fs.writeFileSync(path.join(tools, 'calx'), '#!/usr/bin/env bash\necho "GIVEN ${CALX_PGO:-none} $(cat "${CALX_PGO:-/dev/null}")"\ntouch refract_plugin.so refract_plugin.dll\n', { mode: 0o755 })
  const build = (set = {}) => {
    const env = { ...process.env, ...set }
    if (!('CALX_PGO' in set)) delete env.CALX_PGO
    const { stdout, stderr, status } = spawnSync('bash', ['-c', 'PATH="$PWD/tools:$PATH" bash plugin/library.sh out'], { cwd: folder, encoding: 'utf8', env })
    assert.equal(status, 0, stderr)
    const [, inside] = /^GIVEN \S+ (.*)$/m.exec(stdout)
    return { inside, said: /^library\.sh: .*$/m.exec(stdout)[0] }
  }
  const profile = text => { for (const arch of ['x64', 'arm64']) fs.writeFileSync(path.join(plugin, 'profiles', `${arch}.profdata`), text) }

  profile('this morning')
  const first = build()
  assert.equal(first.inside, 'this morning')
  assert.match(first.said, /compiled after the profile profiles\/(x64|arm64)\.profdata, [0-9a-f]{12}$/)
  assert.deepEqual(build(), first)
  profile('tonight')
  const second = build()
  assert.equal(second.inside, 'tonight')
  assert.notEqual(second.said, first.said)

  assert.match(build({ CALX_PGO: '' }).said, /compiled without a profile$/)
  assert.match(build({ CALX_PGO: 'profiles/x64.profdata' }).said, /compiled after the profile profiles\/x64\.profdata$/)
})

test("scripts build with the Calx ci uses, from the shared folder when the machine's own is another", t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'which-calx-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  const put = (file, text, mode) => { fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true }); fs.writeFileSync(path.join(folder, file), text, { mode }) }
  const says = version => `#!/usr/bin/env bash\necho "calx ${version} (0123abcd, 2026-12-31)"\n`
  put('plugin/calx.sh', fs.readFileSync(path.join(root, 'plugin', 'calx.sh')))
  const uses = own => {
    put('own/calx', says(own), 0o755)
    const { stdout, stderr, status } = spawnSync('bash', ['-c', 'set -euo pipefail; PATH="$PWD/own:$PATH"; export REFRACT_SHARED="$PWD/shared"; . plugin/calx.sh; calx --version'], { cwd: folder, encoding: 'utf8' })
    assert.equal(status, 0, stderr)
    return { version: stdout.split(' ')[1], stderr }
  }
  // Not a checkout, so nothing says which one.
  assert.deepEqual(uses('0.1.0-a'), { version: '0.1.0-a', stderr: '' })
  put('.github/workflows/ci.yml', 'env:\n  CALX_RELEASE: v0.1.0-b\n')
  assert.deepEqual(uses('0.1.0-b'), { version: '0.1.0-b', stderr: '' })
  const without = uses('0.1.0-a')
  assert.equal(without.version, '0.1.0-a')
  assert.match(without.stderr, /where ci uses 0\.1\.0-b\./)
  put('shared/calx-v0.1.0-b/bin/calx', says('0.1.0-b'), 0o755)
  assert.deepEqual(uses('0.1.0-a'), { version: '0.1.0-b', stderr: '' })
})

test("a release's file is compiled from nothing, and not from the builds that main keeps", () => {
  const release = fs.readFileSync(path.join(root, '.github', 'workflows', 'release-file.yml'), 'utf8')
  assert.equal(release.split('actions/calx\n').length - 1 || release.split('actions/calx\r\n').length - 1, 3)
  assert.doesNotMatch(release, /^\s*builds:/m)
})
