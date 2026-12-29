# The whole height of the world up to 1.16.5

**`whole_height` is on by default.** On 1.16.5 and older, it moves a 256-block window up or down as you move.
With `whole_height = false`, the window [stays in one place](../steps/notes/s754_755.md).

Those games know only y 0 to 255. The 26.4.1 overworld spans 384 blocks, from y -64 to 319. A data pack can make a world up to 4,064 blocks tall.

**Use server coordinates for directions.** Chat, signs and commands always use them. In a mine and near a tall building, F3 is 64 blocks off.

| Server height | What F3 shows |
|---|---|
| Below y 32, and from there until you are back at y 56 | 64 more than the server |
| From y 56 to 208 | The same as the server |
| From y 224 beside something built above y 255, until you are below y 208 | 64 less than the server |

[What shows a height](#what-shows-a-height) has the rest.

We measured this in Mojang's own game on 1.8.9, 1.12.2, 1.13.2, 1.14.4 and 1.16.5, and with bots on every version through 1.16.5. See [What was seen](#what-was-seen).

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

From y 56 to 208, F3, `/tp` and signs always agree with the server. Taller worlds from data packs have more windows.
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
- *On the way down, from 1.14 on,* the land comes 64 blocks higher than it was. If a chunk of it comes next to one from before, the game's engine for light gives the old one new pieces on top, dark ones, and works the light of its whole column out anew, down to the
  ground (`SkyLightSectionStorage.onNodeAdded`). For the land around a player that took 5.5 s on 1.14.4 and 10.5 s on 1.16.5 with the engine out of Mojang's jars, and left 274,401 blocks with the wrong light. So before each new chunk the old one in its place goes
  and the eight around it (`Window.around`), and none is left beside the new ones when the first go out (`Window.shown`). With that it takes 0.1 to 0.3 s and no light is wrong. On the way up the new land is lower than the old and nothing of the kind happens.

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

**On 29 December, against `main`,** where nothing moves by default. The players of the first two rows go down shafts and glide from the sky besides, so theirs do. Three minutes, twice each way in turn on one machine (run 52489781730).

| Players | Refract's part of a tick, `main` and this | The whole tick | The server's memory at the end |
|---|---|---|---|
| 20 on the five versions, at every height | 16.5 and 14.4 ms | 62.9 and 54.9 ms | 957 and 1,013 MiB |
| 50 on versions from 1.8.9 to 26.4.1, at every height | 34.8 and 34.4 ms | 138.0 and 136.5 ms | 1,281 and 1,291 MiB |
| 20 on versions from 1.8.9 to 26.4.1, the usual evening | 6.0 and 5.7 ms | 38.8 and 38.7 ms | 964 and 960 MiB |
| 10 on the five versions, the usual evening | 6.1 and 5.5 ms | 31.5 and 30.0 ms | 754 and 734 MiB |

It costs nothing that can be measured. But something was wrong in the first two rows, see [What is still wrong](#what-is-still-wrong).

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

## What is still wrong

Found on 29 December in the evenings above (run 52489781730) and not mended yet. This has to be right before it is on by default.

- **Players of 1.12.2 and 1.13.2 die of a fall right after a `/tp` home from the sky.** In the four evenings with the window, 13 deaths of 1.12.2 and 1.13.2, all alike: put up to y 300, they glide for 12 to 25 seconds, the server puts them back to y 141, and within
  a second or some they "fell from a high place". Without the window nobody died. From 1.14 on nobody did either, and there the window stays where it is on such a flight.
- **On a server that is far too slow, a player falls further and further behind.** `engine/strides.calx` lets five moves through in two ticks. A game says 20 a second, so with ticks of more than 125 ms more come than go, and as moves that wait make it last longer, it never ends. Everything else the
  player says waits behind them. With 50 players and ticks of 138 ms five players lost their connection ("Timed out"), and none without the window.

## What was seen

*Measured* on 24 December 2026 with `whole_height = true` in Mojang's own games on GitHub's machines, which have no graphics card. The slow line is 100 ms late each way and carries 10 Mbit/s to the game. 10 chunks of land around the player.
The window went down at y 40 then and up at y 208. The rows of 29 December are with the heights of today.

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

- **Bots.** The [survival suite](TESTING.md#survival-gameplay) with the window on: 829 stages passed on 1.8.9, 1.9.4, 1.10.2, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.15.2 and 1.16.5, the worlds of a data pack with 1,024, 128 and 256 blocks, the Nether and the End among
  them (run 51582504752). One failed the first time, a camel that had sat down by itself, which the stage now keeps on its feet (run 51583960137).
  On 29 December, with today's heights and on by default, 923 passed on the same nine versions (run 52488283053). `shelves` failed on 1.14.4 and 1.15.2, and does so on `main` and with `whole_height = false` too
  (runs 52490456068 and 52490460501). `swing` failed once on 1.8.9 and passed when it was played again.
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
