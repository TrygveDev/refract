![Refract 0.5.0 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.5.0/assets/brand/release.png)

Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server. You install one file. Your players install nothing.

In 0.5.0, floating items, blocks and text move smoothly on 1.9 to 1.19.3. With the pack, newer blocks keep their look from twice as far away on 1.13 to 1.19.3. If a pack download stops, Refract tries once more.

### Updating from 0.4.0

[[What the update keeps or changes in your world and settings. Any steps you need to take before you stop the server.]]

1. Check that you have **Calcite 1.0.0 or newer**. If yours is older, type `update` in the server console.
2. Stop the server. Download **refract.calcite** below and replace the old file in `plugins/`.
3. Start the server. Look for `Loaded plugin refract 0.5.0` in the log.

- **First start.** [[How long the packs take to build, when players can join and what they see while they wait.]]
- **Downloads.** [[Who downloads new packs, when and how many MB for textures and sounds by version.]]
- **Disk space.** [[How much space the server needs for packs and what happens to the old ones.]]
- **Settings.** [[Which settings are new, their defaults and whether Refract adds them to an existing file.]]

**If you have your own resource pack**, keep it at or below **13 MB** if you want every version through 1.20.2 to hear the newer sounds. The limit was 14 MB. If yours is larger, the log lists the versions that miss out and what you can do.

