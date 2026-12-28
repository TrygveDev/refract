# The whole height of the world up to 1.16.5

Games up to 1.16.5 know 256 blocks of height, y 0 to 255. An overworld on 26.4.1 has 384, y -64 to 319, and a data pack's world up to
4,064. So such a player is shown 256 blocks of it, the window, and it moves with them. The setting is `whole_height`. Without it the window stays where it is, which is in [the step's notes](../steps/notes/s754_755.md).

> **State: on by default.** `whole_height = false` turns it off. Measured in Mojang's own 1.8.9, 1.12.2, 1.13.2, 1.14.4 and 1.16.5 and with bots on every version up to 1.16.5. See [What was seen](#what-was-seen).

**F3 is off by 64 in a mine, and near a tall building.** Below y 32 it reads 64 more than the server's height, and goes on doing so until the player is back at y 56. Beside something that is built
above y 255 it reads 64 less, from y 224 up and until they are below 208. Everywhere else the two are the same, and a coordinate in the chat, on a sign or in a command is the server's at any height.
[What shows a height](#what-shows-a-height) has the rest.

The code is in `engine/steps/s754_755`: `window.calx` decides where it is, `shift.calx` moves it, and `world.lift` is the one place that says how much
higher the client's heights are than the server's. Whoever adds something with a height asks there: `lift` for what goes to the client, `told_lift` for what comes from it.

## Where it stands

It begins at a multiple of 16 blocks. The player's place decides it: at the first position after a join, a death or a change of worlds,
which comes before the first chunk, and at each teleport. An overworld has three windows:

| Window | Shows | The client's heights | Goes to another |
|---|---|---|---|
| Low | y -64 to 191 | 64 higher | up again at y 56 |
| True | y 0 to 255 | the server's | down below y 32, up from y 224 on if there is something to see up there |
| High | y 64 to 319 | 64 lower | down again below y 208, or when there is nothing to see up there |

So between y 56 and 208 the heights on F3 are always the server's. A taller world of a data pack has more windows, and one of 256 blocks
or fewer, such as the Nether and the End, has one and never moves.

**Only for something to see.** A move costs the player a moment, so it doesn't come before it has to. The step notes how high each chunk has blocks (`Window.reaches`), and the window goes up only when

- something within 5 chunks is above y 255 and the player is at y 224 or higher,
- or the player is at y 246 or higher and something beside them reaches y 240, from where they could build on,
- or, up to 1.13.2, the player is at y 256 or higher. Those games keep whatever is up there in the section below 256 and draw it only if they see that one, so somebody who flies there sees neither mobs nor themselves, and on
  1.8 it is dark there (run 52393020925).

Whoever flies over the land on 1.14 to 1.16.5, or falls out of the sky there, has no move at all.

**Not back and forth.** The blocks between the way there and the way back are for that. Who works right there, on a stair up and down, passes both all the time, so for ten minutes
after a move up it goes down again only below y 24, and leaves the upper window only below y 176.

**A good moment.** Going down it moves as soon as the player stands still between y 32 and 24, at any good moment below that, and at once below y 16. A good moment is none while a block is being dug or a sign written on, while the
player is in the air for the length of a jump, and until what they steer stands still. Who climbs or swims is not in a jump, however long it takes them.

**Falling and flying.** Such a player is counted as where they will be when the chunks have come and the line has carried them, half a second to one and a half ahead. A dive that ends on the land doesn't move it, or it would come right back,
and who falls beside a tower gets the window for the ground on the way, high over the land.

## How it moves

1. Refract asks Calcite for the chunks once more (`connection_resend`). They come nearest first.
2. They are translated for the window to come and set aside (`Ctx.to_client_aside`), and no longer sent.
3. When the 25 around the player are there, everything goes in one row: the old chunks away, the new ones, the player, the entities. After five seconds it goes with what it has.
   It is a few MiB, and leaves in portions of 1 MiB a tick (`engine/portions.calx`). Whatever else the server says meanwhile waits behind it, so the game gets everything in the same order as if it came at once.
4. The chunks further away follow as they come, no faster than the player's line takes them (`steps/s763_764/pace.calx`).
5. If the player fell as it moved, the game is told to draw the land around them again when they are down (`Window.lands`). It draws what is near at once, but only if it has changed since it was last
   put in the game's queue (`RenderGlobal.setupTerrain`, 1.13.2 jar). What was put there during the fall waits behind all that was nearer then, and a slow computer needs seconds for that. It is told so with a part of the chunk
   that has nothing in it (`world.same_chunk`), 20 bytes or less. The same goes out behind each teleport of the server's in the half minute after a move.

At most 5 MiB are set aside, and the 25 around the player always are. Who joins and is teleported at once has the whole land on its way still, and it would be ten times as much. The chunks
that were too many for that are asked for one by one behind the move (`Ctx.resend_chunk`).

On a slow line the game draws some pictures in between, and the player should see as little as possible in those. So the chunk they are in goes first and their own place right behind it, with nothing in between: there is no picture in which they
stand inside of the rock, or fall. The other chunks follow, the nearest first, and then the entities. Only a move up to High goes the other way round, the farthest chunk first and the player last: the land would come nearer, and so it goes further
away, where these games don't draw it. Entities come behind the chunks both times, since up to 1.13.2 the game draws only those whose chunk was there before them.

The player's new place is a `position` that is relative in all, so speed, a fall and the look stay. Whoever steers a horse or a boat goes with a `vehicle_move`. A boat, a minecart and a mount somebody
else steers would glide to a new place for three ticks, so they are taken away and come back.

**The old land.** A game goes on showing what it has drawn until it has drawn that piece anew, and it draws only what the player looks at. So the land from before would hang 64 blocks too high or too low in a new direction, for as long as the
game has more to draw than it can.

- *A teleport of the server's* from one window to another waits for the land there anyway. Meanwhile the client's player stands 2,048 blocks further off (`shift.waits_away`), where the client has no chunk: it shows the sky, its player neither moves nor falls, and
  the game throws away everything it had drawn, since all of that is further off than it draws (`ViewFrustum.updateChunkPositions`, 1.8.9 to 1.13.2 jars, and `ViewArea.repositionCamera`, 1.14.4 jar). It does so as it draws a picture there, so the window waits until it has:
  two `transaction`s, the second sent behind the answer to the first, and two ticks (`Window.looks_on`). So it looks like any other teleport: the sky for a moment, and then the land from the nearest on. The server never hears of it. Not so for who rides, and for who is
  already further off than the client has land.
- *From 1.14 on* the game shows a piece of land only if it has the four chunks around that one. So of the chunks that lie wrong only every fifth is taken away, in a pattern that leaves each of the others with one of those beside it, and nothing of them is shown
  until theirs come. Taking all of them away made the picture stand still: the game's engine for light goes over all 4,096 blocks of every piece it loses light from (`LayerLightSectionStorage.markNewInconsistencies`, 1.14.4 jar), and did
  that for nearly 400 chunks in one picture. A chunk that lies wrong goes as soon as the player is next to it (`Window.met`), so nobody stands on it.

**In a fall.** The game stands still while it takes the land in, and then does up to ten of the ticks it has missed at once. Ten moves come in one tick then, and a server takes more than five of them for one, so somebody who falls fast was put back where they had been
("moved too quickly!"). From there the window went up again, they fell again, and so on. So for ten seconds after a move, and after the last time that moves came at once, the server gets no more than five of the player's moves in any two ticks in a row, and all else they say stays behind those (`engine/strides.calx`). Nobody notices:
the ten are through after three ticks. What a player steers goes no further than the ten blocks a tick that a server takes, and nothing goes up any more from before the server set it back. And somebody whom the server puts back a little all the same keeps the window they have, for ten seconds or until they stand (`Window.sets_back`, `fell_lately`).

**A death.** Who dies in a mine and wakes up over it comes into another window. From 1.14 on the game keeps its chunks then (`ClientPacketListener.handleRespawn`), and the server takes none away from
a dead player but sends them all again. So the ones from before are taken away with the player's first place, or they would stand inside of what lay around them down there. The game holds still until
the chunk under it is there. Up to 1.13.2 it gets a new world anyway ([why](../steps/notes/s404_477.md#a-respawn-in-the-same-dimension)). If the window is the same one, nothing is taken away.

**What goes by the player's way.** Some steps work out from one place of the player to the next how fast they are: the bubbles of soul sand and magma, Levitation and Slow Falling on 1.8 to 1.12.2, an elytra on 1.8 and rockets on 1.9 to 1.10.2. For them
64 blocks at once would be a leap. They take them off (`types.height.Lifted`), so all of these go on through a move.

**What is on its way.** The game answers a teleport as it carries it out. Whatever it sent before that answer counts from the old window,
and whatever comes behind it from the new one. That holds with any latency, because both directions keep their order. The server never
hears of this teleport or its answer. 1.8 answers nothing, so its next position says it: one that is where the player was sent.

## What it costs

A move takes as much as a teleport to another place does: every chunk goes out once more. Refract doesn't keep them, so there is nothing to pay for a player whose window stands.

The dearest call of a move, with 10 chunks of hills around the player and 400 cows, boats and minecarts in sight, on GitHub's machines (`slowest.js --ms --all`, twice each), as the land left in one call and as it leaves now, 1 MiB a tick:

| | 1.8.9 | 1.12.2 | 1.13.2 | 1.14.4 | 1.16.5 |
|---|---|---|---|---|---|
| All at once (run 51625606896) | 3.7 and 4.0 ms | 2.2 and 2.1 ms | 1.7 and 1.9 ms | 0.9 and 1.1 ms | 0.6 ms |
| In portions (run 51625622563) | 2.2 ms | 1.5 ms | 1.1 ms | 1.0 ms | 0.5 ms |

A window of full boxes or books takes more, up to 9.7 ms there, and Calcite ends a connection at 20. And however much land there is, a call gives Calcite no more than its portion, where it takes 8 MiB at most. More than that
threw the player out.

**An evening.** 20 players of 1.8.9, 1.12.2, 1.13.2, 1.14.4 and 1.16.5 who build, dig, fight and fly over new land for three minutes, twice with the window and twice without, in turn on one
machine (`evening-pair.js`, run 51584293454): the window makes no difference that can be measured.

| Players | Refract's part of a tick, without and with it | The whole tick | The longest call |
|---|---|---|---|
| 20 on these five versions | 8.84 and 8.14 ms | 45.2 and 42.7 ms | 8.0 and 8.4 ms |
| 10 on these five versions | 2.75 and 2.56 ms | 15.7 and 15.1 ms | 10.7 and 9.7 ms |
| 20 on versions from 1.8.9 to 26.4.1 | 11.34 and 11.29 ms | 62.0 and 63.5 ms | 24.1 and 17.6 ms |

**An evening of nothing but moves.** 20 players on these five versions who do nothing else than go down a shaft and fall out of the sky, for five minutes (`evening.js --only shaft,sky`, run 51621070969): 592 times down,
nobody thrown out, none of the 16.7 million calls over the limit, and the longest took 10.1 ms. All at once it was 11 to 18 ms in such evenings. The same again for three minutes, twice each way in turn on one machine (`evening-pair.js`,
the same run):

| Players | Refract's part of a tick, all at once and in portions | The whole tick | The longest call |
|---|---|---|---|
| 5 | 6.1 and 6.3 ms | 16.5 and 16.9 ms | 9.0 and 7.9, then 3.8 and 8.1 ms |
| 20 | 51.1 and 52.4 ms | 118.9 and 122.9 ms | 9.7 and 23.5, then 14.3 and 13.1 ms |

The portions cost nothing that can be measured. 20 such players were more than that machine could do, with a tick of 120 ms where a server has 50. There the longest call says how long the machine was busy with something else,
as Calcite's limit goes by the processor's time and stopped none of them.

On 28 December the two were played in turn again, on Calcite's `main` of the 27th (run 52195636538). Refract took 5.5 ms of a tick both ways with 5 players, and 55.2 ms all at once and 55.6 in portions with 20. The longest calls
were 4.9 and 6.4 ms all at once and 4.7 and 3.1 in portions with 5, and 25.6 and 16.4 against 17.9 and 15.1 with 20.

## What was seen

*Measured* on 24 December 2026 with `whole_height = true` in Mojang's own games on GitHub's machines, which have no graphics card. The slow line is 100 ms late each way and carries 10 Mbit/s to the game. 10 chunks of land around the player.

| Scene (`tests/harness/scenes`) | What there is to see | Run |
|---|---|---|
| Down a shaft past y 40, slow line (`whole-height-far`) | Nothing. The picture stands still for 0.1 to 0.3 s | 51582488176 |
| Up past y 208 over the land, slow line (`whole-height-far`, from 1.9 on) | The land is gone for a moment and comes back from the far end | 51582488176 |
| A fall from the sky onto the land, slow line (`whole-height-far`) | On 1.14.4 and 1.16.5 a cloud goes by for a tenth of a second, and the land is back in half a second. On 1.8.9, 1.12.2 and 1.13.2 it looks 64 blocks further away for half a second, and then comes near in pieces | 51582488176, on 1.8.9 51584397931 |
| Down with an elytra from y 300, slow line (`whole-height-glide`, from 1.9 on) | A cloud goes by, then the land comes back in half a second to one and a half | 51580119821 |
| Ladders, a fall from y 315 to -60, a chest open on the way (`whole-height`) | Nothing in the shaft. The chest stays open and what is clicked in it is taken | 51579968192 |
| Up a step past y 208 and a fall past y 40, mobs in sight up to 52 blocks away, slow line (`whole-height-mobs`) | The mobs are gone for a fifth of a second and are back all together. On the way up they drop into their place | 51583381449 |
| On a horse, a boat, a minecart and a pig, 150 ms late each way (`whole-height-rides`) | They stay in the saddle. The window waits until it stands | 51579979778 |
| Digging and placing all the way down, 300 ms late each way (`whole-height-digs`) | See below | 51579972174 |
| A death at y -60 and waking up on a floor at y 140, slow line (`whole-height-floors`) | On 1.14.4 and 1.16.5 a cloud goes by for a tenth of a second, then the floor is there. On 1.8.9, 1.12.2 and 1.13.2 the game's loading screen comes in between. Before the chunks from before the death were taken away (run 51605601547), the same floor hung 64 blocks up in the sky on 1.14.4 and 1.16.5 for that moment | 51606421806 |

- **Bots.** The [survival suite](TESTING.md#survival-gameplay) with the window on: 829 stages passed on 1.8.9, 1.9.4, 1.10.2, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.15.2 and 1.16.5, the worlds of a data pack with 1,024, 128 and 256 blocks, the Nether and the End among
  them (run 51582504752). One failed the first time, a camel that had sat down by itself, which the stage now keeps on its feet (run 51583960137).
- **In portions.** `whole-height-far` in the five games before (run 51621138271) and after (run 51621133979) the land of a move went out 1 MiB a tick, and after it on the slow line (run 51621129598): the pictures are the same, with no gap in the land. A line in
  the chat waited 0.10 to 0.62 s behind a move before, and 0.10 to 0.51 s after. On 28 December the five games showed the same on the slow line (run 52193635994).
- **How long everything else waits.** On the slow line, whatever the server said around a move came 0.2 to 1 s late at most, and usually 0.13 to 0.2 s. Before Refract waited for the line it was 2.4 s.
- **Digs and placings under way.** Of up to 45 digs and 77 placings in each of the five versions, every block the game dug is gone from the world, and every one it placed is there, but for two that would have been inside the player.
  None was 64 blocks away.
- **What stays.** On a slow line, who falls from the sky doesn't see the land for up to about a second as the window moves. After a `/tp` past one of the heights with the old land still in sight, the game shows it at its old height for a few pictures: it draws a chunk
  anew only when it gets to it.
- **The land after a fall.** On 1.13.2 it was missing, or lay 64 blocks too low, about 4 seconds after the player had landed from y 300: in 10 of 18 falls on 28 December 2026, on the slow line and at 8 to 20
  pictures a second (runs 52190212840, 52190218658 and 52192406012). F3 showed up to 1,645 pieces of land that were ready and waited (run 52191360171). Since the chunk under the player comes once more
  it was there in 24 of 24 (runs 52192392582, 52192395800, 52192399415 and 52192402686). In 4 of 5 other falls it was there in the first picture after the landing, and in one it took 0.5 to
  1.5 seconds more (run 52193311146), where without that chunk it was missing in all pictures of 5 falls (run 52193314392). 1.8.9 lacked a strip of it in 1 of 6, and 1.12.2, 1.14.4 and 1.16.5 had it before too. Who lands on a horse gets no
  such chunk. How it is on a computer with a graphics card wasn't tried.

## What shows a height

| What | Where the window is Low or High |
|---|---|
| F3, and mods that show or save a height, such as a minimap's waypoints | the game's own, 64 off |
| F3+C and F3+I, from 1.13 on | they copy the game's own height too, so a `/tp` made of it goes 64 blocks wrong |
| `~` in a command | right: the server works it out |
| Tab after `/tp`, from 1.13 on | `~ ~ ~`, which is right. Without the window it would fill in the block the player looks at |
| What a command answers, such as `/locate` and `/tp`, and chat | the server's own words |
| Signs, books, command blocks and what they say | the server's. Where they stand moves with the window, there and back |
| Structure blocks and jigsaw blocks | their numbers count from the block, so they are right |
| A compass, a lodestone's too, and maps | they know no height |
