# Release news

Use the templates below for the release image and announcement. Replace every placeholder in `<angle brackets>`.
Check each claim against the release notes or [compatibility report](../COMPATIBILITY.md).

## To say in the next one

[Version 0.6.0](releases/0.6.0/github.md) covers changes since [0.5.0](releases/0.5.0/github.md).
Record later changes here when the pull request title alone would miss something important.
Before the next release, move those details into its release files. Remove each line once you have covered it.

- **In online mode, players on 1.19.2 and older can chat while everyone else still signs**, with `unsigned-chat-for-older-versions=true` in `calcite.properties`. Until now secure chat had to be off for everybody.
  *For whoever makes the release:* only say this once Calcite is out with that setting ([Calcite #2710](https://github.com/ellipog/calcite/pull/2710)), and name the version.
  Then turn the two ways around in "Chat on a server in online mode" in `plugin/README.md` and in the log (`plugin/unsigned.calx`): `enforce-secure-profile=false` comes first there as long as no released Calcite has the setting.
- Once Calcite ships [a longer wait for packs](https://github.com/ellipog/calcite/pull/2715), name the version and setting. On a slow connection the server can still time out while the game loads its pack.

- Once a released Calcite has [plugin API 1.181](https://github.com/ellipog/calcite/pull/2712), name the version. The speedup in a village with 50 players in the 0.6.0 notes took a development build. Older builds still send one packet at a time.

### Out with 0.6.0, but not in its texts

- On 1.13 to 1.13.2 with the pack, you can hit the upper half of a thick bamboo stem below the leaves.
- Up to 1.12.2, a fish that a plugin shows looks like a fish. It used to look like a silverfish.
- Lodestone compasses keep their shine, even when the lodestone is gone. So do debug sticks through 1.12.2 and end crystals on 1.8.
- On 1.19.4 to 1.20.2 with the pack, an oxidized copper door opens right at your click, and the block in your hand isn't put down for a moment. It sounds of wood when you hit it, like the other copper doors, and no longer of iron.
- On 1.17 to 1.20.4 with the pack, wind charges no longer glow purple.
- On 1.9 to 1.12.2 with the pack you can see a vine that a plugin puts down without setting any sides. On 1.13 to 1.16.5 you can cut it.
- On 1.9 to 1.13.2 with the pack, a brush and a warped fungus on a stick show how many uses they have left to within one pixel on the bar.
- On 1.17 to 1.21.8 with the pack, the middle of a tall icicle is as thick to aim at and bump into as it looks, and fewer clicks go past the thin piece next to its tip.
- On 1.9 to 1.13.2 with the pack, the durability bar of copper and netherite armor is now within one pixel of the right length.
- On 1.13 to 1.13.2 with the pack, you can aim at the ceiling of a vine on all four walls and reach under a straight chorus branch.
- On 1.13 to 1.13.2 with the pack, you can see whether a lectern has a book on it.
- **On 1.8 to 1.12.2, cod, salmon and tropical fish are silent while they swim, as they are today.** You used to hear a silverfish. On 1.8 a snow golem no longer sounds like steps in the snow while it stands still.
- **On 1.14 to 1.16.5, only one spyglass and one bucket of powder snow go in a slot, with the pack**, as it should be. They seemed to stack until the server took them apart again.
- **On 1.14 to 1.15.2, wolf armor shows how worn it is, with the pack.** The bar hides while you ride.
- **In a data pack's or a plugin's world where time stands still, it is as light as on 26.4, up to 1.21.10.** It was midnight on 1.16 to 1.21.10, and day and night came and went on 1.15.2 and older.
- **On 1.8 you can stay on top of a shulker.** After at most ten seconds you used to sink into it and be put back again and again, until it moved.
- **On 1.15 to 1.18.2, pale moss blocks take a moment to dig with the pack**, instead of breaking in one click.
- **On 1.8 to 1.16.5, taking wax off copper with an axe sounds and looks like that.** It used to be the same as scraping, except on copper that had turned all green.
- **On 1.9 to 26.2, a block your game doesnt know is heard and moves your arm even when your machine or line stutters in the middle of the click.** That was seldom, and only with something in the other hand. The block was put down all the same.

### Out with 0.5.0, but not in its texts

Players and owners have these already. Use a line when it fits, such as in an answer to somebody or beside a related change.

- **On 1.8, the pack warning now tells you to create the folder first.** On 1.19.2 and older, the chat warning tells you which version to use when the server requires signed chat.
- **If a pack download stops, you get one more chance to download it.** Previously you saw stand-ins until you rejoined, and on 1.9 to 1.20.2 you had no newer sounds either. Minecraft 1.21.3 sometimes drops a download on its own.
- **On 1.13 to 1.16.5, an interrupted download no longer covers the screen** when the server has its own pack. Previously, “Downloading file” stayed on screen until you rejoined. On 1.17 to 1.20.2, the game sometimes asked to continue without a pack you already had. That question now closes on its own.
- **On stable Calcite 1.0, newer light sources give the right amount of light on 1.14 to 1.20.2.** Examples include candles, glow berries and an old copper bulb. Previously they looked as bright as a torch or stayed dark until you returned.
- **On 1.9 to 1.21.8, mannequin names and the line beneath them sit where they do in the newest game.** The line used to be missing through 1.19.3. On 1.8 to 1.21.8, a name set to appear only when you aim at the mannequin now follows that rule.
- **On 1.14 to 1.20.4, the item above an ominous trial spawner grows, spins, shines and draws in sparks before it falls**, as on 26.4. Up to 1.19.3 that takes the pack. It used to hang still and go dark at night.
- **On 1.8 to 1.10.2, floating text and blocks from plugins no longer flash in flames as they appear.**
- **On 1.14 to 1.19.3, items that a plugin or a map puts up as displays hold still**, and from 1.16.2 on they are turned as they are on 26.4. They used to spin and bob like dropped items. Displays that are set to shine do so in the dark from 1.9 on, text too.
- **On 1.9 to 1.19.3, an item or a block that a plugin puts over a player or a mob holds still, and is turned as it is on 26.4.** It used to be a small one that spins. Up to 1.13.2, items that always face you still do.
- **On 1.9 to 1.13.2, familiar blocks no longer flash as different blocks when the pack loads during play.** The first players to join after a server started could briefly see an oak door as a warped door.
- **On 1.9 to 1.12.2, nine newer plants and eight full blocks keep their textures at any distance with the pack**, such as berry bushes, warped roots, cut copper and resin bricks.
- **On 1.9 to 1.12.2, the pack makes newer plants such as torchflowers and pitcher plants brighter.** Their brightness is closer to how they look in the ground. Amethyst is brighter through 1.16.5. Potted plants are a little brighter on 1.15 to 1.16.5, though light or vivid colors there can still be up to a quarter darker than on 26.4.1.
- **On 1.17 to 1.19.3, newer plants, crystals, lanterns and icicles are as bright with the pack as on 26.4.1.** They used to be up to a quarter darker, and crystals on a wall darker still. Spectators there now see newer blocks too, where they used to see similar older ones.
- **On 1.13 to 1.19.3, newer plants, crystals and lantern rings look equally bright from both sides with the pack.** One of the two planes used to be a third darker.
- **On 1.9 to 1.12.2, dripstone, sulfur spikes, soul fire, conduits and every newer button have their own shape with the pack.** You used to see walls, ordinary fire, beacons and buttons that lay the other way.
- **On 1.13 to 1.13.2, dripstone and sulfur spikes have their own shape with the pack**, and on 1.14 to 1.16.5 those that stand in water do too. You used to see walls. On 1.9 to 1.13.2, grindstones have theirs, where you used to see anvils.
- **On 1.13 to 1.15.2, the pack shows weeping and twisting vines with their own textures.** You can also climb cave vines. On 1.14 to 1.16.5, dry dripstone and sulfur spikes have their own shape where you used to see walls. Sulfur spikes also have their own shape on 1.17 to 1.18.2.
- **On 1.9 to 1.16.5, the pack shows light blocks while you hold one in creative**, each with how bright it is. Previously there was nothing to see.
- **On 1.9 to 1.13.2, the 16 newer explorer maps have their own picture with the pack**, so you can tell them apart in a chest. In your hand and in a frame you still see what is drawn on them.
- **On 1.9 to 1.11.2, beds have their own color in your inventory with the pack**, and in chests, in frames and on the ground. They all used to look red. The one in your hand still does. Iron nuggets have their own look on 1.11 too.
- **On 1.19.4 to 1.20.2, the pack shows copper bulbs and exposed copper bulbs both lit and unlit.** You used to see redstone lamps.
- **On 1.9 to 1.19.3, a block inside a sulfur cube faces backward** and stays in the center when the cube falls over.
- **On 1.17 to 1.19.3, worn copper armor looks like copper with the pack.** Previously you saw leather dyed to match. Your own copper boots still look like iron.
- **On 1.19.4 to 1.21.8, the pack shows falling icicles and sulfur spikes with their own shapes.** For sulfur spikes this also applies through 26.1.2. Both used to look like dripstone as they fell.
- **With the pack, hanging signs show the right wood for pale oak and poplar on 1.19.4 and cherry on 1.19.3.** Signs hanging on walls keep their text visible from ten blocks away.
- **On 1.19.3 and 1.19.4, the pack shows full lines on hanging signs.** The game used to leave out the last word of a nearly full line.
- **On 1.16 to 1.20.4, wolf armor shows how worn it is, with the pack.** The bar hides while you ride.
- **On 1.16 to 1.16.5, dripstone, sulfur spikes, icicles, spore blossoms and hanging roots are there as soon as you place them, with the pack.** They used to appear after the server responded, and a torch in your off hand swung first.
- **On 1.19.3 to 1.20.2, an oxidized copper trapdoor opens as soon as you click it, with the pack.**
- **On 1.19.4 to 1.21.5, a copper golem statue shows cracks as you mine it, with the pack.**
- **You hear a sulfur cube leave its bucket on 1.8 to 26.1.2.** With the pack from 1.9 the bucket no longer takes up water when you click it. On 1.21.2 to 26.1.2 this works without the pack too. On 1.14 to 1.20.4 with the pack only one goes in a slot, as it should.
- **On 1.13 to 26.2, you lie the right way in a straw bed with the pack.** You used to lie across it with your head on the ground, and always looked south. While somebody sleeps in one, the half under their head is a yellow bed.
- **On 1.20.3 to 26.2, a click on a straw bed no longer opens and shuts a trapdoor for a moment with the pack.** You also break the bed as fast as you should.
- **You hear and see it when you break a dried ghast through 1.21.5, resin through 1.21.3, a decorated pot through 1.19.3 or an azalea through 1.16.5.** They used to vanish without a sound or a crumb. A pot you break by hand no longer sounds like one a tool smashes.
- **On 1.19.4 to 1.21.3, pale moss and resin show every side they cover with the pack**, once you are within 16 blocks. You used to see only one or two. Flat pale moss also has the right outline through 1.21.1. There, pale moss with one low side carries you and takes a moment to dig, instead of breaking in one click.
- **On 1.14 to 1.18.2, your arm goes up as you blow a goat horn, with the pack**, for as long as you hold the button. The slot shows how long the horn has to rest. Through 1.16.5 you hold up a bundle while you empty it too. You used to stand there as if nothing happened. A shield in your other hand still comes first.
- **On 1.9 to 1.19.3, all squids swim in strokes with the pack.** Young squid have their own shape through 1.21.11.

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
