# Registry mappings

Minecraft versions assign different IDs to blocks, block states, items, entities, particles, sounds and other registry entries.
Each of the 51 steps uses a table for each registry and direction to translate those IDs.

`tools/datagen` builds the tables in `engine/mappings/` from minecraft-data and a few reviewed rule files.
The binary includes the tables.

| Where | What |
|---|---|
| `engine/mappings/lookup.calx` | The lookup API. |
| `engine/mappings/lookup_test.calx` | Its tests, with hand-checked spot checks. |
| `engine/mappings/mappings.bin` | GENERATED. Every table, as the engine reads it. |
| `engine/mappings/data.calx` | GENERATED. Embeds `mappings.bin` and indexes its directory. |
| `engine/mappings/names.calx` | GENERATED. The items each step only has a stand-in for, with their English names. |
| `engine/mappings/sounds.calx` | GENERATED. What each step calls a sound on its older side, by name, and what a client can only play by name. |
| `engine/mappings/mobs.calx` | GENERATED. Every entity type of the newest version with its English name and the first version whose client has it. |
| `engine/mappings/stack_sizes.calx` | GENERATED. How many of an item go in a slot in the games up to 1.16.5, where it isn't 64. `engine/guess.calx` reads it. |
| `docs/steps/mappings/sLLL_HHH.md` | GENERATED. Per step: every rename, fallback, property mismatch and override its tables use. `README.md` there has one line per step. |
| `tools/datagen/mappings/*.txt` | The rules: renames, fallbacks, overrides, borrowed and distrusted data. Reviewed by hand. |
| `tools/datagen/regdata.calx`, `maprules.calx`, `mapbuild.calx`, `mapfmt.calx`, `mapgen.calx`, `itemnames.calx`, `mobnames.calx`, `soundnames.calx`, `stacksizes.calx` | The generator: reading registries, parsing rules, building and checking tables, the binary format, the driver, the names of stand-in items and mobs. |

## The API

```calx
import mappings.lookup.{IdMap, Mappings, Registry, load}

let maps = load()
let blocks = maps.table(763, 764, Registry.BlockState)  // up: 1.20.1 to 1.20.2
let items = maps.table(764, 763, Registry.Item)         // down: 1.20.2 to 1.20.1
```

- `load() -> Mappings` costs nothing. The data is built into the binary, and nothing of it is ever unpacked.
  The generator records where each table begins, by adjacent pair, registry and direction. Zero marks a missing table.
