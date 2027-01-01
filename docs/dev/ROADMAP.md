# Roadmap

## Current target

The next goal is for every block and item from 26.4.1 to look right and work on every version from 1.8 to 26.4.

Each [release](https://github.com/TrygveDev/refract/releases) ships one native plugin, `refract.calcite`, for current Calcite.
See the [install guide](../../plugin/README.md). The build and tests use the host revision in `plugin/get-sdk.sh`.

## Remaining work

Look up the area you are working on. Each entry tells you what players notice, which versions it affects and where to start a fix.

| Evidence | What we know |
|---|---|
| **measured** | We saw it in Mojang's own game or with a bot on Calcite. |
| **read in code** | We found it in our code, the tables or the game's files. We have not tried it in play. |
| **suspected** | Nobody has checked this lead yet. |

Add new findings here. Remove an entry in the pull request that fixes it.
For differences players notice in ordinary play, also update `docs/what-differs.json`.
It supplies the [version table](../COMPATIBILITY.md). See [how the table works](TESTING.md#the-numbers-on-that-page).

For differences we found by comparing screenshots of a whole evening in Mojang's own game, see [Evenings](EVENINGS.md). The worst problems come first.

### Textures

- **With the pack, 1.8 shows 253 of the 948 newer blocks with their own look.** *Measured.* The [block report](../BLOCK_LOOKS.md) lists the rest and explains why.
  - 63 use spare states. 39 more states are spare and wait for a block: 16 of the comparator, 10 of each trapdoor, two of a tripwire and one of vines.
  - 49 already look right. Some, such as banners and heads, use extra block data.
  - 141 full blocks use [armor stands with one picture per side](LEGACY_TEXTURES.md#whole-blocks-on-18) up close. The stands can show full blocks and one lantern.
    Another 77 full blocks still wait, and 213 slabs, stairs and walls. A picture hides inside its item, so nothing one can see through can carry one: no leaves, glass, trapdoors or flat pictures.
    Only two solid items are left that can cover a whole side: the dragon egg and the old wooden slab. That game draws an item in a pack at most four times as large, so a fence, a wall or a button only covers a quarter of one. Anvils and gates have no even side.
    A slab or a stair is made of quarters, so those pictures would do for them. Nobody has tried.
  - A falling block could show any state without an item, but no state is free. Hiding it below or behind a block would also intercept clicks.
    When you aim, 1.8.9 expands each entity's box by 0.1 (`Entity.getCollisionBorderSize`, *read in the 1.8.9 jar*).
    That leaves 0.09 sticking out on the sides and 0.08 on top.
- **On 1.8, every nearby lantern looks like a hanging iron lantern with the pack.** Even a standing lantern has a chain.
  Only one item can carry a picture for a shape other than a full block. Of the 360 lanterns in the game's structures, 308 hang.
  The torch underneath still shows a flame on top, as it does through 1.13.2.
  *Seen* in Mojang's own 1.8.9 and 1.8.3 beside 26.4.1 (runs 52236907234 and 52236883773).
- **On 1.8 a campfire's flames stand still** with the pack: that game moves a picture only if all of it has the same holes. *Seen* in Mojang's own 1.8.9.
- **On 1.8 a solid block comes a round trip late right under a block with such a stand, and beside a log that lies.** The game puts nothing there by itself and doesn't say what was clicked, so [Refract works it out](LEGACY_TEXTURES.md#whole-blocks-on-18).
  On top of all of them and beside all others it is there at once. Against a brewing stand nothing goes down there, as that game gives it one of two boxes by what was asked for last. Start: `engine/in_the_way.calx`.
- **From 1.9 on [displays](LEGACY_TEXTURES.md#displays-over-a-stand-in) show the blocks no state is left for**, up to 1.19.3 armor stands. With them 1.9.4 shows 903 of 933 newer blocks as
  themselves, 1.12.2 834 of 863, 1.13.2 687 of 713, 1.14.4 634 of 635, 1.16.5 547 of 548, 1.18.2 all 413 and 1.21.1 all 251. They are there for the nearest blocks: 1,024 displays at most, up to 256 blocks
  away, and up to 1.19.3 512 stands, up to 64, or 32 up to 1.12.2. Farther off, or in a city of newer stairs, a player sees the stand-ins. *Seen* in Mojang's own game. What still goes
  as something else is hanging signs up to 1.13.2. For the others that are smaller than their stand-in
  the client [gets something else under them](LEGACY_TEXTURES.md#something-else-under-a-coat). What keeps the signs from it: the words on one that hangs belong to the sign under it, which takes a wood to lend, and up to 1.13.2 all signs are of one ([more](LEGACY_TEXTURES.md#signs-that-hang)). *Measured.*
- **A sign of a newer wood that hangs is one of oak or birch while the player writes on it** on 1.19.3 and 1.19.4, with the pack too, as the game's editor draws it by its wood. And a jungle one that hangs is one of oak farther off than the pack's displays reach, and shows only once the server has
  answered who put it down, as its own is lent to the others ([more](LEGACY_TEXTURES.md#signs-that-hang)).
- **On 1.14 to 1.19.2 some hanging signs are signs that stand or lie on a wall**, with the pack too: while the player writes on one, farther off than 64 blocks, and where its words are underlined, struck through, slanted, scrambled or in letters the game has no picture of its own for, such as Chinese ones.
  Who has turned on "Force Unicode Font" in the options of 1.14 to 1.15.2 can't read those that hang, since the letters for them aren't in that font, and the game doesn't say so (*read in code*). A jungle sign is one of oak in the first two cases, as its own is lent to those that hang. *Seen*, scenes `hanging-signs.json` and `hanging-signs-by-hand.json`. Start: `lowered` in `engine/steps/s777_778/hanging.calx`.
- **On 1.9 to 1.13.2 some newer whole blocks are dark at the foot on a thin floor with little light under it**, such as a bridge or a storey over a dim cellar: those that go as two slabs, 20 or 21 up to 1.12.2 (pale oak, cherry, mangrove, bamboo, poplar and crimson planks, sulfur,
  cinnabar, calcite, tuff, blackstone, basalt and others) and 15 on 1.13.2 (deepslate and copper among them). The game's own two slabs are as dark there. *Seen*, scene `lit-to-the-foot.json`, which has such a floor. The visits stand on ground two blocks thick since 25 December 2026 and don't show it any more. In #1127, turning off smooth lighting cured the dark edge.
  It also broke the light of a torch into squares on the walls and floors of every house of those blocks. *Seen* on 1.9.4, 1.12.2 and 1.13.2, runs 53041133301 and 53042468596. Other states may do better (below). Start: `dressBlocks` in `tools/textures/blocks.js`.
- **On 1.9 to 1.12.2 there are more states that no player can tell apart.** A blockstates file with parts sees all of a state, also what the game's own files leave out (#891 uses that for leaves, sugar cane, doors and gates). Nobody has tried these:
  - *A dispenser and a dropper with a signal*, six states each: whole blocks, as hard as stone (3.5). With those, twelve of the whole blocks that go as two slabs now, or as stands, would be themselves at any distance and not dark at the foot. A player's own game puts them down without a signal, so none
    would be a newer block for a moment as a door is. But a click on one is that game's own: it sends the click, and doesn't use what the other hand holds, as on a daylight detector.
  - *A hopper with a signal*, five, *a jukebox with a disc in it*, one, *a cactus by its age*, 15, a sixteenth narrower than a block (but what falls beside one is gone from sight), and *an iron door with a signal*, one, for one of the copper doors. That one would open only once the server has answered, since no hand opens an iron door.
  - *Tripwire* has 12, besides the one that lies under soul fire, and *a flower pot* 15. Whether those games keep them as they were sent isn't read yet: a fire forgets its age, since the game works it out anew from what is below (`getActualState`).

  *Counted* from the lines each game says it draws a state by (`tools/textures/facts/old.mjs`), on 1.9.4 and 1.12.2 alike. Start: `BESIDES` and `LEND` in `tools/textures/old.js`.
- **Up to 1.12.2 every second chest of a row is a trapped one**, which shows as a red ring on the latch. Those games join any two chests of a kind that stand side by side, so ours go as the two kinds in turn. The pack could draw both kinds alike. Then a player with a texture pack
  of their own would see every second chest as Mojang's, a trapped chest would look like any other in a slot, and a coat over it would hide its lid while it opens. *Read in the jars*, not tried.
- **On 1.13 to 1.13.2 a lectern with a book shows it with the pack.** A block shows the lectern as before. Only the book needs a stand (`bookOn` in `tools/textures/code.js`), so an empty lectern costs no more. *Seen* in all three games from all four sides and after taking the book, run 52978484557.
- **Who looks up at a wall of newer blocks sees a strip of stand-ins at the lower edge of the picture** on 1.16 to 1.19.3, and up to 1.19.3 who looks up at a ceiling of them, at the edges. The game draws an armor stand like ours only while the lower half of its place is in
  the picture, and there it can't be higher, or it would have the light of another place ([why](LEGACY_TEXTURES.md#displays-over-a-stand-in)). *Seen* in Mojang's own games (run 51573282376). Start: `feet` in `engine/steps/s777_778/coats.calx`.
- **A shelf and a copper golem statue have another form than on 26.4.1**, up to 1.21.8, so the frame around them and where a player stops are a little off. No block of those games has the form of either. Nearest to a shelf is
  the open trapdoor it goes as, which lacks the two ledges, 2/16 of a block deep. Nearest to a statue is a chorus plant 1/16 lower, which draws itself. Without the pack a statue goes as copper from 1.17 and as clay, stone or prismarine before. *Measured.*
  An item on top of a statue sinks into it up to 1.19.3, and from 1.15 on into a dried ghast too: the server has it lie lower than the block the game knows there reaches, and the game lets it fall through that. *Seen* in 1.13.2 to 1.19.3 (runs 52488262301 and 52494343984). Nobody has looked at 1.19.4 and newer.
  And up to 1.16.5 an arrow or a snowball breaks the chorus flower under a statue, a decorated pot and a dried ghast for the player alone: the picture stays, the arrow falls through, and one can walk through until the chunk comes again. *Seen* on 1.14.4 and 1.16.5 (run 52969849386, scene `lent-blocks-shot-at.json`).
- **Click a copper golem statue with a block in hand** through 1.21.8 and the block can appear beside it until the server changes the pose. All eight statues stay missing in Use by choice.
  We tried a hopper under the statue on paper. It would take the click, but up to 1.12.2 the pack can't hide a powered hopper without hiding a real one too. From 1.13 the hopper lets clicks at the feet through.
  Putting it there only while you aim would change what you can stand on as you turn, leave the hole for a round trip and cost the statue its cracks while it is there. A lectern with a book draws the book over the statue.
  *Measured* from the shapes in `tools/blocks` and `missed` in `tools/textures/facts.js`. For a dry statue with the pack, misses are out of 100 clicks on the real shape. Digging times are about this many ticks.

  | Game or stand-in | Misses | Solid part of a block | Hand / diamond pickaxe | Light kept out |
  |---|---:|---:|---:|---:|
  | 26.4.1 statue | 0 | 34% | 90 / 12 | 0 |
  | 1.8 clay, stone or prismarine | 0 | 100% | 125–150 / 5–6 | 15 |
  | 1.9 to 1.12.2 farmland | 0 | 94–100% | 18 / 18 | 15, then 0 |
  | 1.13 to 1.17.1 chorus flower | 0 | 100% | 12 / 12 | 1 |
  | 1.18 to 1.21.8 cactus | 0 | 72% | 12 / 12 | 0 |
  | Hopper pointing down through 1.12.2 | 0 | 79% | 300 / 12 | 0 |
  | Hopper pointing down from 1.13 | 9.45 | 31% | 300 / 12 | 0 |
  | Lectern from 1.14 | 3.03 | 31% | 75 / 75 | 0 |

- **Newer plants and crystals that are light in color are up to a quarter darker than on 26.4.1 on an armor stand**, from 1.9 to 1.16.5 with the pack. From 1.17 on [the pack says that they have no shade](LEGACY_TEXTURES.md#light-without-shade), and older games can't be told. What is worn has 0.74 of the light, so such a plant gets a picture that is brighter by as much. But no dot can be brighter than
  its strongest color lets it, so what is white or nearly so stays at three quarters, as most of an ice crystal and the tips of amethyst. By day amethyst has 83 to 84 % of its light up to 1.16.5. A plant in a pot has such a picture from 1.15 on only, 76 to 78 % of its light and 72 to 76 % before: up to 1.14.4 it is for what has
  one side of each leaf alone (`once`), and a pot has another plant's under it. A crystal on a wall keeps its picture, as its leaves look up and down, and one of the two is much darker: amethyst there has half its light on 1.14.4 and 1.16.5. *Measured* (runs 52371942594 and 52371947553). Start: `picked`, `once` and `leafy` in `tools/textures/coats.js`.
- **What else acts otherwise on 1.19.4 to 1.21.8 has its form on no block that can be lent.** Flowers, double plants, a bush, petals and an amethyst cluster have a form that would do, but players meet every state of them, so the pack can't draw something else there.
  Lichen, veins and vines take longer than one touch, and vines are climbed. `how-much.test.js` goes through them by name, and turns red when a version of the game or a change of ours makes one possible. *Measured* in the tables.
- **A copper golem statue shows no cracks in water** on 1.20.3 to 1.21.8, and as a star that faces east or west also on land from 1.19.4 to 1.21.4. It needs twelve states that a player can walk around and the pack can empty. A cactus has them, but three of those are plants from 1.19.4 to 1.21.4
  ([why](LEGACY_TEXTURES.md#how-it-works)), which leaves eleven. In water there are only three or four grates of copper. Leaves would do there, as they do up to 1.20.2, but they sound like grass, stairs would let one see through the world beside them, and doors and gates open by themselves at a click. *Measured* in the tables.
- **In survival a middle click on a newer block takes nothing in hand** on 1.21.3 and older, even if the player has that block. The game looks through the inventory for the stand-in's own
  item, without the name and the look Refract gives a newer one, and tells the server only when it finds that (`Minecraft.pickBlock` and `Inventory.findSlotMatchingItem`, 1.16.5, 1.19.4, 1.20.4 and 1.21.3 jars). *Read in code.* So nobody hears of the click, and there is nothing to put right. In creative it says what it took, and there `engine/picks.calx` puts it
  right. Still a stand-in there: a block picked with the control key held, which comes with what is in it, and one picked while swimming or gliding, when
  the eyes are lower than the plugin takes them to be.
- **Minecraft 1.16.5 takes 15 seconds to load the pack the first time, and 9 to 10 later**, where the other versions take 2 to 5 ([numbers](LEGACY_TEXTURES.md#a-join-from-the-click)). It shows its loading screen meanwhile.
  Why it takes twice to four times as long as 1.19.3, whose pack has three quarters as many models, isn't known. The size of its large picture isn't the reason.
- **A game from 1.9 to 1.13.2 still stands still longer than with 0.3.0 while it loads the pack** ([numbers](LEGACY_TEXTURES.md#how-long-a-game-loads)). A game up to 1.12.2 that needs more than 30 seconds loses the connection, as Calcite waits no longer for a sign of life. *Measured.* The pictures of mobs
  are laid out close now. What is left is how many models and pictures there are, 12,000 and 1,800 on 1.12.2, and that is nearly all of it on 1.13.2. About 3,000 of the models are parts of mobs, and 1,342 of them are there once more in red for a mob that is hurt, with 330 pictures. 7,000 are coats for displays. Nothing can be left out just like that: 43 of them are there twice and 14 are named by nobody.
  Without the red ones a hurt mob would need a film of red over it, as one of newer blocks has a coat, and that has to be looked at beside the real one. A model for two parts that are never apart would save some too. A game has to open a file for each, so on 1.13.2 only fewer files help.
  Start: `redder` and `drawn` in `tools/textures/mobs.js`, `onHead` in `tools/textures/coats.js`.
- **Many displays that are told to move at once take more on 1.9 to 1.19.3 than on newer versions.** 200 of them that turn twice a second take 24 ms for 20 players on 1.9.4 and 1.12.2 in the slowest of a hundred ticks, and 19 ms on 1.19.3. *Measured* (run 53014188187). From 1.20.1 on it is 6.5 ms,
  as nothing is left there but two numbers to change. They took up to 56 ms before the turn of a stand's head went past the steps between (`nods` in `engine/steps/s761_762/stands.calx`). What is left is where each stand is, which still goes through every step. It could go past them too, but step s754_755 has to know every place once the client's part of the world moves up or down.
- **`block_break_animation` no longer goes past every step** since the engine looks there for shelves that somebody else digs. From 1.19 on it takes 0.6 µs and not 0.1, also from 1.21.9 on, where nothing needs it. *Measured* (60,000 of them on 1.21.8 and 1.21.10). It comes at most ten times for each block. With 20 players
  who dig beside each other, a block a second each, that is 0.1 ms a tick for the whole server, which is worked out and not measured. To get rid of it a step would have to switch its watch on and off (`begin_packet` in `engine/pipeline.calx`), and every packet goes through there. Start: `Cracks` in `engine/steps/s777_778/clientbound.calx`.
- **The data of ordinary mobs goes through every step**, although most of them only change the number of a type there: flags, pose, health and air. `engine/shortcut.calx` changes such numbers in the packet as it came, for displays. For mobs that would be about 2 µs a packet and not 5 to 10 on 1.20.1 to 1.21.4. That is a guess
  from what it gave displays. It can't take names, items and particles in the data, nor the mobs the pack draws. Count first how many such packets come on a busy evening: under some hundred a second for each player it isn't worth the code.
- **A pack of the server's own over 25 MB**, or over what the owner has set, 50 at most, goes to players on 1.20.2 and older without the newer textures. Why, and how smaller ones are joined, is in
  [LEGACY_TEXTURES](LEGACY_TEXTURES.md#one-pack-out-of-the-servers-and-ours).
- **The first player on 1.20.3 to 1.21.8 beside a server's own pack of an old format** plays that visit without the newer textures. Those games hold both packs, but
  need a copy of the server's with a format they can read, and it is made when the first of them comes. On 1.14 to 1.20.2 they get it while they play, and up to 1.13.2 [the next time they join](LEGACY_TEXTURES.md#one-pack-out-of-the-servers-and-ours). Begun on the
  branch `textures/copy-while-playing`.
- **Cauldrons of lava and powder snow don't match the others** up to 1.12.2: the pack gives them today's sides, and the empty one and the one with water have that game's own. *Seen* on 1.10.2 and 1.11.2 (run 52277201871). The
  recipe could take the sides from the game's own cauldron there.
- **Three items are lit a little differently in a slot** up to 1.16.5: `calibrated_sculk_sensor`, `shelf_mushroom` and `decorated_pot`.
  *Seen in Mojang's own client.* Those games can't light them from the front, see [LEGACY_TEXTURES](LEGACY_TEXTURES.md).

### Items

[ITEMS](../ITEMS.md) lists what every item becomes on every version, and why where that isn't like the real one. *Measured* in the
packets. What is left:

- **A spear's charge on foot does nothing on 1.8**, because the game walks slowly while it blocks with the sword it is shown. On
  a mount it should work, which was not played. *Read in the jars.*
- **A shield in the other hand can't be raised beside a spear, and a player sees that**, from 1.9 to 1.21.10. In 26.4.1 the spear takes the click. An older game finds nothing to do with what it is shown for a spear, goes on to the other hand, raises the shield and walks at a fifth of its speed, so nobody could charge: *seen* in Mojang's 1.21.1, 3 blocks in 0.7 seconds and not 8.
  Up to 1.21.4 a shield blocks because it is one, and only one that has to rest after a hit with an axe stays down. So the client is told that shields rest while the spear is in the hand (`Hand.rest` in `engine/steps/s777_778/hand.calx`), which makes their slots white. What is left of an axe's own rest comes back with the next slot. To lose the white the shield would have to go as another item, which only 1.21.4 can draw with its banner, and a stack that never changes can't get lost.
  It takes a round trip until the client hears that the shield can go up again: 0.3 to 0.45 s with 150 ms each way, held through the switch or pressed right after it, where it goes up at once without that rest. A held button raises it by itself. The game says each click all the same, so the server blocks as soon as before. *Seen* in Mojang's own games from 1.9.4 to 1.21.4, `from-a-spear-to-the-shield.json` and `what-becomes-of-a-spear.json` (runs 53054614124 and 53055870424).
  From 1.21.5 to 1.21.10 a stack says itself whether it blocks, so there the shield is one that doesn't (`IDLE` in `engine/steps/s777_778/items.calx`), and it blocks again with the next slot. *Seen* in Mojang's 1.21.8, `spear-beside-a-shield.json`. The hand draws a stack that says something else anew, so the shield dips for a moment then (`ItemInHandRenderer`, *read in the 1.21.8 jar*).
  Food, a bow and whatever else can be used is still used from the other hand beside a spear up to 1.21.10. *Read in the jars*, not played.
- **The arm of who charges with a spear on foot hangs down** in their own game up to 1.21.10 ([how it looks](LEGACY_TEXTURES.md)), and letting go is noticed some 0.3 seconds late. That game isn't told that they use it, since it slows who walks and uses something to a fifth of their speed.
  A server that makes them five times as fast doesn't help: their game is back to normal when the button is up and hears of its speed later, so they shoot 6 to 9 blocks ahead at 100 ms (*tried in Mojang's own games*, `slowed-by-what-is-held-up.json`, run 52429815566).
  On a mount the spear goes up as in the newest game. Only the charge on foot leaves the count ([what isn't counted](../COMPATIBILITY.md#what-isnt-counted)).
- **A spear on a mount without the pack** goes up as a sword from 1.21.2 to 1.21.10, and up to 1.21.1 it stays down, since that game has nothing to hold up that looks like a weapon.
- **A brush and a warped fungus on a stick can be one pixel off on the durability bar** on 1.9 to 1.13.2 with the pack. They share the 25 uses of a carrot on a stick. Each picture comes round again after seven uses, the cost of a boost on a pig. The game still has no brushing action.
- **The durability bar of copper and netherite armor can be one pixel off** on 1.9 to 1.13.2 with the pack. The game picks the picture by the wear of leather armor. The server alone wears it, so one use per picture is enough.
- **You can hold up a horn or a bundle from 1.9 on** with the pack. A real shield in the other hand comes first. Through 1.13.2, a golden sword shows the timer of a horn you just blew. No other item borrows that sword.
- **The bar of a trident can be a pixel off** on 1.9 to 1.12.2 with the pack. It stays in sight when you aim. The game turns the trident toward the target but cannot raise the arm over the shoulder.
- **The bar of a spear can be a pixel off** on 1.9 to 1.13.2 with the pack. The game uses the wear of a diamond sword on foot and of a shield while you charge on a mount. A sword or shield can be a pixel off too.
- **Wolf armor has no durability bar** without the pack through 1.20.4. With the pack the bar is there on 1.9 to 1.13.2, even on a pig. From 1.14 to 1.20.4 it disappears while you ride. What shows it there would steer the pig or strider.
- **A rider's raised spear points 18 degrees too high from outside** up to 1.21.10, since those games lift the arms of who rides (`HumanoidModel`: 0.63 on a mount, half of it is left in `poseBlockingArm`, *read in the 1.20.4 and 1.21.10 jars*, *seen* in third person).
  Before the eyes it is right. A look of its own for riders would mend it, and nobody has made that.
- **Both arms move when both hands hold something** from 1.9 to 26.2, if the main one has a block that game only knows as an item, such as a lantern up to 1.13.2, a candle up to 1.16.5, wildflowers up to 1.21.4 or, without the pack, a shelf mushroom up to 26.2, and the other a block like a torch.
  Up to 1.16.5 an axe or honeycomb on copper does it too. The game puts the torch down by itself and moves that arm before anybody hears of the click. The right one follows once the first is through, some 0.2 seconds later on a fast line.
  Nothing mends the first: *seen in Mojang's own games* from 1.9.4 to 26.2 (scene `arm-of-the-other-hand.json`).
- **Stand-ins stack higher or lower than the real item** up to 1.20.4, where a stack can't say its limit itself. With the pack from 1.14 on a cushion stacks as it should.
- **A middle click on a cushion that lies takes nothing** up to 1.21.3, in creative mode. The game asks the server for blocks only, and knows no item for the area the cushion is there.
  *Seen in Mojang's own games* (run 52227866485).
- **A piglin head on someone's head is a skeleton skull** up to 1.19.2. It is right in a slot and in the hand, but the game draws a worn
  skull with code of its own, which no pack changes. *Measured* in the packets.
- **The player's own copper boots look like iron boots when worn** from 1.17 to 1.19.3, to 1.21.1 with the pack if they have a trim of a data pack's, and to 1.21.8 for who hasn't got the
  pack. All other copper armor is copper with the pack from 1.17 on. Up to 1.16.5, and without the pack, it is leather dyed like copper. A horse's looks like iron armor up to 1.13.2.
  Why is in [LEGACY_TEXTURES](LEGACY_TEXTURES.md). *Read in code.*
- **A horse's copper or netherite armor looks like leather armor in its color** from 1.14 to 1.21.1. Nothing mends it: the game draws a horse's armor by the item alone, leather is the only one that takes a color, and a trim,
  which is how the player's own gets its picture, isn't drawn on a horse. *Read in the jars.*
- **Copper and netherite armor say "Dyed" below their name** up to 1.12.2. Nothing mends it: the game writes that line for the same number it colors the leather by, and hides it for nothing else. *Read in the jars.*
- **What a furnace, a blast furnace or a smoker makes of a newer item is red in the recipe book** from 1.17 to 1.20.4 though the player has it, such as charcoal for who has logs of pale oak. A click on it works. Up to 1.20.4 the game
  counts no stack with a name, so it is told of a recipe that takes newer items a second time without those (`engine/steps/s767_768/makeable.calx`). From 1.17 on it hides a recipe to cook that takes nothing (`Recipe.isIncomplete`, 1.17.1 jar). *Read in the jars.*
- **A recipe is white in the recipe book for who has what stands in for a newer item it takes**, such as bricks for copper ingots, on every version older than the item. A click shows what is missing. The game compares the item alone. *Read in the jars.*
- **A hotbar saved in creative mode forgets enchantments in full boxes** if it was saved while many boxes were in sight and is loaded
  on another day. *Read in code.* Why is in [MAPPINGS](MAPPINGS.md), "Creative stacks".
- **A creative player who picks an item off a frame** on 1.21.3 or older gets it without what the version doesn't know. The game
  does that by itself, from the frame's metadata, which `engine/whole.calx` doesn't mark. *Read in code.*
- **On 1.8 no item has a look of its own**, because that game can't tell two of one kind apart. From 1.9 to 1.13.2 newer
  blocks, food, wind charges, explorer maps and, up to 1.11.2, beds that aren't red are their stand-in in the hand and themselves everywhere else, and the shulker box without a color
  is its stand-in everywhere on 1.11 to 1.12.2. Why is in [ITEMS](../ITEMS.md).

### Blocks

- **Digs of a stand-in take as long as the real block's**, since the client gets the server's speed for them
  (`engine/dig_speed.calx`). What is left of blocks that go too early or too slowly:
  - A block that goes as something without any hardness, such as amethyst as a flower, stays until the button has been down as long as on 26.4.1. The client has no digging
    speed at all meanwhile, and Refract draws the cracks (*seen* in Mojang's own 1.8.9, 1.12.2, 1.13.2, 1.14.4 and 1.16.5, scene `one-click.json`, also with 300 ms there and back;
    *measured* with bots, `one-click`). What is left of it:
    - The first click still takes it away for as long as a word to the server and back needs. The game does that before anybody hears of the click.
    - What the server needs ten ticks or less for goes with the click: a candle, dripleaf, and amethyst with an iron pickaxe. To show it again would take about as long.
    - In the air or under water a player digs five times slower, which only the server knows. The cracks are through too soon there, and stand still until the block goes.
    - The arm swings once in 11 ticks instead of 6 during such a dig, up to 1.20.4. The game works both out of the same number.
    - Any speed above 0 is too much for a hardness of 0, so another stand-in is the only other way. That is why infested stone is plain stone from 1.13 to 1.16.5.
  - A stand-in that is only softer than the block is in sight again after 1.5 seconds, and a player who holds the button digs it as on 26.4.1 (*seen* in Mojang's own
    1.8.9, 1.12.2, 1.16.5, 1.19.2, 1.20.4 and 1.21.1, scene `button-held.json`).
    Shears cut leaves at one click, so that goes for what is shown as leaves too, up to 1.18.2 (*seen* in 1.13.2 and 1.16.5, also with 100 ms there and back,
    scene `shears-on-what-goes-as-leaves.json`). One click is enough there, though: the game doesn't say that the button is up, so the server digs on and the block goes when its time is up. On 1.12.2 a crimson stem is gone 3 seconds after one click
    with shears, where 26.4.1 keeps it (*seen*, run 52363616542). A game whose button is down hits the block again as soon as it is back, so one that doesn't within a round trip could be told apart. Start: `clicked` in `engine/dig_speed.calx`.
  - A block that takes the client four ticks or less by itself can be gone before the help is there. It comes back once, up to 1.18.2 only if the server needs another
    1.5 seconds for it: with 100 ms there and back a sword on what goes as leaves is that quick (*seen* in 1.13.2 and 1.16.5). With the texture
    pack that is, on 1.19 to 1.19.4, what goes as a chorus flower or as cherry leaves: cherry and pale oak planks, pale oak wood, copper grates and
    trial spawners. `cost` in `tools/textures/match.js` could prefer a carrier that is slower than the block over one that is faster.
  - While a dig is hurried, the arm of a client before 1.20.5 swings too fast to be seen, from about twice the speed on. *Seen* in
    Mojang's clients.
  - Shears with Efficiency V cut wool at one click, and Refract doesn't know that. So what goes as wool is gone for a moment, as it was with shears on leaves. *Read in code.* Start: `engine/dig_speed.calx`.
  - What a tool may harvest is not looked at, only what it digs: a wooden pickaxe on copper is as slow as the stand-in lets it be.
  - Conduit power doesn't hurry a client before 1.13, which has no such effect. *Read in code.*
- **The colors of `/fillbiome` come late** up to 1.12.2, with the next time the player comes near: those games would lose the mobs in a chunk that comes with them
  ([why](../steps/notes/s340_393.md#a-chunk-the-client-has-already)). *Read in code*.
- **What a stand-in still lights wrongly.** After a change near a newer block the client gets the server's light ([how](../steps/notes/s777_778.md#blocks-whose-light-the-client-doesnt-know)). Four things are left:
  - Up to 1.13.2 a soul torch and a soul lantern are as bright as what they are shown as, a torch and a lamp, where they should be 10. Those games turn them up again by themselves, whatever light they are sent. For a
    rod, a candle and an old bulb Refract sends the light once more each time just before ([how](../steps/notes/s777_778.md#blocks-whose-light-the-client-doesnt-know)). For four steps of light, and with as many of them as
    a base in the Nether has, that is a lot of chunks. *Read in the 1.12.2 jar.*
  - From 1.14 to 1.16.5, when a real lamp goes out next to such a block, the block shines as its stand-in does until something changes there. *Seen* with a torch beside a lightning rod. A lit candle with the pack is dark then, as nothing that shines lies under it (*read in code*). The server's light would have to
    go out for every lamp that goes, wherever one of those blocks is near, and Refract doesn't know what is near.
  - On 1.8 a campfire, glow berries or glow lichen beside the player go dark about once a minute, for five seconds at most. That game puts their light out by itself, and Refract can't see when ([how](../steps/notes/s777_778.md#blocks-whose-light-the-client-doesnt-know)).
    Sending the chunks more often than every five seconds would make it shorter, at half a millisecond for each. Magma, a cake with a candle, amethyst and
    ice crystals stay dark until their chunk comes again: they shine less, and there can be hundreds of them.
  - Up to 1.12.2 the light of a light block goes, since that is air there: within 4 to 20 minutes once the chunks have come a second time, such as when the pack is
    taken in the world.
- **When 64 lamps or more go in one tick, the ground beside their chunk stays lit** up to 1.13.2, until something changes there or the chunk comes again. A new floor of them lights it
  ([how](../steps/notes/s754_755.md#many-changed-blocks-at-once-the-chunk-itself-up-to-1132)). To know which of the blocks that go were lamps Refract would have to remember every lamp in sight. *Read in code.*
- **Blocks that go by who stands on them.** The server puts nobody back for any of it (*measured* with bots on every version up to 26.1, and with the pack from 1.9 to 1.16.5, all with 100 ms on the line, stage `soft-ground`), but some of it feels otherwise:
  - In leather boots a player with the pack sinks into powder snow up to 1.16.5, where it is a plant. To show it as solid to who wears them, every chunk in sight would have to come anew each time the boots
    go on or off.
  - Scaffolding is a ladder up to 1.13.2. No block there can be both climbed and stood on, so one slides down from the top and holds on by sneaking.
  - Without the pack cave vines go as the lower half of a large fern up to 1.16.5, and with berries as that of a rose bush. Both can be aimed at from all sides, but not climbed. With it they lie over [a vine nobody sees](LEGACY_TEXTURES.md#something-else-under-a-coat) from 1.9 to 1.15.2. Weeping and twisting vines are a vine, with the pack too, and up to 1.13.2 a game climbs one only while it walks
    against something solid, which hanging vines have not.
  - A column of bubbles carries the player up to 1.12.2 too, is seen, and is heard with the pack (`engine/steps/s340_393/fizz.calx`). A boat over one floats as on still water,
    as it is the player's own game's to move. *Read in code*. Start: `engine/steps/s340_393/bubbles.calx`, which has the columns.
- **Slow Falling begins late** up to 1.12.2. The player is told of it once they fall, which is there two moves later on a line of 100 ms: from a ledge five blocks high they come down about two thirds of a
  second sooner than on 26.4.1, and from 25 blocks as late (*its own game*, scene `falls.json`). 1.8 begins only 2.3 blocks down, since what is told then could take the next jump from who has just landed. To begin
  sooner Refract would have to know the ground before the player.
- **The shapes an older game has of its own blocks** stay as they are: 69 on 1.8, 24 from 1.9 to 1.12.2, 26 on 1.13, 21 on 1.14 and 1.15 and 5 on 1.16 ([counted](../BLOCKS.md#why-the-rest-acts-otherwise)). More than half
  differ by their outline alone, such as flowers, crops, stems, fire and a cactus. What a player aims at and bumps into is part of the game, which goes by the block it is shown, so only another block in its place would have
  another shape, and it would look like that other block.
- **Most newer blocks that act otherwise have a shape no older game has.** On 1.13.2 241 blocks act otherwise with the pack, and for only 35 of them that game has a state of the very same shape for each of theirs. None of those can be lent (*measured* by `tools/blocks/shapes.bin`):
  - Flowers, mushrooms, grass, crops and vines would have to be real ones, as there is no state of them to spare, and a real one is seen.
  - Mud is as high as soul sand, which slows down, and as eight layers of snow, which sound like snow. A decorated pot is a chorus flower, which is a whole block. A dragon egg has its form, but sparkles at each click, and a cactus is a pixel lower, but up to 1.17.1 takes items that touch it out of sight. A heavy core is a skull, which the game draws by code.
    From 1.19.4 to 1.20.4 a display lies over that skull with the pack. Older games have armor stands for that. Up to 1.17.1 one stands over the skull too, and on 1.18 to 1.19.3 it is a cactus with the core's look. A stonecutter is a bed, which one bounces on.
    Powder snow is a cobweb or a vine: one holds the player, the other is climbed. A chain that lies is an end rod, which shines and sparkles.
- **Some blocks vanish without a sound for who breaks them**, where the server is through at the first hit and the older game isn't: hanging pale moss on 1.21.2 and 1.21.3, vines of the Nether and of caves up to 1.15.2, and nether sprouts, leaf litter, frogspawn, pitcher crops and fans of coral up to 1.12.2.
  Refract plays that itself for seven other blocks, whose places it remembers (`SOFT` in `engine/gen/obstacles.calx`). There are too many of these to remember each. *Read in code.*
- **On 1.13 to 1.19.3, what a player holds works a moment late on some newer blocks**, with the pack: those that go as a note block, a dispenser or a dropper, whose click the older game keeps for itself. The engine goes on with it when the server has answered (`engine/taken.calx`), and the arm swings before that, up to every
  fifth of a second while the button is held. Next: the blocks players build with most, such as deepslate, tuff and the newer woods, go on states that take no click, and rare ones on these. *Counted*: 123 blocks go as one of the three on 1.13.2, 134 on 1.14.4, 73 on 1.16.5, 19 on 1.18.2 and 7 on 1.19.3, a few of which take a click themselves, such as a loom.
  On 1.8 none of it works on an observer, a campfire or a sculk sensor, as nobody tells that game that it uses an item.
- **What a game can't have leaves its count**, so that 100 % is everything that game can do. We have checked 1.13 and newer ([what left, and why](../COMPATIBILITY.md#what-isnt-counted), [the rule](TESTING.md#what-isnt-counted)).
  Next are 1.12.2 to 1.9, and 1.8 last. All 26 hanging signs still count as missing in Blocks through 1.13.2. An item that cannot stack still counts as missing if using it differs too.
  Still missing from 1.19.3 down, newest first, and what each would take:
  - Golden dandelions, heavy cores and pale moss have a real block of their form there, which a picture over it would have to hide. No game before 1.19.4 has displays, so that is an item frame or an armor stand for each one near by. The same goes for mud and some ages
    of carrots, potatoes and nether wart on 1.14 to 1.18.2, and from 1.16.5 down a moss carpet.
  - On 1.9 to 1.13.2 the pack leaves carrots, potatoes and nether wart all their heights. A few more plants need a stand nearby.
    With the pack, mud has the height of eight layers of snow. The game can take the layers away when their support changes, so the engine sends them again. Footsteps still sound like snow.
  - A shelf mushroom up to 1.19.2 has little left to go on. From 1.17 on a young one has a tripwire hook since, which is nearly as small ([how](LEGACY_TEXTURES.md#how-it-works)). For a grown one there is nothing: newer trapdoors have every state of a trapdoor there. A lightning rod has four dry states to spare that lie, and a mushroom eight looks. It also reaches through its
    whole place, where most of a mushroom's is empty (*counted*, 1.17 to 1.19.2).
  - On 1.9 to 1.13.2 an ordinary block in the hand could go down at once. It would lose the picture the pack gives a newer block or plant by the wear of a tool. Up to 1.10.2 a shulker box has the same problem. We kept the pictures of spawn eggs, boats and buckets too.
    The ice ball, the brush, the trident before 1.13 and the knowledge book before 1.12 still differ in use. A difference in stacking can leave the count without taking the use with it.
  - A better outline can make it harder to walk or dig. These are misses per 100 clicks aimed at the block, measured with the pack (`missed` in `tools/textures/facts.js`).
    - A lantern standing on the ground misses 15 on 1.13.2 and 23 on 1.12.2. A flower pot would miss 15, show through and give no light. Hanging, the figures are 14 and 23 against 20. A head misses 1 to 3, but shows its face.
    - A chain lying in water on 1.13.2 misses 68. Iron bars across the block would miss none and stop the player a whole block high. Up to 1.12.2 an end rod would bring 68 down to 0 too, and light the cave.
    - Candles miss none, but one can hit the space beside the wax. Up to 1.12.2 a tripwire under leaf litter would miss 8 to 9 instead of 22 to 24. It would take an armor stand for each patch in the forest.
    - On 1.13 to 1.13.2 sugar cane in place of tripwire brings misses on a ripe sweet berry bush down from 28 to 12. On the bare part of grown bamboo they go from 25 to 6, or 21 to none in the middle where the pack shows it. All six looks stay. The stem still lets you walk through it.
      A cornflower and a closed eyeblossom give up their cane. On tripwire each misses 1.3 in 100 where it used to miss none. The next plant, short dry grass, would lose 2.5.
    - Powder snow on sugar cane misses 12. Ripe wheat and tall flowers would miss none, but would need a stand each to keep their looks. A cobweb slows the player too much and takes 400 ticks to dig by hand instead of 8.
  - A pale oak sapling up to 1.15.2 would need a state of another sapling. Six are to spare, for seven newer plants (*counted*).
  - A brush could be a shield with another look, as goat horns and bundles are. But a shield goes up wherever you click, and slows the player down, where a brush does nothing in the air. *Not tried.*
  - Glow berries, dripleaves, amethyst, ice crystals and candles are there when the server has answered up to 1.16.5. The vines that plants go down as have states to spare, but no berries to eat and no side to turn to. Of 17 candles each needs a look for the second as well, and
    of what takes another of its own in the same place only one kind of slab has states to spare, six of them. On 1.14 and 1.15 the same goes for all plants, as there are no such vines.
  - From 1.14, a straight chorus branch has a stalk underneath up to 1.16.1, and a vine on all four walls loses its top up to 1.15.2. On 1.13 to 1.13.2 both keep their shape within reach with the pack.
  A single wildflower lies over a pink petal for who is near, and pale moss over a moss carpet if it lies flat or has one low side. Under two to four wildflowers a third to a half of the petals' dots would show (*measured* in Mojang's models). Other pale moss that climbs is still a sugar cane, which breaks at one click: more than half of the clicks on it would go past a carpet.
  Of the blocks that are as near to aim at, only lichen, sculk veins and snow take about as long to dig, and a quarter of them or more would show (*measured* too).
- **No block of 26.3 has the form of an icicle's tip**, none of 26.2 that of a straw bed's pillow or a shelf mushroom, and so on down. A game goes by the form of the block it is shown
  ([which, by version](../BLOCKS.md#no-block-has-its-form), counted by `formless` in `tests/harness/lib/block-acts.js`, whose test goes red when one becomes possible). A solid mob nobody sees could only add a body, and none of these lacks just that; it can't be the outline either, as a game digs only while the crosshair is
  on a block and doesn't tell the server that the button is still down (`Minecraft.continueAttack`, *read in the 26.3 jar*).
  - Dripstone has an icicle's form, but the game moves it by up to two pixels by where it is, and is less than one off in 16 of 256 places (`OffsetType`, same jar).
  - An ice crystal has the form of an amethyst cluster and a red shrub that of a bush. All their states are in use, and 27 % of the cluster and 19 % of the bush would show in the holes of a display (`tools/textures/beside.json`). Displays over every real cluster would make room, but one a player puts down would be missing until the server has answered. So they can't have both, and these leave the count.
  - Snow has a straw bed's height at its foot, two layers to aim at and three to stand on. But where a click on a bed asks the server, one on snow puts down the block in the player's hand, there for a moment and with its sound. A daylight detector, which the bed goes as, is up to two pixels too high and takes a click as a bed does.
  - A game lays a sleeper, and turns their eyes, the way the bed under them faces, and asks only a bed of its own for that. So the half of a straw bed that somebody's head is on is half a yellow bed for as long as they sleep.
- **Five newer blocks act a little otherwise on every older version**, also on the newest of them ([counted](../BLOCKS.md)). A straw bed is 4 and 5 pixels high, and the daylight detector it goes as 6, so the player stands on it a little too high.
  A shelf mushroom reaches up to ten pixels out from its wall. From 1.19.3 on it goes as an open iron trapdoor, which is 3 thick, so one bumps into it right at the wall, walks through what sticks out farther, and stands 5 pixels too high on it. A grown one is a player's head from 1.21.9 to 26.2 with the pack, 8 thick and a pixel higher ([how](LEGACY_TEXTURES.md#how-it-works)). A young one would be closer on a head under a display too, but 60 of them in view would cost 7 % of the pictures a second on 1.21.9 and 5 to 6 % on 26.2 (*measured*), so it stays a trapdoor. An icicle is thicker than the lightning rod most of it goes on from 1.17 on, by up to a quarter of a block on each side. Up to 1.21.8 the middle pieces of a tall one have a block of their own thickness with the pack, and the thin piece next to its tip one that is a pixel thicker on each side, both plants of chorus ([how](LEGACY_TEXTURES.md#how-it-works)). From 1.21.9 on the middle has a cactus, two pixels too thick on each side. The server is told that who walks against one stands beside it, so nobody is put back. In a thunderstorm the game makes sparks at a rod with nothing above it, so also at the tip of an icicle that stands under the open sky (`LightningRodBlock.animateTick`, *read in the 1.21.8 jar*). An ice crystal is two pixels higher than the bud under it. A red shrub is aimed at like a
  sapling, two pixels narrower on each side: only a bush has its outline, and a fifth of that would show between the twigs. *Measured.*
  - The item of a shelf mushroom is a rabbit hide in the player's game without the pack, and up to 1.19.2 with it, so the mushroom is there once the server has answered. A tripwire hook goes where it does, but the game takes back what it knows of a new hook in the same moment, so a real one would flash
    there (*read* in the 26.2 and 26.3 jars). With the pack it is an iron trapdoor from 1.19.3 on ([how](LEGACY_TEXTURES.md#how-it-works)), and there at once. The game plays the sound of iron for it, which is no farther from the mushroom's own than wood is (*measured* in the recordings), and it
    doesn't know that a mushroom needs a wall, so one clicked on open ground is seen until the server has answered. And who lands on a shelf mushroom bounces from 26.3 on, which is that game's own to do (*read in code*).
- **1.8 puts nothing down where its own rules have no place for it**: a chest beside a double one that looks the same, a gate or a pumpkin over nothing, a sapling on moss. It only says that the item was used in the air. From 1.9 to 1.12.2 the
  other hand's click says where it was ([how](../steps/notes/s340_393.md#blocks-the-game-turns-down)), unless that hand holds a block the game turns down too. On 1.8 Refract would have to find the block that was meant, as it does where a stand is in the way.
  Start: `engine/in_the_way.calx`.
- **Kelp is often something else for a moment on 1.13 to 1.13.2 with the pack**, until the server has answered. The game gives it one of 25 ages by chance when it is put down, and the pack has other blocks on 17 to 22 of those. From 1.14 on
  the item says which age it is ([how](LEGACY_TEXTURES.md#how-it-works)). A stack can't say that on 1.13 (no `BlockStateTag` in the 1.13.2 jar), so the pack would have to keep those ages free.
- **Kelp, seagrass and sea pickles have no outline on 1.9 to 1.12.2 for who looks at them from above the water.** Under water those games outline no block at all (*seen in Mojang's own games*, run 53022222970, and read in the
  1.12.2 jar), so it is missing only from the shore or a boat. An armor stand could wear one, but it would follow the crosshair late by the player's ping (seen with another picture at 100 ms each way, run 53022226755). How its
  lines would look wasn't tried: it is our choice to leave it out.
- **Without the pack a poplar boat is one of oak on every older version**, with a chest or without. The game draws a boat by its kind and has no other picture to lend. With the pack it is the real one from 1.9 on.
- **Stand-ins that are solid where the block is not.** Powder snow can be stood on up to 1.16.5 by who has no pack, on 1.8 by who has not turned it on (*measured* with bots), and who stands on it freezes all the same. So it is white glass there and not
  snow, which nobody would step off. A cauldron of lava is a burning furnace there, and who stands on it burns as in the lava (*measured*, scene `what-hides-a-danger.json`). A cobweb is the one block 1.8 has that lets a player in as slowly, but it holds them at a quarter of their speed, which the snow doesn't, and nobody would take it for snow. [BLOCKS](../BLOCKS.md) has them all, on every version. Start: the block tables ([MAPPINGS](MAPPINGS.md)).
- **Stand-ins that still mislead who has no pack** (candidates *seen* beside each other in Mojang's own 1.12.2, 1.16.5 and 26.4.1, run 51669812897):
  - Copper ore is iron ore up to 1.16.5, so one digs it for iron. No older ore has its color, and the only green one is emerald's.
  - A barrel is a crafting table up to 1.13.2. A brown shulker box (1.11 and newer) is as brown and holds things too, but that game draws it only with its block entity. What stands in has to answer
    a click, or the game puts down the block in the hand, and has to be a whole block, or the server puts back who stands on it: a chest is lower.
  - Suspicious sand and gravel are plain sand and gravel up to 1.19.3, so nobody knows where to brush.
  - Dripstone, an icicle and a sulfur spike are a wall of cobblestone up to 1.13.2, whose only other one is mossy. From 1.14 to 1.16.5 they are walls of granite, diorite and sandstone (`sent_as` in `engine/textures/alike.calx`), posts as thick at the tip as at the foot. *Seen*, scene `spikes.json`. With the pack all three have their own shape from 1.9 on, and up to 1.13.2 they are still such a wall to who touches them. From 1.14 on dripstone and
    spikes are bamboo to who touches them: up to 4.5 pixels thinner than a thick one on each side, so a player can lean into it a little, and with bamboo's sound. No bamboo stands in water, so what does is a wall to who touches it, and so is an icicle: a post as thick at the tip as at the foot, and too high to jump onto. *Seen*, scenes `leaning-spikes.json` and `icicles-in-play.json`.
  - Leaf litter is a dead bush up to 1.21.4. A brown carpet is as flat, but one steps up onto it.
- **The thick part of an icicle and the ground around it are a tenth darker** from 1.17 to 1.21.5, and in water up to 1.21.8 (*measured* in pictures: 168 against 188 of 255, and 141 against 158). A chorus flower or leaves lie under it there, and a game takes both
  for whole blocks that keep out light. A cactus doesn't, but up to 1.21.5 golem statues and plants have all 15 of its free ages, and every other block of that size keeps out light, is drawn by the game's code or answers a click.
- **What has no look of its own with the pack yet**: hanging signs up to 1.13.2.
- **On 1.9 to 1.12.2 a mossy cobblestone wall loses its moss, and a pane of brown glass is gray,** farther off than 32 blocks, or past the nearest 512 blocks with a coat, with the pack. The wall is lent to spikes and the pane to chains, as those games
  have nothing else for them whose joints don't show ([more](LEGACY_TEXTURES.md#something-else-under-a-coat)). A wall of plain cobblestone beside a spike reaches out for it, and a pane or iron bars for a chain, since that game takes them for a wall and a pane.
- **A vine with no sides set by a plugin** has four sides on 1.9 to 1.12.2 with the pack. The top shows only nearby. On 1.13 to 1.16.5 the game draws only the south side. You can cut it there, with or without the pack.
- **An azalea has no stem to aim at** on 1.9 to 1.13.2 with the pack. A top slab stops a player at the leaves and leaves the space under them open. From farther off a click anywhere on the block still hits the bush.
- **A hanging sign stays a standing sign with its words on 1.9 to 1.13.2**, with the pack too. One on a wall stands in the middle of its block, so you can hit it from the side. The post takes a click too, and the bar above the sign does not stop you.
  Keeping the ordinary board is our choice: it could look like itself, but then every ordinary sign would lose its board in the editor, beyond the nearest 512 blocks with a coat and more than 64 blocks away (32 through 1.12.2).
  One board is drawn for all signs there, and no other block can carry words ([more](LEGACY_TEXTURES.md#signs-that-hang)). The 26 kinds count as missing.
- **A chain is iron bars** from 1.9 to 1.15.2, without the pack or farther off than the pack's stands reach (`sent_as` in `engine/textures/alike.calx`). One that hangs is as thin as it should be, and a player stops at it, jumps onto it and digs it as in 26.4.1. But bars are lighter,
  a copper chain is gray, and a chain that lies is a grille as high as a block. Up to 1.12.2 chains beside each other or beside a wall grow together, which that game works out by itself. The item is still a nether brick fence, so that is what a player who puts down
  a chain sees until the server has answered. *Seen* in Mojang's own 1.9.4, 1.12.2, 1.13.2 and 1.15.2 beside 26.4.1, also with the pack and 100 ms each way (scene `chains.json`). With the pack 1.9 to 1.15.2 show each chain as it is, and so do 1.16 and 1.16.1 the copper ones and those that lie, which hang and are iron there without it. *Seen*, scene `posts-that-stand-alone.json`. On 1.8 a lone bar is a cross as wide as the block, so there a chain stays a post of that fence.
- **A refused placing is only tried on samples**: doors, beds, a tall plant, fences and what else is joined to its neighbours, and buckets when the
  server says no (scenes `refused-halves.json` and `refused-neighbours.json`, and `protected` and `buckets` in the survival suite). What is allowed has been gone through: every item placed on land and in water, and
  every block clicked with an empty hand and 29 items, does on 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.17.1, 1.19.4, 1.20.4 and 1.21.1 what it does on 26.4.1
  ([how](TESTING.md#placing-and-using-every-block)). *Verified end to end* with bots; on 1.12.2 and 1.16.5 also with 100 ms of
  latency, but for the clicks with something in the hand.
- **A dragon head on a shelf turns** up to 1.19.3, because it is shown as something dropped, and so do a trident, a spyglass and, with the pack, a spear up to 1.13.2. From 1.14 on those three are thrown ones, which hold still and are twice as large. From 1.9 on the hand of an armor stand nobody sees holds the rest still ([how](../steps/notes/s777_778.md#what-lies-on-a-shelf)).
  Those three have another model in a hand than on a shelf, and a dragon head is held in two ways. Up to 1.15.2 a stand is as dark as the block its feet are in, which for most things is the one below the shelf.
  So nothing is held above a solid block, nor on a shelf that was just put down, as nothing is remembered of the blocks around it until its chunk comes again. A hand has its own size for each kind of item: a sword is 1.7 times as
  large as on 26.4.1, a flat item 1.1 times, a block three quarters and a bed half. A game draws a stand only while the half block around its feet is on the screen, so at the lower edge a flat item is gone a fifth of a block early and a head
  two fifths. Nothing was changed for 1.8. *Seen* in Mojang's own games. Start: `engine/steps/s777_778/hands.calx`.
- **The back of a sign flat on a wall** is blank up to 1.19.4, whose signs have one side, and can't be written on there. It is seen through what the sign hangs on, such as a fence or glass. One that stands or hangs is turned round for a player
  behind it, but the board of this one would then be at the other side of its block. And who rides in a minecart, or behind somebody else, sees each sign as it was when they got in: their game doesn't say where they are, and only what the server tells of the vehicle does. *Read in code.* Start: `engine/steps/s762_763/signs.calx`.

- **A copper golem statue and a vault take a click, and what the player's own game has there doesn't**, a statue up to 1.21.8 and a vault up to 1.20.4. So a block in the hand is put down beside it for a moment, until the server has answered. For a statue a lectern can be lent, or a
  hopper that points down. Both are thinner than it near the ground, a hopper by 6/16 of a block, so there the aim would go past them and the click would land on what is behind. Neither can be in water, and there are too few for the cracks. Nobody has tried one that is only there while the player aims at its upper part. A vault can be seen through, and the only such block that takes a click is a beacon, which has a single state, the one players meet. *Read in the jars.* Start: `tools/textures/under.js`.
- **You can still put a block in front of a shulker box when you mean to open it**, from 1.9 to 1.10.2 with the pack. From two blocks away, aim at the box for a moment before you click. Refract hides a hopper under the picture to take the click. Sneak to place the block.
  The hopper is hollow, so it goes away as you come close. It goes away too when you dig. With a block in hand the first few hits on the hopper hardly count. *Seen* in 1.9.4 and 1.10.2 ([how long it takes](LEGACY_TEXTURES.md#opening-a-shulker-box)).
- **What is used at the side of a shelf comes a round trip late**: from 1.9 to 1.10.2 always, and from 1.11 to 1.21.8 without the pack, or with it right after the player has turned there. The game takes the click for the trapdoor of wood it is shown, and the engine sends the server the rest once that has answered (`engine/taken.calx`). With the pack a block that is put there in that moment makes no sound for the player, as nobody can tell whether their game has played it. On 1.8 such a click does nothing. Who turns from a side to the front and clicks that fast sees the block in their hand there for a moment. From 1.11 on the pack uses an iron trapdoor there. Up to 1.10.2 even iron takes the click (*read* in all eight client jars).
- **Who clicks a shelf from right in front of it can crawl until the server has answered**, from 1.14 to 1.21.8. The game shuts the trapdoor it is shown, and that lies across the player. With the pack from 1.19 on it is an upper half for many shelves, which is in the way if the shelf stands on the ground, and else a lower one, which is if the shelf hangs as high as the head. *Seen* in Mojang's own games (`a-shelf-right-after-a-turn.json`).
- **A dried ghast in water is as large as a whole block to the game** up to 1.21.5 with the pack, as it lies over leaves. Half a slab is nearer to its form, but the game draws no ground under what can be a slab at the bottom of its block, so there would be a hole around the ghast. *Measured.*
- **One click can use two things when the line loses half of it**, on every version older than the block that took the click. A snowball goes in a decorated pot up to 1.19.4, and another is thrown. An older game sends both halves in the same tick,
  and Calcite takes the second for a click of its own when it comes more than a tick later: now and then from 90 ms late on, nearly always from 120 ms. *Measured* with bots on 1.8.9, 1.12.2 and 1.16.5 (run 52982362068).
  [Calcite #2698](https://github.com/ellipog/calcite/pull/2698) mends it for up to half a second. No released Calcite has that yet. Refract's part is done: it says
  which clicks an older game took itself, or a snowball thrown right behind a door would be taken for the rest of the click that opened it. The nightly plays the stage `late-click` on the Calcite we pin.

### Movement

- **Small blocks an older game has less of, in another pose.** Players who crouch, swim or glide are taken to stand
  (`engine/steps/s777_778/obstacles.calx`), so one who crawls under a hanging lantern is led around it. *Read in code.*
- **A small block an older game lacks puts the player back where there is no room over it**, such as a lantern on 1.13.2 or a candle on 1.16.5 under a ceiling two blocks up. A 26.4.1 player stops there. Refract knows only these blocks and not
  the ceiling, so it first takes the player over the block. After one put back the way goes around it. In a tunnel one block wide there is no such way, and the player is put back 5 to 8 times in three seconds while they walk against it. *Measured* in Mojang's 1.8.9
  to 1.16.5, at 0, 100 and 200 ms. Start: `Obstacles.place`, which would have to know the blocks around.
- **Who is made larger is put back at a door too low for them** up to 1.20.4, seven to eight times while they walk against it (*measured* in Mojang's games). The attribute `scale` came with 1.20.5, and an older
  game takes its own player to be 1.8 blocks high, so it walks in where the server doesn't let them. Only a command or a plugin makes a player larger. A step could stop them at the door as it does before small blocks
  (`obstacles`), if it knew every block around them.
- **A step height, a reach or a size of their own does nothing for the player** up to 1.20.4 (`changed-body.json`, seen on 1.8.9, 1.16.5 and 1.20.4; 1.20.6 has all of it). Those games have fixed numbers for them and no packet that
  changes one. How fast the player digs, how high they jump and how they fall do change (`dig_speed`, `jump_strength` and `weight` in `engine/`).
  - *Step height*: the game stops at a whole block, and the player has to jump. To lift them from here would take a teleport at each block, a round trip after they bumped into it. With a height of less than half a block their game goes up a
    slab and the server puts them back. *Read in code.*
  - *Reach*: the game looks for a block or a mob 4.5 and 3 blocks away and says nothing of one further off, only that the arm swings. So the server can't tell a hit from any other swing, nor when a dig ends. With a shorter reach the
    server turns down what is too far away.
  - *Size*: the player's own box, eyes and pace stay. A mob a plugin made small is shown as its young (`engine/steps/s765_766/sizes.calx`), but not one whose newer look the pack brings: the displays that draw it know no size
    (seen on 1.12.2 in run 52212036745).
- **A player whose weight a plugin changed** climbs ladders and swims as with an ordinary one up to 1.20.4, and so does who wears elytra (`engine/weight.calx`). A level comes a round trip after the move it goes by, so the start of each
  jump is as ever: a quarter of the weight gives 3.2 to 3.5 blocks of 3.7 at 0 ms, and mostly 2.8 to 3.5 at 100 ms. 1.8 has to be told each speed. There a line that comes unevenly makes such a jump jerk, and a heavier player jumps
  nearly as high as ever on a slow one and only comes down faster.
- **Who rides and is turned by the server looks straight ahead again** on 1.16 to 1.16.5. *Seen* on 1.16.5 (run 52279217681). Those games get off with every `position`, so the step seats them again right behind it
  (*read in code*, `send_player` in `engine/steps/s754_755/shift.calx`), and after that they look ahead. Only a command or a plugin turns somebody who rides.
- **1.8 has no off hand.** What is there can't be seen or used, but for a shield, which goes up when the player blocks with a sword (`steps/s047_107/off_hand.calx`). Its inventory has no slot for it, and the game holds one
  thing at a time.
- **A boat in a geyser bobs further up and down on a slow line**, up to 26.1. The server leaves it to the game of who steers to throw it up, and those have no geysers. So `engine/geysers.calx` works out where it is and how fast by
  the time a word comes, and says how fast it goes on. *Measured* on 1.16.5 beside 26.4.1 with 100 ms each way, over 12 blocks of jet: the first top is within a block for a boat with two in it, a horse, a pig and a happy ghast.
  A boat that stays goes between 9 and 17 blocks up then, and between 11 and 15 on 26.4.1. The fall hurts as much.
- **An arrow starts 0.27 blocks lower than a sneaking player's eyes** on 1.13.2 and older, whose player sneaks less deep. The server takes the newer height. *Read in code.*

### Containers and crafting

- **Windows that still open as another one with the pack**, of the 24 kinds in [WINDOWS](../WINDOWS.md). The picture of a window is an item that lies in a slot the window has no use for
  ([how](LEGACY_TEXTURES.md#windows)), so one that uses all of its slots can't have a picture. *Read in the games' own code and files*, and the pictures *seen in Mojang's own game*.
  - The blast furnace and the smoker, up to 1.13.2, are a furnace with their own title. The slots, flames and arrow match. On 1.13 to 1.13.2 each has the recipe book of what it makes (`steps/s404_477/shelf.calx`). The client has one furnace book, so its recipes change as the window opens.
  - The lectern, up to 1.13.2, is the book itself with a page of buttons. Its arrows turn only your own pages. Use the last page to change the shared page or take the book.
    Both furnaces and the lectern count by those controls on 1.13 to 1.13.2. *Seen in all three games*, run 52968949141.
  - A shulker box dyed purple looks like one without a color from 1.11 to 1.12.2, as those games draw their purple one with the pictures 26.4.1 has for that. Up to 1.10.2 it has its own color with the pack (*seen*, run 52479061779).
  - The shulker box, up to 1.10.2, is a chest with its own title. In 26.4.1 it is the picture of a chest too, with the player's own slots one pixel higher.
  - The llama, up to 1.10.2, is a donkey with gray panes. The game draws the donkey into the window by itself, so a picture could only cover what is around it.
  - On 1.8 none of them has a picture, which leaves 11 of 24 there. That game picks a model by item and damage only, so a picture needs an item that nobody ever sees as itself. The slab of old wood
    (`stone_slab` with damage 2) isn't one, though it looks free: the game has a name for its model, but that model isn't among those it loads (`ModelBakery.registerVariantNames`, *read in the 1.8.9 jar*). So it is a
    magenta cube there, also with a pack that has the file (*seen* in Mojang's own 1.8.9 and 1.8.3 with a lantern on it, runs 52225901820 and 52225904828). The minecart with a command block, which only operators get, carries the lantern, which a player sees far more often than any of these windows. The command block itself might do, but it is an icon in the menus of plugins too. *Read in the 1.8.9 code*, not tried. Not free are:
    - the stones with a silverfish in them: they carry the looks of six newer items ([LEGACY_TEXTURES](LEGACY_TEXTURES.md)), and they are in the creative menu, where a picture as large as a window would cover the page;
    - the drawn bow and the cast rod, which are models of their own (`bow` with damage 1 to 3, `fishing_rod` with 1): the game shows the same models in the hand of who shoots or fishes, and a model can't have a part that only a window shows;
    - the barrier and the monster spawner: servers use them as buttons and icons in menus and sell them in shops.

    What there is would go far. All seven windows fit in five models: a gray cover for a slot that the window lacks, the choices with their bar (stonecutter and loom), the rack of the loom with the grindstone, the inside of the nautilus with the
    sheet for a map, and the arrows with the hammer. What isn't wanted of a model lies behind covers. An item is drawn at most 120 dots wide, but a face turned by 45 degrees with `rescale` fills the diagonal of its model, which is 170.
- **What the pictures of windows lack**: the bar of the stonecutter and the loom can't be dragged and takes no wheel up to 1.13.2, since a game tells nobody of either in a chest. The armor stand of the smithing table, the nautilus and
  the map on the cartography table's sheet are drawn by the newer game, not by a picture.
- **The inventory key in a boat with a chest** opens the player's own inventory from 1.12 to 1.18.2. The game says nothing to the server then, unless the player sits on a horse. Who rides a nautilus does, on one that nobody sees
  (`engine/steps/s773_774/ridden.calx`). In a boat that isn't possible, since the player's own game steers it. *Seen in Mojang's own game* on 1.16.5 and 1.18.2.
- **The bar in the saddle of a nautilus** doesn't turn dark for the two seconds until it can dash again, from 1.9 to 1.21.10: only a camel's does, and that one waits longer. *Seen in Mojang's own games.* On 1.8 a nautilus doesn't dash and shows no hearts, as nothing is done there yet.
- **A dialog's long text is typed in the chat** up to 1.21.5, because the line of the anvil that shorter ones are written in has room for 30 to 50 letters. Start: `engine/steps/s770_771/dialogs.calx`.
- **Some clicks with a bundle are answered with the whole window** from 1.17 to 1.20.4: one that finds no room though the bundle has fewer than 64 items, and one on a stand-in that fills a slot with another number of items.
  The game may think of another number than the server, and then something else fits. On a slow connection the player sees an older picture for a moment. *Read in the code* (`engine/steps/s765_766/bundles.calx`).

### Entities

[ENTITIES](../ENTITIES.md) has every entity on every client, with its stand-in, size, name and what is lost. Nothing here throws a client
out. All *read in the client's files* unless it says otherwise.

- **Stand-ins of another size**, *measured* with the table, where the old game has nothing closer that also moves and answers as the entity does: a turtle is a squid up to 1.12.2 and a phantom a bat up to 1.10.2, a bee a
  parrot or a bat up to 1.14.4, a copper golem a villager's child up to 1.20.4, a ravager an iron golem up to 1.13.2, a hoglin a cow up to 1.9.4, a camel a horse up to 1.19.2 so that it can be ridden, a llama a horse up to 1.10.2. Start: `tools/datagen/mappings/fallbacks.txt`.
- **On 1.8 a newer mob is always another one**, with the pack too: an armor stand there wears whole blocks and nothing that moves. Some have a color that helps, such as a fox (a red cat, or a siamese one in the snow), a strider (a sheep in red, and in purple when it is cold) and a wandering trader (a villager in purple). The others stay what they are, as each
  that would look closer does something the real one doesn't: a polar bear as a white wolf or a sheep would be tamed or sheared, and a llama can't be told its color, as a donkey has one skin. *Read in the 1.8.9 jar.*
- **Newer mobs as they really look**: with the pack, the copper golem, bogged, armadillo, creaking, parched, frostbite, happy ghast, breeze, sulfur cube, cushion and both nautiluses on 1.9 and newer, and the cows, pigs and chickens of cold and warm places ([MOB_LOOKS](MOB_LOOKS.md)). So are the wolves of all coats before 1.20.5, wild, angry, tame with a collar, sitting and in armor. They walk and swim as the client's own animations say, and wear their harnesses, saddles and armor. The camel husk is one before 1.21.11, and before 26.1 the young of nearly all mobs have the shapes they got there. Glow squids shine on 1.9 to 1.16.5, where they were squids, and all squids swim with strokes as today's do. One that is scaled (`minecraft:scale`) has its usual size. *Seen in Mojang's own game* on 1.20.1, 1.21.4 and 1.21.10.
- **Up to 1.19.3 those mobs are [on armor stands](MOB_LOOKS.md#on-armor-stands)**, 16 for a player, and 37 more that only these games lack, such as a drowned on 1.12.2 or a warden on 1.18.2. What is missing there:
  - *The rarer tropical fish on 1.9 to 1.12.2* go as the usual one most like them, so the pattern of one in ten isn't its own.
  - *Some ways to sit and lie*: a cat that lies down beside its owner, a fox that crouches and pounces, a panda that rolls or sneezes, and a young panda that sits or lies stand there.
  - *A camel's saddle* up to 1.19.2, and a camel husk's up to 1.21.4. Start: `GEAR` in `tools/textures/mobs.js`, with `like: 'mount'` for both in `TYPES`.
  - *Room for more models on 1.9 to 1.13.2*: helmets and armor of leather can't carry any. An elytra takes what finds no room elsewhere (`SPARE` in `tools/textures/mobs.js`). A fishing rod and flint and steel aren't used yet.
  - *How some things are held*, *seen in Mojang's own game*: a crossbow is held up while it is loaded, an allay's arms hang down while it holds something (to raise them, its parts in the pack have to change), a drowned has its trident over its shoulder up to 1.12.2,
    and a fox a tool upright and a block too large up to 1.13.2. What a panda or a wandering trader holds isn't seen where their stand-in draws nothing in its hand (*read in code*).
  - *The shadow on the ground.* A falling `barrier` draws nothing and casts one of half a block (*read in the 1.12.2 and 1.16.5 jars*). It would be one more entity for each mob, and its box can catch the crosshair. Not tried.
  - *What a rider sees*: who rides a camel up to 1.19.2, or a llama up to 1.10.2, sees the horse that stands in for it, because their own game moves it before the server knows. Who sits or stands on a happy ghast sees a ghast, because the armor stand that has its body is out of sight for them. A game always draws what its player rides, so the ghast could sit on that stand (*read in code*, not tried).
    Everybody else sees the real one.
  - *A bow or food at a mob's left leg, left arm or low head* waits for half a second up to 1.16.1, as those parts are on stands with a size.
  - *A block in a sulfur cube* is smaller than the real one: a head wears it at 0.625 of its size, and the server's own item can't have another. And up to 1.13.2, a cube that jumps with one over the border between two parts of the world,
    16 blocks each way, may hide it until it comes down again, as its outside gets there first (*read in code*, not tried).
  - *What isn't a mob and has no look of its own there*, what is met most first: a glow item frame is a plain one up to 1.16.5, and an evoker's fangs and a llama's spit are something else up to 1.10.2. A stand could wear all three.
  - *Displays*, the text, blocks and items that commands and plugins put up, are names and items on armor stands ([what of them is lost](../ENTITIES.md)). `left` in `tests/harness/lib/display-acts.js` has all that those games could still show of them. [How the rest can be done](DISPLAYS_LEFT.md), with what is measured and decided. With the pack a text has its own size from 1.16 on, and a block from 1.14 on.
    Text that hangs still does so from 1.16 on with the pack ([how](LEGACY_TEXTURES.md#text-that-hangs-still)). It still faces the player where it leans to one side, is inside a block, has letters the pack doesn't have, moves, or rides something. Before 1.16 all of it does, as a text can't name a font there:
    each letter would need a stand and a model of its own, and a menu of 300 letters would be 300 stands to draw, which is worse for the player than text that turns. So text displays stay missing in the count there.
    Where a server's own pack changes the game's letters, only text of the usual size without a shadow has those on 1.16 to 1.19.3. Other sizes and shadows have the letters of the game itself. If the server's letters are wider or narrower than those, the box of a text ends too soon or too late,
    the shadow drifts away from its letters, and the gray box of a name can be there again (*read in code*).
    A flat picture from the server's own pack that hangs still is up to half a block too high from 1.16.2 on, and may show its back, as it is taken for a 3D model. Only the model in that pack tells the two apart. So if Refract ever has that file at hand,
    it can read there which number has a `head` setting. Today it only knows which of its own files the server's pack covers (`textures.theirs`). Start: `by_number` in `engine/steps/s761_762/heads.calx`.
  Start: `engine/puppets.calx`.
- **The boats of newer woods, and the chest in a boat up to 1.18.2**, are the real ones with the pack, on 1.9 and newer ([how](MOB_LOOKS.md#boats)). They don't rock when they are hit, because the game's own boat is hidden by that. A stand could lean over with them, if its
  head were turned for the half second it takes. Who sits on a bamboo raft up to 1.19.2 sits a third of a block too low, as those games only know boats. *Seen in Mojang's own game.* Start: `engine/boats.calx`.
  - *The nearest 16 are the real ones* up to 1.19.3, and the nearest 32 from 1.19.4 (`newer_mobs`). One farther off is the game's own boat of another wood, so the one after those changes its wood as the player comes nearer.
  - *The player's own boat can stand a little askew* for a moment while their line or their game stalls, for a quarter of a second at the fastest turn, and on ice in the first half minute if the line is slower than about 150 ms, until the engine knows how slow it is.
  - *Another player's boat* can have its hull up to a quarter of a block off for some ticks up to 1.21.4, when a packet comes a tick early or late (*worked out*, not seen).
  - *Not tried*: two other players in one boat, which only the engine's tests have, and the lean without an end that hides the game's own boat, on a graphics card from AMD or Intel.
  Without the pack the chest is the game's own on the head of an unseen armor stand in the back seat, three fifths as wide as the real one. When another player steers, it leads the boat a little in a fast turn, because these games ease a boat's turn longer than
  a stand's. Start: `engine/steps/s758_759/chests.calx`.
- **A mannequin before 1.21.9** is a player with its skin, gear, pose and name. From 1.19.4 on the name and the line below it are those of two armor stands nobody sees, each as high as in the newest game (*seen* in 1.19.4 to 1.21.8 beside 26.4.1, scene `mannequins.json`, run 52294884998). Up to 1.19.3
  a game has nothing that lifts a stand but a potion cloud, which nobody sees without a radius. So on 1.15 to 1.19.3 the line is the figure's own name, just where it is to be, and the name above it is on one or two clouds, at most a sixteenth of a block off. Up to 1.14.4 a figure in the pose of crouching has a
  name so faint that nobody can read it, and up to 1.12.2 a team has room for 32 letters. There both are on clouds, as near for a figure that stands. Over one that crouches they are a quarter of a block too high on 1.14 to 1.14.4, and the line is an eighth too low before (*seen* in 1.9.4 to 1.19.3 beside 26.4.1, runs 52447194480 and 52449198607).
  1.8 has no clouds and leaves the line out. A name that is only for who aims at the figure shows then, also to who aims at one right behind a wall, as Refract doesn't know the blocks
  in between. With F1 the names stay, because these games hide a player's name with the hand but not a stand's. A skin the server knows by its owner's name or UUID alone comes from Mojang, as in the newest game, but there the server asks (*seen* on 1.8.9 to 1.21.8 beside 26.4.1, scene `mannequin-skins.json`, runs 52364720035 and 52364724952, the second at 100 ms). Somebody Mojang doesn't know has the same one of the game's own skins as in the newest game, but up to 1.19.2 only Steve or Alex, as those games have no other. A skin Mojang hasn't signed shows as Alex, since these games refuse one
  for a player (`PlayerInfo.createSkinLookup`, 1.21.8 jar), and so does one from a server's resource pack, which they can't put on a player. A team the server puts a mannequin in isn't followed.
  Start: `engine/steps/s772_773/figures.calx`, `engine/captions.calx` and `engine/skins.calx`.
- **A cushion before 1.19.4** is found by a click a whole block high. With the pack it looks like itself from 1.9 on, and without it is falling carpets, one on the other. 1.8 has one of them, a quarter as high as it should be, and on a fence it floats half a block above it (*seen* in 1.8.9, run 52230575360). One that a command lifts into the air sinks again there (*seen*, run 52260549535). Laid on a
  carpet, it takes that one out of the client's view until its block is told again, on 1.8, and from 1.13 to 1.17.1 if it has the same color (*read in the 1.9.4 and 1.12.2 jars*). Under a whole
  block it is dark, since these games light a falling block from the block its top is in.
- **A thrown potion can lose its colour** on 1.9 to 1.9.4. Vanilla has the same fault.
- **An evoker's fangs don't snap shut** up to 1.10.2, where they are a skull half as large. With the pack they could look like themselves from 1.9 on. Start: `engine/steps/s210_315/fangs.calx`.
- **1.8.0 shows flames** on fish, fangs and the lines of a text, which newer 1.8 games don't, until the player has clicked on one of their stands. Only then does Refract know that it is 1.8.0. Until then the picture of a whole newer block is black there
  where a solid block lies on top of the free place beside it (*seen*, scene `beside-newer-blocks.json`, run 52189336837): that game takes a stand's light from the height of its eyes.
- **A wind charge is a shulker's bullet** from 1.9 to 1.13.2, with the pack too. The bullet flies as straight and can be hit back, but only by who aims right at it, where 26.4 takes a hit from up to a block beside it (*seen in Mojang's own game*, run 52395908194). Its picture is the one of a real bullet, and a game draws it also when it is told that nobody sees it.
  From 1.14 on a snowball with an empty model carries what the pack shows. Before that a snowball has no item of its own, so it can't be hidden ([notes](../steps/notes/s404_477.md)).
- **Without the pack, a bucket of sulfur cube or powder snow seems to take up water for a moment** up to 1.21.1 and 1.16.5 respectively. On 1.8 this happens with the pack too. In run 53051995430 the hole lasted 395 to 618 ms on 1.8.9 at 100 ms each way.
  Milk starts a drink, water and lava spill, and a boat would look like a boat. From 1.21.2 to 26.1.2 even without the pack a boat can look like a bucket (`item_model`), so the water stays put. Before, it disappeared for 316 ms on 1.21.4 and 429 ms on 26.1.2 (run 53054359340).
  *Seen in Mojang's own game* (run 53056654063). A boat burns, so when you shift-click the bucket at a furnace it shows up as fuel for 452 ms on 1.21.4 and 589 ms on 26.1.2 at 100 ms each way. The server puts it in your inventory. The cube and its name stay with it.
- **A trident in the air is an arrow** up to 1.12.2, with the pack too. Which of its three pictures an arrow has goes by its kind, all of them are in use, and it is drawn also when nobody should see it. A thrown item would show a trident, but doesn't stay in what it hits. *Read in the 1.12.2 jar.*
- **A wind charge can't be hit away** on 1.8, where it is a snowball. A click goes through a snowball there (`Entity.canBeCollidedWith`, *read in the 1.8.9 jar*), and what can be hit in the air burns.
- **A wind charge is a little darker from below** on 1.19.4 to 1.20.4, with the pack, as those games shade an item by the side it is on (*seen in Mojang's own games* beside 26.4.1, run 52381040381). In water it leaves no bubbles on 1.14 to 1.19.3 (*seen*, run 52453039152). Up to 1.14.4 less shines through its wind, and on 1.15 to 1.19.3 there is a thin dark line between two sides of its core for who is nearer than three blocks (*seen*, run 52461556884).
  A model for each side alone wouldn't lean. A stand can hold one in each hand and one on its head, so that needs one more stand for each charge. Start: `ALONG` in `engine/textures/bones.calx`.
  On 1.19.4 to 1.20.4 a right click does nothing for a fifth of a second while one is right before the player, as the game thinks they clicked on the box that lets them hit it. And beyond 32 at a time for a player they are the stand-ins they were before (*both read in code*). Start: `engine/charges.calx`.
- **A wind charge shines purple in your hand** through 1.16.5, and without the pack through 1.20.4. A bottle o' enchanting always shines (`ExperienceBottleItem.isFoil`, *seen* on 1.19.4, 1.20.2 and 1.20.4, run 52386027129).
  With the pack on 1.17 to 1.20.4 it goes as an empty map. Your arm swings at once and the stack gets smaller when the server answers. Empty maps show the same timer for half a second. You can still use them.
  We chose the map because the count is late for a moment and the bottle shines all the time. *Seen* on 1.17.1, 1.18.2, 1.19.4 and 1.20.4 at 100 ms each way (runs 53050044494 and 53050236507, scene `throwing-wind-charges.json`).
  Through 1.16.5 the game would make a map at each throw (`EmptyMapItem.use`, *read in the jars*).
- **Every salmon is of the same size** from 1.13 to 1.20.4, though 45 in 95 should be half as large or half as large again (`Salmon.finalizeSpawn`, *read in the 26.4.1 jar*). Those games know one size, and a server can't send another before 1.20.5. The pack could show those 45 with displays, as it does the mobs these games lack.
  But then nearly half the fish of a river would be an invisible mob with a display on it, where the game now moves one fish by itself. So they stay as they are.

### Seen in tests, and not understood

- **A hit that didn't hurt a llama** on 1.21.1, once, in the bots' `husbandry` with packs (run 51341940223). It passed when it was played again at once, and seven times of seven after that.

### Interface

- **Some sounds have a poor stand-in**: [SOUNDS](../SOUNDS.md) has them all. Since [the pack has newer sounds](LEGACY_TEXTURES.md#the-newer-sounds) this is about
  players who say no to it, about their first visit, about those on 1.8 who put the pack in themselves, and about [the largest music discs](LEGACY_TEXTURES.md#the-largest-discs): a player on 1.20.2 or older hears an old one the first time, and all of them as they are from the next visit on. On 1.19 to 1.19.4 the music of cherry groves comes with them.
  That takes a pack of up to 42 MB in those games, and it is made only with the room all other packs leave, so with a server's own pack of more than about 9 MB the discs stay as they were.
- **Long music and the hum of the Nether aren't in the pack of 1.18.2 and older**, so a plugin or a command that plays them there gets a stand-in or nothing. No server sends them by itself: the newest game plays them for the biome one is in, and an older one plays its own music there.
  It is the music of cherry groves, of swamps and of the deep dark up to 1.18.2, and of meadows, snowy slopes and lush caves up to 1.17.1, 2 to 4.3 MB each. Up to 1.15.2 it is also the hum of the five biomes of the Nether, 2.5 MB together, and up to 1.12.2 that under water and the music there, 3.8 MB. These games hold one pack, so
  every player would download all of it before they come in, 15 MB more on 1.14.4 and 19 on 1.12.2. And it takes room from a server's own pack: with the hums alone the sounds would fit on every version beside one of 12 MB, not 12.5 (`has_room` in `engine/textures/gathering.calx`). *Measured.*
  The larger pack with the discs could have them too (`ALONG` in `tools/textures/sounds.js`). But then everybody who has heard one of those discs downloads 11 to 15 MB more from 1.15 to 1.18.2, 45 instead of 33 on 1.16.5, for what only a plugin or a command plays there. A larger pack of their own, for those who have met that music, would be a third one for each version beside the usual one and that with the discs, and one with both.
  The only way that costs nobody else anything is a pack with all of it that is made only when a plugin has played one of these 15 to somebody. It is taken up when Sounds is the last thing left on those rows.
- **What an older game still doesn't see of the world**: drops from dripstone up to 1.16.5, which are of what is above it, and the server only says where they fall. And up to 1.20.4 the dust under a mace farther away than the player
  could reach: the host names no block out there, since that could tell what is hidden.
  *Read in code.* Start: `LEFT` in `tests/harness/lib/world-events.js`, and `engine/world_events.calx`.
- **What the pack's sounds don't reach**: what a player digs and steps on, and from 1.9 on what they place, which a game plays by itself.
  *Read in code*, with [the ways around it that don't work](LEGACY_TEXTURES.md#the-newer-sounds). What could help is a stand-in that sounds alike for more blocks. Start: `tools/textures/match.js`.
- **A sound that Refract plays for a mob stays where it began**, on the versions whose game can't have it go along: a bee's hum up to 1.14.4, for the four seconds of its recording. The wind on a happy ghast and the water around a nautilus are told to stop when they do, but 1.8 to 1.9.2
  know no such word, and go on for up to 12 and 6 seconds. Up to 1.16.5 a minecart rolls under water as it does on land. *Read in code.* Start: `engine/voices.calx`.
- **Newer blocks that make a sound by themselves are silent**, as the newest game does that by chance for the blocks around the player, and no server sends it: a beehive that drips up to 1.14.4, a respawn anchor up to 1.15.2, dripstone that drips up to 1.16.5,
  a trial spawner up to 1.20.2, a vault up to 1.20.4, a creaking heart, hanging moss, an eyeblossom, fireflies, sand, dead bushes and dry grass up to 1.21.1 to 1.21.5, and poplar leaves and ice after that. No fireflies come out over their bush at night either, up to 1.21.4. The packs have these recordings. *Read in code.* Start: `engine/steps/s777_778/smoke.calx`, which does this for campfires, candles and soul fire, with the pack.
- **What shines in a slot.** Through 1.15.2 a lodestone compass needs the shine of an enchantment. Up to 1.20.4 it needs it too when it has lost its target. A debug stick needs it through 1.12.2 and an end crystal on 1.8.
  The empty enchantment has no line in the tooltip. It turned the compass name aqua (run 53053660411), so the stack gets its name in white, in the player's language from 1.16 on. Both come off again in creative (`unseen.calx`). A knowledge book on 1.8 stays an enchanted book. A plain book would stack to 64.
  An ominous bottle shines in the hand on 1.9 to 1.10.2. A bottle of water would lose the color too. *Seen* on 1.8.9 and 1.9.4 in run 53050712785.
- **What a player reads and sees, played but not mended.** *Seen in Mojang's own games* on 24 December 2026, with the `read-*` and `see-*` scenes in `tests/harness/scenes`:
  - Honey looks like a bottle of water on 1.9 to 1.10.2, in the player's own hand, and everywhere without the pack. *Seen* on 1.9.4 and 1.10.2 (runs 52259143587 and 52259147057). A stack there only has a color by an effect, and with one it shines purple, which turns honey pink (run 52255794195).
  - A copper torch burns orange up to 1.21.8, and green in 26.4 and from 1.21.9 on. The game makes the flame by itself, for the torch it shows there. *Seen* on 1.21.3 to 1.21.8 (run 52182758217). The torch of the soul burns blue, so it is no nearer.
  - The darkness of a warden is a blindness that comes and goes up to 1.18.2, every four seconds as on 26.4.1, and never while one walks (`engine/steps/s758_759/dark.calx`). It shows less than 26.4.1 at its darkest, for half as long, and the whole view in between, where 26.4.1 shows 15 blocks. The icon comes and goes with it, and the inventory has no Darkness with its time. Those games have nothing that is less dark: what closes in 15 blocks away for longer than a moment has to be told again every tick, and flickers.
  - Up to 1.20.4 a stack without a tooltip leaves a small empty box, and it can't get smaller. Those games always draw the name, and count how wide the box is from 0 up, so a font with letters of less than no width doesn't help either (*read in the 1.16.4 and 1.20.3 jars*).

### Joining and tags

- **Older players stay behind when a Calcite network sends its players on**, and are out when the server crashes, where those on 26.4.1 are kept ([why](CALCITE_LIMITS.md#what-the-host-controls)). Networks come with Calcite 1.2. Both take work in Calcite: the process that holds the connections has to be told what to
  write to each version, or leave that to the server. From 1.20.2 on a game can go back to configuration in play. An older one would have to be shown a new world, as it is now when it changes dimension. *Read in code and docs.* Start: `Translated` in Calcite's `src/server/proxy.calx`.

- **Real accounts.** Mojang's own client has joined and stayed on all 52 versions offline, and from 1.16.5 to 1.21.11 in online mode too, but for 1.19.3 and 1.19.4, with [a made-up player and a login service of ours](REAL_CLIENTS.md#on-a-server-in-online-mode).
  A real account was tried by hand on four releases ([real-client checks](TESTING.md#real-client-checks)). The other versions have only bots in online mode, as their game takes no login service but Mojang's. 1.21.2 was never started: it shares its protocol with 1.21.3.
- **Join time.** Building the chain was the slowest part. On 1.8.9 it came to 8.5 million loop turns in one call, the first configuration
  frame (`custom_payload`). On one of GitHub's machines Calcite stopped that call at 21.7 ms, and the player was out. Now no call of a login takes
  more than 0.6 million (*counted*), or 1.7 ms there (*timed*, run 51252868890). What takes longest now comes right after it, the biomes: 1.4 to
  4.5 ms on GitHub's machines with 120 of a data pack (*timed*, run 51629282152). Three steps still take each
  biome apart (`s777_778`, `s773_774`, `s768_769`). The aim is 1 ms a frame.
  Without a data pack the longest are the server's tags, 1.6 to 1.7 ms, and up to 1.20.1 the play `login`, 1.7 to 1.9, which takes the tags the rest of the way (*timed* in 180 joins on 1.8.9, 1.12.2 and 1.16.5, run 53021301553, in processor time).
  Each step takes little of that. A game up to 1.12.2 gets neither tags nor commands, so both end early for it and its `login` takes 0.8 to 1.0 ms. By the clock, with Mojang's game drawing on the same machine, the tags took 1.8 to 5.7 ms (run 53019032997).
- **A full box of enchanted gear put down in creative mode** takes 1.54 ms on 1.12.2, down from 2.68 (232,000 loop turns, down from 410,000), and 0.28 ms on 1.8.9, down from 0.30. On 1.11.2 it takes 1.59 ms. The aim is 1 ms and `slowest.js` allows 2.
  On 1.12.2, putting nine pieces of gear in the hotbar went from 1.44 to 1.18 ms in all. Opening a chest of 27 with 36 more in the player's inventory went from 5.15 to 4.53 ms (*timed* on the same machine, run 53052751161).
- **Opening the same chest again on 1.12.2** takes 3.29 ms, down from 3.86 (542,000 loop turns, down from 642,000, run 53058109545). Refract keeps up to 24 lines of lore just for that window packet.
  In two visits of 103 and 159 seconds, the items in windows, single slots and equipment cost 11 to 13 ms per player on 1.8.9 and 1.12.2. Keeping stacks between windows could have saved at most 1 to 3 % of that (*timed* in replays, run 53055337628).
- **A fault in a translation costs that player the connection**, and it stays that way: they can join again within seconds, and we know of no such fault in ordinary play. Dropping only the packet (`std.panic.isolate` in Calx) would cost each call 0.5 to 2 % (*an estimate*) and is only right
  for code that changes nothing outside itself, as a copy of the memory before each packet costs far more. Sending them through a loading screen instead costs nothing per packet, but Calcite would have to start that one connection again as at a hot restart, at most once a minute, and we would have to keep their login for it.
  With [Calcite #2700](https://github.com/ellipog/calcite/pull/2700) five such faults in a minute no longer turn Refract off for everybody, unless the calls ran out of time. No released Calcite has it yet. Once one does, say in [the plugin's README](../../plugin/README.md#keep-refract-running) which.
- **Windows gains less from the profile** the plugin is compiled after, 8 to 18 % of a call against 14 to 28 on Linux ([numbers](TESTING.md#what-a-profile-gives)). It isn't for want of one of its own: with that it gained 1 to 2 % more, within the noise.
  What else it is wasn't looked at.
- **A chunk is translated once for each player**, also for two of the same version who stand beside each other, and it stays that way. *Measured* on 28 December 2026 with 20, 50 and 100 players of seven versions
  ([the evenings](TESTING.md#many-older-players-near-each-other-and-far-apart)): somebody of the same version had got the very same bytes before for 41 to 81 % of the chunks, but for at most 4 % within the last second and for at most
  30 % within the last ten. So a store for everybody has to be large. One of 64 MiB would have had 8 to 14 % of them in a usual evening, 28 to 34 % in a village and 1 to 9 % far apart. Chunks are 30 to 42 % of Refract's time in a usual evening and 2 to 5 % in
  a village. That comes to 0.2 ms of a tick of 45 with 20 players, 0.9 of 119 with 50 and 5 of 298 with 100, before what the store itself costs. It would also need something new in Calcite, where each player's translator has memory of its own, and
  the steps that remember something about a chunk for their player would have to do that part anyway.
- **Small costs that were seen and left**, each under 1 % of an evening: the copy of the routes in `hear_packs`, `spare_packs`, `keep_steady`, `note_checksums`, and the loop over biomes in `s777_778/chunk.calx`.
- **Newer clients on an older server** are not supported. Add routes as protocols appear beyond the server. The steps that lead up
  don't make a general implementation.
- **Many players at once** are *measured* with bots: 20 to 100 for some minutes and 100 for an hour ([what they cost](TESTING.md#many-older-players-near-each-other-and-far-apart)), and 100 who
  [join in the same second](TESTING.md#everybody-joins-in-the-same-second). Left: 100 on a machine that is large enough, with the players on another one.
- **What Calcite does around each packet** was the next largest cost with many players, 17 % of the server's thread with 50 in a village (*measured*, run 52967588701). [Calcite #2694](https://github.com/ellipog/calcite/pull/2694) made each call cheaper and is merged.
  With [Calcite #2712](https://github.com/ellipog/calcite/pull/2712) one call answers all the packets a player is sent in a tick. *Measured* with both halves (run 52995582593): a whole tick with 50 in a village takes 47.2 to 36.2 ms and 54.2 to 46.2, and beside Calcite b4b0c85c, which has neither, 33.1 to 24.5.
  With 20 in a usual evening it is within the noise. Once a Calcite with it is pinned in `plugin/get-sdk.sh`: call the SDK's `connection_frames` in place of `connection_frame` in `plugin/refract_plugin.calx`. An older Calcite answers that it doesn't know it, and gets one packet a call as before.
- **Translating several players at the same time** was tried in Calcite's core on top of #2712: up to four, on threads of their own, with nothing shared between two calls. With 50 in a village a whole tick took 25.4 to 22.3 ms and 36.5 to 31.4, its slowest hundredth
  as long as before, and in a usual evening with 20 or 50 it took nothing less (*measured*, run 53014476740, on four cores that the players' bots use too). That is too little for threads in there, so it was left.
- **A chunk that took more than 20 ms now and then** is probably gone, which more evenings have to show. It was *seen* 13 times in 86 evenings of bots on GitHub's
  machines, among 268 million calls: chunks of 27 to 37 KB to players on 1.16.5, 1.20.1, 1.21.1 and 1.21.8 that took 25 to 53 ms, though a
  chunk in flight is at most 74,000 loop turns, far below a millisecond ([how](TESTING.md#the-slowest-call)). Until 24 December 2026 Calcite also counted the time in which the machine let something else run on that processor.
  It no longer does (Calcite #1738). That this was the cause is *suspected*, not shown. Since then: some 92 million calls, as many as in 29 of those
  evenings, and none over 20 ms, also with 50 and 100 older players at once (run 51579746916). It came once in 6.6 evenings before.

### Tools and tests

- **The Windows library hasn't run on a processor without AVX2.** It is built the same way as the Linux one, which [has](TESTING.md#on-a-processor-without-avx2). qemu's user mode
  runs Linux programs only, so it takes such a computer, or a whole Windows inside qemu.
- **The Linux ARM64 library is only played in drag and drop**, on GitHub's machines: every version joins once, and a restart. The 52 whole sessions and Mojang's own client run on x64 alone, and how long
  a call takes on a small ARM machine isn't measured. Start: `sessions` in `.github/workflows/release-file.yml`.
- **Five of the nine evenings aren't played without the pack** on 1.20.6 and from 1.21.5 on, and none on 1.21.3, 1.21.6, 1.21.10, 26.1.2 and 26.3. The four that were showed nothing new. [EVENINGS](EVENINGS.md#the-scenes) has the list.
- **The audit of meanings** asks of every number in a packet whether it still says the same to an older game. [Every entity](TESTING.md#every-entity) does it in `ci` for the data of each mob and boat, with the pack and without, and
  [`semantics.js`](TESTING.md#the-meaning-of-every-field) for one step at a time, when somebody runs it. Read against the jars in December 2026 and in order: map colors, `craft_progress_bar`, types of command arguments, the `MC|*` channels, `edit_book`,
  paintings and orbs, what comes with the login, biomes with a particle the client lacks, world events, and the numbers in the engine's own tables. Not in a check yet: what a mob does with a number that is no mood, such as a ravager's roar.
- **Where two biomes meet**, the colors of grass, leaves and water change in steps of four blocks up to 1.14.4, and not in a frayed line. 26.4 sends a biome for every block. The chain keeps one for every four, as 1.15 to 26.3 have it, and those games fray them
  by themselves, a block or two beside the server's line (*read in code*). Start: `biomes` in `engine/steps/s498_573/world.calx`.
- **A real account behind a Velocity** is not tried. Bots on every version from 1.13 are, and Mojang's own client on 20 of them, with a login service of ours
  ([Behind Velocity](TESTING.md#behind-velocity)).
- **An error in the game's own log**, on 22 December. A visit goes red on such a line, and nothing leaves it out on most versions. The other parts of those visits passed.
  - The sound engine at a change of world: `Stop: Invalid name parameter.` It is the game's own on 19 versions from 1.14 to 1.21.8, where it no longer turns a visit red ([REAL_CLIENTS](REAL_CLIENTS.md#the-tour)). *Suspected* to be on
    every version from 1.14 on: the others changed worlds 200 times each on Mojang's own server and didn't say it (run 51243011228), but on those that did it was often once in 200. 1.21.4 logged it in a visit (run 51067464342), as the player
    went into the Nether, and not on Mojang's own server in 400 changes. There 1.15 said it once from the thread that draws too, and that is still an error to us.
    Start: `SOUND_ENGINE` in `tests/harness/lib/real-client/logs.js`. A version goes in when it has said it with no Refract near.

## Translation and multiplayer checks

On Windows x64 with a release build of Calcite `d33a4341`, the one-file
plugin passed the [gallery](TESTING.md) and 318 local-session checks across
52 protocols. The initial run passed 936 offline gameplay stages. After the
final numeric button and trapdoor adjustment, all 11 affected protocols
passed another 198 stages.

The previous translator failed 8,129 block and 1,616 inventory checks when
counting each source and client protocol pair separately. The revised build
passed all 1,967,680 block updates and 87,620 plain inventory stacks.
The [sweeps](TESTING.md#block-state-and-inventory-sweeps) describe what is
checked and where a stand-in is still approximate.

Three rounds of ten simultaneous joins passed. Separate tests added one player
every 250 ms on a fresh flat world at each size. Groups of 10, 50, 100 and
200 players passed player list, group chat, keep-alive and disconnect checks
with zero reported translator faults. These tests rotated ten protocols from
47 to 775. Heavy play is measured with
up to 50 ([what they cost](TESTING.md#what-older-players-cost)), real accounts at these player counts are not.

## One-file install

The default install uses `plugins/` on [Calcite #1368](https://github.com/ellipog/calcite/pull/1368).
The [compatibility matrix](../COMPATIBILITY.md) includes earlier runs on
a host with #1329 and [Calcite #1333](https://github.com/ellipog/calcite/pull/1333).
The initial Windows run passed 27 of 29 complete gameplay sessions. Clients 1.15.1
and 1.20.1 timed out during configuration on some attempts. The same issue affected
1.14 and 1.14.1. Earlier reports labeled 1.14.2 actually sent protocol 477 (1.14).
After the handshake correction, three runs announced 485 and completed all 18
stages with clean disconnects. The 1.14.3 and 1.14.4 runs also passed.

After [#97](https://github.com/TrygveDev/refract/pull/97), the four affected clients
each passed three complete sessions with the original 10 ms frame limit on Windows.
All 216 stages passed, including a 20-second stay with a keep-alive and a clean leave
on each attempt. These are the runs recorded in the chart.

The same four clients also joined one server together in three rounds at 10 ms and
three rounds on the proposed [20 ms host](https://github.com/ellipog/calcite/pull/1341).
Each round used a fresh server. All clients received chunks and a keep-alive and left
cleanly. These concurrent probes cover joining and idling, not full gameplay under load.
See [how to repeat both checks](TESTING.md#direct-plugin-sessions).

All four protocols from 26.2 to 26.4.1 completed all 18 stages in a direct run on
Windows with the default limits and a 20-second idle. Two earlier runs on 26.3 and
26.4 exceeded the host's 50 ms wall-clock safeguard during concurrent builds.
Both passed three subsequent sessions each, including the combined host build with
the proposed admission callback and frame limit. Keep the wall-clock failures in
mind when testing under load.

### 1.8 through 1.13.2

The 14 remaining protocols completed all 252 offline stages on Windows using a
release host with frame timing enabled and the original 10 ms allowance. Each
client received a keep-alive during the 20-second stay, loaded three new rows of
chunks while exploring and disconnected cleanly. In a separate test, two groups
of seven clients each joined a fresh server three times. All 42 connections passed.

Before the startup optimizations, the slowest frame in these full sessions was
the first 1.11 configuration packet (24 bytes, 9.43 ms wall time). The two
concurrent groups peaked at 8.29 ms and 7.79 ms. With compression disabled,
one of two additional 1.11 joins failed at the original 10 ms limit.

After splitting setup across login and configuration, indexing the embedded
mapping directory reduced the median first configuration call from 2.62 to
2.13 ms in ten alternating pairs of fresh 1.11 joins with compression. The
median sum of compression, success, first configuration, tags and play login
fell from 18.23 to 16.83 ms. Both uncompressed joins on each build passed.
These measurements are from one Windows host. They do not establish a worst
case under load or guarantee a 1 ms callback.

## Direct plugin verification

The harness targets one Calcite 26.4.1 server protocol, 779. Its offline session covers
login, spawn, chunks, movement, chat, blocks, inventory, entities, containers, weather,
signs, tab list, damage, death, dimension travel, exploration, idle and clean disconnect.
Run `node tests/harness/bin/refract-e2e.js --task direct` after building the plugin.
The 26.2 and 26.3 probes check initial play and chunks separately. The 26.4 bot also
tests game rules. The initial 26.2–26.4.1 online suite passed all 28 checks twice.
The control without #1350 passed 20 checks including explicit pre-key refusals.

The extended Windows x64 development host with #1329, #1333 and the full
#1350 exchange passed 268 online checks across all 52 protocols at the
default compression threshold, then passed all 268 with compression disabled. Each protocol used a fresh
local session identity and had to reject an invalid session before play.
A valid session had to return the verified UUID, load terrain and exchange chat.
[Real-client checks](TESTING.md#real-client-checks) cover four releases on the development host.
A release build on Calcite `d475bfa0` with #1329 (`269e0609`) and #1350 (`c8764993`)
passed all 318 online checks across 52 protocols using only `plugins/refract.calcite`.
It used the default capability policy from #1368 without #1333. Separate controls
verified that an explicit packet denial and strict mode without trust both blocked
the plugin. The full gameplay suite in online mode remains unverified.

In a concurrent four-server offline run, 51 sessions passed. Protocol 485
disconnected during idle on a 54.31 ms wall-clock call (50 ms limit). Three
subsequent full 485 sessions passed. The final combined build passed all 936
offline stages, including keep-alive and clean exit on every protocol. There
were no parser or handler errors. The 24-byte first configuration call for
1.11 measured 2.17 ms. All 42 joins in six additional seven-client rounds for
1.8–1.13.2 passed. The slowest frame in those rounds took 8.79 ms.

These runs kept the original 10 ms allowance. They do not guarantee every
frame will finish inside 10 ms of wall time. The full parallel run included
a 10.15 ms play login on protocol 47 and a 14.49 ms play frame on 578. Neither
triggered a host fault.

An earlier Windows x64 run on Calcite `e62cab00` with a 25 ms grant passed all 18 stages and a clean leave
for each release protocol below. The idle stage was shortened to 400 ms for this run.
These bot sessions cover the listed actions. They did not exercise vanilla rendering or real accounts.

| Protocol | Client | Protocol | Client | Protocol | Client |
|---|---|---|---|---|---|
| 573 | 1.15 | 757 | 1.18.1 | 767 | 1.21.1 |
| 575 | 1.15.1 | 758 | 1.18.2 | 768 | 1.21.3 |
| 578 | 1.15.2 | 759 | 1.19 | 769 | 1.21.4 |
| 735 | 1.16 | 760 | 1.19.2 | 770 | 1.21.5 |
| 736 | 1.16.1 | 761 | 1.19.3 | 771 | 1.21.6 |
| 751 | 1.16.2 | 762 | 1.19.4 | 772 | 1.21.8 |
| 753 | 1.16.3 | 763 | 1.20.1 | 773 | 1.21.10 |
| 754 | 1.16.5 | 764 | 1.20.2 | 774 | 1.21.11 |
| 755 | 1.17 | 765 | 1.20.4 | 775 | 26.1.2 |
| 756 | 1.17.1 | 766 | 1.20.6 |  |  |

## Step evidence

Earlier rows record how individual steps were originally checked. References to the
old proxy are historical. The current test path is the plugin.

| Step | Versions | Down | Up |
|---|---|---|---|
| s047_107 | 1.8 to 1.9 | | |
| s107_108 | 1.9 to 1.9.1 | | |
| s108_109 | 1.9.1 to 1.9.2 | | |
| s109_110 | 1.9.2 to 1.9.4 | | |
| s110_210 | 1.9.4 to 1.10 | | |
| s210_315 | 1.10 to 1.11 | | |
| s315_316 | 1.11 to 1.11.2 | | |
| s316_335 | 1.11.2 to 1.12 | | |
| s335_338 | 1.12 to 1.12.1 | | |
| s338_340 | 1.12.1 to 1.12.2 | | |
| s340_393 | 1.12.2 to 1.13 | | |
| s393_401 | 1.13 to 1.13.1 | | |
| s401_404 | 1.13.1 to 1.13.2 | | |
| s404_477 | 1.13.2 to 1.14 | | |
| s477_480 | 1.14 to 1.14.1 | | |
| s480_485 | 1.14.1 to 1.14.2 | | |
| s485_490 | 1.14.2 to 1.14.3 | | |
| s490_498 | 1.14.3 to 1.14.4 | | |
| s498_573 | 1.14.4 to 1.15 | | |
| s573_575 | 1.15 to 1.15.1 | passthrough, matching packet tables | passthrough |
| s575_578 | 1.15.1 to 1.15.2 | passthrough, matching packet tables | passthrough |
| s578_735 | 1.15.2 to 1.16 | verified end to end: mineflayer 1.15.2 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain (with the local harness patch `s754_755` needs). Schema-checked: a vanilla 1.16 capture translates with 49,665 of 49,665 play packets valid in 1.16 before and 49,674 of 49,674 in 1.15.2 after, every chunk, section, biome, stack and block state walked and paired by name with its source; a mineflayer 1.15.2 client through the proxy (patched locally to log into a 1.16 backend) on vanilla 1.16 passed the whole bot session and a trip to the Nether with a piglin, hoglin and strider. The codec's dimension types as 1.15.2's numbers (a type it lacks by its sky light and ceiling), a world change of the same number through another, spanning chunk longs and heightmaps, lightning as a weather entity, equipment one slot a packet, metadata indexes, new mobs as stand-ins, RGB text and hover contents, attribute keys, the UUID argument, smithing recipes and the smithing screen, custom statistics, menus, enchantments, biomes, block state, item, entity, particle and sound IDs; unit-tested packet by packet | written where the client sends something that changes: `use_entity` (sneaking, from `entity_action`), `abilities`, `update_jigsaw_block`, item IDs in stacks; unit-tested; the rest not written |
| s735_736 | 1.16 to 1.16.1 | verified end to end: mineflayer 1.16 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain (with the local harness patch `s754_755` needs). Schema-checked: a passthrough, as the two server jars differ in no class but `DetectedVersion` (every class compared) and their data reports are equal; a vanilla 1.16.1 capture translates with 57,961 of 57,961 play packets valid in 1.16, byte for byte unchanged; a mineflayer 1.16 client through the proxy (patched locally to log into a 1.16 backend) on vanilla 1.16.1 passed the bot session without the console stages | unit-tested: a passthrough |
| s736_751 | 1.16.1 to 1.16.2 | verified end to end: mineflayer 1.16.1 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain (with the local harness patch `s754_755` needs). Schema-checked: a vanilla 1.16.2 capture translates with 60,300 of 60,300 play packets valid in 1.16.1, every chunk, section, biome, stack and block state walked and paired by name with its source; a mineflayer 1.16.1 client through the proxy (patched locally to log into a 1.16 backend) on vanilla 1.16.2 passed the whole bot session and a trip to the Nether with piglins and a brute. The 1.16.2 codec, dimension and biomes as 1.16.1's, section updates as chunk ones, piglin metadata, the brute as a zombified piglin, block state, item, entity and sound IDs; unit-tested packet by packet | written where the client sends something that changes: the recipe book (`crafting_book_data` as `displayed_recipe` or four `recipe_book`), item IDs in stacks; unit-tested; the rest not written |
| s751_753 | 1.16.2 to 1.16.3 | schema-checked: a passthrough, as the two server jars differ in no network class (every class compared) and their data reports are equal; a vanilla 1.16.3 capture translates with 52,573 of 52,573 play packets valid in 1.16.2, byte for byte unchanged; a mineflayer 1.16.2 client through the proxy (patched locally to log into a 1.16 backend) on vanilla 1.16.3, and on vanilla 1.16.5 through `s753_754` too, passed the bot session without the console stages; against Calcite 26.4.1 through the whole chain, a mineflayer 1.16.2 client passed all 18 `refract-e2e` stages (with the local harness patch `s754_755` needs) | unit-tested: a passthrough |
| s753_754 | 1.16.3 to 1.16.5 | schema-checked: a vanilla 1.16.5 capture translates with 63,848 of 63,848 play packets valid in 1.16.3; `edit_book`'s hand becomes the inventory slot 1.16.5 reads (the selected hotbar slot, followed from `held_item_slot`, or 40); a mineflayer 1.16.3 client through the proxy (patched locally) on vanilla 1.16.5 passed the bot session without the console stages and edited books in hotbar slot 3 and the offhand, which without the step stay unedited; against Calcite 26.4.1 through the whole chain, a mineflayer 1.16.3 client passed all 18 `refract-e2e` stages (with the local harness patch `s754_755` needs) | unit-tested: `edit_book`'s slot becomes the hand; the rest passes |
| s754_755 | 1.16.5 to 1.17 | verified end to end: mineflayer 1.16.5 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain, as did 1.16.3 and 1.16.2; the bot's console commands were given the moved Y by a local harness patch (`docs/dev/requests/steps-s751_755.md`). Schema-checked: a vanilla 1.17 capture translates with 57,579 of 57,579 play packets valid in 1.16.5, and a vanilla 1.18 capture taken down the chain with 46,665 of 46,665; chunks, light, block entities, stacks and metadata walked, 0 errors. 256 blocks of the world's height are shown, a window that moves with the player ([WHOLE_HEIGHT.md](WHOLE_HEIGHT.md)), with every Y moved both ways; the split title, border, combat and destroy packets put back; `ping` through a `transaction`; the codec, chunks, light and heightmaps in 1.16.5's shape; metadata indices; sounds and custom stats from the registry reports; each click confirmed with a `transaction` (down only) | not written (only `settings`, `window_click`, `transaction`, the stacks and the Ys converted from the client) |
| s755_756 | 1.17 to 1.17.1 | verified end to end: mineflayer 1.17 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain. Schema-checked: a vanilla 1.17.1 capture translates with 51,370 of 51,374 play packets valid in 1.17 (the 4 are `sculk_vibration_signal`s the harness schema misreads; the vanilla 1.17 capture fails the same way); chunks, light, block entities and item stacks walked. State IDs dropped and filled back in per window, the cursor as `set_slot` -1 -1, one `destroy_entity` per entity, `edit_book` as pages and title (down only) | not written (only `window_click` and `edit_book` converted from the client) |
| s756_757 | 1.17.1 to 1.18 | verified end to end: mineflayer 1.17.1 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain. Schema-checked: a vanilla 1.18 capture (generated world) translates with 46,681 of 46,685 play packets valid in 1.17.1 (the 4 are `sculk_vibration_signal`s the harness schema misreads on both sides); chunks walked and compared block by block with the input (4,812,800 states, 211,968 biome cells, light, block entities), item stacks walked. The world keeps 1.18's height, Y -64 to 319 (the 1.17.1 client accepts it); chunks as `update_light` then `map_chunk` with a bit mask, a biome array and whole block entity compounds; the codec's biomes with `depth` and `scale`; `tile_entity_data` actions; the renamed block tag; items, particles and sounds (down only) | written where the client sends something that changes: `settings` (server listing flag), item IDs in `set_creative_slot` and `window_click`; the rest not written |
| s757_758 | 1.18 to 1.18.2 | verified end to end: mineflayer 1.18.1 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain. Schema-checked: a vanilla 1.18.2 capture translates with 35,277 of 35,280 play packets valid in 1.18.1 (the other 3 are block-destination `sculk_vibration_signal`s the harness schema misreads on both sides), and a vanilla 1.21.8 capture down the whole chain gives 37,163 of 37,163; chunks, block entities and item stacks walked. Effect IDs as bytes, `infiniburn` without `#`, tags of 1.18.1's five registries (down only) | not written (the client sends nothing that changes) |
| s758_759 | 1.18.2 to 1.19 | verified end to end: mineflayer 1.18.2 passed all 18 `refract-e2e` stages against Calcite 26.4.1 through the whole chain. Schema-checked: a vanilla 1.19 capture gives 39,414 of 39,414 play packets valid in 1.18.2, a vanilla 1.21.8 capture down the whole chain 37,163 of 37,163; chunks, block entities and item stacks walked. 1.19's codec, chat as 1.18.2 `chat` (unsigned, as D11), mob spawns, paintings, metadata, particles, sounds, effects, trades, tags (down only) | written where the client sends something that changes: chat as unsigned `chat_message` or `chat_command`, block sequences, beacon effects, item IDs, login start; the rest not written |
| s759_760 | 1.19 to 1.19.2 | verified end to end in the chains of the clients at and below this step (End-to-end matrix): the whole session against Calcite 26.4.1. Schema-checked: a vanilla 1.19.2 capture translates with 49,045 of 49,051 play packets valid in 1.19 (the 6 are metadata serializers minecraft-data 1.19 lacks; the vanilla 1.19 capture fails the same way), and a 1.19.3 capture through `s760_761` and this step with 44,966 of 44,968; a mineflayer 1.19 client through the proxy on vanilla 1.19.2, and on vanilla 1.19.3 through both steps (proxy patched to log into those backends), passed the bot session with console chat, not yet Calcite (`s761_762` and `s765_766` are stubs). Chat crosses unsigned, 1.19's chat types in the codec | not written (only chat converted from the client) |
| s760_761 | 1.19.2 to 1.19.3 | verified end to end in the chains of the clients at and below this step (End-to-end matrix): the whole session against Calcite 26.4.1. Schema-checked: a vanilla 1.19.3 capture translates with 44,968 of 44,968 play packets valid in 1.19.2 (and its login), chunks read by the dimension's section count (1.19.3 pads them), every registry ID walked; a mineflayer 1.19.2 client through the proxy on vanilla 1.19.3 (proxy patched to log into a 1.19.3 backend) passed the bot session with console chat, not yet Calcite (`s761_762` and `s765_766` are stubs). Chat crosses unsigned, `enforcesSecureChat` false | not written (only chat, `set_creative_slot` and `window_click` converted from the client) |
| s761_762 | 1.19.3 to 1.19.4 | verified end to end in the chains of the clients at and below this step (End-to-end matrix): the whole session against Calcite 26.4.1. Schema-checked: a vanilla 1.19.4 capture (with `update_1_20`) translates with 44,946 of 44,946 packets valid in 1.19.3, and a 1.20.1 capture through `s762_763` and this step with 54,455 of 54,455; chunks by section count, every registry ID walked; a mineflayer 1.19.3 client through the proxy on vanilla 1.20.2 (with `s763_764` and `s762_763`) passed the bot session, not yet Calcite (`s765_766` is a stub). Damage events as hurt statuses, biome codec in 1.19.3's form, displays as armour stands, `interaction` not spawned, the template smithing table closed | not written (only `set_creative_slot` and `window_click` converted from the client) |
| s762_763 | 1.19.4 to 1.20 | verified end to end in the chains of the clients at and below this step (End-to-end matrix): the whole session against Calcite 26.4.1. Schema-checked: a vanilla 1.20.1 capture translates with 55,482 of 55,482 packets valid in 1.19.4, chunks read by the dimension's section count (1.20.1 pads them); a mineflayer 1.19.4 client through the proxy on vanilla 1.20.2 (with `s763_764`) passed the bot session, not yet Calcite (`s765_766` is a stub). Signs and pots in the old form, `update_1_20` flag added | not written (only `update_sign`, `set_creative_slot` and `window_click` converted from the client) |
| s763_764 | 1.20.1 to 1.20.2 | verified end to end in the chains of 1.20.1 and older clients (End-to-end matrix): the whole session against Calcite 26.4.1. Before that, against vanilla servers: a mineflayer 1.20.1 client through the proxy on vanilla 1.20.2, and on vanilla 1.20.4 through `s764_765` too, passed the bot session without the stages that need Calcite's console. Configuration folded into play. Schema-checked: a 1.20.2 capture translates with 34,013 of 34,013 play packets valid in 1.20.1, and a 1.20.4 capture through both steps with 25,977 of 25,977 (down only) | not written |
| s764_765 | 1.20.2 to 1.20.4 | verified end to end against vanilla 1.20.4 (a mineflayer 1.20.2 client through the proxy, the bot session without the console stages), and since then against Calcite 26.4.1 in the chains of 1.20.2 and older clients (End-to-end matrix); schema-checked: a 1.20.4 capture translates with its login, 6 configuration and 25,986 of 25,986 play packets valid in 1.20.2 (down only) | not written |
| s765_766 | 1.20.4 to 1.20.6 | verified end to end in the chains of 1.20.4, 1.20.2, 1.20.1 and 1.19.4 clients (End-to-end matrix): the whole session, on the first run. Schema-checked: a 1.20.6 capture translates with 36,597 of 36,597 play packets valid in 1.20.4 (36,046 of 36,598 before), and a 1.21.11 capture down the whole chain with 39,841 of 39,841. Item stacks from data components to 1.20.4's NBT; block entity NBT (banners, heads, stacks) in 1.20.4's form; every item ID, block state and block entity type below 1.20.4's counts; chunks walked block by block (down only) | not written (only `chat_command`, `set_creative_slot` and `window_click` converted from the client) |
| s766_767 | 1.20.6 to 1.21 | verified end to end in a 1.20.6 client's chain: the whole session. Schema-checked: a 1.21.1 capture translates with 38,272 of 38,293 play packets valid in 1.20.6 (38,203 before), and a 1.21.11 capture down the whole chain with 39,833 of 39,849; the others are potions, instruments, food, wolf variants and recipes that minecraft-data 1.20.5 misdescribes, as in a 1.20.6 capture. Every item ID, block state and block entity type below 1.20.6's counts; chunks walked block by block (down only) | not written |
| s767_768 | 1.21.1 to 1.21.3 | verified end to end in a 1.21.1 client's chain: the whole session, once `s769_770` converted text components (before that it failed at the sign there). Schema-checked: a 1.21.3 capture translates with 36,358 of 36,372 play packets valid in 1.21.1, and a 1.21.11 capture down the whole chain with 39,837 of 39,849 (the others are potions, instruments and food that minecraft-data 1.21.1 misdescribes). Chunks walked block by block (down only) | not written |
| s768_769 | 1.21.3 to 1.21.4 | verified end to end in the chains of 1.21.1 and 1.21.3 clients: the whole session, once `s769_770` converted text components (before that they failed at the sign there); schema-checked: a 1.21.4 capture translates with 40,081 of 40,085 play packets valid in 1.21.3 (the other 4 are explosions minecraft-data 1.21.3 misdescribes), every entity type and sound naming the same entry and every item the same or its fallback, chunks walked block by block, and registries equal to the 1.21.3 data pack's (down only) | not written |
| s769_770 | 1.21.4 to 1.21.5 | verified end to end in a 1.21.4 client's chain (End-to-end matrix); schema-checked: a 1.21.5 capture translates with 45,714 of 45,714 play packets valid in 1.21.4, every item, block state, entity type, attribute and sound naming the same entry or the mapping data's fallback, and configuration equal to a 1.21.4 server's apart from new tags; 1.21.8, 1.21.10 and 1.21.11 captures down the whole chain validate in 1.21.4 with every chunk walked whole (down only) | not written |
| s770_771 | 1.21.5 to 1.21.6 | verified end to end in the chains of 1.21.4 and 1.21.5 clients (End-to-end matrix); schema-checked: a 1.21.6 capture translates with 42,923 of 42,923 play packets valid in 1.21.5, every item, block state, entity type, attribute and sound naming the same entry or the mapping data's fallback, and configuration equal to a 1.21.5 server's apart from new tags (down only) | not written |
| s771_772 | 1.21.6 to 1.21.8 | verified end to end in the chains of 1.21.4 to 1.21.6 clients (End-to-end matrix); schema-checked: a 1.21.8 capture translates with 38,350 of 38,350 play packets valid in 1.21.6, every item and sound naming the same entry, and configuration equal to a 1.21.6 server's (down only) | not written |
| s772_773 | 1.21.8 to 1.21.10 | verified end to end in the chains of 1.21.4 to 1.21.8 clients (End-to-end matrix), but Calcite sends no code of conduct, so that path is not; schema-checked: a 1.21.10 capture translates with 35,228 of 35,228 play packets valid in 1.21.8 (25,320 before), every block state in its chunks naming the same block, and the code of conduct accepted for the client (down only) | not written |
| s773_774 | 1.21.10 to 1.21.11 | verified end to end in the chains of 1.21.4 to 1.21.10 clients (End-to-end matrix); schema-checked: a 1.21.11 capture translates with 39,863 of 39,863 play packets valid in 1.21.10, and its biomes and dimension types come out as the 1.21.10 server sends them | not written |
| s774_775 | 1.21.11 to 26.1 | verified end to end in the chains of 1.21.4 to 1.21.11 clients (End-to-end matrix); schema-checked (#24): a 26.1 capture translates with 42,880 of 42,880 play packets valid | not needed |
| s775_776 | 26.1 to 26.2 | verified end to end in the chains of 1.21.4 to 26.1 clients (End-to-end matrix); schema-checked: a 26.2 capture translates with 49,457 of 49,468 play packets valid (the other 11 fail minecraft-data 26.1 in vanilla 26.1 bytes too) | not needed |
| s776_777 | 26.2 to 26.3 | verified end to end in the chains of 1.21.4 to 26.1 clients (End-to-end matrix), after folding the client's move after a teleport accept into the accept; schema-checked: a 26.3 capture translates with all 47,722 play packets valid in 26.2 (down only) | not needed |
| s777_778 | 26.3 to 26.4 | verified end to end in the chains of 1.21.4 to 26.1 clients (End-to-end matrix); schema-checked: a 26.4 capture translates with 42,625 of 42,625 play packets valid | not written |
| s778_779 | 26.4 to 26.4.1 | verified end to end in the chains of 1.21.4 to 26.1 clients (End-to-end matrix); schema-checked (#26): play serverbound 336 of 336 valid; Calcite's own bot, patched to 778, joins Calcite 26.4.1 through the plugin | schema-checked (#26): play serverbound 341 of 341 valid |
