**Refract 0.5.1**
If you run 0.5.0 and a plugin or data pack moves floating blocks, items or text, update to keep players on 1.9 to 1.19.3 connected.

**Fixed**
In 0.5.0, players on 1.9 to 1.19.3 could lose their connection when more than 64 moving blocks, items or texts were removed in the same tick. After five of those within a minute Calcite turned Refract off, and players on older versions could not join until you restarted the server.

On 1.8, players could sink into a shulker they stood on and were put back again and again.

On 1.13 to 1.13.2 with the pack, a slow server could take too long to send the recipes when a player joined, and the player lost their connection. We have not seen this happen.

**Updating**
You keep your world, players' belongings and settings. Stop the server, replace `refract.calcite` in `plugins/` and start it again. Players who have the packs from 0.5.0 download nothing again.

Cannot update yet? Set `smooth_displays = 0` in `plugins/refract/config.toml` and restart the server.

Download <https://github.com/TrygveDev/refract/releases/tag/v0.5.1>
Report a problem <https://github.com/TrygveDev/refract/issues>
