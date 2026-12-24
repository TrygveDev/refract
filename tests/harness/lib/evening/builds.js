// A build of Refract to compare with another.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/** A refract.calcite, or the number of a run of real-client.yml, whose build is fetched into `dir` once. */
export function buildFrom (build, dir) {
  if (!/^\d+$/.test(build)) return path.resolve(build)
  const file = path.join(dir, 'refract.calcite')
  if (!fs.existsSync(file)) execFileSync('gh', ['run', 'download', build, '-R', process.env.GITHUB_REPOSITORY || 'TrygveDev/refract', '-n', 'refract-plugin', '-D', dir], { stdio: 'inherit' })
  return file
}
