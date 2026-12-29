**Refract 0.5.0**
Refract lets players on Minecraft Java 1.8 to 26.4.1 play together on your Calcite 26.4.1 server.

Updating from 0.4.0? [[World and settings. First start, pack sizes and new settings.]] You need Calcite 1.0.0 or newer. Stop the server, replace `refract.calcite` in `plugins/` and start it again.

On 1.9 to 1.19.3 floating blocks, items and text slide and turn even without the pack. Put a list above a player and you can read every line as they walk. We tried this with commands only, without real plugins.

With the pack, newer blocks keep their look up to 64 blocks away on 1.13 to 1.19.3, twice as far as before. On 1.9 to 1.12.2 cherry leaves no longer turn into pink wool in the distance.

[[only if #1017]] In 0.3.0 and 0.4.0 the pack could hide dropped items and experience beside a heavy core or dried ghast on 1.13 to 1.17.1 and copper golem statues on 1.13 to 1.13.2. You could still pick them up. Now they stay in sight.

Since 0.3.0 a failed sound download could take the newer textures with it on 1.20.3 and newer. Refract now tries again. On 1.8 to 1.13.2 a block you are not allowed to break comes back at once. It could stay gone for a second or two.

On 1.9 to 1.12.2 many moving displays can slow your server down. Set `smooth_displays = 0` to stop the sliding.
On 1.16.2 to 1.19.3 a still picture from your own pack can hang up to half a block too high.
With `whole_height = true` (off by default) a fast fall can put you back 14 to 20 blocks once as the view shifts on 1.12.2 to 1.16.5.

Download and known limits <https://github.com/TrygveDev/refract/releases/tag/v0.5.0>
Report a problem <https://github.com/TrygveDev/refract/issues>
