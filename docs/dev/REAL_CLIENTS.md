# Real clients in CI

Use `real-client` to see what a player sees. The workflow starts Mojang's own game on a hidden display,
joins a temporary Calcite server with Refract and plays a scenario or scene. You get the log and screenshots.

This workflow runs separately from `ci`. A failure does not block a merge.
The [checks before a release](#all-52-before-a-release) include all 52 versions.

## Ask for a run

From any machine with `gh`, on a branch or on `main`:

```sh
gh workflow run real-client.yml -f versions=1.8.9,1.16.5                      # join, then the survival actions
gh workflow run real-client.yml -f versions=1.8.9 -f ref=steps/my-branch      # with the plugin built from that branch
gh workflow run real-client.yml -f versions=eras -f scenario=tour -f control=false      # a whole visit, on one version of each kind
gh workflow run real-client.yml -f versions=1.8.9 -f control=false -f scene='{"blocks":["leaf_litter","dead_bush"]}'
gh run list -w real-client -L 3
gh run download <run id> -D out        # one folder per version
```

| Input | What it is |
|---|---|
| `versions` | Game versions, separated by commas. `eras` for twelve, one of each kind of client, `all` for the newest of each protocol, 52, `reached` for those [a branch can have changed](#only-what-a-change-reaches), or `none`. |
| `at_once` | How many machines play at the same time. Unless you say otherwise it is ten, or four while other runs wait for a machine, as `ci` needs the same ones. |
| `per_machine` | `2` lets two versions share a machine, an old and a new one, each with a server and a hidden display of its own. The nightly run and the round before a release do so, because it is quicker for many versions ([CI](CI.md#the-round-before-a-release)). To look at how fast Refract is, leave it at 1. |
| `budget` | With `tour`: a call of Refract that takes more milliseconds than this is a fault. Each report has the slowest call anyway (`profile`). |
| `ref` | The branch, tag or commit to build Refract from. Empty means the branch the workflow runs on. |
| `scenario` | `join`, `survival` or both, `tour` ([below](#the-tour)), `online-chat` or `online-chat-any` ([below](#on-a-server-in-online-mode)), `velocity` ([below](#between-two-servers-behind-velocity)), `restart` ([below](#through-a-restart)), `waits` ([below](#how-long-a-player-waits-for-the-packs)), or the path of a scene file on the workflow's branch, such as `tests/harness/scenes/textures.json`. |
| `against`, `others` | For `waits`: the number of another run of this workflow, whose build is played too, and how many bots come in with the player. For a scene with the step `update`, `against` is the run with the older build. |
| `scene` | A scene as JSON, played instead of the scenario. |
| `together` | `true` to have all of `versions`, two to five, on one server and one machine, in place of the scenario ([below](#several-at-once)). |
| `settings` | Refract's `config.toml`, with `\n` between lines. Empty means debug mode with the packet trace, and without `pack` also `newer_textures = false`, since nobody would answer the game's question then. In debug mode a chunk goes through the steps one by one, and without it in one piece, as on a server somebody plays on: `newer_textures_1_8 = true` with `pack=yes`, or `newer_textures = false` without, plays a scene that way. |
| `latency` | How many milliseconds late each way is. Real players are not on the server's own machine, and some faults only show then. `100/10`: and the way to the game carries 10 Mbit/s, so that what comes behind many chunks waits for them. All of a player's connections share that line, as the one a pack comes over. |
| `pack` | What the player does about resource packs. The run waits until Refract has made its packs, but not with `early`: there the client joins while they are made, waits for its pack, and says yes. With `late` that takes half a minute, so the client is let in without, and says yes in the world, at the step `question` of a scene such as `late-pack.json`. `yes` and `no` answer the game's question. `broken` says yes, and the download then fails with a 404, both times that Refract offers the pack. With `once` the first download breaks off after 100 kB, and the second comes whole. Behind a slash after `yes`, `sounds`, `own` or `own-sounds` stand the packs of Refract's whose download breaks off, each as often as it does: `sounds/sounds` is the one with the newer sounds, once, and `own-sounds/textures+sounds+sounds` the textures once and that one twice. The scene `sounds-that-break-off.json` shows and plays what the player has then. `own` gives the server a pack of its own, with pink diamonds, and says yes to it after 35 seconds, longer than a game stays that hears nothing. `plugin` puts the same files into the test plugin `pack`, which the scene has to ask for with `"beside": ["pack"]`, so that Calcite makes a pack of them and offers it in the world. The check fails when the game asks more or fewer times than it should, or doesn't fetch what it should, so on a version without a pack it checks that nothing is asked, and with `own` from 1.20.3 on that it fetches Refract's too, without a question of its own. There is a picture of each question. `sounds` says yes on a server where a bot of the same version has been before, so the pack with the newer sounds is there too, and `own-sounds` is that on a server that has a pack of its own; in all the others `newer_sounds` is off. `own-early` and `own-late` are `early` and `late` on a server that has a pack of its own: the game says yes to that one, and from 1.20.3 on gets Refract's beneath it later, without a question. `own-once` is `once` on such a server: from 1.20.3 on Refract's comes once more, beneath the server's own, which isn't fetched again, and up to 1.20.2 the game gets the server's alone. With `own-dead` the server's own pack isn't where the server says it is, and the newer sounds are there. With `own-first` the client is the first of its version to come to such a server, so up to 1.20.2 it gets the server's pack alone and in the world the one of both. With these three a game older than 1.20 joins by its menu: one that is told its server at start forgets the yes and asks again. With the scene `all-sounds.json` the game's own log then says which of the 2,049 sounds it plays right. The pack for 1.8 is turned on for this, unless you give `settings` of your own: those then need `newer_textures_1_8 = true`. `asked` and `by-hand` are for scenes about the message on 1.8, with the settings as they come: with `asked` the folder isn't there until the step `question`, and with `by-hand` the game starts with the pack already among its own. |
| `control` | Also run the client on Mojang's own server of its version. Turn it off to save two minutes when you only want pictures. |
| `file_run` | The number of a run of `release-file.yml`: play the very file it made instead of building one. For a release ([BUILDING](BUILDING.md#a-release)). |
| `calcite` | A public release of Calcite to play on, such as `v1.0.2`, or `stable` for the newest that isn't a nightly, as a server owner has it. Or a commit that is in no release, as `<owner>/calcite@<commit>`, which is built once and then in the cache. Empty means the commit in `plugin/get-sdk.sh`. |
| `sheets` | `true` to get the artifact `sheets` too: the picture of the same name from every version beside each other, oldest first, on sheets of two names, with `index.txt` that says which is where. It is the quickest way to look at a scene on many versions. Put 26.4.1 among them, to see what it should look like. `tests/harness/bin/side-by-side.js` makes them. |
| `bots` | A program of `tests/harness/bin` to run on Linux on the same server and plugin, with its options, such as `textures.js --restarts 1.16.5`. It needs `--log-dir` and `--out`, which the job gives it, and its report and logs are the artifact `bots-1`. With a semicolon between them, as in `online.js; refract-e2e.js --at-once 4`, each has a machine of its own, `at_once` at the same time, and an artifact with its number. [`bots.js`](TESTING.md#a-round-of-bots) fills this in and reads the answer. For what only Linux shows, and for when your own machine is busy. With `versions=none` nothing else runs. Its folder is uploaded for everybody to see, so only the reports in it are: `.log`, `.txt`, `.md`, `.json` and `.png`. A world, or a recording of what a server sent, never is |

### Only what a change reaches

Set `versions=reached` to run only the versions that could be affected by the difference between your branch and `main`.

```sh
gh workflow run real-client.yml -f versions=reached -f scenario=tour -f control=false -f ref=steps/my-branch
node tests/harness/bin/reach.js --print versions      # which ones that would be
```

For example, `engine/steps/s107_108` serves 1.9 and older versions. If a newer step imports that code, the script includes its versions too.
The script follows imports and [selects tests and sweeps](TESTING.md#what-a-change-reaches) using the same information.

- Files the plugin uses directly, generated tables, pack data and changes the script cannot classify select every version.
- Documentation and test changes select no game versions.

Most branches still reach every version. Of five open branches on 22 December, four reached all 52 versions and one reached 40.
All 52 run on `main` every night (`nightly.yml`) and before a release.

## The tour

`tour` is the visit every version has to manage, on a server as its owner has it: Calcite has run once by itself,
then `refract.calcite` was put in `plugins/` and it was started again. No setting is changed. Only the port, offline mode and
the world's seed are the harness's, and the world is an ordinary one. It takes no `settings` and no `pack`.

The player says yes to the pack where the game asks, looks around, walks, chats, runs `/give` as an operator, breaks a pale oak log,
sulfur and leaf litter with newer tools, places three newer blocks, empties a chest, crafts sticks from pale oak planks, opens every other kind of window, hits a
cow, dies and comes back, goes through a portal, leaves by the game's menu, joins again from the server list, and plays on.

The windows are the 22 in `WINDOWS` of `lib/real-client/tour.js`, from a furnace that is burning to a llama with a chest. A new kind of window goes there too. The game has to open each of them and still be there: from 1.21.2 on a game leaves the server
when it gets a number its window has no place for, and up to 26.2 a brewing stand did that, unseen, because the bots took any number. There is a picture of each, but only one that didn't open is on the sheets of pictures.

It waits for the thing itself wherever something shows it: the server's answer, the game's own log, which tells an operator what the console has done (`t.tell`), or the picture. The right edge of the
hotbar is the same in every version, so a picture that has it as it is has no window, menu or loading screen over the game (`t.seesGame`, `t.seesWindow`). A fixed wait is left only before a picture for a person to look at. Use these in a new scene too.

The server is asked what came of each part. The run also fails when the connection is lost, when Refract reports a packet it couldn't translate, and on any error
in the client's log but those a client without an account always has (`ITS_OWN` in `lib/real-client/logs.js`), and what the game's sound engine says by itself as the player changes worlds.
That is `Stop: Invalid name parameter.`, and up to 1.13.2 `Error in class 'Source'` with `Channel null in method 'stop'`: word for word, from the sound engine's own thread, within five seconds of a change of world, and only on the versions
that have said it on Mojang's own server without Refract (`SOUND_ENGINE` in the same file has them, with the runs). There it came 34 times in 8,600 changes. 1.21.6 may say it within two seconds of going to a server as well: with a pack it did so 6 times in 162 joins
of Mojang's own server without Refract, and as often with Refract (run 52370836379). Each report counts these lines on every version, and the run's table says how often they came in all visits
together, so that one can see if it becomes more. On any other version the line is an error. When it is all that was wrong, the report says on how many versions it was seen without Refract, and the visit is played once more: the second one counts, and
the first is beside it in `refract-first`.
Up to 1.10.2 a game that draws a frame between the two packets a dropped item comes in says `Item entity <id> has no item?!`, and shows a block of stone for that frame. It does so on Mojang's own server too, for one item in 2,000
to 30,000 that come into sight (`LATE_ITEM` in the same file has the versions and the runs). So the line is let through on those versions when it is no more than one frame of an item, and no more than two items of a visit.
One frame is four lines at most: two as the item is drawn, and one for each tick, of which a slow frame has two. The report counts them. An item that waits longer, or never hears what it is, turns the visit red.
What this can't see: a fault of ours that keeps one or two items waiting for a frame, or for two quick ones.
A [scene](#scenes) is held to the game's log too, but for all the sound engine says, as a scene can play more sounds than it has room for, and for the
letters 1.16 can't draw while it loads its packs.
A visit says what went wrong, not why: with nothing set up there is no trace. Play the same part as a scene with the usual settings for that.

#### What the pictures are compared with

Blocks and items look the same in every visit of a version, to the pixel. So 22 places in nine of the pictures are compared with what somebody has seen there before and found right: the blocks that are
broken and placed, and the items in the hotbar, the chest and the crafting table. `tests/harness/looks.json` has them, nine colors a place, each the mean of a ninth of it. That is far too coarse to
see a texture in. The ground there is two blocks thick, as on a thin floor [some blocks are dark at the foot](LEGACY_TEXTURES.md#how-it-works) up to 1.13.2 (scene `lit-to-the-foot.json`). The check fails when one of the nine is more than 7 of 255 away from what it was. Two visits of the same version were 5 apart at most in three runs of all 52, a copper axe and a copper pickaxe are 26 apart, and a block that wasn't placed more than 50.
A picture that doesn't fit is taken again for eight seconds, because a game on a busy machine draws late. Where nothing is recorded yet, it is taken until two in a row are alike. `lateMs` in the notes says how long the last one took. The tour sets the clock to noon at its start and again after joining again, so that a slow machine does not take the last one at dusk.

**The rest a person has to look at**, because it moves or is never the same twice: mobs, the world, the Nether, the sky, chat, menus, and what the player holds. `summary.md` names those pictures, and `sheet-1.png` and `sheet-2.png`
in `shots/` hold them, nine on each.

When a look changes on purpose, or for a new version, look at the pictures in `shots/` and record them. Versions of which another part failed are left as they are:

```sh
gh run download <id> -D out
node tests/harness/bin/looks.js out/client-*/*/refract/report.json
```

That records all of a visit. Compare it with an earlier good one first: where nothing changed, two visits can lie on either side of what is recorded, because of crumbs that fly by among other things. The top of a log on 1.9.4 was 5 off both ways, so 10 apart (runs 52374057700 and 52406822256). Keep the old color in such a place, or the next visit is red by chance.

### All 52 before a release

`release-file.yml` plays them all with the file it builds, on the public Calcite named there ([BUILDING](BUILDING.md#a-release)). To play them again, or without the rest:

```sh
gh workflow run real-client.yml -f versions=all -f scenario=tour -f control=false -f at_once=26 -f per_machine=2 -f file_run=<its run id> -f calcite=stable
gh workflow run real-client.yml -f versions=all -f scenario=tour -f control=false -f at_once=26 -f per_machine=2 -f ref=$(git rev-parse origin/main)      # built from main
```

- **A visit takes about a minute and three quarters** with a machine to itself, nearly three minutes on a slow one (runs 51194176035 and 51195473263). GitHub gives the account 40 machines, and `ci` needs some of them, so ask before you use 26. When others work, use `at_once=8`: that takes about 13 minutes.
  Calcite comes [from the cache](CI.md#caches). Only a branch that moves the commit in `plugin/get-sdk.sh` builds it itself, once, in about five minutes.
- **Read the table** on each run's page (`gh run view <id>`). Green means that every part of the visit was done, the connection held, no packet
  was lost and the client logged no error.
- **Look at the sheets.** One line downloads a run: `gh run download <id> -D out`. The pictures are `out/client-<version>/<version>/refract/shots/sheet-*.png`. What to look for: nothing purple and black,
  no hole in the world, the cow and the golem's stand-in, the inventory, and the world and the hotbar still there after death, the portal and the second join.
- **A red one**: its `summary.md` says which part, and `client.log` and `server.log` lie beside it. Play that version once more before you call it a fault, with `-f versions=<version>`.
  If it says the client never started or a download failed, it says nothing about Refract. A lost connection is a reason to hold the release back.
- **Record it**: `node tests/harness/bin/compatibility.js out/client-*/*/refract/report.json` writes it into `docs/compatibility.json`, passed and failed, for the column "Mojang's own game" of [COMPATIBILITY](../COMPATIBILITY.md).
  Record a version when its sheets have been read.

The pack for 1.8 isn't in the visit, since a server offers it to nobody there by itself. `tests/harness/scenes/asked-on-1.8.json` with `pack=asked` plays that.

## Several at once

What Refract keeps for a player must stay that player's, also when it begins for several of them in the same moment. This plays that
with Mojang's own clients, each another version, on one server:

```sh
gh workflow run real-client.yml -f versions=1.8.9,1.16.5,1.21.1,26.3 -f control=false -f together=true
```

They start one after the other, as a start takes the machine all it has. Then they stand in a ring, each says something that all of them
have to hear, and each puts down wool of a color of its own, which the server has to have in the right place. They leave by the
game's menu, wait for each other at the server list, and click on the server at the same time. That and the ring come three times over.
`joinedMs` in the notes says how long after that moment the server let each of them in. The pictures show every player's view of the others,
with their names in the list, and of everybody's wool.

After the first ring the server gives them teams and scores: a color and a word before and after each name, a number under it, hearts in the
player list, and a sidebar that only the first one's team may see. The pictures of the first ring are without, those after it with, and in the last three
each player has got it all with the join. Seen so on 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.18.2, 1.20.1, 1.21.1 and 26.4.1 (runs 51211349105 and 51211353476).

It is a check of right and wrong. Four games drawn by one processor say nothing about how fast anything is. The artifact is `together`, with a
folder for each version and the server's log, and `--settings` can turn the trace on. Every night 1.8.9, 1.12.2, 1.16.5, 1.20.1 and 26.4.1 play it on one machine beside the tours (`nightly.yml`).

### Seen by each other

`-f together=true -f scenario=each-other` has them do what players do in each other's sight: they sneak, eat, hold up a shield, draw a bow, ride, sleep, dig, swim, glide and die. Every
other one of them does it while the rest take pictures, then they change places. So each picture shows two or three players from other versions, and with `sheets` those of all who looked stand
beside each other. It checks nothing but that everybody is still there: somebody has to look.

```sh
gh workflow run real-client.yml -f versions=1.8.9,1.12.2,1.13.2,1.16.5,26.4.1 -f control=false -f together=true -f scenario=each-other -f sheets=true
```

With `-f pack=yes` all of them say yes to the pack, here and in pairs, and otherwise there is none. It takes no other answer.

### In pairs

`-f together=true -f scenario=pairs` has two and two of them, in the order of `versions`, hit and shoot each other, hold up a shield, throw something over, put something in a chest both look into,
write a sign and a book the other one reads, die, put something on a shelf the other takes it from, sit in a boat whose chest the other opens, and row in one boat, all of newer woods. Then they change roles. Here the server is asked what came of it: whether the arrow hurt, and whether the spear is
with the other one and no longer with the first. Put an old and a new version beside each other:

```sh
gh workflow run real-client.yml -f versions=1.8.9,26.4.1,1.12.2,1.16.5 -f control=false -f together=true -f scenario=pairs -f sheets=true
```

### The same scene

`-f together=true` with one scene file has them all play that scene, 0.75 blocks from each other and each step at the same time. It shows whether what Refract keeps for one player gets in the way of another who looks
at the same thing with another game. The console does each command once, but for those with `{player}`. Such a scene has only commands, steps and shots.

```sh
gh workflow run real-client.yml -f versions=1.19.4,1.20.4,1.21.1,26.4.1 -f control=false -f together=true -f pack=yes -f scenario=tests/harness/scenes/wind-charges.json -f sheets=true
```

## On a server in online mode

`online-chat` plays on a server with `online-mode=true` and the settings Calcite comes with, so that it takes only signed chat. `online-chat-any` is the same with
`enforce-secure-profile=false`. The player writes a message, `/me` and `/help`, and joins again. Up to 1.19.2 the server has to refuse the first two while it
wants them signed, and its log has to say once what the owner can set. In every other case the message has to come through, signed from 1.19.3 on.

`online-chat-older` takes only signed chat too, but has `unsigned-chat-for-older-versions=true`, which 1.0.2 and older don't know. Every message has to come through
there. The player also meets one on 1.16.5, and the game has to show what that one says, does with `/me` and whispers, and the other way round.

```sh
gh workflow run real-client.yml -f versions=1.16.5,1.19.2,1.21.1 -f control=false -f scenario=online-chat
```

There is no account in it. A login service of our own (`lib/real-client/account.js`) knows one made-up player, lets them join and certifies their chat key, as Mojang's
does for an account. The game and the server are started with its address, which both have a setting for. In games before 1.16 Mojang's address can't be
changed, and 26.1 and newer ignore the setting, so it goes from 1.16.5 to 1.21.11. 1.19.3 and 1.19.4 are left out: they check every chat key with Mojang's own key, which is in their files, and leave when the
key is one of ours. It says nothing about a real account.

## Between two servers behind Velocity

```sh
gh workflow run real-client.yml -f versions=1.13.2,1.20.2,26.3 -f control=false -f scenario=velocity
```

Two servers, each with Refract and `plugin-resource-pack-url`, stand behind one [Velocity](TESTING.md#behind-velocity). The player says yes to the pack, looks at three newer blocks and holds a newer item, walks and says something.
Then `/server second`, where the ground is sand and the pocket is empty, and the same again there. Then back to the first, where their things have to be, and 35 seconds more, longer than a game stays that hears nothing.
Both servers' logs are judged, and beside the pictures you get `server-second.log` and `server-velocity.log`. It goes from 1.13 on, since Velocity refuses anything older.

From 1.16.5 to 1.21.11 Velocity is in online mode, with the made-up player and the login service of the section above. From 1.19 to 1.19.4 that player gets no chat key, because Velocity (1.19 to 1.19.2) or the game (1.19.3
and 1.19.4) refuses one that Mojang hasn't signed. The other games can't be told of the service, so there Velocity is in offline mode.

## Through a restart

```sh
gh workflow run real-client.yml -f versions=eras -f control=false -f scenario=restart -f pack=yes
```

The player looks at three newer blocks, holds a newer item, walks and says something. Then the server restarts under them, on Linux in place, and they do it all again. Then once more, and 35 seconds of standing about. Nobody gives them the
item a second time. [Bots](TESTING.md#through-a-restart) do the same on all versions at once.

On 24 December 2026, on Calcite's `nightly-2026-12-24` (run 51556563431), all twelve passed every check, and the pictures show the same blocks and the same item before and after both restarts. Look at them too, since no check sees
what a block looks like. The world was back 0.7 to 3.9 seconds after the command.

That takes [a game that keeps its pack](ARCHITECTURE.md#the-plugin). In a run a few hours before (51212114022) each was offered it once more after a restart and loaded everything again, for 14 to 33 seconds up to
1.18.2 on these machines, which draw without a graphics card and run two games at once. 1.18.2 answered after 32 seconds, and as Refract waits for 30 it lost its newer textures. 1.15.2 got only 1.1 blocks far
in the time the others walk 5.

## Through an update

```sh
gh workflow run real-client.yml -f ref=v0.4.0 -f versions=1.20.4 -f control=false     # gives a run with the older build
gh workflow run real-client.yml -f versions=1.20.4,1.21.4,1.12.2 -f control=false -f scenario=tests/harness/scenes/update-from-older.json -f pack=sounds -f against=<that run>
```

`against=release` takes the file of the newest release. The nightly plays that on 1.12.2, 1.16.5, 1.20.1, 1.20.4 and 1.21.4, and with `pack=own-sounds` on 1.16.5 and 1.20.4.

The server begins with the older Refract, and the player sees newer blocks, boats and mobs. Then the owner puts this build in its place and restarts it with the player still there. They have to get the newer textures without an
error, look at the same things again, and join once more. Up to 1.13.2 they have to keep the pack they have until they join again, and the run fails if the game loads anything before that. When this build has the same textures as the older one, as 0.5.1 has with 0.5.0, that holds for every version: the game must fetch and load nothing again. What the older one did wrong before that is in the report under `older` and doesn't count. With `pack=own` the server has a pack of its own too.
`update-from-older-discs.json` does the same with a jukebox on 1.20.4 and 1.21.4, where the largest discs come after the player has joined again.
To see an owner go back, build with `ref=v0.4.0` and give the newer run as `against`. Up to 1.13.2 that is red, as 0.4.0 does offer its pack in the world. A restart in place hands on all that a plugin keeps in memory and the packs it serves, so a
stop and a start don't show what this does ([what a restart in place hands on](ARCHITECTURE.md#what-a-restart-in-place-hands-on)).

## Scenes

The `evening-` scenes play what a player does on a first evening, and [EVENINGS](EVENINGS.md) has what was wrong in them.

A scene is a JSON object. Every part is optional, and they are played in this order:

| Key | What it does |
|---|---|
| `world` | `natural` for a world the game makes itself, the same one each time, in place of the flat one. `tests/harness/scenes/natural.json` looks at the newer blocks of nine places in it, such as a lush cave, a cherry grove and a pale garden. Positions in `steps` and `shots` mean little there: use `tp` in a command. |
| `beside` | Test plugins on the server beside Refract, by their folder in `tests/harness/plugins`: `["song"]` has `/own-song` for the player to say, which puts a disc whose song is written out in the stack in the middle of the inventory's first row. The game's commands can't make one. `["header"]` has `/own-header`, which puts plain words over and under the player list (`tests/harness/scenes/plain-words.json`). `["shown"]` has `/see <what>`, for what plugins show one player through Calcite: `holograms`, `people`, `displays`, `sidebar`, `scores`, `team`, `players`, `bars`, `blocks`, `border`, `question` and `camera`; `/see less` changes them and `/see nothing` takes them away (`shown-by-plugins.json`). `["plain"]` has `/plain <x> <y> <z> <tall> <flags> <block>`, which sets a column of one block from the bottom up as a plugin does that names a block and no values. The game's own commands look at the blocks around first (`plain-chorus.json`). `["halls"]` has `/halls`, which makes a world with a height and a biome of the plugin's own (`a-plugins-own-world.json`). The run builds them. On your own machine `bash tests/harness/plugins/build.sh song` puts it beside `refract.calcite`. `<id>@<version>:<SHA-256>` is [a plugin of somebody else's](TESTING.md#beside-plugins-of-others), which only a run on GitHub plays. |
| `files` | Texts for the server's folder before it starts, by where they go: `{"plugins/<id>/config.toml": "enabled = true\n"}`. For the settings of a plugin in `beside`. |
| `data_packs` | Our own data packs in the server's world, from `tests/harness/lib/data-pack.js`: `["air"]` has biomes with one particle each, such as `air:freezing`, for `fillbiome` to put down. `["lunge"]` lets an enchanting table offer nothing but Lunge. |
| `own` | With `pack` set to `own` or `plugin`: `{"items": ["saddle"], "blocks": ["tnt"]}` has that pack change these as well. They look like its pink diamond. With `"sounds": ["block.deepslate.step"]` the pack brings the newest game's recording of each as a sound of its own, `own:block.deepslate.step`. With `"pictures": 480` it has so many of 512 by 512 dots, which take a game long to load. 1.8 has room for 512 of them. |
| `slow` | With `pack`, up to 1.12.2: `true` for a computer that needs long to load a server's pack. The game has one processor, and another program wants that too for as long as it loads. The run fails if that took less than 30 seconds (`a-pack-that-loads-long.json`). |
| `operator` | `true` for a player who is an operator from before they join. |
| `menu` | With `pack`: `true` for a game older than 1.20 that joins by its menu, as a player does, and so doesn't ask again when another pack comes in the world. |
| `protected` | How many blocks around the world's spawn only operators may change, `spawn-protection` in `server.properties`. It holds as soon as the server has an operator, such as after the command `op Somebody`, and until the last is gone. |
| `subtitles` | `true` to have the client write the sounds it plays in the corner, as its own setting does (1.9 and newer). That is how to see on a picture what a player hears. `sounds` below reads it from the game's own log. |
| `view` | How many chunks far the server and the game show the world, which is 4 unless you say otherwise. Most servers run 10. |
| `fast_graphics` | `true` starts the game with its graphics set to fast (`fancyGraphics` in its options, and `graphicsMode` from 1.16 on). Up to 1.12.2 leaves are whole blocks to it then, and what is behind them isn't drawn. |
| `max_fps` | How many pictures a second the game may draw, which is 30 unless you say otherwise. `260` lifts the limit, to read on the debug screen what something costs it. |
| `mipmaps` | How many smaller copies the game makes of each picture for what is far away, 0 to 4. It is the game's own setting, and 4 unless you say otherwise. |
| `players_own` | With `pack`: `true` for a player who has a pack of their own turned on, with a diamond of 8 by 8 dots and stone, dirt and sand of 128 by 128, all of one color. Every other picture lies elsewhere on the game's large picture then. |
| `players` | `true` for a scene with the skins of real players: the game gets Mojang's public keys to check them with, as from 1.20 on it shows no skin it can't check. It asks nobody else, as always. |
| `errors` | Parts of errors the game is to log in this scene, such as the address of a file it can't download. They count as no fault, and the check of its log fails if one of them isn't there. |
| `commands` | Server commands, in 26.4.1's syntax and without the slash. `{player}` is the player's name. |
| `gallery` | Versions, such as `["1.16.5", "1.21.1"]`: every block the pack for that version shows, 63 a picture, and then the real blocks that lent them a state. A game that is in the list shows its own pack's only, and any other shows them all, so with 26.4.1 beside them in `versions` you see what they should look like. `bin/compare-gallery.js` compares the two. |
| `pages` | `"coats"` to have of `gallery` only the blocks with [displays over a stand-in](LEGACY_TEXTURES.md#displays-over-a-stand-in). |
| `clicks` | Versions, as for `gallery`: every block the pack shows that isn't a whole one, up to four places of it on each kind of block it goes as. The player points at the middle of what the newest game has there and clicks once in creative mode, which breaks whatever the game takes that to be. Only that block may be gone after it, and none of the stone around it: a block falls too when the stone it hangs on is dug. The check names each block a click went past. With 26.4.1 beside them in `versions` you see that the test itself points right. |
| `entities` | `"all"` for every entity of the newest game, some 40 pictures: mobs from small to large, then boats and minecarts, then the rest. `"babies"` for every mob that has young ones. Or an entity, with data if you like: `"salmon{type:\"small\"}"`. What was asked for one by one shares its pictures. The names stand in `report.json`, from left to right, and the check fails if the server has one of them no longer. An entity the client's game lacks is seen as its stand-in, so put 26.4.1 beside the others in `versions`. `tests/harness/scenes/entities.json` asks for `all` and `babies`. `entity-looks.json` beside it has 64 colours, breeds, poses and things worn, and then a blow to a cow. |
| `blocks` | Block names, with states if you like (`oak_log[axis=x]`). Seven a picture, in a row on `on` (default `grass_block`). |
| `items` | Items, with components if you like. Put in a chest that the player opens, 27 a picture. `"newer"` stands for every item that version lacks, and `"newer 1.14.4"` for every item 1.14.4 lacks, which is how to see on the newest game what they should look like. With `"names": true` there is also a picture of each item's tooltip. |
| `sounds` | `"all"` for every sound of the newest game, or a list of them. The server plays each to the player, and the game's own log says which recording it played (its sound engine can write that, and such a scene turns it on). `report.json` has the recording for each sound and whether it's the one the newest game plays (`right`), the game's `own` of the same sound, `another`, or `nothing`. A recording counts as the same by its name or its bytes; `own` is one that Mojang has made anew and named otherwise since. The check fails if [SOUNDS.md](../SOUNDS.md)'s table has a sound as right and the game played another or nothing. The summary has the four numbers and the first forty that are neither right nor its own. |
| `steps` | Actions, below. |
| `shots` | `{ "name", "from", "look" }`: stand at `from`, look at the point `look`, take a picture. |

Positions in `steps` and `shots` are relative to the middle of the scene: x is east, z is south,
y 0 is the height of the player's feet on the grass. Commands take the server's coordinates,
where that is `0 -60 0`. The world is flat unless the scene says otherwise, and the player is in survival mode.

| Step | Does |
|---|---|
| `{"command": "summon cow 3 -60 3"}` | Types a server command. |
| `{"stand": [0.5, 0, 0.5], "look": [2.5, 0.5, 0.5]}` | Puts the player there, looking at that point. The first and last number of `stand` need a fraction: the game's `/tp` puts a whole number in the middle of the block, and then the player looks past what you mean. |
| `{"left": 3000}`, `{"right": 80}`, `{"middle": 80}` | Holds a mouse button for so many milliseconds. `"held": "shift"` holds a key meanwhile. With `"shot": "name"` there is a picture just before the button is let go. |
| `{"press": "left"}`, `{"release": "left"}` | Holds the left, middle or right mouse button, or a key, while the next steps run, and lets go of it. |
| `{"key": "e"}`, `{"hold": "w", "ms": 800}` | Presses or holds a key, by its X name (`Escape`, `F5`, `space`). |
| `{"turn": [90, 0], "ms": 800}` | Turns the player with the mouse, so many degrees to the right and down, in that time. `stand` and the command `rotate` have the server do it, which a game answers with a move of its own. |
| `{"click": "chest", "slot": {"chest": 0}}` | Clicks a slot of the open window: `chest`, `inventory` or `creative`, and `chest`, `main` or `hotbar` with a number from 0. `creative` is the tab with the player's own things, which `{"point": [83, 84]}` opens. `"rows"` is how many rows the chest has, if not 3; a hopper is one of 1 row whose first slot is number 2. A `crafting` table has a `grid` from 0 to 8 and a `result` too. `"held"` holds a key here too, and `"button": 3` is the right one. `"times": 2` is a double click. |
| `{"quick": "chest", "slots": [{"chest": 0}, {"chest": 9}], "gap": 150, "shot": "sorting"}` | Left clicks one slot after another, `gap` ms apart, without waiting for the server. A slot can have `"button": 3` for the right one, or `"fills": true` for the one that puts something into a bundle in that version. With `shot` it takes a picture before each next click. |
| `{"drag": "inventory", "slots": [{"main": 0}, {"main": 1}]}` | Holds the button while the pointer goes over the slots, which spreads what it carries. |
| `{"point": [-73, -40]}` | Clicks so many interface pixels right of and below the middle of the screen, for what is not a slot. |
| `{"say": "hello"}` | Says it in chat. |
| `{"type": "Dear diary"}` | Types it into the screen that is open, such as a book or a sign. |
| `{"chat": "[No thanks]"}` | Clicks on that text in the chat, with a picture before and after. The chat has to be open: `{"key": "t"}`. |
| `{"question": 1}` | Makes the folder 1.8 needs, says yes to the game's question about a pack and waits until the pack is loaded. |
| `{"other": {"stand": [0.5, 0, 4.5], "look": [0.5, 1.6, 0.5], "item": "iron_spear"}}` | A second player, a bot that plays the newest version, stands there, looks at that point and has that in the main hand. For what one player sees of another. `{"other": "press"}` and `{"other": "release"}` hold and let go of its use button, and `{"other": "press other hand"}` holds it for what is in the other hand. `{"other": "sneak"}` has them sneak until `{"other": "stand up"}`. `{"other": {"rows": [0.5, -60.4, 6.5], "yaw": [0, 180], "ms": 3000}}` has them row the boat they sit in from that place of the server's on, while its way turns from the one angle to the other. The next steps run meanwhile. `{"other": {"says": "/claim"}}` has them say a command. |
| `{"rejoin": 12}` | Leaves by the game's menu and joins again from the server list, so many times. |
| `{"return": 3}` | After the game has thrown the player out: back to the server list and in again, at most so many times. The notes of the check say how each try ended. It fails if the player never gets in, or was not thrown out. For finding out what a fault does to a player. |
| `{"wait": 1000}`, `{"shot": "name"}` | Waits; takes a picture. |
| `{"shines": {"item": "#dcd4a5", "picture": "#e2b6b0"}}`, `{"shone": {"dots": 0, "patches": 0}}` | From the first on, the notes of each `shot` say how many dots have the color of `item` and not that of `picture`, whatever light they are in, and how much of a square of 24 by 24 dots they fill where they are closest together. The second ends it, and fails if there were more dots in all those pictures, or more pictures with a patch: a fifth of such a square. For what shines through where it shouldn't, as an item does through the picture it carries on 1.8 (`newer-blocks-up-close-on-1.8.json`). The player's hand counts too, so press `F1` first. |
| `{"film": "name", "part": [480, 270], "commands": ["setblock ...", 250]}` | Every picture the game draws while these server commands run, on one sheet, in order from the left and from the top. A long one goes on in another, `name 2`. A number is a wait in ms, and `part` how much around the middle of the screen is kept, in pixels. For what is wrong for one or two pictures only, which a `shot` never catches. `ms` in the notes says when each came. 200 at most. |
| `{"record": "up the tower", "marks": "teleport_confirm"}`, `{"cut": 1}` | Films the screen while the next steps run, for what is over before a picture is taken: every picture the game draws, up to some 60 a second. `cut` ends the film and writes `film-up-the-tower-all.png`, 54 small pictures spread over all of it with their milliseconds. Each line of the server's log that fits `marks` gives a sheet more, with every picture from 250 ms before it to 1.6 s after. `max_fps` says how many the game may draw. With `"late": 200` the player gets a line of chat every 200 ms, and `late` in the notes says how many milliseconds each took to be in the game's log: what a crowded line does to everything else. |
| `{"hears": "entity.sniffer.hurt"}` | Fails unless the game's log says within five seconds (`"within"`: milliseconds) that it played what the newest game plays for that sound, since the last step that could make one. With `"times": 1` it listens for a second more and fails if the sound came twice: a game that plays something by itself must not be told as well. A list of sounds is for one that older games have another recording for: any of them will do. `tests/harness/scenes/pack-sounds.json` with `pack=own` plays two sounds out of a server's pack. |
| `{"packs": 3, "within": 90000, "then": 8000}` | Waits until the game has asked for that many of Refract's packs since it was started, for `within` ms, and then `then` ms more. Fails if it asks for more, or loads its things again meanwhile. With `"late": 200` the player gets a line of chat every 200 ms, and the notes say how late they were, before the pack was asked for and from then on. `largest-discs.json` with `pack=sounds` uses it. `"packs": "discs"` waits for the pack with the largest discs alone, once, as `update-from-older-discs.json` does: a file that the older Refract made just the same isn't fetched again. |
| `{"larger": 120000}` | Waits, for so many ms at most, until the server has made [the larger pack](LEGACY_TEXTURES.md#up-to-1202-a-larger-pack-from-the-next-visit-on) for a player up to 1.20.2 who has met one of the largest discs. |
| `{"breaks": 2}` | Has the next so many downloads of Refract's packs break off on the way. |
| `{"answers": "no"}` | What the player says from now on when the game asks about a pack: `yes` or `no`. |
| `{"restart": 1}` | Restarts the server in place, as the owner's `restart` does on Linux, and waits until the player is back in the game. |
| `{"update": 1}` | Puts this build in the place of the older one the server began with (`against`), restarts it in place as the owner's `restart` does on Linux, and waits until the new packs are made and the player who is still there has fetched the textures ([below](#through-an-update)). |
| `{"forget": "downloads"}` | Deletes that folder of the game's: from 1.20.3 on `downloads` has the packs it has fetched, and before that `server-resource-packs`. |
| `{"expect": "block 2 -60 0 minecraft:air"}` | Asks the server `execute if ...` and fails if it says no. |

## How long a player waits for the packs

```sh
gh workflow run real-client.yml -f versions=1.20.4 -f scenario=waits -f pack=sounds -f control=false -f latency=20/10 -f others=9 -f against=<run>
```

`waits` plays the game four times on one machine: with the build of the run `against`, twice with this one, and with the other once more, since GitHub's machines differ. `others` bots come in with the player and say yes in the same moment, and
all their packs come over one line, so with `20/10` ten players share the 10 Mbit/s of a server. Then the player stays as long as it takes until the last of them would have [the largest discs](LEGACY_TEXTURES.md#the-largest-discs), with a line of chat every 200 ms, and comes
back three times. Up to 1.20.2 they stay for ten seconds and hear one of those discs, so with a build that makes [the larger pack](LEGACY_TEXTURES.md#up-to-1202-a-larger-pack-from-the-next-visit-on) the first time back is the one that fetches it. The bots do as games from 1.20.3 on do, so leave `others` at 0 there. Without `against` the game is played once, and `pack` can have any answer: `pack=yes` is the pack of textures alone, and with `pack=no` the join of a player who said no to all. `summary.md` begins with the processor and a table of both builds: how long the packs took at the first visit and later, how late chat was, and what the game and the server held in memory, and how long it took from the click until the game was on the screen. The last lines have Refract's longest call of each visit and the handler it was in, from a profile Calcite saves (`slowest` in `waits.json` has the three longest). The game's heap is measured after it has thrown away
what it doesn't need. `waits.json` has each number.

## What comes back

Start with the table at the end of the run summary or download the `table` artifact.
Each row tells you whether that version joined and stayed, was refused, disconnected, crashed or never ran because the harness failed.

With one machine, that machine writes the table and `sheets`. With several machines, the final "Table" job collects all results.

Open `summary.md` in a version's folder for details. You can also read it on the run page.
The session folders are `refract` and, for Mojang's own server, `control`.

| File | What is in it |
|---|---|
| `shots/` | Screenshots, numbered in order |
| `client.log` | Everything the client printed |
| `server.log` | The server's log, with Refract's [debug summary and trace](DEBUG.md) |
| `report.json` | Checks, times, warnings, crash reports and translation faults. `stages` says how long the server, the display, the start of the game, the scenes and the end took, and `summary.md` has that as one line, with the five longest checks and how much of each was a fixed wait |
| `server-*.txt` | The server's crash reports, with the ones it writes when the plugin runs over its time budget |
| `windows.txt` | Only after a failure: the windows on the display |
| `join-that-hangs.txt` | Only when a player never got in: how many bytes came from the game and from the server on each connection. `client.log` then has what each thread of the game was doing |

On Linux, 1.13 to 1.13.2 can stand still at a join until the mouse moves, on Mojang's own server too. After 5 seconds without a byte from the
game the harness moves it. The job's log then has a line with `a join stood still`, and `stoodStill` in `report.json` counts them.

With `pack`, the check `pack: ...` in `report.json` says how many questions there were and how many
milliseconds after each yes the game had loaded the pack (`loadedMs`). The scene starts after that.

The control joins, chats, walks and stays for 15 seconds on a server of the client's own version. If the
control did not get in either, the run says nothing about Refract. Warnings
in the Refract session that the control did not have are listed by themselves. Numbers and
addresses are ignored in that comparison. A warning can still be the client's own, because the
control does less, so read it before you call it a fault.

## Compare the items with the newest game

An item can look wrong without looking missing. `tests/harness/bin/item-looks.js` cuts every item out of the chest
pictures and compares it with the same item in the newest game's own pictures:

```sh
gh workflow run real-client.yml -f versions=26.4.1 -f control=false -f scene='{"items":"newer 1.14.4"}'
node tests/harness/bin/item-looks.js --with out/client-26.4.1/26.4.1/refract --out looks.png \
  out/client-1.16.5/1.16.5/refract out/client-1.20.1/1.20.1/refract
```

It prints how many items are the same and lists the ones that are far apart, and `looks.png` shows those, one row an
item: the newest game first, then each version. From 1.21.10 on, most are the same to the pixel. Older games light a
block in a slot a little differently, so there a number is only a reason to look.

## What a run covers

`join` stands in the world, opens the debug screen, chats, walks a few blocks and stays for 35 seconds, longer than a connection without keep-alives lasts. `survival` digs six
kinds of block by hand, picks up, drops, places, moves items in and out of a chest, puts out a fire
and opens the inventory. The server's console confirms each result, and after a pickup, a drop and
the chest, the slots that look full on the screen are compared with the server's.

A pass means those things worked in a flat world, for one player with no latency, with the picture
drawn by the processor. It does not mean the version works. Nobody has looked at the screenshots unless
somebody says so: look at them.

Known limits:

- There is no sound to hear. Sound is played to a device that throws it away, so missing sounds show
  only as warnings in the log.
- The player is made up and the server is in offline mode. Online login is not tested here.
- The screen is 1280x720 at interface scale 2, with a view of 4 chunks.

## How it works

`tests/harness/bin/real-client.js` runs one version, and only on Linux. The parts are in
`tests/harness/lib/real-client/`.

1. The `build` job takes Calcite [from the cache](CI.md#caches), at the commit `plugin/get-sdk.sh` pins or the public release you name,
   and builds Refract from `ref`.
2. Each client job reads Mojang's version manifest and downloads the client, its libraries, natives, assets
   and Java from Mojang's servers, as the launcher does. Every file is checked against its SHA-1.
   The server starts and makes its packs meanwhile, and so does the installation of the display.
3. Xvfb gives a display, Mesa draws on the processor and `xdotool` moves the mouse and presses keys.
4. The client joins by its own start arguments: `--server` and `--port`, or quick play from 1.20. It
   connects through a small gate that passes the bytes on. Clients from 1.14 to 1.19.4 connect while they
   still load their textures, and on a slow machine that crashes them on Mojang's server too, so the gate
   opens when they are done. Only the first connection waits: the game also fetches its resource packs
   through the gate. The gate also adds the latency you ask for. A game gives up on a silent server after
   30 seconds, so one that hasn't loaded after 25 is stopped at the gate and started again, without a server
   this time. It loads for as long as it takes and joins as 1.17 does. The log says so, and `starts` in the
   report is 2.
   1.17 crashes on any server when it is started that way, so it joins through Multiplayer, Direct Connection.

**Mojang's files stay on the runner.** They go in a folder outside the repository and outside what is
uploaded. Do not add a cache for them, and do not widen the upload patterns: the uploads take only
text files and our own screenshots. The harness refuses a download folder inside the output folder.

Calcite goes to the client jobs through [the cache](CI.md#caches) and is not uploaded either: a build of it may only be
passed on with its licence and notices.
