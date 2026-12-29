# What is left of displays before 1.19.4

What the text, block and item displays of commands and plugins still lack before 1.19.4, and how it can be done. **None of it is written in code yet**, but for the sizes of texts with the pack, which are ready in [#1011](https://github.com/TrygveDev/refract/pull/1011). The first part changes the same files as that one, so it comes after it.

What can be seen of displays there today is in [ENTITIES](../ENTITIES.md), and how it works in [the notes of the step](../steps/notes/s761_762.md).

## 1. What rides beside, behind or low on a mob, exact heights, and more than eight

### As it is on `main`

A display that rides a mob or a player rides for the older client too: on a pile of potion clouds and fangs (`captions.calx`, `hats.calx`). It moves by itself, which costs nothing. But it is always in the middle of its mount, a text is up to a sixth of a block off its height, nothing is lower than about 0.9 above a rider's place without spinning, and above eight displays on one mob (`MOST_PILES`) all are small dropped items. Plugins that build a mob's model out of displays use just that.

### The idea

Its stands don't ride. They stand at their exact place, and get the same moves as the mount in the same tick. A mob, a player and a stand all take three ticks to a new place (`LivingEntity.lerpTo`, 1.8.9 to 1.19.3), so they should go together. That isn't tried yet.

- `Displays.mounts` gets a struct in a module of its own (`mounts.calx`): the type, where it is (none while it rides something itself, until its next teleport, which 26.4.1 sends after it gets off), its size (a slime's, a young one, a small or marker stand). It is filled for every client, not only from 1.9 on, and also from `named_entity_spawn`. Today a player is who isn't in it.
- A display that follows has `vehicle = none` and `on = some(mount)`. Then `rests()` is true, `mount()` is none, and all of `display.calx` works as for one that stands still. Its `at` is the mount's place and the height below.
- `set_passengers` goes on to the client without those that follow. `board`, `sits`, `settle`, `turned_over` and `remove` have to know them, and something has to go through a mount's riders again when it can or can't be followed from now on.
- Moves: `rel_entity_move` and `entity_move_look` of a mount are repeated with each stand's ID. A stand that is turning needs `entity_move_look` with its own yaw (`Stance.faces`), or the turn stops. `at`, `stood` and both ends of `glide` move by the same. A teleport of the mount goes through `settle`. The quick look (`Moved`) has to be split by packet, as it has to read the move to keep `mounts` right.
- `on_it.glide = none` in `settle` stops a turn that is under way when the mount moves. It should move along instead.
- **Still on piles:** what rides the player themself or what the player sits on (`displays.seat`), what rides something whose place isn't known, and what rides something that moves by itself for the client: boats (10 ticks), minecarts (5), items, arrows and all that is thrown, falling blocks, TNT.
- Click areas stay on their clouds from 1.9 on. On 1.8 they can follow, which mends that they can't be clicked there while they ride.
- **Light up to 1.16.1:** step s736_751 lets each marker stand burn unless its ID is in `HAT_IDS`, as its feet are mostly in the ground. A stand that follows with its feet above the mount's feet must have the light of its place. The idea is a bit that no game uses (0x40) in the stand's flags, only for clients before 751, which that step takes out and heeds. With that flat items can be upright there from 1.9 on (`is_upright`).

### Heights

How high above its mount's place 26.4.1 has a rider, by 1.19.4's entity type from 0 on (`EntityType.Builder.passengerAttachments`, else the height of the type, *read in the 26.4.1 jar*). -1 is what can't be followed.

```
    0.6, 0.5, 1.975, -1.0, 0.42, 0.9, 0.5, 1.8, 0.0, -1.0, 2.0, 0.5125, 0.5, -1.0, -1.0, 0.7, 0.3, -1.0, 1.3687, 1.7, 0.6, 1.1125, -1.0, 2.0125, -1.0, 2.3506, 2.0, 3.0, -1.0, 2.8062, 0.2375,
    2.0, 0.8, -1.0, -1.0, -1.0, -1.0, -1.0, 0.6375, 0.375, -1.0, 4.0625, 12.0, 0.5, 0.8, 1.1125, 0.975, 1.4937, -1.0, 1.4438, 2.075, 2.0, 0.0, 2.7, -1.0, 0.0, 0.5, -1.0, 0.5, 0.0, 1.37,
    -1.0, 0.52, 0.0, -1.0, 1.3687, 1.2125, 0.6375, 0.5, 1.25, 0.4625, 0.3375, 0.8688, 2.0125, 2.0125, 2.0, 1.4, -1.0, 0.35, 0.6, 2.2625, 0.4, 1.2375, 1.0, -1.0, 0.2375, 1.99, 1.3188, 0.52,
    -1.0, 2.0938, 1.9, -1.0, -1.0, -1.0, 0.765, 0.8, 1.99, 1.7, 0.3, 0.0, -1.0, -1.0, 1.37, -1.0, 0.4, 0.5563, 0.7375, 1.95, 2.0, 1.95, 3.15, 2.2625, 3.5, 2.4, -1.0, 0.8187, 1.4937, 2.0125,
    1.3188, 2.125, 2.0, 1.8, -1.0,
```

- Slimes and magma cubes: 0.504375 times their size. A camel that sits: 1.43 lower. A small stand: half. A marker: 0. A player who sneaks 1.5, who glides, swims or spins 0.6, and whoever sleeps 0.2.
- Young ones have half of it, but these (by type) have their own: axolotl 0.1875, bee 0.25, camel 0.9, cat 0.3125, chicken 0.375, cow 0.75, dolphin 0.3125, drowned 0.98, fox 0.375, goat 0.53125, hoglin 0.875, horse 1.2075 (*not checked*), husk 0.98, mooshroom 0.75, ocelot 0.3125, panda 0.5625, pig 0.5, piglin 0.98, polar_bear 0.625, rabbit 0.4, sheep 0.5625, strider 0.65625, villager 0.98, wolf 0.4375, zoglin 0.875, zombie 0.98, zombie_villager 0.98, zombified_piglin 0.98.
- A type newer than 1.19.4 has the height of what it is shown as. That can be wrong.
- Chickens, foxes, frogs, llamas, turtles, wolves and ravagers have riders up to 0.3 behind the middle, which turns with the body. Not in the plan.

### How to prove it

A model of eight or more items and blocks with offsets on a mob that walks, turns, jumps and is teleported, and the same on another player, in Mojang's own 1.8.9, 1.9.4, 1.12.2, 1.14.4, 1.16.1, 1.16.5 and 1.19.3 beside 26.4.1. By night too, for the light. The bots' stages `floating-text` (it expects piles on the cow), `displays`, `block-displays`, `riders`, `click-areas`, `mannequin` and `shelves`.

**The cost decides.** Each stand that follows costs a packet for each move of its mount. With name tags over every player that is far more than now, when it is none. So measure 20 players who all have a tag of two lines and walk (`mobs-load.js`). If that is too much, let only those follow that a pile can't show: beside the middle, too low, or more than eight.

## 2. Blocks at their full size

A stand's head has a block at 5/8 or 7/16 of its size. The pack can have it larger: a model of the same block with a `display.head` for the full size, chosen by `custom_model_data`. Measured with trial packs on the branch `check/pack-loads` (`tests/harness/bin/pack-loads.js`, run 52487110805, three rounds, the middle one). "One" is 1,500 models: blocks alone at full size. "Three" is 4,500, for three sizes. "All" is 7,400, with 2,900 exact states.

Seconds until the game reads again, the first time after its start and later:

| | Today | One | Three | All |
|---|---|---|---|---|
| 1.14.4 | 5.74, 6.39 | 5.73, 6.35 | 6.02, 6.48 | 6.30, 6.81 |
| 1.16.5 | 7.22, 4.43 | 7.78, 4.67 | 7.92, 4.67 | 8.12, 4.80 |
| 1.18.2 | 7.62, 7.61 | 7.65, 7.46 | 7.84, 7.40 | 7.42, 7.56 |
| 1.19.3 | 3.03, 3.22 | 3.69, 3.30 | 3.56, 3.66 | 4.50, 4.04 |

The pack is 0.56 to 0.68 MB larger with "one", 1.34 to 1.47 with "three" and 2.11 to 2.24 with "all".

Decided: "one" on 1.14 to 1.19.3, after #1011, if the middle of the real pack's rounds isn't more than half a second slower on 1.14.4, 1.16.5, 1.18.2 or 1.19.3. Six rounds on 1.16.5 and 1.19.3, which lie up to 0.7 s apart, and against the pack just before. "Three" and the exact states: no. They stay counted as missing, with this table in the ROADMAP as the reason. 1.9 to 1.13.2: not now. Nothing of the real pack is made yet.

## 3. Also left

- Blocks that face the player, flat items up to 1.16.1 that neither face the player nor shine (their picture faces the player there), and the small shadow a display can have.
- A glow item frame shines on 1.14 to 1.16.5 only with a stand over it that wears its look. Not begun.
- Who sits on a happy ghast sees an ordinary ghast up to 1.19.3. Several riders on one ghast weren't tried.
- The red of a hurt glow squid is a little pale.
- On 1.9.4 the pack has no room for another mob before some is made.
