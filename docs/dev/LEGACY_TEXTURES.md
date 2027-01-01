# Newer textures on older clients

On 1.8.9, leaf litter looks like a dead bush. That is the closest block the game knows.
With `newer_textures`, Refract can offer a resource pack when you join. The pack gives newer blocks and items their own look where your game allows it.

**What goes into the pack**

On 2026-12-21 the owner chose option B in [section 5](#5-whose-textures). The plugin itself fetches Minecraft's textures from Mojang the first time the server starts.
Keep Mojang's files out of the repository, plugin, releases, CI caches and artifacts. This includes screenshots showing those textures.

**What we checked**

On 2026-12-21 we checked Mojang's decompiled clients from 1.8 to 26.4.1, the terms in effect that day and Calcite at `2d096022`
(`a72680fb` or `4a01b34d` where noted). A “real client” check means someone reviewed screenshots from Mojang's own game in the `real-client` workflow.

## The short answer

The plugin builds the packs. Calcite serves them on the game port. Server owners need no extra setup.

**On 1.8 the pack is off by default.** Players can turn it on in chat. Minecraft 1.8.7 to 1.8.9 crashes if a player accepts a server pack
without a `server-resource-packs` folder in their game directory. The bug is in the game.

**Items**

- From 1.14, every missing item has its own model and texture. That covers 809 items on 1.14.4 and 28 on 26.3.
- On 1.13 to 1.13.2, 1.10.2 and 1.9.4, every missing item has its own look too, 896 of them on 1.13.2. On 1.11 to 1.12.2, all but one of about 1,000 do.
  When the game handles an action itself, as with blocks or food, Refract [shows the stand-in while you hold the item](#in-the-hand) so you can use it.

**Blocks**

The game has a limited number of spare block states. Refract uses them for full cubes, leaves, plants, flat blocks, doors, trapdoors and fence gates.
On 1.8 to 1.12.2 it gives priority to blocks players often see in the world, including deepslate and its ores, blackstone, basalt, mud, sculk and nylium.
From 1.9 that also includes leaves and flowers.

| Version | Missing blocks shown with spare states |
|---|---:|
| 1.8.9 | 63 of 948 |
| 1.12.2 | 97 of 863 |
| 1.13.2 | 251 of 713 |
| 1.14.4 | 246 of 635 |
| 1.16.5 | 213 of 548 |
| 1.18.2 | 166 of 413 |
| 1.20.1 | 114 of 308 |
| 1.21.1 | 71 of 251 |
| 1.21.11 | 42 of 145 |
| 26.3 | 17 of 25 |

**Up close**, 1.8 can show 141 more blocks, including planks, concrete, bricks and logs, using [pictures on armor stands](#whole-blocks-on-18).

From 1.9, Refract can [draw more blocks over their stand-ins](#displays-over-a-stand-in). These include stairs, slabs, walls, fences and, through 1.19.3, whole blocks.
That brings the totals up close to 874 of 933 on 1.9.4, 805 of 863 on 1.12.2 and 673 of 713 on 1.13.2.
The [block appearance report](../BLOCK_LOOKS.md) lists every block and explains the limits.

## 1. Getting a pack to the player

Refract writes the packets, so it can offer each version its own pack and take the answer out before the server sees
it. The file comes from Calcite, which serves the packs a plugin publishes (`resource_pack_publish`, plugin API 1.8)
on the port the game is played on, under the name `<sha1>.zip`. `resource_pack_url` gives the address for one
player: the host and port their game connected to, or an address under `plugin-resource-pack-url` when the operator has
set that.

Behind Velocity's forwarding Calcite can't know the address. By its code and its own unit test
(`an_address_is_the_operators_or_the_players` in `src/plugin/packs.calx`) it then answers `denied` until
`plugin-resource-pack-url` is set, and Refract offers nothing and says in the log what to set. With it set, every version from 1.13 to 26.3 got its pack in play, and kept it on the next server behind the same proxy ([Behind Velocity](TESTING.md#behind-velocity)).

A server with a pack of its own asks before `login`, which Velocity doesn't hand on to a game up to 1.20.1. Those are asked as soon as they are in the
world (`vouch` in `engine/steps/s777_778/packs.calx`). The plugin knows of a Velocity by the question Calcite asks it at the login.

The other way Calcite has, one pack for every plugin and every client (`assets/` in the bundle), can't be used: a plugin
can't choose by version there, the pack's `pack.mcmeta` lacks what older games need, and it would change the game
for players on 26.4.1, who need nothing.

## 2. Other packs, refusals and failures

A game before 1.20.3 holds **one** server pack. A second one replaces the first. From 1.20.3 each has a
UUID and they stack. So older games get [one pack out of the two](#one-pack-out-of-the-servers-and-ours) when the server or a plugin has one, and
newer ones both. Calcite sends the server's pack before `login` and the one it makes of its plugins' files right after it. A plugin can also
send one at any time.

On 1.20.3 and newer Refract's pack goes out right before the first of the others, or is there already. The one that comes last lies on top (read in the 26.3 jar, `DownloadedPackSource` and
`ServerPackManager`). After a yes to the first the game fetches the other without a question, and after a no it turns it down by itself (the same
jar). When the server takes all packs away, the engine names the server's one by one, so that Refract's stays.

Looks for blocks replace block states on every version, and the packs of 1.20.3 to 1.21.1 also the models of 176 to 255 stand-in items. Such a
pack goes out right before the server's and lies **beneath** it, so nothing the server's owner drew is ever hidden. The game asks once about both. What
that leaves of Refract's looks depends on the server's pack: where its model for paper has numbers from 1 to 50, Refract's 14000123 reaches the 50
there, and a newer item would look like the owner's number 50. So the plugin reads which files the server's pack has:

- An item keeps its usual stand-in if the server's pack has the model of that stand-in, or the newer item's own. Such a model may be written for
  a newer game than the player's. A block keeps it if the server's pack has the block states it is lent, or a model in them. The rule is `Search` in
  `engine/textures/theirs.calx`, which works it out from Refract's own pack, so it needs no table and no look in `tools/textures`.
- The real block that lends a state goes by the same file. Two cobblestone slabs on each other are sent as cobblestone, so that the slabs' own state is free, on 1.13.2 for basalt. If the server's
  pack changes the slabs' file, both stay as they were. Until 22 December the real one went by the file of what it is sent as, and one changed file, such as `note_block.json`, was enough to show
  two cobblestone slabs as basalt there, and some 50 kinds of blocks as others on 1.18.2.
- Refract knows a block by its name in 26.4, and an older game can have another for the file. For 1.8 to 1.12.2 it knows them: `oak_double_slab` for two slabs, `mossy_brick_monster_egg` for
  `infested_mossy_stone_bricks` (`name_before`). A few later ones have changed names too, such as `grass` for `short_grass`. Such a block keeps its usual stand-in if the server's pack changes the
  look of any block that Refract's pack changes too.
- Textures don't count. A newer item with the owner's own texture shows that one.
- The plugin fetches the end of the pack only, 64 KiB with an HTTP range, because a zip has the list of its files there. If the list is longer it fetches that in pieces of
  128 KiB.
  It does so when the first player of such a version is sent that pack, and keeps the answer while the server runs, for the last 64 packs. A look that failed is taken again after a minute.
- An owner's pack can have tens of thousands of files, and a call has 10 ms. So its list is gone through 128 KB a step. A name is looked up in a table of the [recipe](#in-small-steps), and then the recipe says what of
  Refract's stands on the files the two have in common, as much of that a step as there is room for (`engine/textures/looking.calx` and `search.calx`). None of Refract's packs is opened for it, and none has to be there yet. A step that is lost is
  taken again, as [when the packs are made](#how-it-works).
- Every player on an older version asks about it, some more than once, and Calcite gives all those questions of a tick 10 ms together. A question reads and writes only which packs are looked into and who waits,
  under 1 KB. What the steps have found so far, 40 KB at most, is remembered apart. It used to be one, of 187 KB, and on a machine with four processors a few players at once took Refract over its time until Calcite
  switched it off (run 51237414340).
- All versions that share one of Refract's packs share the answer.
- The first chunks wait for it, as for the player's answer, 30 seconds at most. If the list can't be read the player gets the usual stand-ins and the log says why.
- **Every pack is looked into**, the server's own and those of plugins, and a stand-in stays wherever one of them changes a file it needs. If one goes away, the looks it hid come
  back, and Calcite sends the chunks and items once more.
- **A pack that Calcite serves for a plugin** has the address the player joined on, such as `http://play.example.org:25565/<sha1>.zip`. The server itself often can't reach that, for
  example behind a router at home. So Refract asks this machine first, on the same port, and only then that address. Players join on different names, so it knows such a pack by the SHA-1.
- **A pack that comes while the player is in the world** is read first, and until then the looks stay. Then the blocks and items that it changes become stand-ins.
- After a pack that can't be read Refract takes its look back, because that one may change anything.
- **A pack whose format the game can't read takes all others with it.** 1.20.3 to 1.21.8 want a `pack_format` in a pack's `pack.mcmeta`. If one of the server's packs has none, the game
  says "ignoring all" in its log and loads none of them, Refract's neither (seen in Mojang's own 1.20.4 and 1.21.1, run 51206997456). A pack for 1.21.9 and newer only says `min_format` and
  `max_format`, and the one Calcite makes of its plugins' files is such a pack. So those games get a copy of it with a `pack.mcmeta` they can read, made in the same way as
  [one pack out of the two](#one-pack-out-of-the-servers-and-ours) and with nothing else changed. One copy does for all of them. The first player of these versions joins before there is
  one, and sees stand-ins. After a restart it is there from the start.

| Client | The question | A no | A failed download |
|---|---|---|---|
| 1.8 to 1.16.5 | The game's own words, yes or no. The answer is remembered per server | The player stays | The player stays |
| 1.17 to 1.20.2 | Refract's words can be added. A pack can be *required* | Stays, unless required: then the game leaves by itself | Stays, but has to say so: the game asks *Proceed* or *Disconnect* |
| 1.20.3 and newer | As above, one question per pack | As above | Stays, with a word in the corner |

- **Refract's offer never gets anyone kicked.** It is never required, and the server doesn't hear the answer.
- **A download that fails is tried once more**, once a join, and the game doesn't ask again (`Answer` in `engine/steps/s777_778/packs.calx`). Only up to 1.19.4 one that was told its server as it started asks anew, as it has forgotten the yes. A line can break off, and from 1.20.3 on
  the game now and then drops a download by itself: the thread that fetches goes through the game's notices while another one comes, and logs a `ConcurrentModificationException` (*seen* on 1.21.3, runs 52287164771 and 52374057700). That a download failed is such a
  notice, and a second offer right behind it was dropped for that on 1.20.4 (run 52380839803). So from 1.20.3 on it waits about a second. Up to 1.20.2 it goes out at once: from 1.17 on the game says over the whole screen that the pack couldn't be applied, and
  that goes away when it fetches again. Who said no isn't asked again. A server's own pack goes out behind Refract's once more, so that it stays on top. The game has it already, and the server hears nothing of it. Up to 1.20.2 the pack with the newer
  sounds and the textures in one comes once more too, if the game said within ten seconds after the player's yes that it broke off (`SOON`), and then the textures alone. It is many times as large as those, so who waited longer has a line on which it would take as long
  again. And 1.8.9 takes half a pack for a whole one if the sender hangs up politely.
- **From 1.20.3 on a game that can't fetch one pack gives up all others it was offered along with it** and hasn't loaded yet: the game says `FAILED` for the one and `DISCARDED` for the rest. So a player whose download of the sounds broke off had no textures either until they joined
  again, in 0.3.0 and 0.4.0 too (*seen* on 1.20.4 and 1.21.4, run 52408865324). When the textures broke off once the sounds were gone (run 52408840730), and when they did twice, so was the server's own pack (run 52409012484). Now the
  game is offered all it lacks in one go, about a second after it said so, and loads it with one loading screen. What it had fetched comes from its own files. The textures and the sounds have two tries each, the sounds only one if the game took more than ten seconds to say so. What fails after that
  is left out, and the others come without it. The game fetches the packs of one offer in an order of its own: the sounds before the textures.
- **A download that breaks off in the world leaves something over the whole screen**, and only the next download takes it away. From 1.13.2 to 1.16.5 it is how far the download was, which no key closes, and from 1.17 to 1.20.2 the question *Proceed* or
  *Disconnect*. On a server with a pack of its own, a game that can't fetch [the one of both](#one-pack-out-of-the-servers-and-ours) gets the server's own back from its cache, without a download. So the player stood behind it until they joined again, in 0.4.0 too (*seen* on
  1.13.2, 1.14.4, 1.15.2 and 1.16.5, run 52385990138, and not on 1.8.9 and 1.12.2). Refract closes it now, as a server closes a window (`uncover` in `engine/steps/s777_778/packs.calx`). From 1.19.4 on the game
  first puts away the packs it had and then asks, up to four seconds after it said that the download failed, so from 1.17 on the question is closed once more when the server's own pack is loaded, and a second after that. Until then it stood there for seven seconds on one of GitHub's machines (1.20.2, run 52394172671). Nothing is left there at the join, as the first `position` closes everything up to 1.16.5.
- **A game up to 1.12.2 reads nothing while it loads a pack.** Its main thread loads it as one of its tasks and holds the lock of their list until it is done, and the thread that reads the
  connection needs that lock for nearly every packet (*read in the jars* of 1.8, 1.8.9, 1.9, 1.9.4, 1.11.2, 1.12 and 1.12.2, and *seen* in Mojang's own 1.9.2, 1.11 and 1.12.2, whose network thread was blocked in every
  thread dump until the pack was loaded, run 52264278827). The server asks every 15 seconds whether the player is there and removes one who hasn't answered when it is time to ask again. So a slow computer was thrown out for the pack: 1.11 on
  a machine of GitHub's that needed over 20 seconds (run 52255659682). Now Refract gives the server its answer from the player's yes until 30 seconds after the game says that it has the pack
  (`engine/steps/s340_393/standstill.calx`). A game that fetches the pack for the first time says so when the download is done, which is when it begins to load it. **More than 30 seconds are still too many:**
  Calcite also lets go whoever it has read nothing from for that long, whatever a plugin answers (`READ_TIMEOUT_NS` in its `src/server/network.calx`, 1.0.0 to 1.0.2 and the newest). So a game has 30 seconds, where it had 15 to 30
  by when the last question came. The server's own pack comes before the player is in, so there the first question that goes unanswered comes 15 seconds into the load, and it was 30 before. A player whose connection is gone without a word
  is let go after those 30 seconds (`textures.js --standstill`, on Calcite 1.0.2). A Velocity in front, which lets these versions in only if it forwards nothing, has the same 30 seconds of its own: `read-timeout` under `[advanced]` in its `velocity.toml`, 30000 as it comes.
  An owner who has set it lower loses players whose game loads for longer than that, and a higher one changes nothing, as Calcite waits no longer ([tried](TESTING.md#drag-and-drop-and-the-resource-packs)). From 1.13 on the list has no lock, and the game answers while it loads.
- **Up to 1.11.2 a game that loads for more than 30 seconds leaves by itself.** The thread that reads closes the connection when more than 30 seconds have passed since it began to read, and it looks as soon as it is free again (Netty 4.0, *read in*
  Mojang's list of libraries for each version. 1.12 comes with 4.1.9, whose clock starts when a read has ended). So the player was told "Timed out" the moment the pack was loaded, though the server would have waited: 1.8.9 after 40 seconds (run 53048155637)
  and 1.11.2 after 64 (run 53049480097). Now Refract keeps back what the server sends from the game's word that it has the pack (`engine/long_load.calx`), all but the server's question whether it is there. It asks the game something that only its main thread
  answers, and goes on with the answer, or after 90 seconds. Behind that question goes more than one read has room for. Then the thread reads once more before it looks at its clock, and the clock starts anew.
  - *The question comes before the game begins to load:* nothing stops the thread, and it answers the server all the while. So 1.11.2 stayed that loaded for 73 seconds, on a Calcite that waits for 30 (run 53052555191).
  - *It comes later,* as on a slow line, and often with the server's own pack, which the game has before its `login`: the thread stops, and the server hears nothing until the pack is loaded. 1.8.9 was let go for that after 30 seconds in the same run.
    With a Calcite that waits for 120 ([#2715](https://github.com/ellipog/calcite/pull/2715)) 1.8.9 and 1.11.2 stayed after 53 and 57 seconds of silence (run 53052548968), and with 100 ms each way 1.8.9, 1.9.4 and 1.11.2 after 54 to 55 (run 53052551901).
  - *After a pack that comes in the world the player gets all chunks once more*, with the new look. The server is asked for them only when the game goes on. Before, they were kept back with the rest, and in a natural world they alone were more than the 4 MiB
    that are kept for one player. Then everything went to the game that stood still. Eight of twenty bots met that, and none since ([`long-load.js`](TESTING.md#newer-textures)).
  - A pack that comes in the world on a slow line isn't covered: what is on its way when the game says its word can stop the thread before the question is there.
- **It can cost the server's own pack later.** Up to 1.16.5 a remembered no is given to every later pack of
  that server without asking. With `require-resource-pack=true` Calcite then removes the player. This
  can only happen if the operator adds a pack after players have said no to Refract's.
- **1.8.7, 1.8.8 and 1.8.9 crash on their first pack.** Before it downloads, the game tidies
  `server-resource-packs`. If the folder isn't there it stops with `Parameter 'directory' is not a directory`.
  Seen in a real 1.8.9, with a crash report. By its code it does so on every try until the folder exists.
  1.8 to 1.8.6 don't tidy, and from 1.9 the game catches the error. The folder comes with the first pack
  downloaded into that game folder, also by another version up to 1.20.2. All of 1.8 speaks one protocol, so
  the server can't tell these three from the rest, nor whether a player has the folder. Any server with a
  pack has the same problem.

## 3. What can be told apart

A resource pack gives a look to a *block state*. A stand-in can only look different from the real thing if it
is sent as a state the real thing never uses. So the engine needs *carriers*: two states of the client
that look and act the same. Real blocks go out as the one, the stand-in as the other, and the pack restyles
that other. An oak sapling, for example, has a hidden growth stage that nobody can see.

**[BLOCK_LOOKS](../BLOCK_LOOKS.md) has the counts and the lists**, written by the tool that makes the packs: for each version what every missing block
gets, and if nothing, why; and what each kind of carrier gives.

### Which states are carriers

`tools/textures/carriers.js` has a short list of properties, by the class of the block, that change nothing a player notices, each read in the game's own code. The
tool then goes by the game, not by the list: two states are carriers only if the client's own files draw them the same, model for model, and
the client itself (`facts/BlockFacts.java`, which starts its registries) says that they are the same to bump into, aim at and dig, sound the same, and take and give as much
light. What the code was read for besides is what the client does by itself:

| | What it means for a carrier |
|---|---|
| **A click** on a note block, dispenser, dropper, crafter, hopper, lectern or daylight detector is the client's own | It sends the click for the main hand and does nothing more: nobody could eat, draw a bow, throw a pearl or put a torch down with the other hand there. From 1.9 on [`taken.calx`](../../engine/taken.calx) goes on with the click when the server has answered, so all of that works a moment late. On 1.8 it doesn't work. A block costs more on such a carrier, and those that players build with belong on others |
| **Doors, trapdoors and gates open** before the server has answered | They carry only doors, trapdoors and gates, where that is right. No hand opens a trapdoor of iron, so an open one also carries what juts out from a wall |
| **A change beside it**, up to 1.18.2: a note block takes its instrument from the block below, a tripwire ties itself to the next, vines and kelp grow a body, a sapling on stone is gone. The client does so when the player digs or builds, and keeps it | [`turning.calx`](../../engine/steps/s777_778/turning.calx) keeps in mind where the client has such blocks, from the chunks and changes it was sent. Once the server has done the action, the client is told those around again (`Look.done`). The same goes for what it puts somewhere without saying so, as soon as the server tells of that place (`Look.stirs_at`): a door's other half, all that a piston moves, the place a block begins to fall from, water and lily pads out of the player's hand, a bed somebody gets up from and redstone ore somebody steps on. Without that, logs and sculk over a piston became note blocks (*seen* in 1.14.4 and 1.18.2). One that changes changes the next: a note block on another gets the bass, and a tripwire ties itself to the one that has just tied itself to a third. So it goes on up a wall and over a meadow, up to 256 blocks (`changes`). What only the server changes, such as another player's block, water that spreads, a tree or what an explosion takes, leaves the blocks beside it alone in those games. A block the player has done something to since comes when the server is through with that, as they may have dug it. What a piston pushes or pulls isn't told again while it is on its way, or it would be back in its old place in the middle of that (`Look.ahead`). Those in the chunk section the server tells of go along in its own packet, as a packet costs more than a block in it. Of a chunk with more than 4,096 such note blocks only the lowest 4,096 are known, and the same goes for its others. For one round trip such a block can look wrong. Those that players meet most sit on the notes of the harp, which digging below doesn't change |
| **A dig**: from 1.19 on the client puts back what the server didn't grant, and says only once that it hit a block that breaks at a touch | The engine tells the server that such a dig is done, and the server goes on until its own time is up. Until then the block comes back, and a player who holds the button digs it with cracks from the second try on. None goes there that would come back for over a second by hand or with a tool meant for it. With another tool it may: a crafter on a note block, hit with the best axe |
| **Which tool digs it**: from 1.17 on the server's tags say so, not the client's own | The rules go by 26.4's tags there. To 1.19.4 by itself a cherry log is no block an axe is for |
| **What stands beside it**: a side that a carrier covers isn't drawn | The look has to cover it too, or there is a hole in the world |
| **How it is drawn**: with holes, without, or see-through, fixed for each block | A look with holes goes on a carrier drawn without in *pieces*: its faces cut along the holes in the picture. That also helps on tripwire up to 1.16.5, where the see-through dots of one face hide the faces behind |
| **Its color**: leaves, plants and a few more are colored by the biome | A look without that color loses the mark in the model that asks for it. One with it, on a carrier without, has its picture painted in the color of a forest |

Two slabs on each other are drawn as the whole block of their material. Where that one has a carrier, they go on the same (`doubled` in `tools/textures/match.js`), which
takes no state from anyone. One slab alone stays a stand-in, so such a slab isn't counted among the blocks that are shown.

What a real block loses by lending states: a note block's particle keeps its color, but up to 1.18.2 nothing else says what its instrument is. Leaves, honey,
signals and ages show nowhere. Carrots, potatoes and nether wart look the same at two to three ages in a row, so all but one of those can be lent, which is only done up to 1.19.3. The outline of a young crop is a little lower or higher
than the picture then, as the game has it at the age it is sent as.

**Fire carries only fire.** A fire counts up to its end without showing it, so fire on the ground has 15 states to spare up to 26.3. Soul fire has one of them on 1.13 to 1.15.2, and is blue there. It gives fire's light,
15 and not 10, as its stand-in always did. Nothing else goes there, because the game has it crackle, smoke and glow.

### Which look goes where

A block gets its look only if all its states can have one, and if on no point it is worse than its stand-in of today in what a player bumps into, swims in, climbs, slides on or sees by.
**A click has to land on it.** The game goes by the carrier's outline, so where that is somewhere else than the picture, a click goes past the block and digs what is behind it.
`missed` in `facts.js` looks at both outlines from 64 places around the block and counts how often a player who aims at the one misses the other. A carrier that is
missed more than half the time is refused, also where the stand-in is further off: that one looks like what it is. Up to 0.2.0 this wasn't asked: leaf litter and torchflower crops went as a mangrove propagule that
hangs from above on 1.19 to 1.19.3, buds and ice crystals on a wall as a plate on the floor and spore blossoms as tripwire on 1.14 to 1.16.5, and resin clumps as tripwire on 1.19 to 1.21.3.

Of the carriers that pass, the tool takes the one that costs least (`match.js`): digging time and sound first, then what a click does, then what is aimed at. While the player digs, the engine gives the client the server's
speed for the block (`engine/dig_speed.calx`, which goes by the carrier once the client has the pack). So a carrier that by itself takes over three seconds
and four times as long to dig as the real block is not refused, but it goes last, to blocks nothing else can show. On 1.21 and 1.21.1 that is the stripped wood of
pale oak and poplar, and on 1.19.4 a stripped pale oak log. On the others nothing is left for it to do.

**What players build with gets the states that leave a click alone** (`freed` in `match.js`, `worth` in `wanted.js`). An older game takes each click on a note block, a dispenser or a dropper for itself. The engine goes on with it when the server has answered ([`taken.calx`](../../engine/taken.calx)), so with a
torch or a pearl in the hand a player waits that long. Few other whole blocks have a state to lend: two slabs on each other, and from 1.15 on a beehive and a bee nest. From 1.13 to 1.20.2 there are more newer blocks than those. So once each block has its state, two of them change places if that is better for both together.
How much one counts goes by what players click on with something in their hands: planks and what needs a brush first, then logs, deepslate, tuff, blackstone, mud bricks and copper, then what is stripped, ores, copper that has turned and basalt, then the rest. Bulbs, a creaking heart and what no player has come last.
What a block sounds like counts for more than the click, as every step and every hit is heard: nothing of stone goes on a beehive to be free of it.

**What is as low as a bed lies on a daylight detector** (`lies` in `match.js`), from 1.13 on, though a carpet or a trapdoor may cost less. A click on one asks the server, as a click on a bed does, where a trapdoor would open in the player's
own game first. A detector is six pixels high, and a straw bed four and five.

**The pillow somebody sleeps on isn't redrawn** (`sleptOn` in `wanted.js`). A game lays a sleeper, and turns their eyes, the way the block under them faces, and asks only a bed for that. So that half stays the yellow bed it is without the pack.

**What would act otherwise on a carrier gets a display instead**, from 1.19.4 on, if what lies under that acts just as the block does and is hidden by it (`betterUnder` in `coats.js`). A poplar button is an oak button to who
aims at it now, and was a gold plate, a sapling or sugar cane. So it is with the pressure plates of pale oak and poplar, the golden dandelion, and on 1.21.9 to 26.2 a potted one and a potted poplar sapling. A display costs a game
little and is there as far as one sees. On 1.9 to 1.19.3 those blocks stay on their carriers: an armor stand costs more, and they reach 64 blocks at most.
Two of them have a stand as well, for who is within 8 blocks: a golden dandelion over a real dandelion, and a heavy core over a skull on 1.18 to 1.19.3 (`few` in `version.js`). From 1.14 to 1.16.5 the flower has a model of its own, or it would be a quarter darker there than as a block
(*measured*, runs 52979632487 and 52981677711), and would change its light 8 blocks away ([how](#bright-flower)). They are only where players put them, so there are never many. They get a stand after all others (`Kind.last` in `laid.calx`),
as they have a look without it too.

**A crop that lends an age** is aimed at like a younger one from then on. From 1.14 on that counts too (`KEEPS` in `match.js`), so carrots, potatoes and nether wart keep their ages, and what lay on them lies on a tripwire, kelp or a sapling.
At the end others move one after the other to make room for that (`kept`): what is flat, as leaf litter or frogspawn, goes on a weighted plate, which nothing else fits, and what is higher on the wire it had. A block that finds room only by keeping an age is left out again (`remembered`), as the amethyst cluster is on 1.16 to 1.16.5.
**Those five games had a few thin states too few, until redstone gave eight.** From 1.16 on a wire that is tied on one side runs to the other side as well (`RedStoneWireBlock.getConnectionState`, *read in the 1.16.1 and 1.16.5 jars*), so no player ever has one that is tied on one side
only, flat or up the wall. Without a signal it doesn't spark, and a click changes only a dot and a cross. The game puts such a wire right when a block beside it changes, so the server says again what is there, as for a sapling (`never` in `carriers.js`). A command can make one, and it goes as the whole line then.
Lichen and sculk veins on no side at all, which only a command makes too, are drawn as on all sides by the game, so with few states they go as those on one (`fewer.js`).

On 1.9 to 1.13.2 `chooseBlocks` keeps the ages before it sets aside blocks for stands. Some plants then need a stand of their own.
In the 1.13, 1.13.1 and 1.13.2 client jars the wire (`bie`, `bim`, `bin`) checks for an entity or shears only on the server. The game itself can change its connections.
Sugar cane (`bhw`, `bie`, `bif`) can vanish when the player puts down a block next to it away from water. The server sends both kinds again as it does for saplings.
Up to 1.12.2 the world checks for a change next door only on the server. In the client jars, follow the method that takes a position, a state and flags in `aht` on 1.9 and `amu` on 1.12.2.

**What takes a moment to dig** goes on what breaks at a touch only if there is nothing else, from 1.19 on. Such a block is gone at the first click, and stays gone if the server is through with it within half a second. So a block of pale moss is leaves
there and no longer TNT. A block of resin, which breaks at a touch itself, is a mushroom block there, as TNT is gone at a flint and steel (`strays`, below).

The order is a rule too (`wanted.js`): first what the ground is made of, then what stands on it or lies in it, both by the newest game's own files for making worlds,
then what is crafted, then the rest. Within each, the more of those files name a block for each state it takes, the earlier it comes: a crystal that needs twelve states waits for twelve plants
that need one.

**The shelf mushroom comes last of all**, whatever those files say of it: six poplar trees name it and all of them are in one forest, and it takes eight states. It gets what is left over when everything else has been
served. **From 1.19.3 to 26.2 that is an iron trapdoor**, open and held by a signal: a plate on the same wall, 3 pixels thick, that one bumps into and no hand shuts (`juts` in `match.js`). A click finds it more often than any
other, and only what sticks out farther is still walked through. An iron trapdoor takes time to dig and the mushroom none, so the server is through at the first hit and the game is told that it broke (`ends` in `dig_speed.calx`, by what `obstacles.calx` remembers of where they are).
Up to 1.20.2 a trapdoor of oxidized copper went as one of iron. It is one of warped wood now, which leaves the iron ones to the mushroom and opens as soon as it is clicked (`hung`). On 1.13 to 1.13.2 the mushroom has states of a tripwire.
**On 1.17 to 1.19.2 a young one lies on a lightning rod that was just struck** (`onRods` in `match.js`). A mushroom has eight looks and only four such rods are dry, so a grown one has a tripwire, and for who is near the rod of the young one under it, which it hides. A real rod that is struck looks like one that wasn't.
**On 1.14 to 1.16.5 there aren't eight left**, so there an armor stand shows it, over [a sapling nobody sees](#something-else-under-a-coat).

**A grown one is the head of a player on the wall from 1.21.9 to 26.2** (`closer` in `match.js`, `heads.calx`). A head is 8 pixels wide, high and thick, and the mushroom's cap 14 wide and 10 thick, so one stops at it, stands on it and hits it far closer to where it is
than with a plate of 3 pixels: 16 % of the clicks at one go past, where 31 % did. Those games draw a head's block out of the pack and its face over that. From 1.21.9 on a head can name a picture of a pack as its face (`profile.texture`, `PlayerSkin.Patch` in the 1.21.9 jar),
so this one wears a clear one, `refract:clear`, and the block has the mushroom's shape. A head looks the same with a signal and without. So the mushroom has the four with one, and every real head goes without. The item of a head says so too, or one that is put
down beside redstone would be a mushroom until the server has answered.
  - The face is no part of the block's state. So it goes with every state and every chunk, and the game takes both as one (`Ctx.as_one`, a bundle). When a creative player digs one and the server doesn't let them, the game puts the state back by itself but not the face, so the face goes again then.
  - A block display draws a head's face whatever the pack says, so a mushroom in one is still the trapdoor, which has kept its picture (`besides`).
  - A young one is 2 pixels high and stays a trapdoor. Its four states with a signal are taken, and without one every real head would look like it. Painted on the face itself it can't look right either: its cap is 10 pixels wide and 9 to 11 up, and the larger box of a face is 8.5 wide and goes from 3.75 to 12.25.
  - Without the pack, before it is loaded and after a no, both are what they were.
  - The game draws each head by itself, also a clear one. On a machine that draws on its processor, 20 in view cost 0 to 3 % of the pictures a second, 60 cost 3 to 6 % and 200 cost 13 to 15 %. With the trapdoor 200 cost 0 to 4 % (*measured*, 1.21.9 and 26.2, runs 53029822202, 53047614485 and 53047617503 against 53029825665, 53047611331 and 53047620935).

**An icicle goes on a lightning rod** from 1.21.9 on, its thicker parts on a cactus and the root of a wet one on wet leaves. No older block has its body: a rod is up to a quarter of a block thinner on each side. The rod stands
in the middle of the icicle and is as high, so the server is told that the player is beside it or on top of it, as with a carpet below. Its stand-in, dripstone, is moved a little by where it is, and an icicle isn't.
The rule is for posts alone (`posts` in `match.js`): room on each side, at most 4.5 pixels thinner and two thicker there, and at most one lower.
From 1.17 to 1.21.8 there is no rod with wax to lend, so displays or armor stands show the icicle, over a rod that hangs down and was just struck (`struckRod` in `under.js`). A real one of those is shown as one that wasn't, so it hangs there without the white it is drawn in for eight ticks.
The thick parts have a cactus, a chorus flower or leaves under them. What flies off an icicle is ice there too, so where such a block is lent to others it gets one of its own (`freezing`).

**The middle and the thin piece of an icicle lie on plants of chorus** (`lentStumps` in `under.js`) from 1.17 to 1.21.8. One with an arm up and no other is as thick as the middle piece, 10 pixels, and only its lowest 3 pixels are open, so 5 % of what is aimed at one
goes past. It was the lightning rod up to 1.21.4, where 41 % went past, and a cactus from 1.21.5 on, which is two pixels thicker on each side. One with no arm at all is under the thin piece: 10 % go past, where 31 % did. The tip stays on its rod: no click goes past the plant, but it is two pixels thicker on each side.
The game makes neither, and `/setblock` and `/fill` look at the blocks around and don't either (`ChorusPlantBlock.canSurvive`, `updateShape` and `getStateWithConnections`, *read in the 26.4.1 jar*). But a plugin that sets the block as it comes leaves one with no arm, and one with an
arm up at the foot of a column (*seen* on Calcite, scene `plain-chorus.json`, run 53020371788). So a real one keeps its value near the player and has a coat of its own. Its body and outline are its own. When somebody digs it, it is gone from sight about as late as the server's answer, and the crumbs are those of the icicle, as a state has one picture for them.
To the game the icicle is a plant too. So one that a player puts down right beside it, which only works in creative mode, has an arm to it until the server has answered (*seen*, run 53024542882).
From 1.21.9 on the game draws icicles in the chunk, where one state has one picture. A real plant would have to go as another there, so the icicle lies on rods and a cactus as before.

**Two more that look free and are not.** A pale moss carpet that is only sides is broken after three ticks by hand, where a dry bush, eyeblossoms and resin on a wall break at the first hit, and the game itself makes it air as soon as something beside it changes (`MossyCarpetBlock.updateShape`).
Redstone dust to one side only is worked out anew by the game when the block above it changes (`RedStoneWireBlock.updateShape`, both *read in the jars*). So neither is lent.

**What is dark doesn't go on what shines.** The game works out light by itself when a block changes, so two potted plants on copper lanterns lit up the room they were put in.

From 1.14 on there are three rules more:

- **A block moves over for another.** When there is nothing left that a block can go on, the tool looks whether one that already has a carrier would do as well, or nearly, on another kind,
  and moves it there (`squeezed` in `match.js`). It never takes a look away from a block that came earlier.
- **Moss, lichen and veins may show on fewer sides** (`fewer.js`). A glow lichen has 64 looks, one for each set of sides it is on. Where there is no room for all, it goes with two sides or one, and what is
  left over in the end is given back to those that began with fewer. The side that shows is always one it is on, and BLOCK_LOOKS says for each version which blocks this is about.
  From 1.19.4 on, who is within 16 blocks sees all of the sides: those of pale moss and resin are on a display there, in front of the one or two that the block shows by itself (`closeUp` in `coats.js`).
- **Flat pale moss and a single wildflower are the game's own block for who is near**, from 1.19.4 on. They are lent sugar canes and tripwires, which have another frame and no body. Within 16 blocks the client gets a green moss carpet or a pink petal
  instead, with a display over it that hides it (`twin` of `beneath` in `under.js`). So the frame and the body are right, and it breaks as fast as it should, but its crumbs are green or pink. Only what acts just as the block is taken, and only if hardly a dot of it shows
  (`SHOWS` in `under.js`). Pink petals show between two to four wildflowers, where a third to a half of their dots could be seen, so those stay tripwires. Up to 1.20.1 petals have one frame for all, as large as the block, and there it is three and four wildflowers that lie over one petal.
  Pale moss with one low side has no block of its form there. It gets the carpet too, as one can stand on that and it takes a moment to dig, and a sugar cane is neither. A click on the side goes past it, which is 39 % of the clicks on the block. With a tall side or more of them that is over half, so those stay sugar canes.
- <a id="at-hand"></a>**Up to 1.19.3 that takes an armor stand for each**, so only what is within 8 blocks has it: golden dandelions, heavy cores, flat pale moss, and moss carpets up to 1.16.5 (`Kind.last` in `engine/steps/s777_778/laid.calx`). The carpet under the moss is light gray there, which shows least, and green under a moss carpet.
  A cave can have a whole floor of those. So there are no more than 48, and they are the ones nearest to the line the player looks along (`AT_HAND`). Who turns so far that they look at another block is given others, and one that has its stand keeps it until another is a block and a half nearer. On a machine without a graphics card
  a floor of moss carpets with 48 took 0.6 ms more of a picture than with none on 1.19.3, 1.0 on 1.17.1, 1.4 on 1.18.2 and 2.5 on 1.14.4, and with 32 or 64 about the same, as those next to the player fill the screen (run 53050148481, 16 pictures of each). A carpet farther along than those is aimed at and clicked as what it is lent, and only a floor that somebody laid has so many.
  Until those are there the player aims at what the carpet is lent, and after a quick turn at 250 ms that is half a second. A sugar cane had a frame there as high as the block (*seen* in 1.19.3). So flat moss goes on a pressure plate with something on it, which is half a pixel high and has no body either, or on 1.16 to 1.16.5 on a wire that is tied on one side (`atHand` in `match.js`).
  A game draws a changed block a picture or more later, so a stand stays over it for five ticks more (`STAYS`). Without that the light gray carpet blinked at each turn of the head (*seen* in 1.19.3). And from 1.17 to 1.19.3 the pack has what is near by drawn with the light of a block (`BESIDE` in `shaders.js`):
  what is worn is brighter there than the block it lies over, by 12 % by day on 1.17.1 and 5 % on 1.19.3 (*measured*).
- **A block no higher than a carpet may go on something without a body.** The player's game then has them stand a pixel lower than the server does, and the engine tells the server the height it expects
  (`engine/gen/obstacles.calx`).

### Displays over a stand-in

From 1.19.4 on a game has items on display, and a display can lie over a block. So a block that no state is left for keeps its stand-in, and Refract lays its *coat* over that:
displays of items that draw the newer block (`tools/textures/coats.js`, `engine/steps/s777_778/laid.calx`). On 1.9 to 1.19.3 each display is an armor stand that nobody sees or can touch, with the
item on its head (`engine/steps/s777_778/coats.calx`). Nothing can touch a display. What the player bumps into, aims at, clicks and digs is
the stand-in under it, and light falls on both alike.

An item says by a number which coat it is. The games before 1.14 have no such number, but they do pick a tool's or a piece of armor's model by how
worn it is, and an unbreakable one can be worn as much as we like without anybody seeing it. That is how newer items get their look there already
([How it works](#how-it-works)), and the coats take the wear those leave over: 8,142 models on 34 items on 1.12.2. Helmets stay out of it, as a stand
would put them on, and so do the two swords whose wear is full.

| | What Refract does about it |
|---|---|
| **The stand-in may not stick out.** A display can't hide what is beside it | Only a block that covers its stand-in gets one: stairs on stairs, a wall on a wall, a lantern on a torch. `coats.js` compares them dot for dot, in every state. From 1.9 on the rest [get something else under them](#something-else-under-a-coat) |
| **What has holes** lets the stand-in through | Up to a third of the stand-in's dots may show that way: a little oak in the windows of a cherry door, the leaves of an oak behind those of an azalea. Not so where the colors have nothing in common: a pale oak sapling was gray with green in it (*seen* in 1.9.4 and 1.12.2, run 51660945701), and has a sapling that isn't drawn under it now. An ice crystal had the pink tips of an amethyst cluster (*seen* on 1.19.4 to 26.3, run 52186818420), and lies over [a large bud](#something-else-under-a-coat). That is nearer to the block than a door of the wrong wood. The same lets a torch's flame show on top of a lantern up to 1.13.2, and an end rod's foot under a lightning rod up to 1.16.5. Fire gets none, as its holes move and are never those of the old fire. A campfire's are, picture by picture |
| **A stand-in that lies another way** in some states, as a button on the floor does up to 1.12.2 | They get something else under them. Where nothing fits those states go without, if they are at most half of them. BLOCK_LOOKS names the blocks, and they don't count as shown |
| **A stand-in that the game moves.** Flowers and grass are drawn up to a quarter of a block off their place, by where in the world it is (`moved` in the facts), and a coat stands still | No coat over those, or the poppy stands beside the eyeblossom that goes as it. But where the block itself is put as far off as its stand-in, the display or the armor stand is too: a sulfur spike over dripstone, up to an eighth of a block (`leans` in `facts.js`, `lean` in `obstacles.calx`). From 1.9 on they get something else under them too. Up to 1.19.3 a flower leans over that as 26.4.1 puts it, also where a real one hides below it: a torchflower had some green and red dots of the tulip in its holes on 1.12.2 (*seen*, run 52274084606) |
| **Two faces in one place flicker** | A coat is a five-thousandth of a block larger on each side, which is too little to hide the frame around the block or the cracks in it. Beyond the player's reach a game can't tell so little apart, and the whole coat moves toward the player, by a table of distances: a two-hundredth of a block for one 34 blocks away, and a quarter of one 256 blocks away. One that is there stays as it is while that is enough and at most two distances too much, so a player who runs past doesn't move it at each of them |
| <a id="no-glint"></a>**An item that goes as one that always shines**, as a wind charge goes as a bottle o' enchanting up to 1.20.4, whose stacks can't say that they don't | The game draws the shine as a second pass, and only where it is exactly as far away as the item. From 1.17 on a pack can have shaders of its own. So the picture of the charge has a mark, a strength of 253 of 255 where it has dots and a hidden color where it has none, and the pack's shader draws what has that mark nearer by four millionths (`MATTE` in `shaders.js`, `marked` in `files.js`). No shine fits there, and everything else shines as before |
| **A display is as bright as the place it is in.** The lower side of stairs fills its block's, so it's dark on one side and light on the other | A side that fills the block's is a model of its own, shown from the place beside it, and only while the player can come to see that side |
| **A face of an item has the light of where it looks**, and the game draws the crossed planes of a flower or a crystal as bright as what looks up. On a display a crystal of ice was gray, and one of its planes darker still | From 1.19.4 on such planes lie almost flat in their model, so that a game takes them for faces that look up. The display draws the model 2,048 times as high and turns it, by 45 degrees for a cross (`laidDown` in `coats.js`, `TURNS` in `shown.js` and `coats.calx`). They lean by a sixtieth of a pixel. With 8,192 times it was less, but a game counts too coarsely for that, and three times as many dots of the bud showed through a crystal on a wall. It is one display, as before, with no more faces, for what stands or hangs: ice crystals, golden dandelions, sulfur spikes, newer plants in a pot, whose pot is the one their stand-in has (`sharesPot`), and up to 1.21.8 a chain of copper and its torch, on a wall too. Of a crystal on a wall and a chain that lies one plane looks down whichever way the display is turned, so each plane has a display of its own (`stretched`). A lantern of copper is a model as any other, and its ring a second one that is stretched (`bright`). [What that costs](#what-lights-cost) |
| **Each display is an entity**, and a city of them is slow | At most 1,024 are out, for the nearest blocks: displays up to 256 blocks away, which is all most players see (`HORIZON` in `laid.calx`), and armor stands up to 64, or 32 up to 1.12.2 (`FARTHER` and `FAR`, [why](#what-stands-far-off-cost)). That is a house, not a city. On a machine without a graphics card, where all pictures are made by the processor, 512 took 1 to 3 ms of each picture and 1,024 about 5 (run 51194894196: 1.16.5, 1.21.1 and 26.3). A block takes one to five: a fence or bars one for all their parts, because there are only sixteen ways for them to look, and a wall one for two arms across from each other. The nearest are chosen anew each time the player has gone a block, among blocks that were gathered up to four blocks before, or twelve where all there are get some (`Around`). In a dense town 11 displays come, 11 go and 30 are moved for each tick of a sprint, and 8, 8 and 14 armor stands. That takes a server up to 0.09 ms of each tick for each player who runs there, most on 1.21.11 and 1.19.4, measured with twenty of them on GitHub's machines (runs 51318954972, 51324355416, 51324549928 and 51330820278). A limit of 512 saved 0.03 of it at most, so the default is 1,024 for all. To look 256 blocks around in place of 32 took a server 0.018 ms more of a tick for each of twenty who ran through that town on six versions from 1.19.4 to 26.3, 3.41 ms in all where it was 3.06, and no call took longer than 2.6 ms (run 52187197675, each build twice). They go past the steps between (`engine/alike.calx`), or it would take a millisecond of each tick for one player on 1.19.4. An armor stand costs a game several times as much, so there are 512 at most: see the runs below. Before 1.14 they cost a server too: with twenty players who did nothing but run through a town, whose chunks came anew two or three times a minute, 512 took 0.067 to 0.083 ms of each tick for each of them on 1.12.2, 0.097 on 1.9.4 and 0.019 on 1.13.2 (24 December 2026, with and without them in turn on the same machine, run 51576231238, no call over its budget). The day before 1.12.2 paid 0.167. 256 saved an eighth of it on 1.12.2 and 1.9.4 (run 51329764556), and with those the walls of a house are stand-ins from inside (below). That is why there are 512 here too. `newer_textures_displays` in the settings allows fewer, half as many stands as displays, and with 0 none: then nothing is remembered of these blocks either |
| **An armor stand** is a block and a half under what it wears, and draws it at 0.4375 of its size. From 1.16 on it is as bright as the brightest place it reaches into, and a stand is two blocks high | The model says for a head how large it is and where, so the stand is in the display's own place. It is a small one, which is just under a block high |
| **An armor stand like ours is drawn only while the block around its feet is in the picture**, from half a block below them to half a block above. With its feet on the floor of its place it was gone as soon as the lower half of that was under the edge, and who looked up at a wall saw a strip of stand-ins there | Its feet are in the middle of the place, and the model on its head is that much lower (`feet` in `coats.calx` and `coats.js`). Not from 1.16 on, where it would be as bright as the place above. Nor for a side seen from below up to 1.13.2: until its first tick a stand there is as bright as at its full height, which would be inside the block |
| **A new armor stand faces south until its game's first tick with it**, up to 1.13.2, whatever the server says | They all face south, and the model on the head is turned by half |
| **A spectator sees an armor stand nobody else can see**, as a ghost | The pack has the game's picture of an armor stand with dots of a ninth of their strength (`clearGhosts` in `files.js`). A game draws every dot of a stand that can be seen as long as it has a tenth, so those look as ever, and a ghost has 0.15 of that: up to 1.14.4 a breath of gray against the sky (1.6 %). 1.15 and newer draw whatever has more than one of 255, and what they draw of a ghost hides the coat behind it, so holes in the shape of armor stands showed the stand-in (1.15.2 to 1.19.3, run 51573282376). Up to 1.16.5 the dots have a fiftieth of their strength, which leaves nothing of a ghost. From 1.17 to 1.19.3 the game looks at the picture before it makes the ghost faint, so no picture tells it from a real stand. But there a pack may say how a dot is drawn, and ours has its own `rendertype_entity_translucent.fsh`, which leaves out what is fainter than a fiftieth (`shaders.js`). A player or a mob nobody can see has 0.15 and stays a ghost. The picture is today's, which Mojang painted anew in 1.14, so up to 1.13.2 armor stands look like today's. Around a real one that glows, the line is dark up to 1.16.5, because its color goes by how strong the dots are. Where the server's own pack has that picture a spectator gets stand-ins |
| **An armor stand on 1.14.4** stays where it is when a teleport moves it by less than a thirty-second of a block (`ClientPacketListener`, jar), so coats some way off flickered | It is moved by steps of 1/4096 block, which every version takes. The distances a coat is moved by are whole ones of those |
| **A display that goes and one that comes aren't exchanged in one picture.** Up to 1.13.2 a game draws what was removed until its next tick. So a crafter that began to craft showed both looks for one to three pictures | A block that changes keeps its displays: each shows another model, and only what nothing is shown from any more goes. They are matched by the place they are shown from (`kept` in `laid.calx`), because a door that opens has a side less. Up to 1.13.2 a stand takes its hat off before it goes. A block has sixteen IDs of its own for that |
| **Up to 1.16.1** Refract sets every marker stand on fire, unseen, because the heads and blocks servers build things of were black there ([s736_751](../steps/notes/s736_751.md)). A stand on fire is as bright by night as by day | Not those that wear a coat. Each is in the place whose light it has to have |
| **Whole blocks** let no light in, so a display in one is black | Each of the six sides is a model shown from the place beside it, and up to 1.19.3 so is each book in a chiseled bookshelf. Up to 1.12.2, where states are few, that is most whole blocks. From 1.13 on nearly all have a state, but for those that shine, such as copper bulbs and froglights, for which no state gives light, and two slabs on each other. From 1.19.4 on only the bulbs are left, up to 1.20.2, and two slabs of polished calcite. Two of any other kind are the whole block of their material there (`right` in `coats.js`). A lamp lies under a bulb, and when it goes on or off its displays stay and get another item |
| **What one sees through** is darker with a second pane on it, so a whole block of that kind has no coat | Brittle ice is ice with cracks in it, dot for dot. So the cracks alone lie over the ice it goes as (`cracks` in `coats.js`), and none on a side that meets other ice, where the game draws no side (`meets` in `laid.calx`). Beside ice that was there before, those of the side between them show until the chunk comes anew |
| **What lies in the ground** can't be seen, and an ore behind stone would take a display from a wall in the sun | A side against a solid block gets none (`engine/gen/solid.calx`), and a block that is buried has none at all. What lies in the next section or chunk isn't known when a chunk arrives, so a side there counts as seen until that block changes |
| **Walls up to 1.12.2** have a post wherever something lies on them, because those games look for themselves. In 26.4 a straight wall has high sides there and no post | A wall with a high side wears the coat with a post on 1.9 to 1.12.2 |
| **What the biome colors**, such as leaves, stems and petals, is gray in Mojang's files, and an item on display has no biome | Its picture is painted in one color, as for a look on a carrier the game doesn't color (`picked` in `coats.js`): the grass and the leaves of the plains, the litter of a forest. In a swamp or a jungle it is greener or paler than the grass beside it |
| **Signs** are drawn by code up to 26.3 | 26.4 has models for them, in the same shape, so a sign of a newer wood has a coat of those over the sign it goes as. The game still writes the text, which lies in front of it. A chain of one that hangs has an angle for each axis, which only 26.2 and newer read. Half a turn around x and another around z are half a turn around y, so it is written as that. 1.19.3 and 1.19.4 write 1/2000 of a block off the board of one that hangs, so there a coat that is moved toward the player lay over the words from about ten blocks away (*seen*, run 52192905375). It has [a sign that isn't drawn](#signs-that-hang) under it, so it needn't be moved |
| **What else the game draws by code**: copper chests, golem statues, a piglin's head, a decorated pot, the bell in its frame, the book on a lectern, and shulker boxes where the game has none | Mojang's files have the pictures for those and no model. `tools/textures/code.js` puts one together of boxes for each, as large and in the place the game's own classes have them (26.4.1 jar), with a chest's two halves and a statue's four poses. `withShapes` gives the newest game's jar with these in it, so that everything else treats them as any other model, and with a chest and a skull of the old kind, to tell whether the coat hides those. That is up to 1.21.8, as 1.21.9 has them all. On 1.13 to 1.13.2 the lectern takes four states as before. Only the open book goes on a stand. As on 1.9 to 1.12.2 its pages lie flat. *Seen* in all three 1.13 games, facing all four ways and after taking the book, [run 52978484557](https://github.com/TrygveDev/refract/actions/runs/52978484557) |
| **A chest opens its lid** when somebody looks into it, and the old one under the coat would open its lid through the coat | A chest under a coat is told that nobody looks into it (`BlockAction` in `clientbound.calx`). From 1.19.4 on the lid of the coat is a display of its own, which is turned around its hinge (`Laid.lifts` in `laid.calx`, `lift` in `coats.calx`). While it is up the client has a state below that is drawn as nothing, or the old lid would be seen in the open chest, and gets the chest back when it is down (`Laid.shut`). Nothing of that kind has the form of a chest, so for who stands on the chest the lid stays shut, as it does up to 1.19.3 |
| <a id="light-without-shade"></a>**A plant on an armor stand was darker and fuller than in the ground**, up to 1.19.3. Up to 1.14.4 a game draws both sides of all that is worn, and Mojang's plants have each leaf twice, once from each side, so one picture of a leaf filled the holes of the other. And what is worn has the light of the side it looks to, where the block of a plant has all of it: 0.74 for the north and south, 0.5 for the east and west (`minecraft_mix_light` in `light.glsl`, 1.17.1 jar, *seen* for a bush, run 52214267696, and for dripstone, runs 52274075594 and 52274080260). One of two planes from corner to corner looks both ways at once, and the rounding of the game says which it is (`FaceBakery.calculateFacing`). So one of the two was a third darker than the other from 1.13 to 1.19.3 (*seen*, runs 52283125548 and 52283129617) | A leaf has its picture on one side only up to 1.14.4, so from behind one sees it mirrored, **and from 1.17 to 1.19.3 it has all the light it has in the ground**: a picture that a block draws without shade has 254 of 255 for how strong its dots are, which no picture of Mojang's has, and the pack's own `rendertype_entity_cutout.fsh` draws those as bright as they are (`UNSHADED` in `shaders.js`, `shadeless` in `coats.js`). A game with a mod that brings its own way of drawing, as Iris does, doesn't read that file and has three quarters of the light. Up to 1.16.5 no pack can say so, and a leaf has a picture that is brighter by as much as the north has too little (`backs` and `leafy` in `coats.js`, `ONE_SIDE` in `files.js`), but for some [that are darker still](#seen-planes-on-a-stand). From 1.13 on such a plane is written down the way that comes to the north or south: it stands where it did, but is flat in x and not in z before it leans, or leans by -45 degrees and not by 45 (`FLAT_X`, `LEANS_BACK`). Which way that is was asked of the games' own classes, for each of the 14 such planes that coats have: from 1.15 on all come out right, on 1.14.4 and before 1.13 all but one side of a lantern's ring, on 1.13 all but one side of a calibrated sculk sensor. That is so for amethyst, crystals of ice, what is in a pot, the rings of lanterns, copper chains, campfires, vines of the Nether, dripstone and sulfur spikes. A crystal on a wall has one leaf that looks up, and keeps its picture. A dot gets brighter only as far as its strongest color can, or blue ice turns pale green. So what is white or nearly so stays at three quarters, as most of an ice crystal does. By day on 1.12.2 amethyst went from 74 to 86 % of what 26.4.1 has, and the petals of a torchflower from 72 to 80 % of what 1.14.4 has (*measured* in the pictures of runs 52289305493 and 52367647508). On 1.13.2, 1.14.4 and 1.16.5 amethyst went from 73 to 75 up to 83 or 84 %, and what is in a pot on 1.16.5 and 1.19.3 from 71 to 76 and from 74 to 78 % (runs 52289209187 and 52371942594) |
| <a id="bright-flower"></a>**A golden dandelion over a real one would be a quarter darker than it is farther off**, from 1.14 to 1.16.5. Two lamps above light what is worn, and a plane that stands upright gets three quarters of that or less. Its yellow is too light for a brighter picture | These games don't light a face by where it looks. They take the side of the model it is closest to and turn that as the item's `display` says (`flowers.js`). **Up to 1.14.4** each plane is cut into its rows of dots. A row leans by 22.5 degrees out of a flat floor, so it counts as the model's upper side. The display makes the model four times as high and a third as wide, which sets each row upright but for 12 degrees, and that side still looks up. **From 1.15 on** the display mirrors the model. `PoseStack.scale` works out a normal's length with `Mth.fastInvCubeRoot`, which knows no number below 0 and gives one without end. The game then cuts each part of the normal off at 1, so a side that looks up by the least bit has all the light. A mirrored plane is only seen from its other side, and the two sides of a plane never both look up, so there are two stands, leaning by 0.005 degrees each (*read in the 1.14.4, 1.15.2 and 1.16.5 jars*). In the Nether one of the lamps of 1.16 is below, so a flower there is darker. `wilted` checks each dot and its light whenever a pack is made |
| **A whole block on armor stands has no soft shade** where it meets others, as an item has none. A beehive's front was as bright at the foot as at the top, 123 where 1.13.2 has 97 (*seen*, 1.12.2, run 52250678145). That goes for all whole blocks with a coat, up to 1.12.2 most of them. One that has a state of its own has the shade: the front of resin bricks was up to 15 of 255 off 26.4.1 as a coat, and is 4 off since they are lent one on 1.9 to 1.12.2 (*measured*, run 52406822256). But what goes as a chorus flower casts none on the ground beside it, as resin bricks do on 1.12 to 1.12.2: the litter there is up to 10 brighter than it was | Left. Painted into the picture, the shade would be there too where a block stands free |
| **These games turn a box around one axis only, by steps of 22.5 degrees** | A statue's arms and legs are up to 9 degrees off. A piglin's head on the ground that isn't turned by a whole quarter has ears that lean two ways, so there the armor stand turns the whole head (`spun` in `code.js`). A pot shows plain sides, whatever sherds it is made of: the state doesn't say |

#### Something else under a coat

A lectern is smaller than the bookshelf it goes as, and a torchflower stands beside its poppy, which the game moves. The books and the poppy would be seen beside the coat. So the client gets another state in the
stand-in's place as long as the coat is there, and the stand-in again when the coat goes (`Laid.under` in `laid.calx`). The server isn't asked and hears nothing of it.

`tools/textures/under.js` finds that state for each look. It is one of these:

- **One the pack draws nothing for.** One line, or state, of each kind is kept from the looks for that (`EMPTY`): a sapling about to grow, from 1.18 to 1.19.3 an old cactus, a plate with a signal, a low slab, a high slab, farmland and a chorus flower. The
  real block goes as its twin. As a carrier such a sapling shows one block, and under coats it does so for more than sixty. From 1.19.4 on nothing lies over a sapling, and it is lent. Up to 1.12.2 their model has a box without size:
  a game that finds no box in a model shows a cube of pink and black for it (`ModelBakery`, *seen* in 1.9.4 and 1.12.2, run 51580637133). And 1.13 to 1.13.2 don't draw what a low slab or
  farmland covers of the block beside it, whatever the pack makes of them, so one would look through the world there. They lie only under what covers that by itself. The low slab has a floor as
  dark as coal for the strip a campfire leaves open (*seen* as sky in 1.13.2 before it had, run 51583287864).
- **That cactus** is under decorated pots and some of the golem statues, from 1.18 to 1.19.3. It is as wide as a pot and a pixel lower (`SHORT`). A dragon egg has a pot's very form, but scatters purple sparks at each click. No cactus stands in water, so a pot
  there is over leaves with water on 1.19 to 1.19.3, and dry on 1.18 to 1.18.2.
- **One of the client's own that the coat hides**, if no empty one fits: a block may have it as well as any stand-in.
- **Water**, where that is the stand-in already: seagrass and kelp stand in it, as in their own game.
- **Eight layers of snow under mud** on 1.9 to 1.18.2. The game takes a click at 16 pixels and stops the feet at 14. A full pile takes no more snow.
  Soul sand slows a player to 40% on each axis. Snow leaves movement alone, though a step sounds like snow. A neighbor change can take unsupported snow away, so the engine sends it again (`turns`).
  The client classes are `aon` in 1.9, `atw` in 1.12.2 and `bho` in 1.13.2, and `SnowLayerBlock` from 1.14 on, whose shapes are the same up to 1.18.2. Mud itself needs no stands. A real eighth layer has a coat nearby. Farther off the pile looks like a snow block.
- **A vine that hangs on nothing**, up to 1.12.2, for weeping, twisting and cave vines: the player can climb it even where the pack draws nothing. Right under a ceiling the game hangs it there by itself: it
  adds a tuft of green at the top, and only that can be aimed at, so nobody could pick the berries there. No player has their feet in that place, so the vine there has the sapling that isn't drawn, as flowers do
  (`below_a_ceiling` in `laid.calx`). Glow lichen lies flat against the ceiling and keeps the vine.
  *Seen* in Mojang's own 1.9.4, 1.11.2 and 1.12.2 at 100 ms (scene `berries-under-a-ceiling.json`, run 52250381885, and 52252152107 beside 26.4.1), where the server says that the berries are picked and the vines gone. On `main` it said no (run 52248274100).
  A plugin can put down a vine with no sides. All 14 games from 1.9 to 1.12.2 call that line of the blockstates file the same as the south face. The pack has lent it, so the real vine needs a coat.
  Near the player it has all four walls and the ceiling as on 26.4.1. Farther off it has the four walls. In every one of those games a vine with no sides or with more than one takes a click anywhere in the block.
  A vine on the ceiling alone has the same number on the wire. The game adds its ceiling from the block above, so only the bare vine changes before the states are numbered.
  On 1.13 to 1.16.5 the bare vine has no outline. The game draws it as the south face anyway. Send that face so the player can cut it, even without a pack.
- **The two azaleas on 1.9 to 1.13.2** have a dry top slab of petrified oak under the leaves of the model up close. From farther off the bush takes up the whole block.
  The upper half has the shape of the crown. The slab has no stem. The game can join only another slab of the same kind to it, and only a command gives that slab.
  On 1.13 to 1.13.2 the client leaves filling it with water to the server. A bush breaks at the first hit even though the game expects to dig stone.
- **A vine on all four sides and the ceiling, that is lent**, from 1.13 to 1.15.2 (`lentVine`). Those games know from the server which sides a vine is on, and can't aim at one that is on none.
  The real vine loses the leaves overhead except within reach. There it keeps all five sides under its own coat. The game can take leaves off when a neighbor changes, so the engine sends the vine again (`turns`).
  Over it lie the vines of the Nether, cave vines, resin, sculk veins and glow lichen in the states nothing is left for. All can be climbed as far as that game lets one climb a vine: up to 1.13.2 only against something solid.
- **Bamboo that is lent**, from 1.14 to 1.16.5, for dry dripstone and sulfur spikes (`lentStalks`): the two forms of a stalk that won't grow any more, whose real ones go as those that will and look the same.
  It is the only post those games have, and they put it off its place by a quarter of a block at most, where the real one is off by an eighth (`posts` in `match.js` says how much a body may differ). It is thinner than a thick spike by up to 4.5 pixels on each side. A sword cuts bamboo at one hit (`BambooBlock.getDestroyProgress`, 1.14.4 to 1.16.5 jars), and Calcite would dig on at the spike by itself then: it was gone after 2.25 seconds (*seen*, run 52274075594). So the server hears of that hit as of one that takes as long as it takes there (`cut` in `engine/dig_speed.calx`). In water there is none, and the walls stay.
  From 1.17 on dripstone itself lies under the sulfur spikes.
- **A wall or a pane that stands alone, that is lent** although a real one can be there (`ALONE` in `under.js`), for the games that have nothing else as thin. From 1.14 to 1.16.5 a wall of red nether bricks lies under
  icicles, and in water one of end stone bricks under dripstone and one of red sandstone under sulfur spikes. 1.13 to 1.13.2 have two kinds of wall, so there the mossy one lies under all spikes, dry ones too, and
  what flies off an icicle or a sulfur spike is brown. From 1.13 to 1.15.2 a brown pane lies under chains of iron, and up to 1.16.1 a magenta one under those of copper.
  A real one that stands alone has a coat of its own over it (`owners`), so it looks as ever near the player. Farther off than 64 blocks, or past the nearest 512, it is of nether bricks, sandstone, granite or cobblestone without moss, or a gray or purple pane. Up to 1.15.2 its glass is darker from most sides, because those games draw both sides of what is worn, so one looks through it twice.
  Those joined to anything are never lent. The game joins a lent one by itself to what the player puts down beside it, and the engine has it sent again then (`turns`).
- **An anvil that is about to break, that is lent**, from 1.9 to 1.13.2, for a grindstone (`lentAnvils`). A grindstone goes as an anvil there, which the player walks into, aims at and clicks as before. Of the four ways one can lie in, two are lent, and a
  real one of those goes as the one turned half round, which has the same body and nearly the same looks. It has a coat of its own too, so near the player it lies as it should.
- **A plant of chorus with an arm to each side**, from 1.13 to 1.16.1, for a chain that lies (`lentBeams`). It is as long as the block and 3.5 pixels thicker than the chain on each side, so one stands a quarter of a block too high on it. No
  plant grows like that. Put one there with a command and it has a stalk underneath except within reach, where each of the two directions gets its own coat.
  In water there is none, so there the pane stands under the chain, and the server is told that who walks into the ends of the chain stands beside it.
- **What 1.9 to 1.12.2 lend by name** (`lentOld`). Those games work out by themselves what a wall, a pane or a plant of chorus is joined to, so a post that stands alone can't be lent: beside a whole block it grows an arm.
  - *The wall of mossy cobblestone, however it is joined*, for icicles, dripstone and sulfur spikes. A real one goes as a wall of cobblestone, which joins the same, and near the player it has a coat of its own over the lent one. So farther off than 32 blocks,
    or past the nearest 512, it has no moss. A spike was such a wall to who touches it before.
  - *The pane of brown glass, however it is joined*, for chains, in the same way. A real one goes as a gray one. A chain was iron bars, and a pane is as thin, as high and joined to the same blocks. Glass on a stand is darker, as it is up to 1.15.2 (above).
  - *A plant of chorus that stands alone*, for a conduit, which went as a whole beacon. It is 2 pixels larger on each side. A conduit is drawn at rest there: whether it has its frame is something only the newer games work out.
  - *A tripwire with a signal*, for soul fire. It is as flat, and looks the same without. The fire that was the stand-in before smoked and crackled by itself, so the plugin does both now, as often as the game would (`smolders` in `engine/steps/s777_778/smoke.calx`).
    A structure void on 1.9 to 1.9.4 is one too, without a coat over it (`undrawn` in `under.js`). It was a tripwire already, which one sees, and air would keep a builder from aiming at it.
  - *Two levers that are switched on*, on the floor and under a ceiling, for buttons that lie from east to west there, a way those games don't have. A real one has a coat of its own, and looks switched off farther away. Those games know a lever there by its axis alone, so one that faces east leans as one that faces west, on or off.
  - *Not an old cactus*, although its age shows nowhere and it joins nothing: up to 1.12.2 a thing on the ground that touches the place of one is gone from the player's sight, and what falls out of a spike lies beside the next one (`EntityItem.attackEntityFrom`, *read in the 1.12.2 jar*).
- **Never a cactus up to 1.17.1**, neither under a coat nor with a look of the pack's (`strays` in `carriers.js`). The game itself hurts an item that touches one, and a hurt item leaves the player's world, though the server still has it there
  (`CactusBlock.entityInside` and `ItemEntity.hurt`, 1.14.4, 1.16.5 and 1.17.1 jars). Dried ghasts, heavy cores and on 1.13 copper golem statues lay over one, and what was dropped beside them couldn't be seen. From 1.18 on the game leaves that to
  the server.
- **Never a target, no TNT up to 1.21.4 and no chorus flower from 1.14 to 1.16.5 with a look of the pack's**, for the same reason: the game changes them by itself (`strays`). An arrow that hits a target gives it another signal, which was another block's
  look, and one that hits a chorus flower broke it, so a copper grate was gone (`TargetBlock.setOutputPower`, 1.16.5 to 1.21.11 jars, and `ChorusFlowerBlock.onProjectileHit`, 1.14.4 to 1.16.5 jars). The server had seen nothing change, so that stayed until the
  chunk came again. TNT is gone at a click with flint and steel until the server has answered. A chorus flower still lies under golem statues and the like on 1.14 to 1.16.5: their picture is a display and stays, but who shoots at one walks through it from then on.
  `tests/harness/test/does.test.js` finds such things ([what a block does by itself](../../tools/blocks/README.md#what-a-block-does-by-itself)).
- **An empty pot**, up to 1.12.2, under a potted plant. What is in a pot isn't in its state there: the game shows an empty one until it is told of a plant, and of one it doesn't have it is told nothing.

Scaffolding keeps its ladder, though that shows: the ladder lies within the frame, and is what one climbs in both (`mayShow` in `coats.js`).

The other way round, a spore blossom gets a line of its own up to 1.12.2 before any other block (`FIRST` in `wanted.js`). The light on a stand comes from above, and one sees its petals from below.

It is taken only if it is no worse than the stand-in in what a player bumps into, aims at, clicks, climbs, swims in and sees by. A low slab may be wider than turtle eggs or a
sea pickle on land, as a player steps onto either without a jump (`STEP`). The server puts back who walks into what the client has nothing for. One that breaks at a touch lies under nothing that takes a hand longer than 0.75 s
(`QUICK`), because the server then digs on by itself, as it does for such a stand-in (`engine/dig_speed.calx`). How fast a block is dug and what a middle click takes go by what lies there.

- **What nobody bumps into comes after all others from 16 blocks on** (`CLOSE` in `laid.calx`). There can be hundreds of it in a meadow or a sea, which would take the stands from the houses beside. So it gets those that are left, up to 32 blocks away.
  Until then it wasn't shown there at all. *Seen* in Mojang's own 1.9.4, 1.12.2 and 1.13.2 beside 26.4.1 (scene `a-meadow-from-afar.json`, runs 52245199849, 52246413953 with 100 ms, and 52246417036 with the player there before the packs, on stable Calcite; every picture
  read): newer flowers and bushes are themselves up to 32 blocks away, and older ones behind that. A wall of 294 stairs before them is whole.
- **A lit candle has the sapling under it too**, up to 1.16.5, so nothing there shines or burns by itself. The room has the server's light, which is sent once more when a candle gets its model ([how](../steps/notes/s777_778.md#blocks-whose-light-the-client-doesnt-know)). The flames are
  sent as well (`smoke.calx` in `engine/steps/s777_778`): each wick of the 16 nearest blocks with candles gets some once a second, up to 16 blocks away. They are those of a torch, twice as large as a candle's, which no game before 1.17 has.
- **What a game up to 1.18.2 is told after a dig** is what it was last told of that block (`digs.calx` in `engine/steps/s758_759`), so it hears of the state under the coat, and later games keep that by themselves.
- **From 1.19.4 to 1.21.8 it is there for golem statues**, whose stand-in is a whole block of copper, for copper chests whose lid is up, and for shelves. Newer games have all that `code.js` draws.
- **A shelf goes as an open trapdoor of its wood, and a click shuts that** in the player's own game until the server has said what is there. The shut one lay at the shelf's feet for that moment. So under its coat there is
  a trapdoor of another wood that is lent, and neither its open state nor its shut one is drawn (`swinging`). It has to make the same sound, and each shelf has its own, so that its crumbs are of the right wood. From 1.20.3 on
  there are enough for all 13. 1.19 to 1.20.2 have fewer, so there some shelves share one, each with planks as near to its own in color as can be (`sharing` in `under.js`), and their crumbs are of that wood. All in all those are as near as the stand-in's were from 1.19.4 on, and a little less so before. Older games have none free. Copper trapdoors with wax and without
  are lent the same one, or 1.19 to 1.20.2 would have none for most woods either (`choose` in `match.js`). The frame around the shelf still jumps for that moment, and the game still plays the trapdoor's sound.
- **A shelf takes a click at its front alone**, and everywhere else the player uses what they hold. A trapdoor of wood takes a click on every side, and one of iron, which has the same form, on none. So from 1.14 on eight states of an open iron trapdoor that players don't meet are lent for shelves too (`lentIron` in `under.js`), and the
  one of iron is there while the player looks at another side than the front (`engine/steps/s777_778/aside.calx`). Nothing is sent for a look that goes by within a tick, nor while somebody else digs the shelf. A dig from a side puts the one of wood back once, and then nothing changes until it ends. Until that has reached the game, a round trip, the hits sound of metal and the crumbs are of oak planks. A click that comes before the one of iron does is taken by the one of wood, and the engine sends the rest (`engine/taken.calx`).
- **What a click does counts when a state is chosen**, from 1.19.4 on (`CLICK` in `match.js`): a block that takes a click goes as one that does, and one that takes none as one that takes none, if there is such a state to spare. So an oxidized copper door is one of wood up to 1.20.2, not of iron, and sounds of wood when it is hit, as the other copper doors do.
- **An ice crystal lies over a large amethyst bud** from 1.17 on. No other block has a cluster's body, so there is nothing to draw as nothing. The bud is as wide and as bright as the crystal and hides behind it, but for two dots of each of its pictures. From 1.19.4 on those have the nearest dot of the crystal before them (`filled` in `coats.js`). It is two pixels lower (`SHORT` in `under.js`), so the server is told that the player stands on top of the crystal, and a click on its uppermost two pixels goes past it.
- **A block with nothing drawn under it shows no cracks while it is dug**, as the game draws those on the block and not on the stand. The crumbs are of wood, moss or copper. Golem statues have them from 1.19.4 to 1.21.8:
  the game draws cracks on the boxes of a block's model, so each way a statue stands has a state of its own below with the statue's boxes in a dot that can be seen through (`cracking`). Shelves have them wherever they lie over a trapdoor, which has the shelf's own boxes, open and shut. Who looks at a side dead straight sees none, as the display is a little in front of them, and a step aside or a look up or down shows them. The states of the statues are ages of a cactus. It takes 12, and
  from 1.19.4 to 1.21.4 three of the 15 are plants that [go down at the click](#how-it-works), so there a star that faces east or west has none. Up to 1.14.4 the game takes the cracks from where a side has its picture, and in that dot there are none. No cactus stands in water. A statue there lies over leaves up to 1.20.2, which are enough,
  and from 1.20.3 on over a grate of copper, which sounds right but has too few states for cracks.
- **A heavy core lies over the skull of a wither skeleton** from 1.19.4 to 1.20.4 (`SKULLS` in `under.js`), up to 1.17.1 with an armor stand, and on 1.18 to 1.19.3 with one for who is within 8 blocks. That has the core's very form, but the game draws it by code, so the coat has to be larger (`OVER_SKULL` in `coats.js`), and it shows no cracks.
  So does a dried ghast up to 1.21.5, which is one pixel wider than a skull on each side and two higher. It breaks at the first hit, so it has no cracks to show. In water, where it is put to wake up, it lies over leaves and has water around it.
  From 1.20.2 on a skull knows of a signal and looks the same with it. So there each of the two is lent one with a signal, whose crumbs are drawn as its own, and a real one always goes as one without. 1.19.4 to 1.20.1 have no skull to spare, so both go as a real one and their crumbs are those of a skull. No skull stands in water, so a core in water has none around it.
- **Signs keep their stand-in**, because the game writes the text on that. One that hangs has [a sign that isn't drawn](#signs-that-hang) from 1.14 to 1.19.4.

A coat is for the eye only. The sound and the map's color are those of the stand-in, as before, and so are the crumbs of a broken block. Shelves, statues and icicles have crumbs of their own: what lies under them is lent to that block alone, and its
crumbs are drawn as the block's (`own` in `under.js`). That holds for one a neighbor breaks too, of which the server tells by its state (`Laid.pieces`).

#### A block that is lent within reach only

**This was tried on 31 December 2026 and is not in.** A newer block can only have its exact form on a block of the older game that has it too, and players meet that one as itself. The thought was that nobody can touch what is out of reach. So farther off than
eight blocks both would be drawn in the chunk, on states that are to spare, and nearer than that both would have the lent state under a coat of their own. It was built for the flowers on 1.13.2, which have the blue orchid's form (branch `textures/within-reach`).

It does what it should:

- **The right block is there in time**, at 0, 50, 100 and 200 ms each way: walking, sprinting, on a horse, with a rocket, in a boat on ice, turning round and after a teleport (bots, run 53015194810). For that the range lies up to 32 blocks ahead of who is fast.
- Nothing is missing or there twice for a moment where a block comes into the range or leaves it, also when another player changes it there (*seen*, run 53011898515 and 53014143509).
- It costs the server nothing that can be measured: 6.7 ms of a tick with and without, with 20 players in a meadow (run 53014785597). The player's game makes 20.3 pictures a second in that meadow and not 23.2, without a graphics card (runs 53014086204 and 53014090381).

But **what a player puts down or digs is always within reach**, and there the game acts before the server knows. All of this is with 100 ms each way:

- A real orchid that is put down is nothing but an outline for 280 ms, and was there at once before (runs 53014143509 and 53014147006). The orchid has one state. That is the one that is lent, so the pack can't draw it.
- A flower that is dug stays for 200 ms more, the real orchid too (run 53016510519, and 53016514216 without).
- Up to 1.16 an armor stand has three quarters of the light, and a flower stands a little off its middle. So those near a player were darker than the rest, and moved by up to a quarter of a block as they came into the range.

**So no block is lent this way that players put down or dig.** A stem of chorus was the next one, for icicles on 26.3. Nobody puts one down, and the one below a stem that is dug ends with its arm down only, which wouldn't be lent (`ChorusPlantBlock.updateShape`, *read in the 26.3 jar*).
It wasn't built, as it can't be dug in time. The server hears of a dig when it begins, so what it sends then is there after the way there and back, 200 ms. By hand a stem takes 650 ms and with an axe of wood 300, but with one of stone or copper 150 and with iron, diamond or netherite 100,
and with gold or some efficiency it is gone at once (*worked out* from its hardness, 0.4). It would also have made only the middle pieces exact. Of all blocks of 26.3 only dripstone has the form of an icicle's tip, and that stands off its middle and is dug and put down like any other.

#### What falls

A block that falls is an entity with a state, and a state that has a coat looked like its stand-in while it fell: an icicle and a sulfur spike were dripstone. From 1.19.4 on it is sent as a barrier, which every game draws as nothing, and
the models of its coat ride it as item displays (`falls` in `coats.calx`). A game moves what rides together with what it rides, so they fall as smoothly as the block and nothing has to follow them. Up to 1.20.1 a rider sits at three quarters of the
height of what it rides, and from 1.20.2 on at its top (`Entity.getPassengersRidingOffset` and `getPassengerAttachmentPoint`), so the models are moved down by as much. They go when the block lands or breaks. At most 64 fall like that at
once (`FALLING` in `laid.calx`), and the rest as their stand-in, because a cave that comes down has thousands. Up to 1.19.3 an armor stand would have to ride, and what falls there still is its stand-in.
*Seen* in Mojang's own 1.19.4, 1.20.1, 1.20.4, 1.21.1, 1.21.3, 1.21.4, 1.21.5, 1.21.6, 1.21.8, 1.21.11 and 26.1.2 beside 26.4.1, all shapes in the air and filmed on the way down (scene `falling-spikes.json`, run 52380140065), and at 100 ms in 1.19.4, 1.21.4
and 1.21.8 (run 52380144722) and on Calcite 1.0.2 (run 52382291516). A copper chest that a command lets fall is seen up to 1.21.8, where later games draw nothing. No chest falls by itself.

#### Signs that hang

Up to 1.19.2 a game has no sign that hangs, so it is one of oak that stands or lies on a wall. From 1.14 on the pack makes it what it is: an armor stand shows the sign, and the words are written on another sign under it that isn't drawn
(`tools/textures/signs.js`, `engine/steps/s777_778/hanging.calx`).

- **The jungle sign is lent for that.** A game draws a sign with the picture of its wood, whatever its state says, so there are no spare states that look alike. The pack takes the picture of the jungle sign away. Oak looks most like it, so real jungle signs go as those of oak, with a coat of jungle. Farther off than
  64 blocks, and in the game's editor, they are of oak.
- **The words of a sign that stands are 4.5 pixels too high and three quarters as large.** So the pack has a font for each of the four lines, made of the game's own letters, larger and lower (`lowered`). The engine writes each line in its font for as long as the coat is there. All
  stand to within a tenth of a pixel of where 26.4.1 has them. Before 1.16 a text can't name a font, so the letters of all four lines are in the game's one, under the numbers from U+E000 on, which no language has. There is room for those that game has too, not for all of 26.4.1's.
  Servers use the same numbers for pictures of their own. So where the server's pack has a `font/default.json`, signs that hang keep the stand-in on those games.
- **The board is two thirds as thick**, as the words of a sign that stands are that much nearer to its middle. Up to 1.18.2 a space is a quarter narrower than it should be, since no font of those games can say how wide one is.
- **A line that is a little too wide is shown whole.** A game leaves out the words of a line that go past its width, 60 pixels for a sign that hangs on 26.4.1 and 67 of these letters here. So "Stone bricks" is only "Stone" there.
- **What those letters can't say keeps the stand-in**, with its words: letters the game takes from elsewhere, such as Chinese ones, words the game finds by itself, such as the name of a key, a font of a server's own, and text that is underlined, struck through, slanted or scrambled.
- **While a player writes on it, that sign is the stand-in too**, since the editor of those games draws the sign it finds there. It hangs again as soon as they are done.
  The editor of a jungle sign opens a tick later on 1.19 to 1.19.2: those games keep the block their player put down, here the lent one, until the server has said it is through with the click.
- **Its two sides** are read and written as [those of any other](../steps/notes/s762_763.md), as the sign under the coat is turned for who stands behind it.
- **The lines of cracks** a dig leaves are drawn on the sign that isn't there, so they float over the board.
- **A street of shops comes 16 signs at a time** (`SIGNS` in `laid.calx`), because the words of each are sent anew when it gets its coat or loses it, and go through all of the steps. The host comes back for the others in the next ticks (`Ctx.come_back`). With 500 at once the call
  that gave them their coats took up to 3.6 million turns, and those past some 220 lost their words. Now one takes 0.2 million at most, and `slowest.js` walks past 256 of them.

**1.19.3 and 1.19.4 have signs that hang**, but none of pale oak and poplar, nor of cherry on 1.19.3. There it is the jungle sign that hangs which is lent, turned the same way and on the same chains. Its words are where they should be and need no letters of ours, so
they can be anything.

- **The coat isn't moved toward the player**, as nothing is drawn under it, and its board is thinner by the three thousandths of a pixel a coat is larger on each side. So the words are as far before it as on the game's own signs, and lost no nearer.
- **A line that is nearly full is whole on every sign that hangs**, of any wood. Those two games take 50 pixels for a line where newer ones take 60, and leave out the words behind that. So the pack has a letter without a picture which leads 10 back
  (`refract:back`), and the engine puts one before a line of 51 to 60 and one behind it: where the game looks for the end of the line it is narrow enough, and it is still in the middle, whatever its width (`fitting`). How wide each letter is, the build reads from
  the pictures (`WIDTHS`). In the editor the words are without it, so whoever writes there still has 50. Those games write a ninth larger than newer ones, so the widest lines go half a pixel past each edge of the board.
- **While a player writes on it, a sign of a newer wood is the stand-in**, as the editor has a picture for each wood the game knows. A jungle one keeps its coat, since the picture of the lent one is right there.
- **A jungle sign that hangs is one of oak** where the pack's displays don't reach: 64 blocks away on 1.19.3, and on 1.19.4 where hundreds of other blocks with displays are nearer. Who puts one down sees it once the server has answered, as their own game has the lent one until then.

Not on 1.9 to 1.13.2: those games draw every sign with one picture (`entity/sign.png`). If that were lent, each real sign would be nothing but its words where it has no coat: farther off than 64 blocks, or 32 up to 1.12.2, past the nearest 512, and while a player writes on it. Up to 1.12.2 a pack can't add letters either, only change the picture of those there are.

A wall hanging sign runs through the middle of its block. From 1.9 to 1.13.2 a standing sign puts the words there. In the sample of clicks at the hanging sign, 7 in 100 miss the standing sign and 73 miss a wall sign. All three take 30 ticks to break by hand.
The post can catch a click below the board, and the bar at the top has no collision. Scene `wall-hanging-sign.json` looks from four sides, edits the words, puts wool under the sign, takes the wool away and breaks the sign from the side.

No other block can lie under one there. *Read in the 1.13.2 jar*, by every class that draws with the game's font: in the world that is the sign and the name over a head, and nothing else. The game writes what a sign says only where it has a sign, and a name always turns to the player, on a gray plate.
A map shows only its picture, and only flat on the side of a block, never in the middle of one or turned a little. What is left is a picture of each letter on a stand of its own. A full one has some 40 on a side, so a dozen of them would take all 512 stands, and every other block would lose its coat.

#### The sizes, boxes and shadows of floating text

No game before 1.19.4 has text displays. There the text is the name of an armor stand, which has one size, always the same box behind it and no shadow. From 1.16 on a text can name a font, and a font says how high its letters are and how far up they stand. So the
pack has 22 fonts for 1.16 to 1.19.3 (`tools/textures/texts.js`), and the engine writes with them (`engine/steps/s761_762/printed.calx`).

- **Fifteen sizes** beside the usual one, from three eighths of it to eight times it, made of the game's own letters: Latin, Greek, Cyrillic and what else 26.4.1 has in those three pictures. A display gets the nearest, which is at most 15 % off up to five times the usual size and 27 % above that. What is smaller or larger than all of them gets the smallest or the largest.
- **Letters without a picture lead on or back.** A game gives a letter a whole number of dots and one more behind it, whatever its size, so a text at three times its size would stand too close and one at half too wide. The engine puts those letters between the others, and each stands where 26.4.1
  has it, to half a dot. From 1.19 on a font can say how far such a letter leads. Before that it is one of a picture with less than no height, drawn 800 blocks away.
- **A box is made of plain rectangles**, 1 to 32 dots wide, of four strengths, with the color of the text they are in. The game draws one of its own from one dot before a name to one behind it. A name that leads back to less than nothing has none, as its sides are the wrong way round.
- **A shadow is the text once more**, darker and a dot lower, written first. Six sizes have one.
- **Lines under and through words are low boxes.** A game draws its own a hundredth of a dot behind the letters, so a box of ours hid them (*seen* on 1.16.1 to 1.19.3, run 52485958687).
- **What those letters can't say has the usual size**: letters the game takes from elsewhere, such as Chinese ones, words the game finds by itself, such as the name of a key or of an item in the player's language, and a font of a server's own. It still gets its box, but for the last two: nobody but the game knows how wide those are.
  So a line with them has no box where the text is to have none, as it leads back as far behind the words as before them. Where the box has a color of its own, that line has the gray one of a name, and the lines beside it have theirs.
- **A line that would be too long for a name** is written without the fonts. A game reads 32767 letters for a name, and a line that changes its color with each letter takes a hundred for one. If it is too long even so, it has the look of its first letter.
- **They make the pack 130 to 140 kB larger**, of 3.2 to 4.3 MB. Each font is loaded into the game with a picture of its own for its letters, about 0.8 MB.

Before 1.16 a text can't name a font. Its letters could be in the game's one, as those of signs that hang are. There isn't room for fifteen sizes of each.

#### The mark of a light block

A light block is drawn as nothing. Who holds one in creative sees a picture in the place of each around them, with how bright it is. No game before 1.17 has that, and the block is air there. From 1.14 on a game draws a snowball
as whatever item it carries, and turned to the player. So with the pack there is one in the middle of each light block, without weight and with the picture (`tools/textures/marks.js`, `engine/steps/s777_778/marks.calx`).

- **Only for who holds one**, in the main hand and in creative, as in the newest game. The engine tells the step whenever that changes (`refract:holds`), and it lays them or takes them away like any other coat.
- **Up to 20 blocks away.** The newest game picks places around the player by chance, the more the nearer, and shows a mark for four seconds. Up to 14 blocks off nearly every block has one, at 20 about every second and at 32 none.
- **As large and as bright as there.** A snowball draws its item half as large, and with three quarters of the light, as it takes a side that faces the player for one that looks sideways. So the picture leans in its model, which the game takes for a side that looks up, and is turned back up as it is drawn (`MARK_MODEL`).
  It turns with the player's view. So who looks up by 45 degrees sees it with eight tenths of the light, and at 60 with seven tenths. From 60 degrees down to 30 up it has all, or nearly.
- **In water a snowball rides something far outside the world.** One in water leaves bubbles in every tick. A game has none of what is in no chunk go on, nor of what rides that, and draws it where it was. It rides from its sixth tick on, since 1.15 and later draw none that is younger than two near the player.
- **Who aims at one hits what is behind it.** The newest game lets a player aim at light blocks as long as they hold one, and draws a frame around them. For an older one there is air.

Up to 1.13.2 a snowball is always a snowball, and nothing else that is turned to the player has a look for each brightness. So from 1.9 on an armor stand shows the picture, as it shows the coats of other blocks
(`wornMark`). The engine turns it to the player when a move has put it more than some 5 degrees off, at most 96 of them with one move (`Marks.turns` in `engine/steps/s777_778/marks.calx`). It turns about the upright axis alone, so from straight above only its edge shows.

- **As large and as bright as in the newest game.** These games give what a stand wears less light by where a side looks, and 0.74 of it to one that looks north or south. They also make the way a side looks longer when they draw it smaller that way (`GL_RESCALE_NORMAL`, 1.9.4 and 1.12.2 jars). So the
  picture leans in its model as the snowball's does, and has all of the light whichever way it is turned. It is there on one side only: they draw what a stand wears from behind too, and one on the other side would show through as its mirror image.
- **Each takes one of the 512 stands** there are for blocks near the player, for as long as the player holds a light block.

Not on 1.8 yet.

### Opening a shulker box

In 1.9 to 1.10.2 a chorus flower fills the box under its picture. The game used to put stone in front of the box when you held the button to open it with stone in hand. The next click hit that stone. On a slow line you lost one stone even though the box opened (*seen* in 1.9.4 and 1.10.2, run 53047364284).

With the pack, `Laid.beside` gives the box a hopper while the player aims at it with a block in the main hand. In all eight jars a hopper takes a click before the item and leaves the window to the server. A crafting table does too, but darkens the box from RGB 96, 22, 21 to 6, 3, 2 (run 53047507152). A beacon would light the room. A hopper lets the light through and needs no extra stand.

The hopper is hollow. While you aim, a dropped item can sink six pixels into the lid in your game. When you switch to an empty hand it can appear beside the box. The server keeps it on top. Both games picked up all eight emeralds. The flower comes back when the player is less than two blocks away horizontally, looks away or begins to dig. With a pickaxe or an empty hand it never leaves. Three sprint jumps from four blocks away and standing on the lid produced no corrections from the server with 150 ms of delay each way, just as before (runs 53053933645 and 53054498667).

Digging with stone in hand took about 3.5 seconds at 40 ms each way. The medians of three digs went from 3.50 to 3.55 s on 1.9.4 and stayed at 3.55 s on 1.10.2 (runs 53052756309 and 53053878227). At 150 ms each way the same dig went from 3.10 to 3.65 and 3.70 s (runs 53050895377 and 53051313020). A click right after turning can still reach the flower before the hopper gets there. All 17 boxes still count as missing in Use.

*Seen* in 1.9.4 and 1.10.2 with no added delay and with 150 ms each way (runs 53052477965 and 53054498667). A tap and a hold opened the box with all five stones still in hand, sneaking placed one, and the six faces were as bright as before. Scene `open-a-box-with-stone.json` on the other six releases and 1.11.2 (run 53055230976).

### 1.8 to 1.12.2

The client's code says which *line* of a blockstates file draws a state here, and leaves out what it finds doesn't show. So on 1.8 there are no spare states, only spare lines: a pack can't give one state a look
of its own, and all states of a line have to lend themselves together. `facts/OldLooks.java` asks each client for its lines and `old.js` finds the spare ones by the same measure as above: 106 on 1.8.9, 114 on 1.9
to 1.12.2. Fewer than 30 of them are full cubes.

**From 1.9 on the states of a line can look unlike each other after all.** A blockstates file can have parts with conditions there (`multipart`), and a condition sees all of a state, also what its line leaves out: whether leaves fall, or how
old a sugar cane is (*seen* in Mojang's own 1.9.4 and 1.12.2). That gives 33 more, and six doors and six gates. Such a file has to say what all states of the block look like, so it begins with the game's own look for those that aren't lent (`lineFile` in `blocks.js`). That one is
first because the bits that fly off a block that breaks are always of the first part, whatever the state: cherry leaves on an oak's break into bits of oak leaves, as they did when they were a stand-in. In `old.js` such a state has a line of its own,
`oak_leaves#normal?check_decay=false,decayable=true`, and `BESIDES` has the blocks it is done for.
A server's pack lies above the player's own there. So the old leaves, cane, doors and gates keep the pictures and models a player's pack has for them, but lose a blockstates file of its own, such as one with several bushy leaves in turn (*read in code*).

| Lines | The real block then goes as |
|---|---|
| Two slabs on each other: wood, cobblestone, brick, stone brick, nether brick, and purpur from 1.9 | The whole block, which looks the same |
| Two of sandstone, red sandstone or quartz (1.9 and newer) | The whole block. It is softer than the slabs, and the engine makes up for that |
| Stone with a silverfish in it | The stone |
| The oak slab from before 1.3, which only a command gives | The oak slab. It sounds like stone, and shows as one that sounds like wood |
| Mushroom blocks with pores or stem on all sides, and the numbers that mean nothing | A mushroom block that looks the same |
| Plates with a signal, farmland that is a little wet, saplings about to grow, crops between two pictures, the age of a chorus flower (1.9 and newer) | The same without |
| Daylight detectors with a signal | One without. Only the straw bed lies as low |
| Leaves by whether they fall and whether the server is about to look at them (1.9 and newer), 18 | Leaves that stay, which is what a player's own game puts down |
| Sugar cane by its age (1.9 and newer), 15 | Young cane, which is what a player's own game puts down |
| Doors and gates of wood with a signal (1.9 and newer), six of each | One without |

They are full. What was free on 1.8 to 1.12.2 is 22 lines of a daylight detector, one of a plate or three of farmland, and nothing newer that
players meet is as low as those, but for two. On 1.8, which has nothing to lay over a stand-in, a dirt path has one of farmland, and a campfire goes on a daylight
detector, whose top is a sixteenth lower (`settle` in `blocks.js`). Its flames are the first frame of their picture: that game cuts a picture's holes once, and theirs move. 1.13.2 still has 218 states of a note block, 30 of a daylight detector and a few that show in water, but what waits there
isn't a whole block: stairs, slabs, walls, fences, candles, chains, pots, what gives light, and what the game draws by code. As a whole block a player
would bump into air. So on 1.9 to 1.13.2 the rest [lie over their stand-in](#displays-over-a-stand-in). 1.8 can't pick a model by an item's wear,
so there armor stands show [whole blocks only](#whole-blocks-on-18).

Because there are so few, some rules are other than on 1.13 and newer:

- **On 1.8 the wild goes first.** What only a village or a trial chamber has waits for what the world itself is made of (`wanted.js`).
- **On 1.9 to 1.12.2 what looks most unlike its stand-in goes first.** An armor stand shows any block near the player. Only a spare line does from afar, where one sees no more of a block than its color: a red poplar was a green tree
  from across a field, and turned red as one walked up to it. So after what the ground is made of comes what is farthest from its stand-in in color (`far.js`). What grows counts twice as much as what houses are built of,
  and that more than twice as much as the rest. Planks come right after the trees, however near they are to their stand-in: one house of them can take all the stands a game gets. What lies in stone comes last, as nobody sees it from afar (`fromAfar`).
- **On 1.9 to 1.12.2 leaves go first, on leaves.** There are 18 states of those and eight newer kinds, and a forest has them by the hundreds, for which there are no stands. Until 28 December 2026 only pale oak and yellow poplar had a line on 1.12.2, as a
  chorus flower. The others were stands: 32 blocks away a cherry tree was one of pink wool and two of the poplars one of orange and one of red wool (run 52273865326, on `main`), and nearer too, once the 512 stands were used.
- **A newer door is an older one with a signal.** A signal shows nowhere, and the upper half of a door tells it to the lower (`BlockDoor.getActualState`), so that one state of the upper half makes both look like the newer door. It opens at a click, before the
  server has answered. There are six for seven newer woods, so doors of copper stay stands, as do one door and one gate of wood. Those are the ones nearest to their stand-in in color (`openers` in `old.js`). The game's own never go that way.
  But a wooden door or gate that is put down where a signal already is looks like a newer one until the server has answered, because the game itself gives it that signal. *Seen* at 250 ms each way (run 52289067742), doors on 1.9.4 and 1.12.2, gates on 1.12.2.
  So a light one is lent to a light one and a dark one to a dark one, by the mean color of their pictures (`pairUp` in `blocks.js`), such as oak to bamboo and dark oak to crimson. The bits that fly off a door that breaks are the old one's too.
- **Soul fire stays orange.** A fire has an age as well, but where something solid is below it these games draw it as a new one, whatever was sent (`BlockFire.getActualState`, 1.9.4 to 1.12.2 jars). *Tried* in Mojang's own (run 52269215419): it was blue on 1.9.4, where soul soil went as farmland that day, and orange on 1.12.2.
- **Leaves carry whole blocks only.** With the graphics set to fast these games don't draw the side of a block that leaves lie on (`BlockLeaves.isOpaqueCube`, 1.9.4 and 1.12.2 jars). A bush there would leave a hole in the ground.
- **Stone that lies on its side stands up.** Basalt, deepslate and their like take one line and not three. They are the same on every side but
  two, and hardly anyone lays them down. A trunk keeps all three or gets none, because its rings would be on the wrong side.
- **What has a stand-in of its own kind waits**: a jungle button that shows as another button, a flower that shows as a flower. So does what fits badly.
- **Then two change places where both together do better for it.** Who waits finds the lines that fit best taken. A cherry sapling lay on a row of
  carrots, aimed at like one, and an eyeblossom on a sapling. Cherry leaves lay on a stone brick, which takes many times as long to dig as leaves.

*Seen* beside 26.4.1 in Mojang's own 1.9.4, 1.11.2 and 1.12.2 with 100 ms each way: the leaves, the plants on cane and what is put down among them (scene `leaves-and-cane.json`, run 52274095375), and doors and gates (`newer-doors-and-gates.json`, run 52274091114).
From afar on 1.9.4 and 1.12.2 (`seen-from-afar.json`, run 52274099470), with fast graphics (`leaves-with-fast-graphics.json`, run 52269227626) and in a cherry grove and a wood of poplars on 1.12.2 (`natural.json`, run 52274147675). Every picture read.
What an old world has of its own, on 1.9.4 and 1.12.2: sugar cane of all 16 ages, leaves about to fall, and doors and gates with a signal, as a chunk loads and as blocks change (run 52289067742). But for that door they look as they always did.

**What grows in water stays water.** Before 1.13 a block can't be a plant and water at once. Seagrass and kelp on a spare line would be holes of
air in the sea, so they go as the water they stand in. Corals are too much of a reef to be left out, and go as flowers in such a hole. A coral fan has its own look there.

From 1.9 on displays draw kelp, seagrass and sea pickles over that water, but the crosshair still goes through them: a click on kelp began to dig the sand behind it, or was a swing at
nothing. So with each start of a dig, and with a swing that is a click of its own, the newest step looks for the first of these plants on the player's line of sight, up to the block they hit or as
far as they reach (`engine/water_plants.calx`, `plant_ahead` in `engine/steps/s777_778/laid.calx`). It knows where they are from the displays it has shown. If there is one, the server gets the start of a dig
at it, and as it has no hardness it is gone at once. The boxes are those a 26.4.1 game aims at. The block behind is dug as well while the button is held, since the player's own game does so. In creative both go
with one click.

Today's server leaves the sound and the pieces of a broken block to the digger's own game, which has only water there. So the player is told of the plant's end too. That game would break the water like
stone, as it did for whoever stood by, so up to 1.12.2 these plants break as grass, and sea pickles as slime (`IN_WATER` in `engine/world_events.calx`). With the newer sounds each has its own.

A line has room for one model. Where the newest game puts several together, such as the parts of a sculk shrieker, the plugin joins them if they
lie alike and don't mean two pictures by one name. 1.8 to 1.8.9 take a model's parent or its elements but not both, so the pack has them joined there.

Real blocks lose nothing that can be seen. Stone with a silverfish in it goes as plain stone, which the game digs more slowly, and the engine makes
up for that (`engine/dig_speed.calx`).

**Six items.** Before 1.14 nothing tells two stacks of one item apart but its number and its damage, so only an item nobody has can be lent. Those are
the six stones with a silverfish in them. Leaf litter and moss, which players pick up a lot of, take two. The other four go to the blocks that borrow
the look of the same stone, so that the game's guess at what the player puts down is right. The stones themselves go as the plain ones, under their own names.

Items are easier:

| Client | How a stand-in item is told apart | How many |
|---|---|---|
| 1.8 to 1.12.2 | By item and damage value | The six infested blocks. Only good for items that are blocks |
| 1.9 to 1.13.2 | Also by how worn it is, but only items that wear out | **All, done.** [How](#how-it-works) |
| 1.14 and newer | `custom_model_data`, a number on the item | **Every missing item, done** |
| 1.21.2 and newer | Also `item_model`, a name | **Every missing item, done** |

| Client | Items with a look | Pack | | Client | Items with a look | Pack |
|---|---|---|---|---|---|---|
| 1.14.4 | 809 of 809 | 1015 KB | | 1.20.6 | 356 of 356 | 348 KB |
| 1.15.2 | 802 of 802 | 990 KB | | 1.21.1 | 353 of 353 | 347 KB |
| 1.16.1 | 711 of 711 | 923 KB | | 1.21.3 | 311 of 311 | 281 KB |
| 1.16.5 | 710 of 710 | 922 KB | | 1.21.4 | 301 of 301 | 322 KB |
| 1.17.1 | 586 of 586 | 658 KB | | 1.21.5 | 290 of 290 | 286 KB |
| 1.18.2 | 585 of 585 | 657 KB | | 1.21.6 | 271 of 271 | 257 KB |
| 1.19.2 | 534 of 534 | 540 KB | | 1.21.8 | 270 of 270 | 256 KB |
| 1.19.3 | 500 of 500 | 506 KB | | 1.21.10 | 198 of 198 | 182 KB |
| 1.19.4 | 458 of 458 | 471 KB | | 1.21.11 | 181 of 181 | 160 KB |
| 1.20.1 | 431 of 431 | 421 KB | | 26.1.2 | 180 of 180 | 157 KB |
| 1.20.2 | 431 of 431 | 421 KB | | 26.2 | 149 of 149 | 134 KB |
| 1.20.4 | 374 of 374 | 365 KB | | 26.3 | 28 of 28 | 31 KB |

| Client | Items with a look | Pack | | Client | Items with a look | Pack |
|---|---|---|---|---|---|---|
| 1.9.4 | 1105 of 1105 | 1265 KB | | 1.12.2 | 1000 of 1000 | 1200 KB |
| 1.10.2 | 1098 of 1098 | 1281 KB | | 1.13 | 901 of 901 | 1176 KB |
| 1.11.2 | 1065 of 1065 | 1233 KB | | 1.13.2 | 896 of 896 | 1094 KB |

One keeps its stand-in there everywhere (`staysFor` in [`items.js`](../../tools/textures/items.js)), because the game shows more of it than a picture:
from 1.11 to 1.12.2 the **shulker box without a color**, whose tooltip says what is in it. It goes as the purple one, and looks like itself: these games draw that one with the very picture the newest has for the box without a color
(`entity/shulker/shulker_purple.png` in 1.11.2 and 1.12.2, `entity/shulker/shulker.png` in 26.4.1, *every pixel compared*). The build compares them each time and counts the box only while they are equal (`looksRight`). What was dyed purple looks like it too, as those games have no other.

1.11 shares its pack with 1.11.2, which has an **iron nugget** of its own. So the pack has a look for it that the plugin sends to 1.11 alone (`early` in `looks.calx`).

### Whole blocks on 1.8

1.8 has no display, and can't pick a model by an item's number or wear. But it draws whatever block an armor stand wears on its head as that block's item model, and a pack can say what that is. So the
pack takes 141 items of 1.8's own blocks and gives each one picture to carry *for the head only*. Over each side of a stand-in that a player can come to see stands an armor stand nobody sees or
can touch, whose head holds up one such picture as a thin plate (`tools/textures/plates.js` makes them, `engine/steps/s777_778/plates.calx` says where a stand is). That shows whole blocks with a
picture for each side: planks, concrete, deepslate and its bricks, blackstone, tuff, copper, logs. [BLOCK_LOOKS](../BLOCK_LOOKS.md) lists those that have their own look on 1.8, and those that don't, with the reason.

**Which blocks.** A picture takes an item, and there are only so many items a head draws as a block. All whole blocks that lack a look would need some 310. So the blocks go by how much of them a player meets for each picture they
need (`plates.js`, `WORTH`): first what whole walls and floors are built of, then what the world is made of. That is judged, not counted: Mojang's own structures and worlds name only what is found, not what
players build. Glazed terracotta, concrete powder and workbenches with four different sides wait.

**Which items.** Every item 1.8 draws as a block on a head and whose one side a picture can cover: whole blocks, stairs, slabs, carpets, pressure plates, a layer of snow and the daylight detector. The rest of a player's
blocks are left out for what others wear in their place (`HATS`): what teams, snow golems, shops and minigames put on heads most keeps its own look.

| | What Refract does about it |
|---|---|
| **Everything else that wears such an item would look like a flat plate.** An item has one look for every head | Others wear the next best thing: an armor stand, player or mob with one of those items on the head gets another block that looks most like it (`engine/steps/s047_107/hats.calx`), and so do displays and shelves. Only for who has the pack, and it is put right when the pack comes or goes. In the hand, in a chest, on the ground, in a frame, in a minecart and in an enderman's arms the item looks as ever, since the plate is for the head alone. *What stays wrong:* who wears one of them sees the plate on their own head from outside (F5) |
| **How many.** Each side takes a stand, a wall shows many at once, and 1.8 is slow with them | A quarter of `newer_textures_displays`: **256 at most**, for the nearest sides. A wall or a floor has them up to some nine blocks away. Farther off a player sees the stand-in, as before. What is shown counts as two blocks nearer than it is, so nothing at the edge comes and goes with a step to and fro (`HELD` in `laid.calx`) |
| **What it costs a player.** Measured in Mojang's own 1.8.9 at 1280 by 720 **on a machine without a graphics card**, with all of them in the picture (run 51576015969) | A picture took 25 ms without stands, 29 with 64, 34 with 128, 43 with 256 and 56 with 512. That is 0.07 ms for each, most of it for painting, which a graphics card does much faster. Later, with 8 smaller pictures instead of 16 on whole blocks (`WHOLE`), a floor of 256 went from 26 pictures a second to 34 on one machine, from 15 to 19 on the next and from 19 to 24 on the third, played in turns with the older pack (runs 53051797295, 53051782822 and 53051767931) |
| **Two faces in one place flicker** | Each plate leans by up to half a degree, the farther off the more, so it comes out of the block a little. It leans around the edge that its stand is nearest to, and that one is always a thousandth of a block out (`MIDDLE` in `plates.js`) |
| **The item shines through its picture.** Pressed flat, it lies in the same place as the picture, and 1.8 draws the backs of what is worn too. A game works a depth out from the corners of what it draws, with 32 bits for each number, so the item's front, its back and the picture each came out a step nearer or farther: specks and stripes on 1 to 2 % of what one sees (run 51603466065) | For each side of the item there is a picture with the very same corners, drawn after it, so the item is never nearer than all of them. The thinner the plate, the seldomer their numbers come out unlike; but the picture for the item's back is lit from the wrong side, which a wall doesn't show and a floor would, and a plate that is too thin has it in sight. So there are up to 16 smaller pictures besides (`COPIES` in `plates.js`), the plate is just thick enough for the back to stay behind them (`THICK`), and each picture is carried by the item whose color is most like it (`alike`), so that a speck hardly shows. What counts is how far the picture is behind the item's own front once all is pressed, and in an item as thin as a carpet that is 16 times as far as in a block. So all are pressed to a fifth of what blocks alone could have (`THICK`). Drawn on a graphics card the way 1.8 does, 1 to 11 blocks away, the item itself was 0.01 % of a floor and of a wall for a block, 0.03 % for a slab, 0.12 and 0.29 % for a carpet. A block had 0.13 and 0.26 % before that. **Every one of those pictures is painted, so whole blocks, end portal frames, stairs and slabs have only 8 since then**, on a thicker plate (`WHOLE` and `HALF`). Carpets, pressure plates, snow, the daylight detector and the enchanting table keep 16, as they showed more of themselves with fewer. So the blocks a player meets most go on whole blocks, the next on stairs and slabs, and the last on those (`inTurn`): stripped stems, corals, basalt, froglights and the like |
| **Low over a block right before the player the item showed as a whole patch**, such as a yellow corner of end stone on cherry planks. A number that comes out a step too near does so for a whole corner of a side, and against all the smaller pictures at once, so more of them help little. What counts is how far the picture with the side's own corners is behind it once all is pressed, and the thicker plates had made that three times as far | The pictures lie closer to the item's own sides (`INSET`). In 45 views up close in Mojang's own 1.8.9 (scene `newer-blocks-up-close-on-1.8.json`): 4,213 dots of the item showed and 2 views had a patch of it (run 53059402343), where it was 14,515 and 7 with the 16 smaller pictures of before (run 53059020490). In 1,200 views on a graphics card 3 of 100 had a patch. An `INSET` of 0.003 gave hardly fewer, and what it costs showed some two blocks nearer. *What it costs:* dots of the picture show on the item itself from some 8 blocks away in another's hand and from 6 on the ground, where it was 12 before. Of a carpet, a pressure plate and snow they do from 6 and 4, but only the lower side of those has a picture. In the own hand and in a window all is as ever |
| **An item that is lower than a block** (the end portal frame, the enchanting table) stood out on both sides of its picture | Its picture is as low as the item, and on the head both are stretched |
| **What lies flat has no side to cover but the lower one**, and 1.8 lights an item on a head right only if it is pressed flat from north to south: `GL_RESCALE_NORMAL` goes by the size along that way alone (*read in the 1.8.9 jar*) | The models of stairs, slabs, carpets, pressure plates, snow and the daylight detector stand on their edge in the pack, with the lower side to the north. For the hand, the window, the ground and a frame they say that they are turned back (`upright` in `plates.js`), so they look as ever there. The build compares every corner of them with Mojang's |
| **1.8 and 1.8.1 have no word for how an item lies on the ground or in a frame.** `ground` and `fixed` came in 1.8.2 (*read in the jars*), and all of 1.8 speaks one protocol, so it has one pack | There those items stand on their edge when they are dropped or in a frame. In the hand and in a window they are right |
| **A carpet is thinner than the picture is deep in it** | The picture in carpets, snow and pressure plates is closer still (`inset` of `SHAPES`) |
| **The picture is hidden in the hand only while it is far smaller than a dot.** Everywhere but on a head it lies inside the item, by one to six hundredths of a dot of its texture | From some 12 blocks on a dot of it can show on an item in another player's hand, and from 16 on one in a frame. Up close, in the own hand, in a window, on the ground, in a minecart and with an enderman the item is as ever (run 51613482093, every picture read) |
| **A lantern is no cube**, and pressed flat inside one it would never be seen. Only blocks are drawn on a head, so an item that is none can't be worn (`LayerCustomHead`, *read in the 1.8.9 jar*) | A stand has it in its hand, where any item is drawn: a large stand with its arm straight down, and the model says for a hand how it is turned (`LAMP` in `plates.js`). The item is the minecart with a command block, which only operators get, and who has the pack sees a plain minecart for it. There is one such item, so all ten kinds are the iron lantern as it hangs. The torch it stands in for stays under it and gives the light |
| **A piston moves a block three ticks before the server says where it is**, and what was shown over it stood in the air for as long | What a piston pushes loses it as soon as the piston moves, and so does what a sticky one pulls (`Laid.pushed`). It is there again when the block has arrived. Blocks beside the row that hang on slime or honey keep theirs for those three ticks |
| **A new stand is drawn looking south until its game's next tick**, with its head straight | It gets its hat three ticks of the client later (`Waiting` in `plates.calx`). A block that changes to another with the same turns keeps its stands |
| **A stand that goes is drawn until the next tick**, like on every version up to 1.13.2 | It takes its hat off before it goes |
| **Light.** A stand is as bright as the place its feet are in | They are in the place beside that side, on its ground. Under a ceiling they are two places down, so a ceiling with only one free block below it shows the stand-in from below (`TWO_BELOW`) |
| **Pictures that can't be turned as they should.** A log on its side, a pillar and a barrel turn their picture by a half on two sides | It is upside down there. On these pictures that shows only up close (`EITHER_WAY`) |
| **1.8 puts no solid block where a stand has its feet**, not even one without a size, and that is the free place beside each side | One whose feet are on the very edge of a place isn't in it. So those for the top and for a side that stands upright have their feet exactly on the ground there (`FEET` in `plates.calx`), and a block goes down on, beside and along such a block at once |
| **The stands that are in the way all the same**: those for the underside, those whose picture lies on its side, as that of a log, and any for a fence or a wall put in the place below, which reaches up to them. An item has one way to lie on a head, and only one edge of a picture can be at the feet. The game then says only that the item was used in the air | Refract makes that click itself (`engine/in_the_way.calx`). If nothing was clicked in that tick and the player looks through such a place, the host looks for the first block in their line of sight, with the boxes that 1.8 has for it (`tools/blocks/aims.mjs`), and the server gets a click on that side, as from a 26.4.1 client. It decides as ever, so nobody builds into a mob or into themselves. The block is there after a round trip, with its sound and the swing of the arm |
| **1.8.0 can click on such a stand.** Markers came in 1.8.1, and all of 1.8 speaks one protocol | The first click on one tells. Then that player gets the stand-ins alone, as before, and the server never hears of the click (`Laid.unwanted`) |

### In the hand

An item that wears out does nothing by itself when it is used. The server does all of it, and the player sees that a round trip later: the block, the
boat, the water out of a bucket, with its sound and the swing of the arm ([`own_hands.calx`](../../engine/own_hands.calx)). For most things that is
soon enough. The rest (`restsFor`; [ITEMS](../ITEMS.md) counts them) goes in two forms. In the slot of the hotbar that is chosen, and in the other hand, it is
its usual stand-in, and everywhere else itself: in the rest of the hotbar, the inventory, every window, a frame, on the ground and in the hands of others. That is for:

- **Blocks that go as a block and can be stood on.** Who bridges a gap steps on the next block before the server has answered, and would fall if it
  weren't there yet. A torch, a flower, a sign, a button or a sapling can wait for the answer, so those have their look in the hand too, as has
  a block that goes as something else anyway, such as a lantern (glowstone dust) or a candle (a dye).
- **Food and drink**, which the player's own game holds to the mouth, and suspicious stew. It could be itself until the button is down and its stand-in from then on. But the game hears of that a round trip later, begins the bite again and dips the hand twice, at every bite.
- **Explorer maps**, which 26.3 made items of their own. The game draws what is on a map in the hand, and in a frame too. So in a frame one is its stand-in as well (`EntityMetadata` in `steps/s777_778/clientbound.calx`), as the item that belongs to a map is the only one the game draws there. On its way there and back (`whole.calx`) a map goes as it does in the hand, or a creative player who moves one without a number would give it number 0.
- **Wind charges**, which rest after each throw. The game shows that on every item of a kind, so on every stack that goes as that tool.
- **Beds that aren't red**, up to 1.11.2. Those games know one bed, and it is red. A click with it is done for them, and with a tool they would go on to the other hand, where a torch may be (`ItemBed.onItemUse`, *read in the 1.9.4 and 1.11.2 jars*). Everywhere else a bed is the newest game's, both halves in one model (`bed` in `shapes.js`). The red one is the game's own flat picture.

What lies in a loom or a stonecutter goes twice, first as its stand-in and then as itself (`LOOK` in [`window.calx`](../../engine/types/window.calx)). These games have neither, so Refract shows them in a chest with
all that can be made (`steps/s767_768/choices.calx`), and that step has to know what lies in it. A tool comes from the step above and hides it.

[`hand.calx`](../../engine/steps/s777_778/hand.calx) keeps what the server has said is in the player's 46 slots, and which one is chosen. When the player or the server chooses another, both slots
are sent once more, each in the form it has now, and so is a slot after a throw and the two of a loom. It keeps nothing for a game without a pack, or with one from 1.14 on.
What that costs a player:

| | |
|---|---|
| Choosing a slot | It takes a round trip until the item there is its stand-in. A click on a block before that shows nothing by itself, but reaches the server, which puts the block down |
| A click on the item in the chosen slot, or one put there | The picture on the cursor or in the slot is the other form until the server has answered, as after any click there |
| Putting more on the same | As for every item here that stacks ([further down](#in-the-hand)): the count is wrong until the server has answered |
| In creative | The game moves items by itself there. What went to or from the hand gets its form when the inventory is closed |
| The recipe book of 1.12 | It has its recipes built in and counts what the game sees, so newer planks and the like in the inventory don't light one up. Clicking it works all the same |

**Why a block isn't itself in the hand until the player begins to build.** Then only the first block of a row would come a round trip late, and the hand would change once.
But the first block is often the one that can't be late. Who jumps to put a block under themselves is more than a block high for five ticks, from
the third to the eighth (0.42 up, less 0.08 and 2 % each tick). With 100 ms of delay each way the server's block is there four to five ticks after the click, so only a click in the very first of them
would do, and after any later one the player falls into the block. Changing to the stand-in at the jump comes too late in the same way, for the server hears of the jump
a tick after it and its answer takes those four to five ticks too. Changing before that, for everyone who stands at an edge or sneaks, makes the block in the hand change its picture
again and again while the player only walks about. So it stays its stand-in. This was worked out and not played.

A game goes through all the lines of a model each time it draws the item. So these aren't all on one: the diamond pickaxe, axe, shovel and hoe
have a share each (`SHARES`), some 130 to 160. Items without a stand-in in the hand go as a stone sword, or those that stack as a diamond or an iron
sword (`STACKS`), some 120 to 150 as each.

Up to 1.21.3 a stand-in has one look, whatever state the item is in: a recovery compass points one way, and a
bundle doesn't show whether there is something in it. From 1.21.4 the pack has the newest game's own item
definitions, which say what changes the look.

**A spear has two pictures**, a thick one for a slot and a long, thin one for the hand, and those games have one model for both. So ours has both in it, across from each other (`SPEAR` in `shapes.js`), and what a game
does to a model in each place hides one of them. In a slot, in a frame and on the ground the spear is looked at from its tip and pressed next to flat, and the picture for the slot is made four times as large. In
the hand that one is pressed together instead, and lies inside the head. The spear is as thick there as 26.4.1's by 24 copies of its picture, one behind another. With sides of its own, as the game gives a picture, it
was a dark block over every slot, frame and spear on the ground, because one looks at those from the tip (run 52187087893). A copy has no width from there, and in the hand the light on a side is that on the front.
Seen beside 26.4.1 in Mojang's own 1.9.4, 1.12.2, 1.16.5, 1.21.3, 1.21.4 and 1.21.10 (scene `charging-spear.json`, run 52189551989, every picture looked at).

What is pressed that flat has the wrong light in a frame and on the ground up to 1.20.4: 1.9.4 and 1.12.2 draw it as bright as its picture is, and 1.16.5 at some 60 % of what it should be. So up to 1.21.1 a spear
that lies somewhere is an item of its own in the table (`LYING` in `data.js`), with the newest game's flat model for a slot.

The newest game also lifts the arm that holds a spear, by 26 degrees more than with a sword, and older ones don't: there the
spear is turned by as much, up to 1.21.10. While somebody charges with one, the arm of 1.21.2 to 1.21.10 is that of a raised shield, and from 1.21.4 on the spear has a model for that too, which points along
the look (`HOLDS` in `files.js`).

Older games know no such model, and up to 1.21.1 no arm either. What they show held up when somebody uses it is a shield, and that has another model while it is. So up to 1.21.3 a spear in somebody else's hand goes as a shield (`GUARD` in `data.js`) that looks like the spear at rest,
and like the charged one while it is held up. The player's own stays what it was, since a shield in their hand would block and slow them. Three things about it:

- Up to 1.10.2 the game colors a flat picture on a shield like a banner, by the number of the stack (`ItemColors`, 1.10.2 jar), and a charged spear was blue (run 52195184537). One with sides of its own isn't colored.
- The shield's own model has to be in the pack for this, as the older game has it. The newest one holds it another way in some places (`asOlder` in `files.js`).
- Up to 1.13.2 the arm goes down when the stack in the hand is another one, which it is after a hit that wears the spear. So the client hears again that it is in use (`steps/s404_477/hands.calx`).

Seen beside 26.4.1 in Mojang's own 1.9.4, 1.10.2, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.20.4, 1.21.1 and 1.21.3 (`charging-spear.json`, run 52196985870, every picture looked at).

The player's own arm is another matter. A game that hears that its player uses something walks at a fifth of its speed, where a charge does nothing on foot, so it isn't told (`engine/steps/s773_774/spears.calx`), and
nothing in a stack makes it use a sword without that. But from 1.21.4 on an item definition can ask for a key: a spear that is selected and has `key.use` down is drawn as in the newest game's `SpearAnimations.firstPersonUse`, after its
first second, and from outside it lies along the look in the fist of the arm that hangs down (`OWN_CHARGED`). It also does while the button works a door, and not for a spear in the other hand, since the definition can't tell what is used.
Seen beside 26.4.1 in Mojang's own 1.21.4, 1.21.5, 1.21.8 and 1.21.10 (`charging-spear.json`, runs 52191268871 and 52193283184).

Up to 1.21.3 no model can ask for a key. There the stack in the player's hand gets another look from when the server says that they use it until it says that they don't (`uses_now` in `engine/steps/s777_778/hand.calx`),
and in that look the spear is held as from 1.21.4 on (`OWN` in `data.js`). It comes a trip to the server and back after the button. The hand goes down and up again for some 0.3 seconds both times, as it does for any other
stack (`ItemInHandRenderer.tick`, 1.16.5 and 1.21.1). Up to 1.12.2
the spear's name comes up over the hotbar too, as for an item just taken in hand. Up to 1.21.1 the server hears that the button is up from the client's next moves, and one that stands still has none, so it is asked in every tick
([how](../steps/notes/s773_774.md#spears)).
Seen beside 26.4.1 in Mojang's own 1.9.4, 1.10.2, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.20.4, 1.20.6, 1.21.1 and 1.21.3 (`charging-spear.json`, run 52197252571, every picture looked at).

**On 1.9 to 1.13.2 the bar stays when a player raises a spear.** A golden sword has only 32 uses, too few for the bars of both a sword and a spear. A diamond sword has 1,561. The pack has room there for all seven spears, up and down, and the netherite sword. Each picture has three uses in a row so that a hit or a dig in the player's game leaves the same picture until the server answers.
A rider's spear goes as a shield while charging. The 336 uses of a shield leave 24 stretches of 14 uses. Each fits the seven spears and the shield itself, both at rest and held up. In all 17 client jars the call that wears a shield is in the part of the hit that only the server handles.
The step from 1.21.11 to 1.21.10 reads the mark on the sword just as on a shield. That is how it knows when a click is a stab.

**On a mount** nobody is slowed, so there the game is told, and holds the spear up by itself: with the arm, at the click, and until the button is up. What it holds is what somebody else's spear is (`GUARD`), so from 1.14 to 1.21.3 both spears at hand
are shields for as long as the player rides, with the wear of the spear on a shield's scale. From 1.21.2 on a sword can say that it is held up (`consumable`), so 1.21.4 to 1.21.10 need no other item. Before the eyes it is where the newest game has it (`HELD_UP` in `files.js`). When a rider gets off with the button down, the game is told that nothing is used, and what is said above goes from there.
Seen beside 26.4.1 in Mojang's own 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.19.4, 1.20.4, 1.21.1, 1.21.3, 1.21.4, 1.21.8 and 1.21.10 (`spear-on-a-horse.json`, run 52437374488, every picture looked at), and in 1.14, 1.14.4 and 1.15.2 once more since a spear stays up there after a hit (run 52438677547). From outside it points 18 degrees higher than there, as those games lift a rider's arms, and it doesn't sink as the charge wears off.

The newest game's arm also follows the head (`SpearAnimations.thirdPersonHandUse`, 26.4.1) and an older one's the body, so there a spear leans to the side while somebody looks over their shoulder. A model can't know of that.

**A trident is held up as a spear is, up to 1.12.2** (`TRIDENT` in `shapes.js`). Its bar stays in sight because the diamond sword has room for it at rest and raised, along with the spears.
There are 24 steps of wear on it. Using the iron sword for both pictures would put the bar of a copper sword two pixels off at 139 uses gone.
1.13 is the first game with one, and has it as boxes in the hand and as a picture in a slot. So ours has both, across from each other
like a spear's. The boxes are nine times as wide and as deep as they should be and the hand presses them together, since the picture then is thinner than half a dot and lies inside the widest of them. The tips are open, or they would hide the picture in a slot. While somebody aims it goes as a
shield too (`GUARD`), and while the player does it is the look for their own (`OWN`), with the same trips to the server and back.
The newest game lifts the arm straight up over the head to throw. Those arms are held as with a shield, or hang down, so the trident is turned in the fist until it points where it does in 26.4.1, and goes through the fist
at the same spot of its pole. It is lower by the length of an arm.
Seen beside 26.4.1 in Mojang's own 1.9.4, 1.10.2, 1.11.2 and 1.12.2 with 100 ms each way (`aiming-a-trident.json`, run 52278895419, every picture looked at), and thrown at a golem on 1.9.4 and 1.12.2 (`tridents-and-maces.json`, run 52278911679).

**A stack of an item that wears out.** Most missing items stack, and 1.9 to 1.13.2 only tell items apart that wear out
and so don't stack themselves. What these games do with such a stack was tried in Mojang's own 1.12.2 and 1.13.2 on 22 December 2026
(run 50959157353, 500 ms late each way, each picture of the swords read): ten stone swords that can't break, beside the same clicks with cobblestone.

| | What the player sees |
|---|---|
| The count, picking up all or half, putting in an empty slot, number keys, throwing one | As with cobblestone, on a slow line too: `guess.calx` knows these clicks, so an answer that says nothing new is kept back ([measured](TESTING.md#clicks-on-a-slow-connection)) |
| Putting on more of the same, one or all, shift click onto the same | Wrong until the server has answered, such as 9 for 10, then right |
| Spreading by dragging | The same: one in each slot until the answer, then the right numbers |
| Picking up from the ground, with some of the same in the bag | As with cobblestone: 32 and 20 are 52 in one slot, 40 and 30 are 64 and 6 |
| Creative, putting on more of the same | One is left in the slot and the pointer has all the others, 1 and 63 for two halves of 32, and it stays so: there the game itself says what is in each slot |
| Creative, spreading by dragging | One in each slot, and the rest stays on the pointer |
| Creative, shift click with some of the same in the hotbar | It goes in a free slot |
| Use on a block, with an empty other hand | Nothing by itself, and the server hears of it |
| Use on a block, with a torch in the other hand | The game goes on to the other hand, because the first one's item did nothing. Calcite leaves that out where the real item took the click ([CALCITE_LIMITS](CALCITE_LIMITS.md)) |

In creative nothing is lost and nothing comes out of nowhere. The server had the right count after each of these in Mojang's own 1.9.4, 1.12.2 and 1.13.2 on 28 December 2026
(`stacks-in-creative.json` with raw iron, runs 52237607372 and 52237611329 with 100 ms each way, the pictures of 1.12.2 and 1.13.2 read). A stack that the server puts in the bag while the
creative inventory is open can be there twice after it was moved. That is the game's own: with cobblestone
these three do the same on Mojang's own servers of their versions, without Refract (run 52238718791: 128 for 64 twice and 84 for 52), and on Calcite without the pack (run 52237614451).

### Windows

Seven windows that older games lack look like themselves with the pack ([which, and up to when](../WINDOWS.md)). A game draws every window's background from a file of its own, and
can't be told to draw another. But an item in a slot is a model, and a model may be larger than its slot. So such a window opens as a chest of three rows, whose player's slots are where
they always are, and one item in it has a model that is the whole window ([`windows.js`](../../tools/textures/windows.js), [`pictures.calx`](../../engine/types/pictures.calx)):

- **It is cut from Mojang's picture**, copied into the pack as it is. Up to 1.13.2 the part of the picture that has no window in it is gray instead of empty, which nobody sees, but [a game loads it faster](#how-long-a-game-loads). A window's own slots are seldom where a chest has them, so the picture is laid in parts: each of its slots over the nearest of
  the chest's, and what is between them moved along. Most of all in the loom: what goes in stands 5 to 15 pixels farther left and 10 lower, and its choices have 18 pixels each, not 14.
- **It lies in the first slot that the window has no use for.** A game draws the slots one after another, and a picture that came later would hide the items before it. So it is pushed back as well, and
  what lies on it, such as the red cross over an arrow, less so.
- **What changes is an item too:** the slots of a crafter that are off, its lit arrow, the chosen pattern, the bar beside the choices, and in an empty slot what belongs there. There are 77 pictures.
- **Clicks on it do nothing.** The step that shows the window (`Board` in [`window.calx`](../../engine/types/window.calx)) knows which place stands for which of the server's slots. A click on
  another is answered with the whole window, as any click is in a window shown as another.
- **It is told apart as every item is** ([below](#how-it-works)): by a number in `custom_model_data` on a knowledge book, which survival players can't get, from 1.21.2 on by a model of its own, and
  up to 1.13.2 by the wear of a chainmail helmet that can't break. A real helmet that can't break, which takes a command, goes without its wear and stays a helmet.

What each game does otherwise, found in Mojang's own:

| | |
|---|---|
| Before 1.15 | An item that faces the player is lit from above and too dark. The picture leans back by 30 degrees and is as much higher, and has its right colors then |
| 1.15 to 1.21.5 | It is 1 % darker than the rest of the window (196 for 198), as every flat item there |
| From 1.21.6 on | What reaches out of a slot is cut off. The pack's item definition says it may (`oversized_in_gui`) |
| All | A small empty box shows where the mouse is on the picture up to 1.20.4, as on any item without a name. Later ones can hide it |

**A player without the pack** has the windows they had before, and so has one whose server has a pack that changes the same item's model. The game says when it has loaded the pack, and until then no picture is sent.

### No clouds up to 1.16.5

With `whole_height = false` these games see the world 64 blocks too high and draw their clouds at a height of their own, which comes to one block above the sea
([the step's notes](../steps/notes/s754_755.md#clouds-horizon-and-void-fog)). On a beach, in a swamp and on a boat a player stood among white boxes. No packet moves the clouds, but what
they look like is a picture, `textures/environment/clouds.png`, and the game leaves out whatever is see-through in it. So the packs have a picture there with nothing in it, one of Minecraft's own
(`redstone_dust_overlay.png`; `clearSky` in `tools/textures/files.js`). The sky is then as with the game's own setting *Clouds: Off*.

With [the window that moves](WHOLE_HEIGHT.md), and with [`true_heights`](../../plugin/README.md#true-heights), the clouds hang where they should, so there the packs leave them alone (`Settings.leaves_clouds`).
A pack is known by its SHA-1, and one with clouds is another pack for each of these versions. So it has the same picture under a name no game asks for, `textures/environment/unused.png`, which is just as long
(`textures.recipe.recipe`). Nothing else differs, not the size and not where anything is in it, so all the recipe says goes for both, and Refract only has a second SHA-1 for each (`textures.looks.Pack`).
Which of the two a server makes is settled when it starts (`plugin/clouds.calx`), and a player's connection sees it by the address, which ends in the SHA-1. Who changes the setting has the packs made once more, and
players download theirs again. *Seen* in Mojang's own 1.8.9, 1.12.2 and 1.16.5 with the pack (`tests/harness/scenes/clouds.json`): from y 101 the clouds are overhead with `whole_height = true` (run 51628583427), and there are none
with `false` (run 51628595075).

## 4. Shape and behaviour

The game takes everything but the picture from the carrier: what you bump into, the outline, how long it
takes to dig, the sound, and what a click does before the server has answered. This rules out:

- **another shape:** a stair on a note block would look like a stair and stop you like a cube;
- **a carrier that opens or does something** in the game's own prediction, such as a wooden trapdoor for a flat thing;
- **see-through blocks on solid carriers**, above.

A plant can stand anywhere, though: the game leaves it to the server to break one on the wrong ground.
An item's carrier has to be one the game lets be put down where the real one goes. A 1.8.9 game takes no dead
bush on grass and refuses by itself, which is why leaf litter is a brown dye there without the pack
([MAPPINGS.md](MAPPINGS.md)). The pack's carrier can be put down as well.

It also shows in small ways. Moss on a note block digs at a note block's speed (hardness 0.8, not 0.1)
and sounds like wood. Leaf litter on a pressure plate has a thin outline where the real one has a slightly
taller one, and it can be walked through, as it should.

## 5. Whose textures

This is a reading of the terms by a program, not legal advice. The repository and the published plugin have no
Mojang assets today, and neither option below puts any there.

What Mojang writes, in the [EULA](https://www.minecraft.net/en-us/eula):

> you must not distribute anything we've made unless we specifically agree to it. By "distribute
> anything we've made" what we mean is: give copies of our game software or content to anyone else

> By "Mods," we mean something original that you or someone else created that doesn't contain a substantial
> part of our copyrightable code or content.

and in the [usage guidelines](https://www.minecraft.net/en-us/usage-guidelines):

> Our assets, we mean the code, software, graphics, textures, images, models, sounds and other audio
> from any of our games

> Do not redistribute our games or any alterations of our games or game files

| | A. We draw them | B. The operator's server builds the pack from Mojang's client |
|---|---|---|
| Look | Close, never the same. As good as the time spent | Exactly the newer game's |
| Work for us | Two parts: the engine's list of carriers, the same for both, and the drawings. 1.16.5 needs some 180 blocks and 700 items, many of them variants of one another | The list of carriers and a tool that fetches the client from Mojang, takes the pictures out and turns newer model files into older ones |
| Work for the operator | The setting | Runs the tool, agrees to the terms, hosts the result |
| What is clear | We may distribute something original | Fetching the client from Mojang is what the terms ask for: downloads must "come from a source that we authorize" |
| What isn't | The EULA also claims the "look and feel" of a single block. A lookalike drawn from scratch is common in resource packs, but not named as allowed | **The server then gives copies of Mojang's textures to its players.** The text above forbids that without a "specifically agree", and has no exception for players who own the game. Not clearly allowed, and the operator carries it |

A third way, a pack the *player* builds from their own game, avoids the question. It needs the player to
install something, which is what Refract is there to avoid.

## 6. Size and time

| | |
|---|---|
| A pack | 6.9 to 7.4 MB with 13,900 to 15,100 files on 1.9 to 1.12.2, 5.8 MB on 1.13.2, 4.5 on 1.14.4, 4.2 on 1.16.5, 3.5 on 1.18.2, 2.9 on 1.20.1, 2.6 on 1.21.1, 1.5 on 1.21.11 and 0.1 on 26.3. 1.8.9 has 0.6. In 0.3.0, without the shapes of newer mobs, 1.9.4 had 4.1 MB and 1.16.5 2.3, most of it the models of displays. A game fetches it once and keeps it |
| Fetched on the first start | 3 MB in 29 parts, out of a client of 42.6 MB |
| On the server's disk | 104 MB, every version's pack, and 7.1 MB in the pieces they are made of |
| In the plugin | 7.5 MB before the file is packed: the recipe for the packs and the table of what to send as what |
| From the server's start to finished packs | 27 to 31 s on GitHub's machines, Linux, Linux ARM64 and Windows (run 52280938025), with 546 steps. It is 591 now, two seconds more, 304 of which change files, most of them the shapes of newer mobs and since the last ones [their pictures](#how-long-a-game-loads). Happy ghasts and glow squids up to 1.19.3 add seven to that (counted in `making.calx`). For a while on 28 December 2026 it was 38 to 39 s and 757 steps (run 52218972255), when each mob took a step of its own. Before the shapes it was 2.3 s, some fifty ticks, and 2.8 s with eight times as many programs running as the machine has cores (run 51060302527). Since 1.9 to 1.13.2 have the newer blocks and food too it is some seventy ticks, 3 to 4 s in run 51193965111. The models of displays over stand-ins made it 88, smaller steps 117, the models for armor stands 138, and those of 1.9 to 1.13.2 and of whole fences 185. With the recipe that has everything worked out it is 134, 6.7 s (counted in `making.calx`, not measured on a server). It was 18 s up to 0.2.0. Starting and joining don't wait |
| What a step of making them takes on the tick | 1.7 ms at most on twelve of GitHub's machines ([each kind of step](#in-small-steps)), of the 10 ms Calcite gives a plugin. After five faults in a minute Calcite turns a plugin off, and [a step that is lost](#how-it-works) is taken again in smaller ones |
| Looking into a server's own pack, on 1.20.4 and 1.21.1 (`own-pack.js`, run 51072477745) | 0.7 seconds after the player joined for a pack with 100 to 2,000 files, 1 second with 10,000 and 2 with 40,000. The longest call took 4.4 ms. In one call, as it was before, it took 5.2 to 6.6 ms with up to 10,000 files, and with 40,000 it was dropped and the player waited 30 seconds for nothing (run 51068821391) |
| Making one pack of the server's own and ours, on 1.8.9, 1.12.2, 1.13.2, 1.16.5 and 1.20.1 (`own-pack.js`, runs 51073023857, 51073682085, 51075857844 and 51081175096) | 0.9 to 1.3 seconds after the first player joined for a small pack, 5 to 6 seconds for 7.5 to 10 MB with 30,000 to 40,000 files. The longest call took 4.3 ms, and 5.3 on 1.13.2. Since 1.9 to 1.13.2 have nearly every newer item in its own look it is 6.2 to 6.9 ms there and as before on the others (run 51197459529), at a join on a server without a pack of its own too: when the client says it has the pack, the first of what was held for it goes out in the same call, the stonecutter's recipes with it. A player's packet may take 20 |
| Handing it out, on a server with players on 1.16.5, 1.20.1 or 1.8.9 (`joined-load.js`, runs 51076634910, 51079443914 and 51205492553) | A pack of 1 MB is made in 0.7 seconds, 10 MB in 2.4, 25 in 5.3 and 50 in 10. Of 48 players who fetch it at once from the server's own port all get it, the last after 0.8, 5.9, 14 and 29 seconds, because Calcite sends 80 MiB a second at most, to all together. Meanwhile the ticks take as long as before and somebody else joins in the same 0.4 seconds. The server has 118 MB of memory in use before anybody has joined and 168 with all of that going on, with 50 MB as with 10 |
| Putting many files into one pack, for players on 1.8.9, 1.12.2, 1.13.2 and 1.20.1 (`own-pack.js`, runs 51207719565 and 51208205265) | A pack of 40,000 files and 10 MB takes six to seven seconds from the first player on, one of 64,000 files seven to ten. The longest call of the plugin is as long as on a server without a pack, 3 to 8 ms, whatever the number of files. A zip has room for 65,534 files, the newer textures included: with 64,000 of the server's own there is no room left on 1.12.2 and 1.13.2, so those players get the server's own alone. Now that stairs, wool and the like are in Refract's own, 1.9 to 1.12.2 have room for some 55,000, and it takes 3.2 to 5.2 seconds on 1.9.4 to 1.13.2 with 100 files and 8.6 to 10.5 with 40,000, in calls of 8.7 ms at most (run 51334267754) |
| Limit in the game | 50 MB on 1.8.9, 100 MB on 1.16.5 |
| Joining, no pack offered | No change |
| Joining, answered at once | 25 to 90 ms from the offer to the first chunk, with a bot on the same machine |
| Loading in a real 1.9 to 1.13.2 | The game stands still, 2 to 4 s on 1.9 to 1.12.2 and 4 to 6 on 1.13.2 on GitHub's machines, which have no graphics card. [What it takes and why](#how-long-a-game-loads) |
| Loading in a real 1.8.9 to 1.21.4 | 2 to 5 s from yes to loaded, but 9 to 15 on 1.16.5, on a CI runner without a graphics card. [By version](#a-join-from-the-click) |
| Later joins | The file is kept under its hash or address and not downloaded again. The game still reloads |

Refract holds back what the server sends between the offer and the answer, 30 seconds at most. A chunk
that left before the answer would keep the old look until it is loaded again, or sent once more ([below](#how-it-works)).

### How long a game loads

Up to 1.13.2 a game stands still from the player's yes until it has loaded the pack, and up to 1.12.2 it [answers nothing meanwhile](#2-other-packs-refusals-and-failures). From "Reloading ResourceManager" in its log to when it reads again, in Mojang's own games, the two packs in turns on the same machine:

| Seconds, two visits with each pack | Intel Xeon 6975P-C | Intel Xeon 8573C | AMD EPYC 9V45 | AMD EPYC 9V74 | AMD EPYC 7763 |
|---|---|---|---|---|---|
| Before the pictures were laid out, and since (run 52292530363) | 1.12.2: 5.3 and 2.9 | | 1.9.4: 1.9 and 1.8. 1.11.2: 2.3 and 2.2. 1.12.2: 2.3 and 2.1 | | 1.9.4: 3.1 and 2.8. 1.13.2: 6.6 and 6.0 |
| 0.3.0, and since (run 52292526817) | 1.9.4: 1.7 and 2.7. 1.12.2: 1.9 and 2.9, on two machines. 1.13.2: 3.5 and 4.6 | 1.11.2: 2.5 and 3.8 | | 1.9.4: 1.6 and 2.2 | |
| 0.3.0, and before (run 52283468634) | 1.9.4: 1.7 and 5.1. 1.12.2: 1.9 and 5.2 | | 1.9.4: 1.3 and 2.0 | 1.10.2: 1.6 and 2.4. 1.11.2: 1.9 and 2.8 | 1.9.4: 2.1 and 3.1. 1.12.2: 2.5 and 3.5 |

`loadedMs` in the report of a visit stops when the picture is put together, before most of this. On a slow computer the first load took up to 18 s with the packs before, and once over 20 (run 52255659682). That hasn't been tried again.

**The large picture.** Such a game puts every picture that some model names on one, and makes four smaller copies of that for what is far away. From 1.9 to 1.12.2 that is the most of it: each dot of a copy takes four powers (`Math.pow`), and a power of nothing, which is what an empty
dot asks for, takes 118 to 276 ns on GitHub's Intel processors and 11 to 32 on its AMD ones, in the Java these games come with (8u202). In the game an empty dot was 1.1 µs on Intel. That is why the same pack took 5.2 s on one machine and 2.0 on another, and why
a time says nothing without the processor it is from. 1.13.2 makes the copies another way and hardly notices. What it takes is for the models and the files, by thread dumps (run 52282898560).

| Dots on the large picture | 1.8.9 | 1.9.4 | 1.10.2 | 1.11.2 | 1.12.2 | 1.13.2 |
|---|---|---|---|---|---|---|
| The game alone | 0.21 million | 0.23 | 0.23 | 0.23 | 0.24 | 0.30 |
| With the pack before, on 28 December 2026 | 0.26 | 4.18 | 4.12 | 3.96 | 3.92 | 3.76 |
| With the pictures laid out | 0.26 | 2.56 | 2.54 | 2.39 | 2.35 | 2.27 |
| With happy ghasts and glow squids too, as it is now | 0.26 | 2.74 | 2.72 | 2.57 | 2.53 | 2.44 |
| Empty ones in the first copy, which has a quarter as many, before | 0.02 | 0.66 | 0.65 | 0.63 | 0.62 | 0.59 |
| and now | 0.02 | 0.10 | 0.10 | 0.08 | 0.08 | 0.08 |

**What is done about it** (`tools/textures/packing.js`, `laid_out` in `engine/textures/picture.calx`). The models of a mob show about a quarter of its picture, and these games take only square ones, so most of what they made copies of was never seen. Now `build.js` finds out which sides the
models of each shape show, lays them out next to each other on the smallest square that holds them, and the recipe says where each went (section 15). The server cuts the pictures, and the models it makes say the new places. Shapes that share a picture share the layout, and
so do the colors of one picture, a hurt mob's red among them. Each piece begins at an even dot, because the first copy takes two by two. The pictures themselves are as they were: the same dots in the same faces.
The windows are filled too: a window takes less than half of its picture, and the rest was empty (`windows.js`, `solid_behind`). On an Intel Xeon 6973P-C that alone made 1.9.4 stand still for 2.7 s instead of 3.1, and on AMD's processors it made next to no difference (run 52295411845).
That is 45 steps more than before for all packs, and no longer ones. Eight servers with a tenth of the time got their packs in 30 to 136 s, half of them in 68 or less (run 52298860796). Sixteen with the packs before took 94 to 199 (runs 52294454707 and 52297003928). Two things made that slower at first, up to 283 s,
and both are mended: pictures that are laid out were weighed too light ([weights](#in-small-steps)), and a whole step takes about 1.0 ms there, so one was lost each time the steps had grown back. Now they only grow back to half.

What is left between the pieces has a color of the picture and isn't empty, for the powers' sake. Nobody sees it. A face ends a hair inside its piece, and what is worn or held is drawn from the large picture itself, never from a smaller copy
(`setBlurMipmap(false, false)` around it, *read in the jars* of 1.9.4, 1.12.2 and 1.13.2). *Seen* as well, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 (scene `thin-parts-in-snow.json`, runs 52292488059 and 52292492754, beside the packs before in 52290948348 and 52290952581): with the setting for smaller copies
at 4 and at 0 a creaking and a bogged are the same to the dot, 4, 30 and 60 blocks away, while the snow around them changes. Beside the packs before, 200 of the 161,700 dots around them differ near by, all where one dot of the picture meets the next, and 4 of 2,232 at 30 blocks. The single dots that stood beside the edges of
a mob's parts are gone, 4 around those two and none now, because what lies beside a piece in the picture is the piece's own edge. A pack of the player's own or of the server's changes nothing about it (runs 52292497397 and 52292501748). The seven windows are the same to the dot, but for the shine that moves over an enchanted sword (run 52297008438 beside 52296262358).

**A side that is lost is a hole in the mob**, and a model just leaves out what has no place on its square. So `build.js` counts the sides of each model before and after, and stops when one is missing (`lost` in `packing.js`). That happened to the happy ghast, whose picture and harnesses have
twice as many dots each way as its model counts (`finer` in `picture.calx`): three of its six sides were gone, *seen* on 1.9.4, 1.12.2 and 1.13.2 (run 52367870740), and nothing in `ci` said so. It is whole since (run 52381958426).

**The limit.** `packing.test.js` fails in `ci` when a game up to 1.13.2 has more than 2.8 million dots on its large picture, or more than 110,000 empty ones in the first copy. `build.js` counts both and writes them to `made.json`. A new mob needs nothing by hand, as its picture is laid out like
the others. If the test fails, look first for a picture that isn't laid out: an item of its own, with much around it that nobody sees. Fill that as the windows are (`solid_behind`), or cut it. Raise the limit only with times from Intel and AMD beside it.

**What is left** over 0.3.0 is the number of models and of pictures, 12,000 and 1,800 on 1.12.2: [ROADMAP](ROADMAP.md).

### A join, from the click

*Measured* in Mojang's own games by the scene [`waits`](REAL_CLIENTS.md#how-long-a-player-waits-for-the-packs) on 31 December 2026 (runs 52972140302 with the pack and 52972144236 without), in seconds, one of GitHub's machines each, without a graphics card. Which processor each had wasn't noted then.
"Later" is the mean of three times out to the list of servers and in again. A server has the player in its world 0.7 to 0.9 s after the click on every one of them, with the pack and without.

| | 1.8.9 | 1.12.2 | 1.13.2 | 1.16.5 | 1.19.3 | 1.20.1 | 1.21.4 |
|---|---|---|---|---|---|---|---|
| From yes until the pack is loaded, first visit | 1.9 | 2.4 | 3.5 | 15.0 | 3.9 | 2.4 | 2.1 |
| The same, later | 2.3 | 3.6 | 4.4 | 9.6 | 4.9 | 3.3 | 3.1 |
| From the click until the game is on the screen, later, with the pack | 5.9 | 7.3 | 8.3 | 13.5 | 9.4 | 7.5 | 7.2 |
| The same without the pack | 5.1 | 4.8 | 4.8 | 4.8 | 6.4 | 5.4 | 5.8 |

Without the pack some 2 s of the 5 are one picture, the first of the world, which such a machine draws without a graphics card (thread dumps, run 52976442049). A player's computer has one.

**1.16.5** is the slowest by far, and was again on another machine: 15.6 s first and 9.1 later (run 52976442049). From 1.14 on a game shows its loading screen meanwhile and doesn't stand still. By its thread dumps it reads files and models for some 3.5 s in several threads, makes sprites and their
smaller copies for 2 to 3, puts the models together for 2 more, and then hands the large picture to the graphics card, which is 4096 by 2048 dots there and 1024 by 1024 without the pack.

The size of that picture isn't the reason: 1.19.3 has one of the same size with the pack, for nearly as many pictures of mobs, and loads it in half the time. Up to 1.13.2 the pictures of mobs are
[laid out closer](#how-long-a-game-loads). From 1.14 on that would take away 0.86 of the 1.58 million dots that 1.16.5 has of mobs (counted on 31 December 2026). It isn't done, as nothing says that a player would wait less.

## How it works

**Items.** Every item of 26.4 an older game lacks goes to it as today's stand-in, with a mark that tells the game which
model to draw. Up to 1.21.1 that is the number 14000000 + the item's 26.4 ID in `custom_model_data`, and the pack
has the stand-in's own model again with one line more for each number. From 1.21.2 it is the item's name in
`item_model`. The mark comes off again when the client sends the item back.

From 1.14 to 1.19.3 a block has one more number, 500000 higher, and every block those games know themselves has one from 14600000 on. The model behind it is as large on the head of a stand as the block is in the world. Only the
displays of plugins and maps go with these ([`full.js`](../../tools/textures/full.js), [notes](../steps/notes/s761_762.md)).

From 1.21.2 on what a recipe takes has that name in the recipe book as well (`shown_of` in [`values.calx`](../../engine/steps/s777_778/values.calx)). The server names a set of items there, which has no room for a look, so
a set with a newer item in it goes as its items one by one. From 1.13 to 1.21.1 an ingredient is a list of stacks, and each is the same as in a slot, with its name and its look (`write_ingredient` in
[`recipes.calx`](../../engine/steps/s767_768/recipes.calx)). Those games compare the item alone, so a look takes nothing away from what the book counts. 1.12 has its recipes built in and knows none of a newer item.

From 1.14 on an item can go as another one with the pack than without it, if that one is used more like it (`usedAs` in [`items.js`](../../tools/textures/items.js)). A cushion does: without the pack it is a
carpet, which looks like one, but which the game lays down by itself until the server has answered, and of which 64 go in a slot. With the pack it is an armor stand that looks like a cushion. The game leaves
that one to the server, and 16 go in a slot. When the pack comes late, or goes because the server sends one of its own, every stack is sent again and changes with it. A creative player's saved hotbar can have stacks from
a visit with the pack, so what a client sends in creative mode is read with the pack's looks even if it has no pack.

A shelf mushroom goes as an iron trapdoor from 1.19.3 on, which is what the pack shows the block as. The newest game puts a mushroom at the first full side in the way the player looks, facing away from it, and the older one does
the same with a trapdoor for the side that was clicked (`ShelfMushroomBlock.getStateForPlacement`, 26.4.1 jar, and `TrapDoorBlock.getStateForPlacement`, 1.19.3 to 26.2 jars). A trapdoor would be shut, so the item says how the block is to be: open and at the top, with a
signal, as `minecraft:block_state` from 1.20.5 on and as `BlockStateTag` before (`AT_THE_CLICK` in [`items.calx`](../../engine/steps/s777_778/items.calx)). The game gives the block that as soon as it is down, before anything is drawn (`BlockItem.place`), so the mushroom is there at the click, and the arm moves.
On 1.14 to 1.19.2 the item is a hopper that a signal has locked, as its foot points to the wall that was clicked (`HopperBlock.getStateForPlacement`, 1.14.4 to 1.19.2 jars). On a floor or a ceiling, where no mushroom grows, the foot points down, and the pack draws nothing there (`CLICKS` in `clicks.js`).
Without that the item was a rabbit hide, which the game does nothing with. `placed-as.test.js` holds the item to the state the pack has for the block.

Wolf armor goes as a warped fungus on a stick up to 1.20.4, whose stacks can't say that they wear out, and on 1.14 and 1.15 as a carrot on one. Of what those games have, only a food on a stick wears out and does nothing by itself (`FoodOnAStickItem.use`, `CarrotOnAStickItem.use`), and the bar shows the
same share of its uses as the real one. But it steers a strider or a pig (`Strider.getControllingPassenger`, `Pig.canBeControlledByRider`), so wolf armor at hand is that of a horse again as long as the player rides, with the same look and without a bar ([`hand.calx`](../../engine/steps/s777_778/hand.calx)).

A spyglass is armor for a horse up to 1.16.5, as one of that goes in a slot and nothing happens when it is used. The server says when the player looks through it ([`spyglass.calx`](../../engine/spyglass.calx)).

A bucket with a sulfur cube goes as an oak boat before 26.2, and one with powder snow up to 1.16.5. An empty bucket, which it is without the pack, takes up the water it is clicked on until the server answers, and up to 1.20.4 sixteen go in a slot. Every other bucket pours something out or is drunk. A boat moves the arm at the click and leaves
the rest to the server (`BoatItem.use`), as the real one does with the cube (`MobBucketItem.emptyContents`, 26.4.1 jar). Where a boat has no room, as on a wall, the arm moves when the server has answered, and so does it without the pack. The sound comes then on all of them (`let_out` in
[`own_hands.calx`](../../engine/own_hands.calx)).

Five plants go down at the click in the same way from 1.19.4 to 1.21.4, on states that nothing else is on ([`clicks.js`](../../tools/textures/clicks.js)): a cactus flower and dry grass as ages of a cactus, a firefly bush as a grown acacia sapling, and pale hanging moss as an old weeping vine. Each of those stands where the plant does. When the server has
answered, the plant goes as what it always did, with its own form. A cactus stands on cacti and sand alone, so on dirt a player's game leaves dry grass to the server, which tells it of the sound and the arm (`BEHIND` in [`own_hands.calx`](../../engine/own_hands.calx)). In three places the older game puts down what the newest doesn't, and it is gone when the server
has answered: a cactus or a sapling in a flower pot, dry grass on top of a cactus, and moss below a weeping vine, which then looks like one with a leaf below. The game plays the sound of its own block at the click: wool for a cactus, grass for a sapling, a vine for a vine. The right one after it would be a second sound, so it isn't sent.

From 1.16 to 1.19.3 all cacti and saplings are lent to others. There the same plants go down as the vines of the Nether, which have 25 ages each to spare, and up to 1.16.5 so do dripstone, a sulfur spike, an icicle, a spore blossom and hanging roots, which those games lack. What stands is a twisting vine and what hangs is a
weeping one, as those stand on and hang from any whole side. On 1.19 to 1.19.3 a firefly bush is a propagule, which stands where the bush does. A twisting vine doesn't ask for sand or dirt, so dry grass and the bush of older games show for a moment on a stone too. A spike goes down on a floor at once, and hangs from a ceiling when the
server has answered. 1.17 has dripstone of its own, which the other two spikes still go down as there, so those are brown for a moment.

1.14 to 1.15.2 have no such vines, and their cacti, saplings and canes have other plants on them for good. There every plant goes down as birch leaves, which go anywhere and sound like a plant, each in one of the 13 states no birch ever has: `keptForClicks` in `clicks.js` takes those before anything else gets one. A spike
goes down as a plate of iron, which needs a block below it as a spike does. Leaves ask for nothing, so a plant that is put where it can't stand shows until the server has answered.

From 1.14 to 1.16.5 a big dripleaf goes down as a campfire that is out and has hay below it, which looks like any other that is out. The game turns it to the player and fills it with water where there is some. A lectern turns the same way, but the game leaves out the side of the block below one, and
the player would look into the ground there. Light goes down as a string that no game leaves like that, which stops nobody and shows nothing. A small dripleaf is two blocks high. Only doors and tall flowers put both down at once, a tall flower has no state to spare, and those of all doors show newer doors.

**A plant whose age is chance** says its age too. The game puts kelp, twisting vines and weeping vines down with one of 25 ages that all look the same to it (`KelpBlock` and `GrowingPlantHeadBlock.getStateForPlacement`, 1.14.4 to 1.21.3 jars), and the pack has other blocks on many of those. On 1.14 to 1.16.5
kelp was a dripleaf or a propagule in more than 20 of 25 cases until the server had answered, on 1.21.2 resin, and a twisting vine on 1.16 a cave vine in 4 of 25. So the item says `age=0`, which is always the plant itself, on the versions where one of the other ages is lent (`BY_CHANCE` in
[`items.calx`](../../engine/steps/s777_778/items.calx)). `placed-as.test.js` goes red when a pack takes an age that chance can give and the item says none. What this costs: a game up to 1.21.3 compares all that a stack says when the player middle clicks a block, so it no longer finds that plant in the inventory in survival.

From 1.9 to 1.13.2 a model can only go by how worn a stack is, and only for an item that wears out. So an item
goes as another that does wear out, its *base*, with a number of its own
([`worn.js`](../../tools/textures/worn.js), [`worn.calx`](../../engine/textures/worn.calx)):

- **It has no wear:** the stack can't break, so the game shows no bar, and its wear is the item's number. "Unbreakable" is
  kept out of the tooltip. The base is a stone sword, which does nothing by itself when it is used, or for an item that
  stacks a diamond sword: there are 182 to 234 of those, and a stone one lasts 131 uses. For one that is [its stand-in in the hand](#in-the-hand) it is
  a diamond tool. An empty list of attributes takes a sword's strength and speed away, and a weapon has [its own](MAPPINGS.md) there.
- **It is worn:** the base is the stand-in it has without the pack, such as an iron pickaxe for a copper one. The base's
  uses are cut in up to 24 stretches, more than the bar has pixels. Which stretch says how worn the item is, and where
  in the stretch says which item it is. A tool gets three uses there, because the game itself takes up to two off before the server answers.
  Leather armor gets one. In all 17 clients from 1.9 to 1.13.2 a hit returns before it can wear armor in the player's own game
  (`sa` in 1.9, `vp` in 1.12.2, `afa` in 1.13.2). A cap with 55 uses has room for 13 stretches. In each, copper takes the second number and netherite the third.
  A carrot on a stick has only 25 uses. Through 1.11 a rider can give a pig a boost and spend seven uses in the game before the server answers.
  From 1.11.1 on the game leaves that to the server. The pack repeats the pictures every seven uses so a boost leaves each item looking like itself.
  Of the uses from 1 to 7 the fungus takes 1 and 3, the brush 2 and 5 and the carrot 4, 6 and 7. The carrot stays on the same side of its last boost at 18 uses gone.
- **It is a real one of that base:** it goes as it is, but for a wear that would show it as another item. That is moved
  by a few uses, for this client only.

The stack's own wear, and what was put on it, is noted in the stack and undone when the client sends it back.

What else a sword is, for the items that aren't one (read in the 1.12.2 jar, and played in Mojang's own 1.9.4, 1.11.2, 1.12.2 and
1.13.2, apart from the crafting grid):

| | In that game | What is done |
|---|---|---|
| Hitting | 5 or 7 damage, slower than a hand | An empty list of attributes: a hand's. A weapon's own for a weapon |
| Wear bar, breaking | Wears by one or two at each hit or dig | Can't break, so neither |
| Tooltip | "Unbreakable", its damage and speed | Hidden, and none or the item's own |
| Digging | Cobwebs 15 times faster, leaves and plants 1.5 times | Nothing. The server decides, and the block comes back: a cobweb after one to two seconds |
| Creative | A sword breaks no block | Nothing. The click reaches the server, which breaks it, so it goes one round trip later |
| Two in a crafting grid | Up to 1.11.2 the game shows a repaired sword by itself | Nothing. The server says at once what the grid gives |
| Right click | Nothing, on a block, on an animal or in the air | The game goes on to the other hand, as with any stand-in that does nothing. Calcite leaves that out where the real item took the click |
| Cooldown | A goat horn and a golden sword share it | The sword has no action on a right click. The shield stays free |

The horn goes as a golden sword while it rests and as a shield in the hotbar and the other hand while it is ready. A bundle goes as a shield there too.
With a real shield in the other hand both stay swords in the hotbar so the shield can go up. On 1.9 to 1.10.2 the game dyes the first layer of a shield like a banner.
The pack draws the same picture on a second layer to keep the colors, as on leather armor.

Up to 1.12.2 the game reads its pictures with Java's own reader. That makes a gray one too bright, and one that names a single
color as see-through black there. The pack has those anew, with the same pixels in full color (`readable` in
[`files.js`](../../tools/textures/files.js)). Iron nautilus armor is one.

The game colors some items by itself, such as leaves and spawn eggs, and draws others by code, such as
shields. Where the stand-in is one of those, the item goes as another one, under its own name.

What armor looks like on a player or a horse is another matter. This is what each game goes by:

| Game | On a player, a mob or an armor stand | On a horse |
|---|---|---|
| 1.8 to 1.13.2 | The item. The stack gives only leather a color | A number: iron, gold or diamond |
| 1.14 to 1.19.3 | The item, as before | The item, and leather has a color |
| 1.19.4 to 1.21.1 | The item, and over it the trim in the stack. A pack can add pictures of trims | The item, without trims |
| 1.21.2 to 1.21.3 | The stack: `equippable` names a file in `models/equipment` | The same |
| 1.21.4 and later | The stack: `equippable` names a file in `equipment` | The same |

1.19.4 has trims only with an experiment, which Refract turns on (`update_1_20` in `engine/steps/s762_763`). No game before 1.20.5 draws armor on a wolf.

So up to 1.21.1 copper armor is iron armor as soon as the player puts it on. From 1.21.2 a stack can say it itself, in `equippable`, by the name of a file that lists a
picture for each layer. The pack has the newest game's files for copper (up to 1.21.8) and for the horse's layer of
netherite (up to 1.21.10), with only the layers the game knows, because it drops a file with one it doesn't. The stand-in
says `minecraft:copper`, and that comes off again too. Whatever else a server gives that look by name gets it as well. The
game has a `minecraft:netherite` of its own, for armor, and that stays: the horse's is `refract:netherite`.

Up to 1.21.1 the look goes with the item and nothing in the stack changes it, except an armor trim, from 1.19.4 on. So there copper
armor is iron armor with a trim, `refract:worn`, whose picture is the whole of the copper armor and hides the iron
([`trims.calx`](../../engine/textures/trims.calx)). The pattern isn't in the game's registry: 1.20.5 to 1.21.1 get it written out in
the stack, and 1.19.4 to 1.20.4 in its NBT. It comes off again when a creative player sends the stack back.

A piece with a trim of its own has no room for another, so its trim is `refract:worn_coast` in place of `minecraft:coast`: for each of the 18 patterns the plugin lays the picture of the pattern over that of copper
armor (`sheet` in `files.js`), and the game colors it. It changes only the eight grays a pattern is drawn in, and copper armor has none of them. Iron armor with a trim of iron takes the colors `iron_darker`, so those are
the plain ones there, and a trim of copper has the darker ones the newest game gives it on copper armor. A trim of resin looks like one of copper, as it does on all armor up to 1.21.3. The first step knows the
server's patterns and says in `equippable` which picture it is, and the one to 1.21.1 writes the pattern out. Seen beside 26.4.1 in Mojang's own 1.20.1, 1.20.4, 1.20.6 and 1.21.1 (scene `trimmed-copper.json`, run 52192245023, every picture looked at).

A trim with a pattern of a data pack's isn't in the pack. A piece with one goes as leather armor dyed like copper with that trim, as all copper armor does up to 1.16.5, and without the pack up to 1.19.3, and the pack has its picture on the leather too. Three things stay iron:

- boots with such a trim on the player's feet, as leather ones walk on powder snow
- a horse's armor, which has no trims
- on 1.19.4 to 1.20.2, with a pack of the server's own that has trims too. The game has one list of their pictures
  (`atlases/armor_trims.json`), two packs in one have one, and that is the server's.

**Newer patterns.** Host, Raiser, Shaper, Silence and Wayfinder came with 1.20, and Bolt and Flow with 1.20.5. A game that lacks one isn't told of it, because it logs an error for a pattern it doesn't know, in every frame. The pack has their pictures, and
adds them to that list of the game's with the game's own colors for each material. The pattern is then written out in the stack too, as `refract:bolt` and so on, so that
nobody without the pack is sent to a picture that isn't there. Only the first step knows whether there is a pack, and only the last one which pattern it is, so the first leaves a
note on every stack with a trim (`Refract|trim`). Without the pack the armor has no trim, as before. Silence, Bolt and Flow were seen beside 26.4.1 in the same games (`newer-trims.json`, run 52198209313).

Others are easier, because `set_equipment` is for their picture alone. Wherever the pack doesn't show copper armor on them, or there is no pack, they wear leather armor dyed
like copper ([`armor.calx`](../../engine/steps/s777_778/armor.calx)): it has the same shape, and only its straps stay brown. That is so on every version up to 1.19.3, for the
first two of those three on 1.19.4 to 1.21.1, and for a horse from 1.14 on, which had no leather armor before. Netherite armor up to 1.15.2, a horse's from 1.14 to 1.21.1 and
a turtle shell up to 1.12.2 go the same way, each in its own color.

<a id="copper-from-1.17"></a>**Copper armor on 1.17 to 1.19.3.** It is that dyed leather to the game there too, and the pack says how the leather is drawn (`armor.js` and `shaders.js`). Its picture of leather armor is four times as wide and
high, which looks the same, and has the picture of copper armor beside the leather, where nothing that is worn takes its dots from. What is dyed like copper is drawn from there, without the dye. A game draws the straps over the
leather from a picture of their own, and doesn't know the dye then. So the straps are in the first picture as well, and the second isn't drawn. Leather in any other color is as it was. Leather that somebody dyes in exactly our color is
copper too. A game with a mod that draws in its own way, such as Iris, has the dyed leather, and so has who plays without the pack.
Seen beside 26.4.1 in Mojang's own 1.17.1, 1.18.1, 1.18.2, 1.19.2 and 1.19.3, every picture of the first two looked at: `copper-armor.json` (on stands, a zombie, a young one, one nobody can see and the player, from all sides and from 20
blocks away, run 52413253215), `worn.json` (run 52413257279) and `dyed-armor.json` for leather that is plain or dyed (run 52413261200).

Up to 1.13.2 a horse's armor is a number that only iron, gold and diamond armor have. So newer armor on a horse is sent as its usual stand-in there, whatever the pack has for the
item: copper and leather are iron, netherite is diamond.

In a slot a trim is one more picture on the armor's own. 1.19.4 to 1.21.3 pick the model for that by a number for the material (`trim_type`), whatever armor it is, so the pack has the newest game's ten models of each piece of
copper armor beside its number (`withTrims` in `items.js`). From 1.21.4 on the item definition does it.
Seen beside 26.4.1 in Mojang's own 1.19.4, 1.20.1, 1.20.4, 1.21.1 and 1.21.3 (`trimmed-copper.json`, run 52198199649, every picture looked at).

What the player has on is in their inventory, where the game goes by the stack. So up to 1.19.3 a stack of copper armor is a stack of that dyed leather armor, wherever it lies, with
the pack or without it (`own_leather`). From 1.19.4 to 1.21.8 it is for who doesn't have the pack, which shows the copper there. Netherite armor is from 1.9 to 1.15.2. The leather has the armor's name and a mark, is as worn as the armor, and comes back as itself. With
the pack it has the armor's own picture too: the game puts the dye on the first layer of whatever model leather armor has, so the picture is there twice, and the second layer covers
the first. What stays as it was:

- copper boots from 1.17 on, up to 1.19.3 with the pack and up to 1.21.8 without it, are iron boots, because the game lets who wears leather ones walk on powder snow, and the server doesn't
- netherite armor on 1.8 is diamond armor, because that game counts the armor bar from the items, and leather would empty most of it. Later ones are told
- a turtle shell up to 1.12.2 is its stand-in
- up to 1.12.2 the game says "Dyed" below the name. 1.16.2 knows a bit that hides it. The games between say it only for a color that is an int and take any number for the dye, so a
  hidden color goes to them as a long (`DYED_COLOR` in `engine/steps/s765_766/items.calx`)

**Blocks.** A tool finds which block goes on which carrier (section 3).

**Where it comes from.** [`tools/textures`](../../tools/textures/README.md) reads the missing items from the engine's
mappings and their models from the newest client, and works out for every version which files a pack needs and
what to change in them. It writes two files for the engine: `engine/gen/looks.bin`, what to send as what, and
`engine/gen/textures.bin`, the recipe for the packs. Then it makes every pack and reads each as its game would.

**Fetching.** Mojang's client is a zip of 42.6 MB, and a plugin gets 16 MB an answer. The recipe names the
stretches of it that hold the textures, and the plugin asks for those with a `Range`. It is a chain
of asynchronous steps, one a call, because a call has 10 ms and keeps nothing in memory for the next. What comes after what is
`engine/textures/making.calx`, which knows nothing of Calcite, so a test can play the server. `plugin/textures.calx` is its hands:

1. Look in `plugins/refract/files/textures`, have every pack there served, and delete what an older Refract left. If none is missing, that is all.
2. Fetch each part, compare its SHA-256 and take the textures out.
3. Change the files that need it.
4. Make the packs that are missing (`engine/textures/recipe.calx`), all side by side, as many files a step as there is room for. The
   recipe is fixed, so every server makes the same bytes, and the SHA-1 can be in the engine. The pieces they are made of stay in the folder: `joining.calx` and
   `gathering.calx` make their packs from them too.
5. Have each pack served as soon as it is whole. Calcite takes a copy and its SHA-1, which has to be the engine's. One that is damaged is deleted and made again, by itself. If
   the server stops while they are made, the next start sees it by what is left beside them, and makes them all again.

Calcite does what a call asks for one after the other, and hands over the answers at the next tick. So a step asks for everything at once, to add to the packs and to read
what the next step needs, and each step takes one tick. All packs take 591 steps, some 30 seconds. It was 185 in 0.3.0, before the shapes of newer mobs: 304 of the steps change files, and most of those are theirs.

Whatever can't be mended ends the chain with one line in the log, and the next start begins again. That
includes a server that ignores the `Range` and answers 200 with the whole file: it is not read. A fetch that gets no answer, or a 429 or 5xx, is tried
again after 1, 2, 4 and 8 seconds first.

**A step that is lost.** Calcite drops a call that takes more than 10 ms of the processor or 50 ms by the clock, and skips one when the tick has no time left. The last two
can happen on a busy machine, however little the call does. Nothing the call did has happened then: not what it asked for, and not what it remembered
(`remember` in the plugin kit). So what is remembered always fits what is on the disk, and has the number of the answer that comes next. A task looks in every second. If nothing has moved
for 3 looks, 5 while the packs are served or 10 while something is fetched, it asks for that answer again, and the same step is taken again with a quarter of the work, and so are those after it. Everything
made before stays. When none has been lost for 10 looks the steps grow again, and after 20, 40, 80 and 160 when it was the second, third, fourth or a later one. From the second on they only grow back to half, because where a whole step takes a little too long one would be lost each time. With some 500 steps one is easily lost by chance, and that
made all the others small for good. Where steps are lost again and again they stay at a quarter for long. A step that is lost while they are small makes them smaller still, down to a 64th, or further if the same one is lost again, but only for 10 looks at a time: such a
step is little more than the call itself, so it isn't its size that loses it, and the more of them there are, the more are lost. Before that a server ten times as slow that lost ten steps wasn't done after nine minutes (run 52267551421). An answer that comes twice is used once, because its number is no longer the one that is waited for.

**That can't switch Refract off** (`engine/textures/turns.calx`, `plugin/turns.calx`). Calcite does it after five faults within 60 seconds, and four tasks can be at work at once: these packs, the joined ones, the look into the server's own pack and the
newer sounds. So they share three turns. A step takes one before it is asked for and gives it back in the call that brings its answer. If Calcite cuts that call off, the giving back hasn't happened either. A lost one keeps its turn for a minute more, a minute and a half if it was a fetch. As long as three are out nothing new is asked for, by any
of them, and each goes on by itself once one is free. So however slow the machine is, no more than three of their calls are lost in a minute, and two of the five faults are left for the rest of the plugin.
Counting only what was lost wouldn't do, since that shows seconds later, when the others have long lost theirs. A hot restart keeps the turns, and a plugin whose turns are gone begins as if three had just been lost.
A wait for a turn is no failed try. A step that is lost six more times in a row
ends the chain with a line in the log, and the next start of the server tries again. A slow server can take some minutes longer for its packs that way, and until they are there players see the stand-ins. A server nobody has joined stops its tasks after a minute (`pause-when-empty-seconds`), the one that looks
too. Then a lost step waits until somebody joins. That can happen to the last pack too: a server lost a step after 33 seconds and then, by the number of its calls, the answer to one of its last packs. It paused before that was asked for again, and stood there until the test gave up (run 52260740674).

**Making a pack.** Most files are copied as they lie in Mojang's file, still packed. The rest need work:

- **Models and item definitions** newer than the game have forms it can't read. The recipe has the edits: where in the
  file, how much to drop and what to put there.
- **Items a game draws by code** have no model to copy: copper chests, golem statues, the piglin head, the
  decorated pot. Refract has its own models for those, made of boxes, which show Mojang's textures.
- **Pictures** (`engine/textures/picture.calx`): leaf litter is grey in the file and coloured by the biome, so it gets the
  colour of a forest's dry leaves, and because plates are drawn without transparency its model is cut out along
  the picture's edges.

- **Models in pieces** (`engine/textures/cutout.calx`): the plugin reads the model and its pictures and cuts each face along the holes. The recipe says only which files. The most any block gets
  is 110 faces. Where a blockstates file turns a model and keeps its picture upright (`uvlock`), the recipe has the picture turned
  before it is cut. The game would turn the picture alone and leave the holes where they were: the sculk veins of 1.18.2 were half black on top before that.

**Offering it.** The plugin asks Calcite for the address as the connection's translator is made and hands it over with
the settings (`Settings.pack_url`). `engine/steps/s777_778/packs.calx` makes the offer and reads the answer, and `looks.calx` changes what is
sent. All of it is in the top step, in 26.4's IDs. The steps below pass the carriers on like any other
block. `ctx.hold` and `ctx.release` (`engine/hold.calx`) keep packets back until the answer is there. The
marks and names of stand-in items are those of `engine/types/patch.calx`.

**Where the player is waits too.** The server's `position` is among what is kept back. From 1.17 on a game already has its world by then: it falls from where every player begins, and
sends 27 to 530 moves from there while it loads the pack (*seen*, run 52285311610). The server takes no place from them, but the direction, and sends that along when it repeats the `position` after a second. So
who joined again looked north on 1.17 to 1.21.3, and straight ahead in a boat up to 1.21.8. Such moves stay in the engine now, until the game has answered the `position` (`Placed` in `hold.calx`).
Without the pack no game sends one (ten versions, run 52284328633).

**Who comes while the packs are made** waits for theirs. Asked for the address, Calcite says then that there is no such pack. The step in the engine holds
the world back all the same (`ctx.await_pack()`), and the connection asks the plugin's global part, which knows how far the chain is (`stands` in
`making.calx`). It says at once whether the pack is being made. As soon as that player's pack is served it sends them the address, and the offer goes out as usual. After ten seconds, or if the chain has ended, it sends
an empty one, and they are let in with the usual stand-ins. Who was let in for the time it took is sent the address later, in the world. A busy server may take half a minute to pass the question on
([why](CALCITE_LIMITS.md#what-the-host-controls)), so without a word within a second the player is let in too. Where the settings want no pack nobody asks. It is the same on every version:

| Who | Gets the pack |
|---|---|
| Joins while the packs are made, and theirs is there within ten seconds | At once, before the world |
| Joins while the packs are made, and it takes longer, or the server is too busy to say so within a second | In the world, as soon as theirs is there. After a yes the blocks around them, the items they have and the newer mobs in sight change (below). |
| Joins on 1.8, where the chat tells of the pack | The message comes when the pack is there, and the offer after a yes |
| Joins a server with a pack of its own, on 1.20.3 or newer, while the packs are made | As without one. The last to come lies on top, so the server's own goes out once more right behind it. The game has that one already and doesn't fetch it again, the player isn't asked, and the server hears nothing of it |
| Joins a server with a pack of its own, on 1.14 to 1.20.2 | The first player of a version gets the server's pack at once, and in the world the one that the two are [made into](#one-pack-out-of-the-servers-and-ours), without a question. Everyone after them gets that at once |
| Joins a server with a pack of its own, on 1.13.2 or older | The first player of a version gets the server's pack at once, and the one of both the next time they join. Everyone after them gets that at once |

**A pack that comes in the world.** What the game has by then was sent with the usual stand-ins, and would keep them. So once the game has the pack, Refract calls `connection_resend`
([Calcite #1517](https://github.com/ellipog/calcite/pull/1517), plugin API 1.16), and Calcite sends the chunks around the player and the items they have once more, the nearest chunks first, at most 64 a tick and at
the pace the game takes them. They go through every step as they did the first time (`ctx.resend()`). The recipes Calcite says only once, so the top step keeps what it said of them
([`learned.calx`](../../engine/steps/s777_778/learned.calx)), up to 86 KB for who knows every one, and tells it again (`ctx.again`). The same happens after a yes in 1.8's chat, and when another plugin's pack takes the place of Refract's.
Up to 1.12.2 such a chunk goes as a partial one, so that the mobs in it stay ([why](../steps/notes/s340_393.md#a-chunk-the-client-has-already)).

Until those chunks are there the game draws what it has with the pack's models. On some of the game's own states lies a newer block then, and the game's own go another way beside the pack, as another state of the same block that looks no different.
*Seen* on 1.9.4 and 1.12.2 at 250 ms each way (run 52290128843): for one frame their doors, leaves and sugar cane were newer ones. From 1.14 on the game's logo hides that moment. So as long as a pack may still come, a client's own blocks go from the login on as they do beside the pack (`foresee` in `packs.calx`).
Who says no to it gets them as they are from then on.

**The message on 1.8** (`engine/steps/s777_778/invite.calx`). With `newer_textures_1_8` off, which is the default, the
offer waits for the player's own word:

1. After `login` the step holds the world back as usual, and at the first `chunk_batch_start` asks the host what it remembers
   about the player (`ctx.recall()`). The answer takes a tick or two.
2. Nothing remembered: the message. `yes`, which is a game that had the pack last time: the offer. `no`: nothing. A SHA-1, for a
   pack the player put in by hand: its look at once, or a word about the new version if the pack is another by now.
3. The offer itself is remembered as `trying` until the game says that it has the pack. So a game that crashes leaves
   `trying` behind, and its player gets the message at the next join and not the offer.

A game that has downloaded any server's pack has the folder already. The server can't tell, but the player may know, so the message also
has a button that goes straight to the offer. It says in which case that works, and that the game may crash otherwise.

A click in 1.8's chat can run a command, put text in the chat line or open a web address. It can't open a folder, but the game
has a button that opens the one beside it, and both ways start there. The command is `/refract textures <word>`. It
is taken out of the stream in the top step, for these players only, so the server never sees it.

**In strict mode** (`require-trusted-plugins=true`) a trusted plugin gets every capability it declares, so there is
nothing more to allow. A plugin that is denied `net_http`, `files`, `persistence` or `data_folder` still loads and translates. Without
`persistence` the packs are made as usual, but nothing starts the chain over. Without `data_folder` [the largest music discs](#the-largest-discs) play an old one.

What was looked at:

| | |
|---|---|
| Every missing item in chests in Mojang's own client | The table below, version by version |
| **Drag and drop**: a server nobody has set up, started once, then `refract.calcite` in its `plugins/` and a restart (`tests/harness/bin/textures.js --clients none --fetch none`, on Windows, Calcite `57cfa37cb`) | Verified end to end with bots on all 52 protocols: `calcite.properties` as Calcite wrote it, no setting of Refract's changed, packs ready 10 seconds after the restart. 1.14 to 26.3 are each offered their own pack on the address they joined on, and download it. 1.8 to 1.13.2, 26.4 and 26.4.1 are asked nothing. That was before 1.9 to 1.13.2 had packs |
| Every item of every pack, there and back through the engine | Unit-tested |
| **In the hand** in Mojang's own 1.9.4, 1.11.2, 1.12.2 and 1.13.2 (run 51193965111, scene `item-looks.json`, each picture read) | Right on all four. In the chosen slot and the other hand moss, a pale oak log, berries and a conduit are their stand-ins, and themselves in the rest of the hotbar, after a move in the inventory, on the ground, in a frame and in an armor stand's hand. Moss and the log are put down at once, a berry is eaten, the loom gives its patterns for a blue dye and the stonecutter its cuts of deepslate |
| **The same since only blocks one can stand on, food and wind charges have a stand-in there**, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 (runs 51565013540 and 51565017457, scenes `looks-in-the-hand.json` and `item-looks.json`, each picture read) | Right on all three. A blue dye, a banner pattern, a torchflower, a copper torch, a cherry boat, a cherry sign and an axolotl bucket are themselves in the hand, with a torch in the other. The flower, the torch, the sign and the boat are put down and the axolotl let out, each once, and the sixteen torches stay. The loom and the stonecutter give the same patterns and cuts as before |
| **The windows as pictures** in Mojang's own game with 100 ms of delay each way, each picture read (runs 51577893408, 51580336593, 51580340414, 51581210087, 51581214389 and 51581943057, scenes `*-picture.json` and `*-pictures.json`) | Right on all: the crafter on 1.9.4, 1.12.2 to 1.16.5, 1.18.2 and 1.20.1, the smithing table on 1.9.4, 1.12.2 to 1.14.4, 1.16.5, 1.18.2 and 1.19.3, the four windows of 1.14 on 1.9.4, 1.12.2 and 1.13.2, and the nautilus on 1.9.4, 1.12.2, 1.13.2, 1.16.5, 1.19.3, 1.20.1, 1.21.1, 1.21.4, 1.21.8 and 1.21.10 |
| The same with bots who have the pack, on 1.8.9, 1.9.4, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.18.2, 1.19.3, 1.20.1, 1.21.1 and 1.21.10 (stages `stonecutter`, `workshop`, `smithing` and `riding`, run 51580934573, and the first two again on 1.9.4 to 1.13.2, run 51581950422) | What goes in and comes out, every choice of the stonecutter behind the bar too, and clicks on the picture: all 56 stages passed |
| Every pack read back as its game would, for names that lead nowhere and forms it doesn't know | Checked by `tools/textures/build.js`, which GitHub runs from nothing on `main`, every night and for each change that reaches the packs (`packs.yml`) |
| Fetching from Mojang, a second start, a damaged pack, nine ways to fail or be denied, and strict mode (`tests/harness/bin/textures.js`) | Run against Calcite `a72680fb` on Windows, with a look at what Calcite hands out each time |
| Calcite serving the packs to Mojang's own client (run 50929079972, each picture read) | 1.16.5 and 1.21.4: the pack loaded, and each missing item shows its own look in a chest |
| The same with Calcite `4a01b34d` (run 50933843575, each picture read) | 1.8.9 and 1.16.5: the game asked, downloaded the pack from Calcite and loaded it. On 1.16.5 all 710 missing items show a look of their own, and six were right in the hand. On 1.8.9 leaf litter and the moss block show theirs, and the rest their stand-ins. Two faults, neither in how the pack gets there: `dirt_path` on 1.8.9 becomes an item the game has no picture for, and `cherry_leaves` and `pale_oak_leaves` on 1.16.5 look tinted green |
| The message on 1.8 (`tests/harness/bin/textures.js`, Calcite `9a5fc47c`, on Windows) | Verified end to end with bots: five players make the folder, download by hand, say no, say nothing and crash, and come back after the server was started again |
| The message in Mojang's own 1.8.9, each picture read | Making the folder (run 50945576655): the message, the steps, the folder's name put in the chat line, the game's own question after the last click, and the pack loaded in 1.7 s. By hand (run 50946656297): the game asks before it opens the pack's address. The harness put the file among the game's packs itself, as a player would after the download. Leaf litter and moss then showed as themselves, as blocks and as items |
| The button that turns it on at once, in Mojang's own 1.8.9 and 1.8 with the folder there (runs 53008708115 and 53011124258, each picture read), and with bots | One click on it, the game's own question, and the pack loaded in 1.6 s. Leaf litter and moss showed as themselves |
| **Every look of every block** beside the same block in 26.4.1, in Mojang's own client (run 50963510619, scene `new-blocks.json`, each picture read and compared with `compare-gallery.js`) | Right on both: 1,199 looks on 1.16.5 and 669 on 1.21.1. What differs is where in its place a plant stands, the sparks of a vault, and water: some looks sit on a state that can't stand in it, so they show dry. A big dripleaf on 1.16.5 is one of them. It sits on leaves, so that players can stand on it. The kinds of blocks that lend a state look as they always did |
| **The same on 1.14.4, 1.15.2 and 1.18.2**, which has 1.17.1's looks (run 50964423485, each picture read; compared: 1,121, 1,117 and 1,399 looks) | Right but for the sculk vein on 1.18.2, whose top was half black. That is put right and was looked at again in Mojang's 1.17.1 and 1.18.2 (run 50972336605, the two pages with veins read beside 26.4.1; nothing else had changed). What the pictures of 1.14.4 and 1.15.2 had shown before is put right: one petal of the spore blossom was black where there is a block below, because up to 1.16.5 the game works out the soft shadow too far on a model that reaches out of its place. Such a model goes without that shadow now, as the game's own pitcher plant does |
| **What flies off a block on 1.14.4**, from the logs of the runs and the games' code | It was purple and black for powder snow, mangrove roots and the crafter, and for items such as the copper chests and golem statues. Up to 1.14.4 the game can't follow a picture that is named through another one of the same model. The pack names each one itself for those games now, and the build refuses a pack that doesn't. Unit-tested |
| **The same on 1.19.2, 1.19.3 and 1.19.4** (run 50975193319, each picture read; compared: 1,295, 1,282 and 1,177 looks) | Right. What differs is what differed before: where in its place a plant stands, water on states that can't stand in it, and trial spawners, which the server changes by itself |
| **The same on 1.20.1, 1.20.4 and 1.20.6** (runs 50976759046 and 50978706017, each picture read; compared: 797, 681 and 680 looks) | Right, with the same differences. In the first run a mangrove tree had grown over the pictures of 26.4.1, so 1.20.4 and 1.20.6 were taken again |
| **The same on 1.21.1, 1.21.3 and 1.21.4** (run 50977841812, each picture read; compared: 687, 558 and 456 looks) | Right, with the same differences. While the packs were made at the start, one step took 10.05 ms of the 10 a plugin has, on a test machine that ran a game as well. Nothing was lost |
| **The same on 1.21.5, 1.21.8 and 1.21.11**, whose looks 1.21.6 and 1.21.10 have too (run 50979904997, each picture read; compared: 409, 392 and 400 looks) | Right, with the same differences. Prismarine changes its color all the time, so it is never the same in two pictures |
| **The same on 26.1.2, 26.2 and 26.3** (run 50980898110, each picture read; compared: 396, 378 and 242 looks) | Right |
| **The same on 1.13 and 1.13.2** (run 50982233808, each picture read, and since a click has to land, run 51069300566: every block once and the 77 pairs that differ most of each read, the others compared) | Right but for one thing: a lectern with a book in it shows none. The game draws the book by code, which 1.13 doesn't have, and the blocks' own file says nothing of it. Without a look it is a bookshelf |
| **The same on 1.8.9, 1.9.4, 1.10.2, 1.11.2 and 1.12.2** (runs 51006729392, 51007778052 and 51014083373, each picture read, and since a click has to land, runs 51076878183 and 51081581816: every block in the two of its states that differ most, and the items in a chest) | Right, after one repair: seagrass, and kelp on 1.8, stood in a hole of air in the water, because these games' plants aren't wet. They keep their stand-in now. Coral fans stand in such a hole. A warped wart block shows as itself where it is placed, and from 1.10 on as the red one in a chest. On 1.12.2 a spore blossom is a little darker than in 26.4.1. The colors differ most on 1.8.9 to 1.11.2, where the wall behind the blocks is itself a stand-in |
| **Natural terrain** in Mojang's own client, beside 26.4.1 (run 50959347616, scene `natural.json`, all 14 pictures of each read): lush, dripstone and sulfur caves, the deep dark, a cherry grove, a pale garden, a poplar forest and a mangrove swamp | Right on 1.16.5 and 1.21.1: stone, ores, trees, leaves, moss, roots, petals and cave vines look as in 26.4.1. What stands out are the blocks without a look, for which the game has no spare state: moss carpets as wool ones on both (pale moss only on 1.21.1), and on 1.16.5 sculk veins and glow lichen as green vines and pointed dripstone as a wall |
| **The same terrain on 1.14.4, 1.15.2, 1.16.1 and 1.18.2** (run 50974297879, all 14 pictures of each read beside each other) | Right: what has a look has it everywhere, on 1.14.4 too, where some solid blocks have to sit on leaves. A spectator inside the rock sees the dark back of such blocks. A player in the cave doesn't. Without a look are, up to 1.16.1, moss carpets, sculk veins, glow lichen and pointed dripstone as on 1.16.5, and on 1.14.4 and 1.15.2 also cave vines, which are ferns there. 1.18.2 has all of these but the carpet of pale moss. The grass has another color on each version: that is the biome the game is told, not the pack |
| **The same terrain on 1.21.3, 1.21.5, 1.21.11 and 26.2** (run 51017298202, all 14 pictures of each read beside 26.4.1) | Right: trees, stone, ores, moss, vines, sculk and sulfur look as they do there. Leaf litter on 1.21.3 has a forest's brown in every biome, where 26.4.1 gives it the biome's own: the game doesn't color the block whose place it takes |
| **The same terrain on 1.13.2** (run 51015900388, all 14 pictures read beside 26.4.1) | Right, with what 1.14.4 has too: glow lichen, sculk veins and cave vines are vines and ferns, pointed dripstone is a wall, and some of the pale moss carpets are white wool. A geode seen from inside the rock is black, because its blocks sit on leaves |
| **The same terrain on 1.8.9 and 1.12.2** (the same run, all 14 pictures of each read beside 26.4.1) | Right for what has a look: deepslate, ores, sculk, dripstone, moss, mud, sulfur, cinnabar and leaf litter. Trees, moss carpets, vines and nearly all plants are stand-ins, so a cherry grove is a birch forest. White boxes in the mangrove swamp were the game's clouds, which the packs [have taken away since](#no-clouds-up-to-1165) |
| **Playing with the pack**: bots on 1.14.4, 1.15.2, 1.16.5, 1.17.1, 1.18.2 and 1.21.1, on Calcite `9a5fc47c` with the packed plugin (`survival --packs`, stages `dig`, `new-blocks`, `block-looks`, `refused`, `place`, `substitute` and `use`, and on 1.16.5 `stand`, `pickup`, `drop` and `guesses`) | Verified end to end. Every state with a look and every real one that lends its own arrives as it should in a chunk: 3,906 on 1.14.4, 3,831 on 1.15.2, 3,944 on 1.16.5, 4,640 on 1.17.1 and 1.18.2, and 1,679 on 1.21.1. One block for each kind of carrier was dug, 17 to 29 on each, and placed where it has an item. `stand` has the differences on 1.16.5 it had before: the client takes some blocks for smaller than they are, such as a candle, an amethyst cluster and a pitcher crop, and the server puts a player back who walks into one |
| **The same on 1.19.2, 1.19.3, 1.19.4, 1.20.1, 1.20.4 and 1.20.6** (the first seven stages) | Verified end to end, with 4,117, 3,943, 3,648, 3,185, 1,717 and 1,714 states in the chunks. On 1.19.2 the bot first let go of cherry planks too early, because it didn't go by the slowness Refract gives while it digs. It does now, as the game does |
| **The same on 1.13, 1.13.1 and 1.13.2** (run 51069300566) | Verified end to end, with 4,057, 4,041 and 4,041 states in the chunks |
| **The same on 1.8.9, 1.9.4, 1.10.2, 1.11.2 and 1.12.2** (run 51076878183) | Verified end to end, with 573 states in the chunks on 1.8.9 and 578 on the others. Right after a teleport a dig is slow for up to a second on 1.12.2: that game says only once a second that it stands on the ground, and the server counts it as in the air until then. That is vanilla's own |
| **The same on 1.21.3 to 26.3** (ten clients, on Calcite `40bfc3f8`) | Verified end to end, with 1,377 states in the chunks on 1.21.3, 1,146 on 1.21.4, 1,060 on 1.21.5, 1,012 on 1.21.6 and 1.21.8, 1,020 on 1.21.10 and 1.21.11, 1,016 on 26.1.2, 990 on 26.2 and 578 on 26.3. On 1.21.3 and 1.21.10 one step of making the packs was held up while the machine was busy, which the harness counts as a fault. All seven stages passed there too |
| **Carrots, potatoes and nether wart of every age, and a block of pale moss**, in Mojang's own 1.19.4, 1.20.1, 1.20.4, 1.21.1, 1.21.3, 1.21.4 and 1.21.8 beside 26.4.1 at 100 ms (scene `crops-by-age.json`, run 52373014945), and without latency on stable Calcite 1.0.2 (run 52373019058) | A click a little above a plant goes past it, and one a little under its top breaks it, for all 20. One click leaves pale moss where it is, and a held button digs it. Of the upper half of a small pitcher crop nothing is there. Before, 11 of these steps failed on 1.19.4, 1.20.4 and 1.21.1 and 6 on 1.21.4 (run 52365790064). 1.12.2, which lends ages of crops, misses nine of the 20 |
| **A click on a shelf**, in Mojang's own 1.20.4, 1.21.1, 1.21.4 and 1.21.8 beside 1.20.2 at 150 ms (scene `a-shelf-is-clicked.json`, runs 52206435054 and 52206438256), and beside 26.4.1 without latency (runs 52204264814 and 52204267644), the three films of each read | An oak shelf, a cherry one and one that gets an apple stay as they are. On 1.20.2, where nothing is free for those, the trapdoor lies at the shelf's foot for up to 270 ms after each click. The apple lies on the shelf on all of them |
| **The same where shelves share a trapdoor, and cracks on them**, in Mojang's own 1.19.3, 1.19.4, 1.20.1, 1.20.2, 1.20.4, 1.21.1 and 1.21.8 beside 26.4.1 at 100 ms (run 52373788407), in 1.19.2 (run 52377412773), and on 1.19.2, 1.19.4, 1.20.2, 1.20.4, 1.21.4 and 1.21.8 without latency (run 52373792537), the films of the clicks on 1.19.2 to 1.20.4 read picture by picture | None flaps, whether an empty hand, an apple or another wood clicks it. While one is dug its cracks are seen from the side. The crumbs are of the wood that is lent: right from 1.20.3 on, near before that, and those of a poplar shelf are pink on 1.19 to 1.19.3 |
| **A heavy core aimed at, dug, put down, stood on, in water, from 16 to 58 blocks away and after its chunk came again, beside a skull with a signal and one without**, in Mojang's own 1.19.4, 1.20.1, 1.20.2 and 1.20.4 beside 26.4.1 at 100 ms (scene `a-heavy-core.json`, runs 52439143450 and 52440309452) | The outline is the core's, and nothing of the skull below shows. A player stands on it as high as on 26.4.1. It takes as long to dig, about two seconds with an iron pickaxe, but shows no cracks until it breaks. The crumbs are the core's from 1.20.2 on and brown before that. One put down is there at once and stays. The real skulls look as always. There is no water around the one that stands in it. The sides are a little lighter than on 26.4.1, where the floor shades them. Before (1.19.4 and 1.20.1, run 52439143450) the outline was almost a whole block, and the cracks hung in the air around the core |
| **Pale moss that climbs a wall, two walls in a corner and lies flat, resin in a corner, and wildflowers beside pink petals, from near and walking up to them**, in Mojang's own 1.19.4, 1.20.1, 1.21.1, 1.21.3 and 1.21.4 beside 26.4.1 at 100 ms (scene `sides-of-pale-moss.json`, runs 52438695163 and 52441919950) | Within 16 blocks all sides of the moss and the resin are there on each. A flat carpet of pale moss and a single wildflower have the frame they have on 26.4.1. On 1.19.4 and 1.20.1 the frame around the flower is as large as the block, as around each petal there. No green shows under the gray moss and no pink beside the single flower. They break at the same moment, and the crumbs are green and pink. A real moss carpet and a real petal beside them look as always |
| **Cactus flowers, dry grass, firefly bushes and pale hanging moss put down by hand**: on each ground they stand on, on what the older game thinks they can't stand on, with a torch in the other hand, in a flower pot, on a cactus, below a weeping vine, and a real cactus, sapling and vine beside them, in Mojang's own 1.19.4, 1.20.4, 1.21.1, 1.21.3 and 1.21.4 beside 26.4.1 with 100 ms each way (scene `plants-by-hand.json`, run 52449643776), and where a server lets nobody build, on 1.19.4, 1.20.4, 1.21.1 and 1.21.4 (scene `plants-a-server-refuses.json`, run 52446153272), every picture read | The plant is there one picture after the click, and looks the same when the server has answered. On dirt, and for moss below leaves up to 1.21.1, it comes with the answer. What the server doesn't allow is gone then, also in the pot, on the cactus and below the vine, and the item is back in the hand. The real ones are themselves |
| **The same plants, dripstone, a sulfur spike, icicles, a spore blossom and hanging roots put down by hand on the vines of the Nether**, with a real twisting vine, weeping vine and propagule beside them, in Mojang's own 1.16.1, 1.16.5, 1.17.1, 1.18.2, 1.19.2 and 1.19.3 beside 26.4.1 with 100 ms each way (scene `spikes-and-plants-by-hand.json`, runs 52478656861 and 52484089512, every picture of the first read) | Each stands or hangs there at once and looks the same when the server has answered. A cactus flower on a cactus, an icicle under ice on 1.16 and one on another icicle come with the answer. Dry grass and a firefly bush on a stone are gone then, and are back in the hand. The real vines and the propagule are themselves |
| **A dried ghast in each stage, from 2 to 72 blocks away, in water, put down, dug and stood on**, in Mojang's own 1.19.4, 1.20.4, 1.21.4 and 1.21.5 beside 26.4.1 at 100 ms (scene `a-dried-ghast.json`, runs 52446156606 and 52449647057, every picture read) | It is the same as on 26.4.1 up to 48 blocks away, with water around it where it lies in water, and a gray block at 72 |
| **What a player holds, used at the front, the top, the back and a narrow side of a shelf**, in Mojang's own 1.14.4, 1.16.5, 1.18.2 and 1.19.2 (run 53026729612) and 1.19.4, 1.20.4, 1.21.4 and 1.21.8 (run 53025284179) with 100 ms each way (scene `a-shelf-from-its-side.json`, every film read) | A stone goes into the shelf at the front and is put down at the other sides, a snowball is thrown and a golden apple eaten. Nothing flickers or jumps when the trapdoor below is another one, and no block shows for a moment. A dig from behind goes on through the swap and isn't begun again. Its first crumbs, until the server has answered, are those of the trapdoor of iron |
| **A click in the moment a player turns to a shelf's side**: a stone in either hand, a snowball and a golden apple, each counted on the server, and two clicks from right in front of a shelf, in Mojang's own 1.9.4, 1.13.2, 1.14.4, 1.18.2, 1.20.1, 1.20.6, 1.21.1, 1.21.4 and 1.21.8 with the pack and 150 ms each way (scene `a-shelf-right-after-a-turn.json`, runs 53053937937 and 53054786263) | Each is used once: one stone stands, one snowball flies, one apple is eaten, a round trip after the click. Before, nothing happened. Who stands within a shelf's block and clicks it crawls for about 0.4 s, until the server has answered: at one at head height on 1.14.4, 1.18.2 and 1.20.1, where the lower trapdoor is lent, and at one on the ground on 1.21.8, where it is the upper one. At the other of the two they stay on their feet |
| **Playing with it**: bots on 1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.17.1, 1.18.2 and 16 versions from 1.19 to 1.21.11 (stages `shelf-sides`, `shelves`, `block-looks`, `dig` and `one-click`, run 53026834652) | Verified end to end. The client has the trapdoor of wood at the front and while it digs, and the one of iron at the other sides, and is told of it once each time. Up to 1.21.1 a player who stands quite still after a dig from the side gets the one of iron back up to 0.9 s later, as their game says nothing before |
| **Pictures a second in front of 128 shelves** while the look sweeps over fronts and backs (scene `shelves-swept-cost.json`), `main` and this in turn on one machine, two runs of each, in Mojang's own 1.21.8 | 65.4 and 64.9, the mean of 14 readings each. *Measured* |
| **What takes a click, by ear**: copper, pale oak and poplar doors, a crafter and chiseled soulshale opened, clicked and dug, in Mojang's own 1.19.4 and 1.20.1, beside `main` (scene `what-takes-a-click-by-ear.json`, runs 53025281061 and 53024881458, the sounds in the game's log) | An oxidized copper door opens at the click with the sound of a wooden door, and sounds of wood when it is hit, where it was silent and sounded of iron. A weathered one sounds of cherry. Chiseled soulshale sounds of deepslate, no longer of wood. The others sound as before |
| **A golem statue that is dug from 1.19.4 on** (scene `cracks-on-a-statue.json`, run 52449650230, every picture of 1.19.4, 1.20.4 and 1.21.4 read) | It cracks in all four poses, but for a star that faces east or west. In water it cracks on 1.19.4 alone |
| **A golem statue that is dug**, in Mojang's own 1.21.6 and 1.21.8 beside 26.4.1, with 1.14.4, 1.20.4 and 1.21.4 (scene `cracks-on-a-statue.json`, runs 52206429127 and 52206432067, six of the eleven pictures of each read, and all eleven on 1.21.6 and 1.21.8 in run 52204259289) | On 1.21.6 and 1.21.8 it cracks as on 26.4.1, whichever way it stands, but for one in water. The older ones show no cracks. A copper block and a real cactus are as always. The water is there around one that stands in it, but not on 1.14.4 |
| **Shelf mushrooms, and a real tripwire beside them**, in Mojang's own 1.13.2, 1.17.1, 1.19.2, 1.20.1, 1.21.3, 1.21.8 and 26.2 beside 26.4.1 (scene `shelf-mushrooms.json`, run 51319044043, all nine pictures of each read) | The mushrooms look the same on all: small and large, one above the other, from below, from above and around a trunk. The string hangs between its hooks, pulls them when the player stands in it, and lets go of them when it is cut |
| **A shelf mushroom one bumps into, stands on, digs and puts down, beside trapdoors of iron and oxidized copper**, in Mojang's own 1.19.3, 1.19.4, 1.20.1, 1.20.4, 1.21.1, 1.21.4, 1.21.8, 1.21.11 and 26.2 beside 26.4.1 with 100 ms each way (scene `shelf-mushroom-met.json`, runs 52413178774 and 52414850555) | The player stops at one, stands on one, and walks up to the wall less three pixels. Each breaks at the first hit, with its own sound once and with its crumbs, and one put down is there with its sound. The frame around it is the trapdoor's, the whole place on the wall. A trapdoor of oxidized copper opens when it is clicked and one of iron doesn't, also on 1.19.3 to 1.20.2. In the first run the player of 1.19.3 went over two of them, as that game jumps by itself |
| **A grown shelf mushroom beside real heads**, in Mojang's own 1.21.9, 1.21.10, 1.21.11, 26.1.2 and 26.2 beside 26.4.1 with 100 ms each way (scene `shelf-mushroom-beside-heads.json`, runs 53027813063 and 53029818769) | Heads with the usual face, a picture and a skin of their own look the same with and without a signal, also one put down over redstone and one that gets a signal and loses it. A mushroom that grows by bone meal, comes and goes shows no face in the films of it. It breaks at the first hit with its own sound once. One in a block display looks like one in the world. A head that a creative player moves in the inventory comes back to the server as it was. On a wall of 187 heads in 16 pictures with five mushrooms among them, each is what it should be, also after the player has been far away (1.21.9 and 26.2, run 53048353101) |
| **Digging one where the server doesn't let you**, creative and survival, and putting a stone against it, in 1.21.10 and 26.2 beside 26.4.1 (scene `refused-shelf-mushroom.json`, run 53027816877) | It is back after the server's answer, without a face in the film |
| **A shelf mushroom placed by hand**: on a trunk, at its foot, where nothing holds it, on leaves, in water and with a torch in the other hand, and a real iron trapdoor behind them, in Mojang's own 1.19.3, 1.20.4, 1.21.1, 1.21.4, 1.21.8, 1.21.10, 1.21.11, 26.1.2 and 26.2 beside 26.4.1 with 400 ms each way (scene `shelf-mushroom-by-hand.json`, run 52425134036). Bots on ten versions from 1.18.2 to 26.2 (stages `other-hand`, `tripwire`, `place`, `creative`, `stacks`, `block-looks` and `dig`, run 52425140210, 70 of 70 passed) | The mushroom is there before the server can have answered, the right way round, dry and in water, and one arm moves. Where nothing holds it one is seen until the server has answered, and on leaves none is. A real iron trapdoor lies shut as always |
| **A straw bed clicked by day with an empty hand and with a block, stood on, dug, put down and slept in, and a villager asleep in one**, in Mojang's own 1.14.4, 1.16.5, 1.18.2, 1.19.4, 1.20.1, 1.21.1, 1.21.8, 1.21.11 and 26.2 beside 26.4.1 with 100 ms each way (scene `straw-bed.json`, runs 52416731914 and 52416735295) | A click changes nothing in the picture, with no trapdoor that opens and no block that is there for a moment. The bed breaks as fast as in 26.4.1, with crumbs of straw. The player and the villager lie along it with their heads on the pillow, which is that of a yellow bed for as long. Before, both lay across it with their heads on the ground, and the player always looked south (run 52410992164) |
| **What the server breaks at the first hit, and the older game doesn't** (`soft` in `obstacles.calx`), in Mojang's own 1.8.9, 1.12.2, 1.16.5, 1.18.2, 1.19.3, 1.20.1, 1.21.1 and 1.21.5 beside 26.4.1 (scene `first-hit.json`, run 52414854594), and without the pack on 1.18.2, 1.19.4, 1.21.3 and 1.21.5 with 100 ms each way (run 52411801358) | A decorated pot, a dried ghast, a resin clump, an azalea and a block of resin are gone at the first hit, with crumbs. The first two and the azalea are heard once, as themselves. Without the pack each is heard as what it goes as |
| **Playing with both**: bots on 23 versions from 1.8 to 26.2 (stages `tripwire`, `block-looks`, `dig` and `one-click`, run 52411808423) | Verified end to end: a shelf mushroom is placed, clicked and dug, and the client is told once that it breaks |
| **Icicles and brittle ice**, in Mojang's own 26.3, 26.2, 26.1.2, 1.21.11 and 1.21.10 beside 26.4.1 (scene `ice-and-calcite.json`, runs 52186818420 and 52186853278), brittle ice in 1.21.8 and 1.19.4 too, and 26.3 and 26.2 without the pack (run 52186821322), all pictures of the ice read | The same as in 26.4.1: icicles that hang, stand and meet, their roots from below, in water and at night, and brittle ice of all four ages, beside ice, around a block one sees through it, and with a hole in it. The outline of an icicle is larger or smaller than itself. A player who walks against one stops at it, and one whose middle is dug away falls and leaves its tip. Without the pack they are dripstone and ice, as before |
| **Icicles on 1.19.4 to 1.21.8**, in Mojang's own 1.21.3, 1.21.4, 1.21.5, 1.21.6 and 1.21.8 beside 26.4.1 (scene `icicles-in-play.json`, run 52379664833), and at 100 ms in 1.19.4, 1.20.4, 1.21.1, 1.21.4 and 1.21.8 (run 52379669584), all pictures read | The same as in 26.4.1: hanging, standing, meeting, with rime, in water, walked against, stood on, dug and put down. What flies off is ice. The thick part and the ground around it are a tenth darker up to 1.21.5 |
| **Icicles on 1.17 to 1.19.3**, in Mojang's own 1.17.1, 1.18.2, 1.19.2 and 1.19.3 beside 26.4.1 (scenes `icicles-in-play.json`, run 52405296466, and `falling-spikes.json`, run 52405300345), the pictures of who walks against one, digs it, puts one down, hangs one up and swims beside one read | Each has its own form where it stood as dripstone, and nothing stays behind when it is gone. They were grayer than in 26.4.1 and are as bright since the pack says [they have no shade](#light-without-shade) (run 52411044020). One that falls is dripstone on its way down |
| **Ice crystals**, in Mojang's own 26.3, 1.21.11, 1.21.8 and 1.19.4 beside 26.4.1 (the same scene, run 52190145207, the picture of all six ways read) | Themselves on every side of a block, where they had the pink tips of an amethyst cluster in run 52186818420. How bright they are, and the dots of the bud that showed, is [further down](#seen-crossed-planes) |
| **Farther than 32 blocks**, in Mojang's own 26.3, 1.21.11 and 1.19.4 beside 26.4.1 (scene `ice-and-calcite.json`, run 52187197675, its pictures from 45 and 80 blocks read) | Walls, stairs and the cracks of brittle ice have their own look there too, a little grainier than in 26.4.1, which smooths the pictures of blocks far away and not those of displays. Near by nothing changed |
| **Poplar signs that hang**, in Mojang's own 26.2, 26.1.2, 1.21.11, 1.21.4, 1.20.1, 1.19.4 and 1.19.3 beside 26.4.1 (scene `signs-of-every-wood.json`, run 52192905375, and 26.2 and 1.19.4 without the pack, run 52195041463, the pictures of hanging signs of each read) | The same as in 26.4.1 from 1.20.1 on: turned all 16 ways, from a whole block and from a narrow one, with the words on both sides. On 1.19.3 and 1.19.4 two lost their words from ten blocks away, so there such a sign keeps its stand-in. Without the pack it is one of oak with its words, as before |
| **Signs that hang, on 1.14 to 1.19.2**, in Mojang's own 1.14.4, 1.15.2, 1.16.1, 1.16.5, 1.18.2, 1.19 and 1.19.2 beside 26.4.1 (scenes `hanging-signs.json`, runs 52260671643 and 52264096782, and `hanging-signs-by-hand.json`, runs 52260675472 and, with 100 ms each way, 52264101798), on stable Calcite (52260729069), with a pack of the server's own (52260725517 and 52264106569), for the first player after a start (52260721830), with a pack that comes in the world (52268914847), with 480 written signs in one place (52268910875), and 1.19.3 and 1.19.4 as before (52264111173), all pictures read | As in 26.4.1 in every wood, all 16 ways and on walls, by day and by a torch, with the words on both sides, near and up to 32 blocks. What the player puts down, writes and digs is so too. The board is a third thinner, coloured words are darker on 1.14.4, and what [stays a stand-in](#signs-that-hang) does |
| **Lit candles, on 1.9 to 1.16.5**, in Mojang's own 1.9.4, 1.12.2, 1.13.2, 1.14.4 and 1.16.5 beside 26.4.1 (scene `lit-candles.json`, run 52281226731, and with 100 ms each way 52274089295), on stable Calcite (52274093751), with a pack of the server's own (52281231101), for the first player after a start (52281296463) and with a pack that comes in the world (52284539849), all pictures read | As many as were put down, in their color, with a flame on each wick. The number the game shows for the light is that of 26.4.1: 8 by three, 11 by four and 0 when they are put out. A room is lit by four of them as it is there, and those put down, lit, put out and dug by hand are right. The flame is as large as a torch's, and at 100 ms a puff of black smoke comes with the click of flint and steel |
| **Weeping and twisting vines, on 1.13 to 1.15.2**, in Mojang's own 1.13.2, 1.14.4 and 1.15.2 beside 26.4.1 (scene `nether-vines.json`, run 52289152269, and with 100 ms each way 52283141608 on 1.13.2 and 1.15.2), all pictures read | As in 26.4.1, hanging and standing, by day, by night and from 26 blocks, where one is climbed, broken in the middle and put down. From 42 blocks they are green vines, as before. Resin and a sculk vein show on all five sides, glow lichen on 1.14.4 and 1.15.2 only on the floor, as before. On 1.14.4 a plant is seen mirrored from behind |
| **Dripstone and sulfur spikes that lean, on 1.14 to 1.19.3**, in Mojang's own 1.14.4, 1.16.5, 1.17.1, 1.18.2 and 1.19.3 beside 26.4.1 (scene `leaning-spikes.json`, run 52289166999, and 1.19.2 in 52283129617), with 100 ms each way (52283137767) and on stable Calcite (52283145747), all pictures read | Each has its own form and stands where 26.4.1 has it, standing, hanging and grown together, by day, by night and from 25 blocks. One stays when a sword hits it once, and those put down and dug by hand are right. Bamboo that has grown out is as it was. On 1.14.4 and 1.16.5 a player gets some pixels nearer to a thick one, and from 1.17.1 on a few brown dots of the dripstone show at the edges of a sulfur spike |
| **Flowers that lean, up to 1.19.2**, in Mojang's own 1.9.4, 1.12.2 and 1.19.2 beside 26.4.1 (scene `leaning-flowers.json`, run 52289181598, all pictures read) | Torchflowers, golden dandelions and open eyeblossoms stand where 26.4.1 has them, by day and by night, and one that is picked is gone. The frame around one is that of a sapling |
| **The middle and the thin piece of an icicle on plants of chorus**, in Mojang's own 1.17.1, 1.18.2, 1.19.2, 1.21.1 and 1.21.8 beside 26.4.1 with 100 ms each way (scenes `icicles-in-play.json`, run 53023992336, `icicle-beside-chorus.json`, run 53024542882, and on 1.17.1, 1.18.2 and 1.21.8 `plain-chorus.json`, run 53023995764), every picture read | An icicle looks as before, stands and hangs, is aimed at where one sees it at the middle and the thin piece, stops who walks against it and is dug, put down and hung up. Real chorus beside it looks like itself, also when a block is put down against it, and stays when the icicle is dug. A plant put down by hand right beside it had an arm to it for about 200 ms. Plants a plugin set down bare look like themselves near by and 30 blocks away. Dug, one is gone with the server's answer, and its crumbs are blue like ice |
| **What hangs or stands on itself, with its root dug**: weeping and twisting vines, pale moss, an icicle and bamboo, in Mojang's own 1.13.2, 1.16.5, 1.17.1 and 1.18.2 (scene `what-hangs-falls.json`, run 53014212156, every picture read) | All of it falls and nothing stays. On `main` before it, 1.13.2 and 1.16.5 kept a piece of the icicle in the air (run 53014208438) |
| <a id="seen-planes-on-a-stand"></a>**Crossed planes on an armor stand**, in Mojang's own 1.13.2, 1.14.4, 1.16.5 and 1.19.3 beside 26.4.1 (scenes `crossed-planes.json`, run 52289195260, and `planes-on-a-stand.json`, run 52289209187, also on 1.12.2), all pictures read | Both planes are as bright as each other for amethyst, crystals of ice, plants in a pot, the rings of copper and soul lanterns, copper chains, campfires, hanging roots, cave vines and sulfur spikes. A crystal on a wall still has a lighter and a darker side. Since their pictures are brighter (`planes-on-a-stand.json`, run 52371942594, and `plants-in-the-light.json` on 1.12.2, 1.14.4, 1.16.5 and 1.19.3, run 52371947553, all pictures read) nothing is brighter than in 26.4.1, and amethyst has 83 to 84 % of its light up to 1.16.5. Ice and what is in a pot have about three quarters, and amethyst on a wall half, on 1.14.4 and 1.16.5 ([why](ROADMAP.md)) |
| **Light without shade and a spectator on 1.17 to 1.19.3**, in Mojang's own 1.17.1, 1.18.2, 1.19.2 and 1.19.3 beside 26.4.1 (`crossed-planes.json`, `planes-on-a-stand.json`, `stands-in-motion.json` and `icicles-in-play.json`) and in 1.17, 1.18, 1.18.1 and 1.19 (`planes-on-a-stand.json`), runs 52411028223, 52411033931, 52411039148, 52411044020 and 52411050561 | Crystals of ice and amethyst, on a wall too, lanterns, plants in a pot, chains, campfires, roots, vines and spikes are as bright as in 26.4.1 by day, and at night beside a torch. What has shade in a block keeps it. A spectator sees the newer blocks themselves, with nothing of the stands and no holes, and a stand that glows has its line |
| **The mark of a light block, on 1.14 to 1.16.5**, in Mojang's own 1.14, 1.14.4, 1.15.2, 1.16.1 and 1.16.5 beside 26.4.1 (scene `mark-of-a-light.json`, runs 52436606079 and 52440449004, every picture read) | In the same place, as large and with the right number, from the front, from the side, from above and below, in water and from 12 blocks away. By day the colors are within 2 of 255 of 26.4.1's, and in water within 5. Who looks up by 35 degrees sees 99 % of the light on 1.14.4 and 89 % on 1.16.5, and by 66 degrees 80 and 73 %. At night both follow the light of their place, and the whole picture of an older game is darker. None with stone in the hand, and none in survival. With bots of 47 to 779, with the pack and without (stage `light-marks`, run 52436609431). In a hall of 4,096 light blocks, half of them in water, no call takes more than 138,000 turns (`slowest.js`) |
| **The mark of a light block, on 1.9 to 1.13.2**, in Mojang's own 1.9.4, 1.10.2, 1.11.2, 1.12.2 and 1.13.2 beside 26.4.1 (scene `mark-of-a-light.json`, run 52470069400, every picture read) | In the same place, as large and with the right number, from the front, from the side, in water, at night and from 12 blocks away. It turns with the player and stays upright, so the steeper one looks up or down at it, the flatter it is. None with stone in the hand, and none in survival. With bots, who also look at which way each is turned (stage `light-marks`, run 52470073040). In a hall of light blocks no call takes more than 223,000 turns, and none of a walk through it more than 138,000 (`slowest.js`) |
| **What 1.9 to 1.12.2 lend by name**: chains, icicles, dripstone, sulfur spikes, soul fire, conduits and buttons, in Mojang's own 1.9.4, 1.10.2, 1.11.2 and 1.12.2 beside 26.4.1 (scene `lent-by-name.json`, run 52468094867, every picture read) | Each has its own form where 26.4.1 has it, hanging, standing and lying, and what the player digs, puts down, presses, lights and hits out is right too. Soul fire smokes. Real mossy walls and brown panes look as they do in 26.4.1 up to 32 blocks away, joined or alone, and farther off the walls have no moss and the panes are gray. Real levers that face east lean as those that face west, as those games always have them. With bots, stages `block-displays`, `block-looks`, `fire`, `dig`, `place`, `walk-through` and `new-blocks` (run 52468101792). The strings of that scene had been washed away by the water of a conduit. They were seen later, in the next row |
| **The last items of 1.9 to 1.12.2**: beds of every color in the hotbar, the hand, a chest, frames, on the ground and in the hands of an armor stand, in Mojang's own 1.9.4, 1.10.2, 1.11.2 and 1.12.2 beside 26.4.1 (scene `beds-of-every-color.json`, run 52474581088), and structure voids, strings, shulker boxes and nuggets in 1.9.4, 1.11, 1.11.2 and 1.12.2 beside 26.4.1 (scene `void-box-and-nugget.json`, run 52479061779). Every picture read | Every bed has its color, and up to 1.11.2 it is red in the player's own hand, where a click puts down that one bed and nothing from the other hand. A structure void can't be seen on 1.9.4, and the player aims at it, walks through it, hits it away and puts one down. On 1.9.4 its outline is as flat as that of a string. Real strings show, with a signal and without. The shulker box without a color looks as in 26.4.1 on the ground, in the hand and in a frame, and so does the iron nugget on 1.11 |
| **Icicles, dripstone and sulfur spikes on 1.13 to 1.13.2, and grindstones from 1.9 on**, in Mojang's own 1.12.2 and 1.13.2 beside 26.4.1 (scene `spikes-and-grindstones.json`, run 52467857505, every picture read) | Each has its own form, standing, hanging and on a wall. Real anvils and mossy walls beside them are as they were |
| **Signs that hang, on 1.19.3 and 1.19.4**, in Mojang's own games beside 26.4.1 on stable Calcite with 100 ms each way (scenes `hanging-signs-of-newer-woods.json` and `hanging-signs-by-hand.json`, run 52374429952), and every wood on every side with 1.19.2 and 1.20.1 beside them (run 52372303450, the pictures of each read) | As in 26.4.1 from 5 to 70 blocks, from behind, by day and at night, below a block and on a wall, with the words at every distance. No wood or word blinks on the way there (films of run 52372308019). Written, dyed, made to glow and dug as there. In the editor one of poplar is of oak and one of cherry on 1.19.3 of birch |
| **Sulfur spikes**, in Mojang's own 26.1.2, 1.21.11, 1.21.10, 1.21.8, 1.20.1 and 1.19.4 beside 26.4.1 (scene `sulfur-spikes.json`, run 52192909241, all pictures of each read), and 26.1.2, 1.21.11 and 1.19.4 without the pack (run 52195044588) | Each has its own form and stands where it does in 26.4.1, standing, hanging, grown together, in water and from 20 blocks away, beside real dripstone. The frame around one is the same. A few dots of the dripstone under a tall one show at its edges from near by. It was darker than the block then, which is [mended](#seen-crossed-planes). Without the pack it is dripstone, as before |
| **What acts as it does on a display** (`betterUnder`), and nether wart of every age, in Mojang's own 26.2, 26.1.2, 1.21.11, 1.21.10, 1.21.8, 1.21.4, 1.21.1, 1.20.1 and 1.19.4 beside 26.4.1 (scene `acts-as-it-does.json`, run 52196306678), and 26.2 and 1.21.11 without the pack (run 52196309593), all pictures of each read | Buttons on a wall, a floor and under a ceiling, pressure plates, golden dandelions and pots are where 26.4.1 has them, beside the game's own. The frame around each is the one in 26.4.1. A poplar button goes in when it is pressed and comes out again. Such a flower was darker than in 26.4.1 up to 1.21.11, which is [mended](#seen-crossed-planes). On a sapling it was as bright as it should be, but stood in the middle of its block and not where the server has it. Without the pack they are oak and a dandelion, as before |
| <a id="seen-crossed-planes"></a>**Crossed planes on a display**: ice crystals, golden dandelions, sulfur spikes and newer plants in a pot, in Mojang's own 26.3, 26.2, 26.1.2, 1.21.11, 1.21.10, 1.21.8, 1.21.5, 1.21.4, 1.21.3, 1.21.1, 1.20.6, 1.20.4, 1.20.2, 1.20.1 and 1.19.4 beside 26.4.1 (scene `crossed-planes.json`, runs 52216728267, 52216731257, 52216734289 and 52216738027, 14 pictures of each) | What stands or hangs is as bright as in 26.4.1 on all of them, both planes alike, by day, at night beside a torch and from 30 blocks away. The colors of a crystal from near by differ by 3 of 255 on average, and those of one that hangs by 4 to 5, on 1.21.10 and 1.21.11 by 11, where it has a warmer tone. Cracks lie on a crystal and on a spike, and a crystal that is dug is gone. No dot of the bud shows. One thing differs: up to 26.1.2 a few brown dots of the dripstone show at the edges of a spike. 26.2 and 26.3 have spikes of their own. A crystal on a wall was darker then, and is not any more (the next row) |
| <a id="seen-lights"></a>**Crystals on a wall, and torches, chains and lanterns of copper**, in Mojang's own 26.3, 26.2, 1.21.11, 1.21.10, 1.21.8, 1.21.4, 1.21.1, 1.20.4 and 1.19.4 beside 26.4.1 (scenes `crossed-planes.json`, runs 52236761416 and 52238028039, and `copper-lights.json`, runs 52236763982 and 52238024611) | As bright as in 26.4.1, by day, at night and from 30 blocks away. The colors of a crystal on a wall differ by 1 to 4 of 255 on average, where it was 31 to 36 with one display (run 52216728267), a standing chain of copper by 6 where it was 22, and one that lies by 4 to 5 where it was 9 to 14 (run 52235036256). Two things differ: the body of a copper lantern is a little darker, as every other model on a display, and of a plane that is seen exactly from its edge a line as thin as a hair is left. Beside a chain that lies a thin line of the iron one shows in its links, as before |
| <a id="what-lights-cost"></a>**What two displays for one block cost** (scene `lights-cost.json`: 512 of each, all in view, drawn by the processor) | Mojang's own 1.19.4, 1.21.1 and 1.21.8, with one display each (run 52232589414) and with two (runs 52233533313 and 52236758118): 512 crystals on walls or lanterns of copper take up to 2 ms more of each picture, and for chains that lie it can't be told. Of the bud under them 175, 138 and 201 dots showed in that picture with one display, and 114, 76 and 95 do now. A server doesn't notice: with 20 players in a town 5.36 and 5.38 ms of a tick beside a cave of 48 crystals on walls, 24 chains and 24 lanterns (run 52234140497), 4.63 and 4.58 without that cave, and 10.7 and 10.5 in the usual evening (run 52234144209), each build twice in turn on one machine |
| **Crossed planes beside the lid of a chest**, the two that have a number of their own in place of a side (`LID` and `UPRIGHT` in `shown.js`), in Mojang's own 1.21.11, 1.21.8, 1.21.1, 1.20.1 and 1.19.4 beside 26.4.1 (scene `a-chest-beside-a-crystal.json`, run 52220259117, each picture read but for the films) | Neither is taken for the other. A copper chest opens for the player and for a golem while the ice crystals beside it and a poplar sapling in a pot stand as in 26.4.1, and when a chest and a crystal change places each is what it should be. The crystal on a wall is darker, as above |
| **Playing with those**: bots on 1.13.2, 1.17.1 and each version from 1.18.2 to 26.2 (stages `tripwire` and `block-looks`) | Verified end to end. Two hooks and three pieces of string are placed, walked through, cut and torn as the server has them, and none was ever a newer block to the client. A shelf mushroom is placed, clicked, dug at a touch and walked past without the player being put back. In the chunks 673 to 3,736 states of newer blocks and 370 to 2,230 of real ones, none wrong |
| **Two slabs on each other**, and the oak slab only a command gives, in Mojang's own 1.8.9, 1.13.2, 1.16.5, 1.18.2 and 1.21.1 beside 26.4.1 (scene `double-slabs.json`, run 51187092574, all 28 blocks read on each) | From 1.13.2 on all as in 26.4.1, but for mud bricks up to 1.16.5, which are bricks, and on 1.13.2 a single blackstone slab, which is cobblestone: smooth sandstone, which is met more often, has the one look there is for it. On 1.8.9 each is its whole block, with its look where that has one: blackstone, tuff, sulfur and calcite |
| **How two slabs are lit**, in Mojang's own 1.8.9, 1.9.4, 1.12.2 and 1.13.2, with 1.14.4 and 26.4.1 beside them without the pack (scene `lit-to-the-foot.json`, runs 51680754693 without the pack and 51681241833 with it, every picture read and the foot of each block measured) | Where a place beside its side has no light, a slab takes that of the place below it (read in the 1.9.4, 1.12.2 and 1.13.2 jars, and gone in 1.14.4). So on a floor one block thick with a little light under it, two slabs have less than half the light at the foot that they have on the ground: 43 to 54 %. That goes for the game's own oak and cobblestone without the pack, and with it for the newer blocks that go as two slabs: 20 or 21 up to 1.12.2, six kinds of planks among them, and 15 on 1.13.2. On ground two blocks thick, and in a house whose storeys have a torch each, nothing of it shows. 1.8.9 has the same rule, and there no foot is darker. On 1.13.2 two blocks that aren't slabs were a quarter darker at the foot too, which nobody has looked into |
| **Playing with those packs**: bots on 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.18.2, 1.19.3, 1.21.1 and 1.21.11 (run 51187092574, six stages) | Verified end to end, with 118 to 3,310 states of newer blocks in the chunks and 346 to 1,970 of real ones, none wrong. Of each kind of borrowed state one block was placed and dug |
| **Soul fire** in Mojang's own 1.13.2, 1.14.4 and 1.15.2 beside 1.16.5 and 26.4.1 (scene `soul-fire.json`, run 51189332319, all five pictures of each read) | Blue, on soul sand and on soul soil, and it stays so when the player puts a stone beside it. One lit with flint and steel is blue too, and a click puts it out. Real fire is orange, on the ground at ages 0 and 1 and on a wall. The light around it is fire's, a little brighter than in 26.4.1 |
| **A chiseled bookshelf** in Mojang's own 1.14.4, 1.16.5 and 1.18.2 beside 26.4.1 (scene `chiseled-bookshelf.json`, run 51180011067, all 16 pictures of each read) | The same on all four: each of the six books alone, several and all of them, the four sides it can face, its back, and the item. A click on a spot puts a book in there or takes it out, one on an empty spot with an empty hand does nothing. It cracks while it is dug, comes loose with its books, and one the player puts down faces them |
| **Playing with it**: bots on the same three (the same run, the first seven stages and `shelves`) | Verified end to end, with 4,398, 4,458 and 5,045 states in the chunks, none wrong. `shelves` puts a book in each of the six spots and takes it out again |
| **A middle click in creative** in Mojang's own 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.19.2, 1.20.4, 1.21.3 and 26.4.1 with the pack, and 1.8.9, 1.12.2, 1.16.5 and 1.21.1 without (scene `pick-block.json`, runs 51206008287 and 51206012433, each picture read, and the server asked what is in the hotbar) | Right on all: poplar planks, stairs and a slab, sulfur bricks, deepslate, a copper chest, a lantern and a cherry log come to the hotbar as themselves, and dirt as dirt. A second click on sulfur bricks takes the ones that are there, also when the hotbar is full, and they are put down as sulfur bricks |
| **Blocks the best axe breaks at a touch** in Mojang's own 1.19.2, 1.19.4 and 1.20.1 beside 26.4.1 (scene `one-touch.json`, run 51195532594, all 19 pictures of each read) | They look the same, but for the poplar button, which stays a stand-in. A stripped log, wood, a bookshelf and three logs behind each other break at the touch, and a sniffer egg cracks and breaks, all as in 26.4.1, and so do sand, a plate and the button by hand. A crafter, which an axe isn't meant for, flickered until its time was up. Since the second try goes at the server's speed (run 51202341182, 1.19.2, 1.20.1 and 1.20.4) it cracks and comes loose |
| **A click on every block that isn't a whole one**, up to four places of it on each kind of block it goes as, in Mojang's own client with stone around it, which has to be whole afterwards (scene `clicks-on-looks.json`, runs 51073581908, 51074564254, 51075546029, 51076878183 and 51081581816) | Every click landed on it and on nothing else: 32 blocks on 1.8.9, 24 on 1.9.4, 1.10.2, 1.11.2 and 1.12.2, 89 on 1.13, 86 on 1.13.2, 75 on 1.14.4, 71 on 1.16.5, 76 on 1.18.2, 61 on 1.19.2 and 1.19.3, 53 on 1.19.4, 57 on 1.20.4, 56 on 1.21.1 and 31 on 1.21.11 |
| **Moss, lichens, veins and what moved to make room for them**, in Mojang's own client | Pictures of 1.14.4 and 1.16.5 (run 51204836874, scene `new-blocks.json`, the pages with moss carpet, pale moss, glow lichen, sculk veins, resin, trapdoors and planks read): right. Clicks (scene `clicks-on-looks.json`) on 1.14.4, 1.16.5, 1.18.2 and 1.19.2 (run 51204836896), 1.20.1 and 1.21.1 (run 51203785055): each landed on the block and on nothing else |
| **Displays over a stand-in**, in Mojang's own 1.19.4, 1.20.1, 1.21.1, 1.21.4, 1.21.11, 26.2 and 26.3 beside 26.4.1 (scene `displays-over-blocks.json`, run 51210279695; run 51211802288 on 1.19.4, 1.21.4 and 26.2 with 1,024 displays) | Read: the page of all of them on 1.19.4, the least alike pairs of 1.19.4, 1.21.4 and 26.2, and a house of newer blocks from outside, from inside, from 20 blocks away and by night. Each is itself. What differs is the shade: a display is evenly lit, so the soft shadow in a corner is missing. In the first run fine dark dots showed between two displays some way off, in the second none. A stone put against such stairs, fence and wall in creative went where it does in 26.4.1 |
| **Armor stands over a stand-in**, in Mojang's own 1.14.4, 1.15.2, 1.16.5, 1.18.2 and 1.19.3 beside 26.4.1 (scene `displays-over-blocks.json`, run 51236476520), and 1.14.4, 1.16.5 and 1.19.3 once more as the stands are sent now (run 51246096813) | Read: the house from outside, from above, from inside, from 20 blocks away and by night, a block of stairs and one of a fence before and after they were dug, a wall aimed at, and the 30 least alike pairs of 1.14.4, 1.16.5 and 1.18.2 of 255 to 368. Each that has a stand is itself but one, dug where it was aimed at, and as bright as its place. The house took 664 models then, where these games get at most 512, so the far part of its walls' inner sides was the stand-in. The one was a step of the wool stairs on 1.14.4, seen from 16 blocks: its stand-in came through in stripes, in both runs. That far away the stand was nearer to the eye than the stand-in by only two or three of the smallest steps the client's depth has, and the program that draws in these runs rounds by as much. Since then it is three to four, in nine distances instead of five (`RINGS` in `laid.calx`): that step is whole by day and by night (run 51251553162), and so are walls of stairs, fences and slabs from 7 to 29 blocks away on 1.14.4, 1.16.5, 1.19.3 and 1.20.1 (scene `displays-from-afar.json`, run 51250157080, all twelve pictures of each read) but for single dots. The light goes from block to block in steps where 26.4.1 blends it, and a chain on 1.14 and 1.15 is a fence |
| **Fences, bars and walls with fewer models**, in Mojang's own 1.14.4, 1.16.5, 1.19.4, 1.20.1 and 1.21.11 beside 26.4.1 (scene `fences-and-walls.json`, run 51318626696), and on 1.14.4 and 1.20.1 with a model for each part, as it was before (run 51319857498) | Read, all 19 pictures of each: a fence and bars in their 16 ways and a wall in 32 of its 162, from two sides; a straight stretch with a corner, a branch, a post alone and an end at a stone; and a fence placed and dug by hand, whose neighbours change with it. All fences and walls are as in 26.4.1 but for the shade. What differs from the pictures of before is animals, smoke and single dots. Bars are as they were too, which isn't quite right up to 1.21.8, the last without copper bars of its own (seen up to 1.20.1): a thin dark upright shows where two of them meet, since a model over a block can't leave out the end that touches the next, and on 1.14.4 loose ends have one that shows from both sides |
| **What armor stands cost those games** (scene `coats-cost.json`: a floor of 1,024 stairs, all in view, drawn by the processor; run 51240594230) | With 509 stands 1.14.4 went from 36 to 19 pictures a second, 1.16.5 from 33 to 23 and 1.19.3 from 14 to 9, so 24, 13 and 44 ms of each picture. With 791, while the limit was still 1,024, it was 47, 19 and 52 ms (run 51236625088), so the limit is 512. Not seen on a machine with a graphics card |
| <a id="what-stands-far-off-cost"></a>**Armor stands 32 to 64 blocks away**, in Mojang's own 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.17.1, 1.18.2 and 1.19.3 beside 26.4.1 (scene `stands-from-afar.json`: a wall from 26 to 58 blocks away and a floor of 1,024 stairs 35 to 66 blocks away, drawn by the processor; runs 52405067475, 52409412680 and 52410367396, all pictures read) | A wall of stairs, slabs, fences, brick walls, a bed, a sign and a chest is itself from 34, 42, 50 and 58 blocks, straight on and aslant, as far as the game sees. About 500 stands so far off cost as much as near by: 1.13.2 went from 57 to 39 pictures a second, 1.14.4 from 57 to 35, 1.16.5 from 54 to 38, 1.17.1 from 15 to 12, 1.18.2 from 20 to 15 and 1.19.3 from 19 to 16, so 0.015 to 0.033 ms for each stand. 1.9.4 went from 48 to 17 and 1.12.2 from 49 to 17, 0.075 ms for each. So those two stay at 32 blocks |
| **The same on 1.9 to 1.13.2**, by how worn an item is, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 beside 26.4.1 (scene `stand-in-colors.json`, run 51242494855) | Read: 56 stairs, slabs and whole blocks of wool, concrete, copper, wood, coral and stone. Each is itself |
| **Newer blocks in the ground**, in Mojang's own 1.9.4, 1.10.2, 1.12.2, 1.13.2 and 1.18.2 beside 26.4.1 (scene `blocks-in-the-ground.json`, run 51246654460, all seven pictures of each read) | Ore, raw gold, copper, mud, bricks and a bookshelf in a wall, what lies behind glass and over a slab, and a road. When a block is dug, the ones behind and beside it show their sides, and no others do. Planks at the end of a hole are brighter than in 26.4.1 up to 1.12.2, because a coat has no soft shadow |
| **A house of newer blocks, by day and by night, and every block once**, in Mojang's own 1.9.4, 1.10.2, 1.11.2, 1.12.2 and 1.13.2 beside 26.4.1 (scene `displays-over-blocks.json`, run 51246658697; the house and the 60 least alike pairs of 1.9.4, 1.12.2 and 1.13.2 read) | The house is itself, and digging and aiming work through its displays. Beyond 512 stands the stand-ins show. Two sides of mud bricks were black, those with the picture mirrored, and each side has been a model of its own since |
| **The same house, and rows of fences, bars and walls**, in Mojang's own 1.9.4 and 1.12.2 beside 26.4.1 (scenes `displays-over-blocks.json`, run 51329900061, and with half as many stands run 51335711053, and `fences-and-walls.json`, run 51335650046: the twelve of the house and all 19 of the rows read) | With 512 stands the house is itself from outside, and inside but for the corners of its walls. With 256 it was itself up to some ten blocks away from outside, and inside all its walls were stand-ins, because its roof of 121 slabs took nearly all the stands. A fence, bars and a wall in a row, at a corner and beside stone are right, also when one is placed or dug. A single straight piece of a low wall with nothing beside it shows the cobblestone post of its stand-in, and a tall wall shows the edges of its posts |
| **Doors, lanterns and the signs of every wood**, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 beside 26.4.1 (scenes `doors-and-lanterns.json`, run 51329905232, and `signs-of-every-wood.json`, run 51329910795, read) | Right, but for bits of the stand-in in a door's windows, a flame on top of a lantern, and hanging signs, which stay oak signs |
| **Walking, clicking, placing and digging beside the stands**, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 beside 26.4.1 (scene `beside-stands.json`, run 51323023522, all read) | As in 26.4.1: the player walks through, clicks and hits reach the block, and nothing is taken from a stand |
| **Newer blocks while they change**, every picture the game drew, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 (scene `stands-in-motion.json`, run 51567758647, and the same on `main` before it, run 51567763469, all read) | Four crafters, four chiseled bookshelves and four copper doors, changed three times each. Before, nearly every change had one or two pictures with the old look and the new one beside each other, the new one turned the wrong way. Now each changes in one picture, but for a side that shows only after the change: the edge of one door and the side of one bookshelf, for one picture |
| **The stands from all sides, under a roof and for a spectator**, every picture the game drew, in Mojang's own 1.9.4, 1.12.2, 1.13.2, 1.15.2, 1.16.5 and 1.19.3 beside 26.4.1 (scene `stands-in-motion.json`, run 51573282376), and 1.14.4, 1.15.2, 1.16.5 and 1.19.3 again after the spectator's holes were mended (run 51574275616, all read) | Sides that show only after a change are right from the first picture. The strip of stand-ins at the lower edge is gone from a wall. A ceiling still has one at its edges. A spectator sees the newer blocks up to 1.16.5, with nothing of the stands, but for a trace of 1.6 % on 1.9.4 to 1.13.2, and the stand-ins on 1.19.3 (no longer, see above). In the first run 1.15.2 and 1.16.5 had holes in the shape of armor stands there. Up to 1.12.2 a block under a roof one block above it is brighter for one picture when it appears |
| **What is smaller than its stand-in**, in Mojang's own 1.9.4, 1.11.2, 1.12.2 and 1.13.2 beside 26.4.1 (scene `smaller-than-the-stand-in.json`, runs 51583287864 and 51604575980, all pictures of each read, and 51612171415 for the lectern and the bell) | Newer flowers and saplings, lecterns, candles, campfires, amethyst, eggs, dripleaves, crops, buttons, corals, a spore blossom, sculk veins and glow lichen are themselves, with nothing of a stand-in beside them. In these runs a lectern showed no book and a bell was a block of gold. In the third the book lies open on it up to 1.12.2, without the two pages that stand up in 26.4.1, and the bell hangs in its frame. In the first run the veins had a flat lid up to 1.12.2, and on 1.13.2 the sky showed at the edges of a campfire. Neither did in the second, but for a thin dark strip at a campfire's lower edge on 1.13.2. A flower more than 16 blocks away is its stand-in |
| **What the newest game draws by code**, in Mojang's own 1.9.4, 1.12.2 and 1.13.2 beside 26.4.1 (scene `drawn-by-code.json`, runs 51605528598 and 51609905620, all pictures of each read) | Golem statues in their four poses, copper chests alone, in twos and from above, piglin heads in their sixteen turns and on walls, pots and bells are themselves near by, also when one is aimed at, opened or dug and for a spectator. A chest's lid stays shut. At 28 blocks statues and heads are their stand-ins. In the first run a chorus plant showed under two of the sitting statues on 1.13.2, the gray of a skull through the heads on walls, and heads turned halfway had flat ears. None of it did in the second |
| **Newer blocks from afar**, in the same games beside 26.4.1 (scene `seen-from-afar.json`, run 51609901277, all fourteen pictures of each read) | Trees of red, orange, yellow, cherry, pale oak, azalea and mangrove leaves have their colors at 40 and at 55 blocks and for a spectator, and look right from below them. On 1.12.2 cherry and pale oak have black holes where there should be sky. Walls of sixteen newer blocks are right at 16 blocks. At 40 six or seven of them are stand-ins of nearly the same color up to 1.12.2, and all are themselves on 1.13.2. Weeping, twisting and cave vines are themselves near by up to 1.12.2, with a tuft of green at the ceiling, and green vines at 25 blocks. Shulker boxes are themselves on all three from every side, and open |
| **What a recipe takes, up to 1.21.1**, in Mojang's own 1.13.2, 1.16.5 and 1.21.1 beside 26.4.1, 1.18.2 and 1.20.4 at 100 ms, and 1.14.4 without the pack on the stable Calcite (scene `recipe-book-played.json`, runs 52278368366, 52278372596 and 52278376456, every picture read) | Copper ingots lie on the grid where nine are asked for and five are there, as in 26.4.1. Before, 1.14.4 with the pack had stand-ins there (run 52269549327). A click lays out a recipe once, with shift for all, by hand, at the table, in the furnace and in the blast furnace, and what comes out is right. Up to 1.20.4 the recipe was still red if the game lacks what it takes, which the next line is about |
| **Recipes that newer items make, 1.13 to 1.20.4**, in Mojang's own 1.13.2 and 1.16.5 (run 52281959788), 1.14.4 and 1.20.4 at 100 ms (run 52281963817), and 1.18.2 without the pack on the stable Calcite (run 52281968152), scene `recipe-book-played.json`, every picture read beside 26.4.1's | With ingots, planks, a log and deepslate in the inventory the same recipes are white as in 26.4.1, and the same ones are shown among what can be made. They turn red once too little is left. A click, one with shift, what is missing, and what a furnace makes of raw copper are as before |
| The same with bots, stages `recipe-book` and `crafting`, without the pack on seven versions from 1.13.2 to 1.21.4, with it (run 52281978713) and at 100 ms on four (run 52281985711). Charcoal of a pale oak log without the pack on 1.13.2, 1.16.5, 1.18.2, 1.20.4 and 1.21.1 and with it on 1.13.2, 1.16.5, 1.17.1, 1.19.4 and 1.20.6 (run 52283455562) | All passed. Charcoal stays red from 1.17 to 1.20.4 and a click on it works ([why](ROADMAP.md)) |
| **What newer blocks can be cut into**, in Mojang's own 1.14.4, 1.16.5 and 26.2 beside 26.4.1 (run 52288744733), and without the pack 1.15.2, 1.18.2, 1.21.1 and 1.21.4 at 100 ms on the stable Calcite (run 52288748227), and six of them once more with two clicks of the scene mended (runs 52290056988 and 52290060812), scene `stonecutter-cuts.json`, every picture read | Tuff, deepslate, a block of copper and polished calcite have the cuts they have in 26.4.1, in the order of that version. Andesite and polished diorite, which they look like in some of these, have their own after them. Tuff that is taken out before its cuts are there comes back whole, and has all of them the next time. Bots put in all 86 blocks that can be cut on 1.13.2, 1.14.4, 1.16.5, 1.18.2, 1.19.4, 1.21.1, 1.21.4 and 26.2: each had all of its cuts, 382 in all, and each made what it showed |
| **The recipe book when the pack comes in the world**, in Mojang's own 1.13.2, 1.16.5, 1.21.4 and 26.2 (run 52285422949), and 1.14.4, 1.19.4 and 1.21.1 at 100 ms on the stable Calcite (run 52285426910), scene `recipe-book-and-a-late-pack.json`, `pack=late`, every picture read | Before the question polished calcite is polished diorite in the book, and up to 1.16.5 a block of copper is terracotta. After a yes both are themselves with nothing learned since. A click then lays out nine copper ingots, too few of them are shown in red, and recipes learned later are right too |
| **Newer items in the recipe book**, in Mojang's own 1.21.3, 1.21.8, 1.21.11 and 26.2 beside 26.4.1 (scene `recipe-book-looks.json`, runs 52225103142 and 52225768710, every picture read) | In the first run a red cushion took red carpet and planks, a shelf mushroom's recipe a brown mushroom. In the second all four recipes show the same as in 26.4.1, take turns in the same way and light up when the player has what they take. The recipe that is clicked lies in the grid as itself |
| **Cushions in the hand**, in Mojang's own 1.14.4, 1.16.5, 1.18.2, 1.20.4, 1.21.1, 1.21.3, 1.21.8, 1.21.11 and 26.2 beside 26.4.1 (scene `cushions-in-the-hand.json`, runs 52227866485 and 52227869164 at 100 ms, and 52229811131 and 52229814285, every picture read) | Laid on the ground, a slab, a fence and in a gap one block high, refused at a wall, the last one of a stack, moved in the inventory with its name, in a chest, a frame, thrown, in the hands of a mannequin and an armor stand, and moved in the creative inventory: as in 26.4.1, with 100 ms there and back too. No carpet and no armor stand shows in between. A real armor stand and a real carpet beside them stay what they are. A middle click on one that lies takes it from 1.21.4 on. Before that a game asks nobody for a mob it doesn't know |
| **Cushions with a pack that comes late**, in Mojang's own 1.16.5, 1.20.1, 1.21.1, 1.21.8 and 26.2 (scene `cushion-and-a-late-pack.json`, run 52227401249, every picture read) | Carpets before, cushions from the moment the pack is there, with nothing given again, and both go down as cushions |
| **What people build with a lot**, in Mojang's own 1.9.4, 1.11.2, 1.12.2 and 1.13.2 beside 26.4.1 (scene `common-builds.json`, runs 51619139984 and 51621031802 with the pack, 51619144250 and 51621027437 without it, every picture read) | With the pack: walls, stairs and slabs of crimson, mangrove, cherry, warped and pale oak wood, of blackstone, deepslate and red concrete are right from near by. At 40 blocks all those planks are still themselves, and the stairs, slabs and logs are their stand-ins. Scaffolding is right but for the ladder in its frame, from below and from close by. Turtle eggs and sea pickles on land are right up to 1.12.2, only turned otherwise. Without the pack: the walls of red, pink and teal wood have about their color, where they were brown and yellow, and so have stripped logs. Mangrove stairs are bricks. Cherry stairs are birch and crimson ones dark oak, as no stairs of their colors are there. Scaffolding is a ladder, and turtle eggs are flower pots up to 1.12.2 |
| **What is ready to harvest, without the pack**, in Mojang's own 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.18.2 and 1.19.4 beside 26.4.1 (scene `what-is-ripe.json`, run 51628231424), and with the pack on 1.12.2 and 1.16.5 (run 51628235783), all six pictures of each read | Beetroots, a torchflower's and a pitcher plant's crop, sweet berries, glow berries, hives, composters and cauldrons: each looks another way at every step that matters, and what is ready looks like nothing else beside it. When a stone beside such a plant is dug, the plant stays on every version. With the pack everything is itself. In that run a composter less than half full had water in it on 1.12.2. It has none in a later one, on 1.9.4, 1.12.2 and 1.13.2 (run 51653509095, all read) |
| **The same three on 1.14 to 1.19.3**, in Mojang's own 1.14.4, 1.16.5, 1.18.2 and 1.19.3 (scenes `smaller-than-the-stand-in.json`, `drawn-by-code.json` and `blocks-that-shine.json` with 26.4.1 beside it, runs 51628840053, 51628836012 and 51628832240, and 51632291809, 51632283202 and 51632287503 after what follows was mended, every picture read) | Copper chests, golem statues, pots, piglin heads, bells, lecterns, campfires, crystals, plants, corals, copper bulbs, froglights, shroomlight, honey and two slabs on each other are themselves, and a room lit by the lamps is as bright as in 26.4.1. In the first runs chests, statues and pots were pink and black on 1.19.3, which loads only the pictures its list of the block sheet names. The gray of a skull showed through the heads on the floor on 1.16.5 and 1.18.2, where the game draws a skull a trace nearer. Tinted glass and brittle ice couldn't be seen through on 1.16.5, and the green of a vine showed between the sculk veins on 1.14.4 and 1.16.5. None of it did in the second |
| **What the newest game draws by code on 1.19.4 to 1.21.8**, in Mojang's own 1.19.4, 1.20.4, 1.21.1, 1.21.4 and 1.21.8 beside 26.4.1 (scene `drawn-by-code.json`, run 51632295776, all pictures of each read) | Copper chests alone, in twos, from above and beside a hand, golem statues in their four poses, pots, bells and piglin heads are the same as in 26.4.1, for a spectator too. At 28 blocks the statues are their stand-ins |
| **What that costs a server** (six bots in a town, 1.9.4, 1.12.2 and 1.13.2, two rounds of three minutes with and without what lies under coats, run 51607403493) | No difference: 1.96 ms of a tick for all of Refract with it and 2.02 without, 13.0 and 13.8 µs a call, the longest 1.9 and 1.4 ms |
| **The same on 1.14.4, 1.16.5 and 1.19.3** (six bots in a town, two rounds of three minutes with and without what these versions got of it, run 51628910209) | 0.007 ms more of a tick for each player: 1.91 ms for all of Refract where it was 1.87. A call takes as long as before, 12.9 µs, and the longest took 2.1 and 1.3 ms |
| **What armor stands cost 1.9 to 1.13.2** (scene `coats-cost.json`, the same floor, drawn by the processor; run 51243303886) | With 509 stands 1.9.4 went from 26 to 13 to 16 pictures a second, 1.12.2 from 41 to 24 and 1.13.2 from 36 to 19, so 16 to 38 ms of each picture, and back when they were gone. So the limit of 512 is theirs too |
| **Whole blocks on 1.8**, in Mojang's own 1.8.9 with the pack (scene `whole-blocks-on-1.8.json`, run 51613476495, every picture read), and without it (run 51607837913) | All of them in rows, a room of them by day, by night and with a torch, a wall from 6 to 30 blocks away, and one a player walks along and to and fro in front of: each is itself up to where the 256 end, and that edge stands still. The cracks of digging show, a block that is broken, blown up or pushed by a piston leaves nothing in the air, and a pushed one has its look again when it has arrived. Without the pack all is as before |
| **Whole blocks on 1.8 in stairs, slabs, carpets, plates, snow and other items**, in Mojang's own 1.8.9 with the pack beside 26.4.1: a floor and two walls of each of 13 blocks, one or two for each shape of item, from inside and from six blocks away (run 53009633835), and the scene above once more on 1.8.9 (run 53009644937), every picture read | Each looks like 26.4.1's. Specks of the item show on a few floors, the most in gray concrete, whose item is an enchanting table. Before the items were pressed thinner, they showed in 3 to 5 % of the picture, measured on the first three from inside (run 52994790599). That machine has no graphics card and shows about ten times as many specks as one does. The cracks of digging don't show to who looks at a side dead straight |
| **The items themselves**, in Mojang's own 1.8.9 and 1.8 with the pack (scene `what-lies-and-carries-on-1.8.json`, runs 52994797179 and 53009655014) and without it beside 26.4.1 (run 52994805423), every picture read | In the own hand, from in front, in another player's hand up close and 12 and 20 blocks away, in the window, placed, dropped and picked up again: with the pack as without it. On 1.8 those that lie stand on their edge when dropped, and a frame shows them from above. On another's head stairs, slabs and carpets are whole blocks |
| **Lanterns on 1.8**, in Mojang's own 1.8.9 and 1.8.3 beside 26.4.1 with the pack (scene `lanterns-on-1.8.json`, runs 52236907234 and 52236883773, the second with 100 ms), and 1.8.9 without it (run 52229236783), every picture read | Each hangs or stands where it does on 26.4.1, by day and by night, from all sides and while one walks past. One that is put down is a torch for a twentieth of a second first, and one that is dug leaves nothing. The minecart with a command block is a plain minecart in the chest, the bar and the hand. Without the pack lanterns are torches as before |
| **The items that carry their pictures**, in Mojang's own 1.8.9 with the pack (scene `carriers-on-1.8.json`, run 51613482093, every picture read) | As ever in a chest, in the own hand and another's, on the ground, in frames, in minecarts, with endermen, falling and as blocks. On the heads of others is what looks most like them. On the player's own head, from outside, is the plate |
| **Playing among them**: bots on 1.8.9 with the pack (stages `whole-blocks`, `block-looks` and `dig`, run 51603487626) and four players who run through a town of some thousand (run 51586092510) | Verified end to end. In the town the longest of 439,205 calls took 1.2 ms |
| **How long a call of the plugin takes** that hands them out (bots on 1.14.4 to 1.20.4, `/profile plugins`) | Up to 20.3 ms on GitHub's machines while each went through all the steps, 170 packets in one call (run 51237152831), and Calcite ends a connection at 20. Since then the steps see one of each kind (`engine/alike.calx`) |
| **The same on 0.2.0's packs**, to see that the test finds a miss (run 51071200542) | It names three of four places of leaf litter and both ages of a torchflower crop on 1.19.2, and the spore blossom on 1.16.5. The same places in 26.4.1 all land, so the test points right |
| **What that changed in the packs**, beside 26.4.1 (runs 51057747923, 51060544250 and 51064670278, each block that changed read in up to four of its states, and the 60 least alike looks of each game; compared: 1,090 looks on 1.14.4, 1,173 on 1.16.5, 1,321 on 1.18.2, 1,190 on 1.19.2, 1,177 on 1.19.3, 1,086 on 1.19.4, 679 on 1.20.4, 685 on 1.21.1 and 396 on 1.21.11) | Right, with the same differences as before |
| **Playing with those packs**: bots on 1.14.4, 1.16.5, 1.18.2, 1.19.2 and 1.19.3 (run 51055620235, the first seven stages) | Verified end to end, with 3,798, 3,858, 4,445, 3,886 and 3,712 states in the chunks, none wrong. So are 1.14.4, 1.15.2, 1.19.4, 1.20.4, 1.21.1 and 1.21.11 with the packs in the recipe's new form (run 51064670278), with 3,798, 3,724, 3,431, 1,716, 1,714 and 1,016 |
| **A server with a pack of its own**, bots on 1.20.4 and 1.20.6 now that their packs have blocks (`textures.js`) | Verified end to end: the server's pack on top, the block it changes as its stand-in, everything else as itself, and only stand-ins where the server's pack can't be read |
| **The same on 1.21.4 and 1.21.11**, whose packs have blocks too now | Verified end to end. The block the server's pack changes stays its stand-in. A copper nugget on 1.21.4 stays itself although that pack changes the iron nugget it goes as: from 1.21.2 on it names a model of its own |
| **Chunks of deepslate** through the engine: 1,000 of them, each with eight sections of deepslate, its ores, tuff and what else lies there (five runs each, the median) | Not slower. 1.8.9: 250 ms before the blocks, 251 with them. 1.16.5 with the pack: 133 and 127 |
| A chain that loses a step | Seen once for real, on a busy machine: a call of 1.3 ms took 184 ms by the clock and was dropped, and the chain stood still for the two and a half minutes the test waited, because the empty server had stopped the task that looks in on it. Run since with a build that drops a fetch's result on purpose, the longest wait there is: it started over by itself, and the packs were ready 50 seconds after the start. On 22 December, with several test servers and builds on one machine, 6 of 24 starts had a step like that while the packs were made: 55 to 330 ms by the clock and under 4 ms of the processor, one or two a start. Since then only that step is taken again and not all of them, three seconds later. A test drops every single step in turn, and every two in a row, and the packs are finished each time (`making.calx`) |
| A server five times as slow: the plugin has 2 ms of a tick instead of 10 (`textures.js --tight`, run 52227000111) | Verified end to end. One step was lost and taken again. The packs were ready after 47 seconds, and bots on 1.12.2, 1.16.5 and 1.21.4 got theirs. |
| A server ten times as slow: 1 ms (`textures.js --tight` since 28 December 2026, ten servers on machines of their own, run 52280729772) | Verified end to end, all ten. Three to five steps were lost and taken again, the packs were ready after 95 to 156 seconds, and bots on 1.12.2, 1.16.5 and 1.21.4 got theirs. 0.3.0's much smaller packs took 8.4 seconds (run 51060297444). For some days in between they were never done: the armadillo's shape and walk were one step, and that alone took 1.1 to 1.2 ms (run 52225314976) |
| A machine with eight times as many programs as cores, and players on 1.8.9, 1.12.2, 1.16.5 and 1.21.4 who come while the packs are made (`textures.js --busy --early`, run 52225314976) | Verified end to end. The busy machine had them ready after 39 seconds. Who came when they were half written was in the world with the pack after 0.5 to 5 seconds. With Mojang's file handed out slowly they were let in after 11 and got the pack after 86 |
| What a lost step costs, counted in the unit tests' pretend server with all packs | One bad spell: 528 ticks instead of 934 now that the steps grow again. Two: 1,690 instead of 3,979. Three: 3,557 instead of 7,098 |
| An empty server that pauses after 1 second | The chain went on, and the packs were ready after 10 seconds |
| **A pack that comes in the world**, from a server that fetches it slowly: bots on 1.8.9, 1.12.2, 1.16.5, 1.18.2, 1.20.1, 1.21.1, 1.21.4 and 26.3 (`textures.js --early`, run 51178939265, with 10 ms for a packet and not the usual 20), and Mojang's own 1.8.9, 1.16.5, 1.20.1 and 1.21.1 (`pack=late`, run 51177587986, each picture read) | Verified end to end on Calcite `326e10a2`, the first with #1517. The bots were let in after 11 seconds, and the pack came about 21 seconds later. The game asked in the world. After a yes the blocks that stood there and the items in the hand and the bar changed from their stand-ins to their own look, with nobody moving or joining again |
| Bots that say yes, late, no, that it failed, or nothing, and a server with its own pack (the same command) | Verified end to end on 1.8.9, 1.14.4, 1.16.5, 1.20.1, 1.21.1, 1.21.4 and 1.21.11, with Calcite `4a01b34d` serving the packs |
| **Beneath the server's own pack**: bots on 1.20.4, 1.20.6 and 1.21.1, on Calcite `3947633f`, with a pack that changes the model a copper nugget goes as, and on 1.21.1 the block states leaf litter is lent, and with one that can't be fetched | Verified end to end. Those keep their usual stand-ins. All other items go out as themselves, 352 of 353 on 1.21.1, and the chunks come after 0.3 seconds. With the pack that can't be fetched players get the usual stand-ins after 2 seconds, and the log says why |

**Worn items and what a sword does otherwise**, in Mojang's own 1.9.4, 1.11.2, 1.12.2 and 1.13.2 (scene `worn-items.json`, runs 50973038349 and
50974927028, the pictures of the hands and the chest read on each, and the tooltips on 1.9.4 and 1.13.2):

- New, a little worn, half worn and nearly broken, 27 kinds and states show the right item with a bar as long as it should be, also the real
  tools beside them. A copper pickaxe that digs a stone is worn by one on the server and stays a copper pickaxe all the while.
- A harness has no sword's lines in its tooltip. A harness and a mace hit a pig, and a disc used on grass does nothing.
- In creative a disc in the hand breaks a block. In survival it breaks a cobweb for the player alone, and the server puts it back after one to two seconds.

The items in Mojang's own client, version by version. Each run's scene is `tests/harness/scenes/newer-items.json`: the
pack is accepted, everything the version lacks lies in chests, and six things are held in the hand. "Compared" is
`tests/harness/bin/item-looks.js` against the same items in 26.4.1 (run 50937453409); "read" means that somebody looked at
the pictures. How a pack is shared is in `tools/textures/made.json`.

| Version | Run | Seen |
|---|---|---|
| 1.8.9 | 50933843575 | Read. Leaf litter and moss show their own look, the rest their stand-ins; `dirt_path` had no picture yet |
| 1.9.4, 1.12.2 | 50971665624, 50975597760 | 99 and 97 items with a look, read. Right. In the first run iron nautilus armor was too bright and black behind |
| 1.11.2, 1.13.2 | 50971665624 | 98 and 94 with a look, read. Right on 1.13.2, and on 1.11.2 but for the same armor, which has the same file as on 1.12.2 now |
| 1.9.4, 1.11.2, 1.12.2, 1.13.2 | 51025774916 | With the items that stack: 319, 302, 300 and 262 with a look. Every chest read. Right |
| The same four | 51192230845 | With the newer blocks and food as well: 1074, 1033, 983 and 880 with a look. Every chest read. Right |
| 1.14, 1.14.1, 1.14.2, 1.14.3 | 50942480813 | 809 items compared on each, the four the same but for what shimmers. The first twelve chests of 1.14 and all hands read. Off: 1, 2, 3, 4, 5 and 6 below |
| 1.14.4 | 50925712830, 50927885574 | Read, before there was a comparison |
| 1.15, 1.15.1 | 50943336720 | 802 compared on each. 25 of 30 chests are the same to the pixel as on 1.15.2, and the other five, eight chests of 1.15 and the hands were read. Off: 1, 2, 3, 4 |
| 1.15.2 | 50936673484 | 802 compared, read. Off: 1, 2, 3, 4 |
| 1.16 | 50943336720 | 711 compared. 24 of 27 chests the same as on 1.16.1, the other three and the hands read. Off: 1, 2, 3, 4 |
| 1.16.1 | 50936673484 | 711 compared, read. Off: 1, 2, 3, 4 |
| 1.16.2 | 50943336720 | 710 compared. 24 of 27 chests the same as on 1.16.5, the other three, eight more and the hands read. Off: 1, 2, 3, 4 |
| 1.16.3 | 50947127195 | 710 compared. 24 of 27 chests the same as on 1.16.2, the other three, the first six and the hands read. Off: 1, 2, 3, 4 |
| 1.16.5 | 50933843575 | 710 compared, read. Off: 1, 2, 3, 4 |
| 1.17 | 50947127195 | 586 compared. 19 of 22 chests the same as on 1.17.1, the other three, the first six and the hands read. Off: 1, 2, 3, 4 |
| 1.17.1 | 50936673484 | 586 compared, read. Off: 1, 2, 3, 4 |
| 1.18 | 50947127195 | 585 compared. 19 of 22 chests the same as on 1.18.2, the other three, the first six and the hands read. Off: 1, 2, 3, 4 |
| 1.18.2 | 50941889389 | 585 compared, read. Off: 1, 2, 3, 4 |
| 1.19 | 50947127195 | 534 compared. 18 of 20 chests the same as on 1.19.2, the other two, the first six and the hands read. Off: 1, 3, 4 |
| 1.19.2 | 50936673484 | 534 compared, read. Off: 1, 3, 4 |
| 1.19.3 | 50936673484 | 500 compared, read. Off: 1, 3, 4 |
| 1.19.4 | 50925712830, 50927885574 | Read, before there was a comparison |
| 1.20.1 | 50936673484 | 431 compared, read. Off: 1, 4 |
| 1.20.2, 1.20.4, 1.20.6 | 50941255941 | 431, 374 and 356 compared, read. Off: 1, and 4 on 1.20.2 and 1.20.4 |
| 1.21.1, 1.21.3, 1.21.4 | 50925712830, 50927885574 | Read, before there was a comparison |
| 1.21.5 | 50941255941 | 290 compared, read. Right |
| 1.21.6, 1.21.8 | 50941889389 | 271 and 270 compared, read. Right |
| 1.21.10 | 50939973582 | 198 compared, read. Right |
| 1.21.11 | 50941889389 | 181 compared, read. Right |
| 26.1.2, 26.2, 26.3 | 50939973582 | 180, 149 and 28 compared, each the same to the pixel. Hands read |
| 26.4, 26.4.1 | 50937453409 | Offered nothing, joined as before |

What was off in those runs, all of it in the items and none in how a pack gets there:

1. As items, `cherry_leaves` (up to 1.19.3), `pale_oak_leaves` (up to 1.20.6) and `mangrove_leaves` (up to 1.18.2) were tinted green:
   the game colors a model by the item it is sent. *Right since.*
2. The light falls on `calibrated_sculk_sensor` (up to 1.16.5) and `shelf_mushroom` (1.15 to 1.16.5) from another side. 26.4.1 lights
   them from the front. 1.14 to 1.15.1 don't know that, and 1.15.2 to 1.16.5 light the wrong sides then, so up to
   1.16.5 the packs leave it out. *A little darker on one side.*
3. `piglin_head` (up to 1.19.2) is Refract's own model and had its ears closer to the head and sat a pixel too high;
   `decorated_pot` (up to 1.19.3) was darker. *Right since*, but for the pot up to 1.16.5, for the same reason as 2.
4. `ominous_bottle` shimmered as if enchanted, up to 1.20.4. *Right since.*
5. `honey_bottle` was red and purple. *Right since.*
6. `honey_block` was paler. *Right since.*

The copper golem statues, which have Refract's own model, lacked the tip of the antenna up to 1.21.8, and the straw bed its
loose straws. `wind_charge` shines a little purple up to 1.16.5, as the experience bottle it is there always does. From 1.17 to 1.20.4 the pack [keeps that off](#no-glint).

Seen again the same way since. The number is how many items are 6 or more apart from 26.4.1, where 0 is the same picture and 255 is
black against white. Most of those are blocks such as calcite, which 1.15 to 1.16.5 light a shade darker on every side.

| Version | Run | Compared | 6 or more apart | Seen |
|---|---|---|---|---|
| 1.9.4 | 51192230845 | 1117, of which 439 are the same to the pixel | 48 | The 16 maps, and what the game has itself: older spawn eggs, the structure block. Stone stairs were cobblestone and a pumpkin had a face, because these games have other things by those names. That is put right (`named` in [`files.js`](../../tools/textures/files.js)) |
| 1.11.2 | 51192230845 | 1091, of which 421 are the same to the pixel | 61 | The same |
| 1.12.2 | 51192230845 | 1042, of which 419 are the same to the pixel | 62 | The same |
| 1.13.2 | 51192230845 | 896, of which 376 are the same to the pixel | 34 | The 16 maps, and stairs, slabs and walls of diorite, granite and the like, which have the stone of 1.13.2 as the blocks beside them do |
| 1.14.4 | 50971830103 | 809, of which 328 are the same to the pixel | 4 | Leaves, honey and the bottles as in 26.4.1 |
| 1.15.2 | 50974390117 | 802 | 13 | Leaves, the ominous bottle and the piglin head as in 26.4.1. The pot and the sculk sensor are darker on one side |
| 1.16.5 | 50974390117 | 710 | 11 | The same |
| 1.19.2 | 50974390117 | 534 | 1, the wind charge | The same, and the pot as in 26.4.1 |
| 1.20.4 | 50971830103 | 374 | 0 | Leaves and the ominous bottle as in 26.4.1 |
| 1.21.3 | 50979986993 | 311 | 0 | The statues have their antenna and the straw bed its straws, as in 26.4.1 |
| 1.21.4 | 50979986993 | 301 | 0 | The same |
| 1.21.8 | 50979986993 | 270 | 0 | The same |
| 1.21.10 | 50979986993 | 198 | 0 | The same |

Worn armor in Mojang's own 1.21.3, 1.21.4, 1.21.8 and 1.21.10 (run 50979986993, scene `worn.json`, each picture read): copper is
copper on the player, in the player's own window, on armor stands, with a trim, and on a horse. Netherite is netherite on a horse. Iron, gold,
chain, turtle, elytra and netherite on a stand look as they always did.

The same scene on 1.20.1, 1.20.4, 1.20.6 and 1.21.1 (run 51211208467, the pictures of the player from the front, the player's own window, the stands and the
horse read on each): copper is copper on the player, in the window and on a stand, with none of the iron to be seen. With a trim of its own it is iron with
that trim, and on a horse it is iron.

The first three blocks, leaf litter, moss and torchflower, before there was a tool that finds them:

| | 1.8.9 | 1.16.5 |
|---|---|---|
| Mojang's own client, yes to the pack (run 50917225513, every screenshot read) | Drawn right: all four amounts of leaf litter, a patch with every facing, moss, torchflower, the items in a chest and in the hand. Real dead bushes, plates, saplings, infested bricks and note blocks look as they should. Leaf litter and moss placed by the player stay, and leaf litter dug by the player is gone on the server | The same, and the torchflower and amethyst shard as items |
| Mojang's own client with 1.8's setting left alone (run 50917919337) | Asked nothing, joined and stayed for 60 seconds | |
| Yes without a `server-resource-packs` folder (the same run) | **The game crashed** | Logs an error and goes on |
| No, in a real client (run 50903433349, with an earlier pack) | Plays on with today's stand-ins | The same |
| Real terrain, view of 10 chunks, answer after 3 s | 473 chunks, all within 0.8 s of the answer, no time-budget fault | The same |

The other answers, in Mojang's own 1.14.4, 1.16.5, 1.20.1 and 1.21.4, one for each way the game asks. The game was asked once
in every run and stayed in, and the first chest, the mace's lines and the mace in the hand were read:

| | 1.14.4 | 1.16.5 | 1.20.1 | 1.21.4 |
|---|---|---|---|---|
| No (run 50947963794) | Plays on with the stand-ins | The same | The same | The same |
| Yes, and the download fails (run 50964652772) | Says nothing and plays on with the stand-ins | The same | Asks "Server resource pack couldn't be applied": *Proceed* or *Disconnect*. After *Proceed* the player plays on with the stand-ins | Says "1 out of 1 pack(s) failed to download" in the corner and plays on with the stand-ins |

With a second offer since, on Mojang's own games beside stable Calcite, pictures and items read. The first download breaks off after 100 kB, and the second brings the pack: 1.8.9, 1.12.2, 1.16.5, 1.17.1, 1.18.2, 1.19.4, 1.20.1 and 1.20.2 (run 52383737425), 1.20.4, 1.20.6, 1.21.3
and 1.21.8 (run 52383742031), all asked once, with nothing left on the screen of the first try. Both fail: 1.16.5, 1.18.2, 1.20.1 and 1.21.4 (run 52383746525) as in the table, with the question of 1.17 to 1.20.2 once and two words in the corner on 1.21.4. Beside a server's own
pack, 1.20.4, 1.21.4 and 1.21.11 (run 52383750728) have both, the server's on top. When the one of both breaks off, 1.8.9 and 1.16.5 (run 52394172671) and
1.17.1, 1.18.2, 1.19.4, 1.20.1 and 1.20.2 (runs 52395495174 and 52395499684) have the server's own, and nothing over the screen.

**A server with a pack of its own** (`resource-pack` in `server.properties`, here with a pink diamond) asks before the player is in the
world. Before the two were [made into one](#one-pack-out-of-the-servers-and-ours) players up to 1.20.2 got the server's alone. In Mojang's own 1.8.9, 1.12.2, 1.16.5 and 1.20.1 (run 50968969409), 1.14.4 and
1.18.2 (run 50969586583) and 1.20.2 (run 50970973162), the player took 35 seconds to say yes and then joined. The diamond was pink and the newer items
were stand-ins, in the chest and in the hand. 1.8.9, 1.12.2, 1.16.5 and 1.20.1 were also left at the question for almost five minutes, and
stayed (run 50967698805). Up to 1.20.1 the game used to leave after 30 seconds, see [the step's notes](../steps/notes/s763_764.md).

From 1.20.3 on the player gets both, with the server's on top. In Mojang's own 1.20.4, 1.20.6 and 1.21.1 (scene `beneath-own.json`, run 50980829723, the question, the blocks, the chest
and both hands read on each) the game asked once about both packs. The server's pack there makes the diamond, the saddle, the poppy and the TNT block pink:

- The two harnesses are pink like the saddle, and the red shrub and the open eyeblossom like the poppy, each under its own name. The other 18 newer items show their own look.
- On 1.21.1 a resin block, which is lent a state of TNT, stands as red terracotta, as it does without a pack. Sulfur, pale moss, resin bricks and poplar planks show their own look.

The same on 1.21.3, 1.21.4, 1.21.11 and 26.3 (scene `beneath-own-newer.json`, run 50989240954, all 28 pictures read), where the server's pack changes the saddle, the TNT block and two slabs:

- The diamond and the saddle are pink in the chest, in the hand and in the toast, and every newer item shows its own look, the harnesses too: from 1.21.2 on an item has a model of its own name.
- Poplar planks and either sulfur (1.21.3) or cinnabar (1.21.4 and 1.21.11) are lent a state of those slabs and stand as spruce planks and terracotta, and on 26.3 chiseled packed ice stands as packed ice. The other newer blocks show their own look.
- The TNT block is pink up to 1.21.4 and checkered on 1.21.11 and 26.3. That was our test pack: those games don't give a block an item's picture. It has a picture for blocks now.

Not tested yet: 1.16.2, 1.16.3 and 1.21 with blocks (they share a pack with 1.16.5 and 1.21.1), a player's own packs on top, clients with mods such as OptiFine,
and a server in online mode.

Known gaps:

- On 1.8.9 the item is a full block to the game: it won't place it in the space the player stands in, and
  a full block flashes up for one round trip. Torchflower and amethyst shard items keep their old look.
- A game puts a server's pack above the player's own, and takes an item's model from one pack only. So on 1.14 to
  1.21.1 a player whose own pack changes the *model* of a stand-in item sees Minecraft's own model for it. Own
  textures stay.

### In small steps

Calcite gives all calls of a plugin in one tick 10 ms together, and a slow server needs more time for the same work. So no step may take more than a third of that on the slowest of GitHub's machines, however large the packs get.

**The recipe has everything worked out** (format 11, [the head of `recipe.calx`](../../engine/textures/recipe.calx) has each table). What the packs have in common are some 28,500 *entries*, a file with its path each. They are in 274 *batches* of at most
128. For each pack and batch the recipe says how much the pack has before it: files, bytes, and bytes of the list at the end of the zip. So a step can begin and end at any of them, and knows beforehand how much work one is. Up to 0.3.0
a step went through the recipe to find its place, and the more the packs had, the longer that took: up to 11 ms.

**The pieces.** What the files come from, 7.1 MB, is in 92 pieces of at most 86 KB, each a file (`textures/piece-…`). In every pack the files lie in the order they have in the pieces, so a step reads one piece and adds what is in it to
as many packs as there is room for. They stay after the packs are made, because Calcite can only read a whole file: a pack of 4 MB took 4 ms to read alone. A pack with the server's own files, one with sounds and one that was lost are all made
from the pieces, and no step of any of them opens a finished pack.

**The order in a zip.** A player downloads a pack again if even the order of its files changes. Keep the files copied from the jar in the jar's order. Sort the ones the plugin changes by the path they come from,
then by what it does to them. Where the same file goes by several names, sort by the path in the zip. Last come the files in the recipe itself, also by path. That way another game can start or stop using a file without changing this pack's hash (`recipe.test.js`).

**The lots.** What the changed files are made from is needed only until they are made: the classes of the mobs, and pictures and models. It lies in lots of 64 KB (`textures/originals-…`), each with all that some changed files after
each other need, so a step reads one lot and not everything. What several lots need is in each of them. A lot is deleted as soon as its files are made, and a start that finds one knows that the last one was stopped before it was done.

**The parts** that are fetched are at most 128 KB (`MOST` in `tools/textures/jar.js`), because this is the one kind of step that can't do less than it was asked to: a part has one SHA-256. With 256 KB it took up to 1.33 ms, and
that alone is what a server ten times as slow has for a call.

What it can do is leave the lots for later. Each lot is a file to write to, and to ask Calcite for that takes longer than the few KB that go in it, which the count below knows nothing of. The second part has files for 29 of the 31 lots. With all of them in the step that
takes the part in, a server ten times as slow lost that step up to three times in a row, on some also seven of the nine others with files for more than eight, and four of ten such servers weren't done after nine minutes (run 52261406222). So a part with files for more than eight lots (`GIVES` in `making.calx`) is
written to the disk as it came (`textures/originals-part.bin`), and the next steps give eight lots at a time theirs, or two or one after a loss.

**What the looks stand on** is worked out beforehand too (`tools/textures/stands.js`): which file each newer item, block and display has its look from, and which others that one leads to. The search for what a server's own pack hides only follows these.

**What each step costs** is counted, not timed, because a clock says something else on each machine and each time (`tools/textures/steps.calx`). It plays every step for every version, with a pack of the server's own of 20 files and one of 40,000, and counts
turns of loops and bytes. 100,000 turns count as a millisecond, and so does a megabyte, with 0.3 for the call itself. That is what they take at most on the older of GitHub's processors (an EPYC 7763). `packs.yml` fails when a step comes to more than 3 ms by that.
The kinds of step that take longest, each version's dearest timed twice on twelve of GitHub's machines (run 51565475786):

| Step | Counted, ms | Middle | Most |
|---|---|---|---|
| Making the packs: change files (`CHANGING`), counted again on 28 December 2026 with several mobs in one step | 2.6 | | |
| Joining: go through the list of the server's own pack (`LIST_FETCHED`) | 1.9 | 0.4 | 1.0 |
| Looking: the same (`FETCHED`) | 1.6 | 0.6 | 0.8 |
| Joining: add Refract's files (`OURS`) | 1.3 | 0.2 | 0.7 |
| Joining: the end of the list (`LAST`) | 1.3 | 0.2 | 0.7 |
| Making the packs: add files (`PACKING`) | 1.6 | 0.4 | 0.5 |
| Making the packs: take in a part (`FETCHED`) | 0.7 | | |
| Making one with sounds, the dearest of its steps | 1.8 | 0.2 | 0.4 |

With steps three times as large, one run of 24 took 6.5 ms for a step that took the others 2.2, on a machine with nothing else to do. Mojang's own game beside the server does the same. That is why a step has room for 1 ms (`ROOM` in `recipe.calx`) and not for five.

**For whoever puts more into the packs:**

- More files, more versions and more looks need nothing but `build.js`. They become more batches and pieces, and so more steps and not longer ones. There is room for 2,047 batches, 15 times what there is.
- A new mob for the games up to 1.13.2 is laid out by `build.js` itself. A picture of another kind isn't, and those games stand still for longer with every dot of it ([the limit](#how-long-a-game-loads)).
- A kind of file that has to be changed on the server (`change` in `recipe.calx`) needs a weight there, in turns, and one file may take 150,000 at most. A step takes as many as fit, and at least one, with room for 150,000 (`CHANGES`). Weigh it by the time it takes beside a part of a mob (`MOB`), and not by what
  comes out of it: a picture that is laid out is read whole, however little is kept (`LAID_DOTS`). While that was weighed too light, one step took twice as long as any other, and ten of 14 slow servers lost just that one. The largest part of a mob still takes twice as much as it has there, so none is begun with
  less than a third of a step left (`MOB_NEEDS`).
- A table that somebody searches needs its place in the recipe worked out by `recipe.js`. Nothing in `recipe.calx` goes through all entries, all paths or all of a pack.
- What a call remembers is written and read each time, so it is part of the count, twice.
- See what it costs: `calx build --release --fuel steps.calx -o steps` in `tools/textures`, then `steps <the client's jar> [protocol]`. `build.js` has put the jar in its shared folder, under `clients`.

## One pack out of the server's and ours

Many servers have a resource pack of their own, and a game up to 1.20.2 holds only one server pack. From 1.20.3 on that needs no joining (section 2). For the older ones the
plugin makes one pack out of the two (`engine/textures/joined.calx` and `joining.calx`, `plugin/joined.calx`), and changes the address and the checksum in the server's own question on its way to the
player (`engine/steps/s777_778/packs.calx`). The player is asked once, and the answer goes to the server as the answer about its own pack, so a pack that is required stays required.

**What is in it.** The server's zip byte for byte up to its list of files, then those of Refract's files whose path the server's pack doesn't have, then one list for both. No file is
unpacked, changed or mixed: on the same path the server's stands. So a newer item or block keeps its stand-in where the server's pack has a file it needs, by the same rule as
beneath a server's pack (`Search`). On 1.9 to 1.13.2, where how worn an item is tells its look, that is every look on an item whose model the server's pack has.
The one exception is a `pack.mcmeta` written for newer games only, which an older one can't read: Refract's goes in its place. That is all there is to
the copy that 1.20.3 to 1.21.8 get of such a pack, which has none of Refract's other files: those stay in the pack beneath it.
Only a plain zip is taken. One that is encrypted, in several parts or in the 64-bit form, or has no `pack.mcmeta` or two, goes out alone as it is.

**When.** The first player of a version gets the server's pack alone and starts the work, and so does whoever comes before it is done. When the joined pack is served, `joining.calx` tells each of
them on their own connection (`tell_later`), 64 at once and the next a second later, and from 1.14 on the step offers it in the place of the one they have. These games ask no second question after a yes, unless a launcher told them their server
at start, so it is fetched at once, the server hears nothing twice, and the blocks and items around the player are [sent once more](#how-it-works). Who said no hears nothing. A game that can't fetch it is
offered the server's own again. Everyone after them gets both at once. What it was made of is kept in `textures/joined`: `known.txt` has the address of each such pack, and for each version
the SHA-1 of the server's list and of the joined pack. At the next start the plugin [looks into the server's pack](#2-other-packs-refusals-and-failures) again and puts last time's joined one up if nothing has changed, before anybody has joined.
If the server's pack has changed, the joined one is made again and the old one deleted.

**Up to 1.13.2 no other pack comes in the world while the game has one on** (`TAKES_ONE` in `packs.calx`). Before it loads another, the game takes off the one it has, and a sound that begins in that moment finds no file. The library that plays the sounds can then stand still for good, and
the game with it. *Seen* on 1.12.2: a player who was there through an update of Refract said yes to the newer pack, and the game stood still as it played the click of the button (runs 52499824123 and 52499823969). A third one went on (52499824275). A game that its launcher told the server at start asks that
question, and one that joined from the list doesn't, but any sound can come at such a time. 1.8 to 1.13.2 come with the same sound library, by Mojang's lists of what each version needs, and 1.14 with another. So who has the server's own pack or that of an older Refract keeps it until they leave, with
the usual stand-ins, and has the right one when they join again. A pack that the server itself sends goes to them as ever.

**How.** `joining.calx` takes the server's pack in pieces, one a call, and never has a word for each of its files, which can be tens of thousands:

1. The list at the end of the pack goes through 128 KB at a time, for the files that Refract's has too and for the place of `pack.mcmeta`.
2. The files before it are added to the new pack 256 KB at a time, as they are.
3. Behind them go those of Refract's files that the server's pack doesn't have, some of them a step and out of [the pieces](#in-small-steps), then the server's list, a piece at a time and as it is, then the lines of Refract's files. On a server's first
   start it waits until the pieces are there.

A piece is asked of the server's web server as that part of the file and stays in the folder, so each byte of the files is fetched once, for all versions together and across restarts. A step that gets no answer, because Calcite dropped a call that took too long or the web server didn't
reply, is taken again, as with Refract's own packs and out of the same three turns ([how it works](#how-it-works)), after 10 seconds, then 20, 40 and 60. If one stays without an answer
after four more tries, the players get the server's pack alone until the next start.
A web server that can't hand out part of a file gives all of it to each piece, so there only a pack up to 1 MB is taken.

**What can go wrong is the owner's pack**, so any failure leads back to the server's question as it was, with a line in the log. A player whose download of the joined one fails is offered the server's own.

- **The server's own port hands out the whole pack**, which is why there is a limit, `newer_textures_joined_mb`: 25 as it comes, 50 at most. A game keeps the file, so each player costs that once. A server in a data center doesn't
  notice, but at home with 20 Mbit/s up 25 MB takes ten seconds, in which everyone else's game may lag. Calcite publishes up to 250 MiB.
- **A game takes a pack only up to a size**: 50 MB (52,428,800 bytes) in 1.8 to 1.14.4, 100 MB in 1.15 to 1.17.1 and 250 MB from 1.18 on (*read in code*, `most_for` in `engine/textures/joined.calx`).
  The setting counts the server's pack alone, and Refract's comes on top, so with 50 a pack of more than 42.9 MB would be too much for 1.9 to 1.9.4 and one of more than 45.7 for 1.14.4. No pack is made for those games
  then. They get the server's own alone, and the log says so for each.
- **Disk.** There are 18 packs of Refract's up to 1.20.2, and Calcite keeps a copy of each that is up. So with every version seen a pack of 10 MB takes 360 MB, one of 25 MB 900, and once more its own size for its pieces. Each is made only when its first
  player comes. A plugin may have 1 GiB up at a time, which 18 packs of 50 MB and Refract's own stay below. Those with [the newer sounds](#the-newer-sounds) in them come on top, as far as that goes.
- **A plugin's pack** is joined in the same way, whenever it comes. It takes the place of the server's own up to 1.20.2, as it does without Refract, so the joined one is then made of that pack and Refract's.
  Refract fetches it from this server in pieces, which Calcite gives out since [#1598](https://github.com/ellipog/calcite/pull/1598). Its public nightly of 23 December has that.
- **A player who said no** to a pack isn't asked about Refract's again when another one comes.
- **1.8** follows `newer_textures_1_8`: the question that crashes a game without the folder is the server's own there, and Refract's changes nothing in it.
- The file is the owner's work. It stays in the server's folder and goes to its players only.

What was looked at, all on Calcite's nightly of 2026-12-22:

| What | Result |
|---|---|
| **Bots** on 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.18.2 and 1.20.2 (`textures.js`, runs 51080892643 and 51080902238), on a server whose pack changes an item that lends its look and from 1.13 on the block leaf litter borrows: the first player, then a yes, a no and a download that fails, then a restart | Verified end to end. The first gets the server's pack alone, a yes shows both, a no and a failed download the stand-ins, and after the failed one the server's own is offered. The server's files are in the joined pack as they were. Its web server is asked for each byte once, but for the 22 at the end, and for the end again after the restart |
| **Mojang's own client** on 1.8.9, 1.12.2, 1.16.5, 1.20.1 (run 51079436496), 1.20.2 (run 51080371582) and 1.13.2 (run 51081175096), on a server whose pack paints a diamond, the saddle, the poppy and TNT pink (scene `beneath-own.json`, each picture of the blocks, the chest and the hand read) | Verified end to end. One question, one download, and nothing said twice. What the server painted is pink. What stands on it is a stand-in: from 1.14 on harnesses on the saddle, everywhere red shrubs on the poppy, resin on 1.20.1 and pale moss on 1.16.5 on the TNT. The rest shows its own look |
| **A real block that lends its state**, in Mojang's own 1.12.2, 1.13.2, 1.18.2 and 1.20.4, on a server whose pack changes `note_block.json` and `tripwire.json` (scene `own-block-file.json`, before the search went by the lender's file in run 51183994466 and after in run 51184000031, all 21 blocks read on each) | Before, on all but 1.12.2, each of the 14 real blocks showed as a newer one: two cobblestone slabs on each other as basalt, a creaking heart or polished cinnabar. After, each shows as itself, the newer blocks beside them keep their looks, and the note block is what the server's pack makes of it. 1.12.2 shares neither file with Refract's pack and was right before |
| **The pack Calcite makes of another plugin's files**: bots on 1.16.5, 1.20.1, 1.20.4, 1.21.1, 1.21.8 and 1.21.11 (`textures.js --pack-plugin`), on Calcite `c3d1d5cf` with #1598, and on 1.16.5, 1.20.4 and 1.21.11 once more with the packs made in small steps (run 51581315961) | Verified end to end. From 1.20.3 on Refract's goes beneath it, and up to 1.21.8 the plugin's goes as the copy. The older ones get it alone the first time, then one pack out of the two, and the same one at once after a restart. What the plugin changes stays a stand-in |
| **The same in Mojang's own client** on 1.16.5, 1.20.1, 1.21.11 (run 51206997456), 1.20.4, 1.21.1, 1.21.4 and 1.21.8 (run 51209841304), and on 1.16.5, 1.20.4, 1.21.1 and 1.21.5 with the pack that comes late in it as well (run 51245328294), with a plugin that paints the diamond, the saddle, the poppy and TNT pink (`pack=plugin`, the pictures of the items and blocks read on each) | Verified end to end. What the plugin painted is pink, what stands on it is a stand-in, the rest shows its own look. In the first run 1.20.4 and 1.21.1 showed neither pack, because of the format, and every check had passed all the same. The checks look for the game's "ignoring all" since. Again on 2026-12-24 with the packs made in small steps, on 1.16.5, 1.20.1, 1.20.4, 1.21.1, 1.21.8 and 1.21.11 (run 51579500250, the pictures of 1.16.5, 1.20.4 and 1.21.8 read): the same |
| **A player who takes 35 seconds to say yes** on 1.12.2, 1.20.1, 1.20.2 and 1.21.1 (`textures.js --slow-answer`, run 51080371582) | Let in, and never without a word for longer than 15 seconds |

## The newer sounds

A server can have a game play a sound by its name, and a pack can bring recordings under names of its own. So Refract has a second table
beside the looks: `engine/gen/sounds.bin`, written by `tools/textures/sounds.js` from Mojang's own lists. It says for each group of versions which of 26.4.1's sounds
they lack, which recordings those need, and under which SHA-1 Mojang hands each one out. Names, sizes and sums are all that is in Refract.

**Which ones.** First the 5 MB that are worth most. What a recording is worth is how often its sound is heard (`tools/textures/sounds.txt`: steps, digging and a mob's own
noise first), and a second recording of the same sound is worth less than the first. Then one recording for every other sound that a server or Refract can play, unless it is larger than 100 KB, as only discs are. Every other sound comes along too that takes no more than 256 KB, or no more than that for each of those that share it. Those are what a newer game plays by itself, such as the hum of a trial
spawner, so on an older one a player hears them from a plugin or a command only. And if there are less than 8 MB by then, one for each sound that is left, the smallest first, discs and what a game plays by itself too, until there are 8 MB. So a game from 1.21.6 on has them all, and an older one from 1.19.3 on lacks two to ten discs. 1.20.3 to 1.21.5 get those [in a pack of their own](#the-largest-discs), and an older one [in a larger pack once its player has met one](#up-to-1202-a-larger-pack-from-the-next-visit-on). Up to 1.20.2 one disc comes along whatever else does, [Lava Chicken](#one-disc-for-every-version), 1.4 MB. What a game has itself is named in the list and not brought. Nothing else of
`sounds.json` is changed: the pack has a namespace of its own, `refract`, so it stands in the way of no game's sound and no other pack's.

How much that should be was weighed on 24 December 2026, without the 8 MB, which came on the 28th, and without the small sounds a game plays by itself, which came on the 29th and are 0.2 MB on 1.19 to 1.19.2, 0.9 to 1.6 on 1.16 to 1.18.2, 2.1 on 1.13 to 1.15.2 and 2.5 to 2.7 on 1.9 to 1.12.2, and on the 31st 2.2 on 1.8. They change nothing up to 1.18.2, where there is more already. The time is that of the sounds alone on a line of 10 Mbit/s, which a player waits for once:

| What comes along | 1.9.4 | 1.16.5 | 1.20.4 | 26.3 | What is still wrong |
|---|---:|---:|---:|---:|---|
| 5 MB at most, as until then | 5.0 MB, 4 s | 5.0 MB, 4 s | 3.6 MB, 3 s | 0.4 MB | 452 sounds have a stand-in or nothing on 1.9.4, 212 on 1.16.5 and 76 on 1.20.4: most of what is heard now and then, as a warden's roar and a goat's horn |
| **And one recording of each other sound** | 12.8 MB, 10 s | 9.4 MB, 8 s | 5.4 MB, 4 s | 0.6 MB | Discs, and some sounds are the same each time |
| And the discs | 31 MB, 25 s | 27 MB, 21 s | 17 MB, 14 s | 2.2 MB | Some sounds are the same each time |
| All recordings, without the discs | 47 MB, 38 s | 32 MB, 26 s | 17 MB, 14 s | 2.2 MB | Discs |

The first visit isn't longer for it: who comes when the pack isn't there yet gets the textures alone. The games would take more. *Read in their code:* 50 MB (52,428,800 bytes) in 1.8 to 1.14.4, 100 MB in 1.15 to 1.17.1, 250 MB from 1.18 on, and Calcite
publishes up to 250 MiB. All recordings would be over the limit of 1.9 to 1.12.2 together with the textures.

| From | A player gets | How |
|---|---|---|
| 1.20.3 | two packs, asked about in one question, and up to 1.21.5 a third one later | The sounds are a pack of their own with a UUID of their own. Two packs offered in the same tick are one question, one download and one reload (*read in 26.4.1's own classes*, and played on 1.20.4, 1.21.4 and 26.2) |
| 1.8 to 1.20.2 | one pack | Such a game holds one. Refract's, with the sounds behind the textures. If its download fails, the one without the sounds is offered |
| 1.8 to 1.20.2, on a server with a pack of its own | one pack | The server's, the textures and the sounds. If its download fails, the one of [the server's and the textures](#one-pack-out-of-the-servers-and-ours), and then the server's own |

**Making one** (`engine/textures/gathering.calx`, and `plugin/sounds.calx` for what it needs of Calcite). The first player who could use a pack has it made. Up to 1.20.2 it begins with the textures, out of [the pieces](#in-small-steps). Then come 50 to 1,110
recordings, each a file of its own at `resources.download.minecraft.net`, two at a time at most, so one of the three turns is left for a pack somebody waits for. Each is checked against its SHA-1 and goes behind the ones before in the
file, then the list of sounds, then the zip's own list. Calcite gives all calls of a plugin in one tick 10 ms together, and what a call over that did has not happened, so what is remembered
says which answers are still to come, and one that stays away is asked for again. A recording over 256 KB, as every disc is, comes in parts of so many bytes, one after the other and after all the others, because one answer
of a megabyte would take the time of a whole tick. The table has the SHA-1 of each part and the CRC-32 of the whole, which the zip wants in front of it. On GitHub's machines a pack is there 4 (26.1.2) to 30 seconds (1.9.4) after the player (run 51581309596). With 8 at a time it was three, but then a slow server could lose more than three calls in a minute. It stays in `textures/sounds`, and the next start only checks and serves it.

**After an update** of Refract with other sounds or textures, the server makes the packs of the versions they are for anew as it starts, one after the other, for each that had one. The first update from 0.5.0 makes all of them, as their files have other names since. So players hear newer sounds at their first visit
after it too. The old file's name says which version it was for, and it stays until the new one is served, so a server that is stopped in between goes on with it at the next start. A version somebody joins with in the meantime goes first.

**Only the very first players of a version go without them**, for that one visit. A pack could be sent to them as soon as it is there, but a game loads all its resources again for that, behind its loading screen: three seconds and more
in which the player can't see or move, in the middle of play, and with up to 17 MB to fetch before. The textures do that to those who come right after a server got Refract, since everything they see depends on it. For the sounds it isn't worth it.

**On a server with a pack of its own or of a plugin**, a game up to 1.20.2 gets the sounds behind that and the textures. `joining.calx` says when the pack of those two is up (`Host.joined`), and `gathering.want_with` makes one more with the sounds
in it: the server's files out of the pieces that are in the folder already, so the server's web server isn't asked again, then the textures, the recordings, and the lists of all three. Its name has a mark of the
server's address in it, and its file the SHA-1 of the server's list, so the one with an older pack of the server's goes when that changes.
A player who comes before it is there gets what there is by then, so the first ones on a new server download the server's files up to three times: alone, with the textures, and with the sounds.

It isn't made where it would be larger than the game takes: 50 MB (52,428,800 bytes) up to 1.14.4, 100 MB up to 1.17.1 and 250 MB from 1.18 on (*read in code*). Nor is it where it would take the room of a pack that matters more. Calcite hands out 1 GiB
for one plugin, and Refract's own packs and one with the textures for each version come first (`has_room`). With a pack of up to 12.5 MB every version gets its sounds, with one of 25 MB seven of the 18 downloads do, those that come first,
and from 41 MB on none. The log says which don't, and what the owner can do. On the disk they take as much again as the joined ones without the sounds, and the sounds.

**What a player is told.** Once the game says it has the pack, a sound the pack has goes out as `refract:block.deepslate.step` instead of its stand-in (`textures.sounds`, `types/sound.calx`), at
once after the answer and never before. A no, a failed download or another plugin's pack in its place leaves everything as it was.

### The largest discs

From 1.20.3 to 1.21.5 two to six newer music discs have no room among the 8 MB. They are 3.6 to 11.2 MB more, half as much again as a player waits for as it is, or twice as much, and in most games nobody plays one of them that evening. So nobody waits for them:

| | What happens |
|---|---|
| A player's first visit with the sounds | They come in as before. Half a minute later their game fetches a third pack with the discs while they play: a small message in the corner, no loading screen. It isn't used yet, and these discs play the closest old one |
| Every visit after that | The discs are offered along with the other packs, and the game has the file already. It loads all of them at once, in the one reload there is anyway |

**How a game fetches a pack without loading it** (*read in the games* from 1.20.4 to 1.21.8, and seen in them). It loads everything again once a pack it was given has arrived and none is on its way any more. If the server takes a pack back
after the game has said that it accepts it, and before it is there, the download goes on, the file lands in the game's folder of packs, and nothing is loaded. If it is taken back in the same breath, nothing is fetched. So
`steps.s777_778.packs` waits for that word and takes the pack back then. The game says nothing more about it, so nobody hears whether the file has arrived.

**Who has them** is remembered in `plugins/refract/discs` (`plugin/discs.calx`): a folder for each pack, with an empty file for each player whose game was told to fetch it. It is written before the game is told, and stays. Were a game that has the file
to be offered it while its player plays, it would load it at once, behind the loading screen, for some seconds. The other mistake costs little: a game that is offered a pack it doesn't have.

- For that the pack is offered from an address where nothing is, so the game has it at once or not at all, and nobody waits for a download. A game drops all packs it was offered along with one that fails, so they are offered once more a second later, without a question, as after any download that fails.
  The player has the textures and the sounds that much later than usual, and their game fetches the discs again while they play. That is what happens to somebody who empties their game's folder, or plays on another computer.
- If it is the download of another pack that breaks off, the game drops the discs' too. They are offered once more along with what is missing, and the game still has the file (engine tests on all six).
- A game keeps a file by its SHA-1 and the UUID it was offered under, and keeps the newest 20. The UUID is this server's own, or a game that had been on another server with Refract would have the file already.
- After a restart in place Calcite can't tell in a connection's first frames whose it is. So the process before it hands that on together with the packs the game has (`kept_of` in `plugin/refract_plugin.calx`), and the discs go on as they are.
- It needs `data_folder`, as a connection has to know at once whether its player's game has the file. Without that capability the discs' pack isn't made, and all is as it was.

**When a game has its turn** (`engine/textures/discs.calx`). One at a time, half a minute after it has loaded the others, and only while nobody is on the way in, since it is the server's line that they share. Each has two seconds and what its pack takes at a megabyte a second
before the next one begins. On a server where people never stop coming in, a game has its turn after ten minutes anyway.

**What it costs**, *measured* in Mojang's own games on GitHub's machines, in turns with `main` (57687619b) on the same one: `main` / now. "Ten" are the player and nine bots who come in the same moment over the same line, and 10 Mbit/s has 20 ms each way.
The first visit counts from the player's yes, and coming back from the click on the server and from the yes.

| | First visit, all loaded | Back, in the world | Back, all loaded | One line of chat in a hundred is later than |
|---|---:|---:|---:|---:|
| 1.20.4, alone | 3.21 / 3.17 s | 0.75 / 0.75 s | 4.16 / 4.12 s | 83 / 80 ms |
| 1.20.4, alone, 10 Mbit/s | 10.83 / 10.76 s | 0.73 / 0.72 s | 4.16 / 4.11 s | 101 / 160 ms |
| 1.20.4, ten | 2.98 / 3.01 s | 0.72 / 0.72 s | 3.19 / 3.22 s | 83 / 82 ms |
| 1.20.4, ten, 10 Mbit/s | 79.9 / 79.9 s | 0.75 / 0.75 s | 3.67 / 3.66 s | 102 / 168 ms |
| 1.21.1, alone, 10 Mbit/s | 11.71 / 11.63 s | 1.56 / 1.54 s | 3.92 / 4.01 s | 100 / 148 ms |
| 1.21.4, alone | 1.94 / 1.95 s | 0.73 / 0.73 s | 2.92 / 2.98 s | 74 / 75 ms |
| 1.21.4, alone, 10 Mbit/s | 10.74 / 10.67 s | 0.94 / 0.97 s | 3.47 / 3.54 s | 98 / 154 ms |
| 1.21.4, ten | 3.55 / 3.38 s | 0.78 / 0.80 s | 3.87 / 3.83 s | 76 / 86 ms |
| 1.21.4, ten, 10 Mbit/s | 71.1 / 71.2 s | 0.80 / 0.81 s | 3.00 / 3.04 s | 101 / 171 ms |

The chat is what the server says every 200 ms while the discs are fetched, which is how to see whether the game stands still. The latest line of all came after 0.3 s, and with `main` too. The games use as much memory as before, within 2 MB, and the server 20 MB with both
(runs 52377250541, 52377264401, 52377277180, 52377291464, 52381998086 and 52382003700). On 1.21.1 and 1.21.4 what a game loads when it comes back takes up to a tenth of a second more, as it is one pack more.

**Seen** in Mojang's own 1.20.4, 1.20.6, 1.21.1, 1.21.3, 1.21.4 and 1.21.5 (`largest-discs.json`, run 52377380625): fetched while the player plays, with nothing loaded, and each disc in its own recording from the next visit on, after a restart in place too. One that
has lost its files gets them again the same way (`largest-discs-lost.json`, all six in run 52401622973, and beside a server's own pack on 1.20.4 and 1.21.4 in run 52401627429). That player sees for a moment that a pack failed, and has the others up to half a second later than at the visit after it. On
1.20.4 and 1.21.4 on a server with a pack of its own (run 52377032001), and on 1.20.4 and 1.21.5 for a player who says no (run 52374075514). Bots have done
the same on all six, on a server without a network at its first start too (run 52377009990).

#### Up to 1.20.2: a larger pack from the next visit on

Such a game holds one pack, and the next one takes its place. It loads each as soon as it is there, and shows a screen over the whole game while it fetches. So the discs have to be in the one pack, and if everybody had that, everybody would wait for 10 to 17 MB more on the way in, for five
to ten discs that most players never hear. So only those get it who have met one of them.
The music of cherry groves goes the same way on 1.19 to 1.19.4 (`ALONG` in `tools/textures/sounds.js`). It is all those games lack besides, and 2.1 MB. Nobody meets it by walking into a grove: an older game plays its own music there and doesn't ask the server, so only a plugin or a command plays it. What older games lack besides is 10 to 22 MB, so it stays out.

| | What happens |
|---|---|
| Nobody has met one | The pack everybody gets is the same as before, and no larger one is made |
| A player hears one of these discs for the first time, out of a jukebox, from a plugin or from a command | It is the closest old disc. The server writes down who it was and makes the larger pack for that version, with all that is in the usual one and all of these discs, unless it is there |
| Their next visit | They are offered the larger pack in place of the usual one. Their game fetches it once, on the way in, and keeps it |
| The download fails twice | They have the usual pack in that same visit, and from then on. Nothing is fetched again at the visits after that |
| They say no, or their game ends before the pack is there | The usual pack is offered at the next visit, and from then on |

**Who says no** has no pack in that visit, as after a no to the usual one. A game that was told no answers every other offer of that visit by itself, with no question: *seen* in Mojang's own 1.12.2 and 1.20.1, which said no to the usual pack in the same second and loaded nothing (`larger-pack-refused.json` with
an offer more). Few are asked at all. A game keeps the yes to the usual pack with the server in its list, and asks only who joins by an address they type in. The question is the same as for the usual pack.

**Who has met one** (`engine/textures/met.calx`, `plugin/larger.calx`) stands in `plugins/refract/discs/met`, in 256 files by the last byte of the player's UUID. A player takes 25 bytes: the UUID, whether the larger pack was offered or their game has it, and which discs that was about.
Each file has room for 40, so there are some 10,000 in all and 256 KB at most, and one more takes the place of who was written down first. A connection reads one file as it begins. One of more than 1,000 bytes isn't Refract's any more: it isn't read, and begins again. Only the plugin's global part writes.
The pack is written down as offered before it is known how that ends, and as taken only once the game says so. So a game that goes down over it isn't given it again, and one that has lost its files and can't fetch them doesn't try at every visit. All versions share the mark, so who
comes with another game is offered the larger pack of that one only if the last offer went well. It is offered again to everybody once these discs are others.
If that can't be written, as on a full disk, a no would be forgotten and they would be asked at every visit. So then nobody is offered a larger pack until the server starts again (`without_larger` in `engine/textures/gathering.calx`), the log says so once, and what is written down already stays.

**When the download breaks off** the game has the usual pack still, and takes it from its own files. From 1.17 on it has asked over the whole screen by then whether to go on without the pack (*Proceed* or *Disconnect*), which only another download takes away. Nobody asked the player about the larger
one, so that question goes as soon as the usual pack is there, and once more a second later (`asks_no_more` in `engine/steps/s777_778/packs.calx`). Without that a player on 1.20.1 stood behind it, *seen* in Mojang's own game (run 52971657865).

**It never takes anything from another pack** (`left_over` and `begin` in `engine/textures/gathering.calx`). When another one is asked for while it is made, it stops at once and begins again behind that one, and after a start those from last time go up behind all others. Calcite hands out 1 GB for one plugin, and Refract makes 64 packs at most. What every other pack may still need is kept free, whether it is there yet or not: the usual one of each version, the discs from 1.20.3 on, and each version's
with the packs of the server and of plugins in them, each address and file for itself. A larger one is made only with what is left then, and goes again when a pack comes that wants the place, or before one is joined with the textures. So a server without a pack of its own has room for the larger ones of about 13 of the 18 groups of versions. With an own pack of 5 MB it is five, and with one of more than
about 9 MB none. Up to 1.14.4 the game takes 50 MB, which comes to the same. Who finds no room keeps the usual pack, *seen* on 1.12.2 and 1.20.1 beside a server's pack of 12 MB (`larger-pack-no-room.json`). A server's own pack is in the larger one too, as in [the usual one](#one-pack-out-of-the-servers-and-ours).

**Never in the middle of play.** The larger pack is offered on the way in only, as a game up to 1.13.2 would [take the one it has off](#one-pack-out-of-the-servers-and-ours) while its player walks. That goes for a plugin that sends its own pack in play too: that player gets the usual one with it. After a restart in place a player keeps what
their game has. When the server's own pack changes, or an update changes a version's sounds, the first visit after that can be with a stand-in once more, until the larger pack is made anew.

**What the server's owner pays.** Nothing until somebody has met one of these discs. Then, once for each version whose players have, the server fetches 19 to 34 MB of recordings from Mojang and makes a pack of 22 to 42 MB, one at a time and in steps between those of the others. It takes about a minute. The pack is on the disk, and once more while
the server runs, as Calcite serves a copy of its own. It takes no memory.

**What it costs**, *measured* in Mojang's own games on GitHub's machines, in turns with `main` (90c579bb4 and 7357f400b) on the same one, with 20 ms each way. On 1.8.9 both packs have grown by 2.2 MB since, with the small sounds. The player comes, meets a disc and joins again three times. The time is from the yes until all is loaded: at the first of those three with
`main` / now, and at the two after it.

| | The pack, usual / larger | Back the first time, 20 Mbit/s | 100 Mbit/s | After that, 20 Mbit/s | 100 Mbit/s |
|---|---:|---:|---:|---:|---:|
| 1.8.9 | 15.6 / 32.8 MB | 2.5 / 14.6 s | 2.6 / 7.9 s | 2.5 / 2.6 s | 2.6 / 2.7 s |
| 1.12.2 | 23.5 / 40.7 MB | 3.1 / 18.5 s | 3.3 / 10.4 s | 3.1 / 3.2 s | 3.3 / 3.4 s |
| 1.14.4 | 18.6 / 35.9 MB | 8.8 / 22.3 s | 8.3 / 14.2 s | 9.0 / 9.2 s | 8.4 / 8.5 s |
| 1.16.5 | 17.1 / 32.9 MB | 5.9 / 17.8 s | 9.2 / 14.8 s | 5.8 / 6.0 s | 9.4 / 9.9 s |
| 1.19.2 | 12.7 / 26.6 MB | 13.8 / 23.2 s | 9.1 / 13.4 s | 13.9 / 13.7 s | 9.0 / 8.9 s |
| 1.19.4 | 12.7 / 26.6 MB | 4.0 / 13.8 s | not measured | 3.8 / 3.8 s | not measured |
| 1.20.1 | 12.3 / 22.2 MB | 3.4 / 11.3 s | 4.0 / 7.6 s | 3.4 / 3.4 s | 4.0 / 4.0 s |

The first visit takes as long as before, within a second, and so does the way into the world. A game doesn't load a recording before it plays it, so the larger pack takes no longer to load once it is there. After the three visits the game holds 4 to 40 MB more on 1.8.9 and 1.12.2,
of 1.2 and 1.6 GB, and on the newer ones less or more by turns. The server holds 21 MB with both. No more than about 6 MB a second came through at 100 Mbit/s, with `main` too, so a faster line saves nothing more (runs 52993580151, 53007374653 and 53007371169).

**The longest call of Refract** on the way in was one for the game's own messages (`net`) every time: up to 4.9 ms on 1.16.5, 4.6 ms on 1.20.1, 4.2 ms on 1.19.2 and 3.5 ms on the others. With `main` it was 5.0, 4.4 and 4.5 ms, and 4.3 on the others. While the larger pack is made, during play, a step of that work (`async`) took up to 1.9 ms,
and a line of chat came from 28 ms earlier to 18 ms later than with `main`, 2 ms later in the middle. Beside each time stands the name of the handler, as Calcite's own profile has it.

**With a slow line** nobody is thrown out: at 10 Mbit/s the larger pack takes 27.5 s on 1.8.9 and 35.5 s on 1.12.2, and both stay on the server (run 52983816832). The [30 seconds](#2-other-packs-refusals-and-failures) such a game may say nothing for are those in which it loads the pack, three or four here, and not the download.

**Seen** in Mojang's own games:

- The old disc at the first visit and the real ones from the next on (`larger-pack.json`), on 1.8.9, 1.12.2, 1.14.4, 1.16.5, 1.19.3, 1.19.4 and 1.20.1, and beside a server's own pack on 1.12.2 and 1.20.1.
- A download that breaks off twice (`larger-pack-lost.json`) leaves the player with the usual pack and a clear screen in the same visit, on 1.8.9, 1.12.2, 1.14.4, 1.16.5, 1.17.1, 1.19.3, 1.20.1 and 1.20.2.
- After a no (`larger-pack-refused.json`) the usual pack is there from the next visit on, on 1.8.9, 1.12.2 and 1.20.1. The larger one isn't offered again after either.
- Who had the larger pack, lost its files and can't fetch it again has the usual one in that same visit (`larger-pack-gone.json`), and beside a server's pack that leaves no room everybody keeps the usual one (`larger-pack-no-room.json`), both on 1.12.2 and 1.20.1.

### One disc for every version

Lava Chicken is the newer disc most players know, and its song is short: 1.4 MB, about a second with 10 Mbit/s. So it is in the pack of every game that holds one (`ALWAYS` in `tools/textures/sounds.js`). It takes that much from a server's own pack: beside
one of 12.5 MB the sounds still fit on every version, where it was 13.6 before.

**Taking the disc out** (`Stops` in `steps/s109_110/entry.calx`). A game from 1.9.3 on is told to stop the song. An older one knows no such message. It can stop only a disc of its own, so the song would go on to its end, for two minutes, and a second one would play over it.
But such a game has only four places for sounds of that length. It takes the next free one, and if there is none the next in turn, whatever plays there (*read in code*: `getNextChannel` in the jar of its sound library, soundsystem-20120107). So the same song is begun again
so quietly that nobody hears it, three times at once and then three times more, each a quarter of a second after the last, until the real one has lost its place. They wait since a place whose song hasn't quite begun still counts as free. The host comes back for them (`Ctx.come_back`), as a game from 1.9 on says nothing for a second while its player stands still. When another song is put on in the meantime, the three begin anew a quarter of a second after it. They take the three other places and not its own. Without that it was lost in 4 of 10 quick changes of the disc on 1.8.9.
Other music that plays at that moment loses its place too.

**Seen.** Mojang's own 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.19.4 and 1.20.2 say in their logs that they play the recording (run 52572068459). In 1.8.9 and 1.9.2 the sound was recorded too, on 29 December 2026: it is the song, it falls
silent about a second after the click that takes the disc out (7 of 7 times in each), and when the disc goes back in 0.06 to 0.6 s after that, the new song plays on (29 of 29).

**A jukebox** (`with_recordings` in `steps/s777_778/registries.calx`). Up to 1.20.6 the song of a disc the game lacks is played by the name of its sound, so it goes the same way. From 1.21 on the game takes what it plays from
the list of songs, which it gets before anybody knows whether it says yes to the pack. So each song the pack can have a recording of is in that list twice: as the server has it, and behind all of the server's with the pack's sound. A
jukebox begins the second one for who has the pack.

**What it doesn't reach.** Steps, digging, and from 1.9 on placing are played by the player's own game, by the sound group of the block it shows them. So the player's own steps on deepslate sound like its stand-in, with the pack too, while
everybody else's sound right. Three ways around it were looked at on 24 December 2026, *read in the code* of 1.14.4, 1.16.5, 1.20.1 and 26.3, and none works:

- **The pack changes the group's sounds.** A group belongs to a block and not to a state, and real blocks have the same one. What makes the stand-in sound like deepslate does so with every stone.
- **The server plays the right one too.** Then both are heard, as the game's own can't be taken away: a player's steps don't ask whether that player is silent (`LocalPlayer.playSound`).
- **The server breaks the block, and not the game.** That sound would be right, but late by the way to the server and back, and the block would stay as long.

What is left is the choice of the stand-in, and `tools/textures/match.js` takes one that sounds alike where it can. A look often needs a state that no real block uses, and there are few: up to 1.16.5 many newer blocks are note blocks to the game, and
sound like wood, such as deepslate ores on 1.14.4.

**Subtitles** (`engine/textures/subtitles.calx`). A sound's subtitle is the game's own if it has those words, or else a short English one of ours, since a game shows a key it doesn't know as it is.

**What turns a sound down.** From 1.9 on the server says with each sound whether it is a block's, a monster's or a player's. 1.8 has that in its lists of sounds, so its pack says it for each (`groupOf` in `tools/textures/sounds.js`):
as 1.8 has its own, with all steps beside the friendly mobs, and monsters by the newest game's own word for whose sound it is (*read in the 26.4.1 jar*). It shows no subtitles, so its list has none.

**How sure.** Every sound for every version by the client's own schema, with and without the pack (`sounds.js`). Bots on eleven versions compare each recording they get with Mojang's SHA-1, and say no, lose
the pack and come back after a restart (`textures.js --sounds`). Mojang's own games with the pack say in their logs which recording they play for each of the 2,049 sounds ([REAL_CLIENTS](REAL_CLIENTS.md#scenes), `pack=sounds`).
Mojang's own 1.8.9 plays all 1,951 right that the table calls right, 1,499 of them from the pack (run 51582501912). On a server with a pack of its own it has that one's pictures and the sounds (run 51582520707).
Nobody has listened to them.
