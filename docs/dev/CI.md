# What GitHub runs

For a pull request, start with [the checks](#the-checks-of-a-pull-request). Before a release, follow [the release run](#the-round-before-a-release).
All branches and workflows share 40 jobs at a time. Additional jobs queue. Run `gh run list` before you start a large job.

| Workflow | When | What |
|---|---|---|
| `ci.yml` | Every pull request, every push to `main`, from `nightly.yml` and by hand | Checks, formatting and unit tests on Linux and Windows, plus [sweeps across versions](TESTING.md) |
| `stores.yml` | Every push to `main`, and by hand for a newer Calcite | [Builds what the others read from the cache](#caches) |
| `real-client.yml` | By hand | [Mojang's own game](REAL_CLIENTS.md) |
| `nightly.yml` | Daily at 01:23 UTC, at 03:47 UTC if GitHub missed the first run, and by hand | Checks `main` across all 52 versions. See [`nightly-due.mjs` for the fallback schedule](../../.github/scripts/nightly-due.mjs) |
| `reads.yml` | From `nightly.yml` and `release-file.yml`, or by hand for a branch | [Each game reads every value the server can send](TESTING.md#what-the-games-themselves-read). The server reads every value a player can send |
| `made.yml` | From `merge-main.js --github` and `made.js --github` | [Regenerates files](TESTING.md#on-github) such as the pack recipe and returns them to your branch |
| `profile.yml` | By hand, before a release | Plays an evening on Linux x64 and ARM64 and makes [the profiles](BUILDING.md#the-profile) the plugin is compiled after |
| `release-file.yml` | By hand | Builds one release file and [tests it on both systems](#the-round-before-a-release) |

**Check nightly failures the next morning.** A branch only tests [what its changes can affect](REAL_CLIENTS.md#only-what-a-change-reaches).
The nightly run covers all of `ci` and these checks on `main`, on the Calcite that `plugin/get-sdk.sh` names.
**If `main` hasn't changed since the last night**, it plays on Calcite's newest public nightly instead and leaves out `ci`. A red one then means that something in Calcite has changed for us.
To choose a public Calcite yourself: `gh workflow run nightly.yml -f calcite=nightly-2026-12-31`.
**Started by hand it takes about twelve machines at a time**, so that others get some too, and the jobs of `ci` when the rest is done. It checks the same as at night, in about 40 minutes by the times of its jobs.

- Mojang's own game on all 52 versions, including [five on one server](REAL_CLIENTS.md#several-at-once).
- [An update](REAL_CLIENTS.md#through-an-update) from the newest release to `main` with a player there who stays, in five of the games, and in two with a pack of the server's own.
- [Every server value](TESTING.md#what-the-games-themselves-read) through the code of 51 older games and [online login](TESTING.md#online-login).
- A [full bot session](TESTING.md#direct-plugin-sessions) on each version, plus one version of each kind on the latest stable Calcite (`stable`).
- Two [evenings with many players](TESTING.md#an-evening-with-many-players) that fail if server memory keeps growing.
- An evening and the survival suite with [`whole_height = true`](WHOLE_HEIGHT.md), plus [bot tests with resource packs](TESTING.md#playing-with-the-resource-packs).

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

### Since 31 December

Work on many branches at once filled all 40 machines that day. In the worst hour half of the jobs waited more than 3 min 20 s for one. "Before" is all of 29 December, and "after" the first half hour with the changes, which is
eight runs of the packs and 18 of the harness. Two numbers are the middle and what nine of ten stay under.

| | Before | After |
|---|---|---|
| Resource packs | 474 and 606 s | 353 and 490 s (#1039) |
| Harness unit tests on Linux, and on Windows | 205 and 444 s, 185 and 363 s | 100 and 155 s, 165 and 187 s (#1039) |
| Calx test on `main`, the parts on Linux, and on Windows | 276 and 118 s, 269, 154 and 160 s | 218 and 187 s, 191, 158 and 144 s in one run, 167 and 198 s, 247, 159 and 165 s in the next (#1051) |
| Resource packs ready on a test server | 29 to 32 s | 6 to 7 s (#1050) |
| All stages of the bots on five versions | 7 machines | 4 machines (#1051) |
| Machine time of a pull request while it is a draft | all of it | 44 % of it ([a draft](#while-it-is-a-draft), #1041) |
| A round of six versions of Mojang's game | four at a time, although machines were free | ten at a time, and four when others wait (#1051) |

A run also ends sooner for whoever waits for it. `ci` on `main` no longer ends with the job that throws away old caches, which held up the next run, and `wait.js` doesn't wait for a table that says nothing new (#1052).

## The checks of a pull request

The first job, "What the change reaches", takes a few seconds to [choose the checks](#only-what-a-change-reaches). The selected jobs start together.

| Job | What | On |
|---|---|---|
| Calx check | `calx check` and `fmt --check`, four files at a time (`.github/scripts/calx-ci.sh`) | Linux, Windows |
| Calx test | The engine's tests as one program on one machine of each system, and `calx test` for each of the other files with tests ([below](#the-engines-tests-as-one-program)). On `main` and at night `calx test` for every file, four at a time, on two machines with Linux and three with Windows | Linux, Windows |
| Plugin | `calx doctor` and the native plugin, which on Linux may ask for no newer glibc than 2.34 (`oldest-linux.sh`) | Linux, Windows |
| Every packet on every version | The sweeps over blocks, slots, texts, tags, statistics, commands, entities, sounds and the slowest call, and the generated tables, four programs at a time (`together.sh`) | Linux |
| Every item | Every item to every version and back, compared with `docs/ITEMS.md` | Linux |
| Harness unit tests | The Node tests, all files side by side, and [the compatibility pages](#the-compatibility-pages) made from the sources | Linux, Windows |
| Nothing of Mojang's | Every commit of the branch ([below](#nothing-of-mojangs)). Not on `main` | Linux |
| ci | Red when one of the others is, green when each passed or wasn't reached. The one name that is there in every run | Linux |

**Each job can finish independently.** Until 28 December, three machines shared the item checks.
One had to wait for results from the others. On a busy day one machine waited more than ten minutes to start, which failed the pull request.
One machine takes a minute longer than three, but only needs setup once. Windows tests and pack builds still take longer.

A new check goes where it fits, and into a job of its own when that job would take longer than the others. Take a program that uses one processor
into `SWEEPS` of `.github/scripts/ci-plan.mjs`, and tell `tests/harness/lib/reach.js` of it. A new push to a pull request stops the run of the one before.

On `main` the file's name says which machine runs a test file. To run one machine's share yourself: `calx-ci.sh test 1/3`; without a part it runs
them all. A test of the harness fails when `ci.yml` leaves a part out. If a test takes more than about ten seconds, name it in `slow` in that script.

To run a part of the item sweep yourself: `item-table.js <xlate> --part 1/3 --out part-1.json`, and `item-table.js --from <folder> --check` for the whole.


### Nothing of Mojang's

The repository is public, and the game's files may not be handed on. `.github/scripts/not-ours.mjs` looks at every commit of a pull request, because a file that a later commit takes out can still be read in the branch. It fails on a jar or a class, a zip with the game's files, a list of names, the game's code, a list of assets,
and any file over 2 MB that isn't in its short list. `check.js` runs it too, so run that before you push. The programs that fetch such files write only where git leaves them alone (`tools/keep-out.mjs`).

If it finds one, make the commit again without the file. Was it pushed already, tell the owner: the old commit can still be opened by its number, and only GitHub can remove it.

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

### While it is a draft

A draft leaves Windows and the resource packs until you mark it as ready. All that Linux checks runs on each push, as always.

Of 153 runs on 29 and 31 December those two took 56% of the machines' time. What a draft still runs was done 3 min 53 s after the push in the middle of 110 finished runs, and all of it after 7 min 54 s.
A pull request that begins as a draft has had three or four such runs, and one when it is ready is enough.

- **Marked as ready, it runs the rest.** Was the draft green on that commit, only Windows and the packs run. If it was red or still running, everything does.
- **Nothing merges on a draft's checks.** The last job is called "ci for a draft" there, and [the rule for `main`](#the-rule-for-main) asks for `ci`.
- **Mark it as ready with your last push** and don't wait for the draft to be green first. Then all of it runs side by side: `gh pr ready <number> && gh pr merge <number> --auto --squash`.

To see Windows or the packs on a draft: `gh workflow run ci.yml --ref <branch>` runs everything, and `gh workflow run packs.yml --ref <branch>` the packs.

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

**Update these pages in a separate pull request.** The same program builds `docs/COMPATIBILITY.md`, `docs/BLOCKS.md`, `assets/compatibility.svg` and the version table in `README.md`.
It reads [the tables](TESTING.md#the-numbers-on-that-page), `docs/what-differs.json` and `docs/compatibility.json`.

- **In a pull request**, `ci` builds the pages from source. It fails on an invalid record, a note that contradicts the tables, a number it cannot count or a page it cannot build.
  Stale copies are fine. Editing them triggers a warning.
- **To see your changes**, open "Harness unit tests (ubuntu-latest)" in the run summary.
  It shows the new table and the difference from a fresh build of `main`. The job log also shows the difference.
- **On `main`**, refresh the pages after a round of work and before a release. They may lag behind the code between updates.
  Open a pull request that changes only these pages.

  ```sh
  git fetch origin && git switch -c docs/pages origin/main && node tests/harness/bin/compatibility.js --write
  git commit -am "Renew the compatibility pages" && git push -u origin docs/pages && gh pr create --fill && gh pr merge --auto --squash
  ```

  If another change lands while you do this, you only need to regenerate again when a release is next.
- **Before a release**, `release-file.yml` checks the pages first. If they are stale, the run stops.

A workflow cannot do the refresh on its own. It can only start `ci` with `workflow_dispatch`.
[The rule for `main`](#the-rule-for-main) does not accept that run. GitHub refused the commit on 28 December (run 52210950944). We keep the rule without exceptions.

**If these pages conflict**, run `node tests/harness/bin/merge-main.js --github`. It keeps the copies from `main`.

Until 28 December, every pull request included the pages. Of 161 merges of `main` into branches since 25 December, 104 had conflicts.
Of those, 70 involved `COMPATIBILITY.md` and 31 involved only these pages.

Keep other generated files with the changes that produced them. None of those 161 merges had conflicts in `ENTITIES.md`, `SOUNDS.md` or `ITEMS.md`.
Of 29 conflicts in `tools/textures/made.json`, 26 also involved `engine/gen/looks.*` and `textures.bin`. The same build produces those files for the plugin.

## The round before a release

One run of `release-file.yml` ([BUILDING](BUILDING.md#a-release) has the command):

| Job | What | Machines |
|---|---|---|
| The compatibility pages are up to date | Stops the round when [they aren't](#the-compatibility-pages). The others begin after it | 1 |
| Windows library, Linux ARM64 library, refract.calcite | All three libraries at the same time. The third job packs the file once the other two are done (`wait-for-artifact.sh`) | 3 |
| Drag and drop | A server nobody has set up, a restart, and an update from the version before, at the same time, on Linux x64, Linux ARM64 and Windows. On ARM64 the update is left out while the version before has no library for it, as 0.2.0 hasn't | 3 |
| Sessions 0 to 3 | A whole session of a bot on each of the 52 versions, four at a time | 8 |
| Reads | The code of the 51 games before 26.4.1 reads every value a server can send, and 26.4.1's every value they can (`reads.yml`, [TESTING](TESTING.md#what-the-games-themselves-read)), beside the rest from the start | 5 |
| Visits | Mojang's own client on each of the 52 versions ([REAL_CLIENTS](REAL_CLIENTS.md#all-52-before-a-release)) | 26, with two visits on each |
| Online login | A session that is valid and one that isn't, on each of the 50 versions up to 26.3, and then what a player says where the server asks for signed chat and where it doesn't, on the 48 below 26.2 ([TESTING](TESTING.md#online-login)). It is the job `Bots` of the visits, and runs without any visits too | 1 |

After the build that is three more than the 40 machines there are, so the last three jobs start when the first are through. What else waits in line makes the round longer, so tell the others first. For a round that leaves them room:
`-f visits=eras` plays 12 versions of Mojang's client instead of all, and `-f visits=none` none of them.

**Linux ARM64** is only played in drag and drop, not in the 52 sessions and not with Mojang's own client. `ci` doesn't build that library, so it always starts from nothing: a minute for the whole job (run 52205553226), of
the ten minutes `wait-for-artifact.sh` waits.

**Is a library still the same?** The same commit has the same profiles in it, so it gives the same library:

- On Linux x64 and ARM64 everything a server loads is the same byte for byte, in builds of `f657f6d0b` after the same profile on two machines each (runs 52241986923 and 52243410719), and in two release files of `3f9abbc32` (runs 52394415180 and 52394419338). Names and debug information differ, so the file does too.
- On Windows the functions are the same, and the linker, which goes by the profile, puts some of them in another order: 243 of 8,454 between two builds on one machine, and 1,207 of 8,088 between two machines. Without that sorting (`-call-graph-profile-sort:no`) two builds were the same but for
  their ID and time, as they are without a profile. [A pull request to Calx](https://github.com/ellipog/calx/pull/295) turns it off.

So a release needn't be played anew because it was built anew on Linux. It is played whole anyway, as it is another commit than the last.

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
| `calcite-<system>-<arch>-<commit>-<calx>-wasm`: the server built at the commit in `plugin/get-sdk.sh`, with the library for WASM plugins beside it, as in a release | 45 MB | `stores.yml` on `main`, once for each commit. A branch that moves the commit builds its own until it is merged, unless [it was stored before](#caches). `<arch>` is `x64` or `arm64`, and `<calx>` is the compiler that server is built with, which `.github/scripts/get-calcite.sh` names: Calcite moves to a newer one more often than Refract does |
| `calcite-<system>-<arch>-<release>-<sum>`: a public release | 45 MB | The first run that asks for it. The sum is that of the release's `SHA256SUMS`, so a release made again under its old name is fetched again |
| `display-<machine>-<version>-<script>`: Ubuntu's packages for the hidden display Mojang's client runs on | 60 MB | The same workflow, or the first run on a new version of GitHub's machine. Without it each client fetches them, which mostly takes 10 seconds and has taken 12 minutes |
| `calx-<system>-<arch>-<calx>`: the compiler | 90 to 140 MB | The first run after `CALX_RELEASE` in `ci.yml` has changed |
| `calx-build-<system>-<arch>-<plugin, xlate or a part of the tests>-<calx>-<sources>`: what Calx compiled | up to 500 MB | `ci` on `main`, for each push that changes Calx code. Pull requests and `release-file.yml` start from the newest one |
| `built-plugin-<machine>-<sum>`: a finished `refract.calcite`, for Linux | 4 MB | `stores.yml` on `main`, and `real-client.yml` for a branch with other sources |
| `built-xlate-<machine>-<sum>`: the finished translator, `tools/xlate` | 5 MB | The first job that needs it, on every branch |

**Before you move to a newer Calcite**, have `main` store it: `gh workflow run stores.yml -f commit=<commit>`, and `-f calx=<release>` if it needs a newer Calx than `get-calcite.sh` names. That takes eight minutes. Then neither your branch
nor anybody else's compiles it, before the merge or after. Without it `main` stores it as soon as you merge, and who starts a visit in those eight minutes compiles it too. Until 31 December this was a job of `ci` on `main`, which waits
for the run before it: that day three branches compiled the same Calcite, seven minutes each.

**Nothing is built twice from the same sources.** The sum in the last two is made from what is in the sources, the compiler and, for the plugin, the Calcite that packs it (`built-key.sh`), and
not from the commit. So a branch that changes a test or a page takes the files of `main`, and a second run on a branch those of the first. A release is always built.

**The translator is linked without ThinLTO** (`CALX_LTO=0`), here as in `check.js`. On four machines that each did both (run 51237426200, 23 December) a build after one comment more in `engine/wire.calx` went from 18 to 26 seconds
down to 1 to 2, all ten sweeps together took 5 to 8 seconds longer, and every sweep said the same. So the sweeps no longer see the engine as the optimized link leaves it. The plugin still goes through it, and the bots,
the visits and the round before a release play that one.

**No build here is incremental** (`CALX_NO_INCR=1`), though the builds of `main` are there: Calx goes over all of the source and takes from the cache what is the same ([why](TESTING.md#one-test-again-and-again)).

**Windows links on all processors already.** One thread took 262 seconds against 217 (run 51208240954), and leaving out the line numbers 171 against 138 (run 51208705376), so neither was kept.

After each run of `ci` on `main`, `tidy.yml` runs `.github/scripts/tidy-caches.mjs`. It is no job of `ci`, as the next run there waits for all of the one before. It deletes all of Calx's builds but the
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
