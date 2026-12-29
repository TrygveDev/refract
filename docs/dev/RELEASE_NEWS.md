# Release news

Use the templates below for the release image and announcement. Replace every placeholder in `<angle brackets>`.
Check each claim against the release notes or [compatibility report](../COMPATIBILITY.md).

## To say in the next one

[Version 0.4.0](releases/0.4.0/github.md) includes everything on `main` through `a924ad779`.
Record later changes here when the pull request title alone would miss something important.
Before the next release, move those details into its release files. Remove each line once you have covered it.

- **Refract takes less of your server's time.** Each packet takes 14 to 28% less on Linux and 4 to 20% less on Windows. The file is about 4 MB larger.
- **On 1.8, the pack warning now tells you to create the folder first.** On 1.19.2 and older, the chat warning tells you which version to use when the server requires signed chat.
- **You can put a newer Refract in place and type `restart` or `plugin reload refract` with the server running.** Refract used what the older version had left in memory. Players could be disconnected, or miss the newer textures until they rejoined. Now each version starts clean, also when you come from 0.3.0 or 0.4.0. Players who stay get the new textures as soon as they are ready, and on 1.8 to 1.13.2 the next time they join.
- **On 1.19.4 to 1.21.11, boats of newer wood no longer cost a player with the pack their connection.** It could happen in 0.4.0 near poplar boats, and through 1.21.1 near pale oak boats too, when newer young animals had been in sight. A part of such an animal could also be missing.
  **If you run a server on 0.4.0 and can't update yet:** `newer_mobs = 0` avoids it. Newer mobs and boats then look like the closest old ones, and blocks and items stay as they are.
- **On 1.8 to 1.13.2, nobody is given another resource pack in the middle of play.** The game could freeze when it had one on already. We saw that after an update, and the first player of a version on a server with a pack of its own ran the same risk. They now get the new pack the next time they join.
- **If a pack download stops, you get one more chance to download it.** Previously you saw stand-ins until you rejoined. Minecraft 1.21.3 sometimes drops a download on its own.
- **On 1.13 to 1.16.5, an interrupted download no longer covers the screen** when the server has its own pack. Previously, “Downloading file” stayed on screen until you rejoined. On 1.17 to 1.20.2, the game sometimes asked to continue without a pack you already had. That question now closes on its own.
- **On 1.9 to 1.20.2, the pack with newer sounds also retries if the download stops early.** Previously you heard the newer sounds only after you rejoined.
- **On 1.20.3 and newer, one interrupted download no longer costs you the other packs.** Since 0.3.0, you lost the newer textures until you rejoined when only the newer sounds stopped. If the textures failed twice, you lost the server's own pack too. Now what you lack comes back about a second later, with one loading screen.
- **On 1.13 to 1.19.3, newer blocks keep their own look up to 64 blocks away with the pack**, twice as far as before. The game still shows at most 512 of them this way, nearest first.
- **On 1.20.1 and older, a slow pack download no longer disconnects you with "Timed out" as you enter the world.** On servers with their own pack, this could happen if you took more than 15 seconds to accept and load it. It was more common on slow connections.
- **The pack loads faster on 1.9 to 1.12.2.** On Intel processors, the game pauses for 2.7 to 3 seconds, down from 5 to 5.5 seconds. On AMD the pause is up to a tenth shorter. In 0.3.0 it was 2 seconds. Loading is nearly a tenth faster on 1.13.2 too.
- **On 1.9 to 1.12.2, all newer leaves and most newer doors and gates keep their textures at any distance with the pack.** Cherry trees used to look like pink wool from 32 blocks away. The same fix covers nine plants, including berry bushes and warped roots, and eight full blocks, including cut copper and resin bricks.
- **On 1.14 to 1.20.4, the item above an ominous trial spawner grows, spins, shines and draws in sparks before it falls**, as on 26.4. Up to 1.19.3 that takes the pack. It used to hang still and go dark at night.
- **On 1.20.3 to 1.21.5, every music disc plays its own song with the pack from your second visit.** Two to six of the newest, such as Flurry and Bounce, used to play an old one. You do not wait for them. Half a minute after you join, your game downloads them while you play, 4 to 11 MB, once.
  **If you run a server:** it sends that much more to each player on these versions, once, to one player at a time and not while someone is joining. The packs take about 40 MB more on its disk.
  It remembers who has the discs in `plugins/refract/discs`, with one small empty file per player. This needs the new capability `data_folder`. If you wrote your own `capabilities.toml`, add it there. Without it, those discs keep playing older tracks and nothing else changes.
