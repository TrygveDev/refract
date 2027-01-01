# Architecture

Refract translates packets between releases of Minecraft Java Edition. Calcite accepts the connection.
The [plugin](#the-plugin) gives each player a [chain of steps](#steps) between their version and the server's.
The [pipeline](#pipeline) decides which steps need to read each packet.

Start with the [vocabulary](#vocabulary) and [repository layout](#repository-layout).
For a new version, see [release protocols](#release-protocols) and [writing a step](STEPS.md).
If you change a contract between parts of Refract, update this document in the same pull request.

## Goals

1. **Correct first.** A client of version C on a server of version S behaves as it would on a
   real server of version C, as far as the two versions allow.
2. **One installable plugin.** Calcite hosts the engine. The command-line tools test it.
3. **Faster than a step chain usually is.** A packet whose layout is the same in both versions
   costs one table lookup and no decode. Registry IDs map through flat tables.
4. **A new Minecraft version is one new step.** Nothing else has to change.

## Vocabulary

| Word | Meaning |
|---|---|
| protocol | A protocol version number, such as 47 (1.8) or 779 (26.4.1). Only release versions count. |
| server version (S) | The protocol the backend server speaks. |
| client version (C) | The protocol the connecting client speaks. |
| step | The translator between two adjacent release protocols `lo < hi`. Named `sLLL_HHH`, zero-padded to three digits: `s047_107`, `s778_779`. |
| chain | The steps between C and S, in order. |
| down | Server newer than client (S > C). Clientbound packets go from `hi` format to `lo` format, serverbound from `lo` to `hi`. This is what ViaBackwards and ViaRewind do. |
| up | Server older than client (S < C). Clientbound goes `lo` to `hi`, serverbound `hi` to `lo`. This is what ViaVersion does. |
| state | `Handshake`, `Status`, `Login`, `Configuration`, `Play` (`engine/state.calx`). |
| bound | `Serverbound` or `Clientbound`. |
| packet name | The packet's name in minecraft-data's `protocol.json` for that version (for example `map_chunk`, `keep_alive`). See "Packet identity". |
| host | Whatever feeds the engine packets: the plugin or `xlate`. |

Calcite is always among the newest versions, so **down is the priority direction** and must
cover the whole range 47 to 779. **Up** matters when a client is newer than the Calcite build it
joins (for example a 26.4.1 client on a 26.3 server), so it is required for steps from 777 on and
optional below that.

## Release protocols

52 protocols, 51 steps:

```
47 107 108 109 110 210 315 316 335 338 340 393 401 404 477 480 485 490 498 573 575 578
735 736 751 753 754 755 756 757 758 759 760 761 762 763 764 765 766 767 768 769 770 771
772 773 774 775 776 777 778 779
```

| Protocol | Versions | | Protocol | Versions |
|---|---|---|---|---|
| 47 | 1.8 to 1.8.9 | | 755 | 1.17 |
| 107 | 1.9 | | 756 | 1.17.1 |
| 108 | 1.9.1 | | 757 | 1.18, 1.18.1 |
| 109 | 1.9.2 | | 758 | 1.18.2 |
| 110 | 1.9.3, 1.9.4 | | 759 | 1.19 |
| 210 | 1.10 to 1.10.2 | | 760 | 1.19.1, 1.19.2 |
| 315 | 1.11 | | 761 | 1.19.3 |
| 316 | 1.11.1, 1.11.2 | | 762 | 1.19.4 |
| 335 | 1.12 | | 763 | 1.20, 1.20.1 |
| 338 | 1.12.1 | | 764 | 1.20.2 |
| 340 | 1.12.2 | | 765 | 1.20.3, 1.20.4 |
| 393 | 1.13 | | 766 | 1.20.5, 1.20.6 |
| 401 | 1.13.1 | | 767 | 1.21, 1.21.1 |
| 404 | 1.13.2 | | 768 | 1.21.2, 1.21.3 |
| 477 | 1.14 | | 769 | 1.21.4 |
| 480 | 1.14.1 | | 770 | 1.21.5 |
| 485 | 1.14.2 | | 771 | 1.21.6 |
| 490 | 1.14.3 | | 772 | 1.21.7, 1.21.8 |
| 498 | 1.14.4 | | 773 | 1.21.9, 1.21.10 |
| 573 | 1.15 | | 774 | 1.21.11 |
| 575 | 1.15.1 | | 775 | 26.1 to 26.1.2 |
| 578 | 1.15.2 | | 776 | 26.2 |
| 735 | 1.16 | | 777 | 26.3 |
| 736 | 1.16.1 | | 778 | 26.4 |
| 751 | 1.16.2 | | 779 | 26.4.1 |
| 753 | 1.16.3 | | | |
| 754 | 1.16.4, 1.16.5 | | | |

The generated `engine/gen/versions.calx` is the authority. This table is for people.

## Repository layout

```
engine/                 Calx package `refract`. The translation engine. No I/O, no host types.
  refract.calx          Package root: `atlas()`, the catalog of protocols, names and steps.
  state.calx            State, Bound, Dir and Side.
  wire.calx             Reader and Writer for the wire format.
  frame.calx            Packet framing and the compressed frame format, as pure functions.
  nbt/                  NBT as the protocol carries it, every era.
  text/                 Chat components: legacy strings, JSON, NBT.
  version.calx          Version lookups on top of gen/versions.
  types/sound.calx      What an older game plays for a sound: by its own number, or by name, and as loud and high as the newest one (gen/loudness.calx).
  step.calx             The Step contract and what a handler may do.
  pipeline.calx         Chain building, dispatch, the passthrough table, the host API.
  pipeline_test.calx    The engine tested on a made-up chain of three protocols.
  shortcut.calx         The data of a display that turns or moves, past the steps that only give it other numbers.
  stand_ins.calx        The real names of mobs a client only has a stand-in for, and the hearts of mounts.
  whole.calx            What an older game can't keep of a stack, given back when a creative player hands it back.
  dig_speed.calx        The server's digging speed for blocks a client only has a stand-in for, and what a plugin makes of it.
  jump_strength.calx    How high a player jumps when a plugin has changed the strength of their legs, by Jump Boost.
  weight.calx           How a player falls and jumps when a plugin has changed their gravity, by a level of Levitation for each move.
  water_plants.calx     Kelp, seagrass and sea pickles, which the player sees and can't aim at up to 1.12.2.
  in_the_way.calx       The blocks 1.8 doesn't put down, because a stand that holds a picture is in their place (gen/aims.calx).
  second_hand.calx      The blocks 1.9 to 1.12.2 don't put down by their own rules, such as a chest beside a double one. The other hand's click behind it says where.
  spyglass.calx         The narrow view through a spyglass, for a client that has none.
  brushing.calx         The arm and the sound of the player's own brush at work, for a client that has none.
  jabs.calx             Somebody else's jab with a spear, which the pack's spear makes by being held ahead for a while.
  riptide.calx          The push of a trident with Riptide, for a client that has no tridents.
  geysers.calx          The jet of a geyser, the gas over a hot spring and how a jet throws up its player and what they steer, for a client that has none of it.
  world_events.calx     The sound, the smoke and the sparks of what happens in the world and an older game has no word for, and what a block sounds like that breaks (gen/breaks.calx).
  explosions.calx       The sound, the cloud and the smoke of an explosion, for a game that shows them all alike.
  unheard.calx          The thunder, the gear that breaks and, on 1.8, what is picked up, which today's server leaves to the game and an older game to the server.
  played.calx           What an item in use sounds like where today's server tells everybody and an older game has played it already, or the other way round: flint and steel, armor, a saddle, a burp, a goat horn.
  own_hands.calx        What 1.8 doesn't hear of the player's own hands: blocks put down (gen/places.calx), buttons, a hoe; up to 1.12.2 an axe on a log, and up to 1.16.5 an axe or honeycomb on copper. Up to 26.2 a block the game only knows as an item, or thinks can't go there, and the arm that puts it down.
  taken.calx            Goes on with a click that an older game keeps for a note block, a dispenser, a dropper or a trapdoor of wood, where the real block is a newer one that leaves it alone.
  mob_clicks.calx       What an older game does by itself to a stand-in and a mob it is used on, put right.
  early.calx            Keeps a mob back until a client up to 1.21.1 has the chunk it is in.
  moods.calx            Hearts and smoke over a mob whose stand-in can't have them.
  likeness.calx         Newer mobs as they really look, with displays over their stand-ins (docs/dev/MOB_LOOKS.md).
  voices.calx           What a mob is heard doing that today's game plays by itself and an older one shows as another mob: a warden's heart, an evoker's fangs, a breeze.
  captions.calx         What is written over a mannequin before 1.21.9, by how near the player is and whether they aim at it.
  skins.calx            Whose skin a mannequin has before 1.21.9: puts in what the host found out, and shows the mannequin anew when it gets another.
  lookups.calx          What the host asks Mojang for that, one question at a time, and how long it keeps an answer.
  whereabouts.calx      Where a mob or the player is after the server or they themselves have moved, for those above and for sounds that go with a mob.
  steady.calx           Keeps back the answer to a click if a client up to 1.16.5 shows just that already.
  guess.calx            What such a client shows after a click, by the rules of its own game.
  checksums.calx        What a client from 1.21.5 on means by the checksum of a stand-in it clicks on.
  kept_packs.calx       Which resource packs a client has, so that it keeps them when the server restarts under it.
  session.calx          Per-connection storage and per-side protocol states.
  settings.calx         The operator's settings: the catalog, and one connection's values.
  diag.calx             What one connection lost, consumed or substituted, for debug mode.
  words/                Texts an older client can show: which translation keys each version knows
                        (GENERATED by tools/words) and English for the others.
  gen/                  GENERATED by tools/datagen. Never edited by hand.
  mappings/             Registry ID mapping: loader, lookup API and GENERATED data.
  types/                Shared codecs for types whose wire form changes by era:
                        items, chunks, entity metadata, particles, recipes, tags, commands.
  steps/sLLL_HHH/       One folder per step. All 51 exist from the start; an unwritten step
                        is a stub that only does the default. `entry.calx` is its entry.
  steps/example/        The worked example that docs/dev/STEPS.md quotes. Not a real step.
  steps/all.calx        The list of steps. GENERATED by steps/make-stubs.mjs. Never edited by
                        a step's own pull request.
  steps/make-stubs.mjs  Makes a stub folder for every step that has none, and all.calx.
plugin/                 The Calcite plugin, ID `refract`.
tools/datagen/          Calx package `refract_datagen`. Reads minecraft-data and data/supplement,
                        writes engine/gen and docs/steps/diff, and the registry mapping data
                        under engine/mappings with its review reports in docs/steps/mappings.
                        The reviewed mapping rules are in tools/datagen/mappings;
                        docs/dev/MAPPINGS.md describes the mapping side.
tools/supplement/       Scripts that build data/supplement from Mojang's data reports.
tools/registries/       Reads data/registries from Mojang's servers.
tools/texts/            Asks the games which texts they can read.
tools/words/            Makes the table of translation keys in engine/words.
tools/displays/         Makes the table of what an armor stand wears for a block display, in engine/steps/s761_762.
tools/semantics/        Reads from the jars what the numbers mean, for data/semantics.
tools/brand/            Draws the pictures in assets/brand, and the lettering of the chart.
tools/xlate/            Calx package `refract_xlate`. Command-line translator for tests.
tests/harness/          Node harness: bot clients, packet validation, backend control.
tests/fixtures/         Recorded and generated packets used by tests.
data/supplement/pc/     Version data in minecraft-data's format for versions it lacks.
data/registries/        What each version of the game itself calls its blocks, items, entities and so on, by number.
data/semantics/         GENERATED by tools/semantics. Enums, registries and entity data by version.
docs/dev/               This document and the other developer docs.
docs/steps/diff/        GENERATED structural diff per step.
docs/steps/notes/       Written notes per step: what changed and what a client expects.
upstream/               Proposal and patches for Calcite.
```

Every folder has one owner at a time (see AGENT_GUIDE.md). A pull request changes only folders its
task owns.

## Packet identity

Within a version, identify a packet by `(protocol, state, bound, id)`.
Across versions, match it by **name**.

- Look up the name in that version's `protocol.json` in minecraft-data or `data/supplement/pc`.
- A matching name means the same packet on both sides unless the step says otherwise.
  The step lists renames and packets that exist only on `lo` or only on `hi`.
- Supplement files follow minecraft-data's naming scheme. They also record the vanilla registry name so we can match Calcite's names.

Use `engine/gen/packets.calx` to get packet names in ID order.

```calx
/// The packets of `protocol` in `state` going `bound`, by name, in ID order: a packet's ID is
/// its index. Empty for a protocol Refract doesn't know or a state that version lacks.
pub fn packet_names(protocol: i32, state: State, bound: Bound) -> List<String>
```

Use `engine/gen/versions.calx` to list the protocols.

```calx
/// Every release protocol Refract knows, ascending.
pub fn protocols() -> List<i32>
/// The newest game version that speaks `protocol`, such as "1.8.9", or none.
pub fn game_version(protocol: i32) -> String?
```

Until the generator's output is merged, the engine carries a hand-written stub of both files with
the same signatures and a few versions in it.

## The engine

### Steps

A step lives in `engine/steps/sLLL_HHH/` and describes one adjacent pair. For each direction
(`down`, `up`) and each `(state, bound, packet name on the source side)` it gives one of:

| Action | Meaning | Cost |
|---|---|---|
| same | The body is byte-identical on both sides. Only the ID may differ. **This is the default** for a packet whose name exists on both sides and which the step does not mention. | None |
| rename | Same body, different name on the other side. | None |
| rewrite | A function reads the body in source format and writes it in destination format. | Decode and encode |
| drop | The other side has no such packet and needs nothing in its place. | None |
| custom | A function that may emit any number of packets toward the client and toward the server, read and write the step's connection storage, and ask for a state change. | Whatever it does |

A rewrite or custom can have a quick handler that looks at the packet first, for the small packets that come most often (STEPS.md, "Quick handlers"), and it says which metadata packets can go by it (STEPS.md, "Plain metadata"). A chunk is taken apart once and put together once for all the steps in a row that can take it so (STEPS.md, "A chunk in one piece").

A step must give an action for every packet that exists on only one side. `calx test` on the step
fails if one is missing. A packet without one is **unhandled**. A stub is a step with no actions
at all: packets with the same name on both sides pass as "same" and every other packet is
unhandled.

How to write a step, with a worked example, is in [STEPS.md](STEPS.md).

A handler receives a context that gives it:

- the two protocols and the direction;
- a `Reader` over the source body and a `Writer` for the destination body;
- the step's own typed storage for this connection (`session.calx`);
- the registry mapping tables for this step (`mappings/`);
- the operator's settings for this connection, `ctx.flag`, `ctx.number`, `ctx.names` and `ctx.text`
  ([Settings](../../plugin/README.md#settings));
- a way to emit extra packets, toward either side, in the format of **this step's** side. A
  packet emitted toward the client by step N still passes through the steps below N.

A handler never does I/O, never blocks and never keeps a reference to the reader after it returns.

### States

The two ends of a connection are not always in the same state. Protocols before 764 have no
Configuration state, so while a 764 server configures a 763 client, the server's side is in
Configuration and the client's side is in Play. The engine therefore keeps a state for every
protocol of the chain (a *node*), and for each node one per bound, since a real connection
switches its two directions at different moments.

- A packet's ID is read in the state of the node it is at, and a step's action is looked up in
  the state of the side the packet comes from.
- The engine follows the packets that change state in vanilla, by name, as they pass each node
  (`engine/pipeline.calx` lists them). A handler overrides that with `ctx.set_state`.
- A packet a handler sends gets its ID in the state its destination node is in at that moment.
- The handshake has the same layout in every protocol, so the engine handles it itself: steps
  never see it, and the copy sent to the server carries the server's protocol number.

### Pipeline

The pipeline builds the chain once per connection. Connections with the same client and server versions `(C, S)` share a lookup table.
For each source `(state, bound, id)`, the table gives the destination ID and the handlers to run. It omits `same` and `rename`.
If the list is empty, the pipeline changes the ID and forwards the body untouched.

Otherwise the packet visits only the steps that handle it. `Legs` holds that route. `Legs.stops` lists the handlers in travel order.
Each `Stop` stores what the pipeline needs there, including the next stop while the whole chain is in one state.
Handlers send by name. `Node.places` looks up where to send each name.

This keeps frequent packets cheap. A player can receive hundreds of entity movements per second.
With many players, extra tables can already be out of the processor cache by the next lookup.

Some code needs a server packet before the steps do. Examples include stand-in names, stack notes, digging tools, picks, mounts and sounds.
Each has a bit in `Routes.looks` for each packet ID. `Translator.enter` reads that number once.
It calls only the interested readers, or sends the packet straight to the steps when no bits are set.
See "Something that looks at packets" in [STEPS.md](STEPS.md) to add a reader.

The host API is small:

```calx
var catalog = refract.atlas()                 // once per thread
var t = try Translator.new(mut catalog, client_protocol, server_protocol, Mode.Lenient)
var out = Output.new()                        // once per connection

match t.clientbound(id, body, mut out) {      // and t.serverbound(...)
    Routed.Forward(new_id) => ...,            // send `body` as it is, under `new_id`
    Routed.Translated => ...,                 // send what `out` holds
}

t.client_state(bound)                         // the state of the client's end, per bound
t.server_state(bound)                         // the state of the server's end, per bound
t.set_node_state(node, bound, state)          // for a host that ran the login itself
t.configure(settings)                         // the operator's settings; the defaults otherwise
t.diagnose()                                  // start keeping t.diagnostics (debug mode)
```

The plugin starts the chain with `set_state` and
`set_node_state`: every node from 764 on in Configuration, every node before 764 in Play, both
ways, as the two ends are once the logins are over.

- **`Atlas`** is the catalog a translator is built from: the protocols, their packet names and
  the steps. It caches the tables it builds, per `(C, S)`, and every translator made from it
  shares them. Tests build their own from made-up protocols. It holds the steps' handlers, so it
  is not `Send`: a host with several threads makes one per thread.
- **`Translator.new`** fails with an error naming the gap: an unknown protocol, a protocol in
  the chain without packet names, a missing step, or one that does not translate in the direction needed. Steps that
  tests make up are looked over for mistakes as they are loaded. Refract's own are looked over by a test (`Atlas.tested`), because
  every player who joins has the chain built anew. In **strict** mode it also fails if any step of the
  chain leaves a packet unhandled, and lists every such packet. In **lenient** mode an unhandled
  packet is dropped, counted and reported when it arrives.
- **`Routed.Forward`** is the passthrough: nothing was decoded, copied or allocated, and the
  host forwards the bytes it already holds. It is returned whenever the precomputed entry says
  so and every node of the chain is in the same state.
- **`Output`** holds the packets to send to the client, the packets to send to the server,
  whether the connection must close, with a reason, and the problems. A host passes the same one
  to every call, so its buffers are reused. Its `asks` are blocks a step wants told
  (`ctx.ask_block(at)`), for when the server refused something without saying what is there. The
  host answers by sending the client that block as the server would, through `clientbound` like
  any other packet. A host that can't may ignore them. The plugin sends the positions to
  the player's region and reads the block there (`plugin/blocks.calx`). `around` is the same for the
  six blocks beside a place (`ctx.ask_around(at)`), which a client with a texture pack may have changed by
  itself. There the plugin tells only those the pack uses that way and that have air beside them, so nothing a server
  hides from its players is given away. What a region sends goes out as the next tick starts, after what the server
  itself changed in this one. So `plugin/asking.calx` leaves out an answer about a block the server has told of since
  the question went, or a plant whose root was dug would come back after it fell.

  Its `digs` are blocks the player has started to dig, asked for in the same way. For these the
  answer is a `custom_payload` on `dig_speed.CHANNEL` with the block and the tool, which goes no
  further than the engine.

  `springs` is the potent sulfur near a player whose game has no geysers, once a second. The region reads how much water is on each and
  how far the jet comes (`plugin/springs.calx`), sends the particles of the next 20 ticks one tick at a time, and tells the engine of the
  jets in a `custom_payload` that goes no further. While a jet is near, the engine looks at each of the player's moves and
  pushes them for it. For a boat or a mount they steer it looks at each `vehicle_move` and says in an `entity_velocity` how
  fast that goes on. Both come a round trip later, so it works out where the player will be by then.

  `skins` are the names and UUIDs of players whose skin a mannequin has, if the server knows no more of it. The newest game asks Mojang by itself. For an older one the
  plugin's global part does (`plugin/skins.calx`), with the same two requests, one at a time and no call waiting for them. The answer is a `custom_payload` that goes
  no further than the engine, which then takes the mannequin away and puts it up again with the skin.

  The plugin asks the region in portions (`plugin/asking.calx`): up to eight questions of a player at a time, and
  the next when the region says that it is done with those. Meanwhile the same question again is one. Calcite lets a
  plugin's messages wait while a server is behind, and hands out all of them once it has time, so without this a slow
  server would have a minute's questions of every player to answer in one tick.

  `remember` and `recall` are what a step wants remembered about the player, and that it wants to know it
  (`ctx.remember(what)`, `ctx.recall()`). The host answers a `recall` with a `custom_payload` on the engine's own
  channel, which the step takes. The plugin keeps the text with the world, under the player's UUID (`plugin/memory.calx`).

A step can also say that a packet may wait (`Ctx.to_client_later`). Calcite gives one call 20 ms, and
a player's whole recipe book is written anew by up to 40 steps. So are the advancements. Those of the recipes, which
the game never shows, end in step s772_773, but a data pack can have a thousand of its own. So `engine/later.calx` keeps it and
takes it a few steps further in each call, up to `later.WORK` bytes, while other packets pass it.
It leaves in the `Output` of a later packet, whichever way that one goes. A player who stands still says one thing a second, and every recipe there is
takes some thirty calls, so while something is left the engine asks for a turn of its own in every tick (`Output.wakes_each`). What the server tells of
the recipe book, of advancements and of its commands goes that way from where it enters the chain
(`pipeline.IN_STAGES`). An operator's commands are 35 KB, and more with every plugin. The list of recipes goes that way
too: it has only 4 KB, but each recipe makes a stack that every step reads and writes anew. How much of a call one byte
takes is beside each in that list. A test keeps an eye on the slowest call of
each version ([TESTING.md](TESTING.md#the-slowest-call)).

Some packets a step sends by the hundred, and they differ only in a few places: the displays over a town's newer blocks have an ID and a
place of their own, and a model, of which there are some dozens. A step sends those with `Ctx.to_client_alike` and says where the places
are (`engine/alike.calx`). The first of a kind goes down the chain with marks there. What comes out at the client's end is kept, and the places
of all others are filled in there, so 16 steps cost no more than one. If a mark comes out changed or not at all, that kind goes through the steps
like any packet. A kind is the packet and a number. All that is the same in each packet of it has to follow from those two: a packet that is filled into another's form is one the
client can't read. Two tests make every kind there is, with all models of every pack (`no_two_forms_are_the_same` and `no_two_kinds_are_the_same`). The steps remember what they
know of a number, so the mark of one sort of entity can't be that of another. `what_is_alike_comes_out_as_if_each_went_through_the_steps` lets displays, blocks and mobs come and go in any
order, once this way and once with every packet through the steps, and the client has to get the same.

A step can set packets aside at the client's end, for a change the client has to get as a whole (`Ctx.to_client_aside`, `Ctx.fetch_aside`): all the land around a
player whose [window](WHOLE_HEIGHT.md) moves, a few MiB. Calcite takes 8 MiB from one call, and all players share one thread. So it leaves in portions of 1 MiB a tick, and everything
else for the client waits behind it, in its order (`engine/portions.calx`). Only a kick doesn't wait. While something is left, the engine asks for a turn of its own (`Output.wakes`), since a player who stands still may
send nothing for a second.

Full shulker boxes are shortened for the same reason, before the first step sees them ([MAPPINGS.md](MAPPINGS.md), "Creative
stacks").

A long text goes through every step, and a book is a hundred of them. So nothing looks at a text letter by letter when there
is another way: `Reader.java_string`, `Writer.java_string` and `json_text.add_string` look at eight bytes at once, in the loop
itself, and copy what needs no change whole.

One thing is not a step's: a client that shows a mob as another one is sent the mob's name with it.
The engine adds that packet where the spawn enters the chain, and the steps translate it like the
server's own ([MAPPINGS.md](MAPPINGS.md), "Stand-ins and their names").

Another is how fast a block is dug. The client works that out from the block it is shown, so for a
stand-in it is wrong by up to five times. With Refract's pack it goes by the block that carries the
look instead (`textures.looks`). While such a dig lasts, `engine/dig_speed.calx` gives the client a
digging speed that makes both take as long: a modifier on `block_break_speed` from 1.20.5 on, haste
and mining fatigue without a picture before. It writes these packets as the server would and
the steps translate them. It watches the server's own effects and modifiers to put them
back afterwards, so the host has to tell the engine the time (`clock`) while `times` says so. A block the
client breaks at one click is gone before any speed gets there. If it has a hardness, the engine tells the server at
once that the dig is done, which has the server dig on by itself until its own time is up, and shows the
client the block again if that takes long. From then on a speed does help: a player who keeps the button down digs it, with cracks,
for as long as the server still needs. From 1.19 on the client puts every such block back by itself, so there that goes for the quicker ones too.
One without any hardness breaks at every speed but 0, which gives 0 / 0 in the game's sum, and that never comes to a whole. So the engine shows the block
again and gives the client no speed, for as long as it digs that block (`Slow`). The client then can't tell how far it is or that it is done: the engine draws the cracks,
tells the server to finish, and plays the block's end. Whether the button is still down it hears from the arm, which swings in every tick of a dig. The speed goes back when the block goes, when the player
lets go or digs something else, 0.7 s after a click that nothing follows, and with a new life or world. Where a plugin or a command has a player dig faster or slower at every block
(`block_break_speed`, `mining_efficiency`), a game up to 1.20.4 keeps the haste and mining fatigue that come closest for as long as that lasts, so that it is right from the first tick of a dig on:
at most a tenth off for more speed and three tenths for less. The strength of their jump (`jump_strength`) is a level of Jump Boost in the same way (`engine/jump_strength.calx`).
Their weight (`gravity`) has no effect that stays right, since Levitation draws the speed towards one it has for each level. For a speed `v` it does the same as a weight `g` at the level `20 v - 100 g`. So
`engine/weight.calx` follows the client's moves, reckons how fast the newest game would have the player go by the time an answer is there, and sends that level, which changes every few moves. It is gone on the ground. How hard every block of every version is comes from the games ([tools/blocks](../../tools/blocks/README.md)).

A third is what a game does by itself when its player clicks a mob. It goes by the item it shows: an orange candle
shown as a dye colors a sheep up to 1.15.2, and a bucket of powder snow becomes milk at a cow on every version that shows it as a
bucket. It goes by the mob it shows too: a strider that is a sheep eats wheat, and a goat that is one takes a dye.
The server did none of it and says nothing. So `engine/mob_clicks.calx` follows what the server puts in the
hotbar and the off hand, and after a click on a mob with a stand-in, or on a mob that is one, the client gets that stack again, and up to 1.15.2
the sheep's color, the goat's white wool and the pig's saddle.

Another is what a game does with a mob it gets before the chunk the mob is in. Up to 1.13.2 it puts it in a queue, where the first one whose chunk never comes
is tried again and again and nobody behind it gets a turn. The player then sees none of them until they change worlds. A server of that time never sent a mob
so early, and a newer one does, since its own client keeps the two apart. So `engine/early.calx` follows which chunks the client has, and keeps a mob back with
all the server says of it until its chunk is there. That happens in the server's format before the first step, so the steps see a mob that came later.

The server also tells of a mob where it last was, which can be hundreds of blocks away, and of the way to the player right after that. A mob on its feet
only walks there, and up to 1.21.1 no mob walks where the client has no chunk, queue or not. So who was put near the player from far away was never seen. In `early.calx` such a mob waits
for the chunk it is in by then, whoever rides goes by the mount, and both come as if they had been there from the start. Paintings don't wait from 1.14 on, since they never move.

A fourth is a click in a window. A client up to 1.16.5 shows the result at once and doesn't say what it shows, so the server answers each
click with the whole window. That is as old as the way back is long, and undoes on the screen what the player has clicked since.
`engine/steady.calx` follows what the client shows, works each click out as the client does (`engine/guess.calx`), and drops an answer that says the
same to the byte. If the two differ, or it isn't sure, the answer goes out as before. To know which clicks were made before something
got to the client it sends a `transaction` behind each change of a window, with up to eight on their way, and takes the client's answers. How many of an item go in a slot in each game comes
from minecraft-data (`mappings/stack_sizes.calx`).

From 1.17 on a click says what the client shows, and the server is quiet if that is right. Since 1.21.5 it says so with a checksum of each component. The
mark that names the item behind a stand-in is one of them, and no step can read it there. So `engine/checksums.calx` notes the marks on their way to the client under
the checksum the client will make of them, and puts what they say in the place of the checksum in a click. The steps then take the marks off as they do up to 1.21.4.
What is in a bundle also goes up as a checksum, which the server mostly can't match. The rules for what a click puts in and takes out are the same in every game from 1.17.1 to 26.4.1, so
`engine/types/hashed.calx` leaves that checksum out, and the server compares a bundle by item and count. Up to 1.20.4 a client can think of another number of an item to a slot than the server, and then something else
goes into its bundle. Where such an item is in the click, and where a click with a bundle that isn't surely full changed nothing for the client, `engine/steps/s765_766/bundles.calx` asks for the whole window.

A fifth is a middle click in creative. Up to 1.21.3 the client picks by itself, from the block it is shown, and only says which item is in the hotbar now, so a
newer block gave its stand-in, or the block that lends it its place in Refract's pack. When one plain item comes to the hotbar, `engine/picks.calx` asks the host for
the blocks in the player's line of sight (`Output.picks`), up to the first that nobody can aim past. If one of them goes to this client as something that gives
that very item, both sides get the real block's. If that is in the hotbar already, it is taken in hand, as 26.4.1 does. The creative window sends the
same packet when a player takes the stand-in itself out of it, so what was changed is changed back if the window closes before the player has turned, hit or built.
What each block gives is in `engine/gen/picks.calx` ([tools/blocks](../../tools/blocks/README.md)).

A sixth is a bucket, and what else aims for itself: a bottle, a boat and a lily pad. The game uses them before the server has a say, and up to 1.20.4
within 5 blocks, where the server's reach is 4.5. When the server doesn't do the same it only says the number of the use, at which a client from 1.19 on takes
back what it did to a block. So once that number comes, `engine/pours.calx` gives the client the stack in its hand again if the server still has it there, and
asks the host to tell the client the first free slot, where the game puts what it fills of several, and up to 1.18.2 the blocks along the look the use was sent with
(`Output.looks`).

A seventh is a door or a tall plant the server refuses, under spawn protection or because a plugin does. Up to 1.18.2 the game keeps both halves it placed by itself, and the server
sends only the block clicked and the one beside it. So `engine/halves.calx` asks the host for the place of the upper half once the number comes (`Output.halves`).
From 1.13 on such a game also joins the blocks around to what it places, and parts them from what it digs, and leaves them so when the server sends the block. So the host
looks at each block placed as well (`Output.tried`): where the server's world doesn't have it, the client is told the blocks around. Only then, as a block told a
moment too early would take back what the player has done since. A block that comes back after a dig brings those beside it along, and in creative, where the first hit breaks
a block, it comes back as soon as the server is through.

Whatever a player places, their game has taken one off the stack before the server says no, and neither Mojang's server nor Calcite tells the hand's slot again for
that. The newest game shows one too few as well then. So when the number comes and the server still has the very same stack in that hand, `engine/refused.calx` gives it to the client
again. Only clicks the game did something with count, by the swing of the arm it tells of right behind them, which ends with 26.2. From 1.9 to 1.15.2 the hand goes down and up for
every slot that is told, so there a click on a block that does something by itself, such as a door, is left alone (`REACTING` in `engine/gen/picks.calx`).

With the pack, many newer blocks go as a state of a note block, a dispenser or a dropper. The player's own game takes a click on one for itself: it swings the arm, tells the server of the main hand on the block, and is through. The real block leaves the click alone, and today's game would use the item in the air
and then try the other hand. So `engine/taken.calx` goes on with it. The server tells how the clicked block is after each click, and in the tick's end that it is through. If the block is another one than the client has, does nothing by itself (`TAKING` and `REACTING` in `engine/gen/picks.calx`) and nothing came of the click,
the rest goes to the server as the client's own packets. They go through every step, one tick behind the answer. It waits for the swing right behind the click, which only a game that took it sends there, and drops what waits as soon as the player does something else. From 1.9 on, as no 1.8 game is told that it uses an item.
Up to 1.20.6 a newer block can go as one of these, and up to 1.21.8 a shelf is an open trapdoor of wood to the game, which takes a click at every side where a shelf takes one at its front alone. From 1.14 on the pack puts one of iron there while the player looks at
another side, and a click on that goes on by itself. So only one right after a turn needs this then, before the game has heard of the iron one. From 1.21 on the use of an item also says where the player looks, which is what they told last.

Up to 1.16.5 a spyglass is a compass that does nothing, though the server knows when the player looks through it. Those games widen and narrow the view by how fast the
player is: the attribute `movement_speed` over the walking speed in `player_abilities`, which they use for nothing else. So when the server says that the
player uses the spyglass in their hand, `engine/spyglass.calx` sends a walking speed below zero, and the view gets as narrow as it can, a tenth, which is
just what a spyglass does in the newer games. When it is let go the client gets the server's own again.

A brush is much the same up to 1.19.3: the server knows that the player brushes and tells the others what they hear, and leaves the player's own strokes to a game that knows
of none. So `engine/brushing.calx` tells the client of each when the server makes it, five ticks after the beginning and then every ten, by a swing of the arm
and the sound. Refract has no clock that wakes it. It goes by the first packet either way that comes at that time or later.

The same goes for a jab with a spear up to 1.21.10. Those games have one swing for everything, a blow from above. So with the pack `engine/jabs.calx` tells them instead that whoever jabs uses what is in that
hand, which holds the spear ahead, and that they don't any more when the newest game takes it back: after seven tenths of the ticks the server says the jab takes.

Up to 1.13.2 the game goes on using only the very stack it began with, and takes each slot the server sends for another one: it stops without a word, and begins anew while the button
is down. The server changes a stack in use and goes on: a crossbow is loaded with the button down, a bundle gets emptier. So the two counted from different moments. From 1.9 to 1.13.2
the client hears behind such a slot that it uses nothing, and then that it does, which its game follows (`steps/s404_477/hands.calx`). 1.8 doesn't, so the slot waits until the button is let
go (`steps/s047_107/in_use.calx`). A crossbow is a bow there, which takes an arrow for its shot as it is let go. `engine/steady.calx` has what each slot shows, and sends that one again.

The hearts over an animal that is fed are the game's too. The server only sends a number, and the game draws them if that kind of mob can have any. A squid
has none, and up to 1.21.10 a nautilus is one. So `engine/moods.calx` follows the few mobs whose stand-in has none, and sends an ordinary
cloud of the same particles behind such a number.

What a mob is heard doing is partly the game's as well. For some the server says a number: fangs that snap, a sniffer that digs. A warden's heart, a phantom's wings and a breeze go by the game's own clock.
`engine/voices.calx` plays these where the mob is, to a client whose game has no such mob but whose pack has the recordings (`textures.sounds`). A stand-in would be wrong for a sound that comes again and again.
Up to 1.19.2 a game can follow a mob with a sound only by the sound's number, and what the pack brings has a name. So such a sound is put where the mob is at that moment (`Names.put` in `types/sound.calx`). It doesn't move on with it.

A name can hang on who reads it: a mannequin's shows to who aims at it, and the line below it only up to ten blocks away. A game before 1.21.9 has a player in its place and knows neither rule.
So `engine/captions.calx` follows where the player is and looks, and changes what the server says of the figure to what that player sees at that moment.

Such a player's skin is another matter of the game's: it takes it from the list of players once, and keeps it. So `engine/skins.calx` remembers what the server has said of each mannequin nearby, and tells
it all again when the skin is another.

A handler that fails drops its packet and reports it. Nothing a client or a server sends makes
the engine panic or loop: handlers that keep answering each other are cut off, and a packet from
the client that holds more than `pipeline.CLIENT_WORK` is dropped like one that fails. The host
decides whether to disconnect. The plugin logs [each kind of lost packet once](DEBUG.md#what-is-logged) in a server run.

### Registry mappings

`engine/mappings/` gives every step lookup tables between its two versions, which all players share and nobody unpacks, per registry
(block states, items, entity types, particles, sounds, effects, enchantments, block entity types,
menus, and the rest), in both directions. Where the destination has no equivalent, the table
holds a deliberate fallback (a new block shows as the closest old block), and the generator
reports every fallback it chose so that people can review them.

Hot paths that touch thousands of IDs per packet (chunks) may ask for a table composed across
the whole chain, built once per `(C, S)` pair.

Its API and data format are described in `docs/dev/MAPPINGS.md`, written by whoever builds it.

### Shared type codecs

Items, chunk sections, entity metadata, particles and text components change their wire form at
known versions. `engine/types/` has one codec per form, chosen by protocol, so that a step whose
only change is "block state IDs moved" can say "remap block states in every packet that carries
them" without knowing each layout. The list of which packets carry which mapped types, per
version, is generated from `protocol.json`.

### Texts

The server sends most texts as a translation key, and an old client shows a key it doesn't have as it
is. That can't be mended step by step: each step only sees the next version, and by the time a text
has reached 1.12.2 its arguments may already be flattened to a string. So a text is adapted **once, for the client that
reads it**: in `s769_770` for clients up to 1.21.4, which opens every text anyway for its new click events, and in `s777_778` for
clients on 1.21.5 to 26.3. The other step leaves the text alone.

- `ctx.words` (`engine/words/component.calx`) knows the client's protocol, which `Session.serve` tells every
  step. `Words.adapt` gives a component the key the client has the same text under, so the player keeps
  their language, or English: as `fallback` from 1.19.4, written out with its arguments before.
- `engine/words/readable.calx` takes out what the client's game can't read. A client refuses a whole text for one thing in it that
  it doesn't know, and closes the connection: a click action or a picture from 1.20.3 on, and from 1.20.5 on a mob, an item, a component or an
  enchantment named in a hover, so that a death by a newer mob would have thrown the player out. A mob in a hover becomes what the
  player sees it as, an item its name and enchantments written out, a picture its fallback, a keybind its name. The file's header has the list.
- Up to 1.12.2 the name of an item, a mob, an objective and a team is letters, and no key is looked up in it. For those `Words.letters`
  writes every key out in English, also one the client knows (`Words.naming`). 1.8 sees the title of a boss bar the same way.
- A text without a style is a string in 26.4.1's NBT. As JSON it is written `{"text":"..."}` (`types/json_text.calx`), as Mojang's own
  servers did from 1.9 to 1.20.2. 1.9 to 1.11.2 read a text with a Gson (2.2.4) that takes no string by itself: they closed the connection over
  a chest with a name, a title, a line in the chat, a boss bar or the words over the player list, left a sign blank and put a book's words in quotes. 0.2.0 has that fault.
  JSON from a sign goes through `not_alone`, and a book's pages through `stored_page`. The names and lore of items keep 1.20.4's form (`stored_json`), so that a stack comes back as it was.
- Up to 1.15.2 a game lays a page of a book out one piece of a style after the other. It cuts the first word of a piece in two if that is what doesn't fit on the line, and
  takes a word of several pieces apart between them. `steps/s765_766/pages.calx` lays the page out as the newest game does, and puts a newline in place of the space where the
  client would end the line elsewhere. Its test holds up to 1,600 pages against both games' rules. The chat of those games cuts the same way. It is left as it is: a line there is nearly three times as wide, so it is rare, and the player may have set another width.
- The packets that only carry texts are declared once, in `engine/types/text_packets.calx`, and both steps use it. A new packet with a
  text in it goes there, and in `tests/harness/lib/text-places.js`, whose test fails until it does.
- A step that makes a text itself, such as the chat frames of `s758_759`, runs it through
  `Words.adapt_outer`. Its parts have been adapted already.
- A text written out has a limit on its length, counted for the whole packet (`REPEATS` and `MAX_NESTING`
  there). What is past it is left out, and the packet is sent with the rest.
- A key the newest version doesn't have belongs to a resource pack, a data pack or a plugin, and is left alone.
  Whether the client has a pack that defines it can't be seen from here. Debug mode
  [lists such keys](DEBUG.md#untranslated-texts).
- Going up nothing is turned back. A creative client that moves a stack sends the server the text it was
  given, so a name that was a translation key is then an older key or English for everyone. Stand-ins
  are the exception: `types/substitute.calx` marks them and restores them.

### What a server's data packs add

From 1.20.5 on a game reads every entry of every registry as a player joins, and refuses the join for one name it doesn't know: an owner
whose data pack has a particle of 26.4 in a biome would have kept every older player out. Up to 1.20.4 it leaves out most of what it
can't read, but not a field it needs.

- `engine/types/entries.calx` goes through each entry once, in `s777_778`, **for the client that reads it**. The steps below change the
  form of the entries and never look for names. An entry is never taken out for what it names, as chunks and items know them by number.
- A particle the client lacks becomes the nearest it has, or dust of its color, from the same table as the particles a plugin shows
  (`steps/s777_778/particles.calx`). Crumbs of an item or a block it lacks are taken out. A sound becomes the one the client has that is most like it (`types.sound`), and a sound
  only a resource pack has keeps its name. Items and blocks it lacks are taken out of the lists of an enchantment. The enchantments
  themselves all go down: a game from 1.21 on has those the server names, Lunge on 1.21 among them.
- Of an enchantment's effects only those a client works out by itself are sent: attributes, how a crossbow and a trident sound and move,
  and what can't be taken off. The server carries out the rest, and they can name anything the newest game has.
- Which items, blocks and attributes a version has, and up to 1.20.6 which enchantments, is read from the translation keys (`words.lookup`), particles from a
  table in the file. `tests/harness/test/entries.test.js` holds both to `data/registries`.
- What else a new version puts in the entries is found by the games themselves: they read a join on a server with two data packs of our own every
  night ([TESTING.md](TESTING.md#what-the-games-themselves-read)). One uses something newer than every older game in each place where an entry can name something:
  a new version's names go into it (`tests/harness/lib/data-pack.js`).

## The plugin

Calcite accepts the TCP connection. Refract intercepts the handshake, leaves the native
protocol alone, and claims a known older protocol with `TRANSLATE_FLAG_CONNECTION_HEAP`.
Two bytes pass the announced protocol from the handshake to the first frame. That frame
clears the byte buffer. The SDK then retains an ordinary Calx session in the connection heap.

The plugin also sets `TRANSLATE_FLAG_RESUME` (plugin API 1.21). After a hot restart, Calcite gives the new process the original handshake.
The first frame is already in play. The new chain starts without the old client state.
Calcite then reconfigures the client, which starts its game over.

**Resource packs can survive a restart.** Offering the same pack again makes the game remove it, reload all packs, add it back and reload everything again.
Refract avoids those two reloads.

1. At the client end of the chain, `engine/kept_packs.calx` tracks pack offers and which packs the client says it loaded.
   The plugin updates the connection's byte buffer whenever that changes.
2. Calcite passes the buffer to the new process with the handshake. `claim` puts it after its three bytes.
3. When the server or Refract offers a loaded pack again, Refract matches the SHA-1 and, from 1.20.3, the UUID.
   It suppresses the offer once per pack and gives the chain the replies a client would send after loading it.
4. From the first missing pack on, Refract forwards every offer. Order matters because the last pack goes on top.

Version 1.20.2 drops its packs when it returns to configuration, so it gets the usual offers.
So does every client when Calcite passes no bytes.

Through 1.20.1 the client may have [one combined pack](LEGACY_TEXTURES.md#one-pack-out-of-the-servers-and-ours).
Players can return a second after the restart, before the new process has that pack ready.
The buffer also records where to find it and which server pack it replaces (address and SHA-1).
`Packs.joined` uses that information to offer the combined pack in place of the server pack.

### What a restart in place hands on

Calcite hands on more than the connections: everything a plugin keeps for the session (`LIFETIME_SESSION`), its tasks, and the packs it serves. It does so when the server restarts in place and when it loads a plugin again.
The next Refract can be another one, because an owner has put a newer file in the place of the older one. `engine/swap.calx` makes that safe:

1. `build_mark` is made of the version and checksums of what the build carries: the packs and their looks, the sounds, and the pieces the packs are made from. Two builds with the same version have different marks when any of that differs.
2. As the plugin is loaded, before it reads anything, it compares that with the mark of the one that kept the rest. If it is another one, or there is none, everything that was kept is thrown away and every pack is taken back. All goes on as after a stop. Calcite takes the packs back only when the older process has let go, some seconds after the players are over, and says their addresses until then. So the name of a pack says what is in it (`served_mark` in `engine/textures/looks.calx`), and the newer build finds only its own.
3. What a player has loaded is still known, by its SHA-1. The newer packs are offered to the ones who are there as soon as they are made. The sounds come when they join again, and up to 1.13.2 the textures too: such a game can [stand still for good](LEGACY_TEXTURES.md#one-pack-out-of-the-servers-and-ours) when it takes a pack off in the world.

What is kept needs a name in `NAMES` there, and `swap.test.js` fails without it. These are read by any Refract:

| What | Why another one may read it |
|---|---|
| The packs a client has (`kept_packs`) | They go by their SHA-1, and the first byte says the format. |
| How far the textures are (`textures_making`) | Only the number of the run is read, and all else begins anew. |
| The numbers of the tasks | Calcite hands on the tasks too. |
| Whether a player wants the pack on 1.8 | That is a word, and saved for good. |

Versions up to 0.4.0 look at none of this. What we keep and serve has other names than theirs, so an owner who goes back finds nothing of ours either.

Status requests use the announced protocol without constructing a chain; the server list's text is
adapted on its own. A refusal at login gets a chain for that one text. For logins,
Calcite checks the profile. The plugin adapts the hello, compression, success and
acknowledgement where needed. Every player has a chain of their own, built while they join, and each call has 20 ms.
So it is shared out: a third with the compression, half with the login's success and the rest with the first
configuration frame, which drops the temporary catalog (`Atlas.prepare_login`). Without compression there are two calls to
share it. What a chain needs only for one block or one item, such as its digging speed, is looked up when the player comes to it
and not here. `slowest.js` counts these calls on every version ([TESTING.md](TESTING.md#the-slowest-call)).
Each session owns its translator and reuses one output buffer. A forwarded frame whose ID
is unchanged needs no replacement. The first output in the current direction replaces the
frame, further packets use ordered emissions and an empty result cancels the frame.
Calcite frees the heap after close or a failed call.

See [current limits](CALCITE_LIMITS.md) and [how to build it](BUILDING.md).

## `xlate`: the test seam

`tools/xlate` wraps the engine for tests:

```
xlate --server <protocol> --client <protocol> --state <state> --bound <bound>
      [--reverse-out <file>] [--strict]
```

- Standard input: a stream of packets in the **source** side's format. Each is a VarInt length,
  then a VarInt packet ID, then the body. No compression, no encryption.
- Standard output: the translated packets going the same way, in the same framing.
- `--reverse-out`: packets the engine emitted the other way.
- The stream is translated in order with one translator, so handlers that keep state work.
- Standard error: one JSON object per line for each problem. Exit status 0 only if no handler
  failed, 1 if one did or the input was not a stream of frames, 2 if the chain could not be
  built.
- `--strict` refuses to start if the chain leaves any packet unhandled.

Its options, the fields of the JSON lines and the exit statuses are in
[tools/xlate/README.md](../../tools/xlate/README.md).

The Node harness uses it to check every translated packet against the destination version's
schema without a server or a client.

## Testing

| Level | Tool | Proves |
|---|---|---|
| Unit | `calx test` in each module | Codecs round-trip, tables are consistent, a step covers every one-sided packet. |
| Schema | `xlate` plus the harness's validator | A translated packet parses completely as the destination version's packet of that name. |
| End to end | A bot of version C joins a real Calcite server through the plugin and runs a scenario | Login, configuration, chunks, movement, chat, blocks and inventory work for that version. |

Nothing is called "supported" in the README or the roadmap until its end-to-end scenario passes.

## Licensing rules for sources

Refract is MIT. To keep it that way:

- **Allowed:** minecraft-data and the other PrismarineJS libraries (MIT), Calcite (MIT), the
  Minecraft Wiki's protocol pages for facts (write them in your own words), data reports you
  generate locally from Mojang's server jar, and reading a locally downloaded jar to learn a
  packet's layout.
- **Allowed from Mojang's language files:** the keys, and which version has which. Never the texts, copied
  or reworded ([tools/words](../../tools/words/README.md)).
- **Forbidden:** reading or copying code or mapping files from ViaVersion, ViaBackwards,
  ViaRewind, ViaLegacy, ViaProxy or ProtocolSupport. They are GPL or AGPL.
- **Never committed:** Mojang jars, decompiled code, game assets.
