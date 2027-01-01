# Compatibility boundaries

Refract runs inside Calcite 26.4.1 (protocol 779). Unless noted, these limits also apply to stable Calcite 1.0.
We pin the release SDK and test server to [4e8a6d60](https://github.com/ellipog/calcite/commit/4e8a6d608f5d6e6f612b4b5de372374537c28cbb), Calcite's `main` on 31 December 2026.
See [Building Refract](BUILDING.md) for the builds.

[Calcite #1296](https://github.com/ellipog/calcite/pull/1296) fixed the original login wait.
[Calcite #1329](https://github.com/ellipog/calcite/pull/1329) added the per-connection heap Refract uses.

## What the host controls

- With [Calcite #1368](https://github.com/ellipog/calcite/pull/1368), the default policy
  grants the bundle in `plugins/` its requested `raw_packets` access unless denied.
  See [the guide](../../plugin/README.md#servers-with-strict-trust) for strict mode.
- Calcite 1.0.2 and older allow **256 connection heaps** at once (`MAX_CONNECTION_HEAPS`). At that limit it refuses further connections from versions other than 26.4.1 and logs the reason.
  With [Calcite #2714](https://github.com/ellipog/calcite/pull/2714), which no released Calcite has yet, it is `max-players` and 256 more, up to 768 ([measured](TESTING.md#a-crowd)). Refract needs no change for it.
  Calcite creates a native instance on demand for each claimed connection. The plugin heap limit bounds memory per connection.
  Calcite releases the heap on close, failure or disable. Only native plugins have this feature.
  See [how much memory an older player uses](TESTING.md#what-older-players-cost).
- Calcite owns authentication and access checks. Refract translates legacy hello and success
  packets, starts compression at the older protocol's boundary and acknowledges login on
  behalf of clients predating configuration. With [Calcite #1350](https://github.com/ellipog/calcite/pull/1350),
  Calcite negotiates the older exchange for 1.8 through 26.3. Refract passes the challenge
  and response through. The host checks the session and supplies the accepted profile.
- **Calcite moves some mounts for the player.** Since 1.9 the game of whoever steers a mount moves it and tells the
  server where it is. 1.8 never does, and a newer game doesn't when it shows the mount as something nobody steers: a
  strider up to 1.15.2, a happy ghast up to 1.21.5, a nautilus up to 1.21.10. For those Refract calls
  `connection_server_steers` ([Calcite #1447](https://github.com/ellipog/calcite/pull/1447), plugin API 1.12), and the
  server moves the mount by vanilla's own rules from the keys the player holds. The rider then sees each move a
  round trip later than their key.
- **Calcite leaves out the rest of a click that a block or a mob took.** An older client is shown another block in the place of one
  it doesn't know. Its game goes on after a click that the real one took, and uses the item in the hand as well. Only the server knows
  better, so Refract calls `connection_use_once` ([Calcite #1457](https://github.com/ellipog/calcite/pull/1457)) for every
  client it translates. What takes time, such as eating or drawing a bow, the client starts to show until the server stops it.
  From a boat it holds for 1.17 to 1.20.1 since [Calcite #1487](https://github.com/ellipog/calcite/pull/1487).
  - The rest of the click has to come in the same tick or the next. If the line loses that packet and sends it again, it comes later and is a click of its own: now and then from 90 ms
    late on, and nearly always from 120 ms (*measured* with bots on 1.8.9, 1.12.2 and 1.16.5, run 52982362068). [Calcite #2698](https://github.com/ellipog/calcite/pull/2698) makes it half a
    second, if nothing came between. No released Calcite has it yet. Refract can't do that itself, as only the server knows whether the block took the click.
    It says when the game itself took one: such a game swings its arm at once, and the newest server gets no swing, so a `tick_end` goes there in its place (`steps/s767_768`). Stage `late-click` checks both.
- **Calcite sends a client its chunks and items once more** when Refract calls `connection_resend` ([Calcite #1517](https://github.com/ellipog/calcite/pull/1517), plugin API 1.16), for one that got
  the newer textures while it was in the world ([LEGACY_TEXTURES](LEGACY_TEXTURES.md#how-it-works)). Two small things are left there: with a view distance over 32 the near chunks wait for all the
  far ones, and a torch placed in the tick its chunk goes again can come with the light from before.
- **Calcite sends a client one chunk once more** when Refract calls `connection_resend_chunk` ([Calcite #1796](https://github.com/ellipog/calcite/pull/1796), plugin API 1.26): up to 1.13.2 in place of a list of 64
  changed blocks or more, for which those games would work out the light one by one and stand still for seconds ([how](../steps/notes/s754_755.md#many-changed-blocks-at-once-the-chunk-itself-up-to-1132)).
- **Updating light.** From 1.14, Refract calls `connection_resend_light` ([Calcite #1799](https://github.com/ellipog/calcite/pull/1799), plugin API 1.38) when a block changes and the game [uses its stand-in for lighting](../steps/notes/s777_778.md#blocks-whose-light-the-client-doesnt-know).
  Calcite resends the light for the affected sections. Through 1.13.2 it resends the chunk.
  Stable Calcite 1.0 returns `unsupported`, so Refract also requests the whole chunk there (`only_chunks` in `lights.calx`).
  - *Seen* on 1.0. We read the light level in Mojang's own 1.14.4, 1.16.5 and 1.18.2 with candles, berries, lichen and a campfire (runs 52270721480, 52270725680, 52274093751 and 52281235532).
    We also checked an old copper bulb on 1.17.1, 1.20.1 and 1.20.2 (run 52281559604).
  - *Read in code.* Trial spawners and vaults follow the same path.
- **Checking stacks.** Since 1.21.5, a click reports the contents of each slot with a checksum per component.
  Refract cannot reproduce the server's checksums for older clients. It sends none and calls `connection_clicks_by_item` ([Calcite #1452](https://github.com/ellipog/calcite/pull/1452)).
  Calcite then compares the item and count. Otherwise it resends named or enchanted stacks after every click. With latency, the stack briefly jumps back onto the cursor.
- **Behind a [Velocity proxy](TESTING.md#behind-velocity)**, clients from 1.13 on are let in on the same proof as
  26.4.1: Calcite asks the proxy who the player is and checks its signature with the shared secret. Refract
  passes the question and the answer through ([Calcite #1436](https://github.com/ellipog/calcite/pull/1436)).
  1.8 to 1.12.2 can't join there. They have no login packet to ask with, Velocity's signed forwarding refuses them
  itself, and its two older ways don't sign what they say about the player.
- **A `restart` keeps older players on Linux only.** Calcite's hot restart hands its players to a new process, and starts the game of those whose version a plugin translates over where they stand
  ([Calcite #1603](https://github.com/ellipog/calcite/pull/1603)), for a plugin that says it can take them up again. Refract does, and its packs come along
  ([through a restart](TESTING.md#through-a-restart), [how the packs are tested](TESTING.md#drag-and-drop-and-the-resource-packs)). On macOS Calcite does the same, but Refract has no library for it.
  Windows has no hot restart: the server tells everyone to join again, 26.4.1 too, stops, and starts again by itself. With
  `restart-transfer-address` in `calcite.properties` and `accepts-transfers` in `server.properties` it sends its players to that address instead. Games before 1.20.5 can't be sent on, so Calcite tells those to join again.
- **When the server crashes, older players are out and have to join again.** On Linux and macOS Calcite keeps the connections in a process of its own, which holds its players on 26.4.1 until the server is back. On Windows a crash ends the server for everyone. That process writes to them itself and knows only the packets of 26.4.1, so it closes the
  connection of everyone a plugin translates for ([D2641](https://github.com/ellipog/calcite/blob/main/docs/decisions/D2641.md)). To hold them, Calcite would need the bytes for each version from Refract beforehand, a keep-alive among them.
- **Older players can't go from one server of a Calcite network to another.** From Calcite 1.2 on, one Calcite on Linux or macOS can run several servers behind one port (`network.toml`), and a plugin sends players from one to the next. The same process does that by asking the game back to
  configuration, which it can't do for a game that a plugin translates for ([D2758](https://github.com/ellipog/calcite/blob/main/docs/decisions/D2758.md)). So it says no: they play on where they are, on the server that takes new players, and since [Calcite #2692](https://github.com/ellipog/calcite/pull/2692) they read "Incompatible client! Please use 26.4.1" in chat, where it said "Can't connect to server" before. *Read in code and docs*, not played.
- **Messages to a region or the plugin's global instance can arrive late.** Calcite delivers them while the plugin has time left in the tick.
  With many older clients, translating packets can use that time every tick. When a tick starts late, stable Calcite 1.0 delivers no messages.
  Newer builds allow a tenth of a tick ([Calcite #1949](https://github.com/ellipog/calcite/pull/1949)).
  With twenty players on one GitHub machine, a reply took over 20 seconds.
  Keep player actions independent of these messages. Refract waits at most one second before showing the world while it checks saved player data (`ctx.recall`)
  and whether a pack is coming (`ctx.await_pack`). It still uses later replies.
- The native client is left alone. The plugin claims implemented older release protocols,
  using the announced version for status. Other versions follow Calcite's built-in refusal.

## Game and test limits

- Through 1.16.5 only 256 blocks of each dimension are visible at a time. With `whole_height = true` which ones [goes with the player](WHOLE_HEIGHT.md). With `false`
  it is always Y -64 through 191, shown 64 blocks higher, or with [`true_heights`](../../plugin/README.md#true-heights)
  Y 0 through 255 with bedrock at Y 0. Heights in text and commands are never changed.
- On 1.15.x piglins, hoglins and striders use older entity models.
- The [modern client](../../tests/harness/modern-gameplay.md) tests all 18 offline stages
  on 26.2 through 26.4.1. The online checks use a local substitute for Mojang's session
  service. They verify the returned profile and require an invalid session to stay out.
  The local test server has `enforce-secure-profile=false`. The tests cover 52 wire
  protocols. They do not establish compatibility with every official client build,
  live account, profile policy, item, block or entity. Separate [real-client checks](TESTING.md#real-client-checks)
  used one account with secure profiles enabled on four releases.
- With `online-mode=true` and `enforce-secure-profile=true`, which is Calcite's default as it is vanilla's, the server refuses every
  unsigned chat message and every command with a signed argument (`/msg`, `/me`, `/say` and the like). Games through 1.18.2 sign nothing, and what 1.19 to
  1.19.2 sign is made another way than 26.4.1 checks, so [step 760_761](../../engine/steps/s760_761/chat.calx) drops it. Those players get in
  and play, but nobody hears them. Nobody can sign for them, and Refract doesn't go around the owner's setting: the
  log says once what to set (`plugin/unsigned.calx`). With `unsigned-chat-for-older-versions=true` in `calcite.properties` Calcite takes theirs unsigned
  and still wants everyone else's signed ([Calcite #2710](https://github.com/ellipog/calcite/pull/2710)). It then tells their connection that
  chat isn't enforced, so the log says nothing and Refract has nothing to do for it. Chat of 1.19.3 through 1.21.11 keeps its signature through every step.
  `check-online.mjs --secure-chat` tests both, and `--any-chat` the same with `enforce-secure-profile=false`: Calcite still takes the chat sessions of newer players then
  and passes their signatures on. `--older-unsigned` tests the new setting. Servers with `online-mode=false` aren't affected. One behind Velocity that kept `online-mode=true` is: Calcite
  leaves the accounts to the proxy then, and still asks for signed chat.
- [Calcite #1340](https://github.com/ellipog/calcite/pull/1340) adds an opt-in notification
  for translators that own login. Refract still uses host authentication. The callback
  alone cannot make a legacy client answer a modern challenge.
- [Calcite #1341](https://github.com/ellipog/calcite/pull/1341) merged a 20 ms allowance per
  translator frame on a fresh install. Ordinary tick work keeps its 10 ms limit.
  An explicit per-plugin limit still applies. An overrun disconnects the client, and five in
  a minute switch the plugin off for everybody. Calcite counts the processor time of the call, so a slower
  processor matters and a busy machine doesn't, and loop turns, 20 million a frame. A call of a function
  counts as a turn too. A million of Refract's turns take 0.5 to 2.5 ms, so the time runs out first. What an owner can set is in the
  [plugin's README](../../plugin/README.md#a-slow-server).
  The chart records runs with no operator override.
- Direct clients range from 1.8 (47) through native 26.4.1 (779). The manifest pins
  the server to 779. Older server protocols are outside this build.
- The 1.8 client has no offhand. Its elytra open with two presses
  of the jump key, and Refract tells it every tick how they carry it. Some newer items and entities appear as substitutes.
  See the [1.8 step](../steps/notes/s047_107.md). Older clients can also lack
  newer containers. Clients before 1.12 have no recipe book.
