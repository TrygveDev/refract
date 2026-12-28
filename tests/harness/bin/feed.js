#!/usr/bin/env node
// Trial, not for main: writes what xlate gets for one case of slowest.js, many times over.  feed.js <case name's beginning> <times> <file>
import fs from 'node:fs'
import { largeServer } from '../lib/large-server.js'
const [name, times, file] = process.argv.slice(2)
const { join, cases } = largeServer()
const c = cases.filter(c => c.name.startsWith(name))
if (c.length !== 1) throw new Error(`${c.length} cases`)
fs.writeFileSync(file, Buffer.concat([...join, ...Array.from({ length: Number(times) }, () => c[0].frames).flat()]))
