![Refract. Many versions. One server. A beam of light enters a prism and leaves as four bands labelled 1.8, 1.12.2, 1.16.5 and 1.21.4.](assets/brand/banner.svg)

# Refract

Refract is a [Calcite](https://calcitemc.com) plugin that lets players on **Minecraft Java 1.8 to 26.4.1** play together on one 26.4.1 server.
You install one file. Players use your usual server address and install nothing. You need no proxy, extra port or configuration.

## Install

1. Use **Calcite 1.0.0 or newer** for Minecraft 26.4.1 on Linux x64, Linux ARM64 or Windows x64.
2. Stop the server. Download [**refract.calcite**](https://github.com/TrygveDev/refract/releases/latest/download/refract.calcite) and put it in `plugins/`.
3. Start the server. Look for `Loaded plugin refract` in the log.

**In online mode, players on 1.19.2 and older can join but cannot chat** until you [allow unsigned chat](plugin/README.md#chat-on-a-server-in-online-mode).

[Server guide](plugin/README.md) · [Is Calcite too old?](plugin/README.md#is-calcite-too-old) · [Latest release](https://github.com/TrygveDev/refract/releases/latest)

## What players see

Everyone plays in the same world. If a block is newer than your game, you see a similar block with the real name.
For example, on 1.8 leaf litter looks like a dead bush.

Your server builds an optional resource pack. The game normally asks once. You can decline and keep playing.
With the pack, players on **1.9 and newer** see most [newer blocks](docs/BLOCK_LOOKS.md) with their own textures up close.
Every newer item has its own texture on **1.14 and newer**. On **1.9 to 1.13.2**, nearly every newer item does.

On **1.8**, [turn the pack on yourself](plugin/README.md#newer-textures-on-18). A bug in 1.8.7 to 1.8.9 can crash the game if a folder is missing.

[How older games show newer blocks](plugin/README.md#what-your-players-see) · [Known limits](plugin/README.md#what-doesnt-work-yet) · [Items](docs/ITEMS.md) · [Block behavior](docs/BLOCKS.md) · [Mobs](docs/ENTITIES.md) · [Sounds](docs/SOUNDS.md) · [Windows](docs/WINDOWS.md)

The [server guide](plugin/README.md) also covers [your own resource pack](plugin/README.md#a-resource-pack-of-your-own),
[Velocity](plugin/README.md#a-velocity-proxy) and [slow servers](plugin/README.md#a-slow-server).

## Compatibility

Every version in the table can join and play. The percentages show how much looks, sounds or works the same as on 26.4.1 with the pack.
A red score can mean that a block looks different even though you can still use it.
These figures come from the tables in the latest code, which can be ahead of the last release.

[![Compatibility by Minecraft version. The table below gives the same figures for blocks, items, mobs, sounds and use.](assets/compatibility.svg)](docs/COMPATIBILITY.md)

<!-- The table of versions is made by tests/harness/bin/compatibility.js. Do not edit it by hand. -->

| Version | Joins and plays | Blocks | Items | Mobs | Sounds | Use | What works differently |
|---|:---:|---:|---:|---:|---:|---:|---|
| 26.4 to 26.4.1 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | Nothing |
| 26.1 to 26.3 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | None listed here |
| 1.21.9 to 1.21.11 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 100 % | None listed here |
| 1.21.2 to 1.21.8 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 99 % | 🟩 100 % | None listed here |
| 1.19.4 to 1.21.1 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 100 % | 🟩 99 % | 🟩 100 % | None listed here |
| 1.19 to 1.19.3 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 97 % | 🟩 99 % | 🟩 96 % | In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat (1.19.2 and older). Beyond 64 blocks, some newer blocks look like similar older ones. Without the resource pack, the smithing table opens as a hopper. |
| 1.17 to 1.18.2 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 97 % | 🟩 99 % | 🟩 96 % | In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat. Beyond 64 blocks, some newer blocks look like similar older ones. Without the resource pack, the smithing table opens as a hopper. |
| 1.14 to 1.16.5 | ✅ | 🟩 100 % | 🟩 100 % | 🟩 96 % | 🟩 98 % | 🟩 90 % | By default, players see a fixed slice of the overworld, 256 blocks high out of 384. In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat. Beyond 64 blocks, some newer blocks look like similar older ones. Without the resource pack, the smithing table opens as a hopper. |
| 1.13 to 1.13.2 | ✅ | 🟩 97 % | 🟩 100 % | 🟩 94 % | 🟩 98 % | 🟨 81 % | Lecterns open as ordinary books. Use the extra page at the end to turn the lectern's page or take the book. Without the resource pack, some newer windows open as older ones, including the loom. By default, players see a fixed slice of the overworld, 256 blocks high out of 384. In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat. Beyond 64 blocks, some newer blocks look like similar older ones. |
| 1.9 to 1.12.2 | ✅ | 🟩 95 % | 🟩 98 % | 🟩 92 % | 🟩 98 % | 🟨 76 % | Beyond 32 blocks, some newer blocks look like similar older ones. Lecterns open as ordinary books. Use the extra page at the end to turn the lectern's page or take the book. Without the resource pack, some newer windows open as older ones, including the loom. By default, players see a fixed slice of the overworld, 256 blocks high out of 384. In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat. |
| 1.8 to 1.8.9 | ✅ | 🟥 31 % | 🟥 32 % | 🟥 43 % | 🟥 22 % | 🟨 81 % | Most newer blocks, items and mobs look like similar ones from 1.8. Turn on the resource pack for newer sounds and some newer block textures. Many appear only up close. There is no off hand. Press jump twice quickly in the air to open your elytra. Some newer windows, including the loom, open as older ones. Lecterns open as ordinary books. Use the extra page at the end to turn the lectern's page or take the book. By default, players see a fixed slice of the overworld, 256 blocks high out of 384. In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat. |
| 1.8 to 1.8.9 with the pack turned on | ✅ | 🟥 43 % | 🟥 32 % | 🟥 43 % | 🟩 95 % | 🟨 81 % | Most newer blocks, items and mobs look like similar ones from 1.8. Some blocks have their own textures, often only up close. There is no off hand. Press jump twice quickly in the air to open your elytra. Some newer windows, including the loom, open as older ones. Lecterns open as ordinary books. Use the extra page at the end to turn the lectern's page or take the book. By default, players see a fixed slice of the overworld, 256 blocks high out of 384. In online mode, players can read chat but cannot send messages unless the owner allows unsigned chat. |

🟩 90 % or more · 🟨 75 % or more · 🟧 50 % or more · 🟥 less, rounded down. Each column shows the lowest score in that version range.

The last column gives examples. [See all known differences by version](docs/COMPATIBILITY.md#what-works-differently).

**Use** counts blocks, items and windows that work the same as on 26.4.1.
On 1.9 to 1.13.2, the pack gives newer items their own textures by showing them as tools. Those tools do not stack.
The server still handles the item correctly, but it does not count under Use.

**100 % means everything that version can do.** [See which limits we exclude and why](docs/COMPATIBILITY.md#what-isnt-counted).
On 1.19.3 and older we still count everything, including what the game cannot do. Use can reach at most 97 % from 1.17 to 1.19.3, 94 % from 1.14 to 1.16.5, 93 % from 1.13 to 1.13.2, 91 % from 1.9 to 1.12.2, 89 % from 1.8 to 1.8.9.
On 1.8 the pack is off by default. The two rows show what changes when you turn it on.

<!-- End of the table of versions. -->

We tested **Joins and plays** on all 52 protocols with bots and Mojang's own game, without an account.
We also tested real accounts on 26.3, 26.2, 1.21.10 and 1.21.1.

[See the results for each version](docs/COMPATIBILITY.md), including what we tested, how we counted and what works differently.

## How it works

![A player on 1.8 says hi. The message goes through the prism to the 26.4.1 server and out to players on 1.12.2, 1.16.5 and 1.21.4.](assets/brand/refract.gif)

Refract runs inside Calcite. Each step translates packets between two consecutive Minecraft protocols.
A packet from a player goes through the steps from their version to the server's. Replies follow the same steps in reverse.
Refract passes packets through unchanged whenever it can.

![A 1.8 client passes 51 steps to reach Calcite 26.4.1, a 1.12.2 client 41, a 1.16.5 client 25 and a 1.21.4 client 10.](assets/brand/how-it-works.svg)

Refract is an independent MIT implementation. It shares no code or mapping data with ViaVersion, ViaBackwards or ViaRewind.

## Contributing

Start with the [architecture](docs/dev/ARCHITECTURE.md) and [contributor guide](docs/dev/AGENT_GUIDE.md).
Then [build Refract](docs/dev/BUILDING.md) and check the [roadmap](docs/dev/ROADMAP.md) for open work.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Refract is not an official Minecraft product. It is not approved by or associated with Mojang or
Microsoft, and contains no Mojang code or assets.
