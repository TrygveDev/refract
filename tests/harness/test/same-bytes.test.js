// The comparison of two builds (lib/same-bytes.js, bin/same-bytes.js): that it finds what differs and says which packet it was.
import assert from 'node:assert/strict'
import test from 'node:test'
import { frame } from '../lib/framing.js'
import { both } from '../lib/item-sweep.js'
import { packetTable } from '../lib/protocol.js'
import { everyPacket, parting } from '../lib/same-bytes.js'
import { loadVersion } from '../lib/versions.js'

const id = (protocol, name) => packetTable(loadVersion(protocol), 'play', 'toClient').byName.get(name)
const input = Buffer.concat([both(0, Buffer.from([id(779, 'keep_alive'), 0, 0, 0, 0, 0, 0, 0, 5])), both(0, Buffer.from([id(779, 'held_item_slot'), 3]))])
// A packet for a 1.8 client that came of packet `of`, as `xlate --bound both` writes it.
const answer = (of, name, ...body) => frame(Buffer.from([0, of, id(47, name), ...body]))
const same = { out: Buffer.concat([answer(0, 'keep_alive', 5), answer(1, 'held_item_slot', 3)]), said: '' }

test('two builds that answer the same don\'t part', () => {
  assert.equal(parting(47, input, same, { out: Buffer.from(same.out), said: '' }), null)
})

test('it says which packet differs, of which it came and from where on', () => {
  const said = parting(47, input, same, { out: Buffer.concat([answer(0, 'keep_alive', 5), answer(1, 'held_item_slot', 4)]), said: '' })
  assert.match(said, /^packet 1 of 2 is held_item_slot of 1 bytes to the client before and held_item_slot of 1 bytes to the client now, of held_item_slot from the server \(packet 1\); they part at byte 0/)
})

test('a packet that is gone, one more, and another problem are differences too', () => {
  assert.match(parting(47, input, same, { out: answer(0, 'keep_alive', 5), said: '' }), /held_item_slot .* before and nothing more now/)
  assert.match(parting(47, input, { out: answer(0, 'keep_alive', 5), said: '' }, same), /is nothing more before and held_item_slot/)
  assert.match(parting(47, input, same, { out: same.out, said: '{"kind":"unhandled"}\n' }), /^the same packets, and other problems: nothing before/)
})

test('a build that stops is told of, also when the other one stops at the same packet', () => {
  const stopped = { out: answer(0, 'keep_alive', 5), said: '{"kind":"unhandled"}\npanic at engine/lists.calx:5:16: index 0 is out of bounds for length 0\n', stopped: true }
  assert.match(parting(47, input, stopped, stopped), /^it stops: panic at engine\/lists.calx:5:16: index 0/)
  assert.match(parting(47, input, stopped, same), /^packet 1 of 1 is nothing more before and held_item_slot/)
})

test('every packet there is comes in the same order every time, and in another with another seed', () => {
  const [a, b, c] = [everyPacket(47, 1, 1), everyPacket(47, 1, 1), everyPacket(47, 1, 2)].map(list => Buffer.concat(list.map(([, payload]) => payload)))
  assert.ok(a.equals(b) && !a.equals(c))
})
