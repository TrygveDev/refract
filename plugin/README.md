# Refract on your server

Refract lets players on Minecraft Java 1.8 to 26.3 join your Calcite 26.4.1 server, next to those on 26.4 and 26.4.1.

## Install

1. Use **Calcite 1.0.0** or newer, for Minecraft 26.4.1. On an older one players on older versions can't join, or something won't work
   for them, and [the log says so](#is-calcite-too-old). Calcite's Legacy build, for processors without AVX2, is fine too.
2. Stop the server and put [**refract.calcite**](https://github.com/TrygveDev/refract/releases/latest/download/refract.calcite) in `plugins/`. Keep only one copy.
3. Start the server. The log says `Loaded plugin refract 0.4.0`.

That's it. Players join on the address they always use, with the game as Mojang made it. There is no proxy, port or folder to set up, and your
login and whitelist work as before. The file is for Linux x64, Linux ARM64 and Windows x64.

**Is your server in online mode?** Then players on 1.19.2 and older can't chat until you [change one setting](#chat-on-a-server-in-online-mode).

To update, update Calcite first (type `update` in its console), then stop the server and replace the file. Your world and settings stay as they are.

### Is Calcite too old?

Then the log has a line that says `This Calcite is too old for Refract`. `version` in the console shows which build you have, and `update` gets the newest. A build from
before 22 December 2026 says `missing_capability` as well and asks you to grant something. There is no need to: with a newer Calcite it works by itself, unless you
have [strict trust](#servers-with-strict-trust) on.

**Only players on 26.4 and 26.4.1 can join?** Then Refract didn't load, and the log has a line that begins with `Plugin refract didn't load`. Most often that is an old Calcite.

## What your players see

Everyone plays in the same world. What a game doesn't know is shown as the closest thing it has, under its real name.
With [a small resource pack](#newer-textures) from your server, much of it is shown as itself.

The numbers say how much of 26.4.1 they see, hear and use as it really is, once they said yes to that pack:

<!-- The table of versions is made by tests/harness/bin/compatibility.js. Do not edit it by hand. -->

| Version | Joins and plays | Blocks | Items | Mobs | Sounds | Use | What works differently |
|---|:---:|---:|---:|---:|---:|---:|---|
| 26.4 to 26.4.1 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | Nothing |
| 26.1 to 26.3 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 99 % | Nothing |
| 1.21.9 to 1.21.11 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 99 % | Nothing |
| 1.21.2 to 1.21.8 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 99 % | 🟩 99 % | Nothing |
| 1.19.4 to 1.21.1 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 100 % | 🟩 99 % | 🟩 98 % | Nothing |
| 1.19 to 1.19.3 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 94 % | 🟩 99 % | 🟩 96 % | These players can't chat on a server in online mode until the owner changes one setting (1.19.2 and older). From more than 32 blocks away, some newer blocks look like a similar older one. Without the resource pack, the smithing table opens as a hopper. |
| 1.17 to 1.18.2 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 94 % | 🟩 97 % | 🟩 96 % | These players can't chat on a server in online mode until the owner changes one setting. From more than 32 blocks away, some newer blocks look like a similar older one. Without the resource pack, the smithing table opens as a hopper. |
| 1.14 to 1.16.5 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 92 % | 🟩 96 % | 🟩 90 % | Players see 256 of the world's 384 blocks of height. These players can't chat on a server in online mode until the owner changes one setting. From more than 32 blocks away, some newer blocks look like a similar older one. Without the resource pack, the smithing table opens as a hopper. |
| 1.13 to 1.13.2 | ✅ | 🟩 96 % | 🟩 99 % | 🟩 92 % | 🟩 96 % | 🟨 81 % | A lectern opens as the book on it. Without the resource pack, some newer windows, such as the loom's, open as older ones. Players see 256 of the world's 384 blocks of height. These players can't chat on a server in online mode until the owner changes one setting. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.9 to 1.12.2 | ✅ | 🟩 95 % | 🟩 98 % | 🟩 90 % | 🟩 95 % | 🟨 76 % | A lectern opens as the book on it. Without the resource pack, some newer windows, such as the loom's, open as older ones. Players see 256 of the world's 384 blocks of height. These players can't chat on a server in online mode until the owner changes one setting. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.8 to 1.8.9 | ✅ | 🟥 31 % | 🟥 32 % | 🟥 43 % | 🟥 22 % | 🟨 81 % | Most newer blocks, items and mobs look like a similar one from 1.8. Players can turn on a resource pack, which plays the newer sounds and shows some of the blocks as they really look, many of those only up close. There is no off hand. Elytra open with two quick presses of the jump key in the air. Some newer windows, such as the loom's, open as older ones. A lectern opens as the book on it. Players see 256 of the world's 384 blocks of height. These players can't chat on a server in online mode until the owner changes one setting. |
| 1.8 to 1.8.9 with the pack turned on | ✅ | 🟥 43 % | 🟥 32 % | 🟥 43 % | 🟩 95 % | 🟨 81 % | Most newer blocks, items and mobs look like a similar one from 1.8. Some blocks look as they really do, many of those only up close. There is no off hand. Elytra open with two quick presses of the jump key in the air. Some newer windows, such as the loom's, open as older ones. A lectern opens as the book on it. Players see 256 of the world's 384 blocks of height. These players can't chat on a server in online mode until the owner changes one setting. |

🟩 90 % or more · 🟨 75 % or more · 🟧 50 % or more · 🟥 less, rounded down. A row for several versions has the lowest number of them. **Use** is how many blocks, items and windows work just like on 26.4.1.
On 1.9 to 1.13.2 the pack makes a newer item a tool with its picture, which that game stacks to one. The server still does with it what it should, but it doesn't count under Use.
**100 % is everything that version's game can do.** What a game can't have, whatever a server sends and whatever pack it takes, isn't counted: [how much that is, and why](../docs/COMPATIBILITY.md#what-isnt-counted).
That has not been gone through on 1.19.3 and older yet, so everything new counts there. Use could be at most 97 % from 1.17 to 1.19.3, 94 % from 1.14 to 1.16.5, 93 % from 1.13 to 1.13.2, 91 % from 1.9 to 1.12.2, 89 % from 1.8 to 1.8.9.
On 1.8 the resource pack is off until the player turns it on, so 1.8 has two rows: one without it and one with it.

<!-- End of the table of versions. -->

**Red means that much looks different, not that it doesn't work.** From 1.9 to 1.13.2 the pack shows [nearly every newer item](../docs/ITEMS.md#with-the-pack-on-19-to-1132), but
a block or food is an older one while the player holds it. Most newer blocks show as themselves from 1.9 on, up to 1.19.3 many of them only [up to 32 blocks away](#newer-textures); on 1.8 it is about 160 of 950. Players who say no to it get the closest old one everywhere, and the same mobs.

What becomes what: [items](../docs/ITEMS.md), [blocks](../docs/BLOCK_LOOKS.md), [mobs](../docs/ENTITIES.md), [sounds](../docs/SOUNDS.md), [windows](../docs/WINDOWS.md), and [how each block acts](../docs/BLOCKS.md).
Every single version, how each number is counted, and what was played in Mojang's own game: [compatibility](../docs/COMPATIBILITY.md). It is about the newest code, which can be a little ahead of the last release.

## What doesn't work yet

- **On Windows everyone has to join again after a `restart`**, whatever version they play. Calcite can't restart by itself there: it stops, and
  whatever runs your server has to start it again. On Linux everyone stays on, and older games load the world anew where they stood.
- **1.16.5 and older see 256 blocks of height**, from the bottom of the world up, or [from y 0](#true-heights). With [`whole_height = true`](#the-whole-height), which is new, which ones goes with the player.
- **1.8** opens elytra by pressing jump twice in the air, turns come a little late, and a wall hurts more on a slow line.
- **On a server in online mode, players on 1.19.2 and older can't chat** until you [change one setting](#chat-on-a-server-in-online-mode).
- **Many older players take a lot of the server's time.** On GitHub's small machines Refract took 7 to 16 ms of each tick for 20 bots on a mix of versions with the pack, who built and flew about all the time, and
  up to a quarter less without it. A tick has 50 ms in all. 50 and 100 bots could play too, but on such a machine the server ran slowly then. [The numbers](../docs/dev/TESTING.md#what-older-players-cost).
- **A slow server can take some minutes longer to make its packs**, and players on older versions see the usual stand-ins until then. The log may say `Plugin refract ran over its time budget in async`.
  Refract takes that step again, and after three of them it waits for a minute, since Calcite turns a plugin off after five. `newer_sounds = false` in [the settings](#settings) takes the sounds' share of that work away.
- **A candle breaks at one quick click** on 1.16.5 and older, where 26.4.1 takes the button for a moment.
- **On a slow connection** some clicks with a bundle show an older picture of the window for a moment on 1.17 to 1.20.4: when nothing more fits though it has fewer than 64 items, or when a newer item fills a slot with another number.
- **On a server on Windows 10 or 11 the texture pack can stand still.** Those send only two files at a time this way for the whole machine. When two downloads of any program stand still,
  the pack waits too: the player is let in after 30 seconds at most, with the older-looking blocks and items. That should be rare, but nobody has measured how often it happens. If
  your players run into it, set the environment variable `CALX_NET_FILE_PARTS=1` before the server starts, for example by typing `set CALX_NET_FILE_PARTS=1` and then `start.cmd` in the same command
  window. Linux and Windows Server don't have this.
- **Not tried yet**: a server on an ARM machine of one's own (GitHub's were), a real Bedrock game beside Refract, and real accounts on more than four versions. Online login on the others was
  tested with a login service of our own.

[The whole list](../docs/dev/ROADMAP.md#remaining-work) says how sure each entry is. Found something else?
[Tell us](https://github.com/TrygveDev/refract/issues), with the player's version and [the log](#debug-mode).

## Chat on a server in online mode

With `online-mode=true` a server takes only signed chat, unless you say otherwise. Minecraft's own server does the same. Games up to 1.19.2 can't sign it the way
26.4 asks, and Refract can't sign for them. Those players get in and play, but nobody sees what they write, and commands such as `/msg` and `/me` are
refused. Refract tells them what is wrong, and says it once in the server's log.

To let them chat, set this in `server.properties` and restart:

```properties
enforce-secure-profile=false
```

What that changes:

- **Everyone's account is still checked with Mojang when they join.** That is `online-mode`, which stays as it is.
- **What players on 1.19.2 and older write is unsigned**, so nobody can report it to Mojang. The log marks it `[Not Secure]`.
- **Players on 1.19.3 and newer still sign theirs.** The server only stops asking for it, so a modified game can leave the signature out.
- Newer games say that chat messages can't be verified when they join.

## Newer textures

The pack shows newer blocks and items with Minecraft's own textures. They are not in Refract. On its first start your server
fetches them from Mojang (3 MB), makes the packs and keeps them in `plugins/refract/files/textures`. That takes about half a minute, and again after an update of Refract that changes them.
Who joins before it is done waits up to ten seconds for theirs. If it takes longer, they are let in with the old blocks and items, and the game asks about the pack as soon as it is there. After a yes the blocks and items around them change. If it fails, the log says why in one line and the next start tries again.

Players get the pack from your server, on the address and port they play on.

- The game asks them once. Who says no, or whose download fails, plays on and is never kicked for it. From 1.17 to 1.20.2 the game asks
  a player whose download failed whether to go on: *Proceed* is the right answer.
- What the server sends waits for the answer, 30 seconds at most.
- Up to 1.13.2 the game stands still while it loads the pack, for a few seconds, and on a slow computer for 20 or more. A player on 1.12.2 or older loses the connection if it takes more than 30.
- The game remembers a no for your server, for every later pack too. The player changes it by editing the server in their list.
- From 1.9 on, many newer blocks, such as stairs, doors and signs, are drawn with something Refract lays over them: displays, or on 1.9 to
  1.19.3 armor stands nobody sees. Only the nearest get one, up to 1.19.3 those within 32 blocks, and the others look like the closest old block. On 1.12.2 one that faces a way, such as a copper door that opens,
  flickers for a moment when it changes. If players with weak computers find a town of such blocks slow, lower
  `newer_textures_displays` in [the settings](#settings), or set it to 0.
- On 1.8 armor stands do the same for whole blocks, such as planks, concrete, bricks and logs, with one for each side, 256 at most. So a wall of them looks right up to some nine blocks
  away, and beyond that like the closest old block. Measured on a computer without a graphics card, all 256 in sight took a picture from 25 to 43 ms. With one they cost much less.
- They cost your server time too, most of all for players on 1.9 to 1.12.2: up to 0.1 ms of each tick for each of them, measured with twenty who kept running through a dense town of such
  blocks. That is 2 ms for all twenty, and a tick has 50. On 1.13.2 it was 0.02 ms. If your server is short of time and many play on those versions, set `newer_textures_displays` to 0, and it is nothing.
  It counts for players on every version.
- On 1.16.5 and older the pack also takes the clouds away. These games draw them [right above the sea](#true-heights), as white boxes on every beach. With `whole_height = true` or `true_heights = true` they are where they should be, and the pack leaves them alone.

To turn the pack off, set `newer_textures = false` in [the settings](#settings). How it works, and what can't be shown and why, is in
[Newer textures on older clients](../docs/dev/LEGACY_TEXTURES.md).

### Newer mobs

With the pack, players on 1.9 and newer see mobs their game lacks as they really look: the copper golem in each stage of its weathering, the bogged, the armadillo, the creaking, the breeze, the happy ghast,
the nautilus, the zombie nautilus, the parched, the frostbite and the sulfur cube with the block it has swallowed, and their babies. The same goes for the cows, pigs
and chickens of cold and warm places, which 1.21.4 and older don't have, for wolves with the coats 1.20.4 and older don't have, and for the camel husk.
The young of nearly all mobs got shapes of their own in 26.1. Players on 1.9 to 1.21.11 see those too: calves, piglets, chicks, lambs in the color of their wool, kittens, foals, and the children of villagers and zombies.
On 1.9 to 1.19.3 it goes for nearly all the others too that a game is too old for, from the drowned, phantoms, foxes, pandas, bees, piglins, striders and axolotls to the warden, frogs, camels and sniffers. Glow squids and cats are
an old mob of the same shape there, and on 1.9 to 1.12.2 one tropical fish in ten has the pattern of another. [ENTITIES](../docs/ENTITIES.md) has the versions. Without the pack, and on 1.8, each is the closest old mob.

- They turn, look around, turn red when they are hurt and fall when they die. Each walks or swims in its own way, and those with a bow aim. What else only their own models do is missing: a golem that opens a chest, or an
  armadillo rolling up. That one is a ball at once.
- A happy ghast wears its harness, with the goggles down while somebody rides, and a nautilus its saddle and its armor. A wolf that is tame has its collar in the right color, sits when it is told to, and wears its armor. Foxes sit and sleep, grown pandas sit and lie on their backs, and camels sit down. A camel's saddle isn't seen up to 1.19.2, nor a camel husk's up to 1.21.4.
- Boats and rafts of a wood the game lacks look real too, from mangrove to poplar, and so does the chest in a boat on 1.9 to 1.18.2. The oars go round when somebody rows. Such a boat doesn't rock when it is hit. Without the pack it is an older boat, with a small chest up to 1.18.2.
- A hit or a click goes by the size of the old mob, which is still there although nobody sees it.
- One that rides something is the old mob, and so are those beyond the nearest 32, or fewer where the mobs have many parts or never hold still: of bogged it is 21, and of happy ghasts 12. Change that number with `newer_mobs` in [the settings](#settings). 32 golems take 0.04 to 0.09 ms of
  a tick for each player who sees them.
- On 1.9 to 1.19.3 it is half as many, so 16 golems, because armor stands show them there, which those games draw more slowly. The same stands show newer blocks, so there are fewer over blocks while such mobs are near. Mobs
  shown so have no shadow, and a happy ghast is too large for it and stays the old mob: only its young look real.
  An axolotl on land holds its legs as if it swam.
  Who rides a camel or a llama that their game lacks sees a horse while they do, because the game moves that one by itself. Everyone else sees the real one.

### Newer windows

With the pack, the window of a crafter, a smithing table, a stonecutter, a loom, a grindstone, a cartography table or a nautilus looks like itself on every version from 1.9 on that has none of its own.
Without it, it opens as [the nearest one that version has](../docs/WINDOWS.md), and works the same.

### Newer sounds

On 1.8 to 26.3 the pack has newer sounds too, with Minecraft's own recordings: deepslate, copper and tuff no longer sound like stone, and a warden or a sniffer sounds like
one. When the first player of a version comes, the server fetches from Mojang what that version lacks and makes a pack with it, in half a minute or less. **Players hear them from the next
time they join**: nobody is asked about a pack twice in one visit, or waits for this one.

A player downloads the sounds once, together with the textures (up to 8 MB), and the game keeps them:

| Version | Sounds |
|---|---:|
| 1.8 to 1.12.2 | 12 to 13 MB |
| 1.13 to 1.15.2 | 10 to 11 MB |
| 1.16 to 1.18.2 | 9 MB |
| 1.19 to 1.20.2 | 8 MB |
| 1.20.3 to 1.21.10 | 6 to 8 MB |
| 1.21.11 to 26.1.2 | 5 to 6 MB |
| 26.2 and 26.3 | 2 MB |

With 10 Mbit/s, 13 MB takes ten seconds. From 1.21.6 on every newer sound is in there.

**On 1.20.3 to 1.21.5** two to six newer music discs are left over, 4 to 11 MB more. Nobody waits for those: half a minute after a player came in, their game fetches them while they go on playing, with a small message in the corner. They hear them
from the next time they join. The server has one game at a time do that, and none while somebody else is joining. It remembers whose game has them in `plugins/refract/discs`, an empty file for each player, named by their UUID.
You can delete that folder: the games of those players then fetch the discs once more.

**On 1.20.2 and older** some newer music discs play an old one, and up to 1.18.2 all of them, since they would be up to 19 MB more. Those games can't fetch anything while you play.

The server hands them out itself, and fetches as much from Mojang once for each version that comes by. They stay in `plugins/refract/files/textures/sounds`, a file of
2 to 17 MB for each version that has been there, and one with the discs, some 320 MB if it was every one. While it runs, Calcite keeps a copy of each beside them. When an update of Refract changes them, the server makes those files again as it starts, and nobody has to come first.

- **Your own steps, and the blocks you dig, break and place yourself,** still sound like the block an older game shows. A game plays these by itself. When somebody else walks, builds or breaks a block, you hear the real sound.
- **On [1.8](#newer-textures-on-18)** they come with the pack a player turns on there. The file for those who put it in themselves has none.
- **On a server with [a pack of its own](#a-resource-pack-of-your-own)** or of another plugin players on 1.20.2 and older get them in one file with that pack. There is room for that in every version if yours has up to 14 MB, in 8 of the 18 downloads with 25, and in none if it has 43 or more.
- `newer_sounds = false` in [the settings](#settings) turns them off, for a server that pays for what it sends. The textures stay.

Which sounds each version has, from its own game and from the pack: [every sound](../docs/SOUNDS.md).

### Newer textures on 1.8

Here **each player turns them on**, because of a bug in Minecraft 1.8.7 to 1.8.9 that Mojang fixed in 1.9. The game crashes when a player says yes to any
server's resource pack and has no folder named `server-resource-packs` in the game folder (`.minecraft`). Making that folder once, empty, prevents it.

The server can't tell who has the folder. So when a player on 1.8 joins, the chat says in two lines what the pack does and what can go wrong, with three things to click:

- **Make the folder** shows how to find the place and what to name the folder. The last line turns the pack on.
- **Download it myself** gives them the file and shows where the game keeps such packs. That way needs no folder.
- **No thanks** ends it.

Who has answered doesn't get the message again, and who said yes is offered the pack at each join. If a game closes before it has the pack, its player gets
the message the next time and not the pack. `/refract textures` brings the message back. After a yes, items and blocks change at once.
What they get for it is [161 newer blocks](../docs/BLOCK_LOOKS.md#18-to-189), such as leaf litter, moss, deepslate and
copper ore, and six of them as items too. 101 of them are drawn with [armor stands](#newer-textures), only near the player, such as cherry planks, concrete and
blackstone bricks. An item these stands use, such as spruce planks, looks like a flat plate from outside (F5) when the player wears it on the head. Others are seen with a similar block there.

`newer_textures_1_8_message = false` turns the message off, and then nobody on 1.8 gets the pack. `newer_textures_1_8 = true` offers it to all of
them as they join, without the message: only for a server where everyone on 1.8 has the folder.

## A resource pack of your own

Keep it as it is, with `resource-pack` in `calcite.properties`. It always wins.

- **1.20.3 to 26.3** get yours and Refract's, and are asked once. A newer item or block keeps its stand-in where your pack changes a file it needs. To
  know that, Refract reads the list of files in your pack from its address, once while the server runs.
  - If your pack says only `min_format` and `max_format`, as one made for 1.21.9 and newer does, 1.20.3 to 1.21.8 can't read it, and without Refract they show nothing of
    it. Your server gives them a copy that says its format in the old way too, with the same limits as below. The first of these players still gets yours as it is, and sees the old
    items and blocks.
- **1.20.2 and older** hold one server pack, so your server makes one file out of yours and Refract's and offers that. Your players are asked once, about your pack, and
  your files are in it as they are. A newer item or block keeps its stand-in where your pack changes a file it needs. The first player of each version gets yours first,
  because that is when the file is made. It takes a few seconds, and then their game loads it while they play. The file stays in `plugins/refract/files/textures/joined`, and is there from the start after a restart.
  - [Newer sounds](#newer-sounds) go into a second file behind that, half a minute later. A player who got the first one downloads the second at the next join, with your pack in it once more.
    A game that can't download it is offered the first one again, and after that your pack alone.
  - Only for a pack of up to 25 MB. Your server hands the file out itself, on the port you play on, once to each player. `newer_textures_joined_mb` changes the limit, up to 50, and 0 turns this off.
    1.14.4 and older take no file over 50 MB, Refract's textures included. So with a pack of 43 MB or more, some of those players get yours alone, and the log says which.
    A server you made with an older Refract keeps the 10 it has in `plugins/refract/config.toml` until you change it.
  - Only up to 1 MB if the web server your pack is on can't hand out parts of a file. Most can. The log says so if yours can't.
  - If anything goes wrong, those players get your pack alone, from its own address, and the log says why. The same goes for a larger pack.
- **A pack from another plugin** is treated like yours. If it can't be read, those players get stand-ins for everything.

## A Velocity proxy

You don't need one. If you have [Velocity](https://papermc.io/software/velocity) in front, players on **1.13 and newer** come through it like those on 26.4.1, can change server and come
back, and keep their pack. **1.8 to 1.12.2 can't**: Velocity's signed forwarding refuses them. Put `refract.calcite` in `plugins/` on every Calcite server they should reach, and nothing on Velocity.

1. In Velocity's `velocity.toml`: `player-info-forwarding-mode = "modern"`.
2. In each server's `calcite.properties`, with the text of Velocity's `forwarding.secret`, and an address where players reach that server itself:

   ```properties
   velocity-forwarding=true
   velocity-secret=<the text of forwarding.secret>
   plugin-resource-pack-url=http://203.0.113.5:25566/
   ```

3. In each server's `server.properties`: `online-mode=false`. Velocity checks the accounts now. With `true` the server still asks for signed chat, and nobody hears players on
   [1.19.2 and older](#chat-on-a-server-in-online-mode).

`plugin-resource-pack-url` is for the [newer textures](#newer-textures), which Velocity can't hand out. The server gives them out on the port it listens on, so that port has to be open to players.
Nobody gets past the proxy that way: whoever tries to join there is turned away. Without the setting the log says what to set, and players see the old blocks and items.

## Bedrock players

Refract is for Java games. If you want Bedrock players too, there are plugins for that, such as [Bedrock Bridge](https://calcitemc.com/store/plugins/bedrock) with
[Bedrock Identity](https://calcitemc.com/store/plugins/bedrock_identity). **They are somebody else's** and Refract doesn't need them: how to set them up, what they can do and whom to ask is on
their own pages. They take more than a file in `plugins/`, among other things Java 21 on the server and a port of their own.

Refract can run beside them. Bedrock players come in as if on 26.4.1, so Refract changes nothing for them and doesn't ask them about its [textures](#newer-textures). They and your Java players,
from 1.8 up, are then in one world. A real Bedrock game together with real older Java games hasn't been tried yet.

Know this before you set them up:

- **They change who gets in.** Java players are checked with Mojang as before. With Bedrock Identity, Bedrock players need no Java account: the plugin says who they are, from their Xbox account,
  and your server believes it. Keep `online-mode=true`, and your whitelist if you have one. How a Bedrock player gets on it is on the plugin's page.
- **They ask for [strict trust](#servers-with-strict-trust).** With `require-trusted-plugins=true` Calcite loads Refract only if `trusted-plugins` in `calcite.properties` names it. With only the
  bridge's two there, your server starts without it, and older games can't join. Name all three, and keep what else you have there:

  ```properties
  trusted-plugins=bedrock,bedrock_identity,refract
  ```

  A plugin named there can do anything your server can, so name only those you trust.
- **On Linux, Bedrock Identity needs `crash-keep-players=false`** in `calcite.properties`. Otherwise a part of Calcite that keeps players through a crash holds the server's port, the log says that
  `local-identity-provider` is inactive, and no Bedrock player gets in. With it off, a crash of the server disconnects everybody, and they can join again. On Windows there is nothing to set.
- **Players on 1.19.2 and older can't be heard by anyone**, Bedrock players included, until you [change one setting](#chat-on-a-server-in-online-mode). Read there what that changes for everybody.
  They hear the others either way. Bedrock Bridge without Bedrock Identity doesn't start with that setting changed.
- **Not behind [Velocity](#a-velocity-proxy).** The bridge needs `velocity-forwarding=false`. On a server set up for Velocity, which has `online-mode=false`, that lets anybody in under any name.

## A slow server

- **The first start** makes the packs beside everything else. On a slow machine that takes longer, and nothing waits for it. The log may have a line
  or two there that say `Plugin refract ran over its time budget`: Refract then takes that step again, in smaller ones, and goes on. [What it means if there are more](#what-doesnt-work-yet).
- **If your server has [a resource pack of its own](#a-resource-pack-of-your-own)**, players on older versions may wait some minutes for the newer textures the first time, or not get them on that visit.
  They see the usual stand-ins until then. On a very slow one they may never get them, and keep your pack.
- **A chest full of full shulker boxes**, opened with an inventory full of them, can cost a player on 1.11.2 or 1.12.2 the connection. They can join again.
- **If your server can't reach Mojang**, set `newer_textures_source` to another address for Minecraft's client file, or leave it: players see
  the old blocks and items.
- **If a player on an older version is thrown out** and the log says `Plugin refract ran over its time budget in net: ran past its 20 ms budget`,
  one packet took Refract longer than Calcite lets a plugin work. That is a fault in Refract, so please [report it](https://github.com/TrygveDev/refract/issues)
  with the player's version, what they were doing and the line from the log. Until it is fixed you can give Refract more time in `plugins/capabilities.toml`.
  Leave the other lines of the section as they are, and restart the server:

  ```toml
  [plugins.refract]
  frame-budget-ms = 60
  fault-limit = 0
  ```

  After five such faults in a minute Calcite switches Refract off for everybody until the next restart. `fault-limit = 0` prevents that:
  the one player still loses the connection, and nobody else does.

## Settings

There is nothing you have to set. On its first start Refract writes `plugins/refract/config.toml` with every setting at its default.
Edit it and **restart the server**. A key you leave out keeps its default, and so does a misspelled key or a value of the wrong type, with a warning at
startup. New settings are added to your file by themselves.

| Key | Default | What it does |
|---|---|---|
| `newer_textures` | `true` | Offers players on older versions a resource pack that shows [newer blocks and items](#newer-textures) as themselves. |
| `newer_sounds` | `true` | Gives them [the newer sounds](#newer-sounds) with that pack, up to 13 MB more for each player, once, and on 1.20.3 to 1.21.5 up to 11 MB of music discs while they play. Needs `newer_textures`. |
| `newer_textures_displays` | `1024` | How many displays at most each player on 1.19.4 to 26.3 gets over newer blocks near them, 0 to 1024. Players on 1.9 to 1.19.3 get half as many armor stands, which are slower to draw, and those on 1.8 a quarter. With 0 these blocks look like the closest old ones, and a server with many players on 1.9 to 1.12.2 saves [up to 0.1 ms of each tick for each](#newer-textures). |
| `newer_mobs` | `32` | How many newer mobs near each player on 1.19.4 to 26.3 are shown [as they really look](#newer-mobs), 0 to 256, and half as many on 1.9 to 1.19.3. The others, and with 0 all of them, are the closest old mob. |
| `newer_textures_1_8` | `false` | Offers the pack to everyone on 1.8 as they join. **Read [the notice](#newer-textures-on-18) first:** without a certain folder, a player's game crashes when they say yes. |
| `newer_textures_1_8_message` | `true` | While `newer_textures_1_8` is `false`, tells players on 1.8 about the pack in the chat and lets [each of them turn it on](#newer-textures-on-18). |
| `newer_textures_joined_mb` | `25` | How large [your own resource pack](#a-resource-pack-of-your-own) may be, in MB, for players on 1.20.2 and older to get it and the newer textures in one file. 0 to 50, and 0 turns it off. |
| `attack_cooldown_1_8` | `true` | Shows players on 1.8 a thin line under the crosshair while their weapon loads after a blow, which their game knows nothing of. It is a subtitle and makes way for your own titles. Where nothing has to load, because players have a high attack speed, it never shows. |
| `newer_textures_source` | `""` | Another address for Minecraft's client file, if the server can't reach Mojang's. |
| `whole_height` | `false` | New: lets players on 1.16.5 and older see and reach [the whole height](#the-whole-height) of a world, 256 blocks of it at a time. |
| `true_heights` | `false` | Only with `whole_height = false`: which 256 blocks of the overworld those players always see. See [True heights](#true-heights). |
| `debug` | `false` | [Debug mode](#debug-mode). |
| `trace` | `false` | Also logs the packets of each connection. Needs `debug = true`. |
| `trace_players` | `[]` | Trace only these players, such as `["Steve"]`. Empty traces everyone. |
| `trace_skip` | movement, chunks, keep-alives and other constant traffic | Packets the trace leaves out, by name. |
| `trace_lines_per_tick` | `40` | The most trace lines one connection logs in one server tick, 1 to 1000. |

## The whole height

Minecraft 1.16.5 and older has 256 blocks of height, from y 0 to 255. The overworld on a 26.4.1 server
has 384, from y -64 to 319. With `whole_height = true` players on those versions see 256 of them at a time, and which ones goes with
the player: from y 0 to 255 near the ground, from y -64 to 191 in a mine, and from y 64 to 319 on a high mountain.
So they can go, dig and build everywhere.

**Deep down and high up the height on F3 is off by 64.** Below y 40 it reads 64 more than the server's, and above y 208 64 less, so a player who writes down where a base is
should know that. Between y 56 and 176 the two are always the same. Coordinates in chat, on signs and in commands are the server's everywhere. Tab in a command such as `/tp` fills in `~ ~ ~`, the
player's own place, and not the block they look at.

- **It moves when a player gets below y 40 or above y 208**, and back again between y 56 and 176. In a mine there is nothing to see of it but a picture that stands still for a
  moment. Up in the air the land is gone for a moment, on a slow connection for up to a second, and mobs for a fifth of a second.
- **The Nether, the End** and other worlds of 256 blocks or fewer never move. Players on 1.17 and newer see the whole world and never notice this setting.

It is off until it has been played some more. With `whole_height = false` these players see the same 256 blocks all the time.

## True heights

With `whole_height = false`, the default, players on 1.16.5 and older always see the same 256 blocks of the overworld, and `true_heights` picks them.
With `whole_height = true` it does nothing.

| Players on 1.16.5 and older | `false`, the default | `true` |
|---|---|---|
| See the overworld | from y -64 to 191 | from y 0 to 255 |
| Read heights (F3, minimaps and other client mods) | 64 too high: the sea is at 127 | as on the server: the sea is at 63 |
| See the clouds | at server y 64, right above the sea, and none with [the pack](#newer-textures) | at y 128, as on an old server |
| Dig and explore below y 0 | yes, down to the bedrock | no |
| See builds and mountains above y 191 | no | yes, up to y 255 |
| Work with `/tp`, command blocks and coordinates in chat or on signs | only after taking 64 off the height they read | yes, the heights agree |

The Nether and the End start at y 0 and are the same with both values. Players on 1.17 and newer see
the whole world and never notice this setting.

With `true`, players on 1.16.5 and older give up:

- **Everything below y 0.** They can't see it, dig there or walk into it. Most diamonds and
  the deep dark are out of reach for them.
- **The layer at y 0 itself.** They see it as bedrock, whatever is there, chests included. Without that
  floor they would fall into a world they can't see and hang there. What they do to the bedrock
  changes nothing on the server.
- **Freedom to walk over a cave that is open at y 0**, unless `allow-flight=true` is set in
  `server.properties`. They stand on bedrock where the server has air, so with `allow-flight=false`
  the server kicks them for flying after about four seconds. With `allow-flight=true` they can walk
  there. That setting is for the whole server and turns off its check for flying for everyone.

A player on these versions who is below y 0 anyway is stuck there until an operator teleports
them up, such as with `/tp <player> ~ 80 ~`. That can happen to someone who was below y 0 when you changed the
setting, or who is teleported there.

**Keep `false` for a flat world** and any other world whose ground is below y 0. The default flat
world lies at y -64 to -61, so those players would be stuck under the bedrock.

With `false`, Refract moves every position the game sends as a position. It doesn't change numbers
in text: a coordinate in chat, on a sign or in a command keeps the server's height. From 1.13, Tab
in a command such as `/tp` fills in `~ ~ ~`, the player's own place, and not the block they look at: the game would give its height 64 too high.

## Debug mode

Use it when something looks wrong in a game, such as a block that won't break or an item that comes
back, and the log says nothing.

1. Set `debug = true` in `plugins/refract/config.toml`. To see the packets too, set `trace = true` and
   your name in `trace_players`.
2. Restart the server. It logs `[refract] Debug mode is on`.
3. Join, make the glitch happen, and leave. Leaving writes the summary.
4. Copy the lines with `[refract]` from the server log, `logs/latest.log`.

With `debug` on, the log gets a warning for each packet Refract failed to translate, as it happens, and
a summary of the connection when the player leaves. It has player names, and with `trace` also block
positions, items and entities, but no chat text, addresses or account details. An error message
can quote a value from the packet it is about.
[Reading the output](../docs/dev/DEBUG.md) explains each line and how to turn it into a bug report.

Turn it off again when you are done: the trace writes a lot. With `debug` off Refract logs the first
translation error of a connection and, if it lost any packets, one line of counts when the player
leaves. A connection without losses logs nothing.

## Servers with strict trust

With Calcite's default settings Refract is granted what it asks for:

| Capability | What for |
|---|---|
| `raw_packets` | Translating, login included. Without it Refract can't translate anything |
| `net_http` and `files` | [Newer textures](#newer-textures): fetching them from Mojang once, reading your own pack, and keeping what was made in `plugins/refract/files`. Denied, players see the old blocks and items and nothing else changes |
| `data_folder` | Remembering in `plugins/refract/discs` whose game has fetched [the largest music discs](#newer-sounds). Denied, those discs play an old one |
| `net_http` alone | The skin of a mannequin you gave only a player's name or UUID. A newer game asks Mojang for it by itself, and for players before 1.21.9 your server does: it sends Mojang that name or UUID and nothing else, and no more often than every ten minutes. Denied, the mannequin looks like Alex to them |
| `persistence` | Remembering those skins until the server stops. Noticing when the fetching has come to a stop, to start it over, which is only kept until the server stops. And remembering what a player on 1.8 answered about the [textures](#newer-textures-on-18): one word, kept with the world |

If you use `require-trusted-plugins=true`, review the library and add `refract` to `trusted-plugins` in `calcite.properties`. A grant in
`plugins/capabilities.toml` alone can't authorize an untrusted native library there.

## For developers

[Building, checking and adding a setting](../docs/dev/BUILDING.md).
