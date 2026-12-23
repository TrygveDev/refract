![Refract 0.3.0 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.3.0/assets/brand/release.png)

The faults of 0.2.0 that threw older players out are mended, and these players see and hear far more of 26.4.1 as it is.

**If you run 0.2.0, please update.** It loses players like this, and 0.3.0 doesn't:

- **1.21.2 to 26.2**: opening a brewing stand threw the player out.
- **1.20.3 and 1.20.4**: so did every explosion nearby, and every vibration on its way to a sculk sensor.
- **1.9 to 1.11.2**: so did a chest with a name, and a title, boss bar or chat line without a color or style.
- **1.20.5 to 26.3**: nobody got into a server whose data pack uses something newer than their game, such as a new particle in a biome.
- **1.12 to 1.20.4**: so did an item with an enchantment above level 255, when a creative player took it from a saved hotbar.
- **1.21 and 1.21.1**: so did a goat horn with a melody of the server's data pack.

### Update

1. Update Calcite: type `update` in its console. You need **the nightly build of 23 December 2026 or a newer one**. On an older one the log says `This Calcite is too old for Refract`.
2. Stop the server and put **refract.calcite** from below in `plugins/`, in the place of the old one.
3. Start the server. The log says `Loaded plugin refract 0.3.0`.

Your world and settings stay as they are, and there is nothing you have to set. New here? [The guide](https://github.com/TrygveDev/refract/blob/v0.3.0/plugin/README.md) has it all: it is one file, with no proxy, no extra port and nothing for your players to install.

### New

- **Newer blocks as themselves**, with the resource pack your server makes: 1.9.4 shows 717 of the 933 blocks it lacks, 1.12.2 664 of 863, 1.13.2 605 of 713, 1.16.5 461 of 548 and 1.21.1 229 of 251. In 0.2.0 none below 1.14 had its own look, and it was 212 on 1.16.5 and 69 on 1.21.1. Many of them, such as stairs, doors, signs and copper, show up to 32 blocks away, for the nearest few hundred. The rest are the closest older block. [Every block](https://github.com/TrygveDev/refract/blob/v0.3.0/docs/BLOCK_LOOKS.md).
- **Newer items as themselves**: all of them on 1.14 and newer, and 98 % on 1.9 to 1.13.2, where a block or food is an older one while the player holds it.
- **Newer sounds** on 1.9 to 26.3, with Minecraft's own recordings, from the second time a player joins. It is a download of up to 5 MB, once. `newer_sounds = false` turns it off.
- **Linux ARM64**, and **processors without AVX2** with Calcite's Legacy build. One file has it all. ARM64 is by [Ayinaki](https://github.com/Ayinaki).
- **Your own resource pack and the newer textures together** on 1.20.2 and older too, if yours is 25 MB at most.
- **Mannequins, shelves, statues and spyglasses**: a mannequin is a player with its skin, what lies on a shelf shows, and a spyglass zooms.
- **What a game can't say it now reads**: enchantments it lacks are lines on the item, and a dialog is a question in the chat.
- **Bedrock players beside older Java players**: the guide says [how to run a Bedrock plugin beside Refract](https://github.com/TrygveDev/refract/blob/v0.3.0/plugin/README.md#bedrock-players). That and its test are by [Riqqqque](https://github.com/Riqqqque).
- **Velocity** is still an option nobody needs. Now players up to 1.20.1 get in behind it on a server with its own resource pack too.

### Fixed

- **Sounds that were missing**: explosions up to 1.14.4, thunder up to 1.16.5, the voices of half the cows, pigs, chickens and cats, and on 1.8 the blocks a player puts down.
- **Clicks on a slow connection**: stacks no longer jump back.
- **Small blocks**, such as a lantern shown as a torch: players walk through them, and are no longer put back.
- **Blocks the server didn't allow**, such as water, doors and chests, no longer stay in sight up to 1.20.4.
- **Holograms and figures of other plugins** up to 1.19.3 are whole.
- **Mobs a plugin or command brings from far away** are there on 1.8 to 1.21.1, and so is whoever rides them. In 0.2.0 most of them couldn't be seen.
- **Leaf litter** on 1.19 to 1.19.3 can be clicked.
- **1.8 on a busy server**: a player who came back could wait a minute for the world. In our tests it is about a second now, and was 3.6 at most with 50 players.

[Every change since 0.2.0](https://github.com/TrygveDev/refract/compare/v0.2.0...v0.3.0)

### Lighter

- **Joining** takes Refract a third to a half of the time, so a slow server is less likely to lose a player at the login.
- **Many players**: 20 on a mix of older versions cost about half. On two of GitHub's machines 23.1 ms of a tick became 11.1, and 17.9 became 10.3, against a build from the evening after 0.2.0.
- **Memory** for an older player no longer grows as they walk about, and is about half or less.

### What doesn't work yet

- **Many older players are heavy.** 50 on a mix of versions, who built and flew all the time, cost 53 ms of each tick on GitHub's small machine. A tick has 50 ms in all, so it ran slowly. 100 were never tried.
- **1.8 to 1.12.2 still look furthest from the real thing**: on 1.8 about a third of 26.4.1's blocks and items look like themselves, and on 1.9 to 1.12.2 a newer block or food is an older one while the player holds it. On 1.12.2 a newer block that faces a way, such as a copper door that opens, flickers for a moment when it changes. Newer mobs are the closest old one on every version.
- **Many players on 1.12.2** cost more with the newer blocks: up to 0.17 ms of each tick for each of them in a town full of such blocks. `newer_textures_displays = 0` in [the settings](https://github.com/TrygveDev/refract/blob/v0.3.0/plugin/README.md#settings) saves that, and then everybody sees the closest older blocks there.
- **A chest full of full shulker boxes**, opened with an inventory full of them, can cost a player on 1.11.2 or 1.12.2 the connection on a slow server. They can join again.
- **Once in a long while** a call of Refract's takes longer than Calcite allows on a busy server, and one player loses the connection. It happened 13 times in 268 million calls. They can join again.
- After a `restart` players on older versions have to join again. Calcite has mended that right after its build of 23 December, so a newer one should keep them on Linux. We haven't tried it with a nightly build.
- 1.16.5 and older see 256 of the world's 384 blocks of height.
- With Velocity, 1.8 to 1.12.2 can't join, and the textures need one setting.
- **On Windows 10 and 11** the pack can stand still when two downloads of any program do. The player is let in after 30 seconds at most, with the older-looking blocks. It should be rare, and [the guide has a setting for it](https://github.com/TrygveDev/refract/blob/v0.3.0/plugin/README.md#what-doesnt-work-yet).
- **A slow server can take some minutes longer to make its packs**, most of all with a resource pack of your own. Players on older versions see the usual stand-ins until then, and may have to join again to get the pack. A very slow one may never get yours and ours together, and then they keep your pack and the stand-ins. The log may say `ran over its time budget in async`, and Refract takes that step again. `newer_sounds = false` takes the sounds' share of that work away.
- **On 1.9 to 1.10.2** a click on a llama with a chest while sneaking sometimes put the player in the saddle in our tests, instead of opening the chest. 0.2.0 did that too.
- **Crossbows load too fast on 1.8 to 1.13.2**, which have none of their own. If your server has PvP, keep that in mind.
- On a slow connection a filled bundle can jump back for a moment after a click.

[The whole list](https://github.com/TrygveDev/refract/blob/v0.3.0/plugin/README.md#what-doesnt-work-yet) · [What each version sees](https://github.com/TrygveDev/refract/blob/v0.3.0/docs/COMPATIBILITY.md) · [Report a problem](https://github.com/TrygveDev/refract/issues)

### What we tested

This very file, on Calcite's public nightly of 23 December 2026:

- **Mojang's own game on all 52 versions**: a visit each to a server with nothing set up. It took the textures, dug and placed newer blocks, opened a chest and 22 other windows, crafted, hit a mob, died, went to the Nether and back, left and joined again. What went wrong with Refract was the llama on 1.9 to 1.10.2, as said above. On five versions one step of making the packs took too long and was taken again.
- **Bots on all 52 versions, on Linux and on Windows**: a whole session each. And on each of the 32 kinds of connection what a player does in survival, without the packs and with them: 5,771 checks, all passed.
- **Online login on 1.8 to 26.3**, at a login service of our own and not Mojang's.
- **Dropped into an empty server** on Linux x64, Linux ARM64 and Windows, and restarted. On Linux x64 and Windows also put in the place of 0.2.0.
- **A server with its own resource pack**, of up to 40,000 files, for 21 versions. No server lost more than three calls in a minute while it made its packs. Calcite turns a plugin off after five.
- **Bedrock and older Java players together**, with bots, on Linux and on Windows.

Not tried: an ARM server of one's own (GitHub's were), a real Bedrock game, 100 players, real accounts on more than four versions, and Windows on a processor without AVX2.

SHA-256 of `refract.calcite`  
`6e7332c5b788b4d3d1bd99041727720c2c8806d024adb6800e37d147cfb07e8f`