- `m.table(from, to, reg) -> IdMap?`: the table between two adjacent protocols, in either order
  (`from < to` is up, `from > to` is down). None if they are not adjacent, or a side has no data
  for that registry (the step's report says which). It only says where in the data the table is, so it takes no time and no memory. A
  step asks once, when its chain is built, and keeps the `IdMap`.
- `t.get(id) -> i32?`: where `id` goes. A bounds check and one read. None only for an ID the
  source side doesn't have, which means the peer sent garbage; drop or replace the value, never
  panic.
- `t.each(ids)` does it for a whole list in place. `t.to_list()` gives the whole table as a list. `t.dst_len`
  is the size of the destination registry (a palette's bits per entry come from it); `t.len()`
  that of the source.
- `t.set(id, to)` changes a table for one step. From the first time on the table is a list of the player's own, with 4 bytes for each ID.
  `IdMap.of(list, dst_len)` is a table a step makes itself.
- `m.compose(chain, reg) -> IdMap?`: one table for a whole chain, ascending or descending, equal
  to looking each ID up in each step's table in turn. For chunk sections, built once per client
  and server pair. `m.chain(from, to)` gives the protocols in between, both ends included.
- `m.trace(chain, reg, id) -> i32?`: what `compose` gives for one ID, without unfolding a table. For something that comes
  now and then, such as the block a player digs.
- `identity(n)` is the map that changes nothing.

```calx
let chain = maps.chain(775, 340) ?? []                  // 26.1 server, 1.12.2 client
let to_client = maps.compose(chain, Registry.BlockState) ?? panic("no table")
let palette_entry = to_client.get(server_state) ?? 0    // one index per palette entry
```

Each step translates its own hop only ([STEPS.md](STEPS.md)): a step uses `table(lo, hi, ...)`
or `table(hi, lo, ...)`, never a composed table. Composed tables are for a host or a shared codec
that skips the per-step work for chunks.

### Registries

`Registry` lists them in the data's order: `BlockState`, `Block`, `Item`, `EntityType`,
`ObjectType`, `Particle`, `Sound`, `Effect`, `Enchantment`, `Biome`.

| Registry | IDs |
|---|---|
| `BlockState` | Chunk and block update IDs. Before 1.13 (393) `block_id * 16 + meta`. |
| `Block` | Block IDs (block actions, some effects). Before 1.13 the numeric ID. |
| `Item` | From 1.13 the item ID. Before, `item_id * 16 + damage` for damage 0 to 15: a damaged tool's real damage is in the slot, and the item step must keep it there. |
| `EntityType` | From 1.14 (477) every entity type. Before, the mob types of the Spawn Mob packet; from 1.11 minecraft-data lists every entity here, the mob spawn packet only ever carries the mobs. |
| `ObjectType` | The Spawn Object packet's types, before 1.14. minecraft-data names them unreliably, so IDs both sides list map to themselves. |
| `Particle`, `Sound`, `Effect`, `Enchantment`, `Biome` | As the game numbers them. Biomes are numbered as minecraft-data numbers them; from 1.19 the server sends the biome registry, and a step should map through it rather than through this table where it can. |

Menus (`windows.json` stops at 1.16.1) and block entity types (not in minecraft-data) have no
tables yet: see [requests/engine-mappings.md](requests/engine-mappings.md).

## What the tables say

In order, a source ID maps:

1. to itself, when both sides are numeric (before 1.13) and both have the ID: numeric IDs were
   stable, and new ones were only ever added;
2. to the entry of the same name;
3. through a rename in `renames.txt` for this step;
4. through the fallback rules in `fallbacks.txt`, searched breadth first (below), and only if they
   lead nowhere through the shape rules with them;
5. to the registry's last resort (`@default-empty` for a block without a collision box, then
   `@default`).

Two slabs on each other are a whole block to look at and to dig. When their slab finds nothing better than step 4, they
go where the whole block of the same material goes instead (`whole_of` in `tools/datagen/mapbuild.calx`): two slabs of
orange wool are orange wool, which every game has, though one alone is an acacia slab. The reports in `docs/steps/mappings`
list them as `orange_wool_slab[type=double]`.

The generator prefers exact state matches. For numeric blocks, preserving the
half and attachment face takes priority. It ignores the derived power field
on trapdoors and the horizontal direction of floor and ceiling buttons. An
upright lever keeps its axis. Otherwise the nearest state wins by equal
properties (including aliases like a wall's `true` for `low`), then defaults
and finally the lowest ID. Every block whose
property sets differ is listed in its step's report.

An ID that is nothing on the source side (a gap in the numbering, called a hole in the reports)
maps to 0.

Overrides come last and win.

The generator then checks every table before it writes anything, and fails if one breaks a rule:

- every source ID goes to an ID the destination has;
- every source entry whose name the destination also has goes to an entry of that name, unless an
  override says otherwise (object types and the flattening's block table are exempt: their names
  are not comparable, see above and below).

### The flattening, s340_393

Before 1.13 block states and items are `id * 16 + meta`; after, they are named. Each numeric ID
is named through minecraft-data's `common/legacy.json` (`54:2` is `chest[facing=north,type=single]`)
and the step maps by those names:

- Down, every 1.13 state goes to the numeric state with the same name and the most properties in
  common. What a meta can't hold is dropped: a stair's shape, fence and pane connections, a
  door's other half, waterlogging, note block instruments and notes, redstone wire sides. The old
  client works most of those out from the neighbours.
- Up, every numeric state goes to the 1.13 state that maps back to it and is nearest its block's
  default. legacy.json writes the last value of what a meta doesn't encode (`53:0` is an
  `outer_right` stair); the table takes the default (`straight`) instead.
- Two blocks legacy.json has wrong are set right by `numeric` in `borrow.txt`: levers on a floor or under a ceiling, and comparators that are on.
- A meta legacy.json doesn't list takes its block's or item's lowest listed meta's name. It passes
  through unchanged between numeric versions but is never chosen as a destination.
- Flowing and still water and lava flatten to the same names; down goes to the still ones
  (`prefer s340_393 9 11`).
- Not covered: block entity data that pre-1.13 versions keep outside the block state (sign text,
  banner patterns, skull owners and types, flower pot contents, bed colours, note block notes
  from the tile entity), item damage beyond meta 15, item NBT, and the tag and recipe registries.
  Those belong to the item and chunk codecs and the s340_393 step.

### Fallbacks

If the destination has no matching name and no rename applies, `fallbacks.txt` chooses a stand-in.
For example, a cherry stair becomes a birch stair, kelp becomes water before 1.13 and a spear becomes a sword of the same tier.

Several entries can share one stand-in, so reversing the mapping may lose the original ID.
Each step's report lists every fallback it uses and the rules that produced it.

Choose a stand-in in this order.

1. **It keeps the shape and where it points**: stairs for stairs, with their half and facing. An item stays in
   the same slot, and a block stays a block. Where nothing has the shape, one that is smaller is better than one that fills the block: a shelf
   goes as an open trapdoor on its wall, which a display can also cover ([coats](LEGACY_TEXTURES.md#displays-over-a-stand-in)). But nothing that moves the player: a honey block went as slime, which
   throws whoever lands on it up again.
2. **It has the same color.** The packs give stairs, slabs, walls and doors no look of their own, so there everybody sees the
   stand-in, and of the other blocks those players do who have no pack. A wall in the wrong color is seen all the time, a wrong
   pattern hardly. `node tools/blocks/colors.mjs` says how far each stand-in is off, and what would be closer on all the versions it goes for.
   One choice goes for every version below the one that lacks the block, because each step passes on what the one above it made.
3. **It is the material its whole block is shown as**, so that a wall and its stairs go together, unless that costs much color.

How it is dug counts for little since `engine/dig_speed.calx` gives the client the server's speed: warped stairs go as dark prismarine ones, which
have their color, and still go away as fast as wood does. A stand-in that breaks at one click is worse than one with some hardness: the block is gone for a moment at the first click.
4. **It says what the block says.** A candle that is out goes as a redstone torch that is out, and one that burns as a torch. What nobody
   sees goes as air: a `light` block as a torch filled a builder's hall with torches.

An item in the hand is more than its picture. The player's game acts on it before the server has answered, so its
stand-in is chosen by what that game does with it:

1. **It can be used wherever the real one can.** Up to 1.12.2 the game doesn't tell the server of a block it
   thinks can't go there (read in 1.8.9 and 1.12.2). On 1.8 a lantern shown as a torch never hangs from a ceiling, and a
   second candle never goes on the first. From 1.9 on Refract hears of it by the click of the other hand
   (`engine/second_hand.calx`), unless that hand's block is turned down too, and the block comes when the server has answered. Torches, plants, ladders, vines, carpets and the like go few places, and
   things that aren't blocks in the hand (dyes, dust, rods, seeds, sugar cane, signs, doors) are never held back.
   One choice goes for every version below the one that lacks the item, because each step passes on what the one
   above it made. From 1.13 the server is always told, and all that an item costs there is that the block shows up
   when the server has answered.
2. **It does nothing the real one doesn't**: puts no block down, isn't thrown or eaten, lights no fire, fills at no water.
   What it does to a mob counts too, but less: the engine gives the stack back after such a click, and up to 1.15.2 the
   sheep its color and the pig its saddle (`engine/mob_clicks.calx`). It can't take a name off again, nor a stew that a bowl
   became, so a name tag, a lead and a bowl stand in for nothing that is no such thing
   (a test in `engine/mob_clicks_test.calx` holds that).
3. **It stacks as high**, and wears out if the real one does.
4. **It looks like it.** From 1.14 the packs give it its own look. The game colors potions, leather and some plants by itself,
   and would do so with that look too (`tools/textures/items.js`).

`tests/harness/bin/stand-ins.js` lists every stand-in on every version and what a change to the rules changes
([TESTING.md](TESTING.md#every-item)).

What is left on a last resort, by registry: sounds go to
`intentionally_empty`, or to `ui.button.click` up to 1.19.3, and either means that nothing is played; particles to `poof` or `explode`, entities to `pig`
(mostly non-mobs in the 1.10 to 1.11 mob list, which the mob spawn packet never carries), objects
to a snowball, effects to Speed, enchantments to unbreaking, biomes to plains, blocks to stone or
air, items to stone.

### Particles

A step's fallback for a particle is found by its number, and a number can't say a color. So lava, honey and a crying obsidian's tears dripped as water, a soul was a letter from an enchanting
table, sculk was the sweep of a sword and a cherry leaf a gray speck. And what fell back to dust or to a block's pieces, the dust of a pot and the flames of a trial spawner among them, didn't come at
all, because the older particle needs a color or a block that the newer one doesn't bring.

`steps/s777_778/particles.calx` has a table for these. Before the first step it turns such a particle into one the client's game has and that looks like it: lava that falls is lava that drips, a
soul fire's flame is a flame. If there is none, it is dust in the color the game paints the particle with. What isn't in the table is left to the steps, whose word for it is good.

Up to 1.12.2 dust says its color where every other particle says how far it spreads and how fast it flies, so a cloud of colored dust was as many specks in one place. There
`steps/s340_393/dust.calx` shows it as single specks, each at a place of its own, 12 at the most.

This is only for the packet that a server or a plugin shows particles with. Most of what drips, floats and burns around a block is drawn by the game itself, from the block it shows.

### Sounds

A sound that an older version lacks is looked up in this order:

1. **The same recordings under another name.** `tools/registries/recordings.mjs` reads which recordings each sound of each version
   plays, how high and how loud, from Mojang's own files, and writes `recordings.txt`: names of sounds and nothing else of the
   game. It takes a second once the files are fetched: `node tools/registries/recordings.mjs <a folder outside the repository>`.
2. **The rules of `fallbacks.txt`**: the mob's own sound under the mob it is shown as, one kind of wood for another. The plain one
   of a kind, such as `block.stone.break` for any `*.break`, is a `shape` rule and so the last to be tried.
   A mob that has several voices, or one for its young, needs a rule here for the old one (`entity.cow_moody.* -> entity.cow.*`): no
   entity goes by that name, so nothing else leads there. `sounds.js --check` fails for a mob's voice that is left without one.
3. **Nothing.** A sound that is like no other isn't played, nor is one that today's game has no recording for, such as a cod's idle one. An item or a registry entry that has to name a sound gets the one
   that plays nothing.

A client often has more sounds among its files than in its list: 1.20.4 has the armadillo's and the vault's, 1.19.3 the sniffer's
and those of cherry wood. No number stands for such a sound, but the client plays it when it is told the name (`named` in
`recordings.txt`). The pipeline does that before the first step, for the newest version's numbers and for names
(`engine/types/sound.calx`), because a client below that one hasn't the sound.

`/playsound`, a plugin's sound and every `stopsound` go by name. The pipeline gives those the client's own name too, from
`engine/mappings/sounds.calx`; a name from a resource pack stays as it is. 1.8 calls its sounds something else altogether, and
its step has them by hand (`engine/steps/s047_107/sounds.calx`). Which of its 246 sounds play the recordings of which newer one is in
`tools/registries/sounds-1.8.txt`, which `recordings.mjs` writes too, and `sounds.js` fails when the step says another name for one of those.

[SOUNDS](../SOUNDS.md) has every sound on every version.

### Stand-ins and their names

The mapping table stores the destination ID. To see why an item changed, look in `engine/mappings/names.calx`.
For each step and item ID, it lists the items replaced by a fallback, their stand-ins and the original English names.
It leaves out simple renames and ID changes.

The name comes from `displayName` in the newest version of `minecraft-data`. It stays empty when the stand-in has the same name, as for music discs.
`itemnames.calx` supplies three cases minecraft-data cannot resolve.

- The dragon head on 1.8
- Beds before 1.12
- The names for logs and carved pumpkins on 1.12 ("Oak Wood" and "Pumpkin"). This lets oak wood shown as an oak log keep the game's own name.

`engine/types/substitute.calx` reads the list with `stand_in` and `numeric_stand_in`.
It makes two changes when a step sends a stack down as a stand-in.

- **It gets its real name**, so that leaf litter shown as a brown dye is called "Leaf Litter". The
  form is the one that shows like any item's name and not in italics like a player's: `item_name`
  from 1.20.5, `display.Name` with `"italic":false` from 1.13, and a `§r` in front before that. A
  stack with a name of its own keeps it. Stacks in entity metadata get no name, because an item
  frame would show it. The name is English, but for the village and treasure maps 26.3 made items of: from
  1.13 on a client that knows them as filled maps gets the key it has for them (`own_word` in
  `types.patch`), and shows them in the player's language.
- **The name has the colour of the item's rarity.** The client colours a name by the item it is sent, so a mace shown
  as an iron sword would be white and not purple. The generator lists how rare an item is where it or its stand-in isn't
  common (`RARITIES`, from the newest version's `rarities.json` in the supplement), and `rarity_color` turns that into a
  colour, one step up for an enchanted item as in the game. A stand-in that is called the same, such as a music disc,
  gets no name and keeps the colour that version gives it. So does a stack whose server says how rare it is, from 1.20.5 on.
  An item that goes as another only with Refract's pack gets its colour in the same way, from `engine/gen/looks.bin`.
- **It gets a mark**, the integer `Refract|<newer protocol>` in its NBT, or in `custom_data` from
  1.20.5. It holds the item's ID above the step and whether the name was added.

- **It shows how worn it is on its own scale.** A netherite pickaxe lasts 2031 uses and a diamond one 1561, so
  one with half its uses gone gets 780 damage and not 1015, and none ever looks broken before it is. The real
  number waits beside the mark, in `Refract|<newer protocol>|Damage`. The generator lists the pairs that
  last differently, from the newest version's `maxDurability` (`WEAR` in `engine/mappings/names.calx`). A
  stack that says itself how many uses it lasts (`max_damage`) stays as it is from 1.20.5 on, since the
  client reads that.
- **It says how many go in a slot**, in `max_stack_size` from 1.20.5 on, where the stand-in's own limit is another
  (`LIMITS` in `engine/mappings/names.calx`, from the newest version's `stackSize`). An older game can't be told and
  goes by the stand-in.
- **A weapon or a piece of armor has its own numbers in the tooltip**, not the stand-in's: a mace would hit as fast as a sword, and
  netherite armor protect as little as leather. This one is not done where the item is lost, but in the first step
  (`engine/steps/s777_778/numbers.calx`), for all versions at once, as `attribute_modifiers`. `tools/blocks/numbers.mjs` writes the table, from the
  newest version's `modifiers.json` in the supplement. A stack that has modifiers of its own keeps those. 1.20.5 and
  1.20.6 get them for their own mace too, which had other numbers then. From 1.21 on it reads like any
  weapon, " 6 Attack Damage" in green. From 1.9 to 1.20.6 a game does that for its own items alone, and would say "+5 Attack Damage" in blue. So
  there the damage and the speed are lines at the end of the lore, where the game has them, in its own words and color, with Sharpness counted as
  it does. Up to 1.13.2 lore is letters, so they are in English. 1.8 has the damage only, and says "+6" of its own weapons too.

On the way up the same step reads the mark, restores the item and removes them all. The server never sees
them: a creative client's stack is kept as it is sent, and a renamed brown dye would not stack with
leaf litter. A mark is only believed if the step does show that item as the one it is on.

**A stack inside another one** is another matter below 1.20.5. A closed shulker box, a bundle and a loaded crossbow keep what
they hold as NBT there, each item under its name, and a game leaves out an item it doesn't know without a word. No step looks in
there. So the step that writes that NBT, `s765_766`, asks `engine/types/inside.calx` what the client at the end of the chain shows
each item as, and writes that at once: the stand-in with its real name and this step's mark, the older name of an item that was
renamed, and before 1.13 the number and the variant. The answer is the one the steps come to for a stack in the hand. It
is worked out once per connection, at the login, for clients of 1.11 to 1.20.2; it takes up to 0.2 ms.

**The blocks a tool may break** and those a block may go on, in adventure mode, are a list the game asks itself: it looks up the
block it *sees* there. A newer block is another one on an older game, and with the pack a borrowed one. So the newest step, where the
server's own numbers still stand, adds to such a list every block the client shows for the ones in it (`engine/types/rules.calx`).
A tag of blocks, `#minecraft:logs`, stays a tag, as the client has it too, but without the newer blocks. So what the client shows for those comes
behind it as a second entry with the same conditions. The server's own tags are kept for that, and what comes out of one is worked out once and
kept until the tags or the pack change: `#minecraft:mineable/pickaxe` has a thousand blocks, and a chest can be full of pickaxes.
What the mappings make of each block is worked out beforehand, as a thousand blocks have ten thousand states and up to fifty tables are
on the way (`SINCE` to `PARTS` in `engine/gen/blocks.calx`). Only the blocks a pack or the client's own look sends another way are looked up state by state.
From 1.20.5 on an entry can also say which states of a block it means. There the step names only those a client sees the newer block as: poplar planks are two slabs of cherry
with the pack, and a tool for them no longer cracks a single slab. What a rule says of the newer block's own states, `axis=y` for a log, is asked of the newer block
first, as what stands for it may have none of them. Blocks that need the same said of them share an entry, and a rule that takes more than 16 names whole blocks (`exactly` in `engine/types/rules.calx`, with `KINDS` and `KIND` in `engine/gen/blocks.calx`, which `tools/blocks/names.mjs` writes).
With the pack that goes for 65 newer blocks on 1.20.5, 41 on 1.21.11 and 17 on 26.3 (*counted*). Slabs, stairs, walls, signs and others that stand in the very states of an older block still share them, and without the pack all do.
Where the client's own list would then name the wrong blocks, the step hides it and writes the real names below the item, 20 at most.
The step that writes NBT, `s765_766`, writes the names of the client at the end of the chain (`engine/gen/blocks.calx`), and numbers before 1.13.

Each step marks for itself, so a stack may carry several. Only the first adds a name. Where no name or
mark is added: what a trade costs from 1.20.5 and slot displays that hold only an item, since neither
has room for components. From 1.21.5 a click carries hashes of the client's stacks and is not
restored: the server compares them with its own and sends the slot again if they differ.

### What is in a box or a bundle

A game looks into a shulker box from 1.11 on and into a bundle from 1.17 on. An older one shows colored clay and a saddle for them, and nothing said what the player had packed. So
`steps/s765_766/within.calx` writes the first five stacks as lines above the item's own lore, white and not slanted, "12 x Copper Ingot", and slanted below them how many more there are. That
is what 26.4.1 writes on a box. On a bundle it draws pictures instead, which no lore can. The names are the player's own, those of a potion, a book or a head, or the item's, in the player's
language from 1.14 on and in English before that, when lore had no translations.

It stands in this step because the stacks inside are complete here and already have the names of the stand-ins. What the server hides stays hidden, and a box inside a box has no lines. The
things themselves stay behind, as such a game has no use for them: the server's box is made whole [as below](#creative-stacks) when a creative player moves it. `Refract|within` in the
item's own data is the number of lines, by which they come off then.

### Enchantments a game lacks

A game says nothing of an enchantment it doesn't know: a book of Density was blank on 1.20.4. So `steps/s777_778/unseen.calx`
writes those as lines above the item's own lore, as the newest game writes them: gray, a curse red, not slanted, the level left out
if there is only one. It knows from the client's version which of the game's own it has. A data pack's reach clients from 1.21 on,
which get the server's list, and are lines on the older ones. What the server hides (`tooltip_display`) stays hidden.

An item with none that the game knows also gets `enchantment_glint_override`. Up to 1.20.4 that is an entry in the item's list of
enchantments that names none, and up to 1.12.2 one with the number -1, since there an entry without a number is Protection.

`Refract|unseen` in the item's own data is the number of lines, plus 1024 if the glint is ours. When a creative player hands the
stack back, `unshow` takes them off by it.

### Lines a stand-in writes by itself

Some kinds of items write a line of their own below the name. Up to 1.20.4 Pigstep said "C418 - 13" and the pattern of a breeze "Globe", each below
the right name, because the game wrote what it knows of the item it showed. `steps/s777_778/own_lines.calx` has the discs, the banner patterns, the two
bottles that are a potion, and the vault, which is a spawner. For a client that lacks one it hides that line with `tooltip_display`, which is
`hide_additional_tooltip` up to 1.21.4 and `HideFlags` 32 up to 1.20.4.

A disc is called "Music Disc" like every other, so the line is replaced: by one above the lore, as for enchantments, and from 1.21 on by
`jukebox_playable` on the stack, which makes the game write it. `Refract|line` in the item's own data says which it was, and `unshow` takes it off.
A stack that has its own `tooltip_display` keeps it. One that says itself what it plays, as a data pack's disc does, gets that song's line, and the
game's own is hidden.

### Lines only a newer game writes

The newest game says more below some names than an older one, even of an item both have. `steps/s777_778/newer_lines.calx` writes those lines the same way,
above the lore and counted by `Refract|unseen`:

| Below | Line | Written up to |
|---|---|---|
| a painting | the title, who painted it, and its size | 1.21.4 |
| a beehive or bee nest, or whatever has bees or honey in it | how many bees, how much honey | 1.21.1 |
| a smithing template the version lacks | what it is for and what it needs | 1.19.3, 1.20.4 for Flow and Bolt |
| whatever says that it plays a song | the song | 1.20.6 |

Titles and songs come from the server's registries (`painting_variant`, `jukebox_song`), so a data pack's are right too. A game that knows the title has it in the
player's language, and the others get English. 1.19.4 to 1.21.4 could write a painting's lines themselves, but only from the data of the entity, which a stack has no more: a
creative player would read "Random variant" there, and that is hidden.

### What a tooltip leaves out

From 1.21.5 on `tooltip_display` lists the components that a tooltip says nothing of, or says that there is no tooltip. Menus of plugins live on it. Older games have less than that, so

- up to 1.21.4 a component says itself whether it is shown. What an item does without the stack saying so, such as the damage of a sword, is hidden by an empty list of
  modifiers that isn't shown (`types/item.calx`), which is only `HideFlags` 2 up to 1.20.4. The list is there to be read: what the item does is the server's to say;
- up to 1.21.4 hidden lore is taken off the stack, as nothing else hides it;
- what is on a disc is hidden like the lines of a stand-in up to 1.20.6, and from 1.21 to 1.21.4 the stack says what it plays, to be able to say that it isn't shown;
- up to 1.20.4 a stack without a tooltip has an empty name and no lore. Those games always draw the name, so a small box without a word is left. The name is also missing over the
  hotbar while the player holds such a stack, where 26.4.1 writes it.

This is `steps/s777_778/quiet.calx`. It notes nothing: a stack that a creative player moves is made whole as below. "Dyed" stands on hidden leather up to 1.12.2, because those games have no way to hide it.

### Potions a game lacks

A game that doesn't know a potion calls it "Uncraftable Potion", writes "No Effects" and paints the bottle pink, and 1.8 makes a bottle of water of it. So `steps/s777_778/brews.calx`
gives a stack whose potion, or one of whose effects, the client lacks

- its name: `item_name`, and from 1.21.2 on `custom_name`, because there the potion's own name goes before the first;
- the color the newest game mixes from the effects. Up to 1.10.2 a stack can't say its color, so there it is the potion whose bottle looks most like it;
- what it does, as lines above the item's own and in the client's own words where it has them. All of them are ours and the game's own are hidden, also of the effects it knows: it gets freezing as slowness.

A potion that is only effects of a plugin, all of them known, needs none of that but the color: up to 1.20.4 the game paints it pink whatever is in it. An ominous bottle has its omen as a line up to 1.20.4.

`Refract|brew` in the item's own data says which potion it was, plus 256 if the color is ours, 512 if the name is and 1024 if the hiding is. A stack that comes back is by that what it was.
An effect or a potion of a new version goes into the tables of `brews.calx`, with the first protocol that has it.

### What turns in a cage

A spawner has its mob in its data by name, and no step looks into it. So a game that lacks the mob, or calls it otherwise, had an empty cage: every newer mob, but also the zombified piglin
up to 1.15.2 and the iron golem and the snow golem up to 1.12.2. `steps/s777_778/cages.calx` puts the name there that the client's game has for the mob, or that of its stand-in.

A trial spawner is a spawner up to 1.20.2 and a vault one up to 1.20.4. Their data went, and a spawner without any has a pig in flames in it, on every version. Now

- a trial spawner has its own mob in flames while it waits for players and while it fights them, as in 26.4. Its data has the mob at all times, and only the state of its block says which
  time it is: the server sends the block right before the data (`ChunkHolder.broadcastChanges`), and in a chunk it is looked up;
- a vault has the item it shows, in flames, while a player who can open it is near;
- at any other time the cage is empty and without flames. It has the cloud of an effect in it, which no game draws, as one with nothing in it is a pig again up to 1.17.1, and a
  `RequiredPlayerRange` of 0, behind which a game draws no flames.

An item in a cage is read as it stands there, not by any step, so `s765_766/blocks.calx` writes it as the client at the end of the chain has it: its number and damage up to 1.12.2, its name above.

### Creative stacks

A server in creative mode keeps the stack the player's game sends, and an older game only sends what it knows. So each
stack the server sends is first translated down and back up once, as if the client handed it back unchanged. If it
doesn't come back as it was, the connection keeps it with what came back, and the stack goes down with a note, the long
`Refract|whole` in its own data. In `set_creative_slot` every component that is as it came back then gets the server's
own value again, and what differs is the player's own change and stays. `engine/whole.calx` does this at the server's end
of the chain, so a step only has to translate a stack as well as its version allows. The note is a hash of the stack:
equal stacks have the same one and still go on one pile. One the connection doesn't know is taken off.

The trips of one packet have a budget (`TRIP_WORK`). A stack past it goes down with a note as if it lost something, and
takes its trip when the player hands it back.

**Boxes.** No game can change what is in a closed shulker box, so a box always gets a note, what is in it takes no trip, and
it comes back with the server's own contents whatever the client says is in it. That also lets many full boxes go down with
less in them, since a double chest of them would take 30 to 100 ms and Calcite gives one packet 20. What all the boxes of a packet
hold together decides (`Boxes` in `engine/whole.calx`):

| Together | Each box goes down with | The player sees |
|---|---|---|
| a few full boxes | everything | everything |
| up to 16,384 stacks times steps | every stack in its slot, the first five with their names | what the game shows: five names and how many more |
| more | four stacks with their names, and a stone called "…" with how many more | four names and "… x23" |

Up to 1.10.2 more than a few full boxes go down as in the third row, since no game shows what is in one. What the player reads there are
[lines on the box](#what-is-in-a-box-or-a-bundle), and nothing of the box itself goes further than the step that writes them.

What is in a box goes down without the look of the pack on 1.9.4 to 1.13.2, whose games show no picture of it. With the look, a double chest and an inventory
of full boxes took 3,979 thousand loop turns on 1.11.2, and without it 2,759, nearly what it takes for a player without the pack.
Since then nothing of a stack is written anew only to be forgotten, a step that has nothing to change in a box leaves it as it is, a stack's data is passed over in one loop
(`Reader.pass_tag`), and stand-ins are looked up by halving. It takes 1,396 thousand turns now, and 1,115 on 1.15.2 instead of 1,766.

A chest of 27 boxes with 27 stacks each is in the second row from 1.18 on and in the third below it. The note has one limit. A
full box that a creative player saved in a hotbar on another day, while many boxes were in sight, comes back with its things but
without their enchantments, for the connection no longer knows the note.

`note` in `substitute.calx` tells debug mode ([DEBUG.md](DEBUG.md)). `engine/steps/stand_in_test.calx`
sends every item of a 26.4.1 server to every client and back.

Mobs and boats get their real names too, so that a warden shown as an enderman is called "Warden".
`engine/mappings/mobs.calx` says from which version on a client has each type, which is the oldest
version it can go down to and come back from as itself. `mobnames.calx` has the exceptions by hand:
the variants 1.11 made types of their own (a husk was a zombie with a flag, and 1.10 drew it), and
the boats 1.21.2 did the same with. `engine/stand_ins.calx` adds the name:

- It is a custom name that doesn't always show, so the client draws it only on the mob the player
  aims at within reach. A boat gets one too, but 1.15.2 and 1.19 draw such a name only on mobs
  (`EntityRenderer.shouldShowName`), and the others in between are taken to do the same.
- On 1.8 the name of ten of them always shows (`MISTAKEN`), clearly from 12 blocks on, and faintly up to 32 blocks away, where a wall hides it: enemies that go as something that leaves a player alone, such as a
  hoglin as a cow and a ravager as an iron golem, and a happy ghast and an axolotl, which go as an enemy.
- 1.8 draws no name over a mob that isn't aimed at, also when the server says that it always shows (`EntityLivingBase.getAlwaysRenderNameTagForRender` is
  always false, 1.8.9 jar). Over players and armor stands it does. So over each mob whose name always shows is an armor stand nobody sees, which has the name and
  goes where the mob goes (`engine/steps/s047_107/names.calx`). The mob has no name of its own for as long, or the player would see two when they aim at it. This holds for names the server gives too, such as a shopkeeper's. While the mob rides something, or
  the player rides it, there is none.
- It is sent once, in an `entity_metadata` right after the spawn, before the first step. The server's
  own metadata comes later, so a name tag wins. Only when the server takes that name away is ours
  sent again.
- The server never hears of it: death messages and the mob itself don't change.

The same module tells the client a mount's most health where its own game has another for the mob it shows, so a camel
has 16 hearts and not a horse's 26. The server leaves an attribute nothing has touched to the client.

A type the client has gets nothing, and neither does any other packet.
`engine/steps/mob_names_test.calx` spawns every type of a 26.4.1 server for every client.

## Coverage

`docs/steps/mappings/README.md` has the counts per step and registry.

- **Block states, blocks, items, entity types, particles, effects, biomes:** every step from
  1.8.9 to 26.1 (s047_107 to s774_775).
- **Object types:** every step before 1.14.
- **Enchantments:** every step except those touching 1.14 to 1.15.2 (s404_477 to s578_735).
- **Sounds:** every step from 1.9 on, from the games' own lists (below): minecraft-data has none for sixteen versions and
  another version's for three. 1.8 gives them no numbers.
- **Nothing** for s775_776 to s778_779: 26.2 to 26.4.1 have no data yet. The generator reads
  `data/supplement/pc` too, so when that has the versions' registry files, running it fills
  these in.

### Data that isn't a version's own

minecraft-data's `dataPaths.json` often gives a version the files of a neighbour. Where that is
another protocol's list and the lists differ, the rule files say so:

- `distrust` drops such a file: 1.14 to 1.16.3's enchantments (the 1.13.2 list, without
  multishot, piercing, quick_charge and soul_speed), and 1.10's blocks (1.9's list, which ends before the magma block, the nether
  wart block, red nether bricks, the bone block and structure void).
- `borrow` stands in where a version has no data: 1.9.1 (108) from 1.9.2 (109); 1.14.2 (485) from
  1.14.3 (490), as 1.14.1 and 1.14.3 have identical lists in every registry (a vanilla 1.14.2 jar's
  registries are 1.14.1's byte for byte, data/supplement/README.md: they differ from 1.14.3's in
  `recipe_serializer`, `memory_module_type` and `sensor_type`, which no mapping covers); 1.16 to 1.16.3's
  enchantments from 1.16.5, as no 1.16 release changed them; 1.10's blocks from 1.11, which has all of
  them under the same numbers, less the observer and the shulker boxes, which `absent` takes out.
- `known` names where the data differs from the game and that is all right (below).

Every run prints each of these, and each step's report names the data it used.

### The games' own lists

`data/registries` has what each of the 52 versions itself calls its blocks (with the properties that number their
states), items, entities, objects, particles, sounds, effects, enchantments and biomes, by number: one text file for
each, with the whole list of 1.8.9 and after it what every version changed. Every run of the generator compares the data
with them and fails on a difference that no `known` rule explains, and on a `known` rule that no longer explains anything.
CI does so too (`--check`), and needs none of Mojang's files for it.

They come from the games: `node tools/registries/collect.mjs <a folder outside the repository>` fetches each version's
server from Mojang, asks it for its reports, or from 1.8 to 1.13.2, which have none or not all, starts its registries and
reads them (`OldRegistries.java`). It takes a minute and needs Java 25. `tools/registries/lists.mjs` has the format and
reads the files.

What the first comparison found (December 2026): from 1.14 on every block, state, item, entity and particle is as in the
game. Before that 1.10's blocks and its polar bear were missing, 1.13.1 had the lists of 1.13, and 1.11 has one
enchantment too many. The sounds aren't compared but taken from here.

## The data format

`mappings.bin`, written by `tools/datagen/mapfmt.calx`, read by `lookup.calx`. Numbers are little endian, and all are
whole 16-bit words, because the engine has the file as an array of them (`WORDS`).

```text
"RFMP" u16 version (2)
the tables, one after another
    u16 src_len, u16 dst_len, u16 n           how many IDs each side has, and how many runs the table
    u16 kind                                  what the last part has: 0 differences, 1 IDs
    n × (u16 begins, i32 goes)                the runs
    src_len × u16                             where each ID goes: what to add to it (past 65535 it begins at 0 again), or the ID
```

`data.calx` has the registries, the protocols and the word each table begins at.

Every player has a chain of up to 51 steps of their own, built while they join, with some ten tables a step. When each was unpacked, a 1.8.9 player
had 7.7 MB of them, and making them was the longest part of the join. So `get` reads the data where it is. That is one read,
because the last part has a number for every ID. Its kind is the one that repeats itself more: adjacent versions mostly
shift whole ranges by a constant, so the difference is the same for thousands of IDs in a row.

A run is the source IDs from `begins` to where the next one begins. If `goes` is even it maps each of them, `s`, to `s + goes / 2`, and if it
is odd all of them to `(goes - 1) / 2`. The runs say the same as the last part, for a whole table at once: `compose` goes through a chain
run by run. A 24,000-state table is often a few dozen of them.

The 924 tables have 2.9 million IDs. Tables that are the same are in the file once, so it has 4.1 MB. All players share it, and the
system reads only the parts somebody needs. Packed, as in Git and in the plugin's file, it is 0.2 MB.

## Regenerating

From the repository root:

```sh
CALX_LTO=0 calx run --release tools/datagen/refract_datagen.calx -- --minecraft-data ../refract-ref/minecraft-data
CALX_LTO=0 calx run --release tools/datagen/refract_datagen.calx -- --minecraft-data ../refract-ref/minecraft-data --check
```

The mappings are part of datagen's normal run (its README has the options). `--check` writes
nothing and exits 1 if `mappings.bin`, `data.calx`, `names.calx`, `mobs.calx`, `sounds.calx` or a report differs from what it would write,
or `docs/steps/mappings` holds a file it no longer writes. The output is deterministic. A run
takes about 7 s for everything datagen makes.

Tests:

```sh
cd tools/datagen && calx test regdata.calx && calx test games.calx && calx test maprules.calx && calx test mapbuild.calx && calx test mapfmt.calx && calx test mapgen.calx && calx test soundnames.calx && calx test itemnames.calx && calx test mobnames.calx && calx test stacksizes.calx
cd engine && calx test mappings/lookup_test.calx && calx test types/substitute.calx && calx test steps/stand_in_test.calx && calx test steps/mob_names_test.calx
```

The engine tests check that every source ID of every table maps into the destination, that the
two directions of a step agree on both sizes, that every one-to-one table pair round-trips (180
pairs), that composed tables equal stepping through the chain for every ID of eight chains, and
spot checks read by hand from minecraft-data (stone, granite, a north chest, an east oak stair, a
damaged and an undamaged diamond sword) across the flattening, 1.16.2, 1.20, 1.21.4 and 26.1.

## Adding a version

1. Add the protocol to ARCHITECTURE.md's list and to `tools/datagen/sources.calx`'s `PROTOCOLS`.
2. Make sure minecraft-data or `data/supplement/pc/<version>/` has its registry files
   (`blocks.json` with `minStateId`, `maxStateId`, `defaultState` and `states`, `items.json`,
   `entities.json`, `particles.json`, `sounds.json`, `effects.json`, `enchantments.json`,
   `biomes.json`), and that `dataPaths.json` or the supplement points at them. Add it to `VERSIONS` in
   `tools/registries/collect.mjs` too and run that, so that they are compared with the game.
3. Run the generator. Read the new step's report in `docs/steps/mappings/`: everything under
   "Fallbacks" that went to a last resort, or to something odd, needs a rename or a fallback rule.
4. Add renames (with a source) for what the game renamed, fallbacks for what is new, run again,
   and commit the rules with the generated files.

## Rule files

`tools/datagen/mappings/*.txt`, read in name order. One rule per line; `#` starts a comment and
`--` starts the rule's source or reason, which the reports quote. A registry list is
comma-separated: `block` means block states (the block table follows from them), and `item`,
`entity_type`, `object_type`, `particle`, `sound`, `effect`, `enchantment`, `biome` mean
themselves.

```text
rename <step> <registries> <name in lo> <name in hi> [?] -- <source>
recording <step> <sound in hi> -> <sound in lo>
named <protocol> <newest sound> -> <its name in that client's files>
fallback <registries> <name or pattern> | ... -> <candidate> | <candidate> ... [-- <why>]
shape <registries> <name or pattern> | ... -> <candidate> | <candidate> ... [-- <why>]
value <from> -> <to>
inherit <registry> <registry it also uses>
prefer <step> <numeric block id> ...
override <step> <registry> <up|down> <source> -> <destination> -- <why>
borrow <protocol> <registries> <from protocol> -- <why>
distrust <protocol>,... <registries> -- <why>
absent <protocol>[-<protocol>] <id>:<meta>[-<meta>] ... -- <why>
numeric <id>:<meta> <state> -- <source>
```

- **rename** (`renames.txt`): the game renamed an entry in this step. Applies both ways, before
  any fallback. Every rename needs a source. `?` marks a judgement call rather than a plain
  rename; the reports flag those.
- **recording** and **named** (`recordings.txt`, generated): see [Sounds](#sounds) above.
- **fallback** (`fallbacks.txt`): candidates for a name the other side lacks. A name may be exact,
  `*suffix`, `prefix*`, `~token` (replace a whole `_`- or `.`-separated word: `~cherry -> birch`
  makes `cherry_stairs` into `birch_stairs`; `-` deletes the word), `@default`, `@default-empty`
  or, for sounds, `@entity` (`entity.<mob>.<x>` through the entity rules for `<mob>`). All the
  rules that match a name give candidates, exact rules first, then the rest in file order. The
  first candidate the other side has wins. Candidates that don't exist become names to search
  from in turn, up to four rounds deep. After `prefix*` a candidate may end in `*` too and takes the
  rest of the name: `granite_* -> brick_*` makes `granite_stairs` into `brick_stairs`. After `*suffix` one may
  begin with `*` in the same way: `*_concrete -> *_wool` keeps the color.
- **shape** (`fallbacks.txt`): a fallback that gives the plain one of a kind, such as `*_stairs -> oak_stairs`
  or `*_sword -> iron_sword`. The whole search runs without these first, and with them only if it found
  nothing. Every kind of stairs is one rule away from oak, while polished tuff stairs are two from stone.
- **value**: a block state property value that stands in for another, for the nearest state.
- **inherit**: `inherit item block` lets items use the block rules too. An exact rule for the item goes before an
  exact one for the block, wherever they stand in the file: a lantern's block is a torch, its item glowstone dust.
- **prefer**: tie-break for the flattening, which numeric block wins when several share a name.
- **override** (`prefer.txt`): a hand fix. Wins over everything, is listed in its step's report,
  and the generator fails if either side doesn't have what it names.
- **borrow** and **distrust** (`borrow.txt`): see "Data that isn't a version's own" above.
- **known** (`borrow.txt`): entries of a registry that differ from the game's own list, in which protocols, and why that is all right.
- **absent** (`borrow.txt`): numeric block states the data lists and the game of these protocols doesn't have. A client draws such a
  state as air, so nothing is mapped to it. With all sixteen states of a number absent the block is gone from the block list too. `tools/blocks` reads from the game which ones it has.
- **numeric** (`borrow.txt`): the name of a numeric block state that `legacy.json` has wrong. The generator fails once it isn't needed any more. All of `legacy.json` was held
  against the list the game itself changes old worlds by (`BlockStateData` in the 1.14.4 jar), and only levers and comparators were others.

### Overriding a fallback by hand

Never edit generated files. Say s761_762 shows `cherry_log` down as `birch_log` and you want
`jungle_log`. Either change the rule for everyone (`fallback block ~cherry -> ...` in
`fallbacks.txt`), or override just this step in `prefer.txt`:

```text
override s761_762 block down cherry_log -> jungle_log -- reddish bark is closer than birch
override s761_762 block down cherry_log[axis=x] -> jungle_log[axis=x] -- only the states with these properties
override s340_393 block up 35:14 -> red_wool -- a numeric side takes id:meta
```

A bare name on the source side means all its states. Block to block by bare names keeps the
properties: each state goes to the nearest state of the new block, so the first line keeps the
log's axis. A state named by some of its properties keeps the others in the same way: with
`oak_shelf[facing=north] -> oak_trapdoor[facing=north,open=true]` a shelf in water is a trapdoor in water, a dry one a dry one, and
what a shelf doesn't have, such as `half`, is the trapdoor's default. Some states to a bare name go to its default state.
Run the generator, check the report's "Hand overrides" list, run `--check`, and commit the rule
file with the regenerated output.
