// How loud Mojang's recordings are to the ear, for those that stand in for another one and those they stand in for. The games' lists say how loud
// a recording is played, not how loud it is, and a cat stands in for an armadillo 24 dB too loud. Needs `ffmpeg`, so nothing else runs this.
//
//   node tools/textures/measure.js path/to/xlate       measures what tools/textures/measured.txt lacks, and leaves out what nobody asks for any more
//
// Then `loudness.js` makes the table of it that the engine has. The recordings stay in the shared folder.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fetched } from './jar.js'
import { loudness, MEASURED, measured, short } from './loudness.js'
import { SHARED } from './places.js'
import { addressOf } from './sounds.js'

const RATE = 48000
/** The ear takes in some 0.3 seconds at once. */
const WINDOW = 0.3 * RATE
// The A-weighting of IEC 61672 at 48 kHz: how much less an ear hears of low and very high sounds, as sections of `(1 - zero/z) / (1 - pole/z)`.
const GAIN = 0.2343018
const SECTIONS = [[1, 0.1122792], [1, 0.1122792], [1, 0.9973072], [1, 0.9973072], [-1, 0.9860069], [-1, 0.9078636]]

/** The loudest 0.3 seconds of `samples`, in dB below the loudest a recording can be. */
export function level (samples) {
  const x = Float64Array.from(samples, s => s * GAIN)
  for (const [zero, pole] of SECTIONS) {
    let before = 0; let last = 0
    for (let i = 0; i < x.length; i++) {
      const now = x[i]
      last = now - zero * before + pole * last
      before = now
      x[i] = last
    }
  }
  let sum = 0; let most = 0
  for (let i = 0; i < x.length; i++) {
    sum += x[i] ** 2
    if (i >= WINDOW) sum -= x[i - WINDOW] ** 2
    most = Math.max(most, sum)
  }
  return 10 * Math.log10(Math.max(most / WINDOW, 1e-10))
}

/** The samples of a recording, from -1 to 1. */
const samplesOf = file => new Promise((resolve, reject) => {
  const child = spawn('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'])
  const out = []; let said = ''
  child.stdout.on('data', d => out.push(d))
  child.stderr.on('data', d => { said += d })
  child.on('error', reject)
  child.on('close', code => {
    const bytes = Buffer.concat(out)
    if (code !== 0 || !bytes.length) return reject(new Error(`${file}: ${said || 'is empty'}`))
    resolve(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)))
  })
})

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/textures/measure.js')) {
  const [xlate] = process.argv.slice(2)
  if (!xlate) throw new Error('usage: measure.js path/to/xlate')
  const known = measured(); const asked = new Set()
  await loudness(xlate, { get: key => known.get(key), has: hash => asked.add(hash) })
  const levels = new Map([...asked].filter(hash => known.has(short(hash))).map(hash => [short(hash), known.get(short(hash))]))
  const list = [...asked].filter(hash => !levels.has(short(hash)))
  console.log(`${asked.size} recordings, ${list.length} of them new`)
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let hash; (hash = list.pop());) {
      const file = await fetched(path.join(SHARED, 'recordings', `${hash}.ogg`), addressOf(hash), hash)
      levels.set(short(hash), Number(level(await samplesOf(file)).toFixed(1)))
    }
  }))
  if (levels.size !== asked.size) throw new Error('two recordings begin with the same digits')
  const head = fs.readFileSync(MEASURED, 'utf8').split('\n').filter(l => l.startsWith('#'))
  fs.writeFileSync(MEASURED, [...head, ...[...levels].sort(([a], [b]) => a < b ? -1 : 1).map(row => row.join(' ')), ''].join('\n'))
}
