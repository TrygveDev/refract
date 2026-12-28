# Windows on older clients

What a player on an older client gets when they open a block, a mount or a table on the 26.4.1 server, and which versions
that has been tried on.

## Windows the client doesn't have

The server's window opens as the nearest one the client knows. The slots are counted over both ways, so what goes in and
what comes out is the server's.

Every kind of window: chest, dispenser, furnace, blast furnace, smoker, brewing stand, crafting table, crafter, enchanting table, anvil, grindstone, smithing table, stonecutter, loom, cartography table, lectern, beacon, hopper, shulker box, jukebox, villager, horse, llama, nautilus.

A client opens those as themselves, but for these:

| Window | Clients | Opens as |
|---|---|---|
| Smithing table | before 1.19.4 | A hopper: template, item, material, a gray pane, result |
| Stonecutter, loom | before 1.14 | A chest of six rows: what goes in at the left of the first row, the result at its right end, and the choices from the second row down. A click on a choice picks it |
| Lectern | before 1.14 | The book, to read. One page more at its end says which page others see, turns the lectern to any other, and takes the book out |
| Grindstone, cartography table | before 1.14 | A hopper: the two that go in, two gray panes, result |
| Blast furnace, smoker | before 1.14 | A furnace with their own title, which is how 26.4.1 draws them too |
| Crafter | before 1.20.3 | A crafting table that shows what the crafter would make, which nobody can take out. A click on an empty slot switches it off and on, with a gray pane in one that is off. Up to 1.13.2 the title says Crafting, as the game writes that itself |
| Shulker box | before 1.11 | A chest with its own title, which is how 26.4.1 draws it too |
| Llama | before 1.11 | A donkey's window, with gray panes where the llama has no slot |
| Nautilus | before 1.21.11 | A hopper: saddle, armor, three gray panes. The player opens it with the sneak key held, because their client shows a squid. From the saddle the inventory key opens it up to 1.11.2 and from 1.20.5 on |

