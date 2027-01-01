/**
 * What a game says that takes the pack it is offered in the world, from its yes until it has loaded it, for tools that play one without a line:
 * the names and fields of its packets. One up to 1.11.2 is asked something behind its last word, and answers once the pack is loaded
 * (`engine/long_load.calx`). The bots of mineflayer answer that by themselves.
 */
export const takesPack = (protocol, uuid) => [
  ...[3, 0].map(result => ['resource_pack_receive', { hash: '0'.repeat(40), uuid, result }]),
  ...protocol <= 316 ? [['transaction', { windowId: 0, action: -29999, accepted: true }]] : []
]
