#!/usr/bin/env node
// The same picture of each version beside each other, for a person who looks at how a scene is on all of them.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { cli, need, run } from '../lib/cli.js'
import { byLabel, shotsOf } from '../lib/real-client/side-by-side.js'

const USAGE = `usage: node bin/side-by-side.js --out <folder> <folder of a run> ...

Takes what real-client.js wrote for several versions, as \`gh run download\` lays it down, and puts the pictures of the same
name on one sheet, from the oldest version to the newest. real-client.yml does this with \`sheets\`. Needs ImageMagick.

  --out <folder>   where the sheets go, as sheet-01.jpg and so on
  --across <n>     how many versions stand beside each other, default 4
  --size <w>x<h>   how large each picture is, default 480x270
  --names <n>      how many names share a sheet, default 2`

const FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'

run(async () => {
  const { values, positionals } = cli(USAGE, {
    out: { type: 'string' },
    across: { type: 'string', default: '4' },
    size: { type: 'string', default: '480x270' },
    names: { type: 'string', default: '2' }
  }, { allowPositionals: true })
  need(values, ['out'], USAGE)
  fs.mkdirSync(values.out, { recursive: true })
  const magick = (program, args) => {
    const r = spawnSync(program, args, { encoding: 'utf8', timeout: 120000 })
    if (r.status !== 0) throw new Error(`${program}: ${r.stderr || r.error?.message}`)
  }
  const groups = byLabel(positionals.flatMap(shotsOf))
  const font = fs.existsSync(FONT) ? ['-font', FONT] : []
  const per = Number(values.names)
  const index = []
  for (let i = 0; i < groups.length; i += per) {
    const name = `sheet-${String(i / per + 1).padStart(2, '0')}.jpg`
    const strips = groups.slice(i, i + per).map(({ label, shots }, n) => {
      const strip = path.join(values.out, `strip-${n}.miff`)
      magick('montage', [...font, '-pointsize', '15', '-title', label, ...shots.flatMap(s => ['-label', s.version, s.file]), '-tile', `${values.across}x`, '-geometry', `${values.size}+3+3`, strip])
      return strip
    })
    magick('convert', [...strips, '-append', '-quality', '88', path.join(values.out, name)])
    for (const strip of strips) fs.rmSync(strip)
    index.push(`${name}: ${groups.slice(i, i + per).map(g => g.label).join(' | ')}`)
  }
  fs.writeFileSync(path.join(values.out, 'index.txt'), index.join('\n') + '\n')
  console.log(index.join('\n'))
  return groups.length ? 0 : 1
})
