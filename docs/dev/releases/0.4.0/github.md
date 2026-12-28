![Refract 0.4.0 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.4.0/assets/brand/release.png)

Older players now see newer mobs as they really look, nine of ten newer blocks as themselves from 1.9 on, and hear nearly every newer sound.

### Update

1. You need **Calcite 1.0.0 or newer**. If yours is older, type `update` in its console.
2. Stop the server and put **refract.calcite** from below in `plugins/`, in the place of the old one.
3. Start the server. The log says `Loaded plugin refract 0.4.0`.

Your world and settings stay as they are, and there is nothing you have to set. Good to know before you do it:

- **The first start makes the texture packs anew, which takes about half a minute.** It was nine seconds with 0.3.0. The server is up meanwhile. Who joins right then waits up to ten seconds, comes in with the old-looking blocks and is asked about the pack as soon as it is there.
- **Players on older versions download the pack once more.** It is larger, since the mobs are in it: 7.6 MB on 1.9.4, 3.7 on 1.16.5, 2.8 on 1.20.1 and 2.1 on 1.21.4. The newer sounds come on top the next time they join, up to 13 MB. After that they have it.
- **Your server keeps 100 MB of packs** in `plugins/refract/files/textures` instead of 54, and more with the sounds of each version that has been there. Those of 0.3.0 are deleted by themselves.
- **Three new settings** come into your file by themselves: `newer_mobs`, `attack_cooldown_1_8` and `whole_height`. None is gone.
- **On Windows** everyone has to join again after a `restart`, whatever version they play. On Linux everyone stays on.