- **On 1.9 to 1.12.2, the pack shows a three-dimensional trident in your hand.** Other players can see you aim. Previously the trident was a flat picture that stayed in one position until you threw it.
- **On 1.9 to 1.12.2, the pack makes newer plants such as torchflowers and pitcher plants brighter.** Their brightness is closer to how they look in the ground. Amethyst is brighter through 1.16.5. Potted plants are a little brighter on 1.15 to 1.16.5, though light or vivid colors there can still be up to a quarter darker than on 26.4.1.
- **On 1.17 to 1.19.3, newer plants, crystals, lanterns and icicles are as bright with the pack as on 26.4.1.** They used to be up to a quarter darker, and crystals on a wall darker still. Spectators there now see newer blocks too, where they used to see similar older ones.
- **On 1.9 to 1.16.5, the pack shows lit candles in the right number and color.** Each wick has a flame. The light matches 26.4.1. Previously you saw torches.
- **On 1.9 to 1.12.2, chains, icicles, dripstone, sulfur spikes, soul fire, conduits and every newer button have their own shape with the pack.** You used to see iron bars, walls, ordinary fire, beacons and buttons that lay the other way.
- **On 1.13 to 1.16.1, chains look like chains with the pack**, copper ones and horizontal ones too. Previously you saw iron bars up to 1.15.2. On 1.16 and 1.16.1 every chain was an iron one that hung.
- **On 1.14 to 1.16.5, icicles have their own shape with the pack.** So do dripstone and sulfur spikes that stand in water. You used to see walls.
- **On 1.9 to 1.16.5, the pack shows light blocks while you hold one in creative**, each with how bright it is. Previously there was nothing to see.
- **On 1.13 to 1.13.2, icicles, dripstone and sulfur spikes have their own shape with the pack.** You used to see cobblestone walls. On 1.9 to 1.13.2, grindstones do too, where you used to see anvils.
- **On 1.12.2 and older, you can see the bubbles in bubble columns**, so you can tell a water elevator from still water. It works without the pack.
- **On 1.9 to 1.13.2, the 16 newer explorer maps have their own picture with the pack**, so you can tell them apart in a chest. In your hand and in a frame you still see what is drawn on them.
- **On 1.9 to 1.11.2, beds have their own color in your inventory with the pack**, and in chests, in frames and on the ground. They all used to look red. The one in your hand still does. Iron nuggets have their own look on 1.11 too.
- **On 1.13 to 1.15.2, the pack shows weeping and twisting vines with their own textures.** You can also climb cave vines. On 1.14 to 1.16.5, dry dripstone and sulfur spikes have their own shape where you used to see walls. Sulfur spikes also have their own shape on 1.17 to 1.18.2.
- **On 1.13 to 1.19.3, newer plants, crystals and lantern rings look equally bright from both sides with the pack.** One of the two planes used to be a third darker.
- **On stable Calcite 1.0, newer light sources give the right amount of light on 1.14 to 1.20.2.** Examples include candles, glow berries and an old copper bulb. Previously they looked as bright as a torch or stayed dark until you returned.
- **On 1.9 to 1.21.8, mannequin names and the line beneath them sit where they do in the newest game.** The line used to be missing through 1.19.3. On 1.8 to 1.21.8, a name set to appear only when you aim at the mannequin now follows that rule.
- **On 1.9 to 1.19.3, a click area from a plugin works while it rides a mob or a player.** Nothing happened when you clicked one there. Texts and items stacked on something a mob carries now move with it. They used to hang in the air.
- **On 1.8 to 1.21.8, mannequins wear the skin of the player they are named after.** If the server has only a name or UUID, Refract requests the skin from Mojang as a newer game would.
- **On 1.19.4 to 1.20.2, the pack shows copper bulbs and exposed copper bulbs both lit and unlit.** You used to see redstone lamps.
- **On 1.9 to 1.19.3, a block inside a sulfur cube faces backward** and stays in the center when the cube falls over.
- **On 1.9 to 1.13.2, familiar blocks no longer flash as different blocks when the pack loads during play.** The first players to join after a server started could briefly see an oak door as a warped door.
- **On 1.19 to 1.21.4, the outline of carrots, potatoes and nether wart matches their growth with the pack.** It used to sit up to three pixels too low, so a click near the top could miss. Through 1.21.1, pale moss blocks now take a moment to dig instead of breaking in one click.
- **On 1.9 to 1.19.2, the pack includes every newer sound except music discs and a few long tracks.** Plugins and commands can now play the ones that were missing, such as the hum of a trial spawner. The download grows by up to 3 MB, once.
- **On 1.20.2 and older, your server's own pack can be up to 13 MB if every version is to hear the newer sounds.** It was 14 MB. If yours is larger, the server log says which versions go without and what you can do.
- **On 1.17 to 1.19.3, worn copper armor looks like copper with the pack.** Previously you saw leather dyed to match. Your own copper boots still look like iron.
- **On 1.17 to 1.21.8, icicles have their own shape.** You used to see dripstone.
- **On 1.19.4 to 1.21.8, the pack shows falling icicles and sulfur spikes with their own shapes.** For sulfur spikes this also applies through 26.1.2. Both used to look like dripstone as they fell.
- **On 1.19 to 1.20.2, shelves stay in place when you click them with the pack on.** Most used to flip flat at the base for a moment. Through 1.21.8, shelves also show cracks as you mine them.
- **On 1.14 to 1.20.4, the pack shows wind charges from players and breezes with the wind swirling inside.** They fly as expected and are as easy to hit back as on 26.4. Through 1.20.2 you used to see shulker bullets.
- **On 1.14 to 1.19.3, items that a plugin or a map puts up as displays hold still**, and from 1.16.2 on they are turned as they are on 26.4. They used to spin and bob like dropped items. Furniture and other 3D models from your server's own pack do too, at a little over half their size. Flat pictures from that pack hang up to half a block too high, and some show their back. Displays that are set to shine do so in the dark from 1.9 on, text too.
- **On 1.9 to 1.19.3, text that a plugin puts over a player or a mob is above their head, with all its lines.** It used to be one line inside the head.
- **On 1.9 to 1.19.3, an item or a block that a plugin puts over a player or a mob holds still, and is turned as it is on 26.4.** It used to be a small one that spins. Up to 1.13.2, items that always face you still do.
- **On 1.9 to 1.19.3, blocks, items and text that plugins and commands put up now slide and turn smoothly.** They used to jump to where they end up. The new setting `smooth_displays` limits how many of them do so at once for each player: the nearest 64 by default. On 1.9 to 1.12.2 this can cost your server time when many of them move at once. With 200 moving and 20 players watching, the slowest ticks took 54 ms on 1.9.4 and 32 ms on 1.12.2, and a server has 50 ms for each. If yours lags, set `smooth_displays = 0`, and they jump as they used to.
- **On 1.8 to 1.10.2, floating text and blocks from plugins no longer flash in flames as they appear.**
- **On 1.9 to 1.19.3, floating text of several lines now has one box behind it, as wide as the longest line.** Lines that start on the left or end on the right do so there too. Each line used to be in the middle with a box of its own.
- **On 1.9 to 1.19.3, blocks and items that plugins and commands put up now have their glowing outline**, in the nearest of 16 colors.
- **On 1.19.3 and older, blocks, items and text that plugins and commands put up now disappear at the distance the plugin sets**, as on 26.4. They used to show from as far away as the game had them. So if one is gone from afar, nothing is broken: you see it from 64 blocks away unless its `view_range` says otherwise. At 2 that is 128 blocks, and at 0.5 it is 32.
- **Animations from data packs no longer slow the server down as much when players on older versions watch.** With 200 moving blocks and 20 players on 1.16.5 to 1.21.4, the slowest ticks take less than half as long. Everybody on the server used to feel them.
- **With the pack, hanging signs show the right wood for pale oak and poplar on 1.19.4 and cherry on 1.19.3.** Signs hanging on walls keep their text visible from ten blocks away.
- **On 1.19.3 to 26.2, you bump into a shelf mushroom with the pack.** You used to walk right through it. Clicks also hit it more often. Through 1.20.2, an oxidized copper trapdoor now opens as soon as you click it.
- **On 1.19.3 to 26.2, a shelf mushroom is there as soon as you place it, with the pack.** It used to appear after the server responded, and a torch in your off hand swung first.
- **On 1.16 to 1.21.4, cactus flowers, dry grass, firefly bushes and pale hanging moss are there as soon as you place them, with the pack.** So are dripstone, sulfur spikes, icicles, spore blossoms and hanging roots on 1.16 to 1.16.5. They used to appear after the server responded, and a torch in your off hand swung first.
- **On 1.16 to 1.20.4, wolf armor shows how worn it is, with the pack.** The bar hides while you ride.
- **You hear a sulfur cube leave its bucket on 1.8 to 26.1.2.** With the pack your arm moves as you click the ground, and the bucket no longer takes up water it is clicked on. On 1.14 to 1.20.4 only one goes in a slot, as it should.
- **On 1.19.4 to 1.21.5, a dried ghast is the size you see and a copper golem statue shows cracks as you mine it, with the pack.** You used to bump into the air around the ghast.
- **On 1.13 to 26.2, you lie the right way in a straw bed with the pack.** You used to lie across it with your head on the ground, and always looked south. While somebody sleeps in one, the half under their head is a yellow bed.
- **On 1.20.3 to 26.2, a click on a straw bed no longer opens and shuts a trapdoor for a moment with the pack.** You also break the bed as fast as you should.
- **You hear and see it when you break a dried ghast through 1.21.5, resin through 1.21.3, a decorated pot through 1.19.3 or an azalea through 1.16.5.** They used to vanish without a sound or a crumb. A pot you break by hand no longer sounds like one a tool smashes.
- **On 1.13 to 1.17.1, dropped items no longer go out of sight beside a dried ghast or a heavy core, with the pack.** On 1.13 to 1.13.2 that goes for copper golem statues too. Nothing was lost: the items were still there and you could pick them up, but you couldn't see them. 0.3.0 and 0.4.0 have this fault. It never happened without the pack.
- **On 1.19.4 to 1.20.4, you bump into a heavy core where you see it, with the pack.** It used to take up almost a whole block, with an outline to match, and the cracks hung in the air around it as you mined it.
- **On 1.19.4 to 1.21.3, pale moss and resin show every side they cover with the pack**, once you are within 16 blocks. You used to see only one or two. Flat pale moss also has the right outline through 1.21.1. There, pale moss with one low side carries you and takes a moment to dig, instead of breaking in one click.
- **On 1.19.3 and 1.19.4, the pack shows full lines on hanging signs.** The game used to leave out the last word of a nearly full line.
- **The compatibility scores changed.** On 1.14 and newer, 100 % means everything that version can do. We [list what we exclude](../COMPATIBILITY.md#what-isnt-counted), such as the shape of a shelf on 1.21.8 or the collision shape of an ice crystal on 26.3. Use rose from 98 to 100 % on 1.21.2 to 1.21.8, from 97 to 100 % on 1.19.4 to 1.21.1, from 96 to 99 % on 1.17 to 1.19.3 and from 90 to 97 % on 1.14 to 1.16.5. Most of that is the new way of counting, which changes nothing in the game.
- **On 1.9 to 1.19.3, the pack gives happy ghasts and glow squids their own look.** You can see the harness and goggles on a happy ghast. If you sit or stand on one, you see a plain ghast. Glow squids and allays glow in the dark. All squids swim in strokes. Young squid have their own shape through 1.21.11.
- **On 1.9 to 1.21.10, you raise your spear while you ride, with the pack.** Your arm used to hang down through the whole charge. Now it goes up the moment you press the button, as in the newest game, and down when you let go. From 1.21.2 on it also goes up without the pack, as a sword. Nothing changes on foot, because those versions slow you while you hold something up.
- **On 1.13 to 26.2, every block you place makes its sound and moves your arm.** A flower or sapling on pale moss used to appear in silence on 1.13 to 1.21.1, because your game sees wool there and thinks no plant can grow on it.
- **On 1.14 to 1.18.2, your arm goes up as you blow a goat horn, with the pack**, for as long as you hold the button. The slot shows how long the horn has to rest. Through 1.16.5 you hold up a bundle while you empty it too. You used to stand there as if nothing happened. A shield in your other hand still comes first.
- **On 1.8 to 1.13.2, a block you aren't allowed to break comes back at once.** It could stay gone for a second or two when a light near it changed while you dug.

## Picture

```sh
cd tools/brand && npm ci && node build.js --release <version>
```

This writes `assets/brand/release.png`, 1280 × 640. The Calcite version on it comes from
`tools/brand/pictures.js`.

## GitHub release

```md
![Refract <version> for Calcite <Calcite version>](https://raw.githubusercontent.com/TrygveDev/refract/v<version>/assets/brand/release.png)

<In one sentence, tell server owners what changes for them.>

### New

- <Describe what changes for players or server owners.>

### Fixed

- On <client version>, <what went wrong>. <What happens now>.

### Update

Stop Calcite, replace `refract.calcite` in `plugins/` and restart. <List any settings you need to change.>

### Known limits

<Describe what still works differently on older versions and link to the known limits.>
```

## Discord

Attach `release.png`.

```md
**Refract <version>**
<Describe the most useful change in one sentence.>

- <Change>
- <Change>

Works with Calcite <Calcite version>. Download Refract at <release link>
Found a glitch? <issues link>
```
