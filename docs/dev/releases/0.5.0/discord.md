**Refract 0.5.0**
Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server.

Updating from 0.4.0 or 0.3.0? You keep your world, players' belongings and settings. With Calcite 1.0.0 or newer, stop the server, replace `refract.calcite` in `plugins/` and start it again.

The file is 6 MB larger than in 0.4.0. Keeping packs for all versions takes up to about 70 MB more. Packs rebuild in about half a minute. Older games download up to 8 MB of textures again, up to 24 MB with sounds. Refract adds `smooth_displays = 64`.

On 1.9 to 1.19.3 floating blocks, items and text slide and turn even without the pack. We tested this with commands only, without real plugins.

With the pack, newer blocks keep their look up to 64 blocks away on 1.13 to 1.19.3.

**Fixed**
In 0.4.0, players with the pack on 1.19.4 to 1.21.11 could lose their connection near a pale oak or poplar boat after seeing a certain mix of mobs.

In 0.3.0 and 0.4.0 the pack could hide items dropped beside heavy cores or dried ghasts on 1.13 to 1.17.1 and copper golem statues on 1.13 to 1.13.2. You could still pick them up.

Since 0.3.0 a failed sound download on 1.20.3 and newer could hide newer textures until you rejoined.

On 1.8 to 1.13.2 a block you cannot break could disappear for a second or two.

**Known limits**
On 1.9 to 1.12.2 many moving displays can cause lag. Set `smooth_displays = 0` to stop the sliding.
On 1.16.2 to 1.19.3 a still picture from your pack can hang up to half a block too high.
On 1.16.5 and older with `whole_height = true` (off by default), a fast fall can put you back 14 to 20 blocks once as the view shifts.
With the pack, items dropped on copper golem statues (1.13 to 1.19.3) or dried ghasts (1.15 to 1.19.3) sink in. You can still pick them up.

Download <https://github.com/TrygveDev/refract/releases/tag/v0.5.0>
Report a problem <https://github.com/TrygveDev/refract/issues>