[Install Refract for the first time](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#install) · [Settings](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#settings)

### What your players will notice

These changes work even without Refract's resource pack.

- **Floating text, blocks and items slide and turn on 1.9 to 1.19.3.** Put a list above a player and every line follows them as they walk. A click area from a plugin now works even when it rides a mob or player.
- **Mannequins wear the skin of the player you name them after on 1.8 to 1.21.8.** Refract asks Mojang for the skin if it has only a name or UUID. Skins from your own pack and unsigned skins still look like Alex. You can show the name only when someone aims at the mannequin. On 1.9 to 1.21.8 the line below the name sits in the right place too.
- **Water elevators are easier to spot.** On 1.8 to 1.12.2 you can see the bubbles.
- **Placing a block moves your arm and makes a sound on 1.13 to 26.2.** Try planting a sapling on pale moss. It used to appear in silence on 1.13 to 1.21.1.

Your server offers the pack when players join. On 1.8, [players turn it on themselves](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#newer-textures-on-18). Here is what changes **with the pack**.

- **Cherry trees no longer turn into pink wool in the distance.** On 1.9 to 1.12.2 all newer leaves and most newer doors and gates keep their textures at any distance. On 1.13 to 1.19.3 newer blocks keep their look up to 64 blocks away, twice as far as before. The limit is still 512 blocks, nearest first.
- **Candles have a flame on each wick on 1.9 to 1.16.5.** You see the right number and color of candles. Only the nearest 16 blocks with candles show flames. Chains have their own shape through 1.16.1 and icicles through 1.21.8.
- **You see plants as soon as you place them.** This covers cactus flowers, dry grass, firefly bushes and pale hanging moss on 1.16 to 1.21.4. On 1.19.3 to 26.2 it also covers shelf mushrooms. You now bump into them and clicks hit them more often.
- **Happy ghasts wear harnesses and goggles on 1.9 to 1.19.3.** You still see a plain ghast when you sit or stand on one. Glow squids and allays glow in the dark.
- **You can see the wind swirl inside a wind charge on 1.14 to 1.20.4.** You can hit it back as on 26.4.1.
- **Plugins and commands can play more sounds on 1.9 to 1.19.2**, including the hum of a trial spawner. The download grows by up to 3 MB once. Some music discs and longer sounds are still missing.
- [[only if #935]] **On 1.20.3 to 1.21.5, every music disc plays its own song from the next visit.** On the first visit the newest discs still play older songs. After half a minute the game downloads the missing songs while you play, 3.6 to 11.2 MB once, depending on your version. `newer_sounds = false` turns this off too. If you maintain your own `capabilities.toml`, add `data_folder` so Refract can remember who has the songs.

<details>
<summary>More changes to floating text, items and blocks</summary>

- On 1.9 to 1.19.3, lines of text share one box and can line up on the left or right. Blocks and items can glow around the edges in the nearest of 16 colors. They still come in two sizes, so you see a jump as they grow.
- On 1.14 to 1.19.3, items on display hold still. From 1.16.2 they also face the right way. Furniture from your own pack sits in place but remains a little over half size.
- On 1.19.3 and older, displays disappear at the distance the plugin sets. The default is 64 blocks. Set `view_range` to 2 for 128 blocks or 0.5 for 32.
- On 1.8 to 1.10.2, floating text and blocks no longer flash in flames when they appear.

</details>

<details>
<summary>More changes with the pack</summary>

- On 1.9 to 1.12.2 you can see another player aim a trident. On 1.9 to 1.21.10 you raise your spear while riding. On foot your arm stays down.
- On 1.14 to 1.18.2 you raise a goat horn to blow it. Through 1.16.5 you also lift a bundle to empty it. A shield in your other hand still comes first.
- On 1.9 to 1.13.2 you can tell the 16 newer explorer maps apart in a chest. On 1.9 to 1.11.2 beds show their color in your inventory but still look red in your hand.
- On 1.9 to 1.13.2 grindstones used to look like anvils. They now have their own shape, as do conduits, soul fire and newer buttons on 1.9 to 1.12.2.
- On 1.9 to 1.16.5, hold a light block in creative to see where the others are and how bright each one is.
- On 1.13 to 1.15.2 weeping and twisting vines have their own textures. You can climb cave vines too.
- On 1.16 to 1.16.5 dripstone, sulfur spikes, icicles, spore blossoms and hanging roots appear as soon as you place them.
- On 1.17 to 1.19.3 newer plants, crystals, lanterns and icicles are as bright as on 26.4.1. Spectators see the newer blocks too.
- On 1.17 to 1.19.3 worn copper armor looks like copper. Your own boots still look like iron. On 1.16 to 1.20.4 wolf armor shows wear unless you are riding.
- On 1.19 to 1.21.4 the outlines of carrots, potatoes and nether wart match their growth. A click near the top used to miss.
- On 1.19 to 1.20.2 shelves stay in place when clicked. On 1.19 to 1.21.8 they show cracks as you mine them.
- On 1.19.3 and 1.19.4 hanging signs keep the last word on a nearly full line.
- On 1.19.4 to 1.20.2 copper bulbs and exposed copper bulbs look right both lit and unlit.
- On 1.19.4 to 1.21.8 falling icicles keep their shape. Falling sulfur spikes do too, through 26.1.2.
- On 1.19.4 to 1.21.3 you see every side that pale moss or resin covers within 16 blocks.
- On 1.19.4 to 1.20.4 you bump into a heavy core where you see it. The same goes for a dried ghast on 1.19.4 to 1.21.5.
- On 1.13 to 26.2 you lie the right way in a straw bed. The half under your head looks like a yellow bed while you sleep.

</details>

<details>
<summary>More changes to sounds, light and movement</summary>

- On 1.14 to 1.20.4 the item above an ominous trial spawner grows, spins and draws in sparks before it drops. On 1.14 to 1.19.3 this needs the pack.
- On 1.8 to 26.1.2 you hear a sulfur cube leave its bucket. With the pack your arm swings too, and clicking water with the bucket no longer scoops it up.
- On 1.9 to 1.19.3 the block inside a sulfur cube stays in the middle when the cube tips over.
- On stable Calcite 1.0, candles, glow berries and other newer light sources give the right amount of light on 1.14 to 1.20.2.
- You see pieces fly and hear the block break when you mine a dried ghast through 1.21.5, resin through 1.21.3, a decorated pot through 1.19.3 or an azalea through 1.16.5.

</details>

### Fixed since 0.4.0

- [[only if #1017]] **Dropped items and experience stay in sight.** In 0.3.0 and 0.4.0, players with the pack could lose sight of both beside a heavy core or a dried ghast on 1.13 to 1.17.1. It also happened beside copper golem statues on 1.13 to 1.13.2. Players could still pick them up.
- **An interrupted download could take other packs with it.** Since 0.3.0, players on 1.20.3 and newer could lose the newer textures until they rejoined if the sound download stopped. Two failed attempts to load the textures could also cost them your own pack. Refract now restores the missing packs about a second later.
- **A block the server would not let you break could disappear for a second or two** on 1.8 to 1.13.2 if the light nearby changed as you dug. It now comes back at once.

<details>
<summary>More fixes when joining or loading a pack</summary>

- On 1.20.1 and older, taking more than 15 seconds to accept and load your own server pack could disconnect a player with “Timed out”.
- On 1.13 to 1.16.5, “Downloading file” could cover the screen until you rejoined. On 1.17 to 1.20.2 the game could ask you to continue without a pack you already had. That question now closes on its own.
- On 1.9 to 1.20.2, Refract also retries a download of newer sounds once. On 1.9 to 1.13.2 familiar blocks no longer flash as other blocks while the pack loads.
- On 1.8 the pack warning tells players to create the folder first. On 1.19.2 and older the chat warning tells players which version to use if the server requires signed chat.

</details>

### How much time it takes

- On 1.9 to 1.12.2, loading the pack paused the game for 2.7 to 3 seconds on Intel in our tests, down from 5 to 5.5 seconds. On AMD the pause was up to a tenth shorter.
- With a data pack moving 200 blocks and 20 players watching on 1.16.5 to 1.21.4, the slowest server ticks took less than half as long.
- [[only if #746]] We used a typical evening of play to guide the compiler. In tests with 14 players, a call to Refract took 13 to 26 % less time, depending on the machine and whether players used the pack. A few calls during login and when reading statistics took 0.1 to 0.2 ms longer.

### Known limits

- **Fast falls on 1.12.2 to 1.16.5.** If you turn on `whole_height = true`, the game can put a player back 14 to 20 blocks once when the view shifts during a fast fall. This setting is off by default.
- **Pictures on 1.16.2 to 1.19.3.** A flat picture from your own pack that hangs still can sit up to half a block too high. Some face backwards.
- **Many moving displays on 1.9 to 1.12.2 can slow the server down.** By default the nearest 64 move smoothly for each player. Set `smooth_displays = 0` to turn this off. Displays will jump to their new positions as in 0.4.0.

The [compatibility table](https://github.com/TrygveDev/refract/blob/v0.5.0/docs/COMPATIBILITY.md) now [leaves out what each version cannot do](https://github.com/TrygveDev/refract/blob/v0.5.0/docs/COMPATIBILITY.md#what-isnt-counted) when scoring block use on 1.14 and newer. That accounts for most of the higher scores. A score of 100 % can still leave differences you see in play.

### What we tested

We tested the changes to floating items, blocks and text with commands only, without real plugins.

[[Release check results for this file, earlier builds and what remains untested.]]

[More known limits](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#what-doesnt-work-yet) · [All changes since 0.4.0](https://github.com/TrygveDev/refract/compare/v0.4.0...v0.5.0) · [Report a problem](https://github.com/TrygveDev/refract/issues)

SHA-256 of `refract.calcite` is `[[SHA-256 of the release file]]`.
