import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { MAKERS } from '../lib/made.js'
import { asking, pack, putInPlace } from '../lib/made-on-github.js'
import { makeHere, note, stillToMake } from '../lib/making.js'
import { repoRoot } from '../lib/paths.js'

/** Runs `what` with a repository that has `files`, all committed, and a folder beside it. */
async function withRepository (files, what) {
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
    await what({ dir, here, git })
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
  assert.deepEqual(putInPlace(here, bundle, asked), { files: Object.keys(made).sort(), failed: [], changed: [] })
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
  assert.deepEqual(putInPlace(here, bundle, asked), { files: [], failed: [], changed: [] })
}))

test('gives what the others made when a program failed, and nothing that one left half made', () => withRepository(files, ({ dir, here, git }) => {
  const asked = git('rev-parse', 'HEAD')
  const bundle = path.join(dir, 'made.bundle')
  write(here, { 'engine/gen/looks.bin': Buffer.from([7]), 'docs/ITEMS.md': 'half\n' })
  pack(here, bundle, [makers[1].by])
  git('reset', '-q', '--hard', asked)
  assert.deepEqual(putInPlace(here, bundle, asked), { files: ['engine/gen/looks.bin'], failed: [makers[1].by], changed: [] })
  assert.equal(fs.readFileSync(path.join(here, 'docs/ITEMS.md'), 'utf8'), 'before\n')
}))

test('leaves alone what somebody has changed here meanwhile, and puts the others in place', () => withRepository(files, ({ dir, here, git }) => {
  const asked = git('rev-parse', 'HEAD')
  const bundle = path.join(dir, 'made.bundle')
  write(here, { 'engine/gen/looks.bin': Buffer.from([7]), 'docs/ITEMS.md': 'after\n', 'docs/steps/diff/old.md': null, 'docs/steps/diff/new.md': 'new\n', 'docs/steps/diff/newer.md': 'newer\n' })
  pack(here, bundle)
  git('reset', '-q', '--hard', asked)
  // One committed, one only on disk, one git doesn't know, and one that has become what GitHub makes of it.
  write(here, { 'docs/ITEMS.md': 'ours\n' })
  git('commit', '-q', '-a', '-m', 'ours')
  write(here, { 'docs/steps/diff/old.md': 'ours\n', 'docs/steps/diff/new.md': 'ours\n', 'engine/gen/looks.bin': Buffer.from([7]) })
  assert.deepEqual(putInPlace(here, bundle, asked), { files: ['docs/steps/diff/newer.md', 'engine/gen/looks.bin'], failed: [], changed: ['docs/ITEMS.md', 'docs/steps/diff/new.md', 'docs/steps/diff/old.md'] })
  for (const file of ['docs/ITEMS.md', 'docs/steps/diff/new.md', 'docs/steps/diff/old.md']) assert.equal(fs.readFileSync(path.join(here, file), 'utf8'), 'ours\n')
  assert.deepEqual(git('diff', '--cached', '--name-only').split('\n'), ['docs/steps/diff/newer.md', 'engine/gen/looks.bin'])
}))

test('makes only what is left after a try in which one failed', () => withRepository(files, ({ here, git }) => {
  const [packs, page, table] = ['tools/textures/build.js', 'tests/harness/bin/compatibility.js', 'tests/harness/bin/item-table.js']
    .map(by => ({ ...MAKERS.find(m => m.by === by), after: [], reads: new Set(by.startsWith('tools') ? ['engine/wire.calx'] : []) }))
  const all = [packs, page, table]
  const left = () => stillToMake(here, all).map(m => m.by)
  assert.deepEqual(left(), all.map(m => m.by))
  write(here, { 'engine/gen/looks.bin': Buffer.from([7]) })
  note(here, all, [page.by])
  // What is measured with the translator hangs on more than is looked at here.
  assert.deepEqual(left(), [page.by, table.by])
  // Something it reads is another now, and then it is as it was.
  write(here, { 'engine/wire.calx': 'two\n' })
  assert.deepEqual(left(), all.map(m => m.by))
  write(here, { 'engine/wire.calx': 'one\n' })
  assert.deepEqual(left(), [page.by, table.by])
  // What it made is gone, as after `git merge --abort`.
  git('checkout', '-q', '--', 'engine/gen/looks.bin')
  assert.deepEqual(left(), all.map(m => m.by))
  note(here, all, [])
  assert.deepEqual(left(), all.map(m => m.by))
}))

test('a program that says all is well and has made nothing has failed', async () => {
  const programs = { 'same.mjs': "import fs from 'node:fs'\nfs.writeFileSync('docs/ITEMS.md', 'before\\n')\n", 'new.mjs': "import fs from 'node:fs'\nfs.writeFileSync('docs/SOUNDS.md', 'new\\n')\n", 'silent.mjs': '' }
  await withRepository({ ...files, ...programs }, async ({ here }) => {
    const all = [['same.mjs', /^docs\/ITEMS\.md$/], ['new.mjs', /^docs\/SOUNDS\.md$/], ['silent.mjs', /^engine\/gen\/looks\.bin$/]].map(([by, makes]) => ({ by, makes, after: [], reads: new Set() }))
    assert.deepEqual(await makeHere(here, all), ['silent.mjs'])
  })
})

// A path begins with a slash on Linux and with a letter on Windows. Compared by hand, a program does nothing on one of them, and says nothing of it.
test('every program knows on each system that it was started', () => {
  const root = repoRoot()
  const programs = execFileSync('git', ['ls-files', 'tools', 'tests/harness/bin'], { cwd: root, encoding: 'utf8' }).split('\n').filter(file => /\.m?js$/.test(file))
  const starts = programs.flatMap(file => fs.readFileSync(path.join(root, file), 'utf8').split('\n').filter(line => /process\.argv\[1\]/.test(line)).map(line => ({ file, line })))
  assert(starts.length > 5)
  for (const { file, line } of starts) assert.doesNotMatch(line, /file:\/\/\//, file)
})
