![Refract 0.4.0 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.4.0/assets/brand/release.png)

Older players now see newer mobs as they really look, nine of ten newer blocks as themselves from 1.9 on, and hear nearly every newer sound.

### Update

1. You need **Calcite 1.0.0 or newer**. If yours is older, type `update` in its console.
2. Stop the server and put **refract.calcite** from below in `plugins/`, in the place of the old one.
3. Start the server. The log says `Loaded plugin refract 0.4.0`.

Your world and settings stay as they are, and there is nothing you have to set. Good to know before you do it:

- **The first start makes the texture packs anew, which takes about 40 seconds.** It was nine with 0.3.0. The server is up meanwhile. Who joins right then waits up to ten seconds, comes in with the old-looking blocks and is asked about the pack as soon as it is there.
- **Players on older versions download the pack once more.** It is larger, since the mobs are in it: 7.6 MB on 1.9.4, 3.7 on 1.16.5, 2.8 on 1.20.1 and 2.1 on 1.21.4. The newer sounds come on top the next time they join, up to 13 MB. After that they have it.
- **Your server keeps 100 MB of packs** in `plugins/refract/files/textures` instead of 54, and more with the sounds of each version that has been there.
- **On Windows** everyone has to join again after a `restart`, whatever version they play. On Linux everyone stays on.

New here? [The guide](https://github.com/TrygveDev/refract/blob/v0.4.0/plugin/README.md) has it all: it is one file, with no proxy, no extra port and nothing for your players to install.

### New

With the pack that your server makes and offers by itself:

- **Newer mobs as themselves** on 1.9 to 26.3, from the copper golem, the breeze, the creaking and the armadillo to piglins, foxes, bees, axolotls and the warden on the oldest of them. Calves, piglets, chicks and other young have their new shapes too. Up to 32 near a player, 16 on 1.9 to 1.19.3, and `newer_mobs` changes that. They were the closest old mob before.
- **More newer blocks as themselves**: 856 of the 933 that 1.9.4 lacks (717 in 0.3.0), 787 of 863 on 1.12.2 (664), 649 of 713 on 1.13.2 (605), 501 of 548 on 1.16.5 (461) and 250 of 251 on 1.21.1 (229). From 1.19.4 on they show up to 256 blocks away instead of 32. 1.8 has 101 whole blocks more, such as concrete and cherry planks. [Every block](https://github.com/TrygveDev/refract/blob/v0.4.0/docs/BLOCK_LOOKS.md).
- **Newer sounds, nearly all of them**, and now on 1.8 too. Only some music discs are missing up to 1.21.5.
- **Windows as they are** from 1.9 on: crafter, smithing table, stonecutter, loom, grindstone and cartography table.
- **Cushions, spears, copper armor and armor trims** look like themselves, in the hand and on the player.

And without it:

- **Dialogs are a book to click in**, and what has to be typed goes into an anvil. They were questions in the chat.
- **Geysers** push players up on 26.1 and older.
- **On 1.8** players glide with elytra, by pressing jump twice in the air. Slow Falling and Levitation work, bubbles carry them, a shulker is solid, and a thin line under the crosshair shows how long a weapon still loads. `attack_cooldown_1_8 = false` turns that line off.
- **The whole height of the world** for 1.16.5 and older, with `whole_height = true`. It is off until it has been played some more.
- **Your own resource pack**: who comes first after a start gets the newer textures while they play, and the newer sounds work beside it on 1.20.2 and older too. A pack that another plugin sends works with Refract's as well.

### Fixed

- **1.21.4**: `/fillbiome` threw players out of the game. On 1.19.4 to 1.21.3 it did nothing.
- **1.8 to 1.12.2**: of a row of chests only the first was there, so most of a storage room was invisible.
- **1.8 to 1.12.2**: mobs that stand still, paintings and item frames were gone after a player took the pack in the world.
- **1.8 to 1.13.2**: crossbows loaded too fast. They take as long as on 26.4.1 now.
- **1.8 to 1.16.5**: titles stopped for good after a server had cleared one.
- **1.8 to 1.20.4**: in adventure mode a player could break or place nothing, whatever their tool allowed.
- **1.8 to 1.21.1**: a frame, painting or dropped item that a command or plugin moved by a few blocks was seen, and clicked, twice as far away.
- **1.8 to 1.21.5**: who got off a happy ghast sank into it.
- **1.9 to 1.11**: a firework rocket did nothing for who glides.
- **1.14 to 1.18.2**: a loom made the pattern after the one that was clicked.
- **1.16.5 and older**: amethyst, lanterns and other small blocks broke at one click. Now they take as long as on 26.4.1.
- **1.20.4 and older**: newer potions were an "Uncraftable Potion", and vaults and trial spawners had a pig in flames in them.
- **1.20.4 and older**: a plugin that makes a player jump higher, dig faster or fall slower does so there too.
- **Colors** of signs, books, dialogs and the line over the hotbar up to 1.15.2, which were black or white.
- **Books, enchanted gear and shulker boxes** by the chest take much less time, so a slow server no longer loses a player over a chest of written books.
- **A slow line** up to 1.20.1: chunks come as fast as it takes them, so the others a player hears and sees don't lag behind for as long.

[Every change since 0.3.0](https://github.com/TrygveDev/refract/compare/v0.3.0...v0.4.0)
