# What an evening looks like

The tables say what a game shows and how a block acts. This page is about the rest: Mojang's own game of a version plays what a player does on a first
evening, and somebody looks at the pictures beside those of 26.4.1. Everything here was found that way, worst first.

## The scenes

They are in `tests/harness/scenes/`, and [REAL_CLIENTS](REAL_CLIENTS.md) says how to play one. Ask for `sheets`, and put 26.4.1 among the versions.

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

Two more need several players at once: `each-other` and [`pairs`](REAL_CLIENTS.md#in-pairs).

Played so far with the pack and without it: 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5 and 1.18.2, on 24 December 2026. With the pack, all six
evenings: 1.10.2, 1.11.2, 1.15.2, 1.17.1, 1.19.2, 1.19.4, 1.20.1 and 1.20.4 too, and nothing was new there. The first three (`around`, `house`, `farm`) with the pack: 1.20.6, 1.21.1 and 1.21.4, and nothing was new,
and once more on 1.8.9, 1.9.4, 1.12.2 and 1.16.5 after a day of changes, which showed what 1.8 refuses beside a newer block.
`evening-together` and `evening-house` on 1.8.9, once everything of 24 December was in: nothing gets in the way of anything else, with the pack or without it. Only building beside newer blocks was still refused, which is mended since (#771).
`evening-more` with the pack: 1.8.9, 1.12.2, 1.16.5, 1.18.2, 1.20.4, 1.21.4 and 1.21.11. `evening-works`: 1.8.9, 1.12.2 and 1.16.5.

On 27 December 2026 all of them but `evening-together`, with the pack, on 1.21.3, 1.21.5, 1.21.6, 1.21.8, 1.21.10, 1.21.11, 26.1.2, 26.2 and 26.3 beside 26.4.1, and `night`, `nether` and `words` on 1.20.6, 1.21.1 and 1.21.4
(runs 52182758092, 52182758093, 52182758178, 52182758193, 52182758199, 52182758207, 52182758217, 52182758301 and 52182758316). Every picture was looked at. Nobody was thrown out, frozen or stuck, and
nothing was invisible or useless. What was new is small, and in the table below.

**Not played yet:** `evening-mobs` and `evening-works` on most versions up to 1.21.4, and an evening without the pack on all but the first seven.

The newer mobs in motion (`evening-mobs`, with the pack): 1.9.4, 1.12.2 and 1.16.5. None stands beside its place, lags behind, stays lying after it died or leaves something behind.

In pairs, each seen from both sides: 1.8.9 with 26.4.1, 1.9.4 with 26.4.1, 1.12.2 with 1.16.5, 1.13.2 with 1.18.2, 1.14.4 with 26.4.1 and 1.8.9 with 1.18.2. They hit each other with a sword and with an axe, behind a shield
and without, shoot, throw things and pick them up, hand a spear over in a chest, read each other's sign and book, die, come back and row. All of it is the same from both sides but the boat below.

## What is wrong

*Seen* is seen in Mojang's own game on the versions named. The other versions are *read in code*.

### Thrown out, frozen or stuck

Nothing, on none of the seven versions, with the pack or without it.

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
| A breeze is hidden in black smoke, with the pack | 1.9 to 1.20.2, *seen* on 1.9.4, 1.12.2 and 1.16.5 | `evening-mobs` | Open, with the mobs: what carries its parts is a blaze, whose game makes the smoke |
| A cloud on the ground, from a lingering potion, can't be seen. What a dragon breathes is one too (*read in code*) | 1.8 to 1.8.9, *seen* on 1.8.9 | `evening-more` | Being mended (#725) |
| `@e[type=happy_ghast]` is red while it is typed. The command works | from 1.13, *seen* on 1.13.2 and 1.16.5 | `typing-commands` | Open: a game reads a selector with its own list of mobs, and no other argument takes everything a selector can have |
| `/summon`, `/playsound`, `/particle`, `/clear` and `/execute if block` complete no newer names | from 1.13, and 1.8 to 1.12.2 nothing at all. *Read in code* | `typing-commands` | Mended in Calcite ([calcite#1808](https://github.com/ellipog/calcite/pull/1808)), so with the next Calcite. Not seen with it yet |

### Ugly or small

| What a player notices | Versions | How to see it | Where it stands |
|---|---|---|---|
| A decorated pot had four plain sides, whatever it was made of | up to 26.2, *seen* on 1.21.3 to 26.2 | `evening-more`, `pots` | Mended (#759) |
| The flame of a copper torch is orange, not green | up to 1.21.8, *seen* on 1.21.3 to 1.21.8 and not on 1.21.10 | `evening-house` | Open, in [ROADMAP](ROADMAP.md): the game makes it by itself, for the torch it shows there |
| A spear with a name of its own says "+2 Attack Damage" in blue, as if on top of the usual | up to 1.20.6, *seen* on 1.20.6 | `evening-words` | Being mended (#770) |
| Levers on a floor or under a ceiling lay crosswise | 1.8 to 1.12.2, *seen* on 1.8.9 and 1.12.2 | `levers` | Mended (#736) |
| A spear in the hand is a small flat picture, and from 1.21.4 on it lies across the player instead of standing upright, with the pack | 1.9 to 1.21.10, *seen* on seven | `charging-spear` | Being mended (branch `items/a-spear-in-the-hand`) |
| Copper chests are gift boxes from 24 to 26 December, as every chest is there | 1.14.4 to 1.18.2, *seen* | `evening-house` on those days | Mended with the pack (#671). Without it, and on 1.8, the stand-in is a chest |
| A decorated pot is a plain block of terracotta | 1.14 to 1.19.3, *seen* | `evening-house` | Mended with the pack (#671) |
| A piglin that looks at gold lets its arm hang, and the ingot floats beside its face, with the pack | up to 1.15.2, *seen* on 1.9.4 and 1.12.2 | `evening-nether` | Open, with the mobs |
| The snow on a mountain begins lower than on 26.4.1, at y 94 instead of 120 | up to 1.17.1, *read in code* | | Open: the game works it out by itself |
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
world that goes away around a lone player who lies dead.
