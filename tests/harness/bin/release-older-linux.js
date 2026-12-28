#!/usr/bin/env node
// Trial, not for main: servers inside a container with an older glibc, joined from outside. Linux with docker.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cli, run, writeJson } from '../lib/cli.js'

run(async () => {
  const { values } = cli('usage: see the head of the file', { slot: { type: 'string' }, image: { type: 'string', default: 'almalinux:9' }, clients: { type: 'string', default: '1.8.9,1.12.2,1.13.2,1.16.5,1.20.1,1.21.4,26.3,26.4.1' }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  const logDir = path.resolve(values['log-dir'])
  fs.mkdirSync(logDir, { recursive: true })
  const own = process.env.REFRACT_CALCITE
  const said = (...a) => { const r = spawnSync('docker', a, { encoding: 'utf8' }); return `${r.stdout}${r.stderr}`.trim() }
  console.log(said('pull', '-q', values.image))
  console.log(said('run', '--rm', values.image, 'sh', '-c', 'cat /etc/os-release | head -2; ldd --version 2>&1 | head -1; uname -m'))
  const root = process.env.GITHUB_WORKSPACE
  const wrapper = path.join(path.dirname(own), 'in-container.sh')
  fs.writeFileSync(wrapper, `#!/usr/bin/env bash\nexec docker run --rm -i --init --network host --user "$(id -u):$(id -g)" -e CI -e HOME="$PWD" -v /tmp:/tmp -v "${root}:${root}" -v "$RUNNER_TEMP:$RUNNER_TEMP" -w "$PWD" ${values.image} "${own}" "$@"\n`, { mode: 0o755 })
  const go = (name, args) => {
    console.log(`\n${name}`)
    const { status } = spawnSync(process.execPath, [fileURLToPath(new URL(`./${args[0]}`, import.meta.url)), '--slot', values.slot, '--calcite', wrapper, ...args.slice(1), '--log-dir', path.join(logDir, name), '--out', path.join(logDir, `${name}.json`)], { stdio: 'inherit' })
    return status
  }
  const got = {
    sessions: go('sessions', ['refract-e2e.js', '--clients', values.clients, '--at-once', '4', '--timeout', '180000']),
    fresh: go('fresh', ['textures.js', '--clients', 'none', '--fetch', 'none', '--no-asked'])
  }
  const logs = spawnSync('bash', ['-c', `grep -rhoE "GLIBC_[0-9.]+' not found.*|Loaded plugin refract [0-9.]+|could not load.*refract.*" "${logDir}" | sort | uniq -c`], { encoding: 'utf8' }).stdout
  console.log(logs)
  writeJson(values.out, got)
  return got.sessions || got.fresh ? 1 : 0
})
