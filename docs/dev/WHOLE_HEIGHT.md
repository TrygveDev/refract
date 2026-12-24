# The whole height of the world up to 1.16.5

Games up to 1.16.5 know 256 blocks of height, y 0 to 255. An overworld on 26.4.1 has 384, y -64 to 319, and a data pack's world up to
4,064. This page is about the window: which 256 blocks such a player is shown, and how it moves with them. What the step does with a
fixed window is in [its notes](../steps/notes/s754_755.md).

> **State: a plan and a proof.** Nothing here is switched on yet. What was seen in the games is under [What was seen](#what-was-seen).

## The plan

**Where it stands.** The window begins at a multiple of 16 blocks. Where the player is decides it: at the first position after a join,
a death or a change of worlds, which comes before the first chunk. If the player is well inside y 0 to 255, it is y 0 to 255, so that the
heights on F3, in `/tp` and on signs agree, and the clouds and the horizon are where they belong. Otherwise it is around the player, as
far as the world goes. A dimension of 256 blocks or fewer has one window and never moves.

**When it moves.** Below y 0 there are 64 blocks and above 255 another 64, so an overworld has three windows:

| Window | Shows | Goes to another |
|---|---|---|
| Low | y -64 to 191 | up again above y 64 |
| True | y 0 to 255 | down below y 40, up above y 208 |
| High | y 64 to 319 | down again below y 176 |

The 24 and 32 blocks between the way there and the way back keep it from going back and forth. Somebody who falls or flies is counted
as where they will be in a second. The move waits while a block is being dug, while a sign is being written on, and for the next step on
the ground, unless the edge is near.

**How it moves.** Everything the player needs is put together first and then goes out in one piece:

1. Refract asks Calcite for the chunks once more (`connection_resend`). They come nearest first.
2. Those around the player are translated for the new window and set aside, not sent.
3. When they are all there they go out together, and right behind them the player's new place, relative, so that speed, a fall and
   the look stay. Then every entity's new place.
4. The chunks further away follow as they come.

The game works off what has come before it draws the next picture, so it never has half of it.

**What is on its way.** The game answers a teleport as it carries it out. Whatever it sent before that answer counts from the old window,
and whatever comes behind it from the new one. That holds with any latency, because both directions keep their order. The server never
hears of this teleport or its answer.

**Who can turn it off.** The server's owner, with a setting. `true_heights` goes on working as it does.

## What has to move

| What | How |
|---|---|
| Chunks, their light, biomes, height maps and block entities | By the window they are translated for |
| Block changes, block actions, cracks, events, sounds, particles, explosions, signs | By the window of the moment |
| The player | A relative teleport, whose answer stays here |
| Entities | Each gets its place again |
| What the player rides | `vehicle_move` for what they steer. A minecart takes three ticks to a new place, so it needs something else |
| Paintings, shulkers | Hang on a block of their own: taken away and put up again |
| Displays and stands over newer blocks | Entities like others. What `engine/alike.calx` has learned of their height is forgotten |
| Digs, clicks, moves, signs, command blocks the player sends | By the window the game has answered for |

## What was seen

Nothing yet.
