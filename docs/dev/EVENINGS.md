# What an evening looks like

We played a first evening in Mojang's own game on each version we checked and compared screenshots with 26.4.1.
These comparisons catch differences the block and appearance tables miss. The most serious findings come first.

## The scenes

Choose a scene in `tests/harness/scenes/` and [run it in Mojang's own game](REAL_CLIENTS.md). Request `sheets` and include 26.4.1 for comparison.

| Scene | What happens |
|---|---|
| `evening-around.json` | The place where one starts, a village, rain and a storm, the night, a beach, a boat, under water, a cave, a meadow in the snow |
| `evening-house.json` | A tree, a small house of today's blocks, light, doors, a bed, a chest, a campfire |
| `evening-farm.json` | Fields and what grows on them, animals that eat, breed and are led, bees, fishing, a trade, a horse and the newer mounts |
| `evening-night.json` | Mobs of the night, bow and shield, a witch, effects, a raid's omen, death and what comes after |
| `evening-nether.json` | The five biomes, a fortress, a bastion, who lives there, gold for a piglin, a portal |
| `evening-words.json` | Chat, a command, titles, bars, advancements, the list of players, the sidebar, recipes, furnace, anvil and enchanting |
| `evening-mobs.json` | Mobs that charge, run, leap and dive, animals about, mobs that are hurt and die, and what is left of them after a walk of 400 blocks, a death out of sight and a trip to the Nether |
| `evening-more.json` | What no other scene has: a tool that may break only some blocks, a clock and compasses, a cloud on the ground, and more |
| `evening-works.json` | Work: a tool on wood, copper, grass and a pumpkin, a cake with a candle, levers that move a lamp, a piston, a bulb, a dropper and a door, a repeater, a hopper, what falls, vines to climb and a pearl |
| `evening-together.json` | What was new on 24 December, all at once: titles, a clear and a reset while a weapon loads, a sign, a lever, a chest and a stone by hand on newer blocks, a box in a chest, elytra out of it and on, a rocket into a wall of newer blocks and a chest opened there, the inventory in flight |
| `changed-body.json` | A player and mobs whose size a plugin changed, and a player with little weight, strong legs, high steps, long arms and quick hands |
| `typing-commands.json` | An operator who types the names of newer things |
| `beside-newer-blocks.json` | A stone put beside, on and under a newer block, on a floor of them, on a wall and at its foot, a fence on that wall, against a fence, a wall, a pane, a torch and a chest on a floor of them, one block dug, and the wall at night and beside a torch |

Two more scenes need several players at once, `each-other` and [`pairs`](REAL_CLIENTS.md#in-pairs).

**What we played**

On 24 December 2026 we played with and without the pack on 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5 and 1.18.2.

| Scenes | Versions | What we saw |
|---|---|---|
| All six evenings with the pack | 1.10.2, 1.11.2, 1.15.2, 1.17.1, 1.19.2, 1.19.4, 1.20.1 and 1.20.4 | No new problems |
| `around`, `house` and `farm` with the pack | 1.20.6, 1.21.1 and 1.21.4 | No new problems |
| The same three after a day of changes | 1.8.9, 1.9.4, 1.12.2 and 1.16.5 | We saw which placements 1.8 refused beside newer blocks |
| `evening-together` and `evening-house` with and without the pack after the changes on 24 December | 1.8.9 | The features worked together. Building beside newer blocks was the only remaining problem. We fixed it in #771 |

We also played `evening-more` with the pack on 1.8.9, 1.12.2, 1.16.5, 1.18.2, 1.20.4, 1.21.4 and 1.21.11.
We played `evening-works` on 1.8.9, 1.12.2 and 1.16.5.

On 27 December 2026 all of them but `evening-together`, with the pack, on 1.21.3, 1.21.5, 1.21.6, 1.21.8, 1.21.10, 1.21.11, 26.1.2, 26.2 and 26.3 beside 26.4.1, and `night`, `nether` and `words` on 1.20.6, 1.21.1 and 1.21.4
(runs 52182758092, 52182758093, 52182758178, 52182758193, 52182758199, 52182758207, 52182758217, 52182758301 and 52182758316). Every picture was looked at. Nobody was thrown out, frozen or stuck, and
nothing was invisible or useless. What was new is small, and in the table below.

On 28 December 2026, on `0f11561ac`, beside 26.4.1, and every picture was looked at:

- All nine with the pack, on 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.16.5, 1.18.2, 1.20.4 and 1.21.8, for what had come in since: boats, shelves, signs with a back, golems at a chest, cushions, lanterns and light on 1.8
  (runs 52250668672, 52250672923, 52250678145, 52250682601, 52250688167, 52250692672, 52250697273, 52250702104 and 52250706831).
- `evening-mobs` and `evening-works` with the pack, on 1.10.2, 1.11.2, 1.14.4, 1.15.2, 1.17.1, 1.19.2, 1.19.4, 1.20.1, 1.20.6, 1.21.1 and 1.21.4 (runs 52253396273 and 52253400339).
- All nine without the pack, on 1.10.2, 1.11.2, 1.15.2, 1.17.1, 1.19.2, 1.19.4, 1.20.1, 1.20.4, 1.21.1 and 1.21.4
  (runs 52253404372, 52253408178, 52253411840, 52253415792, 52256722566, 52256726583, 52256730911, 52256735092 and 52256739242).

What had come in after that was played by itself on `cf14ce3be`, with the pack, on 1.8.9, 1.12.2, 1.16.5, 1.20.4 and 1.21.8: a boat for two, boats with chests and a golem at its chests (run 52260545990), and shelves in use, signs with a back,
lanterns and cushions (run 52260549535).

What was left was played on `72a986d43`, beside 26.4.1, and every picture was looked at:

- `evening-more` with the pack, on 1.10.2, 1.11.2, 1.14.4, 1.15.2, 1.17.1, 1.19.2, 1.19.4, 1.20.1, 1.20.6 and 1.21.1 (run 52277201871).
- `evening-around`, `evening-mobs`, `evening-works` and `evening-more` without the pack, on 1.20.6, 1.21.5, 1.21.8, 1.21.11 and 26.2 (runs 52277206632, 52282824547, 52282829808 and 52284333306). Nothing was new, so no other version was played.
- `evening-around` and `riding-a-newer-boat` with the pack, on 1.8.9, 1.12.2, 1.16.5, 1.19.4 and 1.21.8 (runs 52281911234 and 52279217681), as the boats, the packs and the join had changed that day.
- Two who change seats twelve times in a boat of a newer wood, on 1.9.4, 1.12.2, 1.13.2 and 1.14.4: the hull lay straight after each (run 52279213369).
- `shields-and-spears-stay-up`, on 1.9.4, 1.10.2, 1.11.2, 1.12.2 and 1.13.2: they do, also when a hit wears them (run 52281915554).

Nobody was thrown out, frozen or stuck. What was wrong with boats of newer woods had come in with #850, which no release has. The rest of what was new is small, and all of it is in the tables below.

What changed the packs after 0.4.0 (#891, #904, #912, #897 and #916) was played all together on `ae12a54a3`, with the pack and beside 26.4.1, and every picture was looked at: `evening-around` on 1.9.4, 1.12.2, 1.14.4, 1.16.5 and 1.20.1 (run 52375497606), and
`evening-house` on 1.12.2, 1.13.2, 1.16.5, 1.18.2 and 1.21.8 (run 52375502588). Nothing gets in the way of anything else, and nothing was new. The bots' survival suite with the pack was green on 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.18.2, 1.20.1 and 1.21.8 (run 52375492985).
1.21.8 writes 80 lines in its log, as it did before, about models of copper chests and golem statues that name no picture for their crumbs (`particle`). Nothing of that is seen.

**Not played yet:** without the pack `house`, `farm`, `night`, `nether` and `words` on 1.20.6 and from 1.21.5 on, and any evening on 1.21.3, 1.21.6, 1.21.10, 26.1.2 and 26.3.

The newer mobs in motion (`evening-mobs`, with the pack): 1.9.4, 1.12.2 and 1.16.5. None stands beside its place, lags behind, stays lying after it died or leaves something behind.

In pairs, each seen from both sides: 1.8.9 with 26.4.1, 1.9.4 with 26.4.1, 1.12.2 with 1.16.5, 1.13.2 with 1.18.2, 1.14.4 with 26.4.1 and 1.8.9 with 1.18.2. They hit each other with a sword and with an axe, behind a shield
and without, shoot, throw things and pick them up, hand a spear over in a chest, read each other's sign and book, die, come back and row. All of it is the same from both sides but the boat below.
On 28 December with the pack, and with a shelf and a boat with a chest too: 1.8.9 with 26.4.1, 1.12.2 with 1.20.4, 1.9.4 with 1.21.8 and 1.16.5 with 26.4.1 (runs 52253473028 and 52253477308). What one puts on a shelf or into the boat's chest, the other
sees there and takes out. In `each-other` five versions look at each other: 1.8.9, 1.12.2, 1.16.5, 1.21.8 and 26.4.1, and 1.9.4, 1.13.2, 1.18.2, 1.20.4 and 26.4.1 (runs 52251122382 and 52251125784). `pairs` with 1.12.2 and 26.4.1, and `each-other` with the first five, were played once more on `cf14ce3be`
(runs 52259294800 and 52259298280), as the water in the fire had carried the players away from their beds and chests the first time.

## What is wrong

*Seen* is seen in Mojang's own game on the versions named. The other versions are *read in code*.

### Thrown out, frozen or stuck

Nothing, on none of the versions above, with the pack or without it.

### Invisible, useless or misleading

| What a player notices | Versions | How to see it | Where it stands |
|---|---|---|---|
| Nobody could build on from a newer whole block, with the pack: a solid block couldn't be put beside it, on it or on a floor of them. The game refused by itself, as the stands that carry the pictures are in that place. Torches, doors and signs went down | 1.8 to 1.8.9 since #642, *seen* on 1.8.9, and not on 1.9.4, 1.12.2 and 1.13.2 | `beside-newer-blocks`, `evening-house` | Mended (#771). The block comes a round trip later there ([ROADMAP](ROADMAP.md#textures)) |
| In adventure mode nobody could break or place anything with a tool that says which blocks it is for (`can_break`, `can_place_on`), and its tooltip said nothing of them | 1.8 to 1.20.4, *seen* on 1.8.9, 1.12.2 and 1.16.5. With the pack, newer blocks on every version | `evening-more` | Mended (#721) |
| It snowed in a meadow, and the grass was the color of a cold place | 1.8 to 1.16.1, *seen* on five | `evening-around` | Mended (#655) |
| Everything below the horizon was white on the back of a happy ghast | 1.8 to 1.21.5, *seen* from 1.8.9 to 1.18.2 | `evening-farm` | Mended (#664) |
| A command that names a newer item, block, mob or effect was red while it was typed, and completed nothing | from 1.13, *seen* from 1.13.2 to 1.18.2 | `typing-commands` | Mended (#674) |
| An operator who types `/time set ` is offered nothing. Sent, the command works | 1.13 to 1.13.2, *seen* on 1.13.2 and not on 1.14.4 | Type it | Open, in [ROADMAP](ROADMAP.md) |
| A lead was gone from sight once the mob got a name tag | 1.8 to 1.13.2, *seen* on four | `evening-farm` | Mended (#658) |
| "Press E to open your inventory" stayed on the screen for good | 1.8 to 1.11.2, *seen* on 1.8.9 and 1.9.4 | `evening-night` | Mended (#660) |
| Wind Charged, Weaving, Oozing and Infested were called Weakness, though none of them makes a hit weaker | 1.8 to 1.20.4, *seen* from 1.8.9 to 1.18.2 | `evening-night` | Mended (#660) |
| Whoever died sat on the death screen, on a server that lets nobody wait there (`immediate_respawn`) | 1.8 to 1.14.4, *seen* on five after the change | `back-at-once` | Mended (#687) |
| Two in one boat: the one behind stays in the water where they got in, and the rower goes without them | 1.8 to 1.8.9, *seen* on 1.8.9 from both seats | `pairs` | Mended (#708) |
| A torchflower or pitcher plant looks full-grown from the moment it is sown, without the pack | up to 1.19.4, *seen* on all seven | `evening-farm`, `pack=no` | Mended (#667) |
| A hive full of honey looks like an empty one, without the pack | up to 1.14.4, *seen* on five | `evening-farm`, `pack=no` | Mended (#667) |
| A loom made another pattern than the one that was clicked, the next in its list | 1.14 to 1.18.2, *seen* on 1.14.4 and 1.18.2 | `loom` | Mended (#718) |
| A comparator that is on was dark and pointed the other way | 1.8 to 1.12.2, *seen* on 1.8.9 and 1.12.2 | `levers` | Mended (#736) |
| What a plugin changes about a body does nothing: size, the height of a step, how far one reaches. A mob made large is hit where the large one is, and looks as it always does | 1.8 to 1.20.4, *seen* on 1.8.9, 1.16.5 and 1.20.4 | `changed-body` | Open, and in the table now: those games have no such thing. How fast one digs, the strength of a jump and the weight were on this list too, and are effects now. A mob made small is a young one |
| The chat said "Set Spawn" after a bed | 1.8 to 1.14.4, *seen* on five | `evening-house` | Mended (#674) |
| A breeze is hidden in black smoke, with the pack | 1.9 to 1.20.2, *seen* on 1.9.4, 1.12.2 and 1.16.5 | `evening-mobs` | Mended (#748). *Seen* from 1.9.4 to 1.21.8 |
| A cloud on the ground, from a lingering potion, can't be seen. What a dragon breathes is one too (*read in code*) | 1.8 to 1.8.9, *seen* on 1.8.9 | `evening-more` | Mended (#725) |
| `@e[type=happy_ghast]` is red while it is typed. The command works | from 1.13, *seen* on 1.13.2 and 1.16.5 | `typing-commands` | Open: a game reads a selector with its own list of mobs, and no other argument takes everything a selector can have |
| `/summon`, `/playsound`, `/particle`, `/clear` and `/execute if block` complete no newer names | from 1.13, and 1.8 to 1.12.2 nothing at all. *Read in code* | `typing-commands` | Mended in Calcite ([calcite#1808](https://github.com/ellipog/calcite/pull/1808)), so with the next Calcite. Not seen with it yet |
| Who sits in a boat of a newer wood has no name over them, with the pack: the boat's parts rode on their head, and a game draws no name over who carries something | 1.9 to 26.2 since #850, *seen* on 1.9.4, 1.12.2, 1.13.2, 1.16.5, 1.18.2, 1.20.4 and 1.21.8. Not in 0.3.0 | `each-other`, `pairs` | Mended (#872) |
| After a newer mob, a boat of a newer wood was only its shadow, with the pack, and so was the next mob: the game couldn't read what it was told of the boat's armor stands | 1.19.4 to 1.20.1 since #850, *seen* on 1.19.4 and 1.20.1 (run 52261165263). Not in 0.3.0 | A copper golem, then a boat | Mended (#873) |
| Two in a boat of a newer wood: the hull sometimes lies across under them once they have changed seats, with the pack. The game goes back to where the boat lay when the player got in | Up to 1.14.4 since #850, *seen* on 1.12.2 and 1.14.4 (runs 52260545990 and 52274381212) and not on 1.16.5, 1.20.4 and 1.21.8. Not in 0.3.0 | `riding-a-newer-boat` | Mended (#887). *Seen* on 1.9.4, 1.12.2, 1.13.2 and 1.14.4 (runs 52274372766 and 52279213369) |
| Who joined again looked north and straight ahead, wherever they had looked when they left, with the pack. In a boat they looked straight ahead of it. The game moves in an empty world while it loads the pack, and the server took the direction from that | On foot 1.17 to 1.21.3, *seen* on 1.17.1, 1.19.4 and 1.21.3, in a boat up to 1.21.8, *seen* on these and 1.21.8 (run 52285311610). Without the pack on none of ten (run 52284328633) | `looking-where-you-left` | Mended (#902). *Seen* on thirteen versions from 1.8.9 to 26.2 (runs 52287164771 and 52289760087) |

### Ugly or small

| What a player notices | Versions | How to see it | Where it stands |
|---|---|---|---|
| A decorated pot had four plain sides, whatever it was made of | up to 26.2, *seen* on 1.21.3 to 26.2 | `evening-more`, `pots` | Mended (#759) |
| The flame of a copper torch is orange, not green | up to 1.21.8, *seen* on 1.21.3 to 1.21.8 and not on 1.21.10 | `evening-house` | Open, in [ROADMAP](ROADMAP.md): the game makes it by itself, for the torch it shows there |
| A spear with a name of its own says "+2 Attack Damage" in blue, as if on top of the usual | up to 1.20.6, *seen* on 1.20.6 | `evening-words` | Mended (#770) |
| Levers on a floor or under a ceiling lay crosswise | 1.8 to 1.12.2, *seen* on 1.8.9 and 1.12.2 | `levers` | Mended (#736) |
| A spear in the hand is a small flat picture, and from 1.21.4 on it lies across the player instead of standing upright, with the pack | 1.9 to 1.21.10, *seen* on seven | `charging-spear` | Mended (#749, #784 and #794) |
| Copper chests are gift boxes from 24 to 26 December, as every chest is there | 1.14.4 to 1.18.2, *seen* | `evening-house` on those days | Mended with the pack (#671). Without it, and on 1.8, the stand-in is a chest |
| A decorated pot is a plain block of terracotta | 1.14 to 1.19.3, *seen* | `evening-house` | Mended with the pack (#671) |
| A piglin that looks at gold lets its arm hang, and the ingot floats beside its face, with the pack | up to 1.15.2, *seen* on 1.9.4 and 1.12.2 | `evening-nether` | Mended (#748). *Seen* on 1.9.4 and 1.12.2 |
| The snow on a mountain begins lower than on 26.4.1, at y 94 instead of 120 | up to 1.17.1, *read in code* | | Open: the game works it out by itself |
| A wolf that was just tamed had an orange collar | 1.8 to 1.8.9, *seen* on 1.8.9 | `evening-farm` | Mended (#869) |
| Who aimed at a mob whose name always shows there, such as a ravager or a goat, saw the name twice, the second one faint and a line lower | 1.8 to 1.8.9, *seen* on 1.8.9 | `evening-mobs`, `names-of-enemies` | Mended (#874) |
| The chest in a boat of a newer wood is cut off at the height of the rim, with the pack, and the floor shows where its lower half should be. Who sits at the back loses what is below the rim too, once the boat was rowed a while. Up to 1.14.4 games draw one after the other, and the hull keeps the water out with a plane that can hardly be seen and hides what is drawn after it | Up to 1.14.4 since #850. *Seen* on 1.12.2, who sits there on 1.9.4 and 1.13.2 too, and neither on 1.16.5, 1.20.4 and 1.21.8. Not in 0.3.0 | `boats-with-chests` from the front, `riding-a-newer-boat` | Mended (#887), *seen* on 1.9.4, 1.12.2, 1.13.2 and 1.14.4 (run 52268729672). What is left for a moment is in [MOB_LOOKS](MOB_LOOKS.md#boats) |
| Honey was water up to 1.10.2 and pink from 1.11 on, without the pack | 1.8 to 1.14.4, *seen* on 1.10.2 and 1.11.2 | `evening-farm` | Mended (#870), but on 1.9 to 1.10.2 it still looks like water |
| Cauldrons of lava and of powder snow look like today's, and the empty one and the one with water beside them like that game's own, with the pack | up to 1.12.2, *seen* on 1.10.2 and 1.11.2 (run 52277201871) | `evening-more` | Open, in [ROADMAP](ROADMAP.md#textures) |
| Who rides and is turned by the server looks straight ahead again | 1.16 to 1.16.5, *seen* on 1.16.5 (run 52279217681) | `riding-a-newer-boat` | Open, in [ROADMAP](ROADMAP.md#movement). Only a command or a plugin does that |
| Who said no to the pack hears nothing of how to get it after all | 1.9 to 26.3, and 1.8 where the owner has turned the pack on | the first minute of any scene, `pack=no` | On purpose so far, [below](#after-a-no) |

### After a no

The game keeps a no with the server's entry in the player's own list. From then on it answers no by itself, to every later pack of that server too, and shows nothing. Refract gets the
same answer as from somebody who has just pressed the button, so asking again does nothing. The player has to:

1. leave, and open the list of servers under Multiplayer,
2. select the server and press *Edit*,
3. press *Server Resource Packs* until it says *Prompt*, to be asked again, or *Enabled*,
4. press *Done* and join again.

It is the same on every version from 1.8 to 26.3, and the button has the same name in all 31 of them that were looked into. Nobody finds it without being told. Without the pack they
play with stand-ins: more of them the older the game is. What somebody sees who typed the address instead of keeping the server in the list is not looked at yet.

### Not ours

What looks wrong in the pictures and is the same on Mojang's own server of that version: the dark fog right after a teleport and in a boat up to 1.12.2, the boat nobody sees from
within on 1.8.9, no hunger bar in a boat up to 1.9.4, a grown rabbit of another shape up to 1.21.11, the view from a bed a little higher up to 26.1.2, wider boxes for the effects in the corner of the inventory up to 1.21.10, an enderman's
eyes in white on 1.20.6 and 1.21.1, the closer fog and the redder light of the Nether up to 1.21.10, the horse's low head up to 1.12.2, the sheep without wool that has lost its color, the blue "+1.18 Attack Speed" under a weapon, and the
world that goes away around a lone player who lies dead. Also a fishing line that is hardly seen before water on 1.15.2, a rocket without white sparks farther than 16 blocks away on 1.8 and with the trail in the color it fades to, a strider that shivers though
its AI is off on 1.16.5 and 1.18.2, who sits in a boat on water a little darker on 1.8.9 with their name, and a full moon under the horizon by day, on every version played but 26.4.1. Without the pack a warden is an enderman, and up to 1.12.2 the game sends one of those off by itself once it is hit
(`EntityEnderman.attackEntityFrom`, 1.12.2 jar), so one with no AI falls somewhere else.

**1.21.4 and 1.21.8 from room to room**, beside 26.4.1 with the pack (scenes `evening-around`, `evening-house`, `evening-farm`, `evening-night`, `evening-nether`, `evening-more`, `evening-words` and `evening-works`, runs 52369956165, 52369962967,
52369968429, 52369973793, 52369979715, 52375296517, 52375305074 and 52375300887), and every block, item, mob, vehicle and thing without it (runs 52366913325 and 52367764382). But for icicles and what [falls of them](LEGACY_TEXTURES.md#what-falls),
which are mended, and what [ROADMAP](ROADMAP.md) names already, all that was otherwise is Mojang's:

- *Drawn anew since 1.21.8* (the pictures of both games compared, and seen): all sixteen dyes, a map, pink petals and leather horse armor as items, a zombie horse and its egg, the black dots of a horse, a jukebox, the side of a hay bale, the top of a
  stripped spruce log, frogspawn, crimson roots in a pot, the top of a respawn anchor and two markers on a map. Every baby is a small grown one up to 1.21.11. On 1.21.4 horses, donkeys, mules, camels, the ghast, the snowy wolf and the clouds are older too.
  The pack could bring today's. It doesn't, as it would lie over the pack a player has chosen for these.
- *Made by the game itself*: a shield that is held up is a little higher, the brim of a farmer's hat is bright from below, and a spectral arrow has puffs behind it and no swirls (`SpectralArrow.tick`, 1.21.8 and 26.4.1 jars). On 1.21.4 a lead is thinner, and what is held isn't
  in the fog inside powder snow.
