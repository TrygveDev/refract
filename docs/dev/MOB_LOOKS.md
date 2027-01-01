# Newer mobs as themselves

If your game lacks a mob, Refract sends another mob in its place. We call it a *stand-in*.
For example, a copper golem uses a baby villager or a small iron golem, depending on your version.
From 1.9 the resource pack can show the newer mob's shape, textures and movements over that stand-in.

To support another mob, start with [Adding a mob](#adding-a-mob). Check [known differences](#what-differs-from-the-real-mob) and [what it costs](#what-it-costs).

| What you need | Where to look |
|---|---|
| Files and responsibilities | [What is where](#what-is-where) |
| The model the server builds for all versions | [What a mob looks like](#what-a-mob-looks-like) |
| How players see the model | [Item displays from 1.19.4](#how-it-is-shown) or [armor stands on 1.9 to 1.19.3](#on-armor-stands) |
| [Boats from 1.9](#boats) | On the rider's head for the rider and on a stand for everyone else |
| [Wind charges on 1.9 to 1.20.4](#wind-charges) | On an invisible snowball, or on an item nobody sees up to 1.13.2 |
| [Tridents, spit and ice balls in the air](#tridents-spit-and-ice-balls-in-the-air) on 1.9 to 1.13.2 | On the head of a small stand that flies |
| [An evoker's fangs](#an-evokers-fangs) on 1.9 to 1.10.2 | On the head and in both hands of a small stand |
| [What hangs over an ominous trial spawner](#over-an-ominous-trial-spawner) on 1.9 to 1.19.3 | On the head of a stand that turns |

## What is where

The model code handles boxes and textures. The code that shows the model handles entities and packets. Neither needs the details of the other.

| | File | What it does |
|---|---|---|
| Looks | `tools/textures/mobs.js` | Names the mobs: which class has the boxes, which parts move, which pictures there are |
| | `engine/textures/classes.calx`, `shapes.calx` | Read the boxes and the animations out of Minecraft's own client, on the server |
| | `engine/textures/bones.calx` | Makes an item model of each part that moves, and the *sheet*: where the parts are joined and how each moves |
| | `engine/textures/walks.calx` | An animation of a mob, and its walk as the sheet has it |
| | `engine/textures/looks.calx` | `Pack.mobs`: which mobs a client's pack has, and the numbers of their models |
| Showing | `engine/likeness.calx` | Follows the mobs a client is told of, hides the stand-ins and shows displays |
| | `engine/likeness_gear.calx` | What a mob wears that is drawn over it: which of it the pack has |
| | `engine/puppets.calx` | Shows the parts on the heads of armor stands, for the games without displays |
| | `engine/boats.calx` | Shows the boats of newer woods, and the chest in a boat where the game knows none |
| | `engine/charges.calx` | Shows wind charges, from 1.9 to 1.20.4 |
| | `engine/thrown.calx` | Shows a trident, a llama's spit and an ice ball in the air, from 1.9 to 1.13.2 |
| | `engine/fangs.calx` | Shows an evoker's fangs, from 1.9 to 1.10.2 |
| | `engine/omens.calx` | Shows what hangs over an ominous trial spawner, from 1.9 to 1.19.3 |
| | `plugin/wakes.calx` | Has the engine go on when no packet comes |
| | `plugin/sheets.calx` | Reads the sheets from the server's disk when the first player needs them |
| | `engine/alike.calx` | Has only the first of many packets that are alike go through all steps |

## What a mob looks like

Mojang's jar has no file with a mob's shape. Each is a class whose method puts the boxes together, with numbers in the code and calls such as `addBox`. `shapes.calx` follows that method in the client the
server downloads for the pack. So nothing of it is in the repository, and there are no numbers to copy by hand: only the names of the class, the method and the parts.

**Bones.** A *bone* is a part with an item model of its own. Bone 0 is the mob itself: all boxes that hang on no named part are in its model, and it may have none. The others are the parts named in `mobs.js`, in that
order. A bone comes after the one it hangs on.

**A model** has its bone's joint in the middle of the block (8, 8, 8), and the mob stands upright with its face to the north. A model may reach 24 sixteenths from there, so one that would reach further is made half as large, or a
quarter, and its sheet says how much larger it has to be shown. Its texture is `#0`. For another picture on the same shape there is a model with `parent` and that picture, so the boxes are in the pack once.

A game draws the boxes of a mob from inside too: a chicken's leg is a hollow box with a picture on its back only, and a mushroom on a bogged has one on one side. An item model shows no side from behind. So the engine looks at the picture for holes
(`Seen` in `picture.calx`), and a box that has some gets each of its other sides a second time, flat and facing in (`insides` in `bones.calx`).

**The sheet** of a shape is read with `bones.read_sheet`. Numbers with more than one byte have the highest first:

```text
1 byte how many bones, and for each:
  1 byte   the bone it hangs on (0 for the first, which hangs on nothing)
  1 byte   its role: 0 still, 1 looks, 2 leg, 3 the other leg, 4 arm, 5 the other arm, 6 goggles, 7 turns
  3 f32    where its joint is from that of the bone it hangs on, in blocks: to the mob's left, up, ahead
  3 f32    how it is turned there at rest, in radians: around x, then y, then z
  1 f32    how much larger its model is to be shown
  2 f32    how far its boxes reach down and up from the joint, in blocks. Both 0: it has no boxes and no model that shows anything
1 f32 how long a round of its own walk is, or 0 and nothing more. With one:
  1 f32    how strong it walks for its speed
  1 f32    the speed it has at least, so that it moves while it stands
  1 f32    how far one of its steps brings the round on: 1, or 0 for one that only knows the clock
  1 f32    how far a tick does
  for each bone:
    1 byte   how many points of the round follow, or 0 for one that doesn't move
    6 i16    for each: how much further it is turned around x, y and z, and how much further it is to the left, up and ahead. In 4096ths of a radian or a block
```

Bone 0's joint is the mob's feet. The three angles are kept apart, because a game that moves a part changes them one by one. A part goes where its own turn, then that of all it hangs on, takes it:

```text
turn(bone)  = turn(on) * z(angle 3) * y(angle 2) * x(angle 1)
place(bone) = place(on) + turn(on) * joint
```

**Roles** say how a part of a mob without a walk of its own moves, by the name Mojang gave it (`role_of`):

| Role | What it does |
|---|---|
| looks | x is the head's pitch and y how far the head is turned from the body |
| turns | y the same, and x stays as it is: a hoglin's head is always low (`setupAnim` asks for `yRot` and not for `xRot`) |
| leg, the other leg | x is `cos(steps * 0.6662) * speed * 1.4`, and the same with a minus |
| arm, the other arm | the same without the 1.4, unless the mob does something else with them |
| goggles | they are up on a harness, and come down while somebody rides |
| tentacle | x is how far a squid spreads them |

`steps` and `speed` are what every game counts for a mob that walks (`WalkAnimationState`): each tick `speed` goes 0.4 of the way to four times the blocks walked in the tick, 1 at most, and `steps` grows by it. A baby's `steps` count three times.

**More than a walk.** What a mob is `like` in `TYPES` in `mobs.js` says what else it does. These do it with their arms (`Likenesses.arms_of`), with the angles the game gives them:

| Mob | When | What they do |
|---|---|---|
| `skeleton` | It attacks with a bow in its hand | Both hold the bow where the head looks |
| | It attacks without one | Both go straight ahead |
| `zombie` | Always | Both are stretched out ahead, and higher when it attacks |
| `shooter` | It has a crossbow in its hand | Both hold it where the head looks |
| `piglin` | It attacks with a crossbow | The same |
| | It attacks with something else | The right one is high up |
| | It has something in its other hand | The left one holds that before its face, and it looks down at it |
| `carrier` | It has something in its hand | Both are half up and hold that between them |

What a mob holds, and its armor, is drawn by the stand-in, which is a skeleton or a zombie too and holds its arms the same way. A game without displays has no stand-in that would hold things as a piglin, a pillager (`shooter`) or an `allay`
does. There [armor stands hold them](#on-armor-stands). A copper golem's stand-in holds nothing in any game, so what it carries is drawn on all of them (`carrier`): on an armor stand, or on a display of its own that shows the server's stack as a
game shows what is in a right hand (`Likenesses.shows`). It is between the golem's hands, which it holds before it while it carries something (`in_hand`, by `CopperGolemModel`).
A `fox` has it in its mouth, on armor stands only, as each game with displays has foxes. The stand's hand is turned to the fox there, so the item lies as flat as in the real one's mouth, and is a tenth larger (`BITTEN`).

The third is a `cube`, which is a sulfur cube. It gets higher and narrower when it jumps, and lower and wider when it lands (`leaps`, `spring` and `taller` in `likeness.calx`, by `AbstractCubeMob.tick`). The server says with every step
whether a mob is on the ground. And it shows **what it has inside**: the block it has swallowed comes as what it wears on its body, and with one there it has the look 1. The inner layer of that look has no models and the number 0 (`INSIDE`).
Its shape only says where the block is, and the display there gets the server's own stack, which goes through all steps as any other item does. So a block the player's game doesn't have looks as it does everywhere else. Its front is behind (`SulfurCubeInnerLayer`), as a face carved in a pumpkin shows.

**A squid** has no walk but strokes (`Swim` in `likeness.calx`, by `Squid.aiStep`). One takes 27 ticks: the tentacles spread and close, and then nothing of it moves until the server says that the next one begins (status 19).
Its body leans to where it swims, by the steps the server sends, and it turns around itself. All of that goes around a point half a block above its feet, and a quarter for a young one (`afloat`, by `SquidRenderer.setupRotations`). It doesn't
fall over when it dies. A glow squid shines, and is dark for five seconds after somebody hit it: that is a look of its own, and the server counts the ticks. The game lets it grow bright again bit by bit in the last ten ticks, and here it does so at once, halfway.
How fast a stroke goes is a little different for each squid, by its number, and here all have the usual pace.

**A walk of its own** is an animation in Mojang's code: a class with the angles and places of each part at some points in time, which the model lays over the way the mob stands. `shapes.animation` follows that code as it follows
the boxes, and `bones.walk_of` reads the animation at 16 points of a round, so a server has nothing to work out but a place between two of them:

```text
part of the round = (steps * by steps + ticks * by ticks) / round, without what is before the point
strength          = (speed + at least) * strong, 1 at most
turn and joint    = as at rest + strength * what the points on both sides say
```

How fast the legs go is for every mob what `LivingEntity.updateWalkAnimation` says: four times as far as it goes in a tick, and 1 at most. A creaking's class has its own, 25 times and 3 at most, which `strides` in `TYPES` has.

A head's pitch and way are set first, and the walk is laid over them. `walks.pace` finds these numbers in the model's `setupAnim`, in what is given to its first `applyWalk`. Every part that the walk moves has to be a bone. One that
only grows, as a nautilus does a little when it swims, stays as large as it is.

Some move **by the clock**, also while they stand: a nautilus swims, the rods of a breeze go round (its `setupAnim` calls `apply` and not `applyWalk`), and the tentacles of a happy ghast dangle. What moves of them is told anew every three ticks.

**At a chest** a copper golem gets something, finds nothing, puts something in or can't, and the server says which (`CopperGolemState`). Each is an animation of three seconds that goes on as long as the server says so. They are `acts` in `SHAPES`,
and `acts` in `TYPES` names where the mob's data has the number. `bones.act_of` reads one point for every three ticks, as the client is told no more often. It comes on top of how the golem stands and walks. While it is at nothing it turns its head around once in 210 to 250 ticks, which its own game does without a word from the server (`RESTING` in
`engine/likeness.calx`). The sound comes in the tenth tick of that, as there (`turns_its_head`, `engine/voices.calx`). One without a will of its own (`NoAI`) does nothing of it, as in its own game.

**In waves.** Many mobs have no animation, but code that turns a part by a sine: the wings of a bee and a phantom, the legs of a strider, the tail of a fish. `waves` in `SHAPES` says that in numbers: how long a round is, how strong the
mob's speed makes it (`gain`) and how strong it is at least (`rest`), whether steps (`legs`) or ticks (`clock`) bring it on, and for each part around which axis, how far, how often in a round, from where in it, and what is always there.
`walks.waving` makes the same 16 points of it as of an animation. The numbers are those of the model's `setupAnim`, with y going down and z to the back.
A pose is told every three ticks at most, so a bee's wings, which go up and down in three ticks, would stand still. They beat once in seven here (`FLUTTER`).

**Held another way.** Code may also hold a part another way than the class makes it: a bee in the air has its legs drawn up. `turned` says how: three angles, and three more numbers in
sixteenths of a block if the part is moved as well, as those of a wolf that sits (`AdultWolfModel.setSittingPose`). A leg that is moved doesn't swing. A part that is no bone of its own can only be turned by quarters and halves of those.

**Mobs only games before 1.19.4 lack**, such as a fox on 1.13.2 or a piglin on 1.15.2, are in the same lists, and `since` says from which version on a game has them. No pack for displays has them. Each part is an armor stand there, so a mob
has as few as it can: a piglin's ears and a fox's tail hardly move, and are on the head and the body.
A cat stays an ocelot up to 1.13.2, because the game has that one in the same shape already.
A tropical fish is one of 3072, in two shapes, each with six patterns and two colors out of sixteen. A layer with a `color` has its picture in that color. The game makes nine in ten of its fish one of 22 kinds
(`TropicalFish.COMMON_VARIANTS`), and those have a look. Each of the others goes as the one most like it (`Likenesses.nearest`): the color of its body counts most, then that of its pattern, then its shape.

**Looks.** A mob with several pictures or shapes has a *look* for each: the four stages of a copper golem's weathering, a bogged with and without mushrooms, an armadillo that is a ball. A baby has looks of its own, because Mojang
gives it a shape of its own. What tells them apart is in the mob's data. `TYPES` in `mobs.js` names it (`says`), and `MOB_DATA` in `engine/gen/looks.calx` has its place there.

A **variant**, such as that of a cow of a cold place, is a number there: that of an entry in one of the server's registries, whose order a data pack can change. So `likeness` reads the names when the server sends them (`Likenesses.lists`),
and `among` in `TYPES` says which look each name is. The first name has the look 0. That is also what a mob has whose data says nothing of it, and one whose variant a data pack has added.

**A wolf** is more than its coat: it can be angry, tame, and sit. `also` in `TYPES` says what of its data adds how much to the number of its look, and `MOB_STATES` in `engine/gen/looks.calx` has that: a bit, a number, or a time that is still to come.
Nobody says when a wolf's anger ends, only until when it lasts. So `likeness` reads the server's time (`update_time`) while there is an angry one, and never else. Cats and foxes sit, foxes sleep, grown pandas sit and lie on their backs, and camels sit in the same way.

**The young** of nearly all mobs got shapes of their own in 26.1, and most older games have the mob but draw its young as a small grown one. So these have looks only for their young, and the grown ones are left to the game. `MOB_DATA` says from which game on that is so, because until a player has the pack any mob that could have a look is followed:
a grown sheep is let go as soon as its data has come. A look can be `dyed` as a
lamb's wool is, in the color the mob's data gives (`dye`). What a child of a village wears goes by where it is from, as with the grown ones, but nothing on its head.

**Looks that share models.** The games up to 1.13.2 have room for some 14,500 models in all, coats of blocks and items among them, and a wolf alone has nine coats that can be angry, tame or sit. So a part that looks the same in two looks is one model:

- A shape can be another one that is held in another way (`posed: 'wolf'`). Its parts are those of that shape, but for those in `own`, whose boxes aren't the same: `''` is what hangs on no bone.
- A layer can have another picture for its head alone (`face`), because an angry wolf and a tame one differ in nothing else, and neither do most pandas.

All layers of one shape and one picture are a *family*, with one row of numbers. Where a layer has its parts in that row is one of the few `MOB_PLACES` in `engine/gen/looks.calx`, with four bits for each bone.

**Mobs the game has too.** 1.21.4 and older have the usual cow, pig and chicken, and not those of cold and warm places. Those have a look and the usual ones have none, so the game draws them as ever. One without a look is left alone from its first
data on, so a farm full of usual cows costs nothing more. If a command changes the variant of such a cow, it is seen once the player comes back to it.

`Pack.mobs` has them all as `Mob`: the type, which look, whether it is a baby's, how wide its shadow is, how high the mob is, and its layers.
A **layer** is a picture on a shape, with the number of its first model. Bone `n` of that layer is model `number + n`, unless it is what the mob has inside. The numbers start at 14,200,000 (`MOB_BASE`) and are the same in every pack. A layer that `shines` is as
bright at night as by day. Glowing eyes are a layer: the mob's shape with all but the head left out (`without`), and the picture with only the eyes. It has the same
size as the layer below it: where two faces are in one place, a game shows the one it draws last. Where that isn't sure, `over` in `SHAPES` has the boxes of the upper one reach a little further.
One that is `dyed` has the color of its mob's collar, and a model for each of the sixteen, one color behind the other. The same layer has the same models in every look.

**Red.** A mob that is hurt has seven tenths of its color and three of red (`OverlayTexture`). A game can mix a color into a model, but that only makes it darker: enough for a light mob, and hardly seen on a warden. So those in `DARK`
in `mobs.js` have models in that red behind their own, and so have all of them up to 1.13.2, whose games mix no color into them at all. Eyes that shine stay as they are, but a glow squid and a vex shine all over: these are in `DARK` too, and red while they shine. From 1.14 on a picture that is painted for this keeps its width and height (`repaint` in `picture.calx`), because the model goes by them.

**A cushion** is no mob, but it is shown the same way: one part, with a look for each of its sixteen colors. It has no head and lies one of four ways (`lies` in `likeness.calx`), and nobody steers it, so who sits on it sees
it too. It counts as one of the mobs near the player, so of a hall full of them the farthest are carpets. The carpets that stand in for it stay where they are for the crosshair, and nobody sees them. A game draws a falling block even when it is told to be invisible, so before 1.19.4 they turn into barriers, which no game
draws (`cushions.hide`).

**What it wears.** A happy ghast's harness, a nautilus's saddle and armor, a wolf's armor and the saddles of a strider and a camel are layers too: `GEAR` in `mobs.js` has each with its slot, its item, its picture and the shape Mojang has for it, and `Mob.gear` those a mob can wear. The server says
what a mob wears (`entity_equipment`). When that changes, the mob is shown anew with those layers over its own. They don't turn red when the mob is hurt, just as in the newest game. Only grown mobs wear something, and only a mob that is `like` a `mount` in `TYPES` is
looked at for it. Below a harness the ghast itself is a sixteenth smaller, or the two would lie in one place (`fits`, by `HappyGhastModel.setupAnim`): its models are the same, and the engine shows them smaller and closer together (`Fit`).
Things the stand-in has a layer of its own for need nothing here: a game draws the saddle of a pig, and the armor of a skeleton, although nobody sees the pig or the skeleton.

**In the pack** the models are `refract:item/mob/<shape>/<bone>`, and `<shape>/<n>_<bone>` with the shape's `n`th other picture. What names one is a stack of leather horse armor, the only item without a use into which every game mixes a color, which a hurt mob needs:

| Games | The stack says |
|---|---|
| 1.21.4 and newer | `item_model` `refract:mob` and the number in `custom_model_data` |
| 1.21.2 and 1.21.3 | the same, and the model `refract:item/mob` has the list |
| 1.19.4 to 1.21.1 | the number in `custom_model_data`; the list is in the game's own `leather_horse_armor` |

## How it is shown

`likeness.calx` stands in front of all steps, so it reads and writes the newest server's format and knows a mob by its real type. The steps go on making the stand-in of it.

1. **A mob with a look comes.** Its stand-in comes as always. Its place, its angles and its name are remembered.
2. **Its data has come** (which look it has, whether it is invisible, its name). The stand-in is told to be invisible, and the parts come: a *carrier* where the mob stands, and a display on it for each bone of each layer.
3. **It moves.** The carrier gets the mob's own steps, one packet more, however many parts there are. From 1.20.2 the carrier is the first of the displays, which moves over three ticks as a mob does. On 1.19.4 to 1.20.1 a display jumps, so there the
   carrier is an armor stand without size that nobody sees.
4. **It turns, looks and walks.** Once in three ticks at most, the bones that move are told where they are three ticks later, and the game goes there by itself. How the body follows the head is worked out as the game does it (`BodyRotationControl`).
5. **It goes on by itself**: its legs come to rest, its body follows its head half a second later, the red goes away. No packet tells of that, a game up to 1.21.1 says nothing for up to a second while its player stands still, and Calcite has the plugin work only when
   something comes or goes. So for these games the engine asks for a turn three ticks later (`Output.wakes`, `plugin/wakes.calx`), for as long as a mob is at such a thing.
   It asks for the next as the last one comes (`Ctx.woke`), so there is one question of a player on its way at most. A server that is behind lets them wait, and with a question every third tick 14 players had a
   thousand waiting after some seconds (run 51665388592), which then came all at once.
6. **It is hurt or dies.** The parts are red for half a second. A dead mob falls over in 12 ticks, and is gone when the server says so.
7. **It looks another way**, such as a wolf that is angry now. If that look has the same parts in the same places, they get its models and stay where they are (`alters`). A glow squid turns dark right after it was hit, and has to be red then, or to die. For any other look all of it is shown anew.
8. **It goes away**, or the player does. The parts go too.

Everything else stays with the stand-in, which is there but not seen: hits, clicks, leashes, riding, sounds and particles.

**Packets that are alike** (`told`) go through the steps once. From then on the engine fills in the few places in which they differ, and that is where most of the speed comes from. But the steps never hear of a display that came so, and some
go by what an entity is: 1.20.1 has a display's data under other numbers, and the step to 1.21.11 leaves out all but the first entries of what it didn't see come. So a packet with a kind of 0, which does go through the steps, needs a spawn that
did too. The display with the block a sulfur cube has inside is the only one so far. And whatever can differ between two mobs of one look has to be one of those places: a ghast in a harness is smaller than one without. `every_step_takes_what_is_sent` in `likeness_test.calx` sends all of it both ways and compares.

**From 1.21.5 to 1.21.8** `entity_look` tells a display to stay where it is at that moment, also on its way to where it was told to be (`ClientPacketListener.handleMoveEntity`). A mob that turned while it walked fell behind its stand-in, seen as a
happy ghast up to two blocks away from who rode it. So the carrier is told where it looks with a step of nothing, `entity_move_look`, which leaves it on its way.

The **name** of a mob would hang on the stand-in at its height, and an invisible mob shows none. So it is a text display over the real mob's head. One that only shows to who aims at the mob is seen from four blocks here.

**The stand-in is seen instead**
- while the mob rides something or is ridden into place by it, because a carrier can't sit there too,
- by who steers it, the first of its riders: their game moves the mob before the server knows, and its parts would come behind. A nautilus and a happy ghast are seen by them too, because the server moves these for a client that has
  another mob in their place (`mounts.STEERED`),
- by everybody who sits or stands on a happy ghast up to 1.19.3 (`carries`): they look down past the stand in its middle, and a game draws none that is out of sight,
- when there are more mobs near the player than `newer_mobs` in the settings (32 if not changed). The nearest get their looks, looked for twice in a second. Together they have eight displays for each at most, so of 32 bogged, which have
  twelve, 21 are shown (`Likeness.takes`). A display of a mob that moves by the clock counts as two, because it is told anew all the time: of happy ghasts it is 12,
- for a player who hasn't taken the pack, and until the pack is loaded,
- on a server whose own pack changes leather horse armor, for 1.20.3 to 1.21.1.

The entity IDs are from -1,342,177,280 up, which no server gives out. A mob has `2 + bones` of them: the carrier, the name, and a number for each bone of each layer, also for one without boxes. So a bone's ID says which it is.

## On armor stands

Games before 1.19.4 have no displays. There each part is an item on the head of an armor stand that nobody sees. `likeness.calx` follows the mobs as it does for displays, with the same sheets, walks and choice of the nearest, and
`puppets.calx` tells the stands.

**The model** (`bones.worn`) has its joint where a stand's head turns, 1.4385 blocks above its feet, or 0.72575 on a small one. A game makes what a head wears smaller, so the model's `head` transform makes it as much larger. It can be four
times as large at most. A happy ghast's body is four blocks wide and stands on the ground, and would have to be more than six times as large. So what stays with a mob that reaches that far is counted from its middle and not from its feet
(`middle_of` in `bones.calx`), and 3.2 times is enough. Its harness lies around the body, which a display makes a little smaller for it (`fits`). A stand can't do that, so there the harness is a hundredth larger (`around` in `mobs.js`).

| Games | What is different in their packs |
|---|---|
| 1.9 to 1.13.2 | An item's look goes by how worn it is (`tools/textures/worn.js`), and each part has a second model in red. The picture of a shape has only the sides that some model shows, close together on a square ([why and how](LEGACY_TEXTURES.md#how-long-a-game-loads)). No side says that the item colors it (`uncolored`): up to 1.10.2 a shield would, as its banner is, and black without one. The models are on the items with the most room, but never on a helmet, which a stand wears as armor whatever its model is, nor on armor of leather, which the game colors brown. What finds no room there goes on a pair of elytra (`SPARE` in `mobs.js`) |
| 1.9 to 1.14.4 | What a stand wears is drawn from behind too. So a flat box has one side only (`from_behind`), or the two show in stripes |
| 1.9 to 1.14.4 | A dot one sees half through hides what is behind it and drawn later. So a layer of such dots comes after the others (`HALF_SEEN` in `engine/likeness.calx`). Up to 1.13.2 its stands arrive last. 1.14 draws in the order of a hash of the ID, so there they have IDs that come last (`drawn_late` in `engine/puppets.calx`). `half-see-through-mobs.json` shows them all |
| 1.9 to 1.16.1 | What a stand wears is as bright as the place it looks from, which is its feet if it has no size |
| 1.16.2 to 1.19.3 | It is as bright as the brightest place the stand would reach if it had a size |

**A way and a turn aren't told alike.** The game takes three ticks for a stand's new place and way, and turns its head at once. So all parts of a mob get their places together, for three ticks later, and each part's turn goes out when it is
due, for how the client has the mob in that moment (`Easing`). A stand always gets its way with its place: a move without one stops a turn that isn't done.

**Time.** While a mob moves, its stands are told something in every tick, and a packet doesn't come in every tick. So the engine asks for a turn a tick later (`Output.wakes_each`), and stops as soon as all of a player's mobs are at rest. The parts of the nearest eight turn every tick within 16 blocks, those of the others every other tick, and farther off than 32 blocks every third (`every`). Of squids it is the nearest two, because all of one turns all the time. Five glow squids, as many as the game lets live around a player, take 0.04 to 0.10 ms of a tick for each player, and a pen with 32 of them 0.10 to 0.14.

**Hitting and clicking.** The mob's own box is that of its stand-in, which is there and not seen. A stand without a size lets the crosshair and arrows through, so a part is on one of those wherever it can be (`is_thin`):

- A game draws a stand only while it sees the half block around its feet. So a model that begins far above its stand's feet is on one with a size.
- Up to 1.16.1 a stand without a size is as bright as its feet are. Those have to be above the ground, or the part is black. So arms and legs on the mob's left, and low heads, keep a size there.
- A click on a stand with a size goes to the mob (`Likeness.clicked`). But the game takes it for done, and doesn't draw a bow or eat. For who holds the button it clicks again after four ticks, and by that the engine knows: the stand has no size for two seconds
  (`Puppet.gives_way`), and the bow is drawn after about half a second. Up to 1.16.1 that one part, mostly a leg, is black meanwhile, since its stand's feet are in the ground.

**What a mob holds.** For a piglin, a pillager and an allay a stand of its own holds each thing (`Stand.holding`, `Likenesses.holds`). Every game puts an item into a stand's hand the way it does with a mob's, so it needs no model, and the server's own
stack goes through all steps as any other item does. The stand's shoulder is where the mob's arm is joined, and its arm is turned as that one is (`stood`). A game puts it elsewhere in a baby's hand and in an allay's, so the stand is
moved by that. An allay has a small one, which holds a thing half as large where the real one is seven tenths. Meanwhile the stand-in's hands are empty, and it gets everything back when it is seen again. The stand of the main hand comes with the mob, and with a piglin that of the other hand too: the server says what a mob holds only when it is there.

**Falling over.** A dead mob lies on its left side, and half of its stands would be below the ground, where it is dark. From 1.16.2 on they have no size then, and before they get one (`Strings.size`). The mob lies a little higher if that isn't enough (`Puppet.sunk`).

**What shines** is on a stand that burns, which is full light. Without a size it has no flames. It is one part in a hundred larger than what it lies on: 1.16.5 draws what is farther away first, and would show either of two in one place.

**A mob that glows**: the outline is the stand-in's. From 1.15 on a game draws none around a stand without a size, and around one with a size it draws the stand's own sticks and plate.

**How many.** A player sees half as many mobs as `newer_mobs` says, so 16 if it isn't changed, on 128 stands at most. The stands of newer blocks (up to 1.13.2) count with them: 512 of both for a player. The nearest come first. One that is shown keeps its
stands until another is three blocks nearer (`STAYS`), so that nothing changes back and forth at the edge.

**When the pack goes**, because another plugin sends one of its own, each mob is its stand-in again, and itself once the player has both packs in one.

## Boats

From 1.9 on, [`boats.calx`](../../engine/boats.calx) handles boats separately. The rider's game moves the boat before the server hears about it.
The game needs a boat it knows for rowing to work. It still draws the boat even when the server marks it invisible.

**Hiding the stand-in.** A boat rocks after a hit. The damage controls how far it tilts, and the server tells the game how long to keep it tilted.
Refract keeps that tilt at infinity. The game stops drawing the boat, its oars and the part that keeps water out.
Its hitbox and shadow remain. You can still row, hit, click and stand on the boat.

The value must be infinity. Through 1.14.4 the graphics card rotates the boat, and NVIDIA cards still draw it with NaN.

**Drawing the new boat.** In `bones.afloat`, one armor stand carries the hull, one carries each oar and one carries the chest.
As for mobs, the shapes and textures come from Minecraft's own client.
`PADDLES` in `mobs.js` uses eight poses for the motion in `AbstractBoat.animatePaddle`.

| | Where the stands are | Which way they stand |
|---|---|---|
| The client's own player sits in it | On that player's head. The client has them there itself, in each picture it draws, so they are where the boat is, also in the one they row ahead of the server | A stand on somebody's head stands as they sit, and who sits in a boat sits its way. That holds as long as the stand's own head is turned less than 50 degrees from it, so that one is told each 10, and where the boat will face in some ticks (`AHEAD`): one that turns as fast as it can does 10 in a tick, and a head comes behind by the ticks the client takes to turn it (three from 1.13 on, and none before that) and by all of the way to the server and back. How long that way is shows in the answers to the server's `keep_alive` (`Fleet.took`). A quick answer is believed at once, and a slow one when the next is slow too: one alone comes from a game that was busy. How a boat turns is known: each tick it loses a tenth and whoever rows adds one degree, so that is worked out ahead (`goes_round`). On ice it loses next to nothing and turns twice as fast, and is straight up to some 350 ms there and back. A game that stood still for a moment makes up for up to ten ticks at once, and while it says nothing the boat is taken to turn on (`MADE_UP`) |
| Any other | 0.6 above the boat, or as high as on a player's head if there is one in it. Each packet that moves the boat has theirs right behind it, for where the client has it in three ticks: a game takes ten for a boat's move up to 1.21.4, and three later. So they are where the boat is to a hundredth of a block, unless a packet comes a tick early or late | Their heads keep the way they came with, and the stands turn with the boat, in the packet that moves them |

- How far below the head the boat is lies in the model, and so does how far ahead: one who is alone sits in the middle, two sit before and behind it, and who has a chest behind them a little before it (`SEATS`). A head is lower up to 1.20.1 (`liftOf`). So a hull is there five times in a pack, and an oar 33 times, but as
  one shape and as many lines that only say where that is.
- **The water** is drawn over by a plane as high as the rim, in a picture that can hardly be seen. A game draws water last, and not where something is before it.
  **What a game draws after that plane is cut off at the rim**: the chest, and the legs of who sits in the boat. From 1.15 on all that one sees through is drawn last, so nothing is to be done there. Up to 1.14.4 the hull itself has to be the last,
  so the last stand wears it (`Boats.dress`). 1.14 to 1.14.4 draw by a hash of an entity's number, and get one for the hull that comes last (`last_one`). Up to 1.13.2 a game draws what is in a part of the world, 16 blocks each way, in the order it came there.
  So the stands come anew once everybody in the boat has got in, or has come into the next part after the hull (`Boats.lines_up`). That is two or three ticks later, and until then the legs are cut off.
- **Nobody else has them on their head**, because that would take away their name: a game draws none over who carries something (`LivingEntityRenderer.shouldShowName`). Their own name nobody sees. So a name, its team's color and words, one that sneaks and
  one that a team hides are the game's own (scene `names-over-boats.json`).
- When the player gets in, the new stands wear nothing for two ticks, until they stand the boat's way, and the old ones stay until then.
- From 1.20.3 on a game shows the name of anything the player aims at, and before that only of mobs (`EntityRenderer.shouldShowName`). A stand-in has the real boat's name, for those without the pack. Where the boat is seen as it is,
  that name is taken from it (`Boats.rocks`), as no boat has one in 26.4.1. One the server gives it stays.
- **When the player steers it no more**, a game up to 1.14.4 still remembers where the boat was to go when they got in, if that was within ten ticks of the server's last word of it. It goes there and lies the way it lay then, with whoever sits in it.
  So it is told where the boat is (`Boats.lets_go`). The games do the same on a server of their own, so a boat of an older wood is left as it is.
- What the server itself has on the player's head, such as a name a plugin shows there, stays with it (`Fleet.carries`).
- **Up to 1.18.2 no boat has a chest.** With the pack such a boat comes to the client as one without, so that the small chest isn't put into it that is there [without the pack](../steps/notes/s758_759.md), and a stand shows the real one. Of a wood the game knows, the boat itself is the game's own.
- The nearest are shown, as many as mobs (`newer_mobs`) and counted for themselves. A boat is three armor stands, and four with a chest.
- `tests/harness/scenes/riding-a-newer-boat.json` has a player get in and out, row alone, with another one and with a cow, open the chest, break boats, stand at a pier of twelve and turn on blue ice.

## Wind charges

A wind charge is no mob either. It is told once how fast it flies, and the game flies it from there. A display can't fly, and one that is moved by the server comes three ticks late and stands still at a wall it has long hit. So [`charges.calx`](../../engine/charges.calx) has a way of its own from
1.9 to 1.20.4. Without the pack it is a shulker bullet up to 1.20.2, and up to 1.20.4 the game's own wind charge, which was an experiment then and looks different.

- **A snowball carries it.** Any game flies one by itself, straight on when it has no weight. Its item has a model without anything in it. In the air it would lose a hundredth of its speed in each tick and in water a fifth, where a charge loses none, so it is told its speed anew in each tick.
- **Its box is an *interaction*** from 1.19.4 on, with the number the server gave the charge. So who hits it hits the charge, which then flies where they look, as the server says. A charge is 0.3125 large and begins 0.15 below its place, but the crosshair of 26.4 hits it a whole block farther on each side
  (`Projectile.getPickRadius`), so the box is 2.3125. A game does nothing with the item in the hand when its player right-clicks an *interaction*, and tries again after four ticks if the button is still down. That is the price of it, for the few ticks in which a charge is that near.
- **The wind and the core are two displays** there, which turn against each other by 16° a tick as in `WindChargeModel.setupAnim`. A display goes the shorter way, so each is told every four ticks where it is eight ticks later.
- **They have no shade on their sides**, as in 26.4. A game takes the light on a side of an item from where it looks in the model, so upright sides lie almost flat there and look up, and the display draws the model 2,048 times as high (`UNSHADED` in `bones.calx`, as with the
  crossed planes of plants). What looks down stays darker.
- The box rides the snowball. Displays ride a second *interaction* beside it, which has a height and no width, so that nothing hits it. It lifts them to where the charge is, since a display has the light of the place it is at. Up to 1.20.1 a rider sits at three quarters of a mount's height, and
  from 1.20.2 on top of it.
- **1.9 to 1.19.3 have neither.** There the snowball carries six small armor stands and a slime, none of which is seen.
  - The slime takes the hits. One of the size 4 is 2.08 each way, and nothing that a game keeps out of sight is nearer to 2.3125. Mobs push who comes near, so the slimes are in a team that pushes nobody (`rf.wind`). It is told once, with the UUIDs of all 32 there can be. A right click goes through a slime
    to whatever the player does with their item, so here nothing is lost by it.
  - A game draws nothing on a stand more than four times as large as its model, so the trick of the displays leaves a side that leans by 20° there. So each side of the wind and of the core is a model of its own (`panes` in `bones.calx`), as far from the middle as its translation says, and drawn with nearly no
    depth. It leans by a sixth of a dot then. What looks up is one more model for each, and what looks down another one. That makes 16 of them, and a stand has room for three: on its head and in its two hands, with the arms straight down.
  - Those games make the light of a side stronger or weaker when a model is drawn larger one way than another (`PoseStack.scale` up to 1.19.3, `GL_RESCALE_NORMAL` up to 1.14.4). The three sizes of each model are chosen so that it comes out at all of the light and no more. What looks down is written upside
    down and drawn upside down again. A game sees it from below then, and lights it as if it looked up.
  - A stand turns by the way it faces, over three ticks. It is told every two ticks where it is three ticks later, so it always has some of its way left. From 26.3 on a server says first whether somebody stands on the ground, and only then how they look (`facing` in `charges.calx`).
- **Up to 1.13.2 a snowball always looks like a snowball.** So an item that lies on the ground flies in its place, as such a one can have any model and is as high. It is told that nobody sees it, or it would have a shadow. Up to 1.9.4 nothing can be without weight,
  so there it is told to go up by as much more as it falls in a tick.
- **The wind blows in the picture**: 32 pictures one after the other, in each of which it is two dots further. The game moves it by 1.92 dots in a tick.
- 32 at a time are shown so for each player. More of them are their stand-ins, and so are those that fly already when the pack comes.
- `tests/harness/scenes/wind-charges-near.json` has them near, from above and below, at night, beside a light, up to 55 blocks away, in water, hit away, hit and missed by who aims beside them, and thrown, beside `wind-charges.json` and `wind-charges-thrown.json`.

## Tridents, spit and ice balls in the air

A trident is an arrow up to 1.12.2, a llama's spit a snowball up to 1.10.2, and an ice ball a snowball up to 1.13.2. An arrow has one of three pictures and a snowball none of its own there. So with the pack [`thrown.calx`](../../engine/thrown.calx) makes each of them one small armor stand nobody sees,
with the model on its head. It keeps the number of the real one, so a trident flies to whoever picks it up.

- **How it flies** is reckoned in the engine, as 26.4.1 does by itself between two words of the server. A game takes a stand to where it is told in three ticks, a third of the way in each. So a stand is told a place three times as far as it goes in the next tick, and is where it belongs in each of them.
- **How it is turned** goes by the head, which is seen at once. The pack has each model tilted in 19 steps of ten degrees with its place at the stand's feet, and the head only turns by the few degrees that are left. If the head did all of it, a trident in the ground would have the light of a place inside it.
- A trident that comes back, with loyalty, does so on the engine's reckoning too. One that is enchanted shines. An ice ball faces the player.
- 64 at a time are shown so for each player. More of them are their stand-ins, and so are those that fly already when the pack comes.
- `tests/harness/scenes/tridents-spit-and-ice-balls.json` has them in the ground, in a wall and in the air.

## An evoker's fangs

Up to 1.10.2 a skull comes out of the ground in their place. With the pack [`fangs.calx`](../../engine/fangs.calx) shows the real ones, on one small armor stand for each: what is in the ground on its head, and a jaw in each hand.

- **They come up and go down** as the newest game reckons it (`EvokerFangsModel.setupAnim`), told as a thrown thing is. The feet of the stand are always above the ground, as it has the light of where those are.
- **The jaws close** by nine models that are tilted more and more. An arm would take them away from where they belong. At the end all of it is there in two smaller sizes, and gone after 20 ticks.
- Nothing is on the stand until the server says that they bite. The sparks eight ticks later come from the engine too.
- `tests/harness/scenes/fangs-of-an-evoker.json` has them from near and in an evoker's row.

## Over an ominous trial spawner

An ominous trial spawner drops arrows, lingering potions, fire charges and wind charges on the players. For three to six seconds before that the item hangs in the air, and 1.20.5's game draws it by itself: it grows for 50 ticks, turns by 40° a tick, is as bright as can be, and small squares
fly into it. From 1.19.4 on displays do that ([notes](../steps/notes/s765_766.md)), without the pack too. [`omens.calx`](../../engine/omens.calx) does it with stands for 1.9 to 1.19.3, with the pack. Without it, the item lies on an unseen stand, as large as any other.

- **The item** is on the head of a small armor stand. No game before 1.19.4 can be told how large it draws that, only the model says it. So the pack has each of the four items in 25 sizes, and the stand gets the next one every other tick. It turns as the stand does, evenly over three ticks.
- **The stand burns**, and so the item is as bright as can be. It has no size, or one would see the flames.
- **Two or three wind charges or fire charges** are drawn as two of them, as in 26.4, with a stand for the second.
- **A square** is worn by a stand that rides a snowball without weight, which any game flies by itself. A stand is told its color as that of the armor it wears, every five ticks from blue to white. It faces the player from where it begins, and lies nearly flat in the model, so that it has all of its light.
  Up to 1.14.4 the graphics card lights a model, by how much larger it is along one axis than along another. A square as narrow as in the other packs was white there, so it is written wide (`squares` in `mobs.js`).
- **Up to 1.13.2** a model goes by how worn a tool is, which leaves far fewer numbers, and the game mixes no color into it. There the item has 13 sizes, each for four ticks. A lingering potion has models in the seven colors a trial spawner
  drops, and one of another color gets the nearest. A square has four sizes, each in five colors. A snowball always shows there, so a square has none: its stand is told every third tick where it is three ticks later, and a game takes it there evenly.
- The item is there up to 16 blocks away and its squares up to 32, as in 26.4. At most 48 squares are in the air for a player. Anything but those four items takes a command or a plugin, and looks as without the pack.
- `tests/harness/scenes/ominous-items.json` has it from near, afar and below, in the dark, and as it comes and goes. `ominous-trial-spawner.json` is a real trial.

## Adding a mob

1. Find its model class in Mojang's jar (`net/minecraft/client/model/`), the method that has its boxes, and the names of its parts. The renderer's class says which pictures it has and how large its shadow is.
2. Add the shape to `SHAPES` in `mobs.js`: the class, the method, and in `bones` only the parts that move. Each is a display for every player who sees the mob. If its
   `setupAnim` calls `applyWalk`, or `apply` for how it hovers, name the class and the field of that animation in `walk`.
3. Add the type to `TYPES` there: what of its data says which look it has, by its name in minecraft-data, whether it can be a baby, and what it is `like` if it does more than walk.
4. What it wears goes into `GEAR`, if its stand-in doesn't draw that by itself. Add its looks to `LOOKS` there: the type, for which values of that, the first protocol that has it, its shadow and its layers. If its renderer has a `scale` of its own, the shape needs `scale` and `lower`.
5. `node tools/textures/build.js`. If `shapes.calx` doesn't know a call the class makes, it says which. For the games up to 1.13.2 it also finds out what the models show of each picture and lays that out by itself, so there is nothing to do for a new picture or shape.
   If `packing.test.js` says that a game has more on its large picture than it may, see [how long a game loads](LEGACY_TEXTURES.md#how-long-a-game-loads).
6. Look at it beside the real one in Mojang's own game: `tests/harness/scenes/mobs-as-themselves.json`, `newer-mobs.json`, `mobs-that-hover.json`, `cold-and-warm-animals.json`, `sulfur-cubes.json`, `what-mobs-wear.json` and `cushions.json`, and on armor stands
   with `mobs-on-armor-stands.json` and `mobs-on-armor-stands-touched.json` ([REAL_CLIENTS](REAL_CLIENTS.md)).
   One with rods, wings, hairs or a skin one sees through: `thin-parts-in-snow.json`, near and at 30 and 60 blocks, bright and in the dark, for up to 1.13.2 with `mipmaps` at 4 and at 0.
   Then play several of a kind together: `older-mobs-by-the-dozen.json`, `older-mobs-in-play.json`, `fish-and-a-warden.json` and, for what they hold, `hands-of-newer-mobs.json`.

A mob Mojang changes in a later version comes out right by itself, as long as its class and parts keep their names.

## What differs from the real mob

- **It doesn't do what only its own model does**: a creaking that strikes, a skeleton that waves. An armadillo is a ball at once, without rolling up. Each looks around and walks, and a golem gets things out of a chest and puts them in
  as the real one does (`acts` in `mobs.js`).
- **What the stand-in's own game does with it is still seen.** Where a sulfur cube lands there are a slime's green drops. Two stand-ins do so all the time, a breeze's blaze that smokes and crackles and a warden's enderman in its purple cloud, so with the pack another mob of about that size is behind the parts
  (`HIDES` in `likeness.calx`). It is seen where the stand-in would be.
- **A sulfur cube that is about to blow up** doesn't flash or swell.
- **A young sulfur cube with a block inside** shows it black up to 1.19.3, seen on 1.12.2, 1.14.4 and 1.18.2. Its stand is so small that its game takes the light for it from below the ground. Only a command makes one: a young cube takes no block from
  a player, a dispenser or the ground (`SulfurCube.canUseSlot`, `SulfurCube.canHoldItem`).
- **A wolf holds its tail as high as one in full health**, doesn't tilt its head for a bone and doesn't shake itself. Its armor has no color and no cracks, and none on the legs, which would be four more parts for a few dots.
  A pale one is the game's own wolf, so its armor isn't seen.
- **What a nautilus or a happy ghast wears has no glint** if it is enchanted, and the ropes of a ghast that holds others on leashes aren't on its harness.
- **A glow squid has no sparks around it** up to 1.16.5. Its own game makes them (`GlowSquid.aiStep`), and these games have no such particle. All squids swim at the usual pace, and one that was dark is bright again at once.
- **A boat of a newer wood doesn't rock** when it is hit or over bubbles, because that is what hides the stand-in.
- **Who sits on a bamboo raft sits a third of a block too low** up to 1.19.2, with their legs in it: these games have only boats, which are as deep as that.
- **Who sits in a boat of a newer wood** loses what is below its rim for two or three ticks when it comes over the border of such a part of the world, up to 1.13.2, and for as long as it stands where one ends right above its floor.
- **A boat before a chest** up to 1.18.2 has who sits in it in its middle, 0.15 blocks behind where they would be.
- **Who is a spectator sees the stand-in** as a ghost inside the real mob, as invisible mobs look to spectators.
- **A name stays when the player hides the screen's displays** with F1. A server isn't told of that key.
- **On armor stands** (1.9 to 1.19.3) a mob has no shadow on the ground, and a cube gets no higher or wider. A pillager and a piglin hold their crossbow up while they load it, and an allay's arms hang down while it holds something.
- **A fox that carries a tool or a block** (1.9 to 1.13.2) has the tool upright before its nose, and the block half as large again. What is flat, such as food or an emerald, lies in its mouth as it should.
- **Who rides a strider sits a third of a block too low up to 1.15.2**, with their legs in it: these games seat them on its stand-in, which is a sheep.

## What it costs

`node bin/mobs-load.js` puts players around a pen in which golems walk about, or another mob with `--mob` (with `--water` for one that dies on land), and shows them those as themselves and as their stand-ins in turn. On GitHub's machines, with 32 golems and 10 players
(2026-12-24):

| Game | Refract's work in a tick for each player | Of that for the looks | Packets a second for each player |
|---|---|---|---|
| 1.19.4 | 0.13 ms | 0.083 ms | 1160 instead of 220 |
| 1.20.1 | 0.12 ms | 0.081 ms | 1110 instead of 180 |
| 1.21.1 | 0.12 ms | 0.087 ms | 1290 instead of 190 |
| 1.21.4 | 0.08 ms | 0.046 ms | 1320 instead of 210 |
| 1.21.8 | 0.07 ms | 0.038 ms | 1160 instead of 210 |

Mobs of more parts, or that never hold still, for the looks alone:

| Near the player | Shown | 1.19.4 | 1.20.1 | 1.21.1 |
|---|---|---|---|---|
| 32 bogged | 21 | 0.069 ms | 0.065 ms | not measured |
| 16 happy ghasts | 12 | 0.092 ms | not measured | 0.081 ms |
| 16 happy ghasts in harnesses (`--wears red_harness`) | 10 | 0.059 ms | not measured | 0.060 ms |
| 32 zombie nautiluses in iron armor | 32 | 0.041 ms | not measured | not measured, 0.005 ms on 1.21.4 |

With `--chests` the golems carry from one side of the pen to the other, and `--before <build>` plays with two builds of Refract in turn.

The aim is less than 0.1 ms for the looks. That is why 32 is the most anyone sees unless the owner sets [`newer_mobs`](../../plugin/README.md#settings) higher, and the nearest come first.

On armor stands, where a player gets half as many as the setting says, with the same 32 golems around and 10 players (run 51617804446, two rounds of 20 seconds each):

| Game | Refract's work in a tick for each player | Of that for the looks of 16 golems | Of 32 (`newer_mobs = 64`) | Packets a second for each player, with 16 |
|---|---|---|---|---|
| 1.12.2 | 0.16 ms | 0.086 ms | 0.130 ms | 1200 instead of 230 |
| 1.16.5 | 0.15 ms | 0.081 ms | 0.132 ms | 1060 instead of 210 |
| 1.19.3 | 0.15 ms | 0.091 ms | 0.133 ms | 1100 instead of 190 |

With 32 pillagers around, of which each player sees 16 with their crossbows (run 51663285854), the looks take 0.035 ms on 1.9.4 and 0.066 ms on 1.12.2. With 32 bees (run 51666726047) they take 0.032 ms, 0.051 ms, and 0.041 ms on 1.13.2.
With ten boats of poplar that are all rowed at once (`--mob poplar_boat --rows`, run 52260854064, two rounds of 30 seconds) they take 0.018 ms on 1.12.2 and 1.16.5, 0.028 ms on 1.19.2 and 0.026 ms on 1.21.1.
With 32 wind charges in the air at once, all of them shown (`--mob wind_charge --later`, run 52464153257, two rounds), they take 0.09 ms on 1.14.4, 1.16.5 and 1.18.2 and 0.07 ms on 1.19.3, where a charge is a few stands. As displays they take 0.1 ms on 1.19.4 and 1.20.1.
With 32 items of ominous spawners in the air at once, each with its squares (`--mob ominous_item_spawner`, run 52458447125, two rounds of 30 seconds), they take 0.17 ms on 1.14.4, 0.165 ms on 1.16.5, 0.145 ms on 1.18.2 and 0.13 ms on 1.19.3, so 0.005 ms for each. A trial has one at a time.
With 32 happy ghasts (run 52233656710, two rounds of 30 seconds), of which six have room because they never hold still, they take 0.062 ms on 1.9.4, 0.080 ms on 1.12.2, 0.074 ms on 1.16.5 and 0.076 ms on 1.18.2, with 1540 to 2120 packets a second instead of 440 to 650.

So 16 is below the aim, and 32 isn't. The frames say the same. Mojang's own games on GitHub's machines, which have no graphics card, with golems that turn in sight of the player (`tests/harness/scenes/mobs-on-armor-stands-cost.json`), in frames a second. In
brackets those with the stand-ins:

| Game | 0 | 8 | 16 | 32 |
|---|---|---|---|---|
| 1.9.4 | 36 (41) | 31 (42) | 27 (41) | 23 (39) |
| 1.12.2 | 56 (67) | 48 (63) | 42 (63) | 35 (57) |
| 1.16.5 | not measured | 41 (44) | 39 (43) | 33 (42) |
| 1.19.3 | 16 (16) | 15 (17) | 13 (16) | 13 (16) |

So 16 is what a player gets unless the owner says otherwise.
