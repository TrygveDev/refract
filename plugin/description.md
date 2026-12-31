## Refract for Calcite

Refract lets players on Minecraft Java 1.8 to 26.3 join players on 26.4 and 26.4.1 in the same world on your Calcite 26.4.1 server.
Players use your usual address and install nothing. Calcite still handles login and access checks.

## Install

1. Use Calcite 1.0.0 or newer for Minecraft 26.4.1. The Legacy build works on processors without AVX2.
2. Stop the server. Put one copy of `refract.calcite` in `plugins/`.
3. Start the server. Look for `Loaded plugin refract` in the log.

The same file works on Linux x64, Linux ARM64 and Windows x64. You need no proxy, extra port or configuration.
If Refract fails to load, only players on 26.4 and 26.4.1 can join. Check your Calcite version first.

## What players see

If a block is newer than a player's game, Refract shows a similar block with the real name.
For example, leaf litter looks like a dead bush on 1.8 without the pack.

## Newer textures on older clients

Your server downloads textures from Mojang on its first start and offers players an optional resource pack.

- On 1.9 and newer, players see most newer blocks up close with their own textures. They hear many newer sounds from their next visit.
- On 1.14 and newer, every newer item has its own texture.
- On 1.9 to 1.13.2, nearly every newer item has its own texture. Blocks and food can still look like older items in your hand.

**Players on 1.8 turn the pack on themselves.** Minecraft 1.8.7 to 1.8.9 crashes if you accept any server pack without a `server-resource-packs` folder in your game folder.
Mojang fixed this in 1.9. On 1.8 a chat message explains how to create the folder and lets players choose. You can turn the message off.

[How the resource pack works](https://github.com/TrygveDev/refract/blob/main/plugin/README.md#newer-textures)

## Before you open your server

Try your world on the versions your players use. Players on 1.16.5 and older see only 256 of the overworld's 384 blocks of height at a time.
In online mode, players on 1.19.2 and older can join but cannot chat unless you [allow unsigned chat](https://github.com/TrygveDev/refract/blob/main/plugin/README.md#chat-on-a-server-in-online-mode).

[What players see by version](https://github.com/TrygveDev/refract#compatibility) · [Test results](https://github.com/TrygveDev/refract/blob/main/docs/COMPATIBILITY.md) · [Known limits](https://github.com/TrygveDev/refract/blob/main/docs/dev/CALCITE_LIMITS.md) · [Report a problem](https://github.com/TrygveDev/refract/issues)

## Permissions

Calcite grants these by default. If you use [strict trust](https://github.com/TrygveDev/refract/blob/main/plugin/README.md#servers-with-strict-trust), you must approve Refract as a native plugin.

- `raw_packets` lets Refract translate traffic between Minecraft versions.
- `net_http` and `files` let it fetch and store textures and sounds. It also uses `net_http` to look up skins for mannequins identified by a player name or UUID.
- `persistence` lets it detect stalled downloads, cache skins and remember each 1.8 player's choice about the pack.
- `data_folder` lets it remember which players have downloaded the largest music discs.
- `events` lets it see whether copper had wax on it, so the axe sounds right on 1.16.5 and older.

Refract is an independent Calx plugin. Its source code is available under the MIT license.
