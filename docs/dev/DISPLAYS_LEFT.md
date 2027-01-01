# What is left of displays before 1.19.4

What the text, block and item displays of commands and plugins still lack before 1.19.4, and how it can be done. The sizes of texts with the pack are done ([#1011](https://github.com/TrygveDev/refract/pull/1011)), and so are what rides beside a mob (part 1), blocks and items at their full size (part 2) and, from 1.16 on, text that hangs still ([how](LEGACY_TEXTURES.md#text-that-hangs-still)).

What can be seen of displays there today is in [ENTITIES](../ENTITIES.md), and how it works in [the notes of the step](../steps/notes/s761_762.md).

## 1. What rides beside, behind or low on a mob, exact heights, and more than eight

Done on 1.8 to 1.19.3 ([how](../steps/notes/s761_762.md), `mounts.calx`). A display that a pile of potion clouds and fangs would have more than a tenth of a block off its place doesn't ride for an older client. Its stand is where it belongs and gets each move of the mount in the same tick. Both take three ticks to a new place, so they stay together (*seen* in 1.8.9, 1.12.2, 1.16.1, 1.16.5 and 1.19.3 beside 26.4.1, scene `beside-a-mob.json`, run 52978488747).

What it costs, in microseconds a tick for each player (`mobs-load.js` on GitHub, run 53016204726, two rounds each): 20 players among 20 mannequins that walk, each with a text of two lines. Before that such a text rode a pile, wherever it was meant to be.

| | Over the middle, before | Now | 1.5 blocks beside, before | Now |
|---|---|---|---|---|
| 1.9.4 | 209 and 231 | 258 and 263 | 189 and 206 | 235 and 258 |
| 1.16.5 | 141 and 153 | 149 and 154 | 129 and 130 | 142 and 147 |
| 1.19.3 | 125 and 133 | 131 and 133 | 114 and 118 | 123 and 131 |

1.9.4 gets 806 packets a second there instead of 415, as each stand is told of its own moves. No tick took more than 16 ms. At most `smooth_displays` of them go along for each player.

**Beside a minecart or a boat** they are where they belong too on 1.9 to 1.19.3, also while the player sits in it (`Way` and `Trail` in `mounts.calx`). Those take five and ten ticks to a new place, so their stands are told how far those go in each tick. *Seen* in Mojang's own 1.9.4, 1.12.2, 1.16.5 and 1.19.3 beside 26.4.1 with `beside-a-cart.json`, on a track with curves and a hill and beside a boat somebody else rows. So is the block beside a cart and beside an empty boat that a command puts somewhere else in every tick, as plugins with trains and vehicles do (`beside-a-train.json`, 1.12.2 and 1.19.3). On 1.9.4, 1.12.2 and 1.16.5 a block beside the player's own cart is at most 0.013 blocks from its place, and one beside the boat 0.02, but for one place where it was 0.1 as the boat turned. On a machine of GitHub's it was within 0.01 nearly all the time, at most 0.09 on 1.12.2 and 0.16 on 1.19.3 for some ticks after a word of the server came late (run 53051396911). While the computer had other servers to run it was up to 0.37 off.

What that costs, in microseconds a tick for each player (run 53050041399, two rounds each): 20 players among 20 carts or 20 boats that never stand still, each with a block beside it.

| | Carts, before | Now | Boats, before | Now |
|---|---|---|---|---|
| 1.9.4 | 122 and 130 | 159 and 158 | 191 and 192 | 263 and 269 |
| 1.16.5 | 112 and 123 | 152 and 149 | 181 and 176 | 240 and 245 |
| 1.19.3 | 102 and 106 | 146 and 140 | 169 and 164 | 215 and 226 |

Each player gets 1,340 packets a second there instead of 555, and the slowest of a hundred ticks takes 3.4 to 6.9 ms for all of them instead of 2.3 to 4.9.

**Still on piles, because the game can't:** what rides the player themself, a boat they steer or an animal they ride, as their own game moves those and tells nobody in time.

**Still on piles, and missing:** what rides a dropped item or anything thrown, as those fly by themselves for the client and the step doesn't reckon how, a cart or a boat on 1.8, and what rides something whose place isn't known. Click areas stay on their clouds from 1.9 on.

**Not exact:**
- A mount newer than 1.19.4 has the height of what it is shown as.
- Chickens, foxes, frogs, llamas, turtles, wolves and ravagers have riders up to 0.3 behind the middle, which turns with the body.

## 2. Blocks and items at their full size

Done with the pack on 1.14 to 1.19.3 ([#1042](https://github.com/TrygveDev/refract/pull/1042)). A stand's head has a block at 5/8 or 7/16 of its size. The pack has a second model of each block (`tools/textures/full.js`), chosen by `custom_model_data`, which is as large on a head as the block is in the world, and 7/10 of that on a small stand. So there were four sizes. A newer block is itself there too.

The same model has more places to be in, and flat items have one too now. So all of them come in six sizes: a quarter and a half in the right hand of a stand, seven tenths and one on its head, and two and four in the left hand ([how](../steps/notes/s761_762.md), `forms.calx`). The nearest is at most 41 % off, from a fifth to nearly six times their own size.

What it cost, six rounds of the pack just before and of this one in Mojang's own games (`tests/harness/bin/pack-loads.js`, run 52975060000), the middle of each. Seconds until the game reads again:

| | First time, before | After | Later, before | After | MB more to download |
|---|---|---|---|---|---|
| 1.14.4 | 7.25 | 7.29 | 7.76 | 7.85 | 0.32 |
| 1.16.5 | 14.46 | 14.09 | 8.80 | 9.12 | 0.34 |
| 1.18.2 | 9.54 | 9.89 | 9.88 | 9.75 | 0.37 |
| 1.19.3 | 2.55 | 2.64 | 2.46 | 2.56 | 0.38 |

The rounds of one pack lie up to 1.8 s apart. The most it may take was half a second.

The same for the step from four sizes of blocks to six of everything (run 53058851014, six rounds, and 53062385793, ten on 1.18.2 and six on 1.17.1):

| | First time, before | After | Later, before | After | MB more to download |
|---|---|---|---|---|---|
| 1.14.4 | 7.97 | 8.18 | 8.60 | 8.90 | 0.51 |
| 1.16.5 | 9.96 | 10.11 | 6.00 | 5.98 | 0.53 |
| 1.17.1 | 18.68 | 18.97 | 18.05 | 18.91 | 0.54 |
| 1.18.2 | 7.71 | 7.50 | 7.32 | 7.46 | 0.54 |
| 1.19.3 | 2.37 | 2.67 | 2.45 | 2.47 | 0.56 |

**What burns, hangs or is joined to its neighbours** looks so too: lanterns and chains, torches of all kinds and on a wall, campfires, redstone lamps and furnaces that are lit, glass panes, iron bars, fences, and candles by how many there are and whether they burn.
Their item has one look, and these have 337 others. Each is a model of its own in the pack, numbered by the state it shows (`tools/textures/displayed.js`). One that is only turned another way isn't counted: its stand turns it. So 62 blocks have all of their states there.

**Not done, by choice:** a second and a third model of each for sizes in between, and models for the other states a block can have that its item doesn't show. Most of those are walls (1,000 looks), doors that are open, and stairs at a corner. Trial packs with more sizes and with all 2,900 states were 1.34 to 1.47 and 2.11 to 2.24 MB larger,
and took up to 1.5 s longer on 1.19.3 (run 52487110805, three rounds). They stay counted as missing. 1.9 to 1.13.2 have the two sizes of a head: a model there takes a number that says how worn a tool is, and a block has none.

## 3. Also left

- Blocks that face the player, flat items that do and shine, and the small shadow a display can have.
- Tridents, spyglasses, compasses, clocks, crossbows, bundles, lights, beds, banners and shields have the two sizes of a head, and up to 1.16.1 the flat ones among them face the player.
- A map in a glow item frame is as dark as its place is on 1.14 to 1.16.5. The rest of it glows with the pack ([how](LEGACY_TEXTURES.md#a-frame-that-glows)).
- Who sits on a happy ghast sees an ordinary ghast up to 1.19.3. Several riders on one ghast weren't tried.
- The red of a hurt glow squid is a little pale.
- On 1.9.4 the pack has no room for another mob before some is made.
