// A build of Refract to compare with another.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/** A refract.calcite, a release such as v0.5.0, or the number of a run of real-client.yml. The file of the last two is fetched into `dir` once. */
export function buildFrom (build, dir) {
  const [run, release] = [/^\d+$/.test(build), /^v\d+\.\d+\.\d+$/.test(build)]
  if (!run && !release) return path.resolve(build)
  const file = path.join(dir, 'refract.calcite')
  const what = run ? ['run', 'download', build, '-n', 'refract-plugin'] : ['release', 'download', build, '-p', 'refract.calcite']
  if (!fs.existsSync(file)) execFileSync('gh', [...what, '-R', process.env.GITHUB_REPOSITORY || 'TrygveDev/refract', '-D', dir], { stdio: 'inherit' })
  return file
}
