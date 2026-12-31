// Plugins that others made, from Calcite's public directory: an owner never runs Refract alone. See docs/dev/TESTING.md, "Beside plugins of others".
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { cacheRoot } from './paths.js'
import { writeWhole } from './shared.js'

const NAMED = /^([a-z0-9_-]+)@([0-9A-Za-z.+-]+):([0-9a-f]{64})$/
const sha256 = data => createHash('sha256').update(data).digest('hex')

/** What `<id>@<version>:<SHA-256>` names, or null for anything else, such as a file. */
export function othersPlugin (name) {
  const [, id, version, sum] = NAMED.exec(name) ?? []
  return id ? { id, version, sum } : null
}

/**
 * The file of such a plugin, downloaded once into the cache. It is a program nobody here has read, so it runs on GitHub's machines only, which are gone
 * after the run, and only if it is the very file that was named.
 */
export async function fetchPlugin ({ id, version, sum }, { env = process.env, get = fetch, root = cacheRoot() } = {}) {
  if (env.GITHUB_ACTIONS !== 'true') throw new Error(`${id} is somebody else's program, so it runs on GitHub only: docs/dev/TESTING.md, "Beside plugins of others"`)
  const file = path.join(root, 'others', sum, `${id}.calcite`)
  if (fs.existsSync(file) && sha256(fs.readFileSync(file)) === sum) return file
  const url = `https://plugins.calcitemc.com/blobs/${sum}.calcite`
  const response = await get(url, { signal: AbortSignal.timeout(120000) })
  if (!response.ok) throw new Error(`${id} ${version}: ${url} says ${response.status}`)
  const data = Buffer.from(await response.arrayBuffer())
  if (sha256(data) !== sum) throw new Error(`${id} ${version}: ${url} has the wrong checksum`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  writeWhole(file, data)
  return file
}
