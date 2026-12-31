import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { keepOut } from '../../tools/keep-out.mjs'
import { whyNot } from './not-ours.mjs'

const PROGRAM = fileURLToPath(new URL('./not-ours.mjs', import.meta.url))
const names = Array.from({ length: 12 }, (_, n) => `a.b.Class${n} -> x${n}:\n    int field -> a\n`).join('')

function repository (t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-not-ours-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: folder, encoding: 'utf8' }).trim()
  const commit = (file, text) => {
    if (text === null) fs.rmSync(path.join(folder, file)); else fs.writeFileSync(path.join(folder, file), text)
    git('add', '-A')
    git('commit', '-qm', file)
    return git('rev-parse', 'HEAD')
  }
  git('init', '-q')
  return { folder, commit }
}

test('a file of the game is known by what is in it', () => {
  const why = (file, text) => whyNot(file, Buffer.from(text, 'latin1'))
  assert.match(why('1.14.4.txt', names), /names/)
  assert.match(why('a.txt', '# (c) 2020 Microsoft Corporation. These mappings are provided "as-is"\n'), /names/)
  assert.match(why('a/client.jar', 'x'), /Java/)
  assert.match(why('a.bin', '\xCA\xFE\xBA\xBE\0\0\0\x34'), /Java/)
  assert.match(why('a.bin', 'PK\x03\x04\0\0assets/minecraft/lang/en_us.json'), /zip/)
  assert.match(why('A.java', '\npackage net.minecraft.world;\n'), /code/)
  assert.match(why('a.txt', 'Compiled from "Block.java"\npublic class a {'), /code/)
  assert.match(why('index.json', JSON.stringify({ objects: Object.fromEntries(Array.from({ length: 12 }, (_, n) => [n, { hash: 'a'.repeat(40), size: n }])) })), /assets/)
  assert.match(why('large.bin', 'x'.repeat(3 << 20)), /3\.0 MB/)
})

test('what is ours stays', () => {
  const why = (file, text) => whyNot(file, Buffer.from(text, 'latin1'))
  assert.equal(why('engine/gen/textures.bin', 'x'.repeat(3 << 20)), null)
  assert.equal(why('docs/a.md', 'A line of that list is `a.b.C -> d:`, as in\n\na.b.C -> d:\n'), null)
  assert.equal(why('a.zip', 'PK\x03\x04\0\0ours.txt'), null)
  assert.equal(why('tools/A.java', 'import net.minecraft.world.level.block.Block;\n'), null)
})

test('a file that a later commit takes out again is still found', t => {
  const { folder, commit } = repository(t)
  const base = commit('ours.txt', 'ours\n')
  commit('1.14.4.txt', names)
  const head = commit('1.14.4.txt', null)
  const run = (...args) => spawnSync(process.execPath, [PROGRAM, ...args], { cwd: folder, encoding: 'utf8' })
  const found = run(base, head)
  assert.equal(found.status, 1, found.stderr)
  assert.match(found.stdout, /^1\.14\.4\.txt, in [0-9a-f]+: is a list of the names/)
  const later = run(head, commit('ours.txt', 'ours too\n'))
  assert.equal(later.status, 0, later.stderr)
  assert.match(later.stdout, /^1 files looked at, all ours/)
})

test('Mojang\'s files go in no folder that git looks at', t => {
  const { folder, commit } = repository(t)
  commit('.gitignore', 'build/\n')
  assert.throws(() => keepOut(folder), /inside a git repository/)
  assert.throws(() => keepOut(path.join(folder, 'not/there/yet')), /inside a git repository/)
  keepOut(path.join(folder, 'build/textures'))
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-outside-'))
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
  keepOut(outside)
})
