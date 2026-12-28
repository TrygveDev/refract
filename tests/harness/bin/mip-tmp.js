#!/usr/bin/env node
// TRIAL, not for main. What a dot of a smaller copy costs in the Java of the older games, on this machine.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cli, run, writeJson } from '../lib/cli.js'
import { repoRoot } from '../lib/paths.js'
import { installJava } from '../lib/real-client/mojang.js'

run(async () => {
  const { values } = cli('usage: node bin/mip-tmp.js --slot <n> --log-dir <dir> --out <file>', { slot: { type: 'string' }, 'log-dir': { type: 'string' }, out: { type: 'string' } })
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mip-'))
  const { java } = await installJava(temp, 'jre-legacy')
  console.log(`on ${os.cpus().length} x ${os.cpus()[0].model}`)
  execFileSync(path.join(process.env.JAVA_HOME_17_X64 ?? process.env.JAVA_HOME, 'bin/javac'), ['--release', '8', '-d', temp, path.join(repoRoot(), 'tests/harness/mip-tmp/Mip.java')], { stdio: 'inherit' })
  const said = execFileSync(java, ['-Xmx1G', '-cp', temp, 'Mip'], { encoding: 'utf8' })
  console.log(said)
  fs.mkdirSync(values['log-dir'], { recursive: true })
  writeJson(values.out, { processor: os.cpus()[0].model, said })
  return 0
})
