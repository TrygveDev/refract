**Refract 0.5.0**
Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server.

Updating from 0.4.0 or 0.3.0? You keep your world, players' belongings and settings. You need Calcite 1.0.0 or newer. Stop the server, replace `refract.calcite` in `plugins/` and start it again.

The server rebuilds packs in about half a minute. Older games download up to 8 MB of textures again, up to 24 MB with sounds. The new setting is `smooth_displays = 64`.

On 1.9 to 1.19.3 floating blocks, items and text slide and turn even without the pack. We tried this with commands only, without real plugins.

With the pack, newer blocks keep their look up to 64 blocks away on 1.13 to 1.19.3, twice as far as before.

**Fixed**
In 0.4.0, players on 1.19.4 to 1.21.11 who used the pack could lose their connection near a pale oak or poplar boat. This was rare.

In 0.3.0 and 0.4.0 the pack could hide dropped items beside heavy cores or dried ghasts on 1.13 to 1.17.1 and beside copper golem statues on 1.13 to 1.13.2. You could still pick them up.

Since 0.3.0 a failed sound download on 1.20.3 and newer could remove newer textures until you rejoined. Refract now tries again.

On 1.8 to 1.13.2 a block you cannot break comes back at once. It could stay gone for a second or two.

**Known limits**
On 1.9 to 1.12.2 many moving displays can slow the server. Set `smooth_displays = 0` to stop the sliding.
On 1.16.2 to 1.19.3 a still picture from your pack can hang up to half a block too high.
On 1.16.5 and older with `whole_height = true` (off by default), a fast fall can put you back 14 to 20 blocks once as the view shifts.
With the pack, items sink into copper golem statues on 1.13 to 1.19.3 and dried ghasts on 1.15 to 1.19.3 if dropped on top. You can still pick them up.

Download and known limits <https://github.com/TrygveDev/refract/releases/tag/v0.5.0>
Report a problem <https://github.com/TrygveDev/refract/issues>
