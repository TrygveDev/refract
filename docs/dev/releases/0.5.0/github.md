![Refract 0.5.0 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.5.0/assets/brand/release.png)

Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server. You install one file. Your players install nothing.

**If you run 0.4.0, update to keep players from losing their connection near pale oak or poplar boats.**

If you cannot update yet, set `newer_mobs = 0` to prevent this on 0.4.0. Newer mobs and boats will look like similar older ones. Players on 1.20.1 and 1.21.8 stayed connected when we tried this.

### Updating from 0.4.0 or 0.3.0

**You keep your world, your players' belongings and your settings.** With the default permissions, you have nothing to configure.

1. Check that you have **Calcite 1.0.0 or newer**. If yours is older, type `update` in the console.
2. Download **refract.calcite** below (39.5 MB). Stop the server and replace the file in `plugins/`.
3. Start the server. Look for `Loaded plugin refract 0.5.0` in the log.

The file is 6 MB larger than in 0.4.0. If players from every version have joined, the server keeps up to about 70 MB more in packs.

Rebuilding the packs takes **about half a minute**. Players can join meanwhile. They may wait up to ten seconds, see older blocks at first and get the pack when it is ready.

Refract adds `smooth_displays = 64` and keeps all existing settings and defaults. If you write your own `capabilities.toml`, add `data_folder` for the newer music discs.

**To go back to 0.4.0**, stop the server first, put the old file back and start the server again.

**If you have your own pack**, keep it at or below **13 MB** so every version through 1.20.2 can hear newer sounds. The limit was 14 MB. The log lists any versions that miss out.

<details>
<summary>What players download again and how much space the packs take</summary>

