// The builds that bin/evening-pair.js and bin/evening-town.js compare.
import { execFileSync } from 'node:child_process'
import path from 'node:path'

/** The file itself, or that of a run of real-client.yml, fetched into `dir`. */
export function fetched (build, dir) {
  if (!/^\d+$/.test(build)) return path.resolve(build)
  execFileSync('gh', ['run', 'download', build, '-R', process.env.GITHUB_REPOSITORY || 'TrygveDev/refract', '-n', 'refract-plugin', '-D', dir], { stdio: 'inherit' })
  return path.join(dir, 'refract.calcite')
}
