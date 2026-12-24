#!/usr/bin/env node
// How often players meet each block, from the files the newest game makes its worlds and recipes with (`met` of ../textures/wanted.js).
//
//   node tools/blocks/met.mjs            # writes tools/blocks/met.json
//   node tools/blocks/met.mjs --check    # says whether it is up to date
//
// Only the counts are kept: docs/BLOCKS.md puts the blocks in this order, and that page is made without Minecraft.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { VERSION, fetchJar } from '../textures/jar.js'
import { met, placeName } from '../textures/wanted.js'

const FILE = new URL('met.json', import.meta.url)

/** `{ place, wild, files }` by name, as `met` has them. `place` is a word of its own here: ground, nature, building or nowhere. */
export function known () {
  const { blocks } = JSON.parse(fs.readFileSync(FILE, 'utf8'))
  return new Map(Object.entries(blocks).flatMap(([place, list], order) => Object.entries(list).map(([name, [wild, files]]) => [name, { place, order, wild, files }])))
}

/** The blocks of `names`, those a player meets most first: by place, then by how many files of the wild name them, then by all files. */
export function mostMet (names, often = known()) {
  return [...names].map(name => [name, often.get(name)]).sort(([, a], [, b]) => a.order - b.order || b.wild - a.wild || b.files - a.files).map(([name]) => name)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const places = {}
  for (const [name, { place, wild, files }] of [...met(await fetchJar(VERSION))].sort(([, a], [, b]) => a.place - b.place || b.wild - a.wild || b.files - a.files)) {
    (places[placeName(place)] ??= {})[name] = [wild, files]
  }
  const lines = Object.entries(places).map(([place, list]) => {
    const rows = [[]]
    for (const [name, counts] of Object.entries(list)) {
      if (rows.at(-1).join(', ').length > 150) rows.push([])
      rows.at(-1).push(`"${name}": ${JSON.stringify(counts)}`)
    }
    return `    "${place}": {\n${rows.map(r => `      ${r.join(', ')}`).join(',\n')}\n    }`
  })
  const text = `{\n  "made": "by tools/blocks/met.mjs from Minecraft ${VERSION}: how many files of the wild name a block, and how many in all",\n  "blocks": {\n${lines.join(',\n')}\n  }\n}\n`
  if (!process.argv.includes('--check')) fs.writeFileSync(FILE, text)
  else if (fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') !== text) {
    console.error('tools/blocks/met.json is not what tools/blocks/met.mjs writes: run it')
    process.exitCode = 1
  }
}
