# Windows on older clients

You can use windows on a 26.4.1 server even if your game has no matching window. Find your version below to see what opens instead.
[See which versions we tested](#what-has-been-tried).

## Windows the client doesn't have

Refract opens the closest window your game knows. It matches the slots in both directions so the server gets the items you put in and you get the result it sends.

Every kind of window: chest, dispenser, furnace, blast furnace, smoker, brewing stand, crafting table, crafter, enchanting table, anvil, grindstone, smithing table, stonecutter, loom, cartography table, lectern, beacon, hopper, shulker box, jukebox, villager, horse, llama, nautilus.

Most windows look the same. These are the exceptions.

| Window | Clients | Opens as |
|---|---|---|
| Smithing table | before 1.19.4 | A hopper with slots for the template, item and material, then a gray pane and the result |
| Stonecutter, loom | before 1.14 | A six-row chest. Put the input at the left of the first row and take the result from the right. Click a choice in the rows below |
| Lectern | before 1.14 | The book itself. An extra page at the end shows which page others see. Use it to change that page or take the book |
| Grindstone, cartography table | before 1.14 | A hopper with two input slots, two gray panes and the result |
| Blast furnace, smoker | before 1.14 | A furnace with the right title, as on 26.4.1 |
| Crafter | before 1.20.3 | A crafting table. You can see the result but cannot take it. Click an empty slot to turn it off or on. A gray pane marks each slot that is off. Through 1.13.2 the game sets the title to Crafting |
| Shulker box | before 1.11 | A chest with the right title, as on 26.4.1 |
| Llama | before 1.11 | A donkey window with gray panes where the llama has no slot |
| Nautilus | before 1.21.11 | A hopper with a saddle slot, an armor slot and three gray panes. Press the inventory key while riding. When beside the nautilus, hold sneak to open the window because your game shows a squid |

If you accept [the resource pack](../plugin/README.md#newer-textures), these seven windows get their own look.

| Window | Versions with the pack | What is still another than on 26.4.1 |
|---|---|---|
| Crafter | 1.9 to 1.20.2 | Nothing |
| Smithing table | 1.9 to 1.19.3 | No armor stand previews the result |
| Stonecutter | 1.9 to 1.13.2 | Click the top or bottom of the bar to scroll. You cannot drag it or use the mouse wheel |
| Loom | 1.9 to 1.13.2 | Scroll as for the stonecutter. You see three rows of patterns at a time instead of four. The banner preview is the size of an item |
| Grindstone | 1.9 to 1.13.2 | Nothing |
| Cartography table | 1.9 to 1.13.2 | The sheet stays blank. Look at the map in its slot to see the preview |
| Nautilus | 1.9 to 1.21.10 | You do not see the nautilus swimming in the window |

Each of these windows uses a three-row chest. An item in one slot draws the whole window using artwork from the newest game.
The slots follow the chest layout, so most sit a few pixels away from their positions on 26.4.1.

You get the first table's layout on 1.8, without the pack, or if your server has its own pack that uses the same item.
See [how the pack draws windows](dev/LEGACY_TEXTURES.md#windows).

Even on 26.4, a jukebox opens as a three-row chest. Every version labels the next disc "Playing Next".
Barrels and copper chests open as chests. Droppers open as dispensers.

The [compatibility table](COMPATIBILITY.md) counts windows from the three lists above. If you add a window, [update the lists](dev/TESTING.md#the-numbers-on-that-page).

## Dialogs

From 1.21.6, servers and plugins can open a dialog with text, fields and buttons.
On 1.21.5 and older, you see the title and text in a book. Click the choices and buttons in the book.
A button closes the book and sends the server the same answer as a newer game.

**To enter text**

1. Click `[write]`. An anvil opens. You need no item and pay nothing.
2. Type in the name field. Through 1.13.2, click the field first.
3. Take the paper on the right or close the anvil. The book reopens with your text.

| Version | Letters that fit in the anvil |
|---|---:|
| 1.8 to 1.10.2 | 30 |
| 1.11 to 1.11.2 | 31 |
| 1.12 to 1.16.5 | 35 |
| 1.17 to 1.21.5 | 50 |

For longer answers, click the prompt in chat, type your answer and press Enter to reopen the book.
The default limit of 32 letters still uses the anvil. Through 1.11.2 the last one or two letters will not fit.

**If you close the book**, click `[open again]` in chat. This works until you answer or another dialog arrives.
Opening the book closes any other window. Dialogs do not appear while you join, before you enter the world.

## The recipe book

| Client | Recipes it can show, when the player knows all of them |
|---|---:|
| 1.8 to 1.11.2 | none: the game had no recipe book |
| 1.12 to 1.12.2 | all 432 its book was made to show |
| 1.13 to 1.13.2 | 1377 |
| 1.14 to 1.21.1 | 1386 |

The server knows 1798 recipes. Your book shows every recipe it has room for.

- Stonecutters have 382 recipes and smithing tables have 30. Neither had a recipe book.
- On 1.13 the book of a blast furnace or a smoker has what that one makes, as in newer games. Only the 9 recipes for campfires are left out, and campfires have no window.
- On 1.12 recipes are built in. Craft newer recipes by hand. Of the 443 built-in recipes, 11 never appear in the book, including dyeing armor and copying a map.

On 1.12.0 your game moves items into the grid. Refract repeats those moves on the server with clicks.
From 1.21.2 your game gets the original packets from the server.

## What has been tried

Bots run [17 survival checks](dev/TESTING.md#what-each-stage-proves) on Calcite 26.4.1.
They cover `storage`, `crafting`, `furnaces`, `brewing`, `anvil`, `enchanting`, `beacon`, `trading`, `riding`,
`lectern`, `workshop`, `closing`, `pockets`, `smithing`, `stonecutter`, `bundle` and `recipe-book`.

| Time there and back | Versions that pass all of them |
|---|---|
| 100 ms, when an answer can come after the next click | all 52, from 1.8.9 to 26.4.1 |
| 200 ms | 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.15.2 and 1.16.5 |
| none | 1.8.9, 1.11.2, 1.12.2, 1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.17.1, 1.18.2, 1.19.3, 1.20.1, 1.20.4, 1.20.6, 1.21.1, 1.21.4, 1.21.8, 1.21.11, 26.3 and 26.4.1 |

On 1.11.2 and older, bots run 16 checks because those versions have no recipe book.

We also checked whether moving a stack changes it. Bots moved 15 stacks in a chest and in their inventory.
These included enchanted and worn tools, a filled shulker box and bundle, potions, tipped arrows, books, trimmed armor, rockets,
a loaded crossbow and items that need stand-ins.

The server kept every component on 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.17, 1.17.1, 1.18.2, 1.20.1, 1.20.6, 1.21.1, 1.21.4, 1.21.11 and 26.3.

An anvil shows the real item name even when you see a stand-in. You can rename the item or leave its name as it is.

## Blocks that take items without a window

You can put items in these blocks and take them out even if your game lacks the block. You can use all six slots of a chiseled bookshelf.

**Without the pack**

- Before 1.19.4, decorated pots look like plain blocks.
- Before 1.20, chiseled bookshelves look like plain blocks.
- Before 1.21.9, shelves look like open trapdoors made of the same wood.

**With the pack**, you can see all three blocks with their own textures up close from 1.9 on. Chiseled bookshelves also show their books.

With or without the pack, you can see the items on shelves. They sit in place from 1.19.4 and hover in front on older versions.
On 1.21.9 to 26.3 you also see items your game lacks.

Your game may try to use the item in your hand or off hand after the block has already taken the click.
Refract asks Calcite to ignore the rest of that click. Otherwise you could put an ender pearl in a pot and throw another one,
or take a bucket of lava off a shelf and pour it out. This applies to every block or mob that accepts a click in 26.4
and appears as something else in your game. Examples include lecterns, waxed copper and looms.

Bots put items in and took them out on 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.20.1, 1.21.1 and 1.21.4.
They clicked 28 blocks and five mobs while holding a pearl, bucket, food or bow. Each click did one thing.

We also checked in Mojang's own game on 1.8.9, 1.12.2, 1.13.2, 1.16.5, 1.18.2 and 1.21.4.
The pearl went into the pot without a throw. Lava stayed in the bucket at a shelf or lectern.