A player who said yes to [the resource pack](../plugin/README.md#newer-textures) has seven of them as they are:

| Window | Versions with the pack | What is still another than on 26.4.1 |
|---|---|---|
| Crafter | 1.9 to 1.20.2 | Nothing |
| Smithing table | 1.9 to 1.19.3 | No armor stand wears what is made |
| Stonecutter | 1.9 to 1.13.2 | A click on the upper or the lower end of the bar shows other choices. It can't be dragged, and the wheel does nothing |
| Loom | 1.9 to 1.13.2 | The same, and it shows three rows of patterns at a time and not four. The banner beside them is as large as an item |
| Grindstone | 1.9 to 1.13.2 | Nothing |
| Cartography table | 1.9 to 1.13.2 | The sheet stays empty. What is on the map shows on the map in the slot |
| Nautilus | 1.9 to 1.21.10 | The nautilus doesn't swim in it, and up to 1.20.4 it still takes the sneak key |

Such a window is a chest of three rows, and an item in one of its slots has a model that is the whole window, cut out of the newest game's
own picture. The slots are where the chest has them, so most lie some pixels from where 26.4.1 has them. A player without the pack, one on 1.8, and one whose server
has a pack of its own that uses the same item get what the first list says ([how it works](dev/LEGACY_TEXTURES.md#windows)).

A jukebox's window is a chest of three rows in 26.4 too, and the disc that comes next says "Playing Next" on every client.
Barrels and copper chests are chests to every client, and a dropper is a dispenser. The [table of all versions](COMPATIBILITY.md) counts from
the three lists above, so a new kind of window goes in them ([how](dev/TESTING.md#the-numbers-on-that-page)).

## Dialogs

A dialog is a window with a text, things to fill in and buttons, which a server or a plugin can open since 1.21.6. Up to 1.21.5 it opens as
a book: the title, the text, each choice and each button as a word to click. A click on a button closes the book, and the server hears the
same as from a newer game.

A book has no line to type in. So a click on `[write]` opens an anvil, and the text goes in its line, where an item gets its name. It costs nothing and needs no
item. When the player takes the paper on the right, or closes the window, the book opens again with what was written. Up to 1.13.2 the line has to be
clicked first, as on any anvil there. It has room for 50 letters, 35 up to 1.16.5, 31 on 1.11 and 30 up to 1.10.2. For a text that may be longer the chat says where to click for a line that is ready to
be filled in, and the book opens again after Enter. The 32 letters a text may have if the dialog doesn't say don't count as longer: up to 1.11.2 the last one or two of them have no room. A player who has closed the book gets it back with `[open again]` in the chat, as
long as nothing was answered and no other dialog came.

A window that was open closes when the book comes. While the player joins, before they are in the world, a dialog doesn't show.

## The recipe book

| Client | Recipes it can show, when the player knows all of them |
|---|---:|
| 1.8 to 1.11.2 | none: the game had no recipe book |
| 1.12 to 1.12.2 | all 432 its book was made to show |
| 1.13 to 1.13.2 | 1343 |
| 1.14 to 1.21.1 | 1386 |

That is every recipe these books have a place for. The server knows 1798. 382 of them are the stonecutter's and 30 the smithing table's, which had
no book. 1.13 also lacks the 43 for blast furnaces, smokers and campfires, blocks that came with 1.14. 1.12 has its recipes built in, so
a newer one can't be added: it is made by hand. Of the 443 it was made with, 11 are never in its book, such as dyeing armor and copying a map.

1.12.0 moves the items into the grid itself, and Refract makes the same moves on the server with clicks. From 1.21.2 on the client gets the
server's own packets.

## What has been tried

Bots play 17 checks in survival against Calcite 26.4.1: `storage`, `crafting`, `furnaces`, `brewing`, `anvil`, `enchanting`, `beacon`, `trading`, `riding`,
`lectern`, `workshop`, `closing`, `pockets`, `smithing`, `stonecutter`, `bundle` and `recipe-book`. [TESTING](dev/TESTING.md#the-stages) says what each does.

| Time there and back | Versions that pass all of them |
|---|---|
| 100 ms, when an answer can come after the next click | all 52, from 1.8.9 to 26.4.1 |
| 200 ms | 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.15.2 and 1.16.5 |
| none | 1.8.9, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.17.1, 1.18.2, 1.19.3, 1.20.1, 1.20.4, 1.20.6, 1.21.1, 1.21.4, 1.21.8, 1.21.11, 26.3 and 26.4.1 |

Up to 1.11.2 it is 16 of them, as those games have no recipe book.

Stacks keep all they carry. A check of its own moves fifteen of them about in a chest and in the player's own window: enchanted and worn
tools, a filled shulker box and bundle, potions, tipped arrows, books, trimmed armor, rockets, a loaded crossbow, and items an older client only
has a stand-in for. On 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.17, 1.17.1, 1.18.2, 1.20.1, 1.20.6, 1.21.1, 1.21.4, 1.21.11 and 26.3 the server has every one as
it was, to the last component.

The anvil shows the real name of an item the client has a stand-in for, and gives it a new one. A name the player leaves alone is kept.

## Blocks that take items without a window

Decorated pots before 1.19.4, chiselled bookshelves before 1.20 and shelves before 1.21.9 are shown as a plain block. Putting items in and taking them out works,
also in the right one of a bookshelf's six spots. With the texture pack, a chiselled bookshelf shows its books on 1.14 to 1.18.2.
What lies on a shelf shows on all of them: in its place from 1.19.4 on, and hovering before the shelf on older ones. 1.21.9 to 26.3, which have shelves, are shown the
things on them that they don't know.

The player's own game doesn't know that the block took the click, and goes on: it uses the held item as well, or the one in the other hand.
Only the server knows better, so Refract has Calcite leave the rest of such a click out. That goes for every block and mob that takes a click
in 26.4 and that an older game has as another one, such as a lectern, copper that is waxed or a loom. Without it a pearl put in a pot is
followed by one that is thrown, and a lava bucket taken off a shelf is poured out.

Bots have put items in and taken them out on 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.20.1, 1.21.1 and 1.21.4, and clicked 28 such blocks and five mobs
with a pearl, a bucket, food or a bow in the hand: one click does one thing. *Seen* in Mojang's own 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.18.2 and
1.21.4: a pearl goes into a pot and none is thrown, and lava stays in its bucket at a shelf or a lectern.
