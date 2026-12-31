![Refract 0.5.1 for Calcite 26.4.1](https://raw.githubusercontent.com/TrygveDev/refract/v0.5.1/assets/brand/release.png)

Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server. You install one file. Your players install nothing.

**If you run 0.5.0 and a plugin or data pack on your server moves floating blocks, items or text, update to keep players on 1.9 to 1.19.3 connected.** 0.5.1 fixes three faults and adds nothing new.

### Fixed

- **Players on 1.9 to 1.19.3 could lose their connection when many moving displays went away together.** Displays are the floating blocks, items and text that plugins and commands put up. It happened when more than 64 of them were on the move and all were removed in the same tick. After five lost connections within a minute, Calcite turned Refract off, and players on older versions could not join until you restarted the server. Only 0.5.0 has this fault.
- **On 1.8, players could sink into a shulker they stood on.** The server put them back again and again until the shulker moved.
- **On 1.13 to 1.13.2 with the pack, a slow server could take too long to send the recipes when a player joined.** The player then lost their connection. We have not seen this happen. On our test machine it took 13 of the 20 ms Calcite allows, and now takes half as long.

### If you cannot update yet

Set `smooth_displays = 0` in `plugins/refract/config.toml` and restart the server. This prevents the first fault on 0.5.0. Displays then jump to where they are going instead of sliding.

### Updating

**You keep your world, your players' belongings and your settings.** Nothing new to configure.

1. Download **refract.calcite** below (39.6 MB). Stop the server and replace the file in `plugins/`.
2. Start the server. Look for `Loaded plugin refract 0.5.1` in the log.

The packs are the same as in 0.5.0, so players who have them download nothing again.

Updating from 0.4.0 or older? Read [what changed in 0.5.0](https://github.com/TrygveDev/refract/releases/tag/v0.5.0) first. Your players download newer textures once.

You need Calcite 1.0.0 or newer. To go back to 0.5.0, stop the server, put the old file back and start the server again.

### What we tested

**With this file on Calcite 1.0.2**

- Bots played a full session on all 52 versions, on both Linux and Windows.
- We ran Mojang's own game on every version and looked at the pictures from each.
- We removed 128 moving blocks, items and texts at once, up to a second after they set out. With 0.5.0, Mojang's game lost its connection on 1.12.2, 1.16.5 and 1.19.3. With 0.5.1 it stayed connected on all three. Bots did the same 120 times on five versions from 1.9.4 to 1.19.3 without losing the connection.
- On 1.8.9 we stood on a shulker in Mojang's own game while it opened, closed and died.
- We updated from 0.5.0 on Linux, Windows and Linux ARM64. On 1.12.2, 1.20.4 and 1.21.4 we also updated with `restart` while a player was online in Mojang's own game. They stayed connected and downloaded no pack again.

**On other versions of Calcite**

- Bots played through survival on Calcite 1.0.2 and on the nightly build of 31 December, on 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.19.3 and 1.21.4.
- On Calcite 1.0.0 they did the same on 1.8.9, 1.13.2 and 1.19.3, and we ran Mojang's own game on 1.8.9, 1.12.2, 1.16.5 and 1.19.3.

**Not tested:** real plugins with floating blocks, items or text, as we only used commands. Real Microsoft accounts, a real Bedrock game, ARM servers outside GitHub, and Windows on a processor without AVX2.

[Known limits](https://github.com/TrygveDev/refract/blob/v0.5.1/plugin/README.md#what-doesnt-work-yet) · [All changes since 0.5.0](https://github.com/TrygveDev/refract/compare/v0.5.0...v0.5.1) · [Report a problem](https://github.com/TrygveDev/refract/issues)

SHA-256 of `refract.calcite` is `698796952033dd6c63770df46e3ec37617b75eea1f69f1cd4fa6801468d42d70`.
