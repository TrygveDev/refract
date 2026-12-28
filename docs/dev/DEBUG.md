# Debug mode: reading the output and reporting a glitch

Use debug mode to follow one connection and [turn a glitch into a report](#from-a-glitch-to-a-report).
[Turn it on in the server settings](../../plugin/README.md#debug-mode), reproduce the problem once and disconnect.
Start with [faults](#faults) in the [summary](#the-summary). Use [the trace](#the-trace) to follow individual packets.

Look for `[refract]` in the server log. The plugin cannot write a separate debug file.

## What is logged

| When | Lines |
|---|---|
| Startup | `Settings:` shows how Refract read each flag and number in `config.toml` and which lists changed. For an address it only says whether you set one. The harness stops if the settings differ from the test request. Look next for `Debug mode is on` and a warning for each configuration error |
| A packet is lost to a fault | A warning at once, for the first 3 occurrences of each distinct fault |
| With `trace = true` | One line per packet, except those in `trace_skip` |
| The player leaves | The summary |

With `debug` off, the log still gets one line for each kind of lost packet in a server run, with the player it hit first (`plugin/lost.calx`):

```
Translation error in s758_759 for entity_effect on 759: not enough bytes: 1 wanted, 0 left (first for R758, 1.18.2 (protocol 758))
```

Refract groups faults by step, packet and cause. The message can include a block or mob number, so it does not affect the grouping.
The same fault on another connection produces no extra line. After 64 kinds, Refract warns that it will omit the rest.
When a connection closes, the log gives counts if it lost packets.

*Tried* on 24 December 2026 on Windows, with two handlers broken on purpose: 1.8.9, 1.16.5 and 1.18.2 lost six packets each, and the log got two such lines and three of counts.

## The summary

From a 1.8.9 bot that dug, placed blocks, moved items and opened a chest (the chain is
shortened here):

```
debug summary for RefractBot, 1.8.9 (protocol 47): 8 packets forwarded, 399 translated, 5969 handler runs, 0 lost to faults, 38 dropped by steps
  chain 47 > 107 > 108 > ... > 778 > 779
  totals: dropped_by_step 38, consumed_by_step 165
  dropped_by_step: s763_764 S>C chunk_batch_start x17, s761_762 S>C bundle_delimiter x8
  consumed_by_step: s758_759 S>C acknowledge_player_digging x3, s768_769 S>C player_info x1, s776_777 C>S arm_animation x3
```

- **forwarded** packets went through with their bytes untouched. **translated** ones ran handlers.
- **chain** lists the protocols between the client and the server. Step `s763_764` sits between
  763 and 764.
- `S>C` is from the server to the client, `C>S` the other way.

### Faults

A fault is a bug, in Refract or in what it was sent. Each distinct one gets its own line with its
count, step, state, direction, packet, and the first and latest message:

```
  handler_failed x2 s047_107 play clientbound set_slot (protocol 107, ID 0x16): bad slot (latest: worse slot)
```

| Name | Meaning |
|---|---|
| `handler_failed` | A handler returned an error. The packet was dropped. |
| `unhandled` | No step handles the packet. It was dropped. |
| `unknown_packet` | The protocol has no packet with this ID in this state. |
| `unknown_name` | A step sent a packet the other side doesn't have in its current state. |
| `malformed` | The handshake could not be read. |
| `runaway` | Handlers kept answering each other and were cut off. |

The protocol and ID are those at that place in the chain, not the client's. The step's table in
`engine/steps/` has the packet under the same name.

### Routine losses

These are steps doing what they were written to do, and every normal join has dozens. They matter
when the packet in question is the one the glitch is about.

| Name | Meaning |
|---|---|
| `dropped_by_step` | The step's table drops the packet: the other side has nothing like it. |
| `consumed_by_step` | A handler took the packet and sent nothing in its place, usually to remember it. |

### Substitutions

`substituted item 3 (2 distinct): 900 as 1 x2, 901 as 1 x1` says a step showed item 900 as item 1.
The numbers are registry IDs in that step's two protocols, and before 1.13 an item's is
`id * 16 + damage`. The same item is counted at each step that replaces it, and each time it is sent.

Item stacks in windows, slots, equipment and trades are reported. **Blocks, chunks, entities and
item entities are not yet** ([request](requests/plugin-debug-mode.md)), so a missing line does not mean
none was substituted. For those, compare the IDs in the trace with the step reports in
[docs/steps/mappings](../steps/mappings/README.md).

### Untranslated texts

`untranslated 2: my.pack.greeting, commands.example.failed` lists translation keys the client got no real
text for. A client that lacks a key shows the key itself, so Refract sends it an older key or English
instead (`engine/words`). A key is on this list for one of two reasons:

- **It is the game's**, and nobody wrote an English text for it yet. The player saw the words of the key
  and its arguments. Add a text to `engine/words/texts.calx`.
- **It isn't the game's.** A data pack, a plugin or the server's resource pack made it up. Refract leaves it
  alone, because the client may have a resource pack that defines it and nothing on the server's side
  says whether it does. If the text has a `fallback`, clients before 1.19.4 get that instead, since they
  can't read one themselves. If it has none and no pack defines it, the player saw the key. Give the
  text a `fallback`.

A test holds the answers of commands, deaths, chat, windows, items and mobs to having a text. The game's own test
runner (`/test`) has none.

### Limits

Each connection keeps 64 distinct faults, 64 distinct routine losses, 64 untranslated keys and 24 distinct
substitutions per registry. Totals count everything, and a line says how much did not fit.

## The trace

One line per packet that arrived, in order:

```
trace RefractBot C>S play block_dig 0x07 10B => block_dig 0x29 11B | client stop_destroy pos 4 3 7 face 1; stop_destroy pos 4 -61 7 face 1 sequence 2
trace RefractBot S>C play block_change 0x09 9B => block_change 0x23 9B | pos 4 -61 7 state 0; client pos 4 3 7 state 0:0
trace RefractBot S>C play acknowledge_player_digging 0x05 1B => nothing | sequence 2
```

Read it as: player, direction, state, the packet as it arrived (name, ID, body size), `=>`, what was
sent on in the same direction, `|`, and the decoded fields.

- Fields after `client` are the client's version of the packet. The others are the server's.
- `position` and `position_look` say where the player is, once `trace_skip` no longer names them.
- `=> nothing` means no packet went on in that direction. The summary says which step stopped it.
- A replaced item or block shows as different IDs on the two sides. Before 1.13 the client's are
  `id:meta`.
- Positions can differ in y. With `whole_height = true` clients through 1.16.5 see the overworld 64 blocks higher when the player is deep down, and 64 lower when they are high up
  ([WHOLE_HEIGHT](WHOLE_HEIGHT.md)). With `false` it is always 64 higher, unless [`true_heights`](../../plugin/README.md#true-heights) is on.
- `trace: 12 lines left out over trace_lines_per_tick` means the trace has a gap there. Raise the
  limit or skip more packets.

Fields are decoded for digging, placing, block changes, slots, clicks, held item, and spawning,
collecting and removing entities. On the client's side that covers block changes and digging in
every version, and slots and clicks before 1.13. Other packets show names and sizes only.

Packets a step sends the other way, such as a confirmation back to the server, are not in the
line. Neither are login packets.

## From a glitch to a report

1. Set `debug = true` and `trace = true`. Add your name to `trace_players` and restart the server.
2. Join on the affected version. Reproduce the problem **once**, away from other players, then disconnect.
   Write down each action in order and what you saw.
3. Check the log for [faults](#faults). If you find none, use the table below to follow the packets.

| Symptom | What to look for |
|---|---|
| A block will not break | Find `C>S block_dig`. Check that `stop_destroy` follows `start_destroy` and compare positions and faces on both sides. If the next `block_change` restores the old block, the server refused the dig. Compare the time between the two digs with the time the server expects for that block and tool. |
| An item looks wrong or comes back | Find `window_click`, `set_creative_slot` or `block_dig` with `drop_item`. Check the following `set_slot`, `set_cursor_item` or `window_items`. Compare slot, item and count on both sides. Look for `collect` when you pick up an item. |
| An entity or block looks wrong | Compare both sides of `spawn_entity` or `block_change`. Look up the ID in `docs/steps/mappings/`. |

**Include these details in the report**

- Your game version, the protocol number from the summary and any mods
- The Refract version and Calcite commit
- The steps, expected result, actual result and whether the same steps work on 26.4.1 on that server
- The summary and the trace from one second before the problem to one second after

**To reproduce the problem with a bot**, repeat the actions with the same protocol.
For example, this [harness](TESTING.md) command runs a bot on 1.8.9 with tracing on and saves the log.

```sh
node plugin/debug-check.mjs --task <name> --clients 1.8.9 --mode trace --keep-logs <dir>
```

Compare the two traces. A player's game often sends packets the bot does not.

## In the code

`engine/diag.calx` keeps the record, `Translator.diagnose` starts it, and `plugin/debug.calx` turns it into
lines and decodes the trace's fields. Everything is off until `diagnose` is called. A step says it
picked a substitute with `ctx.substituted(registry, source, shown)`.
