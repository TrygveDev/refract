# Release news

Text and picture for announcing a version. Replace everything in `<angle brackets>`, and take each
claim from the release notes or [COMPATIBILITY.md](../COMPATIBILITY.md).

## To say in the next one

What isn't clear from the titles of the pull requests. Take a line away once it has been said.

- Players on 1.8 see how long their weapon still loads after a blow: a thin line under the crosshair. The server always held them to it, but their game didn't say so, and quick clicking did a
  fifth of the harm. `attack_cooldown_1_8 = false` turns it off.
- Titles keep showing on 1.8 to 1.16.5 after a server has cleared one. Those games then showed none any more until the server sent times again, and the old subtitle came back below the
  next title.
- With the pack, players on 1.9 to 1.19.3 now see copper golems, bogged, armadillos, creakings, breezes, sulfur cubes, nautiluses and the cows, pigs and chickens of cold and warm places as they really
  look, as players from 1.19.4 on do. Up to 16 at a time; `newer_mobs` changes it (#624).
- The first newer mob in a while is itself from the start on 1.9 to 1.19.3 with the pack. Its stand-in could show for up to 0.15 seconds.
- Newer mobs that float or turn their head do so evenly on 1.9 to 1.21.1 while the player stands still. They stopped for up to 0.7 seconds now and then (#743).
- And 37 more that only these games lack: piglins, hoglins, pillagers, ravagers, drowned, phantoms, foxes, bees, pandas, dolphins, turtles, fish, axolotls, goats, frogs, allays, wardens and others (#637).
  Piglins, pillagers and allays have what they hold in their hands, and aim, strike and look at gold as on 26.4.1 (#705).
- With the pack, players on 1.9 to 1.21.8 see what a copper golem carries, held before it in both hands. It seemed to walk between the chests with nothing (#731).
  On 1.9 to 1.13.2 they see what a fox has in its mouth too.
- On 1.16.5 and older, amethyst, lanterns up to 1.13.2, lightning rods and other small blocks no longer break at one click. The player holds the button for as long as on 26.4.1, and sees the
  cracks (#627).
- On 1.8 to 1.13.2, newer blocks that shine light the room when they are put down or change, as on 26.4.1: glow berries, campfires and glow lichen. They stayed dark until the player came back (#764).
- On 1.14 to 1.16.5 too, and a candle is no longer as bright as a torch there and a lightning rod gives no light. On 1.17 to 1.20.2 copper bulbs, trial spawners and vaults shine when they change. That takes a newer Calcite
  than 1.0 (#647).
- From 1.9 to 1.12.2 with the pack, a click on kelp, seagrass or a sea pickle picks it. It went through them to the ground behind (#668).
- A rocket carries who glides on 1.9 to 1.11 too. It did nothing for them, as only 1.11.1 and newer work that out by themselves (#693).
- A shulker is solid on 1.8 too. The player walked into it and couldn't stand on one, and the server put them back three or four times a second (#726).
- Who walks into a small block their game lacks under a low ceiling, such as a lantern on 1.13.2 or a candle on 1.16.5, gets past it on a slow line too. At 200 ms the server put them back two or three times a second (#827).
- An elevator of bubbles carries the player on 1.8 to 1.12.2, up over soul sand and down over magma, as fast and as high as on 26.4.1. For those games it was still water (#698).
- Who gets off a happy ghast stands on its back on 1.8 to 1.21.5, and can walk and jump there. They sank into it, and the server pulled them back up three or four times a second (#719).
- Slow Falling works on 1.8 to 1.12.2, and Levitation on 1.8: the player floats down as slowly and as far as on 26.4.1, and a shulker lifts them. Those games lack the effects, and they did nothing for them (#706, #712).
- Elytra carry players on 1.8. Two quick presses of the jump key in the air open them, and they glide, dive, climb and use rockets as on 26.4.1, only a turn comes a little later. They fell like a stone and died (#732).
- A chest full of written books takes a third of the time or less on every older version. On a slow server it could take so long that Calcite ended the player's connection (#640).
- With the pack, sorting a chest on a slow line works on 1.9 to 1.13.2 with newer items too. A stack of raw iron or deepslate was back in its old place for up to a second after quick clicks.
- A loom makes the pattern that was clicked on 1.14 to 1.18.2. It made the next one in the list (#718).
- A chest and an inventory full of enchanted gear take less than half the time on every older version (#644).
- The statistics screen of somebody who has played for a long time takes a seventh of the time on 1.8.9, and many blocks that change at once less than half (#646).
- In adventure mode a tool breaks what it may, and a block goes where it may, on every version. Up to 1.20.4 a player could break or place nothing at all with a `can_break` or `can_place_on`
  that names blocks, and with the pack no newer block on any version. The tooltip names the right blocks (#721, and for a tag of blocks #787).
- A chest and an inventory full of full shulker boxes take about a third less time on every older version, and on 1.10.2 and older a chest of anything does too (#654).
- Signs have their colors on older games: a line in a color of its own was black up to 1.15.2, and every dyed sign up to 1.13.2. They get the nearest color those games have, and of a dye the dark one, since bright text can hardly be read on their signs (#747).
- A chunk with many signs takes about half the time on every older version, and one with many heads a third less on 1.8.9 (#663).
- With `whole_height = true` or `true_heights = true`, players on 1.16.5 and older with the pack have their clouds again. The server makes those packs once more at its first start, and players download them
  again (#672).
- With `whole_height = true`, players on 1.13.2 see the land within a second or two after a high fall. On a slow computer and a slow line it could be missing, or too low, for 4 seconds and more (#781).
- With the pack, a spear in somebody's hand is as long and thin on 1.9 to 1.21.3 as it is on 26.4.1, and is held upright up to 1.21.10. It was a small flat picture, or lay across the player. From 1.21.4 on it points forward when they charge (#749).
- With the pack, players on 1.21.4 to 1.21.10 see their own spear point forward while they charge. It stayed upright, and only other people's moved (#784).
- With the pack, copper armor with a trim is copper armor with that trim on it, on 1.20 to 1.21.1. It was dyed leather armor, and the player's own boots were iron ones (#782).
- With the pack, players on 1.9 to 1.21.3 see a spear being charged, their own and other people's: it points forward, and somebody else's arm goes up. It stayed upright. A spear in a frame or on the ground also has the right light up to 1.20.4 (#794).
- With the pack, 1.19.4 shows copper armor as itself, with its trim, and the patterns that came later, such as Silence and Bolt. It was dyed leather armor, and the newer patterns weren't there. Copper armor in a slot has its trim on it from 1.19.4 to 1.21.3 (#801).
- A chest and an inventory of blocks, food and other plain things take a quarter of the time on 1.12.2 and older (#670).
- A chest of full written books takes about half the time on every older version (#673).
- A chest and an inventory of enchanted gear take about a fifth less time on 1.15.2 and older (#676).
- On a server with a data pack of many biomes, the longest call of a join takes a little over half as long, on every older version (#680).
- A wall of chests is there in full on 1.8 to 1.12.2. Those games showed only its first chest, so most of a storage room was invisible (#650).
- Without the pack, what hurts no longer looks harmless on older games. A cauldron of lava looked like one of water, powder snow like firm snow, and up to 1.9.4 magma like netherrack. They are a burning furnace, white glass
  and a lit lamp now, and a sculk shrieker is a pale slab one sees in the dark (#748).
- Without the pack, red, orange and yellow poplars and cherry trees have their color on every version that lacks them, as wool. They were green (#748).
- On 1.12.2 and older a comparator that is on looks like one. It was dark and pointed the wrong way. And levers on a floor or a ceiling lie as they were set, not crosswise (#736).
- `/fillbiome` changes the colors on 1.19.4 to 1.21.4 too. It threw players on 1.21.4 out of the game, and did nothing on the others (#785).
- Mobs that stand still, item frames, paintings and armor stands stay in sight on 1.8 to 1.12.2 when a player takes the pack in the world. They were gone until they moved or the player
  came back, and nearly every player of 1.8 takes it there the first time (#662).
- Who rides a nautilus on 1.20.5 to 1.21.10 opens its window with the inventory key, sees its hearts and the bar, dashes with the jump key and sits as high as on 26.4.1. The keys did nothing for it (#793).
- With the pack, cushions look like cushions on 1.9 to 26.2, in all 16 colors and for who sits on them too. They were carpets (#792). From 1.14 on they also stack to 16 and go down without a carpet flashing up first.
- A creative player's saved hotbar from a visit with the pack still has its newer items in a visit without it, on every version. They came back as their stand-ins.
- Endermen, shulkers, dragon eggs and who eats a chorus fruit leave their line of purple sparks on 1.8 to 26.2 again. The newest server leaves that to the game, and an older one drew nothing (#786).
- A cushion on a fence throws no shadow on the ground any more on 1.8 to 1.19.3, as on 26.4.1.
- Cushions are as high as they are on 26.4.1 for players on 1.9 to 1.19.3, with or without the pack. They were flat as a carpet. And from 1.20.2 to 1.21.1 players sit on top of it, not a quarter of a block too low (#694).
- From 1.13 on, a command that names a newer item, block or mob is no longer red while it is typed, and its name completes. The command always worked, it only looked wrong (#674).
- A wandering trader wears purple up to 1.13.2 without the pack, and on 1.8 with it too. They looked like any farmer of a village (#840).
- Wind charges are white and don't burn on 1.8 either. They were small fireballs with flames and smoke. And a shulker's bullet flies straight there, where it sank between two moves (#822).
- Campfires, glow berries and glow lichen keep their light on 1.8 when a player is beside them. They went dark after a minute or two and stayed so until the player came back (#837).
- With the pack, players on 1.8 see dirt paths and campfires as what they are. They were farmland and a wooden slab (#824).
- With the pack, players on 1.8 see lanterns. They were torches. All ten kinds are the iron one there, and the minecart with a command block looks like a plain minecart (#833).
- With the pack, a block goes down at once on 1.8 on and beside the newer whole blocks. It came only when the server had answered, so who built along such a wall on a slow line had to wait for each (#824).
- With the pack, bushes, saplings, flowers and other small plants are as light and as fine on 1.9 to 1.12.2 as on 26.4.1. They were darker and fuller (#824).
- On a server where the dead come back at once (`immediate_respawn`), so do players on 1.8 to 1.14.4. They had to click the button on the death screen each time (#687).
- An item frame, painting, end crystal, dropped item or arrow that a command or a plugin moves by a few blocks is where it belongs for players on 1.8 to 1.21.1. It went twice as far there, so it was
  seen and clicked in the wrong place (#699).
- Newer mobs in sight look like themselves as soon as a pack comes in the world, on 1.9 to 26.3. For who joined while the server made its packs for the first time, those that were there already
  stayed the closest old ones until the player came back (#692).
- The line over the hotbar has its colors on 1.8 to 1.10.2: health bars, mana and what else plugins write there was all white. Up to 1.15.2 that was so for the lines a plugin sends as a chat
  message (#688).
- Books and dialogs have all their colors on 1.8 to 1.15.2. What a server writes in a color of its own (`#ff8800`) was black there, and now has the nearest of the sixteen those games know. And a link in
  a book says again what it does when it is pointed at (#747).
- A page of a book ends its lines between words on 1.8 to 1.15.2, also where a word in another color begins. Those games cut it in two there, in books of plugins and in the questions a server asks
  ("B" and "ring a boat") (#747).
- Particles a game lacks look like what they are. Lava, honey and the tears of crying obsidian dripped as water, souls were letters from an enchanting table, sculk was the sweep of a sword and cherry
  leaves were gray, and some, such as the dust of a pot, didn't come at all. And a cloud of colored dust, which many plugins use, is a cloud on 1.8 to 1.12.2 and no longer a single speck (#747).
- Newer potions say what they are. Up to 1.20.4 wind charging, weaving, oozing and infestation were an "Uncraftable Potion" with "No Effects" in a pink bottle, on 1.8 a bottle of water. Now they have
  their name, their color, what they do and for how long. So do the turtle master and slow falling up to 1.12.2, freezing up to 26.3, and an ominous bottle says its omen. A potion that a plugin puts
  together itself has the color of what is in it, where it was pink up to 1.20.4 (#703).
- A shulker box says what is in it on 1.8 to 1.10.2, and a bundle on 1.8 to 1.16.5: the first five stacks and how many more. They were clay and a saddle with a name before, and the
  player had to put a box down to see which one it is (#747).
- Without the pack, a warden is now an enderman up to 1.18.2 and no longer an iron golem, a phantom is a vex on 1.11 to 1.12.2 and no longer a bat, and a copper golem is a villager's child up to 1.20.4 and no
  longer a vex. So an enemy looks like one, and a friend too. With the pack, a breeze no longer smokes black up to 1.20.2 (#661).
- Menus of plugins are clean up to 1.21.4. A sword that is a button said how much damage it does although the plugin hides that, a disc what is on it, and up to 1.20.4 a pane that only
  fills a place said "Gray Stained Glass Pane" (#709).
- No more pig in flames where a vault or a trial spawner is, on 1.8 to 1.20.4. A trial spawner shows its own mob while it waits for players and while it fights them, a vault what it can give while the player is near, and both are
  empty otherwise. And a spawner has its mob in it where the cage was empty: zombified piglins up to 1.15.2, iron golems and snow golems up to 1.12.2, and every newer mob as what it is shown as (#747).
- On 1.13 to 1.16.5, Tab fills in `~ ~ ~` for a place in a command, where the player stands. It was the block they looked at, but 64 blocks too high, and nothing said so (#772).
- A copper pickaxe digs gold, redstone, diamond and emerald ore as slowly as on 26.4.1 up to 1.21.8. It was through four times too soon there, and the ore came back (#760).
- Items say more of what they say on 26.4.1: the title, painter and size of a painting up to 1.21.4, the bees and honey in a hive up to 1.21.1, what the netherite template is for up to 1.19.3, and the song
  of a data pack's disc up to 1.20.6. And a potion that somebody shows in the chat has its name, where all were just "Potion" up to 1.20.4 (#779).
- With the pack, campfires smoke on 1.9 to 1.13.2, and high up over a bale of hay (#790). And pandas are brown or weak there, and foxes sleep with their eyes closed (#788).
- With the pack, ice crystals, golden dandelions and newer plants in a pot are as bright as on 26.4.1 from 1.19.4 on, and so are the torches and chains of copper up to 1.21.8. They were gray, and a crystal on a wall half black.
- More blocks are said to act as on 26.4.1 than before, by 0.1 to 0.8 points, and by 2 to 3.3 on 1.9 to 1.12.2 (1.12.2: 952, now 995). That is only **counted more exactly**, and nothing new in play:
  less than a pixel is no other shape, and a click on what a game shows nothing for is no click (#627). What is new in play is 0.6 to 0.7 points from 1.9 to 1.16.5, the blocks that no longer break
  at one click.
- 1.8 has two rows in the tables and in the picture: as it is for everybody who joins, and with the pack turned on. That is only **counted another way**, and nothing new in play: sounds
  on 1.8 stood at 95 %, which is with the pack, beside blocks, items and mobs without it. Without the pack they are at 22 %.

## Picture

```sh
cd tools/brand && npm ci && node build.js --release <version>
```

This writes `assets/brand/release.png`, 1280 × 640. The Calcite version on it comes from
`tools/brand/pictures.js`.

## GitHub release

```md
![Refract <version> for Calcite <Calcite version>](https://raw.githubusercontent.com/TrygveDev/refract/v<version>/assets/brand/release.png)

<One sentence: what a server owner gets from this version.>

### New

- <What changed for players or server owners, not how.>

### Fixed

- <Client version and what went wrong>: <what happens now>.

### Update

Stop Calcite, replace `refract.calcite` in `plugins/` and restart. <Anything that must change in the settings.>

### Known limits

<What still differs on older clients, with a link to the limits.>
```

## Discord

Attach `release.png`.

```md
**Refract <version>**
<One sentence: the most useful change.>

- <Change>
- <Change>

Works with Calcite <Calcite version>. Download: <release link>
Found a glitch? <issues link>
```
