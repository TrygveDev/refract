import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { fetchPlugin, othersPlugin } from '../lib/others.js'

const data = Buffer.from('a plugin')
const sum = createHash('sha256').update(data).digest('hex')
const answers = (body, status = 200) => async () => new Response(body, { status })

test('a plugin of somebody else is named by id, version and checksum, and nothing else is one', () => {
  assert.deepEqual(othersPlugin(`some_shop@1.2.0-beta:${sum}`), { id: 'some_shop', version: '1.2.0-beta', sum })
  for (const other of ['song', '../../build/plugin/shop.calcite', 'shop@1.2.0', `shop:${sum}`, `../shop@1.2.0:${sum}`, `shop@1.2.0:${sum.slice(1)}`]) assert.equal(othersPlugin(other), null, other)
})

test('a plugin of somebody else runs on GitHub only, and only the very file that was named', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'refract-others-'))
  const env = { GITHUB_ACTIONS: 'true' }
  const shop = { id: 'shop', version: '1.0', sum }
  try {
    await assert.rejects(fetchPlugin(shop, { env: {}, root, get: () => assert.fail('asked for it') }), /runs on GitHub only/)
    await assert.rejects(fetchPlugin(shop, { env, root, get: answers('something else') }), /wrong checksum/)
    await assert.rejects(fetchPlugin(shop, { env, root, get: answers('', 404) }), /says 404/)
    assert.deepEqual(fs.readdirSync(root), [])
    const file = await fetchPlugin(shop, { env, root, get: answers(data) })
    assert.equal(path.basename(file), 'shop.calcite')
    assert.deepEqual(fs.readFileSync(file), data)
    assert.equal(await fetchPlugin(shop, { env, root, get: () => assert.fail('asked again') }), file)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
