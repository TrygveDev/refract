import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { named } from '../lib/made.js'
import { asking, pack, putInPlace } from '../lib/made-on-github.js'
import { repoRoot } from '../lib/paths.js'
import { graph, readSources } from '../lib/reach.js'

/** Runs `what` with a repository that has `files`, all committed, and a folder beside it. */
function withRepository (files, what) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-made-test-'))
  try {
    const here = path.join(dir, 'here')
    fs.mkdirSync(here)
    const git = (...args) => execFileSync('git', args, { cwd: here, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
    git('init', '-q')
    for (const [name, value] of [['user.name', 'somebody'], ['user.email', 'somebody@localhost'], ['core.autocrlf', 'false']]) git('config', name, value)
    write(here, files)
    git('add', '-A')
    git('commit', '-q', '-m', 'begin')
    what({ dir, here, git })
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

function write (root, files) {
  for (const [name, content] of Object.entries(files)) {
    if (content === null) fs.rmSync(path.join(root, name))
    else {
      fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
      fs.writeFileSync(path.join(root, name), content)
    }
  }
}

const files = { 'engine/gen/looks.bin': Buffer.from([0, 13, 10, 255]), 'docs/ITEMS.md': 'before\n', 'docs/steps/diff/old.md': 'old\n', 'engine/wire.calx': 'one\n' }
const makers = [{ by: 'tools/textures/build.js' }, { by: 'tests/harness/bin/item-table.js' }]

test('puts in place what another machine made, and nothing else', () => withRepository(files, ({ dir, here, git }) => {
  // What is only in the index goes along, as in a merge.
  write(here, { 'engine/wire.calx': 'two\n' })
  git('add', '-u')
  const head = git('rev-parse', 'HEAD')
  const asked = asking(here, makers, [head])
  assert.equal(asking(here, makers, [head]), asked, 'the same things give another commit')
  assert.notEqual(asking(here, makers.slice(1), [head]), asked)
  assert.equal(git('log', '-1', '--format=%b', asked), makers.map(m => m.by).join('\n'))
  assert.equal(git('rev-parse', 'HEAD'), head)

  // As on GitHub: a machine that has only this one commit.
  git('update-ref', 'refs/heads/made/one', asked)
  const there = path.join(dir, 'there')
  git('clone', '-q', '--depth', '1', '--branch', 'made/one', '-c', 'core.autocrlf=false', `file://${here.replaceAll('\\', '/')}`, there)
  git('update-ref', '-d', 'refs/heads/made/one')
  assert.equal(fs.readFileSync(path.join(there, 'engine/wire.calx'), 'utf8'), 'two\n')
  const made = { 'engine/gen/looks.bin': Buffer.from([1, 13, 10, 0]), 'docs/ITEMS.md': 'after\n', 'docs/steps/diff/old.md': null, 'docs/steps/diff/new.md': 'new\n' }
  write(there, made)
  const bundle = path.join(dir, 'made.bundle')
  pack(there, bundle)

  // Somebody goes on with something else here in the meantime.
  write(here, { 'engine/wire.calx': 'three\n' })
  assert.deepEqual(putInPlace(here, bundle, asked), Object.keys(made).sort())
  for (const [name, content] of Object.entries(made)) {
    if (content === null) assert.ok(!fs.existsSync(path.join(here, name)))
    else assert.deepEqual(fs.readFileSync(path.join(here, name)), Buffer.from(content))
  }
  assert.equal(fs.readFileSync(path.join(here, 'engine/wire.calx'), 'utf8'), 'three\n')
  assert.deepEqual(git('diff', '--cached', '--name-only', '--no-renames').split('\n'), [...Object.keys(made), 'engine/wire.calx'].sort())
  assert.equal(git('for-each-ref', '--format=%(refname:short)', 'refs/worktree', 'refs/heads/made'), '')
}))

test('takes no file that no program makes, and gives none away', () => withRepository(files, ({ dir, here, git }) => {
  const asked = git('rev-parse', 'HEAD')
  const bundle = path.join(dir, 'made.bundle')
  write(here, { 'engine/wire.calx': 'two\n' })
  assert.throws(() => pack(here, bundle), /engine\/wire\.calx/)
  git('commit', '-q', '-m', 'something else')
  git('bundle', 'create', '-q', bundle, 'HEAD', '^HEAD~1')
  git('reset', '-q', '--hard', asked)
  assert.throws(() => putInPlace(here, bundle, asked), /engine\/wire\.calx/)
  assert.equal(git('status', '--porcelain'), '')
}))

test('packs nothing when what was made is as it was', () => withRepository(files, ({ dir, here, git }) => {
  const asked = git('rev-parse', 'HEAD')
  const bundle = path.join(dir, 'made.bundle')
  pack(here, bundle)
  git('reset', '-q', '--hard', asked)
  assert.deepEqual(putInPlace(here, bundle, asked), [])
}))

test('finds the makers by their names and by what they make', () => {
  const users = graph(readSources(repoRoot()))
  const by = (...names) => named(names, users).map(m => path.posix.basename(m.by))
  assert.deepEqual(by('docs/ITEMS.md', 'tools/textures/build.js', 'engine/gen/looks.bin'), ['build.js', 'item-table.js'])
  assert.deepEqual(by('README.md'), ['compatibility.js'])
  // Its answers hang on what the packs put into the engine.
  assert.deepEqual(named(['docs/ITEMS.md', 'engine/gen/looks.bin'], users).at(-1).after.map(m => m.by), ['tools/textures/build.js'])
  assert.throws(() => by('docs/ROADMAP.md'), /ROADMAP/)
})
