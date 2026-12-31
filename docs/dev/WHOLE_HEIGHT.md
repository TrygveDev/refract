# The whole height of the world up to 1.16.5

**`whole_height` is on by default.** On 1.16.5 and older, it moves a 256-block window up or down as you move.
With `whole_height = false`, the window [stays in one place](../steps/notes/s754_755.md).
Calcite keeps existing settings on an update. The new default applies to new files and to files without `whole_height`.

Those games know only y 0 to 255. The 26.4.1 overworld spans 384 blocks, from y -64 to 319. A data pack can make a world up to 4,064 blocks tall.

**Use server coordinates for directions.** Chat, signs and commands always use them. In a mine and near a tall building, F3 is 64 blocks off.

| Server height | What F3 shows |
|---|---|
| Low, usually below y 32 and until you are back at y 56 | 64 more than the server |
| In the middle, including sea level | The same as the server |
| High, usually from y 224 beside something built above y 255 until you are below y 208 | 64 less than the server |

[What shows a height](#what-shows-a-height) has the rest.

We measured this in Mojang's own game on 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4 and 1.16.5, and with bots on every version through 1.16.5. See [What was seen](#what-was-seen).

In `engine/steps/s754_755`, `window.calx` chooses the window and `shift.calx` moves it.
`world.lift` records the offset between client and server heights. When you add a height, use `lift` for data sent to the client and `told_lift` for data it sends back.

## Where it stands

The window starts at a multiple of 16 blocks. Refract chooses it from the first position after you join, die or change worlds.
That position arrives before the first chunk. Refract also checks your position at each teleport.

The overworld has three windows.

| Window | Shows | The client's heights | Goes to another |
|---|---|---|---|
| Low | y -64 to 191 | 64 higher | up again at y 56 |
| True | y 0 to 255 | the server's | down below y 32, up from y 224 on if there is something to see up there |
| High | y 64 to 319 | 64 lower | down again below y 208, or when there is nothing to see up there |

Between y 56 and 208, F3, `/tp` and signs usually agree with the server. Taller worlds from data packs have more windows.

On a flat world, going up at y 56 would leave the whole plain below the window. Refract stays low until y 160 if at least two of the nine chunks around you
have blocks only below y 0. It goes back down below y 136 if at least five do. A small quarry or a built up plot can still hide the ground from above.
Worlds at most 256 blocks tall, including the Nether and the End, have one fixed window.

**Only for something to see**

A shift costs you a moment, so it doesn't come before it has to. Refract notes how high each chunk has blocks (`Window.reaches`). The window goes up only if one of these is true:

- Something within 5 chunks is above y 255 and you are at y 224 or higher.
- You are at y 246 or higher and something beside you reaches y 240, from where you could build on.
- Up to 1.13.2, you are at y 256 or higher. Those games keep whatever is up there in the section below 256 and draw it only if they see that one. You would see neither mobs nor yourself, and on 1.8 it is dark there (run 52393020925).

If you fly over the land on 1.14 to 1.16.5, or fall out of the sky there, the window doesn't shift at all.

**Avoiding repeated shifts**

The window changes at different heights on the way up and down. A staircase can cross both thresholds.
For ten minutes after a shift up, the window goes down again only below y 24, and leaves the upper window only below y 176.

**When to shift**

On the way down the window shifts as soon as you stand still between y 32 and 24, at any good moment below that, and at once below y 16.
It is no good moment while you mine, edit a sign or spend a jump in the air. If you are steering, Refract waits until you stop. Climbing and swimming are no jumps, however long they take.

**Falling and flying**

Refract predicts where you will be once the chunks have arrived, half a second to one and a half ahead. If a dive ends on land, it avoids a shift that it would have to reverse immediately.
If you fall beside a tower, you get the window for the ground on the way, high over the land.
These games draw clouds at their own y 128 and darken the sky below their own y 63.
When you descend from High to True, the two boundaries nearly meet.
Refract allows enough ticks for the chunks and network delay so the shift arrives as you pass through the clouds.

## How it moves

1. Refract asks Calcite for the chunks once more (`connection_resend`). They come nearest first.
2. They are translated for the window to come and set aside (`Ctx.to_client_aside`), and no longer sent.
3. When the nearest 25 chunks are there (9 on 1.13 to 1.13.2), everything goes in one row: the old chunks away, the new ones, the player, the entities. After five seconds it goes with what it has.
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
When a teleport gives a relative y, Refract adds the difference between the two windows to the distance. From y 80 to -20, for instance, the client moves down 36 blocks.
The game can discard a drop, arrow or experience orb below its world. When the window brings one back into view, Refract sends its spawn packet and data again.
A fishing bobber gets its spawn packet again on every shift, with the ID of the player who cast the line. Other objects that stayed in view get just their new position.

**The old land.** A game goes on showing what it has drawn until it has drawn that piece anew, and it draws only what the player looks at. So the land from before would hang 64 blocks too high or too low in a new direction, for as long as the
game has more to draw than it can.

- *A teleport of the server's* from one window to another waits for the land there anyway. Meanwhile the client's player stands 2,048 blocks further off (`shift.waits_away`), where the client has no chunk: it shows the sky, its player neither moves nor falls, and
  the game throws away everything it had drawn, since all of that is further off than it draws (`ViewFrustum.updateChunkPositions`, 1.8.9 to 1.13.2 jars, and `ViewArea.repositionCamera`, 1.14.4 jar). It does so as it draws a picture there, so the window waits until it has:
  two `transaction`s, the second sent behind the answer to the first, and two ticks (`Window.looks_on`). So it looks like any other teleport: the sky for a moment, and then the land from the nearest on. The server never hears of it.
  This works even when the player keeps facing the same way. It is skipped for riders, relative coordinates and a place where the client has no chunks.
- *From 1.14 on* the game shows a piece of land only if it has the four chunks around that one. So of the chunks that lie wrong only every fifth is taken away, in a pattern that leaves each of the others with one of those beside it, and nothing of them is shown
  until theirs come. Taking all of them away made the picture stand still: the game's engine for light goes over all 4,096 blocks of every piece it loses light from (`LayerLightSectionStorage.markNewInconsistencies`, 1.14.4 jar), and did
  that for nearly 400 chunks in one picture. A chunk that lies wrong goes as soon as the player is next to it (`Window.met`), so nobody stands on it.
- *On the way down, from 1.14 on,* the land comes 64 blocks higher than it was. If a chunk of it comes next to one from before, the game's engine for light gives the old one new pieces on top, dark ones, and works the light of its whole column out anew, down to the
  ground (`SkyLightSectionStorage.onNodeAdded`). For the land around a player that took 5.5 s on 1.14.4 and 10.5 s on 1.16.5 with the engine out of Mojang's jars, and left 274,401 blocks with the wrong light. So before each new chunk the old one in its place goes
  and the eight around it (`Window.around`), and none is left beside the new ones when the first go out (`Window.shown`). With that it takes 0.1 to 0.3 s and no light is wrong. On the way up the new land is lower than the old and nothing of the kind happens.

**In a fall.** When a game starts drawing again after a pause it can send ten moves at once. With the original movement check the server counts more than five moves in a tick as one. A fall of ten ticks can cover 39 blocks,
so the server can put the player back ("moved too quickly!"). Refract spreads those moves over at least three ticks. For up to ten seconds after the shift the server gets at most five moves in any two ticks in a row.
A boat or a mount has to stay within ten blocks too. A correction from the server cancels any moves of the mount still waiting.
Calcite `b4b0c85ce` (#1053) allows up to ten ticks of late moves by default, if the client had time to make them.
Refract still spreads moves for servers on earlier Calcite and for those that keep the original check (`late-move-ticks=0`).
A player put back part of the way keeps the new window until they stand or ten seconds have passed (`Window.sets_back`, `fell_lately`).

Replies to keep-alives pass the queue. Everything else keeps its order. Refract lets the whole queue through if it reaches 400 packets, after ten seconds on the host's clock, or if it hasn't shrunk
over four ticks averaging at least 125 ms. At that speed five moves every two ticks can no longer catch up with a game at 20 moves a second.
Refract counts those ticks even while the queue is empty. Waiting for moves to pile up before measuring can let too many through at once during a glide. See the 150 ms tests in `engine/strides.calx`.

**A death.** Who dies in a mine and wakes up over it comes into another window. From 1.14 on the game keeps its chunks then (`ClientPacketListener.handleRespawn`), and the server takes none away from
a dead player but sends them all again. So the ones from before are taken away with the player's first place, or they would stand inside of what lay around them down there. The game holds still until
the chunk under it is there. Up to 1.13.2 it gets a new world anyway ([why](../steps/notes/s404_477.md#a-respawn-in-the-same-dimension)). If the window is the same one, nothing is taken away.

**What goes by the player's way.** Some steps work out from one place of the player to the next how fast they are: the bubbles of soul sand and magma, Levitation and Slow Falling on 1.8 to 1.12.2, an elytra on 1.8 and rockets on 1.9 to 1.10.2. For them
64 blocks at once would be a leap. They take them off (`types.height.Lifted`), so all of these go on through a move.

**What is on its way.** The game answers a teleport as it carries it out. Whatever it sent before that answer counts from the old window,
and whatever comes behind it from the new one. That holds with any latency, because both directions keep their order. The server never
hears of a teleport that only moves the window or of the answer to it.

On 1.8 the answer is a `position_look` without a teleport ID. The reply to a `transaction` sent just behind the teleport confirms it.
During a fall Refract compares the answer with the last height the game reported, even if that move came without a turn.
A player can fall more than half the 64 blocks of the shift in one round trip. For a teleport from the server the destination stays fixed.

If a sign, command block, structure block or jigsaw editor is open during a shift, Refract sends the edit back at the height where the screen opened.
A spectator looking through another entity's eyes sends no moves. Its `camera` packet and that entity's moves take the place of the player's.

## What it costs

A shift sends the chunks again. It costs about as much traffic as a teleport. Refract keeps track of which chunks the game has.
It can hold several MiB of land per player during a shift. It releases those chunks as they go out. That needn't give the memory back to the operating system.

**The cost of the setting alone.** In [run 53008089745](https://github.com/TrygveDev/refract/actions/runs/53008089745) we changed only `whole_height` on `7dd26fb68`.
Each group of 20 played four times on the same machine for six minutes each, with the setting off, on, on and off.
The older games were 1.8.9, 1.12.2, 1.13.2, 1.14.4 and 1.16.5. They went down shafts, glided from y 300, built and walked.
The usual evening included games up to 26.4.1. Nobody died, lost the connection or got a speed warning in any of the eight evenings.
The server logged "moved wrongly" twice with the setting off and three times with it on, all in the usual evening.

| Players | Setting | Whole tick, ms | Refract in a tick, ms | Peak memory, MiB | Ticks over 50 ms out of 6,000 |
|---|---|---|---|---|---|
| Mixed, usual evening | Off | 35.88, 32.75 | 6.39, 6.18 | 1,092, 1,090 | 644, 479 |
| Mixed, usual evening | On | 37.00, 36.30 | 6.27, 6.30 | 1,066, 1,081 | 655, 654 |
| Older, at every height | Off | 23.16, 23.06 | 10.10, 10.15 | 608, 609 | 154, 144 |
| Older, at every height | On | 25.98, 25.83 | 12.14, 12.08 | 749, 743 | 292, 274 |

These are the means of the ticks in the profile, as in the shorter runs below. In the usual evening Refract took 6.3 ms either way.
The whole tick averaged 34.3 ms with the setting off and 36.7 ms with it on. With all 20 going to every height the tick took 2.8 ms more,
of which 2.0 ms was in Refract. The share of ticks over 50 ms went from 2.5% to 4.7%. Peak memory rose by 138 MiB on average.
The median memory in the last quarter went from 562 MiB in both runs to 655 and 658 MiB.

The server also reports a rolling average for the last minute (`/mspt`). The median of those readings in the usual evening was 34.8 and 33.3 ms
with the setting off, 36.9 and 36.0 ms with it on. With the older games at every height it was 22.5 and 22.9 ms off, 25.5 and 25.3 ms on.

**Against `main`.** On 31 December we played the same evening with `main` (`d9b8ce9a4`) and this branch (`d2c113619`), twice each, in turn on the same GitHub machine for each row
(`evening-pair.js`, run 52969879245). Three minutes of play each time. The older games were 1.8.9, 1.12.2, 1.13.2, 1.14.4 and 1.16.5.
The mixed groups went up to 26.4.1. At every height they also went down shafts and glided from y 300. Memory here is the median for the whole server in the last quarter of each evening, averaged when there were two.
In every column the first number is `main`, the second this branch.

| Players | Refract in a tick, ms | Whole tick, ms | Server memory, MiB |
|---|---|---|---|
| 10 older, usual evening | 2.67 / 2.53 | 18.55 / 17.84 | 721 / 726 |
| 20 mixed, usual evening | 5.09 / 5.21 | 35.33 / 35.76 | 952 / 972 |
| 20 older, at every height | 10.79 / 11.93 | 51.47 / 53.13 | 944 / 1,009 |
| 50 mixed, at every height | 33.88 / 36.55 | 148.34 / 153.54 | 1,281 / 1,310 |

At 20 players at every height the difference was 65 MiB, up from 56 MiB on 29 December (run 52489781730). Both builds went over the 50 ms a server has for a tick.
In the usual evening the difference in a tick was under a millisecond. None died or timed out in any row.
With 50 players only the bots on 26.4.1 lost connections. The server kicked them for flying in a shaft, eight times on `main` and 23 here across the two evenings each.
Refract doesn't move their view. On 29 December the same kicks went the other way. This test is too slow to say what 50 players on a healthy server would see.
In 44 trips down a shaft by those older games with 20 players, the server never reported a move that was too fast. With 50 players it reported a fall of more than ten blocks at once
on 6 of 51 trips (11.6 to 14.3 blocks, once per trip), against 11 of 54 on `main`. We counted trips from the teleport to the shaft until the next teleport in the server log.
In the separate round on 1.12.2 and 1.13.2 all 125 glides finished, with no deaths or lost connections.

**Bytes sent.** We counted bytes the bots read from the connection between the start and end of each activity, including whatever else came then.
With 20 older players a trip down a shaft and home took 0.24 MiB on `main` (37 trips) and 2.25 MiB here (39 trips). In the group of 50 the older games went from 0.46 to 2.21 MiB a trip.
In the usual evening with 20 players the activities together averaged 368 and 317 MiB per evening. The players did different amounts of each thing.
Those sums leave out joins, waits between activities and unfinished trips.

**Slow calls.** The replay of a shift in this run stopped at a temporary teleport on this branch. Its times for that case only measured setting chunks aside.
The longest calls in the rest of that replay were for recipes, 13.6 and 12.9 ms. In the evenings the longest calls by elapsed time were 19.0 and 26.8 ms.
Calcite limits processor time to 20 ms. No call hit that limit. In `small-packets.js` a common packet cost 176 and 179 turns on 1.8.9, 158 and 161 on 1.16.5 and 123 in both on 1.21.8.
The measurements above predate the update to Calcite in #1027.

**With the new Calcite.** In run 52974981180 we repeated three of those pairs once on the build from #1027. The comparison was between `main` at `d3c02c491` and `58ee6cec5`,
before the smaller batches on 1.13. No player died or timed out. The server kicked bots on 26.4.1 for flying in a shaft twice on `main` and six times here, all with 50 players.
With 20 players the older games made another 20 trips down shafts here with no speed correction. With 50 players there was one correction in each of two trips out of 31 (10.8 and 11.8 blocks).
On `main` it was three trips out of 30.

| Players | Refract in a tick, ms | Whole tick, ms | Server memory, MiB |
|---|---|---|---|
| 20 mixed, usual evening | 7.31 / 7.42 | 39.82 / 40.05 | 994 / 1,009 |
| 20 older, at every height | 16.86 / 18.72 | 57.55 / 60.77 | 983 / 1,067 |
| 50 mixed, at every height | 35.24 / 39.65 | 125.85 / 131.17 | 1,275 / 1,327 |

**After the change to 1.13.** Run 52984514088 compared `main` at `fd6e9c02a` with `bd1f31e8a`, one evening each.
In the usual evening the difference changed sign. The runs are too short to claim a gain. With 20 older games going to every height we saw 60 to 84 MiB more across the three comparisons.
With 20 older games the server reported no speed corrections in another 20 trips down shafts, none in 84 trips in all.
With 50 players, two of 28 trips had corrections on each build. One player here was put back twice on the same drop, 16.3 and 10.5 blocks.
No player died or timed out. The longest call took 33.3 ms by elapsed time. None hit the limit on processor time.
The server kicked bots on 26.4.1 for flying four times here and never on `main`.

Across the four evenings with 50 players on each build, the older games had a correction on 10 of 110 trips down a shaft here and 16 of 112 on `main`.
The bots on 26.4.1 had 33 kicks here and 10 on `main`, counting repeat kicks. Both servers took over twice as long as they had for a tick in every pair.
These measurements predate the changes to chunk translation in #1054 and Calcite in #1053.

| Players | Refract in a tick, ms | Whole tick, ms | Server memory, MiB |
|---|---|---|---|
| 20 mixed, usual evening | 8.28 / 7.97 | 44.54 / 43.11 | 983 / 989 |
| 20 older, at every height | 11.67 / 12.44 | 44.42 / 45.86 | 988 / 1,048 |
| 50 mixed, at every height | 39.39 / 41.31 | 136.95 / 139.61 | 1,289 / 1,337 |

**On Calcite after #1053.** [Run 52989201218](https://github.com/TrygveDev/refract/actions/runs/52989201218) repeated the same three pairs after #1053 and #1054, on `main` at `0eba02b22` and this branch at `c71d8c591`.
No player died or timed out. With 20 older players, memory was up by 60 MiB. With 20 mixed players in the usual evening the differences varied too much between runs to say whether the server took more or less.
Even the usual evening took more than 50 ms a tick on both builds. The longest call here took 23.4 ms by elapsed time. None hit the limit on processor time.

| Players | Refract in a tick, ms | Whole tick, ms | Server memory, MiB |
|---|---|---|---|
| 20 mixed, usual evening | 10.31 / 9.87 | 52.48 / 50.16 | 1,037 / 1,005 |
| 20 older, at every height | 17.81 / 17.43 | 59.76 / 56.93 | 1,013 / 1,073 |
| 50 mixed, at every height | 49.91 / 52.19 | 166.29 / 166.56 | 1,282 / 1,295 |

With 20 older players there were no speed warnings in 20 trips down a shaft here and 21 on `main`.
With 50 players there were warnings on two trips in 24 here (13.7 and 20.0 blocks) and two in 25 on `main` (10.0 and 16.6 blocks).
This Calcite leaves repeated warnings out of the log for 30 seconds. Keep the counts separate from the earlier ones.
The server kicked bots on 26.4.1 for flying eight times here and twice on `main`.

After the changes to relative teleports and dropped items we repeated the two pairs with 20 players against the same `main` (run 52993981580, `0b92f2039`).
For the mixed group the tick went from 51.21 to 49.35 ms and memory from 1,005 to 1,023 MiB. For the older games at every height it went from
40.97 to 41.28 ms and from 975 to 1,056 MiB. The server reported no speed corrections in 19 shaft trips on `main` and 21 here. No player died or timed out.

**After the fixes to flat worlds and spectating.** [Run 52998292681](https://github.com/TrygveDev/refract/actions/runs/52998292681) put `main` at `5546b7cdd` beside `52d60f973`, with the new default on this branch.
Each pair played once on the same machine. With 20 players the differences in a tick still went both ways. With 20 older games going to every height
the server used 64 MiB more. None of their 20 trips down the shaft had a speed warning, nor did any of 22 on `main`.

| Players | Refract in a tick, ms | Whole tick, ms | Server memory, MiB |
|---|---|---|---|
| 20 mixed, usual evening | 9.85 / 10.44 | 48.17 / 49.31 | 1,005 / 1,018 |
| 20 older, at every height | 13.10 / 12.53 | 48.18 / 47.49 | 995 / 1,059 |
| 50 mixed, at every height | 44.90 / 46.54 | 155.03 / 149.85 | 1,408 / 1,286 |

With 50 players, nobody died or timed out. The server warned about one of 25 shaft drops on `main` (13.3 blocks), none of 26 here.
The same bot problem on 26.4.1 brought two kicks in one shaft trip on `main` and fifteen in two trips here.

**Gliding on a slow server.** At y 300 on 1.12.2 the same run showed a difference. All six glides here had a speed warning, none of seven on `main`.
The server refused moves of up to 25.8 blocks, mostly sideways. In run 52989201218 it had warned on four of six here and none of six on `main`.
With 20 players there were no warnings in either run. We counted from the teleport to y 300 until the next teleport.

We then counted slow ticks as soon as the view moved, even if the queue was empty. In [run 53001197269](https://github.com/TrygveDev/refract/actions/runs/53001197269)
each pair played for two minutes on one machine. The first two pairs started with `main` at `5546b7cdd`. The third started with this branch before that change
(`52d60f973`). The second build in all three was `acb9de797`.

| Players at every height | Refract in a tick, ms | Whole tick, ms | Server memory, MiB | Glides with a warning on 1.12.2 |
|---|---|---|---|---|
| 20 older, against `main` | 9.93 / 10.50 | 35.82 / 37.61 | 999 / 1,029 | 0 of 2 / 0 of 2 |
| 50 mixed, against `main` | 33.51 / 33.89 | 124.09 / 121.25 | 1,262 / 1,298 | 0 of 6 / 2 of 7 |
| 50 mixed, against `52d60f973` | 43.72 / 42.37 | 146.30 / 145.37 | 1,307 / 1,365 | 5 of 6 / 2 of 6 |

Nobody died or timed out. One bot on 26.4.1 was kicked for flying on `main`. No speed warning in any of the older games going down a shaft
(17, 22 and 20 trips on the first build, 17, 24 and 20 on the second). In the last pair the server warned about fewer glides after the change.
It could still put a player on 1.12.2 back 19 to 23 blocks when a tick took more than twice the usual 50 ms.
These runs tell us little about how often a player would see that on a server keeping up.

**One call during a shift.** In [run 52997946043](https://github.com/TrygveDev/refract/actions/runs/52997946043) we ran the same `slowest.js --ms --all` replay on both builds
on one machine. A player goes down a shaft with 441 chunks and 400 cows, boats and minecarts in view. We turned on `whole_height` in both builds.
The replay starts on the surface and checks that the game gets a new position and new chunks and loses the old ones.

| Slowest call during the shift | 1.8.9 | 1.9.4 | 1.12.2 | 1.13.2 | 1.14.4 | 1.16.5 |
|---|---|---|---|---|---|---|
| `main` at `5546b7cdd` | 1.6 ms | 1.4 ms | 1.3 ms | 1.1 ms | 0.8 ms | 0.6 ms |
| This branch at `049cade28` | 1.7 ms | 1.5 ms | 1.3 ms | 1.0 ms | 0.8 ms | 0.7 ms |

For each packet we used the least processor time of three tries. The whole shift takes several ticks. On another machine (run 52995868440) the slowest call
during a shift took 2.3 ms on 1.8.9 and 0.9 ms on 1.16.5. It used at most 339,000 loop turns. Calcite stops a call at 20 million turns or 20 ms.
In the paired replay the longest call of all took 4.7 ms on both builds, for recipes on 1.13.2. A common packet took 175 and 178 turns on 1.8.9,
156 and 160 on 1.16.5 and 120 in both on 1.21.8 (`small-packets.js`).

With `main` at `2a5b0a9e4` the same test took 176 and 180 turns on 1.8.9, 158 and 162 on 1.16.5 and 120 in both on 1.21.8.
The four extra turns keep track of where mobs and other players are so the game can put them back when the view moves.
With `whole_height = false` all three games cost the same as on `main`.

**Why 26.4.1 bots were kicked.** None finished a shaft trip on either build. The evening waits for gravity to take the player down.
The driver for 26.2 and newer moves only when told (`ModernDriver.tick`). The shaft test never calls its `fall`.
In 300 ticks on its own the driver sent 15 positions, all at y 141. On rejoining in the air a bot could be kicked again.
On the new Calcite we also tried two tower drops and a shaft in Mojang's 1.17.1 and 26.4.1, with 100 ms each way at 10 Mbit/s.
Both games reached the bottom. The server reported no speed corrections.

## Deaths and timeouts in the evening tests

On 29 December 13 bots died after a teleport home from a glide and five lost their connection on a slow server (run 52489781730).

- On 1.12.2 and 1.13.2 the game waits 2,048 blocks away while the old land goes away. The bot took that first position for its destination and tried to open the elytra there.
  In 124 flights (run 52968403447) half waited for the chunk. Of the 62 that tried at once, 36 tried over missing land. The server saw 20 of those falling with closed wings,
  eight on 1.12.2 and twelve on 1.13.2. They had fallen 97 to 106 blocks before the trip home. Those same 20 died. Every other flight had `FallFlying:1b` on the server, including all 62 that waited.
  The bot now waits. With a fixed window all 124 flew. On `main` all 126 with the setting on and 122 with it off flew (run 52968407164).
- With 138 ms ticks the queue of moves could keep growing and renew its own deadline forever. Even replies to keep-alives waited. The queue now [empties on a slow server](#how-it-moves).
  `main` has no such queue, even with `whole_height = true`.

## How often the picture pauses

There is no shift in ordinary play around sea level. Even in a mine the way down and the way back have different thresholds. A trip below y 16 and back to the surface can give two pauses.
A player staying down there gets no more. The same goes for building high up. Teleports, a change of world or a death can load the land again too.

On 1.13.2 the game thread spends part of the pause rebuilding heightmaps (thread samples from run 52491399596). For up to ten seconds after a shift, 1.13 to 1.13.2 now ask for at most three chunks per tick.
By default Calcite boosts that to twelve. The more distant land can take longer to arrive. No other game gets this limit.

We recorded the same route in 1.13.2 with the pack, ten chunks of view and no added latency. These are the longest gaps in milliseconds between different pictures near each shift.
There is one number per crossing, even when two packets marked it. The machines had no graphics card. This small sample says what happened on this route. It can't predict a player's frame rate.

| Route | As before (52974225251) | Smaller batches (52971972182) |
|---|---|---|
| Up the ladder, down the waterfall, down and up the stairs | 968, 995, 468, 346 | 363, 399, 334, 326 |
| Four falls off a tower | 402, 665, 894, 651 | 172, 183, 183, 170 |
| Two falls down a shaft | 920, 773 | 572, 556 |

No fall in either run had a speed correction. Both runs failed a separate check after respawn. A camera command using `~ ~ ~` moved the player to the console's position before the check.
With `rotate` instead, the mine and both respawns passed on 1.13.2 and 26.4.1.

**On a slow line.** We tried two more changes on 1.13.2 with the pack and 100 ms each way at 10 Mbit/s. Each run included two trips to the shaft and four drops from the tower.
For each drop we took the time from the inventory refresh at the start of a shift to the game confirming its new position.
That includes the trip over the line both ways. The game can still be drawing the land after it answers.

| Chunks ready before the shift, then chunks per tick by default | Run | Median time to confirmation, ms | Pauses in the shaft, ms | Pauses at the four mine crossings, ms |
|---|---|---|---|---|
| 25, then 12 | 52990853652 | 396 | 281, 247 | 207, 168, 143, 310 |
| 25, then 6 | 52991903898 | 518 | 269, 339 | 255, 206, 219, 378 |
| 9, then 12 | 52992426629 | 292 | 269, 281 | 161, 157, 158, 248 |

We kept the last change. All six confirmations came sooner than before on the same drop. The pauses in the shaft varied little.
In the pictures of the last two tower drops the first grass was visible about half a second before landing both with 25 and with 9.
The view still takes time to draw. A smaller move than 64 blocks would still change the height of every section. It would take more moves to reach the bottom.
No run had a speed warning. The first used the original fall scene on its own route, without the platform described below.

## What was seen

We played these scenes in Mojang's own games on 31 December, on 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4 and 1.16.5.
The first two rows used `bd1f31e8a`. The last used `b84924f49` after the test changes below and an update from `main`.
The slow line added 100 ms each way and limited downloads to 10 Mbit/s. The numbers are GitHub runs.

| Scenes in `tests/harness/scenes` | Without the pack | With the pack |
|---|---|---|
| `whole-height` and its `glide`, `far`, `tower`, `teleports` and `falls` scenes | 52976734180, also 26.4.1 | 52978628393, slow line |
| `horse`, `rides`, `blocks`, `commands` | 52980717954 | 52982239535, 100 ms each way |
| `floors`, `digs`, `newer-mobs` | 52984822352, slow line | 52985826163 |

With `whole_height = false` all six played `floors` again (52983605969).
On 1.16.5 in the last two runs with the pack, thousands of missing file warnings came when the game loaded its default resources again after logging `Stopping!`.
The mine and both respawns also passed on 1.13 and 1.13.2 on the slow line. On 1.13.2 and 1.17.1 bots passed `own-worlds`, `worlds`, `elytra` and `falls`.

**Gliding.** The server checked that the wings were open before the trip home and that the player arrived with full health.
Use two presses of jump on 1.8, only one from 1.9 on. On a slow line two quick presses on 1.9.4 and 1.12.2 can leave the wings closed even with a fixed view.

**Digging.** Run 52982243962 passed, but the pictures on 1.8.9, 1.9.4 and 1.12.2 showed the death screen.
The server said the players landed just as the test put them in survival, before it gave them resistance. They never dug a block.
The test now sets up the shaft in creative and checks on the server that the player dug and placed blocks and still has full health.
The next scene checks that they reach the platform alive.

**A fast fall.** In `falls` we counted the server's "moved too quickly" messages between teleports.
In runs 52976734180 and 52978628393 the six games went down a shaft once with the pack and once without it.
One of the 12 drops had a correction, 18.3 blocks on 1.13.2 on the slow line. The player landed in the water with full health.
The longest gap between different pictures near a shift on each drop was 137 to 435 ms, with a median of 223 ms.
We left the tower drops from these two runs out. A platform at y 231 from an earlier scene caught the player on the way down from y 301.
The scene now clears that column and checks on the server that the player reaches the ground both times and the water in the shaft, all with full health.

Other scenes had corrections too. Among them were a drop from y 315 on 1.12.2 (15.4 blocks), one from y 100 on 1.14.4 (16.6), one from y 80 on 1.13.2 (11.1) and a glide on 1.12.2.
The server also corrected moves on 26.4.1, where the view never shifts. These were deliberately long falls on machines without graphics cards.
We have no measure of how often players do that on a live server.

**A boat dropped from y 300.** On 1.16.5 the server rejected one move of 10.5 blocks without the pack and two of 10.1 and 72 blocks with the pack and 100 ms each way.
Those are distances in the server log. The player was still seated in the boat on the ground in both games.
With Calcite `b4b0c85ce` we repeated the drops in a boat, on a horse and in a minecart on 1.13.2 and 1.16.5, with the pack and 100 ms each way.
Both riders were still seated on landing all three times. The server sent no correction for the boat in either game.

**With Calcite `b4b0c85ce`.** In run 52988060796 we played `glide` and `falls` again in all six games on `c71d8c591`, with the pack on the slow line.
The server saw the wings open before the teleport and full health at home in every game. It reported no speed correction in the 18 drops.
The median of each drop's longest pause near a shift was 198 ms. Two lasted over half a second, 675 ms on 1.13.2 and 555 ms on 1.16.5, both in the shaft.
One visit to each game is too little to rule out a correction.

With the nearest nine chunks going first on 1.13, another 36 drops had full health at the bottom and no speed warning. The median pause was 248 ms without the pack
(run 52993981580) and 156 ms with it on the slow line (52993406301). The longest were 846 ms on 1.13.2 and 878 ms on 1.16.5 on the way off the tower.
Both runs failed two later checks in `return`. The player had fallen to y 74 before the glass floor was there, so a relative teleport down 114 blocks went to y -40.

After putting the player on the glass at y 90, the server saw full health at y -24 and back in all six games with movement checks off, the pack and the slow line
(run 52994725481). On returning from y 301 the arrow, apple, diamond and orb were still there. With a teleport that kept the player's direction the view above
the glass showed the land below. All six and 1.17.1 and 26.4.1 passed `return` and `spectator` without the pack in run 52996936417.

**With the pack and the slow line.** In [run 52998579645](https://github.com/TrygveDev/refract/actions/runs/52998579645) all six games passed `glide`, `falls` and `return`
on the slow line on `52d60f973`. The server saw open wings in the air and full health at home and after all three drops in each game. No speed warning.
The median of the longest pauses in these 18 drops was 171 ms. The longest was 668 ms on 1.16.5.

We played `glide` and `falls` again in the six games on `acb9de797` ([run 53001216213](https://github.com/TrygveDev/refract/actions/runs/53001216213)).
All six came home and landed after each drop with full health. On 1.16.5 the server warned about a move of 22 blocks forward and four down during the glide.
The view had stayed at the same height throughout that glide. The median pause in the 18 drops was 186 ms and the longest was 266 ms on 1.13.2.

In the five runs of `falls` after #1053 above, the server gave no speed warning in 90 drops. The median pause was 183 ms and eight lasted over half a second,
all on 1.13.2 or 1.16.5. These were repeated falls on the same route. A warning in the log tells us when the server noticed a move that was too fast.
It cannot tell us about every change of position a player saw.

**A long round trip on 1.8.9.** At 300 ms each way and 10 Mbit/s the server saw a jump of exactly 64 blocks three times in two falls from the tower
([run 53008944490](https://github.com/TrygveDev/refract/actions/runs/53008944490)). The second time, the player was still at y 122 after seven seconds.
Refract had taken the game's answer to the shift for a move in the old window. With the last reported height kept while the answer was on its way,
1.8.9 and 1.9.4 reached the ground on both drops and the water in the shaft with no speed warning ([run 53010117662](https://github.com/TrygveDev/refract/actions/runs/53010117662)).
The players had Resistance. These drops check where they landed and when.

In a separate test at 150 ms each way and 10 Mbit/s, the line also went silent about every four seconds to simulate packet loss.
Of nine drops on 1.8.9, 1.13.2 and 1.16.5 before the fix, the server put two players back once, 16.5 blocks on 1.8.9 and 11.2 on 1.16.5.

**Fishing.** In run 53008597716 the player cast a line at y 35 and went down to y 30. On 1.12.2, 1.13.2 and 1.16.5 the line disappeared,
though the server still had the bobber. With the bobber sent again, the pictures in `return` showed the line and the bobber in the water after the shift
on 1.8.9, 1.9.4, 1.12.2, 1.13.2 and 1.16.5, as on 1.17.1 ([run 53010695742](https://github.com/TrygveDev/refract/actions/runs/53010695742)).
The server checked that the bobber stayed until the player reeled it in. We also repeated the original cast on 1.12.2 and 1.16.5.
Both showed the line again ([run 53011772047](https://github.com/TrygveDev/refract/actions/runs/53011772047)). Both tests used 150 ms each way and 10 Mbit/s.

**Spectating.** In 1.8.9 and 1.16.5 the player looked through the eyes of a cow while it went down in steps of five blocks. In run 52992668937 both games
showed the void at y -24. After following the cow's movement, both showed the room and its lit floor with the pack on the slow line (52995868440).

**Editing.** In 1.8.9 and 1.16.5 we opened a command block at y 35, typed a command and teleported from y 34 to 30 with the editor open.
After saving, the server found the command in the block at y 35 (`whole-height-editor`). All six versions passed that check, the rides and the dig
with the pack on the slow line (52996940876). The step tests also cover structure and jigsaw blocks.

**Flat worlds.** In run 52993439936 the ground disappeared when looking down from y 60 and 100 on 1.12.2 and 1.16.5.
With the low window kept for flat ground (52996217512), 1.8.9, 1.12.2, 1.16.5 and 26.4.1 showed the brick and gold columns and the grass below the glass at y 100.
On 1.8.9 the grass reached only part of the way to the horizon. Repeating the same scene on another machine, the plain reached the fog with either setting.

### Earlier visits

*Measured* on 24 December 2026 with `whole_height = true` in Mojang's own games on GitHub's machines, which have no graphics card. The slow line is 100 ms late each way and carries 10 Mbit/s to the game. 10 chunks of land around the player.
The window went down at y 40 then and up at y 208. The rows of 29 December use the current heights.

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
| A fall from y 300 beside a tower, and one down a shaft to y -60 (`whole-height-falls`, 29 December) | The land comes in time and nobody is set back. On the way down the shaft the picture stands still once, for 0.37 s on 1.14.4 and 0.26 s on 1.16.5, and for three pictures the mouth of the shaft shows below once more. In 13.6 s they draw 318 and 313 pictures, and 26.4.1 draws 362 | 52489217307 |
| All that is new and hangs on stands, past y 32 and 56, with the pack (`whole-height-newest`, 1.9.4 to 1.16.5, 29 December) | It all stays where it is on 26.4.1. After a `/tp` it hangs in the air for up to half a second until the floor is there | 52486993397 |
| A step up past y 246 and a fall past y 32, mobs in sight, slow line (`whole-height-mobs`, 29 December) | Every mob is in its place. The picture stands still for 0.05 to 0.44 s on the way up | 52491775807 |

- **Bots.** The [survival suite](TESTING.md#survival-gameplay) on 31 December passed 926 stages with the window on by default (run 52969885481) and the same 926 with `whole_height = false` (run 52969892747).
  Both skipped the same 55. They played on 1.8.9, 1.9.4, 1.10.2, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.15.2 and 1.16.5.
  After the fixes to teleports, drops, spectating, editors and flat worlds we tried `pickup`, `drop`, `teleport`, `teleport-kinds`, `own-worlds`, `worlds`, `elytra` and `falls`
  again on the six older games in the table and on 1.17.1. All 56 passed (52996936417).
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
  1.5 seconds more (run 52193311146), where without that chunk it was missing in all pictures of 5 falls (run 52193314392). 1.8.9 lacked a strip of it in 1 of 6, and 1.12.2, 1.14.4 and 1.16.5 had it before too. Who lands on a mount gets
  that chunk too now. How it is on a computer with a graphics card wasn't tried.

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
