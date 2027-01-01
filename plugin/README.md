# Refract on your server

Refract lets players on Minecraft Java 1.8 to 26.3 join the same Calcite 26.4.1 server as players on 26.4 and 26.4.1.
They use your usual address and install nothing. Your login and whitelist still work as before.

[Check a version](../README.md#compatibility) · [Known limits](#what-doesnt-work-yet) · [Settings](#settings) · [Report a problem](#debug-mode)

## Install

1. Check that you have **Calcite 1.0.0 or newer** for Minecraft 26.4.1. The same plugin file works on Linux x64, Linux ARM64 and Windows x64.
   You can use the Legacy build of Calcite on processors without AVX2.
2. Stop the server. Download [**refract.calcite**](https://github.com/TrygveDev/refract/releases/latest/download/refract.calcite) and put it in `plugins/`. Keep only one copy.
3. Start the server. Look for `Loaded plugin refract 0.5.0` in the log. If it is missing, [check your Calcite version](#is-calcite-too-old).

You need no proxy, extra port or new folder. If you already use [Velocity](#a-velocity-proxy), [a resource pack](#a-resource-pack-of-your-own)
or [strict trust](#servers-with-strict-trust), check the instructions for your setup.

**In online mode, players on 1.19.2 and older can join but cannot chat** until you [allow unsigned chat](#chat-on-a-server-in-online-mode).

**To update**, type `update` in the console to update Calcite first. Then stop the server and replace `refract.calcite`.
Your world and settings stay as they are.

### Is Calcite too old?

If only players on 26.4 and 26.4.1 can join, check the log for `Plugin refract didn't load`.
An old Calcite build is the most common cause.

If you see `This Calcite is too old for Refract`, players on older versions may have trouble joining or playing.
Type `version` in the console to check your build. Type `update` to get the latest one, then start the server again.

Builds from before 22 December 2026 may also say `missing_capability` and ask you to grant a permission.
Updating Calcite takes care of this unless you use [strict trust](#servers-with-strict-trust).

## What your players see

Everyone plays in the same world. If a player's game lacks a block, item or mob, Refract shows the closest one it has and keeps the real name.
For example, a player on 1.8 sees leaf litter as a dead bush without the [resource pack](#newer-textures).

With the pack, players on 1.9 and newer see most newer blocks with their own textures up close.
On 1.13 to 1.19.3, many of those textures appear only [within 64 blocks](#newer-textures), and on 1.9 to 1.12.2 within 32.
On 1.8, the pack covers about 160 of 950 newer blocks.

On 1.14 and newer, every newer item has its own texture. On 1.9 to 1.13.2, [nearly every newer item](../docs/ITEMS.md#with-the-pack-on-19-to-1132) does,
but blocks and food look like older items while you hold them.

[Compare versions in the compatibility table](../README.md#compatibility). It covers the latest code, which can be ahead of the last release.
**Red** can mean a block looks different even if you can still use it. **100 %** means everything that version of the game can do.

[Results for each version](../docs/COMPATIBILITY.md) include how we counted and what we tested in Mojang's own game.
You can also look up a specific [item](../docs/ITEMS.md), [block texture](../docs/BLOCK_LOOKS.md), [block behavior](../docs/BLOCKS.md),
[mob](../docs/ENTITIES.md), [sound](../docs/SOUNDS.md) or [window](../docs/WINDOWS.md).

## What doesn't work yet

### In the game

- **Chat on 1.19.2 and older.** In online mode, other players cannot see your messages unless the owner [allows unsigned chat](#chat-on-a-server-in-online-mode).
- **World height on 1.16.5 and older.** You see 256 of the 384 blocks of the overworld at a time, those around you. You can go, dig and build
  at every height, but in a deep mine, and high up beside a tall building, [the height on F3 is 64 off](#the-whole-height).
- **Elytra on 1.8.** Press jump twice in the air to open them. Turns lag a little. Hitting a wall hurts more on a slow connection.
- **Candles on 1.16.5 and older.** One quick click breaks a candle. On 26.4.1 you have to hold the button briefly.
- **Bundles on 1.17 to 1.20.4.** On a slow connection you may briefly see the previous contents of the window.
  This happens if a bundle fills up before it holds 64 items, or if a newer item and its replacement have different stack sizes.

### On the server

- **Restarts.** On Windows, everyone must reconnect after `restart`. Calcite stops and starts itself again, unless `calcite.properties` has `crash-guard=false`.
  Then you or your server manager must start it. On Linux, everyone stays connected. Older games reload the world where the player stood.
- **Crashes.** On Linux, Calcite starts itself again after a crash and keeps players on 26.4.1 connected meanwhile. Everyone on 26.4 or older loses the connection and has to join again. On Windows a crash ends the server for everyone.
- **Several servers on one port.** On Linux, Calcite 1.2 will be able to run a lobby and other servers together, with plugins that send players from one to the next.
  Players on 26.4 and older can't go along. They read "Can't connect to server" in chat and play on where they are.
- **Many players on older versions.** A server tick lasts 50 ms. On GitHub's small machines, Refract used 7 to 16 ms per tick for 20 bots
  building and flying continuously on a mix of versions with the pack. Without the pack it used up to a quarter less.
  With 50 or 100 bots the server ran slowly, though everyone could play. [See the measurements](../docs/dev/TESTING.md#what-older-players-cost).
- **Slow pack downloads or missing textures.** See [A slow server](#a-slow-server) if the pack takes minutes to appear or a download stalls on Windows 10 or 11.

We have tested ARM servers on GitHub only. We have yet to test a real Bedrock game alongside Refract.
We tested real accounts on four versions and used our own login service to test online login on the others.

[The full list](../docs/dev/ROADMAP.md#remaining-work) shows how we checked each limit.
If you find another problem, [report it](https://github.com/TrygveDev/refract/issues) with the player's version and [the log](#debug-mode).

## Chat on a server in online mode

With `online-mode=true`, Calcite requires signed chat by default, just like Minecraft's own server.
Players on **1.19.2 and older** can read chat, but nobody sees what they send. The server also refuses commands such as `/msg` and `/me`.
Their game cannot sign messages the way 26.4 requires, and Refract cannot sign for them.
Refract tells the player why and writes one notice in the server log.

To let these players chat, keep `online-mode=true`, set the following in `server.properties` and restart the server.

```properties
enforce-secure-profile=false
```

**This changes chat for everyone.** Calcite still checks each account with Mojang at login.

- Messages from 1.19.2 and older are unsigned. The log marks them `[Not Secure]`. Players cannot report them to Mojang.
- Games on 1.19.3 and newer still sign messages, but the server accepts unsigned messages from modified games too.
- Newer games warn players when they join that chat messages cannot be verified.

A Calcite newer than 1.0.2 will have a setting for older players only. **No released Calcite has it yet.**
There you leave `server.properties` as it is and add `unsigned-chat-for-older-versions=true` to `calcite.properties`.
Everyone on 1.19.3 and newer still has to sign then, and does not get that warning.

## Newer textures

Your server offers an optional resource pack on the same address and port players use to join.
On [1.8](#newer-textures-on-18), each player turns it on themselves.

On first start, the server downloads 3 MB of textures from Mojang, builds the packs and saves them in `plugins/refract/files/textures`.
Refract ships without those textures. This takes about half a minute and happens again after an update that changes the packs.
If it fails, the log says why. The server tries again on its next start.

### When a player joins

- If the pack is still building, the player waits up to ten seconds. After that they join with older textures.
  The game offers the pack when it is ready. Once it loads, nearby blocks and items change.
- The game normally asks once. The server waits up to 30 seconds for an answer before it continues sending data.
- Players can decline or keep playing after a failed download. On 1.17 to 1.20.2, choose *Proceed* if the game asks.
  The game remembers a refusal for later packs from the same server. To change your answer, edit the server in your multiplayer list.
- Up to 16 players at one IP address can download packs at the same time. More than that join with older textures.
  If a tunnel or proxy gives all your players the same address, raise `plugin-resource-pack-downloads-per-address` in `calcite.properties`,
  or set it to `0` for no limit.
- On 1.13.2 and older, the game pauses for a few seconds while it loads the pack. A slow computer can take 20 seconds or more.
  **On 1.12.2 and older, players lose the connection if loading takes more than 30 seconds.**

### Which blocks change

Refract draws new textures over nearby blocks such as stairs, doors and signs. Farther away you see similar older blocks.

| Version | How it works |
|---|---|
| 1.19.4 to 26.3 | Refract uses displays for the nearest blocks. |
| 1.13 to 1.19.3 | Invisible armor stands hold the textures within 64 blocks. |
| 1.9 to 1.12.2 | Invisible armor stands hold the textures within 32 blocks. On 1.12.2, a block that changes direction, such as a copper door opening, briefly flickers. |
| 1.8 | Refract uses one armor stand per face of a full block, up to 256 stands. A wall of planks, concrete, bricks or logs looks right up to about nine blocks away. |

With `whole_height = false`, the pack also hides the clouds on 1.16.5 and older. They would appear [just above sea level](#true-heights) as white boxes on beaches.
By default, and with `true_heights = true`, clouds are up in the sky and the pack leaves them alone.

### If a town runs slowly

Lower `newer_textures_displays` in [settings](#settings) if players have trouble in areas with many newer blocks.
Set it to 0 to remove this work for all versions. Those blocks will look like similar older ones.

- **On the player's computer**, drawing all 256 stands on 1.8 increased the time per frame from 25 to 43 ms without a graphics card.
  With a graphics card the cost was much lower.
- **On the server**, drawing these blocks for 20 players running through a dense town on 1.9 to 1.12.2 took up to 0.1 ms per player per tick.
  That adds up to 2 ms of a 50 ms tick. On 1.13.2 the cost was 0.02 ms per player.

To turn off the entire pack, set `newer_textures = false` in [settings](#settings).
[Newer textures on older clients](../docs/dev/LEGACY_TEXTURES.md) explains how the pack works and why some textures are missing.

### Newer mobs

With the pack, players on 1.9 and newer can see newer mobs with their own models.
Without it, or on 1.8, they see the closest older mob. [Check a mob by version](../docs/ENTITIES.md).

- The pack shows copper golems at each stage of weathering, bogged, armadillos, creakings, breezes, happy ghasts, nautiluses,
  zombie nautiluses, parched, frostbites and sulfur cubes, including the block a cube swallowed. It also shows their young and the camel husk.
- On 1.21.4 and older, it adds the warm and cold variants of cows, pigs and chickens. On 1.20.4 and older, it adds the newer wolf coats.
- On 1.9 to 1.21.11, it shows the new shapes that nearly all baby mobs got in 26.1. These include calves, piglets, chicks,
  lambs in their wool color, kittens, foals, baby villagers and baby zombies.
- On 1.9 to 1.19.3, it also covers most other missing mobs, including drowned, phantoms, foxes, pandas, bees, piglins, striders,
  axolotls, glow squids, wardens, frogs, camels and sniffers. On 1.13.2 and older, a cat looks like an ocelot.
  On 1.9 to 1.12.2, one tropical fish in ten has the wrong pattern.

#### Movement and equipment

Mobs walk or swim in their own way. They turn, look around, aim bows, turn red when hurt and fall when they die.
Some animations are missing. You will not see a golem open a chest, and an armadillo turns into a ball instantly.

- Happy ghasts wear harnesses and lower their goggles when someone rides them. Nautiluses show their saddles and armor.
- Tame wolves wear armor, show the right collar color and sit on command. Foxes sit and sleep. Adult pandas sit and lie on their backs.
- Camels sit down. Their saddles are invisible on 1.19.2 and older. Camel husk saddles are invisible on 1.21.4 and older.

Boats and rafts show newer woods from mangrove to poplar. On 1.9 to 1.18.2 you can also see the chest in a chest boat.
The oars move when someone rows, but the boat stays still when hit. Without the pack you see an older boat, with a small chest on 1.18.2 and older.

#### Which mobs get the new models

**Hits and clicks still use the size of the older mob** hidden under the model. A mob riding something else keeps its older appearance.

Refract shows new models for up to 32 nearby mobs per player by default. More complex models and constant movement lower that limit
to 21 for bogged and 12 for happy ghasts. Farther mobs look like older ones. You can change the limit with `newer_mobs` in [settings](#settings).
Showing 32 golems costs the server 0.04 to 0.09 ms per tick for each player who sees them.

On **1.9 to 1.19.3**, invisible armor stands hold the models. These games draw them more slowly, so the limit is half as high, or 16 golems.
That also leaves fewer stands for nearby blocks.

- These models cast no shadows.
- If you sit or stand on a happy ghast, you see a normal ghast. Other players still see the happy ghast.
- An axolotl on land holds its legs as if swimming.
- If your game lacks camels or llamas, you see a horse while riding one so your game can control it. Other players still see the camel or llama.

### Newer windows

On 1.9 and newer, the pack shows the original window for a crafter, smithing table, stonecutter, loom, grindstone, cartography table or nautilus
even if the game lacks it. Without the pack you see [a similar window](../docs/WINDOWS.md). It works the same way.

### Newer sounds

On 1.8 to 26.3, the pack includes recordings from Minecraft. Deepslate, copper and tuff each sound different from stone.
Wardens and sniffers have their own sounds.

The first time someone joins on a given version, your server downloads the missing sounds from Mojang and builds a pack in half a minute or less.
**That player hears the sounds on their next visit.** They can play while the server builds the pack and get no second prompt for sounds.

The game saves the download. The textures take up to 8 MB. The sounds add the following amounts.

| Version | Sounds |
|---|---:|
| 1.8 to 1.12.2 | 16 to 17 MB |
| 1.13 to 1.16.5 | 12 to 15 MB |
| 1.17 to 1.18.2 | 11 to 12 MB |
| 1.19 to 1.20.2 | 9 MB |
| 1.20.3 to 1.21.10 | 6 to 8 MB |
| 1.21.11 to 26.1.2 | 5 to 6 MB |
| 26.2 and 26.3 | 2 MB |

At 10 Mbit/s, 13 MB takes ten seconds and 17 MB takes 14. To save bandwidth, set `newer_sounds = false` in [settings](#settings). Players keep the textures.

Your server downloads that much once per version and serves the packs itself. It keeps a file of 2 to 25 MB per version in
`plugins/refract/files/textures/sounds`, about 400 MB for all versions, and one of 22 to 42 MB more for each version through 1.20.2 where somebody has heard one of the largest discs. Calcite keeps an extra copy of each while running.
After an update that changes the sounds, the server rebuilds these files at startup without waiting for players.

- **Your own footsteps and blocks.** Your game still plays the older sounds when you walk, dig, break or place blocks.
  You hear the new sounds when other players walk, build or break blocks.
- **Music discs on 1.20.3 to 1.21.5.** Two to six newer discs play older tracks until your next visit.
  Half a minute after you join, your game downloads them while you play, 4 to 11 MB, once. You see a small message in the corner.
  The server sends them to one player at a time, and not while someone else is joining. To remember who has them,
  it keeps an empty file per player, named by UUID, in `plugins/refract/discs`. If you delete that folder, those games download the discs again.
- **Music discs on 1.20.2 and older.** Lava Chicken plays its own song. The first time you hear one of the other five to ten, it plays an older track.
  The next time you join, your game downloads a larger pack once, 22 to 42 MB, and all of them play their own songs from then on. If you never hear one, nothing changes for you.
  If the download fails, you get the usual pack instead, right away. If you say no, you play without a pack until the next time you join, as after any no, and get the usual one then. If your server has a pack of its own that is larger than about 9 MB, these discs keep playing older tracks.
  To remember who has heard one, the server keeps the last 10,000 players or so, by UUID, in `plugins/refract/discs/met`.
  On 1.8 to 1.9.2, Lava Chicken plays on for up to a second after you take it out, and other music near you stops with it.
- **[Minecraft 1.8](#newer-textures-on-18).** The pack you enable in chat includes sounds. The file you install yourself does not.
- **[Your own pack](#a-resource-pack-of-your-own) or another plugin's pack.** On 1.20.2 and older the server combines it with Refract's pack.
  The sounds fit in all versions if your pack is up to 12 MB, in 7 of the 18 downloads at 25 MB, and in none at 41 MB or more.
  If some versions go without them, the server log says which ones and what you can do.

[Look up each sound](../docs/SOUNDS.md) to see which versions have it and which need the pack.

### Newer textures on 1.8

**On Minecraft 1.8.7 to 1.8.9, accepting any server pack can crash the game.**
Before you accept, open your game folder (`.minecraft`). If it has no folder called `server-resource-packs`, create an empty one with that exact name.
You only need to do this once. Mojang fixed the bug in 1.9.

The server cannot check your folders. On 1.8 it explains the pack and the risk in chat. Choose one of four options.

- **Turn it on** works right away if you have used a server's resource pack in this game before, because the folder is there then. If not, the game may crash.
- **Make the folder** shows you where to create it. Once you have, click the last line to turn the pack on.
- **Download it myself** gives you the file and shows where to put it. You can skip the `server-resource-packs` folder.
- **No thanks** keeps the old textures.

Once you answer, the message stops. Type `/refract textures` to bring it back.
If you turn the pack on, blocks and items change right away and the server offers it each time you join.
If the game closes before it gets the pack, you get the message again on your next visit instead.

The pack adds textures for [204 newer blocks](../docs/BLOCK_LOOKS.md#18-to-189), including leaf litter, moss, deepslate and copper ore.
Six also have item textures. Of the 204 blocks, 141 use [armor stands](#newer-textures) and change only up close.
Examples include cherry planks, concrete and blackstone bricks.

If you wear an item used by those stands on your head, such as spruce planks, it looks like a flat plate in third person (F5).
Other players see a similar block on your head.

**For server owners**, `newer_textures_1_8_message = false` turns off the message. With the other defaults, nobody on 1.8 gets the pack then.
Set `newer_textures_1_8 = true` only if **every player on 1.8 has the folder**. It offers the pack to everyone on 1.8 at login without the warning.

## A resource pack of your own

Keep `resource-pack` in `server.properties`. Your files take priority.
If your pack changes a file Refract needs for a newer item or block, players see the older replacement there.
Refract treats packs from other plugins the same way. If it cannot read a plugin's pack, players see older replacements throughout.

### Players on 1.20.3 to 26.3

Players get both packs and answer one prompt. Once per server run, Refract reads the list of files at your pack's address to check for conflicts.

If your pack lists only `min_format` and `max_format`, as packs for 1.21.9 and newer do, games on 1.20.3 to 1.21.8 cannot read it.
Refract makes a copy with the older format information too. The same size limits below apply.
The first player still gets the original file and sees older items and blocks.

### Players on 1.20.2 and older

These games can load only one server pack at a time. Players answer one prompt about your pack.
Your server combines both packs into one file and serves it on the game port.

1. The first player on each version gets your pack alone while Refract builds the combined file.
   On 1.14 to 1.20.2 their game loads it a few seconds later, while they play. On 1.13.2 and older they get it the next time they join,
   because those games can freeze when they change packs in the world. The server keeps it in `plugins/refract/files/textures/joined` across restarts.
2. About half a minute later Refract builds a second file with [newer sounds](#newer-sounds).
   Anyone who got the first file downloads this one on their next visit, including your pack again.
3. If that download fails, the game gets another chance to download the first file, then your pack alone.

### Size limits

- Your pack can be up to **25 MB** by default. Set `newer_textures_joined_mb` in `plugins/refract/config.toml` to raise the limit to 50 MB
  or to 0 to turn combining off. Older installations keep their 10 MB limit until you change it.
- On 1.14.4 and older the **combined file** cannot exceed 50 MB. If your pack is 43 MB or more, some players get yours alone. The log lists which versions.
- If your web server cannot send parts of a file, the limit is **1 MB**. Most can. The log tells you if yours cannot.

If your pack is too large or combining fails, players get your pack alone from its original address. Check the log for the reason.

## A Velocity proxy

Refract works without a proxy. If you use [Velocity](https://papermc.io/software/velocity), players on **1.13 and newer** can switch servers and return with their pack.
**Players on 1.8 to 1.12.2 cannot join through Velocity's signed forwarding.**

Install `refract.calcite` in `plugins/` on every Calcite server the players should reach. Leave Velocity's plugins alone.

1. In Velocity's `velocity.toml`, set `player-info-forwarding-mode = "modern"`.
2. In `calcite.properties` on each Calcite server, use the contents of Velocity's `forwarding.secret`.
   Replace the example address and port with the ones players can use to reach that server directly.

   ```properties
   velocity-forwarding=true
   velocity-secret=<the text of forwarding.secret>
   plugin-resource-pack-url=http://203.0.113.5:25566/
   ```

3. With forwarding in place, set `online-mode=false` in each Calcite server's `server.properties`. Velocity checks accounts.
   With `true`, Calcite still requires signed chat and nobody sees messages from [1.19.2 and older](#chat-on-a-server-in-online-mode).

Velocity cannot serve the [resource pack](#newer-textures). Players must be able to reach the port Calcite listens on to download it.
With forwarding enabled, Calcite rejects direct attempts to join the game. If you leave out `plugin-resource-pack-url`, players see older blocks and items.
The log tells you what to set.

## Bedrock players

Refract handles Java Edition. To let Bedrock players join too, you can use [Bedrock Bridge](https://calcitemc.com/store/plugins/bedrock)
with [Bedrock Identity](https://calcitemc.com/store/plugins/bedrock_identity). These are separate, optional plugins from another developer.
See their pages for setup, features and support. They need Java 21 on the server, a separate port and additional setup.

Bedrock players appear to Refract as 26.4.1 players. They share the world with Java players from 1.8 up.
Refract leaves their traffic alone and never offers them its [pack](#newer-textures).
**We have yet to test a real Bedrock game alongside real older Java games.**

**Do not use the bridge behind [Velocity](#a-velocity-proxy).** The bridge requires `velocity-forwarding=false`.
If you turn off forwarding while `online-mode=false`, anyone can join under any name.

### Login and permissions

Keep `online-mode=true` and keep your whitelist if you use one. Mojang still checks Java accounts.
With Bedrock Identity, your server trusts the plugin to identify Bedrock players by their Xbox accounts. They need no Java account.
See the plugin's page for how to add them to the whitelist.

These plugins ask for [strict trust](#servers-with-strict-trust). With `require-trusted-plugins=true`, include all three names in
`trusted-plugins` in `calcite.properties`. Keep any other entries you already trust.

```properties
trusted-plugins=bedrock,bedrock_identity,refract
```

Only list plugins you trust. **Each one can do anything your server can.** If you list just the two Bedrock plugins,
Calcite starts without Refract and older Java games cannot join.

### Other requirements

- **On Linux**, Bedrock Identity needs `crash-keep-players=false` in `calcite.properties`. Otherwise Calcite holds the server port open for crash recovery.
  The log says `local-identity-provider` is inactive and no Bedrock player can join.
  Turning this off disconnects everyone if the server crashes. They can reconnect. Windows needs no change.
- **On Java 1.19.2 and older**, players can read chat, but nobody, including Bedrock players, sees their messages unless you
  [allow unsigned chat](#chat-on-a-server-in-online-mode). Check what this changes for everyone first.
  Bedrock Bridge without Bedrock Identity will not start with that change.

## Keep Refract running

Calcite turns a plugin off after five faults in a minute. For Refract that means nobody on an older version can play until you restart the server.
A Calcite newer than 1.0.2 will no longer count a fault in the packet of one player, unless it ran out of time. **No released Calcite has that yet.**
On 0.5.0 this can happen when a plugin takes away more than 64 moving blocks, items or texts at once near players on 1.9 to 1.19.3. The next release mends that.
With the lines below Refract stays on until then, and you can keep them afterwards if you want to be sure.

Put this in `plugins/capabilities.toml` and restart the server. Make the file if you don't have it.
If it already has a `[plugins.refract]` section, add only the last line to it.

```toml
[plugins.refract]
fault-limit = 0
```

A player whose packet causes a fault still loses the connection and can join again. Everyone else plays on.

## A slow server

### The pack takes minutes to appear

The server builds packs in the background on first start. Players see older blocks and items while they wait.
If you see `Plugin refract ran over its time budget` once or twice during startup, Refract retries the work in smaller parts.

After three `Plugin refract ran over its time budget in async` warnings, Refract waits a minute before continuing.
Calcite [turns a plugin off](#keep-refract-running) after five faults in a minute. To reduce the work, set `newer_sounds = false` in [settings](#settings).

If you have [your own pack](#a-resource-pack-of-your-own), players on older versions may get only yours on their first visit.
On a very slow server they may never get the newer textures.

If the server cannot reach Mojang, players keep the older textures. You can set `newer_textures_source` to another address for Minecraft's client file.

### Downloads stall on Windows 10 or 11

Windows 10 and 11 can send only two files at a time this way across the whole machine.
If two downloads stall in any program, the pack waits too. Players join after at most 30 seconds with older blocks and items.
We expect this to be rare, but have no measurements. Linux and Windows Server do not have this limit.

If this happens, set `CALX_NET_FILE_PARTS=1` before starting the server. For example, run these commands in the same command window.

```bat
set CALX_NET_FILE_PARTS=1
start.cmd
```

### A player loses the connection

On 1.11.2 or 1.12.2, a player can lose the connection if both their inventory and the chest they open are packed with full shulker boxes.
They can rejoin.

If the log says `Plugin refract ran over its time budget in net: ran past its 20 ms budget`, Refract took too long to translate a packet.
Please [report this fault](https://github.com/TrygveDev/refract/issues) with the player's version, what they were doing and the log line.

Until the fix is available, you can give Refract more time with `frame-budget-ms = 60`.
Put it in the same place as [the line that keeps Refract running](#keep-refract-running), which helps here too.

### A join stands still on Linux

On Linux with 1.13 to 1.13.2, a join can stand still on an empty dirt screen until you move the mouse.
This is a fault in the game and also happens on Mojang's own server.

## Settings

On first start Refract writes the defaults to `plugins/refract/config.toml`. You can leave them as they are.
**Restart the server after editing the file.**

Refract adds new settings automatically. Missing settings keep their defaults.
If you misspell a key or use the wrong type of value, Refract warns you at startup and uses the default.

| Key | Default | What it does |
|---|---|---|
| `newer_textures` | `true` | Offers older games the [resource pack](#newer-textures) for newer blocks and items. |
| `newer_sounds` | `true` | Adds [newer sounds](#newer-sounds) to the pack. Each player downloads up to 17 MB extra once, and up to 11 MB of music discs while they play on 1.20.3 to 1.21.5. On 1.20.2 and older, players who hear one of those discs download a pack of up to 42 MB the next time they join. Requires `newer_textures`. |
| `newer_textures_displays` | `1024` | Limits block displays per player on 1.19.4 to 26.3. Choose 0 to 1024. Games on 1.9 to 1.19.3 use half as many armor stands, and 1.8 uses a quarter. At 0 these blocks look like older ones. This can [save up to 0.1 ms per tick per player](#newer-textures) on 1.9 to 1.12.2. |
| `newer_mobs` | `32` | Limits [new mob models](#newer-mobs) per player on 1.19.4 to 26.3. Choose 0 to 256. Games on 1.9 to 1.19.3 get half as many. Beyond the limit, or for all of them at 0, players see similar older mobs. |
| `smooth_displays` | `64` | Limits how many nearby displays may slide, turn or grow smoothly at once per player on 1.9 to 1.19.3. Displays are the blocks, items and text that plugins and commands put up. Choose 0 to 128. Beyond the limit they jump to where they end up. At 0 all of them do, as in earlier releases. It also limits how many displays can stay beside, behind or low on a mob or a player. The rest are over the middle of them. For a player who sees 64 on the move, a tick takes 0.05 to 0.55 ms longer. It costs nothing while they stand still. |
| `newer_textures_1_8` | `false` | Offers the pack to everyone on 1.8 at login. **[Check the folder first](#newer-textures-on-18).** Accepting the pack without it crashes Minecraft 1.8.7 to 1.8.9. |
| `newer_textures_1_8_message` | `true` | When `newer_textures_1_8` is `false`, sends players on 1.8 a chat message so they can [turn on the pack](#newer-textures-on-18). |
| `newer_textures_joined_mb` | `25` | Maximum size in MB of [your pack](#a-resource-pack-of-your-own) for combining with Refract's on 1.20.2 and older. Choose 0 to 50. Set 0 to disable combining. |
| `attack_cooldown_1_8` | `true` | Shows a thin line under the crosshair on 1.8 while a weapon recharges after a hit. The line uses a subtitle and yields to server titles. It never appears if attack speed is high enough to remove the cooldown. |
| `newer_textures_source` | `""` | Alternate URL for Minecraft 26.4.1's `client.jar` if the server cannot reach Mojang. The host must support range requests. |
| `whole_height` | `true` | Lets players on 1.16.5 and older reach [the whole height](#the-whole-height) of the world, 256 blocks at a time. With `false` they always see the same 256. |
| `true_heights` | `false` | Chooses [which 256 blocks](#true-heights) those players see when `whole_height = false`. |
| `debug` | `false` | Enables [debug mode](#debug-mode). |
| `trace` | `false` | Also logs packets for each connection. Requires `debug = true`. |
| `trace_players` | `[]` | Limits tracing to these players, for example `["Steve"]`. An empty list traces everyone. |
| `trace_skip` | movement, chunks, keep-alives and other constant traffic | Names the packets to leave out of the trace. |
| `trace_lines_per_tick` | `40` | Limits trace lines per connection per server tick. Choose 1 to 1000. |

## The whole height

The overworld on 26.4.1 is 384 blocks tall, from y -64 to 319. Minecraft 1.16.5 and older can show only 256 blocks, from y 0 to 255.

Refract moves that view with those players, so they can explore, dig and build at every height.

| Where you go | Server heights you see | Height on F3 |
|---|---|---|
| Nearly everywhere | y 0 to 255 | Same as the server |
| In a mine, usually below y 32 on the way down and up to y 56 on the way back | y -64 to 191 | 64 too high |
| High up, usually from y 224 near a tall building and down to y 208 on the way back | y 64 to 319 | 64 too low |

**Use the server height in chat, on signs and in commands.** In a mine, take 64 off what F3 shows before you write down the coordinates of your base.
A minimap or another client mod shows the same height as F3. `~` in a command is always right, and Tab after `/tp` fills in `~ ~ ~` for your own position,
even if you are looking at a block.

When the view shifts, the game has to load the land again. The picture can pause, especially on 1.13.2.
On a slow line the ground can disappear for about a second. If you fall fast, the server can put you back part of the way.
The view shifts less often if you keep crossing the same height. From the ground a tall tower ends at y 255.
Over a flat world with the ground below y 0 the low view can stay up to y 160. From higher up, over a deep quarry or where most plots are built up,
you can see sky below y 0. To keep that ground in sight, set both `whole_height` and `true_heights` to `false`.
On 1.8 to 1.13.2 the view also shifts when you fly above y 255 over open land.

The Nether, the End and other worlds up to 256 blocks tall never shift. Players on 1.17 and newer always see the whole world.

With `whole_height = false` the view never shifts, and `true_heights` chooses where it is.
An update keeps that setting if it is already in `plugins/refract/config.toml`. To use the moving view, change it to `whole_height = true` and restart the server.

## True heights

With `whole_height = false`, `true_heights` chooses which 256 blocks of the overworld players on 1.16.5 and older see.
With `whole_height = true`, the default, Refract ignores `true_heights`.

**Keep `true_heights = false` in flat worlds and anywhere the ground is below y 0.**
The default flat world lies at y -64 to -61. With `true` these players get stuck under bedrock.

| Players on 1.16.5 and older | `false`, the default | `true` |
|---|---|---|
| Visible heights | y -64 to 191 | y 0 to 255 |
| F3, minimaps and other client mods | 64 too high. Sea level reads 127. | Same as the server. Sea level reads 63. |
| Clouds | At server y 64, just above the sea. Hidden with [the pack](#newer-textures). | At y 128, as on an older server. |
| Digging below y 0 | Down to bedrock | Out of reach |
| Builds and mountains above y 191 | Out of sight | Visible up to y 255 |
| `/tp`, command blocks, chat and signs | Subtract 64 from the height you read. | Use the height you read. |

The Nether and the End start at y 0 with either setting. Players on 1.17 and newer always see the whole world.

### With `true_heights = false`

Refract adjusts positions sent by the game. Numbers in text keep the server's height.
For example, if F3 shows y 127 at sea level, use y 63 in a command.

From 1.13 on, Tab in a command such as `/tp` fills in `~ ~ ~` for your own position.
The block you are looking at would give a height 64 blocks too high.

### With `true_heights = true`

- Players cannot see, dig or walk below y 0. Most diamonds and the deep dark are out of reach.
- Everything at y 0 looks like bedrock, including chests. This floor keeps players from falling into an invisible part of the world and getting stuck.
  Hitting the bedrock changes nothing on the server.
- Over a cave open at y 0, players stand on bedrock where the server sees air. With `allow-flight=false` the server kicks them for flying
  after about four seconds. Setting `allow-flight=true` in `server.properties` lets them walk there.
  **This turns off the server's flight check for everyone.**

If a player was below y 0 when you changed the setting or someone teleports them there, they get stuck.
An operator must teleport them back up, for example with `/tp <player> ~ 80 ~`.

## Debug mode

If a block refuses to break or an item keeps coming back and the log gives no clues, record one visit.

1. Set `debug = true` in `plugins/refract/config.toml`. To include packets, also set `trace = true` and list your name in `trace_players`.
2. Restart the server. Look for `[refract] Debug mode is on`.
3. Join, repeat the steps that caused the problem, then leave. Refract writes the summary when you leave.
4. Copy the lines containing `[refract]` from `logs/latest.log`. [Reading the output](../docs/dev/DEBUG.md) explains what to include in a bug report.
5. Turn off debug mode and tracing, then restart. Tracing writes a lot of data.

**Check the log before sharing it.** It includes player names. Traces also include block positions, items and entities.
Refract leaves out chat text, addresses and account details, but errors can quote a value from the packet.

In debug mode, Refract tracks up to 64 kinds of translation errors per connection. It warns the first three times each one occurs
and summarizes the connection when the player leaves.
With debug mode off, Refract logs each kind of lost packet once per server run, up to 16 kinds per connection and 64 in total.
When a player leaves, it logs counts only if that connection lost packets.

## Servers with strict trust

Calcite grants these permissions by default. If you use `require-trusted-plugins=true`, review the native library and add `refract`
to `trusted-plugins` in `calcite.properties`. Granting permissions in `plugins/capabilities.toml` alone will not let Calcite load an untrusted library.

| Capability | What for |
|---|---|
| `raw_packets` | Translates traffic, including login. Refract cannot translate anything without it. |
| `net_http` and `files` | Fetch [textures](#newer-textures) from Mojang once, read your pack and store the files in `plugins/refract/files`. Without these permissions, players see older blocks and items. |
| `data_folder` | Remembers in `plugins/refract/discs` whose game has the [largest music discs](#newer-sounds), or is to get them. Without permission those discs play older tracks. |
| `net_http` alone | Looks up mannequin skins for players on versions before 1.21.9. Newer games do this themselves. If you supply only a player name or UUID, the server sends only that value to Mojang, at most once every ten minutes for that lookup. Without permission the mannequin looks like Alex to those players. |
| `persistence` | Keeps skins and tracks stalled downloads so Refract can retry them. Both last until the server stops. Refract also saves one word with the world for each 1.8 player's [pack choice](#newer-textures-on-18). |

## For developers

[Build Refract, run the checks or add a setting](../docs/dev/BUILDING.md).
