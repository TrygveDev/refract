# What GitHub runs

| Workflow | When | What |
|---|---|---|
| `ci.yml` | Every pull request, every push to `main`, by `nightly.yml`, and by hand | Checks, formatting, unit tests on Linux and Windows, and the sweeps over every version ([TESTING](TESTING.md)) |
| `real-client.yml` | By hand | Mojang's own client ([REAL_CLIENTS](REAL_CLIENTS.md)) |
| `nightly.yml` | Every night at 01:23 UTC, at 03:47 if GitHub has dropped that one ([`nightly-due.mjs`](../../.github/scripts/nightly-due.mjs)), and by hand | Mojang's own client in all 52 versions on what is on `main`, [five of them on one server](REAL_CLIENTS.md#several-at-once), the code of 51 of them on [every value a server can send](TESTING.md#what-the-games-themselves-read), [online login](TESTING.md#online-login), [a bot's whole session](TESTING.md#direct-plugin-sessions) on each version, two [evenings with many players](TESTING.md#an-evening-with-many-players) that fail if the server's memory keeps growing, an evening and the survival suite with [`whole_height = true`](WHOLE_HEIGHT.md), what bots do [with the resource packs](TESTING.md#playing-with-the-resource-packs), the bot's session with one version of each kind on the newest Calcite that isn't a nightly (`stable`), and all of `ci`. A red one is somebody's to look at the next morning: a branch only plays what [its change reaches](REAL_CLIENTS.md#only-what-a-change-reaches) |
| `reads.yml` | By `nightly.yml` and `release-file.yml`, and by hand for a branch | The games' own code on [every value a server can send](TESTING.md#what-the-games-themselves-read), and the server's on every value a player can |
| `made.yml` | By `merge-main.js --github` and `made.js --github` | [Makes the files again that programs make](TESTING.md#on-github), such as the packs' recipe, and gives them back |
| `release-file.yml` | By hand | The round before a release: builds its one file and plays it in every way there is, on both systems ([below](#the-round-before-a-release)) |

The account runs 40 jobs at once, all workflows and branches together. More than that wait in line. Look at what is
running (`gh run list`) before you start something large.

## How long it takes

Before is 21 and 22 December, now is the night to 23 December. With the wait for a machine, where it says so.

| | Before | Now |
|---|---|---|
| `ci` for a pull request | 9 to 10 minutes | 3 min 23 s in the middle of 66 green runs, wait included, and 4 min 46 s of the next 60, when all 40 machines were in use |
| `ci` for a change of the docs alone | the same | half a minute |
| Every item, every packet, and the logins, for each version | 111, 96 and 32 s | 94, 52 and 13 s |
| Calcite for a branch | 228 to 342 s, compiled anew | 4 s, from what `main` has stored. The first runs after Refract asks for a newer Calcite still compile it |
| The tour of Mojang's client on 1.8.9, 1.16.5, 1.21.4 and 26.2 | 108, 147, 126 and 140 s | 70, 101, 82 and 98 to 107 s |
| The bots' whole session on each version, at night | 545 s | 226 s |
| What the games read, the longest machine's part | 564 s | 414 s |
| The one file for a release | 114 to 119 s | 44 s |

What a pull request no longer looks at itself is told [below](#only-what-a-change-reaches). `main` and the night do.

## The checks of a pull request

The first job, "What the change reaches", takes some seconds and says which of the others run ([below](#only-what-a-change-reaches)). They start at the same time:

| Job | What | On |
|---|---|---|
| Calx check | `calx check` and `fmt --check`, four files at a time (`.github/scripts/calx-ci.sh`) | Linux, Windows |
| Calx test | The engine's tests as one program on one machine of each system, and `calx test` for each of the other files with tests ([below](#the-engines-tests-as-one-program)). On `main` and at night `calx test` for every file, four at a time, on two machines with Linux and three with Windows | Linux, Windows |
| Plugin | `calx doctor` and the native plugin, which on Linux may ask for no newer glibc than 2.34 (`oldest-linux.sh`) | Linux, Windows |
| Every packet on every version | The sweeps over blocks, slots, texts, tags, statistics, commands, entities, sounds and the slowest call, and the generated tables, four programs at a time (`together.sh`) | Linux |
| Every item | Every item to every version and back, compared with `docs/ITEMS.md` | Linux |
| Harness unit tests | The Node tests, all files side by side, and [the compatibility pages](#the-compatibility-pages) made from the sources | Linux, Windows |
| ci | Red when one of the others is, green when each passed or wasn't reached. The one name that is there in every run | Linux |

**No job waits for another one that may not have a machine yet.** Three machines shared the items until 28 December, and the last one stood waiting for the parts of the others. On a full day one of those got its machine after more than ten
minutes, and a pull request was red for nothing. One machine takes a minute longer than three did, and still less than the tests on Windows or the packs beside it, and getting ready once instead of three times makes up for much of that.

A new check goes where it fits, and into a job of its own when that job would take longer than the others. Take a program that uses one processor
into `SWEEPS` of `.github/scripts/ci-plan.mjs`, and tell `tests/harness/lib/reach.js` of it. A new push to a pull request stops the run of the one before.

On `main` the file's name says which machine runs a test file. To run one machine's share yourself: `calx-ci.sh test 1/3`; without a part it runs
them all. A test of the harness fails when `ci.yml` leaves a part out. If a test takes more than about ten seconds, name it in `slow` in that script.

To run a part of the item sweep yourself: `item-table.js <xlate> --part 1/3 --out part-1.json`, and `item-table.js --from <folder> --check` for the whole.


### The engine's tests as one program

`calx test` takes one file, and builds a program of all that the file uses. The engine has more than 300 files with tests, which need nearly the same, so compiling was most of the work. For a pull request that reaches more than eight
of them, [`engine-tests.js`](../../tests/harness/bin/engine-tests.js) writes a copy of the engine with one more module that calls all the tests, and compiles that once, with `-O1`. Calx's checks of a program's memory stay in it.
What fails there runs once more by itself, and that counts: the log has its message and trace.

A file with tests has a process of its own in it, and in the five longest files each test has. So a test that crashes takes along only what comes after it in its file. The run counts the tests in the sources, and one that `calx test` hasn't called
`ok` by its name is red, whether it failed or never ran. When nothing has been said for three minutes, the first file nothing is known of is stopped and named, and the others go on without it.

**What a pull request no longer finds by itself:** a fault that only shows when a file is compiled alone or without `-O1`, such as an import that only the other files' tests make work. `main` runs each file by itself, so it finds that minutes after the merge,
and so do the nightly and `ci` by hand. To run it on a branch before the merge: `gh workflow run ci.yml --ref <branch>`. A pull request that changes `ci.yml`, or something else that decides how the checks run, also does that.

### Only what a change reaches

A pull request runs what its change can turn red and nothing else, and so does `main` after a merge:

| Where | Compared with | Versions the sweeps look at |
|---|---|---|
| A pull request | `main` | Those the change reaches |
| `main` | The last commit of `main` where every check was green. After a red run that stays the commit before it, so what was red runs until it is green | All |
| The nightly, and `gh workflow run ci.yml --ref <branch>` | Nothing: everything runs | All |

`tests/harness/bin/reach.js` compares the two and follows who uses whom ([how](TESTING.md#what-a-change-reaches)). `.github/scripts/ci-plan.mjs` makes the
jobs of it, and the run's page says what runs, what doesn't, and why. Everything runs when the change touches `ci.yml`, a script or an action that it uses, a `package.json` or a kind of file nobody has told
`reach.js` about, and also when the answer can't be read. The other workflows, and what only they use, reach no check of `ci`: only a run of theirs says whether they work.

**One at a time on `main`.** A run there always finishes. When several merges come meanwhile, only the newest waits and the others show as cancelled: it runs what has changed since all was green, theirs
too. When it is red, its page names every file it looked at, and one of the commits since the last green run did it.

**The versions.** A step only touches clients older than itself. So when only steps have changed, the sweeps and "Every item" look at the versions those steps reach. Are there more than 16 of
them, one of each kind stands for the rest (`KINDS` in `lib/reach.js`) with the newest that is reached. **A fault that only shows on one of the others is then found by `main`, minutes after the merge**, and
the run's page names the versions that were looked at. Every version is still looked at when anything else of the engine changes, such as `mappings.bin`, and by a sweep that has itself changed.
`entities`, `sounds` and `refract_datagen` compare whole pages and tables, so they always see every version. "Every item" then holds what `docs/ITEMS.md` says of the versions it saw to what it found:
the same rows and numbers, except that it can't tell two items of one family apart, such as two colors.

Which of `ci` runs for a change in one file, for example:

| File | What runs |
|---|---|
| A page of `docs/` that no program compares | Nothing |
| A scene of `real-client.yml`, a plugin it asks for (`tests/harness/plugins/`), or that workflow itself | Nothing: only the visits play it |
| `tests/harness/lib/real-client/logs.js` | 4 files of Node tests |
| `plugin/refract_plugin.calx` | `calx check` of one file, the plugin, 2 files of Node tests |
| `tools/textures/match.js` | Every resource pack made from nothing (`packs.yml`), and the Node tests that read what it makes |
| `engine/steps/s107_108/entry.calx` | `calx check` of 28 files, which import the rest, and `calx test` of 34, the plugin, 9 of 10 sweeps and every item on 1.8.9 and 1.9, 6 files of Node tests |
| `engine/wire.calx` | `calx test` of 249 files, and all the rest |

A tie that `reach.js` doesn't know would leave out a check that matters. So every run notes which files the sweeps and Node tests open, and is red when one of them isn't known.

### The rule for `main`

Nothing gets into `main` before `ci` is green for it, since 22 December. The repository has one rule for that, the ruleset "main needs ci": one branch, one required check, and nobody is exempt.
A push straight to `main` of a commit without a green `ci` is refused for the owner too, so a small change of one's own also goes by a pull request. Who may merge is as before, no review is asked for, and a branch needn't be up to date with `main` first.

So this can be said as soon as the pull request is open, and GitHub merges it when `ci` is green, or leaves it open when it is red:

```sh
gh pr merge <number> --auto --squash
```

- **A red one stays.** The next push runs `ci` again, and GitHub merges when that is green. `gh pr merge <number> --disable-auto` takes it back.
- **One with a conflict stays too**, and `ci` doesn't start for it. Merge `main` into the branch with [`merge-main.js`](TESTING.md#merging-main).
- **Two that are green alone can be red together**, as neither has seen the other. `ci` on `main` finds that, and whoever merged last mends it at once.

**To turn it off**, the owner opens the repository on GitHub, then Settings, Rules, Rulesets, "main needs ci", sets Enforcement status to Disabled and saves. Active turns it on again. Or from a machine where the owner is logged in:

```sh
gh api -X PUT repos/TrygveDev/refract/rulesets/30271547 -f enforcement=disabled      # active turns it on again
```

## The compatibility pages

`docs/COMPATIBILITY.md`, `docs/BLOCKS.md`, `assets/compatibility.svg` and the table of versions in both READMEs are made by one program from the tables, `docs/what-differs.json` and `docs/compatibility.json`
([how](TESTING.md#the-numbers-on-that-page)). Nearly every change moves a row, and until 28 December each pull request brought them along. Of 161 merges of `main` into a branch since the 25th, 104 had conflicts, 70 of them in
`COMPATIBILITY.md` and 31 in nothing but these pages. So they are renewed by themselves, and **no other pull request brings them along any more**:

- **In a pull request** `ci` makes them from the sources. It fails when a record isn't valid, a sentence isn't what the tables say, a number can't be counted or a page can't be made. That the copies in the branch are old is no fault. The page of the run,
  under "Harness unit tests (ubuntu-latest)", has the new table and what the change does to it, compared with what `main` makes of its own sources. Its log has the second too. When a branch does change one of them, there is a warning.
- **On `main`** they are renewed by an ordinary pull request that has nothing else, after a round of work and before a release. Between two of those they are a little behind the code. This is all it takes:

  ```sh
  git fetch origin && git switch -c docs/pages origin/main && node tests/harness/bin/compatibility.js --write
  git commit -am "Renew the compatibility pages" && git push -u origin docs/pages && gh pr create --fill && gh pr merge --auto --squash
  ```

  When somebody merges meanwhile, that is no reason to make them again, unless a release is next.
- **A release** needs them exact: `release-file.yml` checks that before anything else, and stops when they are old.

No workflow does that. One can only start `ci` with `workflow_dispatch`, and [the rule for `main`](#the-rule-for-main) doesn't count such a run: GitHub refused the commit on 28 December (run 52210950944). The rule stays without an exception.

**Is a branch in conflict in one of them?** `node tests/harness/bin/merge-main.js --github` takes those of `main`.

The other pages that programs make stay in the pull request that changes them, as `ENTITIES.md`, `SOUNDS.md` and `ITEMS.md` weren't in conflict once in those 161 merges. `tools/textures/made.json` was 29 times, 26 of them with `engine/gen/looks.*` and `textures.bin`, which are
made with it and built into the plugin.

## The round before a release

One run of `release-file.yml` ([BUILDING](BUILDING.md#a-release) has the command):

| Job | What | Machines |
|---|---|---|
| The compatibility pages are up to date | Stops the round when [they aren't](#the-compatibility-pages). The others begin after it | 1 |
| Profile | An evening and what takes long, played with a plugin that counts, so the compiler knows which ways the code goes ([BUILDING](BUILDING.md#build)). Only the counts leave it. One on Linux x64, for Windows too, and one on ARM64. The next line and the visits wait for them | 2 |
| Windows library, Linux ARM64 library, refract.calcite | All three libraries at the same time, after the profile. The third job packs the file once the other two are done (`wait-for-artifact.sh`) | 3 |
| Drag and drop | A server nobody has set up, a restart, and an update from the version before, at the same time, on Linux x64, Linux ARM64 and Windows. On ARM64 the update is left out while the version before has no library for it, as 0.2.0 hasn't | 3 |
| Sessions 0 to 3 | A whole session of a bot on each of the 52 versions, four at a time | 8 |
| Reads | The code of the 51 games before 26.4.1 reads every value a server can send, and 26.4.1's every value they can (`reads.yml`, [TESTING](TESTING.md#what-the-games-themselves-read)), beside the rest from the start | 5 |
| Visits | Mojang's own client on each of the 52 versions ([REAL_CLIENTS](REAL_CLIENTS.md#all-52-before-a-release)) | 26, with two visits on each |
| Online login | A session that is valid and one that isn't, on each of the 50 versions up to 26.3, and then what a player says where the server asks for signed chat and where it doesn't, on the 48 below 26.2 ([TESTING](TESTING.md#online-login)). It is the job `Bots` of the visits, and runs without any visits too | 1 |

**The profile takes ten to eleven minutes**, and nothing but the reads is played before it is there. The build itself starts from nothing then, as `ci` compiles without one, and takes two minutes instead of one. The file was there after 13 and a half minutes, and a round with 12 visits
took 19 (run 52240074255). Without a profile the file was there after two (run 52240078029).

**When the profile fails**, the round goes on: the file is built without one, with a warning on the run's page and a line in `BUILD.txt`. Tried with an evening that a player never came to (run 52242038690), without LLVM's packages (run 52201060000), and on ARM64 alone (run 52205560758).
The job itself shows red then, and the run is green, so [read `BUILD.txt`](BUILDING.md#a-release). `-f profile=false` leaves the profile out, and the x64 libraries start from what `ci` compiled on `main`.

After the build that is three more than the 40 machines there are, so the last three jobs start when the first are through. What else waits in line makes the round longer, so tell the others first. For a round that leaves them room:
`-f visits=eras` plays 12 versions of Mojang's client instead of all, and `-f visits=none` none of them.

**Linux ARM64** is only played in drag and drop, not in the 52 sessions and not with Mojang's own client. `ci` doesn't build that library, so it always starts from nothing: a minute for the whole job (run 52205553226), of
the ten minutes `wait-for-artifact.sh` waits.

**Is a library still the same?** Only with the same profile, or with none, as two evenings are never alike. Two builds of `f657f6d0b` after the same profile, on two machines each (runs 52241986923 and 52243410719):

- On Linux x64 and ARM64 everything a server loads is the same byte for byte. Names and debug information differ, so the file does too.
- On Windows there are the same 8,088 functions by size, but the linker, which goes by the profile, puts some of them in another order: 1,207 between two machines, and 94 between two builds on one.

Without a profile, in four builds of `bfd5940f`, two of them from nothing, everything a server loads was the same byte for byte on Linux x64, and on Windows all but the build's ID and time.

**The last whole round** is run 51356695852 of 23 December, on `62ab9b55`, for 0.3.0. It took nine minutes. 103 of 104 sessions, drag and drop, restarts, the update from 0.2.0 and online login passed, and 42 of 52 visits were whole. Red were:

- one call over Calcite's time limit while the packs were made, in five visits (1.9.4, 1.9.1, 1.11, 1.17 and 26.4, 10.1 to 11.7 ms) and in one session (1.21.1 on Windows, where the machine stood still for 54 ms)
- the llama's window on 1.9.1, 1.9.2, 1.9.4 and 1.10.2 ([not understood](ROADMAP.md#seen-in-tests-and-not-understood))
- 1.17.1 on a machine so slow that it was evening in the game by the last picture
- 1.21.3, whose own download thread stumbled over a list the game changed meanwhile, so it had no newer sounds
- 1.8.9, which didn't start: two games on one machine unpacked the same Java at once.

1.8.9, 1.9.2, 1.10.2 and 1.21.3 were whole with a machine to themselves (run 51358083296). Beside it, on the same file: the bots' survival on all 32 protocols without packs (2,856 passed, none failed, run 51357205954) and with them (2,915, run 51357212065), `by-hand` on 1.21.6 ten times (run 51357218218),
servers with a pack of their own (runs 51357194607, 51357199997, 51357224024 and 51359871321, at most three calls over the limit in a minute), five scenes (runs 51357230232, 51357236067, 51357242162, 51357247804 and 51357253106) and Bedrock on Linux (run 51357265781) and Windows.

**Two visits share a machine**, an old version and a new one, so all 52 start at once on 26 machines. Three rounds of all 52 like that had no call of Refract over Calcite's limit (runs 51064638100, 51067464342 and
51071217092). By the clock the slowest call of a visit is longer, 25 ms in the middle of the 52 and 73 at most, against 12 and 44 with a machine each (run 51067470540), but Calcite counts processor time. Before #348 made the packs in small steps, three
visits of eight went over it. A visit takes about 190 seconds that way instead of 150, which is far less than waiting for a second turn. `-f per_machine=1` gives each its own machine again.

**Four bots on a machine** (`-f at_once`) play all 104 sessions in 4 minutes instead of 9. Since #348 no call has gone over the limit that way: 52 of 52 sessions on one Linux machine (run 51074810877), and the slowest call until the packs
were ready took 1.4 to 2.3 ms with one bot (runs 51073682085 and 51074373749). On Windows it isn't measured yet. Before #348, 2, 4 and 0 of 104 sessions had such a call (runs 51053766867, 51057492203 and 51058637869), some seconds after
the player joined. A session with one is red: `backend.log` says when it was, and during a login it keeps players out. `-f at_once=1` plays them one after the other. Each report says how long the slowest call took.

**What finds a slow login.** `slowest.js` in `ci` counts loop turns, so it finds one on every machine, every time. The round finds it when a machine is slow enough: with the
login of before #324 put back, run 51058637869 lost a 1.8.9 player in drag and drop on Windows (20.6 ms of 20), and all 104 sessions of the bots passed.

## Caches

GitHub keeps 10 GB for the repository. When that is full it throws out what was used longest ago. And **a run can only read what
its own branch or `main` has stored**, never another branch's. So `main` stores, and everything else reads:

| Cache | Size | Stored by |
|---|---|---|
| `calcite-<system>-<arch>-<commit>-<calx>`: the server built at the commit in `plugin/get-sdk.sh` | 35 MB | The job `calcite` of `ci` on `main`, once for each commit. A branch that moves the commit builds its own until it is merged. `<arch>` is `x64` or `arm64`, and `<calx>` is the compiler that server is built with, which `.github/scripts/get-calcite.sh` names: Calcite moves to a newer one more often than Refract does |
| `calcite-<system>-<arch>-<release>-<sum>`: a public release | 45 MB | The first run that asks for it. The sum is that of the release's `SHA256SUMS`, so a release made again under its old name is fetched again |
| `display-<machine>-<version>-<script>`: Ubuntu's packages for the hidden display Mojang's client runs on | 60 MB | The same job, or the first run on a new version of GitHub's machine. Without it each client fetches them, which mostly takes 10 seconds and has taken 12 minutes |
| `calx-<system>-<arch>-<calx>`: the compiler | 90 to 140 MB | The first run after `CALX_RELEASE` in `ci.yml` has changed |
| `calx-build-<system>-<arch>-<plugin, xlate or a part of the tests>-<calx>-<sources>`: what Calx compiled | up to 500 MB | `ci` on `main`, for each push that changes Calx code. Pull requests and `release-file.yml` start from the newest one |
| `built-plugin-<machine>-<sum>`: a finished `refract.calcite`, for Linux | 4 MB | The job `calcite` of `ci` on `main`, and `real-client.yml` for a branch with other sources |
| `built-xlate-<machine>-<sum>`: the finished translator, `tools/xlate` | 5 MB | The first job that needs it, on every branch |

**Nothing is built twice from the same sources.** The sum in the last two is made from what is in the sources, the compiler and, for the plugin, the Calcite that packs it (`built-key.sh`), and
not from the commit. So a branch that changes a test or a page takes the files of `main`, and a second run on a branch those of the first. A release is always built, and after a profile of its own.

**The translator is linked without ThinLTO** (`CALX_LTO=0`), here as in `check.js`. On four machines that each did both (run 51237426200, 23 December) a build after one comment more in `engine/wire.calx` went from 18 to 26 seconds
down to 1 to 2, all ten sweeps together took 5 to 8 seconds longer, and every sweep said the same. So the sweeps no longer see the engine as the optimized link leaves it. The plugin still goes through it, and the bots,
the visits and the round before a release play that one.

**No build here is incremental** (`CALX_NO_INCR=1`), though the builds of `main` are there: Calx goes over all of the source and takes from the cache what is the same ([why](TESTING.md#one-test-again-and-again)).

**Windows links on all processors already.** One thread took 262 seconds against 217 (run 51208240954), and leaving out the line numbers 171 against 138 (run 51208705376), so neither was kept.

After each push to `main` the job `tidy` runs `.github/scripts/tidy-caches.mjs`. It deletes all of Calx's builds but the
two newest of each system and kind, all finished files but the two newest of each kind on each branch, and every copy a branch keeps of something `main` has. To see what it would delete:

```sh
GITHUB_REPOSITORY=TrygveDev/refract node .github/scripts/tidy-caches.mjs --dry-run
```

Nothing of Mojang's goes in a cache: no game, no server, no texture.

**"It couldn't start."** Calx keeps 64 programs and clears the others out while it builds, and each machine tests over a hundred files. So one `calx test`
could delete a program just before another started it, and then all tests of that file were red: three of 40 red runs of `ci`. Run 51177697921 shows it:
with Calx's own limit once in 165 passes over 25 files, and the program was gone; with a larger one never in 130. Now `CALX_CACHE_MB` keeps everything while a job runs, and
`main` clears up before it stores its builds (`keep-calx-builds.sh`). Should it happen all the same, `calx-ci.sh` starts that file once more and writes a warning in the log,
but only when none of its tests had started and the program is gone. The second time counts, and a test that has started is never run again.

In a workflow, take `.github/actions/calcite` for the server, which it puts at `calcite-bin/`, and `.github/actions/calx` for the compiler with its
builds. They know all of this.
