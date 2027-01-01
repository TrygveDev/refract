![Refract 0.6.0 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.6.0/assets/brand/release.png)

**Players on 1.9 to 1.19.3 stay connected when a plugin removes more than 64 moving displays at once.** On 0.5.0 this could kick nearby players.

Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server.

### Fixed since 0.5.0

- **1.8 to 1.8.9.** You can click NPCs from other plugins with either mouse button. Names set to always show are visible even when you look away.
- **1.13 to 1.18.2 with the pack.** Stripped logs above a door or a moving piston could turn into bamboo planks. Picking one wildflower could turn half the meadow into leaf litter. The blocks keep their look now.
- **1.8 to 1.18.1.** You can jump and build a tower under yourself. An anticheat plugin could mistake each jump for flying, put you back and warn the staff.
- **1.13 to 1.20.2 with the pack.** You can eat, draw a bow, throw a pearl or raise a shield while looking at newer blocks. On 1.16.5, for example, looking at deepslate could stop you.
- **1.9 to 1.21.1.** When a command or a plugin teleports the horse or boat you steer, you stay where it puts you. You can also look around on a train that a plugin moves, even on 1.8.
- **1.8 to 1.11.2.** Your game no longer says "Timed out" just because the pack took over 30 seconds to load. The server can still time out on a slow connection.
- **Older games** could show items sinking into mud, straw beds, dried ghasts and copper golem statues. They stay on top now. On beds and dried ghasts they can float up to a third of a block too high.

### New by version

- **1.8.** If you have used a server pack before and still have the folder, you can turn this one on with one click in chat. Otherwise [make the folder first](https://github.com/TrygveDev/refract/blob/v0.6.0/plugin/README.md#newer-textures-on-18). With the pack, 141 newer full blocks look like themselves up close, up from 101. That includes stripped logs, resin bricks and packed mud.
- **1.8 to 1.18.2.** You can sprint away from a warden. Its darkness used to stop you from starting to run.
- **1.8 to 1.20.2 with the pack.** Lava Chicken plays its own song. The first time you hear one of the largest discs you still hear an older song. Next time you join, the game downloads a larger pack once, 22 to 42 MB, with all of them.
- **1.9 to 1.13.2 with the pack.** Hold the button down to blow a goat horn or empty a bundle. You can see how worn your spear is while you charge. Up to 1.12.2 you can see it on a trident while you aim too.
- **1.9 to 1.21.10.** You can charge with a spear while holding a shield in your other hand. Up to 1.21.4 the shield looks white in its slot until you hold something else.
- **1.13 to 1.13.2.** Smokers and blast furnaces each show only their own recipes. With the pack you can pick berries near the top of the bush.
- **1.14 to 1.19.3 with the pack.** Blocks that plugins put on display are full size. On 1.16 to 1.19.3, text can stay flat against a wall or floor and keep its size, colors, box and shadow. It used to turn to face you.
- **1.20.5 and newer with the pack.** In adventure mode a tool for upright poplar logs works. One for poplar planks no longer cracks slabs of cherry or jungle wood.

<details>
<summary>More changes to building, displays, rides and sounds</summary>

### Building and digging

- Up to 1.18.2, a teleport while you dig or build no longer leaves a hole or a block that only you see.
- On 1.9 to 1.10.2 with the pack, aim at a shulker box from two blocks away for a moment before you open it. You keep the block in your hand. Sneak to place it.
- On 1.9 to 1.13.2 with the pack, you can aim under azalea leaves and at the tops of growing carrots, potatoes and nether wart. You stand two pixels down in mud. You can read and hit a hanging sign on a wall from the side.
- On 1.11 to 1.21.8 with the pack, you can eat, throw a snowball or place a block against the side or back of a shelf.
- On 1.13 to 1.16.5 with the pack, digging out the block above an icicle takes the whole icicle with it.
- With the pack, arrows no longer change newer wood on 1.16 to 1.21.4 or hide copper grates on 1.14 to 1.16.5. Kelp and vines in the Nether look right as soon as you place them on 1.14 to 1.21.3.
- With the pack, the outline fits sulfur spikes on 1.17 to 1.19.3 and decorated pots on 1.18 to 1.19.3. On 1.21.9 to 26.2 you can stand on a grown shelf mushroom where you see it.

### Displays and rides

- Up to 1.19.3, displays beside or behind a mob stay there as it moves. From 1.9 this works on boats and minecarts too. Floating text follows the mob when you come back and shows what it says now. Many displays can start moving together without jumping to the end.
- On 1.16 to 1.19.3, moving or very long text still turns to face you. Within eight blocks of text fixed to a wall or floor, other players cant push you and you dont see the swirl in a Nether portal.
- On 1.16.2 to 1.19.3, items a plugin shows on the ground have their colors back. They used to be black.
- On 1.9 to 1.21.10, other players sit above the shell of a nautilus. On 1.9 to 26.1, geysers toss your boat or mount into the air.
- On 1.9 to 26.2 with the pack, boats made of newer wood rock when hit or over bubbles. Your own boat still looks steady up to 1.19.3, and on newer versions while you turn it.

### Sounds

- With the pack, bubble columns fizz up to 1.12.2, campfires crackle up to 1.13.2 and bees hum up to 1.14.4. You hear your air bubbles pop up to 1.21.1, the wind on a happy ghast up to 1.21.5 and water on a nautilus up to 1.21.10.
- On 1.9 to 1.19.3 with the pack, brushing sounds like a brush instead of footsteps in sand. On 1.9 to 1.12.2 you can hear and see kelp, seagrass and sea pickles break.
- On 1.20.3 to 1.21.5 a busy computer could miss the download for the largest discs. Refract now waits for the download to start.

</details>

### Speed

- With **20 players on 1.9.4** and 200 displays tipping over twice a second, the slowest of 100 ticks took 54 and 56 ms in two runs before the [change](https://github.com/TrygveDev/refract/pull/1099). It took **24 ms** in both runs afterwards.
- On **1.8.9** with the pack and 256 armor stands in view, a floor of deepslate tiles went from 26 to 34, 15 to 19 and 19 to 24 frames per second on [three machines](https://github.com/TrygveDev/refract/pull/1131).
- With **50 players on older versions in a village**, a tick took [40.6 ms on average, down from 61.2](https://github.com/TrygveDev/refract/pull/1159). This took a development build of Calcite that sends a whole tick of packets to Refract at once. Calcite 1.0.2 still sends one at a time.

### Updating from 0.5.0

Use **Calcite 1.0.0 or newer** for Minecraft 26.4.1. Stop the server, replace `refract.calcite` in `plugins/` and start it again. Look for `Loaded plugin refract 0.6.0` in the log. You keep your world and settings.

**The packs changed.** Refract rebuilds them at startup. Players who use the pack download it again once. From now on, changing the pack for one version leaves the others alone.

If you use your own pack, keep it at or below **12 MB**, down from 13 MB, for every version through 1.20.2 to hear newer sounds. Above about **9 MB**, the largest discs on those versions still play older songs.

[Known limits](https://github.com/TrygveDev/refract/blob/v0.6.0/plugin/README.md#what-doesnt-work-yet) · [All changes since 0.5.0](https://github.com/TrygveDev/refract/compare/v0.5.0...v0.6.0) · [Report a problem](https://github.com/TrygveDev/refract/issues)