Players on 1.9 to 26.3 download textures again. On 1.8, players who [turned the pack on](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#newer-textures-on-18) download 14.2 MB with sounds. Players on 26.4 and 26.4.1 download nothing.

| Minecraft Java | Textures alone | Total with newer sounds |
|---|---:|---:|
| 1.9 to 1.12.2 | 7.1 to 7.7 MB | 22.1 to 23.5 MB |
| 1.13 to 1.18.2 | 3.7 to 6.0 MB | 13.4 to 19.6 MB |
| 1.19 to 1.20.2 | 3.1 to 3.5 MB | 10.8 to 11.8 MB |
| 1.20.3 to 1.21.10 | 1.7 to 2.9 MB | 8.5 to 9.8 MB |
| 1.21.11 to 26.3 | 0.1 to 1.6 MB | 2.4 to 7.4 MB |

The server rebuilds sounds one version at a time. Players who join before their sounds are ready get them on their next visit.

- On 1.20.2 and older, the game downloads the whole pack again when it gets the sounds.
- On 1.20.3 and newer, textures and sounds download separately. Players on 1.21.11 to 26.3 who already have the sounds only need the textures.

The server keeps 115 MB of textures and another 2 to 24 MB of sounds for each version that has joined. For all versions together, that is 473 MB excluding music discs, up from 441 MB in 0.4.0. Refract deletes the old packs automatically.

Music discs on 1.20.3 to 1.21.5 add 3.6 to 11.2 MB once per player and about 40 MB on the server.

</details>

<details>
<summary>What happens if you use <code>restart</code> to update</summary>

Players stay connected on Linux. On Windows they must rejoin. Calcite 1.0.2 starts again on Windows unless you set `crash-guard=false`.

On 1.8 to 1.13.2, players who stay see older blocks until they rejoin and get the new pack. If you have your own pack, the first player on each of those versions also gets the combined pack on their next visit.

</details>

[First install](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#install) · [Settings](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#settings)

### What your players will notice

**Even without the pack**

- **Floating blocks, items and text slide and turn on 1.9 to 1.19.3.** Put a list above a player and every line follows them as they walk. A click area from a plugin works even when it rides a mob or player.
- **Mannequins wear the skin of the player you name them after on 1.8 to 1.21.8.** Refract asks Mojang for the skin. Unsigned skins and skins from your own pack still look like Alex.
- **You can see the bubbles in a water elevator** on 1.8 to 1.12.2.
- **Every block you place moves your arm and makes a sound** on 1.13 to 26.2. Some used to appear in silence, such as a sapling on pale moss.

**With the pack**

- **Newer blocks keep their look up to 64 blocks away** on 1.13 to 1.19.3, twice as far as before. The limit is still 512 blocks, nearest first. On 1.9 to 1.12.2 all newer leaves and most newer doors and gates keep their textures at any distance.
- **Candles have a flame on each wick** on 1.9 to 1.16.5. Flames are as large as a torch flame. They show up to 16 blocks away, on the nearest 16 blocks with candles.
- **Plants appear as soon as you place them.** This covers cactus flowers, dry grass, firefly bushes and pale hanging moss on 1.16 to 1.21.4. On 1.19.3 to 26.2 you can also place shelf mushrooms right away and stand on them.
- **Happy ghasts wear harnesses and goggles** on 1.9 to 1.19.3. You still see a plain ghast when you sit or stand on one. Glow squids and allays glow in the dark.
- **Wind charges swirl as they fly** on 1.14 to 1.20.4. You can hit them back as on 26.4.1.
- **Plugins and commands can play more sounds** on 1.9 to 1.19.2, including the hum of a trial spawner. Some discs and longer sounds are still missing.
- **Every music disc gets its own song on 1.20.3 to 1.21.5.** If you stay connected through the update, you still hear the older songs. Half a minute into your first visit after the update, the game downloads the missing songs while you play. You hear them from your next visit on. Setting `newer_sounds = false` also turns off these downloads.

<details>
<summary>More about displays and furniture</summary>

- On 1.9 to 1.19.3, lines of text share one box. Blocks and items can glow around the edges in the nearest of 16 colors. They still jump between two sizes as they grow.
- On 1.16.2 to 1.19.3, furniture from your own pack sits in place but remains a little over half size. On 1.14 to 1.16.1 it still faces you like a thrown item.
- On 1.19.3 and older, displays disappear at the distance the plugin sets, 64 blocks by default. At `view_range = 2`, you see blocks and items from 128 blocks away. Text never shows beyond 64 blocks.

</details>

<details>
<summary>More changes with the pack</summary>

- Chains have their own shape on 1.9 to 1.16.1 and icicles on 1.9 to 1.21.8.
- On 1.9 to 1.12.2 you can see players aim a trident. On 1.9 to 1.21.10 you raise your spear while riding. On foot your arm stays down.
- On 1.19 to 1.21.4 the outlines of carrots, potatoes and nether wart match their growth. A click near the top used to miss.
- On 1.19 to 1.20.2 shelves stay in place when clicked. On 1.19 to 1.21.8 they show cracks as you mine them.
- On 1.19.4 to 1.20.4 you bump into a heavy core where you see it. The same goes for a dried ghast on 1.19.4 to 1.21.5.

</details>

### Fixed since 0.4.0

- **Players with the pack could lose their connection near a boat** if they had already seen a certain mob. In 0.4.0 this affected poplar boats on 1.19.4 to 1.21.11 and pale oak boats on 1.19.4 to 1.21.1. We saw it with a poplar boat on 1.20.1 and 1.21.8. We confirmed the other versions and pale oak boats from the code.
- **Updating with `restart` could disable Refract.** Players on older versions could not join until you stopped and started the server. This also happened when updating from 0.3.0 to 0.4.0.
- **Dropped items stay in sight.** In 0.3.0 and 0.4.0, the pack could hide them beside heavy cores or dried ghasts on 1.13 to 1.17.1 and beside copper golem statues on 1.13 to 1.13.2. You could still pick them up.
- **An interrupted download could take other packs with it.** Since 0.3.0, players on 1.20.3 and newer could lose newer textures until they rejoined if the sound download stopped. Two failed texture downloads could also cost them your own pack. Refract now restores missing packs about a second later.
- **A block you were not allowed to break could disappear for a second or two** on 1.8 to 1.13.2 if the light nearby changed as you dug. It now comes back at once.
- **Slow downloads could disconnect players** on 1.20.1 and older if they took more than 15 seconds to accept and load your server pack.

### Performance

- Over four evenings with 20 players, **Refract took 16 to 20 % less time per tick** than in 0.4.0. The server's **whole tick was 4 to 8 % shorter**. Memory use with players online was about the same. We ran one evening with this file and three with the build just before the boat fix.
- We used data from an evening of play to guide the compiler. With 12 players, a call to Refract took 20 % less time on Linux and 14 % less on Windows than in the same version built without that data.
- With a data pack moving 200 blocks and 20 players watching on 1.16.5 to 1.21.4, the slowest ticks took less than half as long.
- On 1.9 to 1.12.2, loading the pack paused the game for 2.7 to 3 seconds on Intel, down from 5 to 5.5 seconds. On AMD the pause was up to a tenth shorter. We measured this on machines without a graphics card.

### Known limits

- **Many moving displays on 1.9 to 1.12.2 can slow the server down.** Each tick has 50 ms. With 200 moving blocks and 20 players, the slowest ticks took 54 ms on 1.9.4 and 32 ms on 1.12.2. By default the nearest 64 displays slide for each player. Set `smooth_displays = 0` to turn this off.
- **Fast falls on 1.16.5 and older.** With `whole_height = true` (off by default), the game can put you back 14 to 20 blocks once as the view shifts. After a very long fall the terrain can appear in pieces for a second or two.
- **Pictures on 1.16.2 to 1.19.3.** A flat picture from your pack that hangs still can sit up to half a block too high. Some face backwards.
- **Items dropped on top of a copper golem statue or dried ghast sink into it.** This happens with the pack on 1.13 to 1.19.3 for statues and 1.15 to 1.19.3 for dried ghasts. You can still pick the items up.

In the [compatibility table](https://github.com/TrygveDev/refract/blob/v0.5.0/docs/COMPATIBILITY.md), we now [leave out what each version cannot do](https://github.com/TrygveDev/refract/blob/v0.5.0/docs/COMPATIBILITY.md#what-isnt-counted) when scoring block use on 1.14 and newer. That explains most of the increase in **Use**. We count the other columns as before. You can still see differences at 100 %.

### What we tested

**With this file on Calcite 1.0.2**, we tested all 52 versions.

- Bots played a full session on each version on both Linux and Windows.
- We ran Mojang's own game on every version.
- On Linux, we tried three ways to update from 0.4.0 with all 52 versions. On Windows and Linux ARM64, we stopped the server, replaced the file and started it again with no players online.
- We played near newer mobs and boats on 13 versions from 1.8.9 to 1.21.11. Nobody lost their connection.

**With the build just before the boat fix**, we updated from 0.3.0, went back to 0.4.0 and started a server without a network. We also tested the latest Calcite nightly, Velocity and a server with its own resource pack.

**With an earlier build**, we ran a server for an hour with 21 players. We also tested the new music discs. The game logs showed that the right songs played. Nobody listened to them.

We tested floating blocks, items and text with commands only, without real plugins. We did not use real Microsoft accounts in this round. We did not test a real Bedrock game, ARM servers outside GitHub or Windows on a processor without AVX2.

[More known limits](https://github.com/TrygveDev/refract/blob/v0.5.0/plugin/README.md#what-doesnt-work-yet) · [All changes since 0.4.0](https://github.com/TrygveDev/refract/compare/v0.4.0...v0.5.0) · [Report a problem](https://github.com/TrygveDev/refract/issues)

SHA-256 of `refract.calcite` is `05cec327ee2e33824f970b78fc887c83cbbb3987698fbe93d2597abf61dd3716`.
