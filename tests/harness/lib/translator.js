// Builds of tools/xlate to compare: of this folder, and of the engine of another commit.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { repoRoot } from './paths.js'
import { startProcess } from './proc.js'
import { calx, linkingLess } from './shared.js'
import { extractTgz } from './tar.js'

const root = repoRoot()
const PROGRAM = 'tools/xlate/xlate.calx'
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** The commit `name` stands for. GitHub's machines have no other than their own, so it is fetched there. */
export function commitOf (name) {
  const known = of => { try { return git('rev-parse', '--verify', '--quiet', `${of}^{commit}`) } catch { return null } }
  const there = known(name)
  if (there) return there
  git('fetch', '--quiet', '--depth=1', 'origin', name.replace(/^origin\//, ''))
  return git('rev-parse', 'FETCH_HEAD')
}

async function build (from, exe) {
  const { exe: compiler, env } = calx(root)
  const made = startProcess(compiler, ['build', '--no-line', '--release', '--fuel', PROGRAM, '-o', exe], { cwd: from, env: linkingLess({ ...env, CALX_LTO: '0' }), silent: 600000 })
  const { code } = await made.exited
  if (code) throw new Error(`the translator of ${from} doesn't build:\n${made.lines.slice(-30).join('\n')}`)
  return exe
}

/** The translator as this folder has it now. */
export const buildHere = exe => build(root, exe)

/** The translator with the engine of a commit. The program around the engine is this folder's, so that both take the same options. */
export async function buildOf (commit, exe) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-engine-'))
  try {
    const packed = path.join(folder, 'engine.tgz')
    git('archive', '--format=tar.gz', '-o', packed, commit, 'engine', 'tools/xlate')
    extractTgz(packed, folder)
    fs.copyFileSync(path.join(root, PROGRAM), path.join(folder, PROGRAM))
    return await build(folder, exe)
  } finally { fs.rmSync(folder, { recursive: true, force: true }) }
}