New here? [The guide](https://github.com/TrygveDev/refract/blob/v0.4.0/plugin/README.md) has it all: it is one file, with no proxy, no extra port and nothing for your players to install.

### New

With the pack that your server makes and offers by itself (a player on 1.8 [turns it on](https://github.com/TrygveDev/refract/blob/v0.4.0/plugin/README.md#newer-textures-on-18)):

- **Newer mobs as themselves** on 1.9 to 26.3, from the copper golem, the breeze, the creaking and the armadillo to piglins, foxes, bees, axolotls and the warden on the oldest of them. Calves, piglets, chicks and other young have their new shapes too. Up to 32 near a player, 16 on 1.9 to 1.19.3, and `newer_mobs` changes that. They were the closest old mob before.
- **Boats and rafts of newer woods as themselves** on 1.9 to 26.2, from mangrove to poplar, with oars that go round. So is the chest in a boat on 1.9 to 1.18.2.
- **More newer blocks as themselves**: 856 of the 933 that 1.9.4 lacks (717 in 0.3.0), 787 of 863 on 1.12.2 (664), 649 of 713 on 1.13.2 (605), 527 of 548 on 1.16.5 (461) and 250 of 251 on 1.21.1 (229). On 1.21.9 to 26.3 it is all of them. From 1.19.4 on they show up to 256 blocks away instead of 32, for the nearest thousand or so. 1.8 has 101 whole blocks more, such as concrete and cherry planks, and dirt paths, campfires and lanterns. [Every block](https://github.com/TrygveDev/refract/blob/v0.4.0/docs/BLOCK_LOOKS.md).
- **Signs that hang** do so on 1.14 to 1.19.2, in every wood and with the words on both sides. They were oak signs that stood under the block or lay on the wall.
- **Newer sounds, nearly all of them**, and now on 1.8 too. Up to 1.21.5 some newer discs still play an old song, and a player's own steps and digging sound like the block their game shows.
- **Windows as they are** from 1.9 on: crafter, smithing table, stonecutter, loom, grindstone and cartography table.
- **Cushions, spears, copper armor and armor trims** look like themselves, in the hand and on the player.

And without it:

- **Dialogs are a book to click in**, and what has to be typed goes into an anvil. They were questions in the chat.
- **Geysers** throw players up on 26.1 and older too, but not a boat.
- **On 1.8** players glide with elytra, by pressing jump twice in the air. Slow Falling and Levitation work, bubbles carry them, a shulker is solid, and a thin line under the crosshair shows how long a weapon still loads. `attack_cooldown_1_8 = false` turns that line off.
- **The whole height of the world** for 1.16.5 and older, with `whole_height = true`. It is off until it has been played some more.
- **Your own resource pack**: who comes first after a start gets the newer textures while they play, and the newer sounds work beside it on 1.20.2 and older too. A pack that another plugin sends works with Refract's as well.

### Fixed

- **1.21.4**: `/fillbiome` threw players out of the game. On 1.19.4 to 1.21.3 it did nothing.
- **1.8 to 1.12.2**: of a row of chests only the first was there, so most of a storage room was invisible.
- **1.8 to 1.12.2**: mobs that stand still, paintings and item frames were gone after a player took the pack in the world.
- **1.8 to 1.12.2**: a slow computer could be thrown out after 15 seconds while its game loaded the pack. Now the game has 30.
- **1.9 to 1.12.2**: a chest beside a double chest could not be put down. Neither could a gate or pumpkin over nothing, or a sapling on moss.
- **1.9 to 1.13.2**: who held up a shield seemed to lower it at the first hit, and still blocked.
- **1.8 to 1.13.2**: crossbows loaded too fast. They take as long as on 26.4.1 now.
- **1.8 to 1.13.2**: a lightning rod lit up a room like a torch, so it looked safe from mobs and was not.
- **1.8 to 1.16.5**: titles stopped for good after a server had cleared one.
- **1.8 to 1.16.5**: who walked into a small newer block under a low ceiling, such as a candle, was put back again and again on a slow line and never got past.
- **1.8 to 1.20.4**: in adventure mode a player could break or place nothing, whatever their tool allowed.
- **1.8 to 1.21.1**: a frame, painting or dropped item that a command or plugin moved by a few blocks was seen, and clicked, twice as far away.
- **1.8 to 1.21.5**: who got off a happy ghast sank into it.
- **1.9 to 1.11**: a firework rocket did nothing for who glides.
- **1.13 to 1.20.4**: a recipe that takes a newer item stayed red in the recipe book though the player had it all, and was left out where it shows what can be made.
- **1.12 to 1.21.1**: who learned very many recipes at once and stood still waited 7 to 14 seconds for them. Now it is a few.
- **1.14 to 26.3**: the stonecutter offered what the block a game shows can be cut into, and not what the newer block can. Deepslate had 11 of its 17 cuts and tuff 6 of 13 on 1.16.5, and polished calcite 2 of 7 up to 26.3. Now each has all of them.
- **1.17 to 1.21.3**: with the pack, who joined again looked north, wherever they had looked when they left. In a boat they looked straight ahead of it, up to 1.21.8.
- **1.14 to 1.18.2**: a loom made the pattern after the one that was clicked.
- **1.19.3 and older**: what lies on a shelf floated in front of it and turned. From 1.9 on most of it lies still now, as it should.
- **1.16.5 and older**: amethyst, lanterns and other small blocks broke at one click. Now they take as long as on 26.4.1.
- **1.20.4 and older**: newer potions were an "Uncraftable Potion", and vaults and trial spawners had a pig in flames in them.
- **1.20.4 and older**: a plugin that makes a player jump higher, dig faster or fall slower does so there too.
- **Colors** of signs, books, dialogs and the line over the hotbar up to 1.15.2, which were black or white.
- **Books, enchanted gear and shulker boxes** by the chest take much less time, so a slow server no longer loses a player over a chest of written books.
- **A slow line** up to 1.20.1: the land comes as fast as the line takes it and no faster, so what others do and say meanwhile arrives after a second or so, not two or three.

<details>
<summary>More that a player notices</summary>

**Fighting and moving**
- Riptide carries who throws the trident on 1.8 to 1.12.2, and Slow Falling works on 1.9 to 1.12.2 too.
- Bubbles over soul sand and magma carry players on 1.9 to 1.12.2 as well.
- A copper pickaxe digs gold, redstone, diamond and emerald ore as slowly as on 26.4.1 up to 1.21.8.
- Where the dead come back at once (`immediate_respawn`), so do players on 1.8 to 1.14.4.
- Who rides a nautilus on 1.9 to 1.21.10 opens its window with the inventory key, sees its hearts and dashes with the jump key.
- A spear points forward while it is charged, one's own and other people's, and is as long as it should be.
- With a torch in the other hand, the right arm moves too when a newer small block is put down, on 1.9 to 26.2.

**Blocks**
- Newer blocks that shine light the room when they are put down, on 1.8 to 1.16.5, and it is dark again when they are gone. On 1.17 to 1.20.2 copper bulbs, trial spawners and vaults do too, with a Calcite newer than 1.0.
- A click on kelp, seagrass or a sea pickle picks it on 1.9 to 1.12.2, with the pack.
- A comparator that is on looks like one on 1.12.2 and older, and levers on a floor or a ceiling lie as they were set.
- Chains are iron bars on 1.9 to 1.15.2, and without the pack dripstone, icicles and sulfur spikes are walls of their color on 1.14 to 1.16.5.
- Up to 1.19.4 players see what is on the back of a sign and can write there. One flat on a wall still shows its front only.
- Without the pack, what hurts no longer looks harmless: a cauldron of lava, powder snow, and magma up to 1.9.4. And poplars and cherry trees have their color.
- With the pack, bushes, saplings and flowers are as light and as fine on 1.9 to 1.12.2 as on 26.4.1. They were darker and fuller. From 1.19.4 on so are ice crystals, golden dandelions and newer plants in a pot.
- One stands on a sculk sensor on 1.9 to 1.16.5, and no longer sinks into it.
- Up to 1.18.2 a newer block that looks like leaves there was gone at one click of shears, though it still stood on the server. Now it is shown again and takes as long as on 26.4.1.
- With the pack, campfires smoke on 1.9 to 1.13.2, and the lid of a copper chest opens from 1.19.4 on.

**Mobs**
- They float and turn their head evenly on 1.9 to 1.21.1.
- With the pack one sees what a copper golem carries and how it reaches into a chest, on 1.9 to 1.21.8, and on 1.9 to 1.13.2 what a fox has in its mouth.
- Without the pack, a warden is an enderman up to 1.18.2, a phantom a vex on 1.11 to 1.12.2 and a copper golem a villager's child up to 1.20.4, so an enemy looks like one and a friend too. A fox is a red cat and a wandering trader wears purple up to 1.13.2, and a strider is a red sheep up to 1.15.2.
- Newer mobs in sight change as soon as the pack comes in the world, for who joined while the server made its packs.
- A mob that a plugin made small is shown as a young one up to 1.20.4.
- A wolf that was just tamed has a red collar on 1.8. It was orange.
- An allay that becomes two has its hearts on 1.19 too.
- Endermen, shulkers and chorus fruit leave their line of purple sparks on 1.8 to 26.2 again.
- Wind charges are white on 1.8 and don't burn, and a shulker's bullet flies straight.

**Items and windows**
- A shulker box says what is in it on 1.8 to 1.10.2, and a bundle on 1.8 to 1.16.5.
- Items say more of what they say on 26.4.1, such as the title of a painting, the bees in a hive and the song of a data pack's disc.
- Honey looks like honey on 1.8 and on 1.11 to 1.14.4, and an ominous bottle is dark up to 1.14.4. They looked like water or a pink potion in the hand.
- With the pack, the recipe book shows newer ingredients as themselves on 1.13 to 26.2, also for who takes the pack in the middle of a visit.
- With the pack, cushions stack to 16 and go down at once on 1.14 to 26.2. The game laid down a carpet first.
- What a creative player saved in their hotbar with the pack is still the right items in a visit without it, on 1.9 to 26.2.
- With the pack, a chest stays in order while newer items are sorted fast on a slow line, on 1.9 to 1.13.2. They were back in their old place for up to a second.
- Menus of plugins are clean up to 1.21.4: no damage of a sword that is a button, no "Gray Stained Glass Pane".
- A page of a book ends its lines between words on 1.8 to 1.15.2.

**Commands and particles**
- From 1.13 on a newer item, block or mob is no longer red in a command while it is typed, and its name completes.
- Tab fills in `~ ~ ~` for a place on 1.13 to 1.16.5, where the player stands.
- Particles a game lacks look like what they are: lava and honey dripped as water, and a cloud of colored dust was a single speck on 1.8 to 1.12.2.
- What flies off copper that is waxed or scraped, and off a lightning rod that is hit, shows up to 1.16.5 too. So does what flies off trial spawners, vaults and the ground under a mace up to 1.20.4.
- With the pack, an ice ball breaks into bits of ice on 1.20.5 to 1.21.3 too, and not of snow.

**The world**
- With `whole_height = true` or `true_heights = true`, players on 1.16.5 and older with the pack have their clouds again.
- The statistics screen, a chunk with many signs or heads, joining a server with many biomes of its own and the recipe book of a player who knows it all take less of the server's time.

**Counted another way, and nothing new in play**
- 1.8 has two rows in [the table](https://github.com/TrygveDev/refract/blob/v0.4.0/docs/COMPATIBILITY.md): as it is for everybody who joins, and with the pack turned on. Its sounds stood at 95 %, which is with the pack. Without it they are at 22 %.
- Of what the column "Use: blocks" went up on 1.9 to 1.12.2, some 3 to 4 points are only counted more exactly.
- "Use: items" is lower on 1.9 to 1.13.2, 77 to 82 % where it was 90 to 92. Nothing works worse than in 0.3.0. It was counted without the pack and now is with it, as the rest of the page. There a newer item is held as a tool with a picture, which stacks to one and moves the hand a little late, and the server does the thing all the same.

</details>

[Every change since 0.3.0](https://github.com/TrygveDev/refract/compare/v0.3.0...v0.4.0)

### Lighter, and heavier

Measured against 0.3.0 with bots, both in turn on the same machine of GitHub's.

- **Joining**: twenty players on 1.8.9 who come at once are all in after 2.5 seconds. It was 3.1 to 4.3.
- **The longest calls** take a third to a half of the time, so a slow server loses fewer players. The dearest on 1.8.9 went from 19 to 6 ms, and Calcite ends a connection at 20.
- **Without the pack** twenty players on a mix of versions cost about what they did.
- **With the pack Refract takes about a sixth more of your server's time**: 11 ms of a tick where it was 9.5, with twenty players who build and fly all the time. In a town of newer blocks it is 15 % more, and among thirty newer mobs a fifth to a third. That is the price of the newer blocks and mobs. `newer_textures_displays` and `newer_mobs` in [the settings](https://github.com/TrygveDev/refract/blob/v0.4.0/plugin/README.md#settings) lower it, and 0 turns each off.
- **The pack takes longer to load on 1.9 to 1.13.2**, and the game stands still meanwhile. Up to 1.12.2 it is 5 to 6 seconds on Intel's processors where it was 2, and 2 to 3.5 on AMD's where it was 1.3 to 2.5. On 1.13.2 it is a quarter more, 4 to 5 seconds. The newer mobs need many pictures, and the games up to 1.12.2 work out smaller copies of every one, dot by dot. This was Mojang's own game on GitHub's machines, which have no graphics card. A slow computer takes longer.

### What doesn't work yet

- **Many older players are heavy.** Twenty on a mix of versions with the pack, who build and fly all the time, cost 7 to 16 ms of each tick on GitHub's small machines. A tick has 50 ms in all. 50 and 100 at once play, but on a machine like that the server runs slowly.
- **1.8 looks furthest from the real thing**: about a third of 26.4.1's blocks and items look like themselves there, and somewhat more blocks with the pack. On 1.9 to 1.13.2 a newer full block or food is an older one while the player holds it.
- **On Calcite 1.0** a copper bulb, trial spawner or vault that changes gives no light on 1.17 to 1.20.2 until the player comes back. It takes a Calcite newer than 1.0.
- **1.16.5 and older** see 256 of the world's 384 blocks of height, unless you turn `whole_height` on.
- **A slow server** can take some minutes to make its packs. On a very slow one that nobody has joined yet it can stop halfway and goes on once somebody does. Players see the usual stand-ins until then. One ten times as slow as GitHub's machines takes one to three minutes.
- **A chest full of full shulker boxes**, opened with an inventory full of them, can still cost a player on 1.11.2 or 1.12.2 the connection on a slow server.
- **With Velocity** 1.8 to 1.12.2 can't join, and the textures need one setting.
- **On Windows 10 and 11** the pack can stand still when two downloads of any program do. [The guide has a setting for it](https://github.com/TrygveDev/refract/blob/v0.4.0/plugin/README.md#what-doesnt-work-yet).

[The whole list](https://github.com/TrygveDev/refract/blob/v0.4.0/plugin/README.md#what-doesnt-work-yet) · [What each version sees](https://github.com/TrygveDev/refract/blob/v0.4.0/docs/COMPATIBILITY.md) · [Report a problem](https://github.com/TrygveDev/refract/issues)

### What we tested

<!-- The round on the commit with the version isn't in here yet. What stands here is from before it. Played on main at c2c22126f: runs 52239769005 (all versions, real games, dropped in, the update) and 52239825067 (an evening, beside mobs, first players, Velocity). On 6385a534f before that: 52231335400 (no network, glibc 2.34, the kill, packs of others) and 52231318467 (the hour). The Bedrock plugin and the pinned Calcite (52220535652) were on 325b579dd. Whoever makes the release plays the same with the final file, and takes this line away. -->
On the newest stable Calcite, 1.0.2:

- **Bots on all 52 versions, on Linux and on Windows**: a whole session each.
- **Mojang's own game on 12 versions**, 21 checks each, and online login at a login service of our own.
- **Dropped into an empty server** on Linux x64, Linux ARM64 and Windows, and put in the place of 0.3.0: settings stay, every pack is made anew, each player fetches it once, and a server that is killed in the middle makes them right at the next start.
- **Without a network** at the first start: players get the usual stand-ins, and the packs come once it is back.
- **On a Linux with glibc 2.34**, in a container of AlmaLinux 9.
- **Behind Velocity**, beside a resource pack of the server's own and one of another plugin, and beside a Bedrock plugin with bots.
- **An hour with 21 players of 21 versions** who build, fight, travel between worlds, die, leave and come back: nobody was thrown out, and the memory stayed where it was.
- **Joining right beside all 92 kinds of mobs**, and as the first player of a server that has just started.

Not tried: an ARM server of one's own (GitHub's were), a real Bedrock game, real accounts on more than four versions, and Windows on a processor without AVX2.

SHA-256 of `refract.calcite`  
`<the final file's>`
