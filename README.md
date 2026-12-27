![Refract. Many versions. One server. A beam of light enters a prism and leaves as four bands: 1.8, 1.12.2, 1.16.5 and 1.21.4.](assets/brand/banner.svg)

# Refract

Players on **Minecraft Java 1.8 to 26.4.1** on one [Calcite](https://calcitemc.com) 26.4.1 server. Refract is a plugin in one file. Your players
install nothing and join on the address they always use.

## Install

1. Use **Calcite 1.0.0** or newer, for Minecraft 26.4.1.
2. Stop the server and put [**refract.calcite**](https://github.com/TrygveDev/refract/releases/latest/download/refract.calcite) in `plugins/`.
3. Start the server.

That's it. No proxy, no extra port, nothing to set. **[The guide](plugin/README.md)** says what your players see, what doesn't work yet, and what to do with a resource pack of
your own, a Velocity proxy or a slow server.

The file is for Linux x64, Linux ARM64 and Windows x64. [What is new](https://github.com/TrygveDev/refract/releases/latest), and [how to tell if your Calcite is too old](plugin/README.md#is-calcite-too-old).

## What players see

Everyone plays in the same world. What a game doesn't know is shown as the closest thing it has, under its real name: leaf litter is a dead bush on 1.8.

With a small resource pack that your server makes and hands out by itself, players see many newer things as they are: **every newer item on 1.14 and newer**, nearly all on 1.9 to
1.13.2, and from 1.9 on most [newer blocks](docs/BLOCK_LOOKS.md) near them. The game asks each player once, and who says no plays on without. On 1.8
[each player turns it on themselves](plugin/README.md#newer-textures-on-18), because of a bug in that game.

[By version](plugin/README.md#what-your-players-see) · [Every item](docs/ITEMS.md) · [Every block with its own look](docs/BLOCK_LOOKS.md) · [How each block acts](docs/BLOCKS.md) · [Every mob](docs/ENTITIES.md) · [Every sound](docs/SOUNDS.md) · [Every window](docs/WINDOWS.md) · [What doesn't work yet](plugin/README.md#what-doesnt-work-yet)

## Compatibility

[![How much of Minecraft 26.4.1's blocks, items, mobs and sounds each version gets as itself, and how much works alike. The table below has the same numbers.](assets/compatibility.svg)](docs/COMPATIBILITY.md)

Every version from 1.8 to 26.4.1 joins and plays. The numbers say how much of 26.4.1 a player on it sees, hears and uses as it really is, once they said yes to
the resource pack that your server offers them:

<!-- The table of versions is made by tests/harness/bin/compatibility.js. Do not edit it by hand. -->

| Version | Joins and plays | Blocks | Items | Mobs | Sounds | Use | What works differently |
|---|:---:|---:|---:|---:|---:|---:|---|
| 26.4 to 26.4.1 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | Nothing |
| 26.1 to 26.3 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 97 % | 🟩 99 % | 🟩 99 % | From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.21.9 to 1.21.11 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 97 % | 🟩 99 % | 🟩 98 % | Players don't see their own spear being charged (1.21.10 and older). From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.21.2 to 1.21.8 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 96 % | 🟩 98 % | 🟩 97 % | Players don't see their own spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.19.4 to 1.21.1 | ✅ | 🟩 99 % | 🟩 100 % | 🟩 93 % | 🟩 98 % | 🟩 97 % | Players don't see a spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.19 to 1.19.3 | ✅ | 🟩 97 % | 🟩 100 % | 🟨 88 % | 🟩 98 % | 🟩 96 % | These players can't chat on a server in online mode until the owner changes one setting (1.19.2 and older). Without the resource pack, the smithing table opens as a hopper. Players don't see a spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.17 to 1.18.2 | ✅ | 🟩 97 % | 🟩 100 % | 🟨 83 % | 🟩 97 % | 🟩 95 % | These players can't chat on a server in online mode until the owner changes one setting. Without the resource pack, the smithing table opens as a hopper. Players don't see a spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.14 to 1.16.5 | ✅ | 🟩 95 % | 🟩 100 % | 🟨 81 % | 🟩 96 % | 🟩 90 % | Players see 256 of the world's 384 blocks of height at a time, those around them. These players can't chat on a server in online mode until the owner changes one setting. Without the resource pack, the smithing table opens as a hopper. Players don't see a spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.13 to 1.13.2 | ✅ | 🟩 95 % | 🟩 99 % | 🟨 81 % | 🟩 96 % | 🟨 87 % | A lectern opens as the book on it. Without the resource pack, some newer windows, such as the loom's, open as older ones. Players see 256 of the world's 384 blocks of height at a time, those around them. These players can't chat on a server in online mode until the owner changes one setting. Players don't see a spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.9 to 1.12.2 | ✅ | 🟩 94 % | 🟩 98 % | 🟨 79 % | 🟩 95 % | 🟨 83 % | A lectern opens as the book on it. Without the resource pack, some newer windows, such as the loom's, open as older ones. Players see 256 of the world's 384 blocks of height at a time, those around them. These players can't chat on a server in online mode until the owner changes one setting. Players don't see a spear being charged. From more than 32 blocks away, some newer blocks look like a similar older one. |
| 1.8 to 1.8.9 | ✅ | 🟥 31 % | 🟥 32 % | 🟥 43 % | 🟥 22 % | 🟨 81 % | Most newer blocks, items and mobs look like a similar one from 1.8. Players can turn on a resource pack, which plays the newer sounds and shows some of the blocks as they really look, many of those only up close. There is no off hand. Elytra open with two quick presses of the jump key in the air. Some newer windows, such as the loom's, open as older ones. A lectern opens as the book on it. Players see 256 of the world's 384 blocks of height at a time, those around them. These players can't chat on a server in online mode until the owner changes one setting. |
| 1.8 to 1.8.9 with the pack turned on | ✅ | 🟥 43 % | 🟥 32 % | 🟥 43 % | 🟩 95 % | 🟨 81 % | Most newer blocks, items and mobs look like a similar one from 1.8. Some blocks look as they really do, many of those only up close. There is no off hand. Elytra open with two quick presses of the jump key in the air. Some newer windows, such as the loom's, open as older ones. A lectern opens as the book on it. Players see 256 of the world's 384 blocks of height at a time, those around them. These players can't chat on a server in online mode until the owner changes one setting. |

🟩 90 % or more · 🟨 75 % or more · 🟧 50 % or more · 🟥 less, rounded down. A row for several versions has the lowest number of them. **Use** is how many blocks, items and windows work just like on 26.4.1.
On 1.8 the resource pack is off until the player turns it on, so 1.8 has two rows: one without it and one with it.

<!-- End of the table of versions. -->

**Red means that much looks different, not that it doesn't work.** What an older game lacks is shown as the nearest thing it has. The numbers are counted from the
tables Refract works by, and are about the newest code, which can be a little ahead of the last release.

*Joins and plays* is tried on each of the 52 protocols, by bots and in Mojang's own game, without an account. With a real account it was 26.3, 26.2, 1.21.10 and 1.21.1.
On a server in online mode players on 1.19.2 and older can't chat until you [change one setting](plugin/README.md#what-doesnt-work-yet).
**[The table of every version](docs/COMPATIBILITY.md)** says what each number counts, what was played, and all that works differently.

## How it works

![A player on 1.8 says hi. The message goes through the prism to the 26.4.1 server and out to players on 1.12.2, 1.16.5 and 1.21.4.](assets/brand/refract.gif)

Refract runs inside Calcite. It has one small translator, called a step, between each protocol and the next. Packets from
a client pass the steps between its version and the server's. Packets to the client take them in
reverse. A packet that needs no change goes through untouched.

![A 1.8 client passes 51 steps to reach Calcite 26.4.1, a 1.12.2 client 41, a 1.16.5 client 25 and a 1.21.4 client 10.](assets/brand/how-it-works.svg)

Refract is an independent MIT implementation. It shares no code or mapping data with
ViaVersion, ViaBackwards or ViaRewind.

## Contributing

Read [ARCHITECTURE](docs/dev/ARCHITECTURE.md) and [AGENT_GUIDE](docs/dev/AGENT_GUIDE.md) first, then [how to build it](docs/dev/BUILDING.md). What is left to do is in the
[roadmap](docs/dev/ROADMAP.md).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Refract is not an official Minecraft product. It is not approved by or associated with Mojang or
Microsoft, and contains no Mojang code or assets.
