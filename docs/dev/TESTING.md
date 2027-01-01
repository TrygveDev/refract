# Testing

For day-to-day changes, [set up the harness](#setup) and run [`check.js`](#while-you-work) before you push.
The harness lives in `tests/harness/` and requires Node 24 or newer on Windows or Linux.

| What you want to check | How |
|---|---|
| Will this version read the translated packet? | [`validate`](#validate) reads a packet stream with that version's minecraft-protocol codecs. It fails if a packet cannot be parsed or leaves bytes over. Make streams with [`fixtures`](#fixtures) or [`capture`](#capture). |
| Can a player join and play? | [`refract-e2e`](#direct-plugin-sessions) starts a temporary Calcite server with the packaged plugin. A mineflayer bot connects directly. Each version gets a separate server directory and a fresh world. |
| What does a player see? | [Run Mojang's own game](#real-client-checks). |
| How do I record the result? | Follow [Recording compatibility](#recording-compatibility). |

You can also run [`backend`](#backend), [`bot`](#bot) and the [port allocator](#ports) independently.

## Setup

```sh
cd tests/harness
npm ci
```

Dependencies are pinned in `package.json` and `package-lock.json`. Tools that start Calcite or
build Calcite's protocol bot need the reference folder: set `REF` to it (AGENT_GUIDE.md, "Reference
material"), or point at the pieces directly:

| Variable | What it points at | Default |
|---|---|---|
| `REF` | The reference folder | none |
| `REFRACT_CALCITE` | The Calcite executable | `$REF/calcite-server/calcite/calcite[.exe]` |
| `REFRACT_SESSION_BOT` | A built Calcite protocol bot (see `capture`) | built once into `tests/harness/.cache/` |
| `REFRACT_SUPPLEMENT_DIR` | Version data for versions minecraft-data lacks | `data/supplement/pc` |
| `REFRACT_TASK` or `REFRACT_PORT_SLOT` | The port range to use | none |
| `REFRACT_HARNESS_CACHE` | Downloads and build output | `tests/harness/.cache` |

Every command prints its usage with `--help`. Commands that start servers need `--task <name>`
or `--slot <n>` (see "Ports").

```sh
npm test            # unit tests, a few seconds, no network, no servers
npm run selftest    # proves the whole harness against servers it can talk to today, about 45 s
```

## Typical use: schema-check a step

```sh
calx build --release tools/xlate/xlate.calx -o build/xlate      # build/xlate.exe on Windows
cd tests/harness
node bin/fixtures.js --version 107 --state play --bound clientbound --out ../../build/hi.bin
../../build/xlate --server 107 --client 47 --state play --bound clientbound < ../../build/hi.bin > ../../build/lo.bin
node bin/validate.js --version 47 --state play --bound clientbound --input ../../build/lo.bin --summary
```

Exit status 0 from `validate` means every packet the step produced is a whole, valid packet of
the client's version: the step is **schema-checked** for that state and bound (AGENT_GUIDE.md,
"Reporting"). With the step stubs as merged, 1.21.11 to 1.21.10 passes all 139 synthesized play
clientbound packets, and 1.9 to 1.8 fails 16 of 69: the work still to do.

## While you work

```sh
node tests/harness/bin/check.js
```

Run this before every push. It checks [what your branch and uncommitted edits can affect](#what-a-change-reaches).
This includes formatting, `calx check`, Calx and Node tests, sweeps, tables and pages.
It starts with the checks closest to your edit, reports progress every half minute and stops at the first failure.
A successful run ends with a one-line summary. CI checks both platforms. On `main` it checks everything.

**If more than 16 versions need a sweep**, the local run takes one of each of the twelve kinds in `lib/reach.js` (`KINDS`), plus the newest version.
The summary says how many remain and where they run. This keeps the machine available to the ten threads that share it.

- If you changed only steps, `ci` checks the same selection. The rest run on `main` minutes after merge. [Why CI chooses these versions](CI.md#only-what-a-change-reaches).
- For other changes, `ci` sweeps every affected version before merge.
- Use `--every-version` to see all results locally. Engine tests still cover every version.

| Option | What |
|---|---|
| `--list` | What it would run |
| `--files a,b` | As if only these had changed |
| `--keep-going` | The rest too, after a fault |
| `--seconds 40` | Begins nothing more after so long: the nearest tests and some of the sweeps, for when the machine is full. The last line says how many are left to `ci`, which runs them before anything is merged |
| `--again` | Also what has passed before |
| `--every-version` | The sweeps of every version, where the change reaches more than 16 |
| `--games <folder>` | The code of the games in it reads [every value a server can send](#what-the-games-themselves-read) too, for the versions that are swept. `REFRACT_GAMES` says the same. `ci` doesn't run this for a pull request, only the nightly does. It needs Java 25 |
| `--all` | Everything `ci` runs, on this system |

**Passing checks are shared across worktrees.** The cache key includes the contents of each input file, the compiler and its options.
After an edit, only checks that depend on it run again.

Worktrees also share compiled programs. `--no-line` keeps worktree paths out of generated C, so the same source produces identical C across worktrees.
`CALX_CACHE_MB` lets Calx keep more than its usual 64 programs.

**The engine's tests are one program there** (`lib/test-program.js`). `calx test` takes one file, and builds the whole engine around it. A change in `wire.calx` reaches 270 such files, and started the compiler as many times. So a copy of the engine is written to `build/check/tests` in which a test is a function other modules may call, with one more module that calls them all. That is compiled once, with `-O1`, as five files took most of the time and take a third of it that
way. What Calx checks of a program's memory stays in. The tests of a file run one after another in one process, but for those five. The nearest three files go first and don't wait for a turn in the queue, and all others follow. **What fails there is a fault**: it says which test, where and why, and which `calx test` shows the calls that led there. Only a
test that couldn't even start, as happens on a machine without memory, is run once more by itself. `main` and `--all` run every file by itself, and [a pull request](CI.md#the-engines-tests-as-one-program) does as this does, but there what fails is confirmed by itself.
When the copy doesn't compile, all of them run one by one.

**A Node test that opens a file `reach.js` doesn't know it for is red here too**, as in [`ci`](#what-a-change-reaches), with what to do about it. The check compares what the test opened with what its result is shared by.

**A check that hangs is ended.** One that says nothing for ten minutes counts as failed, and a file of Node tests ends three seconds after its last test, also when one that failed has left a connection open (`lib/ends.js`, here and in `ci`). Until 23 December such a file never ended, and one check stood still for 85 minutes.

**A Node test that fails runs once more.** A few count on an answer within a second, which a full machine doesn't always give. When it passes the second time, the check goes on and prints what it said the first time, so that somebody mends it. `ci` runs each once.

**A sweep whose answers are the same doesn't run again** (`lib/calls.js`, `lib/again.js`). A sweep reads files and what `tools/xlate` puts out, and nothing else, and most of its time goes into reading that. So when one passes, what it asked the
translator is written down with the sum of each answer and of each file it opened. After a change in the engine the new translator is asked the same first. When every answer is the same byte for byte, and the files are too, the sweep would say what it
said, and it has passed. When one differs, it runs. Every version is by itself, so only those that get something else take long.

**Import `minecraft-data` only for what you use of it.** `minecraftData(version)` reads all it has of a version, up to 5 MB, and until 23 December every program of the harness read 80 MB of 24 versions as it began, to put a few packets right. `loadVersion` in `lib/versions.js` reads the one file with the packets, already put right.

**Build the translator with `CALX_LTO=0`** when you do it by hand, as `check.js` does: `CALX_LTO=0 calx build --release --fuel tools/xlate/xlate.calx -o build/xlate`. By itself a release build optimizes the program as a whole when it links, which took 57 seconds
of processors after a change in `wire.calx` and 11 after one in a step, and this takes 3 and 2 (23 December). It gives the same answers and the same count of loop turns, and is a tenth slower. Leave it out when you measure time.

It uses the compiler `ci` uses. When the machine's own `calx` is another release, it fetches that one into the shared folder and leaves the machine's alone. From there `plugin/build.sh` takes it too. For `calx` by hand, call `. plugin/calx.sh` first in that Bash. The folder is `refract-dev` in `%LOCALAPPDATA%` or `~/.cache`, or
`REFRACT_SHARED`: up to 4 GB of programs and as much of compiled files (`CALX_CACHE_MB`), 2 GB of each for the one program with all tests, a compiler, a Calcite, the last thirty plugins, and what has passed. That is 14 GB after a night of ten threads. What nobody has used for two weeks goes by itself, and all of it can be deleted at any time.

**What stays on the disk: nothing but that folder.** Every command that starts a server, a game or a compiler has a temporary folder of its own (`ownTemp` in `lib/own-temp.js`, `refract-run-<process>-…`), which all it starts use too, and which goes when it ends. When it is cut off, the next command removes that
folder once an hour has passed. So copy what you want to keep out of a server's folder, or give the command a folder outside it. A program that writes more than 256 MB is ended and its log says so, and a trace stops there. On 23 December one that never ended wrote 54 GB in three minutes, by a script that had no limit.
**A script of your own needs the same three things**: a time after which it ends what it started, a limit for what that writes to a file, and a `finally` that removes both.

It runs as many at a time as there are processors and memory for, at low priority, and leaves 10 GB of memory to whoever is at work on the machine. The pack build, the games that are asked for their
blocks and the pages that are made for each client leave as much, and run four at a time (`tools/textures/room.js`). GitHub's machines have nobody to leave it to, so there it is 4 GB and as many as there are processors.
Say `REFRACT_ALONE=1` on a machine of your own that has nothing else to do.

On a machine with a queue for long jobs (`REFRACT_QUEUE`, or `cache/orchestrator/heavy.sh` in the reference folder) it takes its turn there by itself when there is much to do, so don't start
it through the queue.

**How long it takes** (22 December, on a machine with 16 threads that others used too): a fault in the step you work on is found after 1 to 3 seconds. Everything a change in `s107_108` reaches, 67 checks with all sweeps, takes 31 seconds after an edit that
changes no answer, and 1 second when nothing has changed. One wrong sound number there, which no test looks at, was found by `sounds.js` after 35 seconds.
Everything a harmless change in `wire.calx` reaches, 1,493 tests and all sweeps, took 40 to 55 seconds on 23 December, and one wrong item number that two files of tests notice, neither of them near it, was found after 15. The first round after Calx or most of the engine has changed takes minutes longer, as all is compiled anew.

### One test, again and again

While you write a test or mend what it found, ask the one program by hand instead of `calx test`:

```sh
node tests/harness/bin/engine-tests.js engine/steps/looks_test.calx a_mob_that   # a file, and a piece of a test's name
node tests/harness/bin/engine-tests.js engine/wire.calx engine/picks_test.calx   # whole files
node tests/harness/bin/engine-tests.js                                           # all of them
```

What Calx has compiled already comes from its cache, so an answer about `looks_test.calx` came after 2 to 4 seconds on 23 December, where `calx test` took 30 to 145 on the same full machine, and all 1,587 tests after 24. Right after a merge of `main` they took 78. It says which test failed, where and why. For the calls that led there, run
`calx test <file> <name>`. For the files of `tools/` and `plugin/` there is only `calx test`. It needs no turn in the queue.

**Nothing here compiles only what has changed.** Calx does that by itself after an edit. Before 29 December 2026 that made a wrong program now and then: when two modules have a type of the same name, as our steps all have a `Store`, it could link a call to the function made for the other one.
Then a function was missing (`undefined symbol`), a block was freed with a size it wasn't allocated with, or a test simply got a wrong answer. [calx#288](https://github.com/ellipog/calx/pull/288) and [calx#289](https://github.com/ellipog/calx/pull/289) mended it, and the Calx in `CALX_RELEASE` has both,
so `calx test` and `calx run` by hand need nothing. **With an older Calx, set `CALX_NO_INCR=1` for them.**
`check.js`, `engine-tests.js`, whatever else builds the translator, and `ci` still set it, because there is nothing to gain: Calx goes over all of the source and takes from its cache what is the same. After an edit in `engine/weight.calx` on 31 December all the engine's tests took 30 and 61 seconds with it, and 39, 52 and 39 without.

## A round of bots

```sh
node tests/harness/bin/bots.js --clients 47,340 --stages dig,use          # short, so it is played here
node tests/harness/bin/bots.js --clients eras --latency 100               # long, so it goes to GitHub with the pushed branch
node tests/harness/bin/bots.js refract-e2e.js --clients reached           # another program of tests/harness/bin
node tests/harness/bin/bots.js --run 51184347770                          # what came of a run
```

plays a round, [survival](#survival-gameplay) unless you name another program, and says in a few lines what came of it: each fault once, with the versions that have it, and one line in the end. Options it doesn't know are the program's.

- **Several servers at a time.** Every stage starts clean, so the stages of a version are shared out over servers of about two minutes each (`lib/survival/parts.js`), and a round takes as long as its machines need, not as long as its stages do one after another.
- **Sixteen servers on a machine** of GitHub's. A bot mostly waits, so four of them left it nine tenths idle. *Measured* on 31 December 2026, 308 stages with `whole_height = true` and 72 with the pack, against the same ones with eight servers the same afternoon: half of them take no longer,
  and nine of ten at most 1.1 % longer, or 1.6 % with the pack (runs 52979016294 and 52974222364). All stages of three versions took one machine 409 s, where two machines took 422 and 408 s. The round with the pack took 166 s and not 258 (run 52980924133), as its servers also have their packs sooner now. What fills a machine is a server that starts, so two start at a time and the others wait for them (`--starting`).
  When all of them started at once, a server took over half a second to answer in up to 10 of 206 stages, nearly always the first one (runs 52271265798, 52274425534 and 52274768394). Now that is 2 of 654, just as with one start at a time (runs 52973208780 and 52977299825), and with eight servers it was 1 in 387.
  So five versions with all stages are 4 machines, where they were 12 with four servers each. `refract-e2e.js` stays at four. What measures time, such as `evening.js` and
  `slowest.js --ms`, has a machine to itself, and a time that a stage of survival tells, such as the longest call of `hoard`, is from a machine that others use too.
- **Here** a round is played when all servers together need twenty minutes at most, which is four or five in all. It builds the plugin from the worktree, once for the same sources, on the Calcite `plugin/get-sdk.sh` names, which it builds once as well, or on
  `REFRACT_CALCITE`. Where the machine has a queue, each server takes its own turn. `--here` plays any round here.
  This plugin is linked without ThinLTO, so it is there sooner after an edit and a tenth slower in the game than the one that is released. GitHub's machines play the one that is released. When you build one by hand to try something, do the same: `CALX_LTO=0 bash plugin/build.sh`.
- **On GitHub** it starts `real-client.yml` for the branch, so what counts is what is pushed, and it stops when something isn't. `--machines` is how many at most, 12 unless you say otherwise, of the 40 that everybody shares. `--no-wait` leaves at once
  and prints the command that fetches the answer. `--github` sends a short round there too.
- **A stage that fails is played once more**, with the trace. It counts as failed either way, and the answer says when it passed the second time: a rare fault, or a machine with too much to do. Play that stage alone before you believe either.

Twelve versions with all stages, 869 in all, take 4.3 hours one after another and took 6.7 minutes on twelve machines, building included (run 51184347770, 22 December).

## Waiting for GitHub

```sh
node tests/harness/bin/wait.js            # the checks of this branch's newest commit
node tests/harness/bin/wait.js 385        # those of a pull request
node tests/harness/bin/wait.js 51181749832    # a run
node tests/harness/bin/wait.js 385 391 51181749832    # several side by side
node tests/harness/bin/wait.js --now 385 391    # how they stand, and why one is red, without waiting
```

Run `wait.js` in the background. Give it several pull requests or runs at once to share GitHub's hourly quota.
Checking for an unchanged result does not count against that quota. Do not write a polling loop.

- By default, it stops at the first failed job for each request or run and prints the end of the failed step. Use `--all` to wait for every job.
- When you mark a draft as ready, GitHub starts a new run on the same commit and cancels the one that is still going. The command follows the new one.
- For a run of `real-client.yml` it does not wait for the last job, `Table`. That one gets a machine after everybody else in line, and what each version has to show is stored before it. The sheets of pictures come with `Table`, so use `--all` for those.
- On success, it prints one line and exits with status 0. On failure, it exits with status 1.
- If you have not pushed the branch or it conflicts with `main`, GitHub runs no checks. The command tells you immediately.
- Just after a push, GitHub can still show passing checks from the previous commit. The command reads the branch's current commit directly.
  If someone pushes again while you wait, it reports an error. Run it again for the new commit.
- A conflict at the end prevents a merge even if every check passed. The command treats that as an error and also flags pull requests without auto-merge.

## Merging main

```sh
node tests/harness/bin/merge-main.js --github && node tests/harness/bin/check.js
```

This merges `origin/main` into your branch, regenerates mapping tables, packs and pages in `docs/` as needed and checks the result.
The script knows which programs to run and in what order from `lib/made.js`. Never resolve a generated file by hand.
With `--github`, quick jobs run locally and [GitHub handles the rest](#on-github).

**How the script resolves conflicts**

- **Generated files.** When both branches changed the inputs, the script rebuilds the output. Otherwise it keeps the result from the side that changed.
  It rebuilds `ENTITIES.md`, `SOUNDS.md` and `ITEMS.md` when Git cannot merge them. `check.js` catches outdated reports.
- **Compatibility pages.** The script [keeps the copies from main](CI.md#the-compatibility-pages) for `COMPATIBILITY.md`, `BLOCKS.md`, `compatibility.svg` and the version table in `README.md`.
- **Two additions at the same spot.** It keeps both, with `main` first. This covers table rows, names on a long line of code and entries in `docs/what-differs.json`, which it sorts by version.
  Review each result it prints. It leaves similar additions for you because one might replace the other. It also leaves other code conflicts for you.
- **Unresolved conflicts.** Fix the files it names and run the same command again. To undo the merge, run `git merge --abort`.

Of the last 200 merges before 23 December, 105 had conflicts, usually in generated files. We replayed seven.
Six matched the committed result in 7 to 37 seconds. In the seventh, two notes changed order and one code conflict needed a person.

Register new generators in `lib/made.js`. A test flags files marked "GENERATED by" that have no entry.

### On GitHub

Building every pack takes 4 GB of memory and 1.5 more for each version it works through at the same time. The machine you work at keeps 10 GB, so there it may be one or two at a time. The measured reports can take minutes.
Use `--github` to run these jobs on GitHub while you work. Multiple branches can build at once.

```sh
node tests/harness/bin/merge-main.js --github         # while merging main
node tests/harness/bin/made.js --github               # what hangs on something this branch has changed, for a commit of your own
node tests/harness/bin/made.js --github docs/ITEMS.md engine/gen/loudness.calx    # those files, by whatever makes them
```

**Commit your edits before running `made.js --github`.** Both commands wait for the run and stage the results.
`merge-main.js` commits the merge. With `made.js`, you commit the changes yourself.

- You can keep working. If you edit a generated file during the run, the script names it and leaves your copy alone.
- If you stop the command, repeat it within a day to resume the same run.
- If a generator fails or writes none of its files, the script reports it and stages the other results.
  Fix the problem and repeat the command. It rebuilds only missing outputs and those affected by new edits.
- Without `--github`, both commands run locally. Name measured reports explicitly with `made.js`. Almost any edit could affect them, so use `check.js` to find stale reports.

**What GitHub receives.** The script pushes a commit built from the index to a temporary `made/…` branch.
It deletes that branch as soon as the run starts. [`made.yml`](../../.github/workflows/made.yml) downloads the games from Mojang on a temporary runner.
It returns only repository files listed in `lib/made.js`. An unexpected file fails the run and stays off your machine. GitHub keeps the results for a day.

## What a change reaches

`bin/reach.js` says which checks a change can turn red, so that nobody has to run the rest. It needs nothing but Node and answers in a quarter of a second.

```sh
node tests/harness/bin/reach.js                                       # this branch and what isn't committed yet, as JSON
node tests/harness/bin/reach.js --files engine/wire.calx,docs/x.md    # these files; --files - reads a list
node tests/harness/bin/reach.js --base <commit> --head <commit>
node tests/harness/bin/reach.js --print tests                         # one field: a list, all or none
```

| Field | What |
|---|---|
| `all`, `why` | Whether it is everything, and the reason for each file. When `all` is true the other fields say everything too |
| `fmt`, `calx`, `tests` | Calx files to format, to check, and with tests to run |
| `sweeps`, `itemTable`, `sweepVersions` | The programs of `ci`'s "Every packet on every version", whether `item-table.js` is one, and the versions they have to look at |
| `sweepSome`, `sweepWhole` | The versions a pull request's sweeps look at, none when it is all of them, and the sweeps that see all of them anyhow ([CI.md](CI.md#only-what-a-change-reaches)) |
| `node`, `harness` | The files with Node tests, and whether there is one |
| `plugin`, `docs` | Whether the native plugin changes, and whether the compatibility pages have to be made |
| `versions` | The versions of Mojang's client that can notice |

It follows the imports and embeds of Calx, the imports of Node and the files a program names in its text (`lib/reach.js`). A name without a folder is the file beside the program, or any that is called so when there is none there, and a link in a page the program writes counts for nothing. A folder that is read by a pattern is in its table `READS`. A step reaches the versions at or below it,
the tests that import it, and those that build the whole chain: 34 of 311 files with tests for `s107_108/entry.calx`, 249 for `engine/wire.calx`. **What it can't judge reaches everything**: a new kind of file, a deleted one, an
import it can't follow, and whatever decides how the checks run (workflows, `package.json`, `calx.toml`, itself).

It doesn't have to be believed. In every run of `ci` the Node tests and the sweeps write down each file of the repository they open (`lib/reads.js`), and `reach.js --verify` turns the run red when a check opened one that it says can't reach it.
What a Calx test reads at run time isn't written down. Only two do, and `READS` or their own text names it.

## Ports

Many tasks run tests on one machine at once, so each gets its own ports. A task name (any
string, such as `steps/s047-107`) or a slot number picks a slot; a slot is 10 consecutive
ports, from 30000 up to 48999. That stays below 49152, where Windows starts to hand
out ephemeral ports, and never touches 25565. Linux hands them out from 32768 on, so there a name picks one of the first 256 slots. A number you pass there should be below 270.

| Port | Role |
|---|---|
| base | The backend server |
| base + 1 and base + 2 | Reserved for standalone tools |
| base + 3 to base + 9 | Spare, for anything else a test starts |

```sh
node bin/ports.js --task steps/s047-107 --check
```

prints the slot and ports, and with `--check` whether each is free. Every tool that starts a
server checks its ports first and stops with an error naming each port that is taken. Two tasks
with the same name collide on purpose; two different names collide by chance about once in 1,900,
and the error says to pick another name or `--slot`.

## validate

```sh
node bin/validate.js --version 779 --state play --bound clientbound --input out.bin
xlate ... < in.bin | node bin/validate.js --version 47 --state play --bound clientbound
```

Reads a stream in `xlate`'s framing (VarInt length, VarInt packet ID, body; no compression),
from `--input` or standard input. Parses each packet with minecraft-protocol's codecs for that
version, state and bound, and prints a JSON report:

```json
{
  "version": { "protocol": 47, "gameVersion": "1.8.9", "source": "minecraft-data", "data": "1.8.8" },
  "state": "play", "bound": "clientbound",
  "total": 3, "passed": 2, "failed": 1, "framingError": null, "ok": false,
  "packets": [
    { "index": 0, "offset": 0, "id": 0, "name": "keep_alive", "size": 2, "parsed": true, "consumed": true, "ok": true, "error": null },
    { "index": 1, "offset": 3, "id": 0, "name": "keep_alive", "size": 3, "parsed": true, "consumed": false, "ok": false, "error": "1 trailing bytes after 1 body bytes read" }
  ]
}
```

- A packet passes only if it parsed **and** every byte was consumed. Trailing bytes fail.
- An ID the version doesn't have in that state fails, naming the ID.
- A broken frame (a length running past the end) is reported in `framingError`, after the
  packets before it.
- `--summary` leaves passing packets out; `--data` adds each packet's parsed fields.
- Exit status: 0 all passed, 1 something failed, 2 usage error or no data for the version.

**Version data.** `--version` takes a protocol number or a game version. Data comes from
minecraft-data (pinned in `package.json`) when it has the version, and otherwise from
`data/supplement/pc/<version>/protocol.json` in the repository, in minecraft-data's layout. A
supplement folder is matched to a protocol by its `version.json` (`{"version": 779, ...}`), or by
its name as a game version. `--prefer-supplement` reads the supplement even where minecraft-data
has the version. `node bin/fixtures.js --list` shows where each protocol's data comes from.

Today minecraft-data covers 47 of the 52 release protocols. 108 (1.9.1) is read from
minecraft-data's `1.9.1-pre2` folder, which carries protocol 108. 776 (26.2), 777 (26.3),
778 (26.4) and 779 (26.4.1) are read from `data/supplement/pc`. So is 485 (1.14.2), whose folder
is a copy of 1.14.1's `protocol.json` (`version.json` says `derivedFrom`, and
data/supplement/README.md has the evidence). Every release protocol has data.

`login-probe` and other tools that need a minecraft-protocol *client* for 485 use
`clientLibrary(485)` from `lib/versions.js`: the 1.14.1 client announcing protocol 485. There is no
real 1.14.2 client library, and a report says "1.14.1 announcing 485".

**What it proves:** that a packet has exactly the layout minecraft-data gives for that packet
name, version, state and bound. It doesn't prove that field values make sense: an out-of-range
block state or an item ID the version lacks parses fine.

## fixtures

```sh
node bin/fixtures.js --version 1.12.2 --state play --bound clientbound
node bin/fixtures.js --all            # every version, state and bound with data, about 5 s
node bin/fixtures.js --list
```

Writes `tests/fixtures/<protocol>/gen/<state>-<bound>.<source>.bin` and a manifest beside it
(`.json`) listing every packet's name, ID, size and source. `gen/` is gitignored: generated
streams are rebuilt on demand, and the same arguments give the same bytes.

`--source` picks the packets:

| Source | Packets |
|---|---|
| `auto` (default) | Real packets (captures, then recordings), then one synthesized packet for each packet type they don't cover |
| `real` | Captures and recordings only |
| `capture` | The committed captures in `tests/fixtures/<protocol>/capture/` |
| `recorded` | PrismarineJS/minecraft-packets recordings |
| `synth` | Synthesized packets only, one per type (`--per-packet n` for more) |

Synthesized packets that move the connection to another state (play's `start_configuration`,
configuration's `finish_configuration`, login's `success`; serverbound `set_protocol`,
`login_acknowledged`, `finish_configuration`, `configuration_acknowledged`) come last, since
`xlate` follows them and would read every packet after one in the new state. Real packets keep
their order.

Every packet is validated before it is written. A real packet that doesn't parse is left out and
listed in the manifest's `rejected`; a type that couldn't be synthesized is listed in
`synthFailures`, and the exit status is 1.

**Recorded packets.** [PrismarineJS/minecraft-packets](https://github.com/PrismarineJS/minecraft-packets)
(MIT; npm `minecraft-packets@1.9.0`) holds packets recorded from vanilla servers with mineflayer.
It covers 16 versions, **play state, clientbound only**: 1.8.8, 1.9.4, 1.10.2, 1.11.2, 1.12.2,
1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.17.1, 1.18.2, 1.19, 1.19.2, 1.19.3, 1.19.4 and 1.20.1
(protocols 47, 110, 210, 316, 340, 404, 498, 578, 754, 756, 758, 759, 760, 761, 762, 763), about
55 to 68 packet types each and 190 to 230 packets. It's fetched into the harness cache the first
time it's needed (`--fetch` does only that), and only the raw packets are kept (12 MB). Every one
of its packets passes `validate`.

**Synthesized packets.** For every packet type in the schema, a seeded generator walks the
protodef type and makes a value: small numbers, short strings, arrays of 0 to 3 elements, a
switch's discriminator chosen from the switch's own cases, counts set from the arrays they count.
The value is serialized with the same codecs `validate` uses and parsed back; only a packet that
parses back completely is kept. All packet types of every protocol with data
synthesize this way. The generator is deterministic: the same `--seed` gives the same bytes on
any machine. Synthesized packets are **structurally valid and semantically random**: IDs need not
name real blocks, a chat string need not be valid JSON. They test a translator's handling of
layout, not of meaning, and a translator may rightly reject one whose values make no sense.

**Committed fixtures.** Only the 26.4.1 capture (`tests/fixtures/779/capture/`, about 160 KB plus
its manifest) is committed: it can't be made on a machine without Calcite, and it's the only real
input for the newest version. Everything else comes back with `fixtures`.

## capture

```sh
node bin/capture.js --task tests-harness
```

Records real clientbound 26.4.1 traffic from Calcite. mineflayer can't speak 26.4.1, but
Calcite's oracle rig has a protocol bot, `src/rig/session.calx` (MIT), which joins as a 26.4.1
client and writes down every packet the server sends. `capture`:

1. builds the bot once from `$REF/calcite` into `tests/harness/.cache/calcite-session/` (it
   copies the sources first, so nothing is written into `$REF`; about 10 s with `calx`);
2. starts Calcite (offline, no forwarding), and from its console puts a cow, a sheep, an armor
   stand, a dropped item, an experience orb, a chest and a sign near spawn;
3. runs the bot's `join` scenario: login, configuration with vanilla's core pack, its view's
   chunks, a walk into the next chunk, chat, an unknown command, leave. While it plays, the
   console sets blocks, fills a row, says something, starts rain, sets the time and summons a
   chicken;
4. converts the bot's record into `xlate` framing, one file per state:
   `tests/fixtures/779/capture/{login,configuration,play}-clientbound.bin`, keeping the first 9
   chunk packets (`--max-chunks`), and writes `capture.json`: each packet's state, ID, size and
   vanilla name, the console commands, and counts by name.

The committed capture has 34 `registry_data`, `update_tags`, the `login` packet, 9
`level_chunk_with_light`, 6 `add_entity`, entity data, moves and motion, block and section
updates, `system_chat`, `player_chat`, `disguised_chat`, `take_item_entity`, `container_set_content`
and more: 835 packets across 56 names. Names in `capture.json` are vanilla's registry names
(from Calcite's `src/protocol/ids.calx`), not minecraft-data's. Only clientbound packets are
recorded. The bot's record is the server's packets as sent, decompressed.

The 26.4.1 capture is schema-checked by `validate` against `data/supplement/pc/26.4.1`.

## backend

```sh
node bin/backend.js --task tests-harness --forwarding --seconds 60
```

Starts Calcite 26.4.1 from `$REF/calcite-server/calcite` in a fresh folder under the system's
temp folder, which is gone when it ends, and prints one JSON line when it's ready:
`{"ready":true,"host":"127.0.0.1","port":42990,"dir":"...","secret":"..."}`.

| Setting | Value |
|---|---|
| Address | `127.0.0.1`, the task's backend port |
| Mode | `online-mode=false`, `enforce-secure-profile=false` |
| World | flat, `{"layers":[bedrock 1, dirt 2, grass_block 1],"biome":"minecraft:plains"}`, seed `refract`, no structures; the bot stands at y = -60 |
| Game | `difficulty=peaceful`, `gamemode=survival` (`--gamemode creative`), `spawn-protection=0`, view and simulation distance 4 |
| Calcite | `heartbeat=false`, `auto-update=off`, `auto-upgrade=false`, `language=en` |
| Forwarding | `--forwarding` (random secret) or `--forwarding-secret <s>`: `velocity-forwarding=true`, `velocity-secret` |

- **EULA.** The tool writes `eula=true` into the throwaway folder, as Calcite's own rig does for
  its scratch servers. Running it means accepting [Minecraft's EULA](https://aka.ms/MinecraftEULA)
  for that test server.
- **Ready** is Calcite's vanilla `Done (…s)!` line followed by the port accepting connections.
  It takes about 0.3 s. The first start downloads 5.7 MB of vanilla data from Mojang, which is
  then kept in `tests/harness/.cache/calcite-cache/` and copied into each new folder.
- **Plugin settings.** `startCalcite` takes the text of `plugins/refract/config.toml` as
  `pluginConfig`, such as `debug = true`. Without it the plugin writes its defaults.
- **Log.** Everything Calcite prints is in `harness-backend.log` in its folder; `--log <file>`
  copies it out before the folder is removed.
- **Cleanup.** On `--seconds`, Ctrl+C, SIGTERM, or the harness exiting or throwing, it sends
  `stop`, waits up to 30 s, kills the process tree if it's still there, and removes the folder
  (`--keep` keeps it).
- **Forwarding.** With forwarding on, Calcite answers a client's login with a
  `velocity:player_info` query and lets the client in only with an answer signed with the secret.
  `selftest` checks this with Calcite's protocol bot.

## bot

```sh
node bin/bot.js --port 42991 --version 1.12.2
```

Joins with mineflayer, offline, as `RefractBot` (`--username`), and runs these stages, each with
a timeout (`--timeout`, default 20 s). A stage that fails stops the rest, which are reported as
skipped.

| Stage | Passes when |
|---|---|
| login | The server's play `login` packet arrives |
| spawn | The bot has a position |
| chunks | Chunk columns around spawn are loaded and the block under the bot is known |
| move | The bot walks east and ends at least 2 blocks from where it started, after 1.5 s for the server to pull it back |
| chat | A message with a random token is sent and comes back from the server |
| blocks | The bot breaks the block 2 east of its feet and sees the block update, then puts dirt in its hotbar the way the creative menu does, places it there and sees the block update |
| inventory | The bot moves the item from its hotbar to slot 9 with a window click, and after 1 s the slot still holds it and the old slot is empty |
| entities | The server's console summons a cow, a sheep (orange, no AI), an armor stand with a name and a dropped stack of 3 diamonds around the bot; each reaches it as an entity of its own type within 12 blocks, and the item's metadata shows 3 diamond |
| container | The console puts a chest holding 5 emeralds in slot 0 two blocks north of the bot; the bot sees the block update, opens the chest, finds a 27-slot window with 5 emerald in slot 0 and closes it; the console then removes the chest |
| weather | The console starts rain and sets the time to 13000: the bot sees the rain start and its time of day reach 13000 |
| sign | The console sets an oak sign reading `refract` / `sign test` two blocks south-east of the bot; its block entity data reaches the bot and the sign's front reads those two lines; the console then removes it |
| tablist | The tab list has an entry for the bot, in creative; the console sets the bot to survival, and both the tab list entry and the bot's own game mode change |
| damage | The console deals the bot 10 `generic` damage: its health falls by at least 8 (peaceful may heal one point before the update) and the server's hurt reaches it as its own entity hurt |
| death | The console kills the bot: it sees its death, asks to respawn (mineflayer does that by itself), gets the respawn and is alive with 20 health on loaded ground; the console then sets it back to creative |
| dimension | `dimension` takes the bot to the End and back, as a portal would: each trip comes as a respawn into the right dimension, then a position, and the block under the bot is loaded and solid (the End's obsidian platform, then the overworld's grass at spawn) |
| explore | The bot sprints at least 32 blocks north and ends on solid ground. The server sends `update_view_position` on 1.14 and newer. Earlier clients must load new chunk rows north of the initial view along the sprint path. |
| stay | The bot idles for `--stay` ms (default 20 s) and stays connected; a stay of 16 s or more must see at least one keep-alive (vanilla and Calcite send one every 15 s), which mineflayer answers |
| leave | The bot quits and its connection closes without a kick |

`blocks` and `inventory` need **creative mode**, which `e2e` sets on the backend. `entities`,
`container`, `weather`, `sign`, `tablist`, `damage`, `death` and `dimension` need the server's
console (`runBot`'s `console` option, which `e2e` gives it for Calcite; `dimension` uses Calcite's
own `dimension`); without one they're left out, so against flying-squid the bot runs the
other stages. `tablist` leaves the bot in survival for `damage` and `death`, and `death` sets it
back to creative. The bot listens for `spawn` from the moment it connects: the server's first health update, which makes mineflayer
emit it, may come before the `login` stage has finished.

`--trace <file>` writes one line per packet the bot sends (`C>S`) or receives (`S>C`): time in
ms, state, minecraft-protocol's name and the fields, shortened (chunks, registries, tags,
commands, recipes and light without fields). It shows the client's side of a failure: which
packet came last before a kick, or what the bot sent twice.

**Parse errors.** minecraft-protocol only prints trailing bytes and partial reads to the console,
so the bot wraps its parser and records every one: kind, state, packet ID and name, size, bytes
read. Errors thrown while mineflayer handles a packet are recorded too, with the packet name, and
so are the errors mineflayer catches itself and reports as bot errors (a chunk it can't decode,
an update for a scoreboard objective it doesn't know); the socket's own errors are not. Any of
either fails the stage it happened in and the run. The JSON
report has `client`, `server`, `stages` (each with `ok`, `ms`, `error`, `detail`),
`parseErrors`, `handlerErrors`, `kicked` and `ended`. Exit status 0 only if everything passed.

## Direct plugin sessions

Build the [plugin](BUILDING.md) first. In `tests/harness`, set
`REFRACT_CALCITE` to the host build with the connection heap, then run:

```sh
npm run e2e:refract -- --task matrix
npm run e2e -- --task quick --clients 1.15,1.19,1.21.4,26.1 --stay 400
node bin/login-probe.js --task login --clients 1.15,1.19,26.1 --plugin ../../build/plugin/refract.calcite
```

The default matrix uses the release protocols in `bin/refract-e2e.js`. Override it with
`--clients` and select another package with `--plugin`. Both e2e commands use the same
runner. The default idle stage lasts 20 seconds. The short example tests disconnect
and cleanup but does not wait for a full keep-alive interval.

The harness installs only the bundle in `plugins/`, checks that Calcite
loaded Refract and runs the bot on the server port. There is no second connection to tap.
Each report includes the bot stages, a clean-leave check and the log directory. A plugin
translation error, a plugin time-budget fault, an incomplete bot session or a missing
clean leave fails the run. Use the separate schema validator to check packet layouts.

`--at-once 4` plays four versions at the same time, each in a process and on a server of its own, on the port slots from
the given one on. `--part 1/2` plays the first of two shares of the versions, for two machines. That is for GitHub's machines, where 13 versions take under three minutes instead of eight. Most of a session is waiting: 20 seconds of it
for a keep-alive. On your own machine leave it at one while others work there.

These bots say no when Refract offers them its pack, so the newer blocks stay the stand-ins the stages know. An offer has to be answered: whoever joins while the packs are made waits
for theirs, and gets no world for 30 seconds if they say nothing. To play with a pack, see [below](#playing-with-the-resource-packs).

Before a test server stops it says how long Refract's calls took (`/profile plugins`): how many, the mean and the slowest, in
the report as `profile`. Calcite takes a call for a fault when it takes too long ([CALCITE_LIMITS](CALCITE_LIMITS.md)), and `--budget 10` makes that
10 ms, to see how near a change comes. The slowest call includes the plugin's own start.

To see what Refract did to a connection, turn on debug mode: [DEBUG.md](DEBUG.md) explains the output
and how to turn a glitch from a real client into a report, and
`node plugin/debug-check.mjs --task <name>` checks debug mode end to end.

For the four clients that previously timed out, run the following from the repository
root. The first command runs three complete sessions per protocol on separate servers.
The second launches all four clients together on one fresh server per round, rotating
their start order for three rounds.

```sh
node tests/harness/bin/refract-e2e.js --task repeated --clients 1.14,1.14.1,1.15.1,1.20.1,1.20.1,1.15.1,1.14.1,1.14,1.15.1,1.14,1.20.1,1.14.1 --out repeated.json
node tests/harness/bin/join-burst.js --task concurrent
```

Each concurrent client must send its own protocol number, spawn, receive chunks,
stay for 20 seconds with a keep-alive and leave cleanly. A translation or budget
fault fails the round. The concurrent run saves logs, traces and reports for
diagnosis. Only the full sessions qualify for gameplay checkmarks.

For the longer translation chains, repeat the test with two groups of seven.
The runner accepts two to ten distinct Mineflayer protocols.

```sh
node tests/harness/bin/join-burst.js --task early --clients 47,107,108,109,110,210,315
node tests/harness/bin/join-burst.js --task later --clients 316,335,338,340,393,401,404
```

For a larger group, use the mixed-version player test. It starts a disposable
offline server and assigns protocols in rotation. It adds one player every
250 ms until the requested count is reached, up to 200. The run stops adding
players on a client failure or if the machine has less than 2 GiB free.

```sh
node tests/harness/bin/multiplayer.js --task group --players 10
```

Every client must load terrain, see every test account on its tab list and
receive the first player's chat message. They then stay for 20 seconds with
keep-alives, and each must disconnect cleanly. Reports include the announced
handshake, stage timings and any translator faults. This measures a gradual
join and idle workload on loopback. It does not measure capacity during
exploration, combat or world generation.

Each bot tracks parser errors on its own connection. The 1.8 dropped item stack
is at metadata index 10. For 1.13.1, the bot uses the block and item IDs from
1.13.2 while retaining the [1.13.1 packet format](../steps/notes/s401_404.md).
The block and item indexes are set on the individual bot.

The login probe tests pings and entry into configuration or play against the plugin.
For a shorter join check on 26.2 and 26.3, run `node plugin/check.mjs` from the root. It reads the
supplement packet IDs, completes a compressed login, answers configuration and teleport
packets and checks for a chunk batch. Use `--bot` to add Calcite's 26.4 session bot.

## Behind Velocity

Nobody needs a proxy to use Refract. For those who have a [Velocity](https://papermc.io/software/velocity) in
front of their server, this checks that players on older versions come through it, and that nobody comes in
without it:

```sh
node bin/velocity.js --task <name>
```

It downloads the pinned Velocity from PaperMC once and checks its checksum. Velocity needs Java 25 (`java`, or
`REFRACT_JAVA`). It starts three Velocity in offline mode, and for each version a new Calcite with Refract and
`velocity-forwarding=true`, all on 127.0.0.1 and the task's ports. Each client then tries four ways in:

| Way | 1.13 and newer | 1.8 to 1.12.2 |
|---|---|---|
| Velocity with the server's secret | Plays, and the server's log has the address Velocity forwarded | Velocity itself refuses it |
| Velocity with another secret | Refused: the data isn't signed with the server's secret | Velocity itself refuses it |
| Velocity in `legacy` mode, which signs nothing | Refused: only through the Velocity proxy | Refused: needs 1.13 or newer |
| Straight to the server | Refused: only through the Velocity proxy | Refused: needs 1.13 or newer |

Every refusal by the server must have its message and its line in the log. The player that is let in comes from
127.0.0.2 and the proxy from 127.0.0.1, so the address in the server's log can only be the one the proxy
forwarded. A client that is still sending as Velocity closes may lose the message to a reset connection. What
Velocity logged that the server answered counts then.

`--clients` and `--stages` choose the versions and what they do once in. `--online-mode` sets `online-mode=true` on
the server, which Calcite ignores behind Velocity. It needs a Calcite with
[#1436](https://github.com/ellipog/calcite/pull/1436): before it, the server closes every older client's
connection without a word.

**A visit through a Velocity in online mode, with two servers behind it:**

```sh
node bin/velocity-play.js --task <name>                  # every version from 1.13 on, about 90 seconds
node bin/velocity-play.js --task <name> --signed         # signed chat, on servers that kept online-mode=true
node bin/velocity-play.js --task <name> --no-pack-url    # without plugin-resource-pack-url
node bin/velocity-play.js --task <name> --own-pack       # both servers have a resource pack that everybody must take
```

A login service of ours stands in for Mojang's, and Velocity asks it (`-Dmojang.sessionserver`). Each player logs in, takes Refract's pack from the server's own address, gets an item whose look is in
the pack, walks and says something. Then `/server second`, where all of it has to work again and nothing may come along, and back, where their things have to be. Both servers must have the UUID of the account
and the address Velocity forwards, and the player the account's skin. A player the service doesn't know is refused by Velocity, and no server hears of them. The bots for 26.2 and newer
can't log in online, so they come through a second Velocity in offline mode.

*Verified end to end* on 23 December 2026 with Velocity 4.4.1 and Calcite 1fe34cec: all 41 versions from 1.13 to 26.4.1. With `--signed` the 37 from 1.13 to 26.1.2: 1.19.3 and newer sign and are heard on both servers,
older ones are told why nobody hears them. With `--own-pack` all 41, and one on 1.16.5 who says no to the pack is sent away.

Mojang's own client goes between two such servers too ([REAL_CLIENTS](REAL_CLIENTS.md#between-two-servers-behind-velocity)). *Verified end to end* on 23 December 2026 on 20 versions from 1.13.2 to 26.4.1
(runs 51199897553, 51202304243 and 51204687047): newer blocks and items had their own look on both servers, before and after each change, and nobody was asked about the pack twice. 1.20.2 loads it again at every
change, without a question. No real account has been behind a Velocity.

**One pack, asked for once.** Velocity remembers the pack a player has and answers for them when the next server offers the same one. So nobody is asked twice, but on 1.20.2, whose game forgets its pack when it changes
server: Velocity lets the server ask again. It then hands the player's answer to the new server and to the old one too, and [step 764_765](../../engine/steps/s764_765/packs.calx) lets that one end quietly.

## Beside a Bedrock bridge

A bridge on the server's own machine, such as [Bedrock Bridge](https://calcitemc.com/store/plugins/bedrock), brings in Bedrock players as players on 26.4.1, whom Refract leaves alone.
This checks that they and players on older versions share a world:

```sh
CALCITE=<exe> bash tests/harness/plugins/build.sh bridge   # once, and after a change to that plugin
node tests/harness/bin/bots.js bedrock-play.js                 # half a minute, with Refract built from this worktree
node tests/harness/bin/bots.js bedrock-play.js --secure-chat   # signed chat, as a server asks for by default
```

**Nothing runs it by itself**, neither `ci` nor the nightly, and `--github` can't, because the machines for bots there don't build test plugins. Whoever changes the login, the chat, who is offered a
pack, or how a player on the server's own version is left alone runs both by hand before the merge. So does whoever prepares a release.

The server is in online mode with strict trust on, and like every server of the harness it listens on 127.0.0.1 alone. The test plugin `bridge` claims Calcite's `local:identity`, as a real bridge does, and a login
service of ours stands in for Mojang's. That plugin checks nobody, so it is for this test only: it lets in the names that `bedrock-play.js` writes into its `config.toml`, and without them nobody. It is never part of `refract.calcite`.

A Bedrock player joins, then the older ones at once, then a second Bedrock player. Everyone has to see and hear the others, and the older ones see where a Bedrock player walks. The first
one leaves, is gone for everybody, and comes back with the same UUID. The older ones are offered Refract's resource pack, and no Bedrock player may be. A name with a period that the bridge doesn't know is refused, on
26.4.1 and through Refract on 26.4. With `--secure-chat` 1.19.2 and older are told why nobody hears them.

`--clients` chooses the older versions, up to 26.1. **No Bedrock client and no Geyser take part**: the Bedrock players are bots that speak what a bridge speaks to the server.

On 23 December 2026, on Windows with Calcite 326e10a2: 101 checks passed with the five versions it takes by itself and 85 with signed chat, and with fifteen others from 1.9.4 to 26.1 it was 432 and 334. On Linux
with `nightly-2026-12-23` both passed too (run 51336713346), and nobody from the bridge got in without `crash-keep-players=false` (run 51336096109). It turned red when Refract was
built to lose steps or a bridge's chat, when everybody was offered a pack, and when a Bedrock player came back with another UUID.

## Through a restart

```sh
node tests/harness/bin/bots.js restart.js --github                     # every version at once, two restarts
node tests/harness/bin/bots.js restart.js --velocity --github          # the same behind a Velocity, from 1.13 on
node tests/harness/bin/bots.js restart.js --own-pack --github          # on a server that has a resource pack of its own, also with --velocity
node bin/restart.js --task <name> --times 0                            # on Windows: the check alone, without a restart
```

Everyone stands on one server, each with diamonds in their hand, a number of their own, and a pig beside them. Then
somebody types `restart`, and the server goes on in a new process, which knows nothing of what Refract knew. Each player must
be on still, stand where the server has them, on grass, hold their diamonds, and see the pig, their neighbour, and in the
tab list every name once and no other. They walk, say something, and a block changes before them. Then it all happens
once more. The one on 26.4.1 goes through it without a new login. Nobody may be offered a resource pack that their game has, and 1.20.2 must be
([why](ARCHITECTURE.md#the-plugin)). `calx test engine/kept_packs.calx` and `calx test engine/steps/looks_test.calx` have the same without a server, with
packs that change, are refused or are taken away as well.

*Verified end to end* on 24 December 2026 on Linux (run 51557022303), on Calcite's `nightly-2026-12-24`: all 52 versions from 1.8 to 26.4.1 stayed through both restarts, and only 1.20.2
was offered a pack again. So did all 41 behind a Velocity. A new process had their connections about half a second after the command, once 3.5, and the last of
them was in the game again within 1.7 to 1.9 seconds, that time 5.8.

Windows has no such restart ([limits](CALCITE_LIMITS.md#what-the-host-controls)). *Verified end to end* there on the same day and build, with 1.8.9, 1.12.2, 1.16.5, 1.20.4, 1.21.4, 26.3 and 26.4.1: each is told
"The server is restarting. Join again in a moment.", and the server stops. Since Calcite 1.0.0 it starts again by itself. With an address to send them to, 1.20.5, 26.3 and 26.4.1 were sent there, and 1.8.9, 1.20.1, 1.20.2 and 1.20.4 told to join again.

On 23 December, behind a Velocity, the one on 1.13.2 was thrown out (run 51212569396) after the first restart, for a call of 21.9 ms:
the list of recipes, which went out as soon as the game said that it had the pack. That list goes a few steps at a time now, and the dearest call of that moment has 0.5 million
loop turns instead of 1.7 ([the slowest call](#the-slowest-call)).

With `--own-pack` somebody of each version comes first, so that Refract makes one pack out of the server's own and its own for those after them. Nobody who has that
may be offered the server's alone. *Verified end to end* on 23 December 2026 (run 51242438734): all 52 stayed through both restarts, and so did all 41 from 1.13 on
behind a Velocity. Only 1.20.2 was offered a pack again. The packs of both have grown since then and take longer to make, about a minute instead of ten seconds, so the check waits up to three minutes for them.
On 24 December all 52 and all 41 were right again (run 51558900773), but both rounds are red for two steps of making those packs that took 10.0 to 11.2 ms, where Calcite allows 10.

## Proving the harness

`npm run selftest` (or `node bin/selftest.js --task <name>`) runs, in order:

| Step | Proves |
|---|---|
| recorded-fixtures | All 16 minecraft-packets versions' recordings pass `validate` (3,358 packets) |
| synth-reproducible | The same seed gives the same synthesized stream, another seed another |
| calcite-backend | Calcite starts with forwarding, holds a direct 26.4.1 client (Calcite's protocol bot) at the `velocity:player_info` query, stops, its process is gone and its folder removed |
| bot-vs-squid | The bot passes every stage but the console's against flying-squid 1.18.2, with a 3 s stay (flying-squid's keep-alives aren't vanilla's) |
| e2e-reports-failure | `e2e` fails, and tears down, when the client can't join: a 26.1 bot on Calcite 26.4.1 without Refract |

Steps that need `$REF` are skipped without it. On the build machine every step passes, in about
45 s.

flying-squid serves only some versions well enough for the whole scenario. 1.18.2 passes every
stage reliably. On 1.20.4, 1.21.1, 1.21.3 and 1.21.4 flying-squid sometimes sends a malformed
`sound_effect` (10 or 11 bytes left over), which the bot rightly reports. On 1.16.5 and older,
flying-squid never confirms window clicks, so `inventory` times out. These are flying-squid's
faults, not the bot's, and they show the bot catching a bad packet by name.

## Which versions the bot can drive

The bot is mineflayer 4.39.1 on minecraft-protocol 1.68.0. Both list the same tested versions,
and **the newest is 26.1 (protocol 775)**:

| Protocol | Game version | | Protocol | Game version |
|---|---|---|---|---|
| 47 | 1.8.8 | | 762 | 1.19.4 |
| 110 | 1.9.4 | | 763 | 1.20.1 |
| 210 | 1.10.2 | | 764 | 1.20.2 |
| 316 | 1.11.2 | | 765 | 1.20.4 |
| 340 | 1.12.2 | | 766 | 1.20.6 |
| 404 | 1.13.2 | | 767 | 1.21.1 |
| 498 | 1.14.4 | | 768 | 1.21.3 |
| 578 | 1.15.2 | | 769 | 1.21.4 |
| 754 | 1.16.5 | | 770 | 1.21.5 |
| 756 | 1.17.1 | | 771 | 1.21.6 |
| 758 | 1.18.2 | | 772 | 1.21.8 |
| 759 | 1.19 | | 773 | 1.21.9 |
| 760 | 1.19.2 | | 774 | 1.21.11 |
| 761 | 1.19.3 | | 775 | 26.1 |

That's 28 of Refract's 52 protocols. minecraft-protocol also lists 1.7, which is below Refract's
range. The bot accepts any protocol minecraft-data has (`--version 1.9`, `1.16.1`, ...), so the
other minor releases may well work, but mineflayer isn't tested on them upstream: a failure there
may be mineflayer's. For **26.2 through 26.4.1 (776 to 779)** the direct runner uses the
[modern protocol client](../../tests/harness/modern-gameplay.md). It runs the same 18 stages
and verifies the handshake on the wire. Calcite's own protocol bot still supplies captures.

## Interactions before movement

Run `node tests/harness/bin/refract-e2e.js --task first-action --clients 47,107,315,404,578,754,768 --dig-first --no-compression`.
This short test tries digging immediately after chunks arrive. It also places a block,
moves the stack, then opens a chest and verifies both player slots using the server's
window contents. An unconfirmed local inventory prediction fails the test. Movement
can still occur automatically, so the s768_769 unit test also checks the exact packet
order after login and respawn. Only full runs can update the chart.

## How long a dig takes

`node tests/harness/bin/dig-speed.js --task dig-speed` lets one bot of each of eleven versions dig at the speed its own game would, by
the block it is shown and what it has been told: a copper chest, which its game digs five times too slowly, a creaking heart, which it digs
five times too fast, stone, and gold ore with a copper pickaxe, which older games have an iron one for and dig four times too fast. The server's console says whether each block is gone when the bot's game says so. `--players 60`
puts more of them on the server, `--latency 100` makes them late, and `--break-speed 3` has a command make all of them dig three times as fast at every block. It prints the ticks with and without the help, how
many packets the help took, how long it took to come, and whether the bot has its own speed back.

On a server with 60 players who all start in the same tick the help came after 55 to 80 ms. It costs two packets a dig, or four with two
effects, and none for a block both sides dig alike. One dig keeps the translator busy for 2 to 11 microseconds in all, in calls that may each take 20 ms. The first dig at a kind of
block takes up to 90,000 loop turns more, to look the block up through the whole chain and in the pack. The player's next ones remember it.

What a player sees is in `tests/harness/scenes/dig-speed.json`, for [Mojang's own client](REAL_CLIENTS.md): the same digs with haste and
mining fatigue of the server's own, under water with and without Aqua Affinity, on a ladder, with another tool halfway, the first hit on a cow after a dig, and an
ordinary block after a dig that was broken off, ended by a change of world, or by death. `digging-speed-changed.json` has a command change how fast the player digs, from not at all to at one click, and asks the
server after each dig whether the block is gone.

`jump-strength-changed.json` does the same with the strength of a jump: up a wall of three blocks and down again, with the server's Jump Boost beside it, on slime and honey, in water, through a portal, after
death and a new login, with weak legs and none. How high each jump went is in the trace, once `trace_skip` in the run's settings leaves out neither `position` nor `position_look`.
`weight-changed.json` does it with a quarter of the weight, twice the weight and less than none: jumps, one after another too, up a wall, off a tower, on a ladder, on slime, in water, with the server's Levitation and Slow Falling
beside it, in the Nether, after death and a new login, and once it is over.

### Clicks on mobs

`calx test engine/mob_clicks_test.calx` sends a click on a mob with a stand-in in the hand, and on a mob shown as another, through the real steps, from
1.8 to 1.21.4, and looks for the stack, the sheep's color and the pig's saddle that have to come after it. What a player sees is in
`tests/harness/scenes/mobs.json`, for [Mojang's own client](REAL_CLIENTS.md): thirteen such clicks, each with a picture. Only the client itself shows
why the engine does this, since no bot changes a mob by itself. Seen before and after:

| Version | Run without | Run with | What the game did by itself |
|---|---|---|---|
| 1.8.9, 1.12.2 | 50976351040 | 50978713394 | Dyed the sheep, saddled and named the pig, took the item, made milk and stew, took the mooshroom away |
| 1.15.2 | 50976351040 | 50978713394 | The same, but for the horn and the mooshroom, and took the ingot for the golem |
| 1.16.5 | 50976351040 | 50978713394 | Took the item it fed, or the ingot for the golem, and made milk and stew |

Mobs a plugin made small are in `tests/harness/scenes/mobs-made-small.json`: a row of them beside a grown cow, all as large as ever and small again, newer kinds, and a hit on a small cow. Run 52209013923 has them as large as
26.4.1 does on 1.8.9, 1.12.2, 1.16.5 and 1.20.4, by the pictures.

A fox and a strider are in `tests/harness/scenes/foxes-and-striders.json`, sitting, asleep, small, warm and cold, and with what a cat or a sheep would take from a click: up to 1.13.2 and 1.15.2 they are a red cat and a red sheep (runs 52218216345
and 52218219982, the second with the pack, at 100 ms).

Newer mobs are in `tests/harness/scenes/husbandry.json`: twenty clicks on ones that an older game shows as another. Without this (run 51197815160) wheat
went into a strider and a camel, cod into an armadillo and bones into a fox, a strider gave milk, and an orange dye colored a goat. With it (run 51199490102) all of that is gone on 1.8.9, 1.12.2, 1.15.2, 1.18.2 and 1.20.4, but for the
hearts over the strider on 1.8.9. Those go since the engine tells 1.8 that nothing was fed (`tests/harness/scenes/hearts-over-the-fed.json`).
The same scene shows what a mob does that comes before its chunk. In runs 51199490102 and 51200592690 the armadillo wasn't there on 1.12.2, and the click went to the ground. The server had sent it before its chunk,
and the client had six mobs in its queue that were gone by then. With `engine/early.calx` (runs 51204926972 and 51204932244) seven mobs wait for their chunk in each game, the armadillo
is there on 1.12.2, and all twenty clicks are right on 1.12.2 and 1.13.2. `calx test engine/early_test.calx` tests who waits and for how long.

`tests/harness/scenes/mobs-come-back.json` is about mobs that a command or a plugin puts 300 blocks away and back beside the player: a cow, a sheep, a pig with a chicken on it, a cow in a boat and an armor stand. Seen in Mojang's own
games, before and after:

| Version | Run before | What came back | Run after | What came back |
|---|---|---|---|---|
| 1.8.9 | 51329194089 | All but the armor stand and the two riders | 51330753748 | Everybody |
| 1.12.2, 1.13.2, 1.16.5 | 51329194089 | Nobody | 51330753748 | Everybody |
| 1.18.2, 1.19.4, 1.21.1 | 51329873748 | Nobody | 51330753748 | Everybody |
| 1.14.4, 1.17.1, 1.20.1, 1.20.4, 1.20.6 | | | 51330753748 | Everybody |
| 1.21.3 | | | 51330753748 | All but the two riders |
| 1.21.4, 1.21.8, 26.4.1 | 51329873748 | All but the two riders | | |

From 1.21.2 on Refract leaves these mobs alone, and 26.4.1 itself loses the riders the same way with no Refract between it and the server.

`tests/harness/scenes/mobs-stay.json` is about mobs that stand still while the player takes the resource pack in the world, and Refract has the chunks come once more: a cow, a sheep, a villager, an armor stand, a pig in a boat,
two item frames and a painting. Before (run 51623713713) all of them were gone on 1.8.9, 1.9.4 and 1.12.2, and only a sheep that came later was there. On 1.13.2 they stayed. Now (runs 51623732082 and 51625293380) they stay on all of them. The player's own body, seen from behind with F5, went too
(run 51619936538, on 1.8.9 and 1.12.2), and stays now (run 51628078686).

The name and the stew stayed even so, because nothing sent afterwards takes them back. Since a trial key is shown as leather and a shelf mushroom
as rabbit hide, both are gone too, with the packs and without (runs 50981907506 and 50982712896).

### Looking through a spyglass

`calx test engine/steps/spyglass_test.calx` has every version up to 1.16.5 look through one in either hand, while others use theirs, while the player flies and while the
server changes the player's speed, and looks at the walking speed the client gets. `holding` does it with bots.
`tests/harness/scenes/spyglass.json` shows what comes of it in [Mojang's own client](REAL_CLIENTS.md): a wall 24 blocks away before, through the spyglass, after it is let go,
with another item in the hand, and twice more in flight. In run 51213634754 the wall fills the view of 1.8.9, 1.12.2, 1.14.4 and 1.16.5 for as long as the
button is down, and at no other time.

### Clicks on a slow connection

`calx test engine/steady_test.calx` sends clicks and the server's answers through the real steps for eight clients from 1.8 to 1.16.5. An answer that says what
the client shows is kept back. One that differs, or crosses a change of the server's own, goes to the client. `calx test tools/datagen/stacksizes.calx` tests the table
of how many of an item go in a slot.

`steady-clicks` measures it with bots. The longest an older picture was seen in one kind of moves, 150 ms apart, in milliseconds:

| Moves | Without, 200 ms there and back: 1.8.9 / 1.12.2 / 1.16.5 | With |
|---|---:|---:|
| one click | 0 | 0 |
| pick up and put down | 527 / 551 / 547 | 0 |
| halves and single items | 741 / 698 / 702 | 0 |
| drag, of which one never began | 341 / 297 / 359 | 0 |
| shift click | 897 / 888 / 1144 | 0 |
| number keys | 898 / 930 / 896 | 0 |
| double click | 373 / 344 / 369 | 0 |
| sorting | 1086 / 1143 / 1045 | 0 |

With 100 ms there and back it was at most 176 ms, and most kinds never did it.

With the pack a newer item that stacks goes as a tool from 1.9 to 1.13.2, which that game would never stack. A slot takes 64 of it all the same (`Slot.getItemStackLimit`, read in the jars of 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4 and 1.16.5),
but until 28 December 2026 `guess.calx` gave no answer for one. With `--packs` an older picture then stood for 1199 to 1250 ms on 1.9.4, 1.11.2, 1.12.2 and 1.13.2 in the kind "sorting stand-ins", with 200 ms there and back (run 52234720295),
and for 379 to 506 ms on three of them with 100 (run 52234715216). Now none ever does, with 100 or 200 ms (runs 52235691968 and 52235696720). Mojang's own 1.12.2 showed the same in `quick-stand-ins.json` with 100 ms each way (run 52235708123): what had been put down lay in its old place again. Now every picture of 1.9.4, 1.12.2 and 1.13.2 shows what was clicked (run 52235705037).

From 1.21.5 on only stand-ins did it, for which there is the kind "sorting stand-ins": six stacks of items these versions lack.
With 200 ms there and back an older picture stood for 1450 ms on 1.21.8 and 1252 ms on 1.21.11 (run 51065827532). With `engine/checksums.calx` none ever does (run 51065081087).
`calx test engine/checksums.calx` compares the checksums with 17 the 26.4.1 jar made, and `calx test engine/steps/stand_in_test.calx` clicks on every item a client
from 1.17.1 to 26.3 has a stand-in for. `tests/harness/scenes/quick-stand-ins.json` shows it in Mojang's own client.

From 1.17 on a filled bundle did it too, as the server can't match the checksum of what is in one. `quick-bundles.json` sorts four of them with eight clicks, with 100 ms each way. While the checksum went up (run 51073014974) none of 1.18.2,
1.21.1, 1.21.8 and 1.21.11 had all four where they were put: a click was left out, and the next one met a bundle still on the cursor. Without it (runs 51078332605, 51079266426 and 51567712357) all of them do, and every picture
shows what was clicked, and of 1.17.1, 1.20.1, 1.21.4 and 26.3 too.
`quick-bundles-filled.json` fills two bundles and empties them with ten clicks. While the checksum went up for such clicks (run 51567724735) 1.18.2, 1.20.1, 1.21.1 and 1.21.4 left out clicks, and stone or logs ended elsewhere.
Now (run 51567712357) all eight versions have everything where it was put. The bots' kind "filling bundles" saw an older picture for 748 to 848 ms on each of nine versions from 1.17.1 to 26.3 with 200 ms there and back
(run 51568304081), and none on twelve versions now (run 51568288065). For bots there is the kind "sorting bundles" in `steady-clicks`: with 200 ms there and back an older picture
stood for 1956 ms on 1.21.8 and 1976 ms on 1.21.1 without it, and none ever does with it.

What a player sees is in `tests/harness/scenes/quick-clicks.json`, for [Mojang's own client](REAL_CLIENTS.md): four stacks sorted with eight clicks, a picture after each,
with 100 ms each way. Without (run 51014371823) the window of 1.8.9 jumped back between the clicks and the dirt ended in the wrong slot, and 1.16.5 swallowed the last click.
With (run 51020248875) every picture of 1.8.9, 1.12.2 and 1.16.5 shows what was clicked, and the server has all four stacks where they were put.

`every-click.json` does the same with shift, the right button, a drag, number keys, a double click and the key to throw, and opens the chest again at the end.
Every picture of 1.8.9, 1.12.2, 1.13.2 and 1.16.5 is right with 100 ms each way (run 51053763559), and of 1.14.4 too (run 51026132501), and the chest looks the same
when it is opened again.

The kind of fault to look for is a click after which the server has just what `guess.calx` says while the game shows something else, because no one tells then. A pumpkin
on 1.9 to 1.12.2 is one: a shift click in the player's own window puts it on their head, and the newest game leaves one without a face in the hotbar. So that click has no guess. `own-window.json`
shift clicks a stack, both pumpkins, a helmet and a shield there: with 100 ms each way every picture of 1.8.9, 1.12.2, 1.13.2 and 1.16.5 is right (run 51050868015).

## Translation audit

Run from `tests/harness` with the same host and bundle as the direct tests.

```sh
npm run e2e -- --task scan --translations --out scan.json
npm run e2e -- --task focus --translations --clients 1.21.10,1.21.1,1.20.4
```

The scan starts a fresh local Calcite server per protocol and checks login, spawn,
chunks, digging and placement, inventory, entities, a chest and logout. It cannot
update the chart. Full 18-stage runs include the same audit. A failed audit blocks
a green join even if the bot reached Play. Encrypted local-session clients through
26.3 also run the audit. Calcite's 26.4 and 26.4.1 session bots have separate
online checks. The direct tests audit both of those releases too.

Inspect `clients[].translations` in the summary or `translations` in each
`report.json`. Counts show what arrived. Issues identify the registry, entry,
field and unresolved value when available. The runner continues through the
matrix and exits nonzero on failure. For example, on the old bundle the 1.21.10
bot loaded chunks while the game rejected seven wolf variants. The audit flags
`minecraft:wolf_sound_variant` with missing fields including `whine_sound`.
Fix the first step where the target format changes and test both sides.

- From 1.16, inspect registry data at Play login. From 1.20.2, collect
  configuration through `finish_configuration` instead. Check registry membership,
  duplicates, missing data, required fields for selected codecs (dimension types
  among them, as the client jars list them), sound names, trim items and armor
  keys. Tests must decline known packs to see the data.
  Inline sound resources can be valid without a matching registry entry.
- Check configuration tag targets against synchronized and built-in registry IDs.
  In Play, check distinct block update states, slot and window items, and spawn
  types. Before 1.14, object and mob spawns use separate ID lists.
  Zero means no such ID was inspected. Valid IDs can still represent the wrong
  object. The gameplay stages check specific outcomes.
- Sound names come from minecraft-data or the supplement. For missing or stale
  lists, regenerate differences with `node bin/sound-deltas.js <root> ...`.
  Each root contains `<release>/generated/reports/registries.json` from vanilla
  data generation. Run `npm test` after regeneration.

This covers the default server data and exercised packets. Custom packs, all
possible item components, every chunk palette and every game interaction remain
outside its coverage.

## Survival gameplay

`refract-e2e` plays in creative on peaceful, where a block breaks on the first click and nothing is
used up. This suite plays in survival on easy and checks after every stage that the client and
the server agree on the whole inventory and on every block the stage touched.

```sh
bash plugin/build.sh
cd tests/harness
npm run survival -- --task <name> --clients 47                  # one client, about two minutes
npm run survival -- --task <name> --clients 1.8.9,26.1 --stages dig,drop
npm run survival -- --task <name> --jobs 4 --out survival.json  # every client the harness can drive
```

[`bots.js`](#a-round-of-bots) builds the plugin, plays a round of it here or on GitHub, and sums it up. Use that unless you want the program itself.

Each client gets its own server with the plugin installed as in "Direct plugin sessions".
`--jobs` runs several servers at once on neighbouring port slots, each with a process of its own, and shares the stages of a version out over them. `--starting` says how many of them start at the same time, two unless told. `--part 2/6` plays one of six machines' share. Mineflayer plays 47 to 775, and the scripted
client of [modern-gameplay.md](../../tests/harness/modern-gameplay.md) plays 776 to 779. This suite is not
part of CI: it needs a Calcite executable and takes about two minutes per client, and six
with the thirteen stages from `storage` on.

### What each stage proves

| Stage | Passes when |
|---|---|
| `dig` | Every block breaks after the time the client itself needs, is gone on the server within 1.2 s and stays gone on the client for a second. Birch and oak logs and planks by hand and every other wood with an iron axe; leaves of every kind, soil, glass, wool and plants by hand; stone and ores with an iron pickaxe. |
| `new-blocks` | Nineteen blocks the client may be shown another for, such as a lantern and an amethyst cluster, are dug with the button held. Each is gone on both sides within four seconds. So are three in a row. A lantern the player clicks in passing stays, on both sides. |
| `one-click` | The player clicks once on eight small blocks, such as a lantern by hand and with a pickaxe, amethyst, a rod and bamboo, and digs the dirt beside it at once. The dirt goes, and the block is in sight again and stays, on both sides. Then the button is held: the block is gone when the server's own time for it is up, no more than 0.6 s later, and the client breaks it by itself once at most. Afterwards dirt takes the client as long as before. A candle, which the server needs three ticks for, goes with the click. Then three lanterns without letting go, and three candles a quarter of a second apart, of which none is in sight again. Last the button is held at a copper chest, with a golden axe and so much haste that a chest breaks at one click: the client may break it three times at most, and digs at its own speed afterwards. Mojang's own client plays `tests/harness/scenes/one-click.json`, and `button-held.json` for that chest. |
| `water-plants` | From 1.9 to 1.12.2 with `--packs`: kelp, seagrass and one and four sea pickles go at a click on the sand behind them and at a swing that hits nothing, the sand stays, what falls from them lies there, and the player is told once that grass or slime breaks. Not at a click beside them, and on 1.8 and without the pack, where the player doesn't see them, never. A dig at the sand goes on as before. From 1.13 on it is skipped, as the game aims at them itself. Mojang's own client plays `tests/harness/scenes/water-plants.json` |
| `block-looks` | Only with `--packs`, and on versions whose pack has blocks. Every state that has its own look, and every real one that lends its own, reaches the client in a chunk as the pack expects. One with displays over it is what the client has under those, for who is near. One block for each kind of borrowed state is placed by the player, shows its look, and is gone on both sides within four seconds of the dig the client thinks it takes. Up to 1.18.2 two blocks the client changed by itself, the first by one it placed or by a piston out of reach and the second by the first, are put right. |
| `block-displays` | Only with `--packs`, on 1.9 and newer. One block of each kind that is shown by displays: as many displays as can be seen from the front, from above and from behind, none once it is dug, and all again after a way off and back and after a visit to the Nether. From 100 blocks away those in a chunk the client still has keep their displays, and armor stands are gone. From 160 there are none. What the game puts off the middle of its place, as it does with a flower, has them there too. The crossed planes of a crystal or a flower come almost flat, so it looks at how far their display stretches them. A spectator keeps them up to 1.16.5, where the pack hides the stands, and has none from 1.17 to 1.19.3. A floor of 2,304 such blocks gets at most 1,024 displays or 512 armor stands, and at least nine tenths of them. |
| `light-marks` | Five light blocks, one of them in water. With `--packs` on 1.9 to 1.16.5 each has [a mark](LEGACY_TEXTURES.md#the-mark-of-a-light-block) with its own brightness while the player has a light block in the hand in creative: after choosing the slot, after the server put one there and after the player's own game moved one. There is none with another item in the hand, in survival or 40 blocks away, none is left over a block that is gone, and all are back after a visit to the Nether. The one in water rides something far away. On 1.9 to 1.13.2 a stand shows it, and looks at the player from where they stand. On any other version, and without the pack, there is never one |
| `cages` | Seven spawners, each with a mob, among them ones an older game calls otherwise or lacks: the client is told of a mob its game has, and of the right one. A trial spawner is empty while it has no mob to send, has its zombie while it waits and while it fights the player, and is empty again after that. A vault has the item it shows while the player is near and nothing when they went away. The newer games get their own data. `tests/harness/scenes/cages.json` has Mojang's own games show it. |
| `whole-blocks` | Only with `--packs`, on 1.8. One of each way a [whole newer block](LEGACY_TEXTURES.md#whole-blocks-on-18) has its pictures: a stand over each side that can be seen, from the front, from above and from behind, with the right item on its head and turned the right way, and none over anything else. None is left over a block that was dug, pushed by a piston or blown up, nor from 100 blocks away, and all are there again after the way back and after a visit to the Nether. Other armor stands wear something else than an item that carries a picture. A wall of 1,024 such blocks gets 256 stands at most, and the same ones while the player steps to and fro. |
| `build-on` | Only with `--packs`, on 1.8, where a stand is in the place beside each side of a [whole newer block](LEGACY_TEXTURES.md#whole-blocks-on-18) and the game itself puts no solid block there. The player uses stone in the air, as that game does then, and looks at each of the six sides, at the ground before a wall, and on a floor of such blocks at a fence, a wall, a pane and a torch. One stone goes down each time, one is gone from the hand, the player sees it and hears it once. None goes down beside an older block, after a click on a pig, where a pig stands or with a stick in the hand. Mojang's own client plays `tests/harness/scenes/beside-newer-blocks.json`. |
| `tripwire` | The player puts up two hooks and three pieces of string, walks into it and out on the other side, cuts it with shears, puts it up again and tears it by hand. The server has it as in the game: the hooks are pulled by the player and by the torn string, not by the shears. The client shows each state as the pack expects, and never one that is a newer block to it. With `--packs`, where a shelf mushroom has its look, the player also places one, clicks it with a block in hand, digs it, hears it break once, and walks past it where it hangs at the feet and at the head, without being put back. |
| `stand` | The player walks over fifteen blocks in the floor and into twenty-one in the way, each one a kind the client may have another shape for, with that client's own boxes, and climbs a ladder. The server never puts them back. |
| `walk-through` | The player walks, runs and jumps through what an older game has nothing small and solid for: a lantern, candles, amethyst, a rod, bamboo and a sign on a wall, alone, hanging, in a row, in a narrow passage and under a low ceiling. The server doesn't put them back, but for once under the ceiling, and has them where the client does afterwards. 1.8.9, 1.9.4, 1.12.2, 1.13.2, 1.14.4, 1.15.2, 1.16.5, 1.18.2, 1.19.4, 1.20.1 and 1.21.11 pass it and `stand` (run 51186063751), and six of them with 100 ms there and back (51186069182). The bot for 26.1 and newer knows no walls and skips both. Mojang's own 1.8.9, 1.12.2, 1.14.4 and 1.16.5 play `tests/harness/scenes/small-blocks.json`. |
| `soft-ground` | What a block does to who stands on it can depend on the player, and then no table of shapes says what comes of it. The player walks onto powder snow, falls seven blocks into it and jumps in it, without and with leather boots. They climb scaffolding where it is a ladder and stand on it, stand on a dripleaf until it tips, on 1.8 walk against a shulker, fall and jump on it and stand there as it goes, walk over honey, slime, soul sand, blue ice, mud and copper trapdoors and fall four blocks on them, go through a copper door, and stand in bubbles. The server never puts them back and has them where the client does afterwards. Up to 1.12.2 the bot takes the upper half of every open door for closed, an oak door's too, so it tries none there. It knows neither the scaffolding nor the hanging vines of 1.14 and newer. The one for 26.1 and newer doesn't fall and skips all of it. |
| `newer-lights` | Newer blocks are put down: a candle and four of them, and vines with berries that are then picked. Up to 1.13.2 it is a campfire in place of the candles, with the pack one and two candles too, and there the chunk has to bring the block just as it stays, or the game would work its light out again. From 1.17 to 1.20.2 it is an oxidized copper bulb alone. The client gets the server's light at the block and one and two blocks beside it, within four seconds, and within eight up to 1.13.2. The bot works out no light by itself, so what a game makes of it only the [scenes](#the-light-of-newer-blocks) show. From 1.20.3 on it is skipped. |
| `steer-through` | The same on what the player steers, from 1.9 on: a horse, a camel and a pig go over a lantern, candles and amethyst and around what hangs or stands higher, and a boat goes around a lantern over the water. The server doesn't put them back, but for once where there is no room on top of the block, and has them where the client does afterwards. A game that has the block itself is left out, because the bot rides through everything. |
| `refused` | A dig outside the world border leaves the block where it was on both sides. So does a dig that reaches the server when it has just teleported the player out of reach, and up to 1.18.2 a stone put down like that is gone again. |
| `pickup` | The drop reaches the client as the item the server dropped. The bot walks to it, the pickup animation names the bot, and the stack lands in the server's slot with the right count. A second log joins the first. |
| `drop` | One item and the whole stack with the drop key, the cursor's stack and one of it with a click outside the window, and a stack from outside the hotbar. The server loses exactly that many and the client sees them on the ground. |
| `names` | Fifteen items that shared an ID before 1.13 are the right variant. Custom names, lore and damage arrive in the form that version reads, in the server's colors and styles. A stand-in's name has the color of the real item's rarity. The same item given twice is one stack. |
| `place` | Six blocks are placed, stay for a second, and cost one item each. The count in the hand never jumps up again in between. |
| `fire` | Fire and soul fire go out on both sides, by the click that version makes: up to 1.15.2 on the top face of the block below, from 1.16 on the fire itself. |
| `teleport` | A walking player is teleported six times and stays there. The server refuses none of the moves the client sent before it heard of the teleport. |
| `teleport-kinds` | Moved by a distance, three times at once, to where the player already stands, off a minecart and right after a respawn, on foot at the time where that can be. The server refuses no move, both sides have the player in the same place, and the next two blocks on foot arrive. |
| `newer-texts` | Texts with what came after 1.20.4 in them arrive and leave the player in the game: hovers with a spear and a mace, buttons for a dialog and a plugin, a picture, a head and a key, in chat, in a title, on a sign, as a name and in a dialog. So do four deaths, by a bogged, a parched, a breeze and a creaking, after which the player respawns. |
| `hotbar-line` | A line of a plugin over the hotbar has its three colors where the client draws it: in the letters of a chat message up to 1.10.2, which is all that game draws of it, and as a text from then on. A line without anything in it arrives and leaves the player in the game, and a click on a locked chest says so there. |
| `newer-potions` | Five potions, an ominous bottle and honey that some game or other lacks: wind charging, an arrow of infestation, a freezing one to throw, a cloud of the turtle master, and one a plugin put together that never ends. The two bottles are potions up to 1.14.4, with the color of what is in them, but honey on 1.9 to 1.10.2 (`honey-and-omens-in-bottles.json` in Mojang's own game). The name, the color of the bottle and each line are what they should be, each word read out of the language the client's own game has. In creative mode the player moves them, and the server has the same potions afterwards. |
| `menu-items` | A chest like a plugin's menu: a pane and a mace without a tooltip, a sword with a name, two lines and nothing of a sword's, a disc without what is on it, and a stick without its lore. The client's stack leaves out what the server hides, in the way its game has for that. In creative mode the player moves them, and the server has the same stacks afterwards. `read-a-menu.json` is such a menu for [Mojang's own client](REAL_CLIENTS.md). |
| `text` | An advancement and seven deaths, alone, by a mob and on the run from one, show no translation key the client's own language file lacks, and no key as plain text. |
| `question` | Up to 1.21.5 a dialog with two texts to write, a choice and two buttons opens as a book. The bot clicks in it, writes one text in an anvil and the longer one in the chat as a player would, the book opens again with each answer, the hand is as it was, the server hears both in the command the button runs, and words of an older question do nothing. Then one comes while a chest is open, and the server still takes clicks in the inventory. Mojang's own client plays `tests/harness/scenes/question.json`. |
| `commands` | The player, an operator by then, types about 95 commands: what one does on an ordinary evening, scoreboards, teams, boss bars, data and ticks, and a mistake in each. Every one is answered, and no answer shows a key as in `text`. |
| `kick` | A second player is kicked, banned while playing and refused at login, and each time told why, without a key as in `text`. |
| `substitute` | An item the client does not have looks the same in a slot, on the ground and after a pickup, merges, and can be placed. |
| `window` | A number key swaps two stacks, and a log becomes four planks in the 2x2 grid. |
| `guesses` | A client up to 1.16.5 shows three wrong stacks before a click, and nothing it sent has told. The answer to a click on one of them puts all of them right. After the other kinds of click, from the left button to a drag, they are right once the player closes the window, and the server has as many items as before. |
| `crossing` | The server changes a stack just as the player clicks it, and the bot hears of it only after the click. Five kinds of click leave client and server with the same stacks. |
| `fast-clicks` | Seven quick clicks, sent without waiting for the server's answers, leave no stack behind on the cursor. Nine tries each with a plain stack, a named one and an item that clients up to 1.21.8 show as another one. The report has how often the cursor changed on the way, and what into. |
| `steady-clicks` | Eleven kinds of moves in a chest, 150 ms apart, as a player makes them who sorts it. The report has how often and for how long the client showed an older picture, and the client and the server have the same stacks in the end. Play it with `--latency`. |
| `use` | Bread fills the food bar and one is used up; an axe loses one point for one log. |
| `sneak` | The server and a second client see when the player sneaks and sprints, and when they stop. Sneaking places a block on a crafting table and a chest and opens neither; without it the table opens. The sneak key gets the player off a minecart, a boat and a horse, and they don't sneak afterwards. |
| `fight` | A charged iron sword does 6 damage to a cow and sweeps 1 off the chicken beside it, three times, and the client is told that the cow was hurt. After a zombie's blow both sides have the same health and the player is pushed. A wind charge that hangs in the air flies off when the player hits it, and one that bursts beside them adds the same push to their motion as in the newest game. |
| `blows` | An iron sword out of a jump does 9 damage to a cow, half as much again as from a stand, and a second player sees the stars. A hit at a run throws the animal further. A mace from five blocks up does far more than its own damage, and its owner isn't hurt by the fall. The second player hits the bot, which loses health, is pushed and is told so, and sees it die and come back. |
| `shield` | A shield in the main hand, and one in the off hand, stops a blow from the front while the button is down and none afterwards. A second player sees it raised. An axe knocks it aside for five seconds, and the client is told. On 1.8 the button of the sword does it. |
| `beside-a-spear` | From 1.9 to 1.21.10: a client can't raise the shield in the other hand while it holds a spear, and it can again, and the shield stops a blow, once the spear is in another slot, thrown away, in the other hand, moved by a click, taken by a command or broken, and after a death and in another world. Up to 1.21.4 an axe that hits meanwhile still has the shield rest for what is left of its five seconds (`engine/steps/s777_778/hand.calx`). `from-a-spear-to-the-shield.json` and `what-becomes-of-a-spear.json` in `tests/harness/scenes/` show it in Mojang's own games. |
| `missiles` | An arrow from a drawn bow, one picked up again, a snowball, an egg, an ender pearl, a bottle of experience, a wind charge, a splash and a lingering potion fly for the client and a second player, do what they should and leave the hand. A fishing line hangs on the player, takes hold of a cow and pulls it. |
| `effects` | Every lasting effect, one at a time, shows under its own name with its strength and time and goes when it is cleared. An effect the client lacks doesn't become one that changes how it moves, sees or digs; Darkness as Blindness is meant, which comes and goes. An effect without an end doesn't run out. |
| `mob-looks` | Thirteen boats and rafts have their own wood, and one of a wood the client lacks has the wood its boat item gets. 1.8 has only the oak boat. Each points the way it does on the server. On 1.20.6 and 1.21.1 a young dolphin, squid and glow squid and a small and a large salmon have their size, and the young ones grow up. What stands in for a copper golem (1.20.5 to 1.21.8), a shulker (1.8), a resting fox (up to 1.13.2) and a frog of each kind (up to 1.18.2) has its size, seat or colour. Up to 1.12.2 cod, salmon, tropical fish and pufferfish are their items, which go where the fish go and are gone with them. With `--packs` 1.9 to 1.12.2 have models of them instead, on armor stands nobody sees, others for each kind, which do the same. |
| `joins-by-mobs` | With `--packs`: three players join at once beside a copper golem and a fox that get another thing into their hand in every tick. One says no to the pack, one yes, and one yes after three seconds. Nobody is thrown out, and in the end each mob has in its hand what the server says, or its stand-in has nothing where Refract draws the mob itself. Such mobs also stand where the bot comes in as the first player of the server, for whom Refract still has to read how their parts are joined. |
| `mannequin` | A mannequin with a name, a skin, a sword and a helmet is a player for a client before 1.21.9: with the skin, both things and the name, and a new name when it gets one. From 1.9 on the name is over the line, on an armor stand, and the line is on one too or on a potion cloud, or is the figure's own name on 1.15 to 1.19.3. It crouches when it is told to. It is hit and loses health. It isn't in the list of players: from 1.19.3 on never, and before that not once the player has looked at it for some seconds. Nothing is left of it when it is gone, and one without a name shows none. What it looks like is in `tests/harness/scenes/mannequins.json`, and with the skins of real players in `mannequin-skins.json`, for [Mojang's own client](REAL_CLIENTS.md). |
| `hidden` | Only when asked for, as it needs the test plugin `shown` on the server: `bash tests/harness/plugins/build.sh shown`, then `--stages hidden --beside build/plugin/shown.calcite`. The plugin leaves another player out of the player's list. They are gone from it, stay in the world, and are seen again after they were far away. Before 1.19.3 that takes an entry in the list for a moment, and the player's own never goes. |
| `lines` | Only when asked for, with the same plugin. It adds two lines to the player's list, each with a place, and then moves the first below the second. The client's own rules put them in that order, above all players. |
| `floating-text` | A text display of two lines reaches 1.19.4 and newer as itself. An older client has an invisible stand for each line, with the line as a name that always shows, at the height 26.4.1 draws it. Other text, text that is too wide, a move, a transformation, a ride and the end of it follow. With `--packs` 1.16 to 1.19.3 have it at twice the size, with a shadow, without a box, and at half the size over a cow. Mojang's own games show it in `tests/harness/scenes/text-in-sizes.json`. |
| `displays` | Before 1.19.4 a block display is a stand that wears the block, with the middle where the display has it, also at half the size, moved and turned, and one display carries another. An item display is a dropped item that hovers there. From 1.19.4 on the client has them itself. |
| `click-areas` | An `interaction` takes both mouse buttons wherever the player aims at it: one block, around a barrier (which would take the click if nothing stood out from it), three by three, as big as a player, and the upper one of two flat buttons. Nothing of it is beside it or above it. An ender pearl in the hand stays there. On a display it goes along, and on a cow and a chicken it is on top of them and takes nothing that is meant for them. Who sits on it is as high as for the server. Before 1.19.4 the bot aims as that game does, at the entities it has. |
| `cushion` | A right click on a cushion sits the player down, for the server and the client, the sneak key gets them up, and a hit breaks it. The bot aims at what its version has there: the cushion, an `interaction`, or before 1.19.4 a falling carpet. Then it puts one of sixteen down by hand, an armor stand with the pack from 1.14 on and a carpet without, and is refused at the side of a block. Sixteen versions from 1.8.9 to 26.3 pass it with 100 ms there and back too (run 51077940422). |
| `swing` | A second client sees the player's arm move once for a click into the air, a hit, a placed block and a dropped item, and again and again while the player digs. Once too for bone meal and for an animal that is fed, with bots that answer a swing as their games do, and up to 26.2 the player's own game isn't told of the first, which it does by itself on all but 26.1. Play it with `--latency 300` as well |
| `mob-names` | 21 mobs, from a cow to a frostbite. One the client lacks comes with its real name, and not as a name that always shows, but for four that 1.8 shows as something harmless or as an enemy, where a stand over the mob has the name too. That one is gone while the mob is ridden, invisible, or in a team that hides names, comes back, and goes with the mob. One it has comes without. A name tag wins, before and after the client meets the mob, and the real name returns when it is taken away. A cow named after a zombie is called that on every version. |
| `riders` | A chicken on a pig, a cow in a boat, two in a boat and two on a camel sit where they should as they come into view, go along when what they sit on moves, and sit there again when they have been away. |
| `vitals` | Health, max health, extra hearts, food, experience, air, armor points and speed are the same on both sides when the player is hurt, fed, given levels, dressed or put under water. |
| `worlds` | Through a Nether portal, an End portal, the credits and a death. After each the client has the place, the bars, the attributes, the effects, the game mode and the items the server has, stands on loaded ground, and the server follows it again. |
| `modes` | Survival, creative, adventure and spectator: the client knows the mode and what it may do, flies where the server lets it, goes through walls as a spectator, and walks on the ground in survival afterwards. |
| `elytra` | On every version, on 1.8 with two presses of the jump key: the server hears that the player glides, lets them without taking a move back, tells the client so, has a rocket used on the way, and hears them land. While the rocket burns, 1.9 to 1.11 are told with every move how it pulls, and 1.11.1 and newer aren't, as they know. 1.8 is told its whole speed with every move. `tests/harness/scenes/rockets.json` has Mojang's own games fly. |
| `bed` | A click on a bed at night lays the player down for both sides. They get up by the button and in the morning, stand where the server has them, and walk on from there. |
| `other-player` | A second player with a sword and a helmet walks, goes far away, dies, goes to the Nether, is a spectator, is invisible, rides a pig and sleeps in a bed, and is back each time. The client has them once, within 0.2 blocks of where the server does, with both things, sitting, lying or invisible while they are and not after, and not at all while they are away. The same after the client's own player was in the Nether and after they died. |
| `own-worlds` | On a server of its own, with two data packs of ours (`lib/data-pack.js`). One has something newer than every older game in each place where an entry can name something, and the player gets in all the same. The other has five worlds: one like the Overworld, one 1,024 blocks high from y -256, one with a roof and without light, one with the End's sky, and one where time stands still. In each the player stands where the server has them, on grass, digs a block, places one and walks, and the server follows without a word. Seven items with something of the pack's own, such as a horn with its melody, are moved in creative mode and come back to the server as they were. A jukebox plays the pack's song and Tears, a newer one of the game's, and up to 1.20.6 the client is told to play their sounds by name, and to stop them once the jukebox is gone (1.8 can't). A horn with the pack's melody is heard once by who blows it: up to 1.20.4 the client is told, and later games play it. |
| `plugin-worlds` | On a server with the test plugin `halls`, and only when asked for ([below](#worlds-of-other-plugins)). The plugin makes a world while the player is there, with a height and a biome only it has. The player goes there, stands where the server has them, on grass, digs a block, places one, walks, and goes home. |
| `scoreboard` | Objectives and teams whose names share their first 16 characters, and score owners that share 40, arrive short enough for a client up to 1.17.1 to read, stay apart, and match between the scores and the teams. A title and a team's prefix keep their colours, and a title that is the name of a block says so in words up to 1.12.2. Removing them works too. |
| `sidebar` | Scores with a name of their own, two of them the same, one of sixty letters and one with a fixed text for its number: the sidebar says so on every version (up to 1.12.2 the longest is cut). Twenty new names for a line change its team and nothing else, and no line is ever missing. The player's own team and the player list stay as they are, and nothing is left when the objective goes. |
| `boss-bar` | Two boss bars with title, fullness, colour and notches, a new title, hidden, shown again and removed. On 1.8 the title and a percentage stand above the hotbar and are still there after five seconds. |
| `protected` | Under spawn protection a block dug by hand, a flower, three flowers in a row and four blocks dug fast are all shown again. Next to the area the same digs go through, and no block comes back for a moment. Up to 1.18.2 both halves of a door are gone again as well, which the bot puts there first, as the game does. On 1.13 to 1.18.2 a fence is as the server has it again too, after a fence and after dirt beside it that the server refused to let the bot place and dig. In creative the dirt is there again within a second. Up to 26.2 the stack is back at five after a stone the server didn't let the bot place. |
| `buckets` | Up to 1.20.4: a water bucket and a boat used 4.75 blocks away, which those games allow and the server doesn't, a lava bucket under spawn protection and an empty one on water two deep there, and one of three bottles on water 4.75 blocks away. The bot changes its own block and stacks as the game does, and gets all of it back. Water poured near by stays without a flicker, and the bucket is empty. The scene `bucket-too-far.json` does the same in Mojang's own clients. |
| `stonecutter` | Fifteen blocks are cut into everything their list offers, and each row makes what it shows. Those the client lacks offer as many as the server has recipes for them, and so does the block they look like, before them and after. The result can be taken. Before 1.14 the rows are stacks in a chest. |
| `storage` | Eleven blocks that store, from a chest to an ender chest, a hopper, a dropper and a copper chest, open in the right window with their items. In each a stack is taken, halved, shared out one by one, shift-clicked both ways, swapped with a number key, dragged and collected with a double click. After every click both sides have the same in every slot, and nothing is lost or doubled as it closes. |
| `crafting` | Eleven recipes in the 2x2 grid and a crafting table, by click and by shift click: the result shows and is what the server makes, also for one a client up to 1.11.2 doesn't know or knows from its own time only. Forty logs become 160 planks in one shift click. A grid that is full when the window closes comes back. |
| `recipe-book` | On 1.12 to 1.21.1: the player learns a recipe and forgets it again, with the note where vanilla shows one. A click on it, and one with shift, fills the 2x2 grid, a crafting table, a furnace, a blast furnace or a smoker with the right items, and the result can be taken. The same recipe again adds one to each slot, and another one puts the first back. The 1.12.0 bot works out the moves itself, as that client does. With too little the client shows what is missing. What the player has all of is among what can be made, also if it takes newer items, and nothing else is. The server keeps that the book is open and that it shows only what can be made. All recipes at once are there within 6 s, though the player stands still. On 1.13 to 1.13.2, where a blast furnace and a smoker open as a furnace, each has its own recipes, and the furnace has all of its own after the smoker: closed, broken, left by a teleport, by way of the nether or by dying, and with the furnace opened straight on top. The marks on new recipes stay, no note comes, and what the player learns and forgets meanwhile is right. |
| `furnaces` | A furnace, a blast furnace and a smoker take food and fuel by shift click, show fire and progress as the server has them, and give the result. |
| `brewing` | A stand takes blaze powder and wart, shows its fuel and time, and turns water into awkward potions. 1.8 has no fuel slot. |
| `anvil` | A sword is renamed and a pickaxe mended for the levels the window asks. An axe with a colored name that just lies in it is not offered as renamed. An item the client is shown as another one costs nothing as it is, takes a new name and loses it again, and stays the item it is. What lies in it comes back as it closes. |
| `enchanting` | With fifteen shelves the table makes three offers, the hint of the third is what the sword gets, and it costs three levels. |
| `beacon` | One iron pays for speed, and on four levels for regeneration or a stronger speed too, on the server and in the window when it is opened again. |
| `trading` | A villager's four offers show with the right items. Choosing one puts the payment in, and a click and a shift click on the result pay the right price. |
| `riding` | From the saddle, a horse's window takes its armor, and a donkey's, a mule's and a llama's chest give their stone. A camel's opens. A nautilus's opens with the sneak key held, and its saddle comes off and goes on again. The inventory key opens it from the saddle too, and up to 1.11.2 and from 1.19 on the chest of a boat, as in the newest game (`tests/harness/scenes/inventory-key-in-the-saddle.json` in Mojang's own). Up to 1.13.2 the title is the mount's name. |
| `lectern` | The page turns and the book can be taken. A client before 1.14 gets the book to read, turns the lectern and takes the book by the links on the last page, puts nothing there by one that is out of date, and can open a chest right after. |
| `workshop` | A grindstone, loom and cartography table do their work in the client's own window or a stand-in, or keep nothing. The loom makes the pattern that was pressed. A crafter shows what it would make, keeps it when it is clicked in any way, and switches a slot off, and a stand-in switches it by the same clicks. A chest on a jukebox opens. |
| `smithing` | A sword becomes netherite by clicks, an iron chestplate gets a trim by shift clicks, number keys put things in and take them out, and what does not belong in the table comes back. Before 1.19.4 it is a hopper with a pane, and clicks on the pane do nothing. |
| `closing` | A window closed by the player, a chest or a full crafting table that breaks, a player taken far away, a second window straight after the first and a death: the stack on the cursor is never lost or doubled. 105 windows in a row open. |
| `holding` | Items used by holding the button and letting go, with a second client watching: a spyglass, goat horn, spear and shield are in use for as long as the button is down, the second client is told to hold a spear up from 1.21.2 to 1.21.10 (`tests/harness/scenes/charging-spear.json` shows it in Mojang's own game), and a charge is over within a second after the button, also for who stands still (`letting-go-of-a-spear.json`), and up to 1.16.5 the spyglass zooms for just as long, a trident flies when it is let go, a crossbow takes its 25 ticks to load, also if the button stays down, shoots with a click and is empty then, with as many arrows left for the client as for the server, a bundle empties by one or by all, and no more once the button is up (`tests/harness/scenes/bundles-used.json` has Mojang's own 1.8.9, 1.12.2, 1.16.5 and 1.20.4 do it, run 51201075242), a player who isn't hungry eats a suspicious stew by holding and not by one click (`tests/harness/scenes/eating-on-1.8.json` has Mojang's own 1.8.9 do it, and eat and drink other things), a brush uncovers a diamond, and up to 1.19.3 the player is told of each stroke once (`tests/harness/scenes/brush.json` has Mojang's own game do it). A stab with a spear does 3 damage, a charge at a run hurts, and the client is neither slowed for it nor told that it is hurt itself (1.9 to 1.21.10). On a horse the spear is something that game holds up and the client is told that it uses it (with the pack, and from 1.21.2 on without), a stab does as much, and whoever gets off with the button down charges on until it is up (`spear-on-a-horse.json` is the same in Mojang's own game). With the pack from 1.9 on, a horn up to 1.18.2 and a bundle up to 1.16.5 are held up as a shield is, a real shield in the other hand goes up right after the horn, and no shield ever has to rest for one (`horns-and-bundles-held-up.json` in Mojang's own games with `--pack sounds`). The bot repeats a use as Mojang's client does for an item it doesn't know as held, every fourth of its ticks, and up to 1.13.2 it begins anew when the stack in its hand changes, as that game does. `crossbows.json` is the crossbow and the bundle in Mojang's own game. |
| `bubbles` | A player swims up in a shaft over soul sand and down in one over magma. Up to 1.12.2 each move is answered with the speed the newest game would go on with, up to 0.7 blocks per tick up and 0.3 down, and from 1.13 on nothing is said. Still water carries nobody. `tests/harness/scenes/elevators.json` has Mojang's own games ride, and `heard-by-itself.json` with `pack=sounds` has them hear both. |
| `falls` | A player comes down six blocks, without and with Slow Falling, and has Levitation. From 1.9 to 1.12.2 a slow fall is a Levitation below zero, a step lower each time, that is gone on the ground, and the server's own goes before it. 1.8 is told the speed of each tick for both, and newer versions nothing but their own effects. `tests/harness/scenes/falls.json` has Mojang's own games fall, jump, climb and rise with them. |
| `particles` | The server shows every particle of the newest game with its own command. A client gets each of them as one that its game has, and as the one in the table of `steps/s777_778/particles.calx` where that has a word to say. `tests/harness/test/particles.test.js` holds the table to the games' own lists, and `tests/harness/scenes/particles.json` has Mojang's own games show it. |
| `riptide` | A trident with each level of Riptide, let go in water with the player turned three ways. Up to 1.12.2 the client is pushed once, as far as the newest game goes by itself, and from 1.13 on not at all. Without water nothing happens. `tests/harness/scenes/riptide.json` has Mojang's own games fly, and says in the server's log where they land. |
| `operator` | A second player joins, is made an operator, loses it, and joins again as an operator. Each time the client can read the whole tree of commands: every argument is one its version has, and 1.19.3 to 26.3 know every registry the tree makes them look up. An advancement is completed and `/time` works. 1.8 to 1.12.2 have no tree and complete `/tim`. |
| `border` | The world border grows at 20 blocks a second for the client too, from where the server has it, and so it does for a second player who joins on the way. Both warn as many seconds ahead as the server is set to. |
| `map` | A map drawn over 29 kinds of ground, one for each color a map got since 1.12 and three older ones. Every pixel has a color the client's own game knows, and the server's where it does: an older client stops at an unknown one, and the map stays blank. |
| `explorer-map` | Maps to seven kinds of place, from a monument to an abandoned camp. The goal is marked where the server has it, with the client's own mark or a cross, and no item names a mark the client can't read. |
| `sounds` | A note block, a cherry door, an armadillo that eats and a vault, played by name, and a cow and a sniffer that are hurt: the client hears the sound itself if it has it, by number or by name, else the nearest, and nothing for the vault. A pressure plate under a cow is as loud and as high as on 26.4.1. Stopping a sound reaches it with the name and source it knows. |
| `own-sounds` | Lightning, silent and not, an item and experience that are picked up, and a helmet of the player's, one of another player's and the player's pickaxe that break; then the player puts down planks and glass, uses a comparator, a hoe, a shovel, an axe on a log, a stick on a block and a button, lights a campfire, shears a hive, puts on a helmet and eats an apple: an older client is told what its game doesn't play by itself, once, and a newer one isn't. |
| `pockets` | Armor and the off hand by click, shift click and the swap key; a shield, which 1.8 moves as the sword it shows, since it has no off hand; dragging, collecting and throwing in the player's own window; items picked up with a chest open and with a full inventory. |
| `stacks` | Sixteen stacks with all they carry: an enchanted, named and worn sword, a filled shulker box and bundle, potions, tipped arrows, books, trimmed armor, rockets, a loaded crossbow, netherite, a mace, wind charges and a goat horn. Each is taken, put down, shift-clicked, swapped with number keys and the off hand, split, dragged, collected with a double click, thrown out and picked up. The server's stack is the same afterwards to the last component. The report counts the clicks the server had to correct. |
| `wearing` | Copper and netherite armor, a turtle helmet, elytra, trimmed and dyed armor, heads and a shield go on with the use button, by hand and with a shift click, and come off again. A helmet used with another one on changes places with it. A second client sees each of them on the player as it should, and sees them gone. |
| `bundle` | A bundle in the player's own window takes in stone and logs with the button the client's version has for it, gives them back on a right click, also from the cursor, changes round with a stack from 1.17 on, and keeps what it holds as it is moved. Up to 1.16.5 its lines say after each step what is in it, as every stage asks of a bundle and, up to 1.10.2, of a box. `read-boxes.json` has six of them for [Mojang's own client](REAL_CLIENTS.md). |
| `shelves` | Books go into all six spots of a chiselled bookshelf and out again, six kinds of item into a decorated pot that is then broken, and stacks are swapped on the three spots of a shelf, one at a time and all at once with power. On a version without the block the bot uses the item in hand as well, as that game does. Nothing is lost, doubled, thrown or eaten. After each swap a client without shelves is shown what lies there now (`engine/steps/s777_778/shelves.calx`): each thing in its place from 1.19.4 on, as many as there are before (held by a stand from 1.9 on, or dropped), and none once the shelf is gone. With `--packs` the display that shows the shelf itself isn't one of them. 1.21.9 to 26.3, which have shelves, are shown a spear and snow bricks there if they don't know them. |
| `shelf-sides` | Only with `--packs`, from 1.9 to 1.21.8. While the bot looks at the front of a shelf the client has the trapdoor of wood under it, and from 1.14 on the one of iron while it looks at the top, and is told of no other change. A stone goes on top. Right after a turn from the front to the top the bot clicks as on the one of wood, and a snowball is thrown and a stone in the other hand put down, once each. A dig from the top has the one of wood until it is given up, and once the shelf is gone nothing comes back. |
| `used-once` | 28 blocks that an older client has as another one are clicked with a pearl, a lava or water bucket, a snowball, a bow or food in the hand: once as a click that ends there, and once as the older game does it, which goes on and uses the item too. The player and the block are the same afterwards. Where a block takes no click, the item works. The same with a pearl in the other hand, and with mobs that take an item: an allay, an axolotl, a tadpole, a goat and a happy ghast. |
| `creative` | A creative player moves stacks with a model, a stack size, colors, data of a plugin's own, things inside and more, and splits one. The server has them afterwards exactly as they were. Up to 1.20.4 the player also takes a sword with sharpness 1000 from a saved hotbar, and stays. |
| `pick-block` | Up to 1.21.3: a creative player middle clicks on eight newer blocks, among them a slab, a wall and a chest, which the game answers by putting the stand-in in the hotbar. The server has the real block there, and the client shows it as it shows any other of that kind. A second click on the same block takes the first one in hand and leaves the other slot empty. The stand-in itself, taken out of the creative window, stays what it is. Mojang's own client plays `tests/harness/scenes/pick-block.json`. |
| `hoard` | A double chest of full shulker boxes with 27 more in the inventory opens five times in a row with every box in it. The player takes one out by hand, one with a shift click and one with a number key, and moves one in creative mode there and back: each is the same box with the same things in it. Then an ender chest of full boxes, a full box opened with boxes in the inventory, a hopper that fills an open chest, and a full box picked up from the ground. |
| `signs` | A minecart with TNT on a powered rail is lit, and the client hears of it by the number its own game knows, so that the cart flashes. A nautilus is fed a pufferfish, and the client shows hearts or smoke, also where the nautilus is a squid. |
| `husbandry` | Twenty newer mobs are fed, caught in a bucket, milked, saddled, dressed, sheared and hit, on every version by the mob it shows for them, and the server does what it does for a player of its own version. Over each that falls in love the client shows hearts. What the game takes for food, such as wheat for a strider shown as a sheep, is still in the hand. |
| `by-hand` | An armor stand is dressed with a helmet, a chestplate and a sword, loses the helmet to a click on its head, and falls after two hits. A compass goes into an item frame, is turned, and comes out before the frame does. A cow is put on a lead, tied to a fence and let go, and gets a name from a tag. Each click has the place on the thing it hit, as that version's own client sends it. |
| `writing-signs` | The player puts down an oak and a cherry sign, writes four lines, clicks it and writes four others, dyes it and waxes it. The editor opens each time but after the wax, and what was written is on the server and comes back, in red once it is dyed. The player also writes on the back of an oak sign from behind it. Up to 1.19.4 they get each side as they walk round it, and the back after they were far away and have come back. An orange line that a command writes has the color the game knows for it. |
| `there-and-back` | The player is teleported 400 blocks away and back, for 50 ms to 1.5 s each time, with six cows at both places. The cows are there again each time, and so is another player who goes away and comes back. Up to 1.13.2 no mob comes before the chunk it is in (`engine/early.calx`), and no chunk with a mob in it comes twice. The report has how many the server sent early on newer versions. |
| `mounts` | Horse, camel, pig, strider, boat, raft, minecart, happy ghast and nautilus: got on with a right click, ridden ahead by that version's own rules, and got off with the sneak key. The distance is the one the game's formulas give, and server and client have the mount in the same place. Up to 1.21.5 who gets off a happy ghast has its back under them, as high as the server has it, until they are on the ground (`tests/harness/scenes/on-a-happy-ghast.json` in Mojang's own games). On 1.8 a horse and a camel also go where the player looks, the horse jumps as high as its jump strength says, and the camel dashes. Where the server moves the mount, the row says how long after the key the client sees it move. |
| `late-click` | Only when asked for (`--stages late-click`), as the nightly does, until the oldest Calcite the bots play on has ellipog/calcite#2698. Up to 1.19.4 a snowball goes in a decorated pot, and the line holds back the second half of that click for 100 to 400 ms. It is still one click. A snowball thrown after a click the game took itself counts, and so do two clicks 100 ms apart. The scene `through-an-open-door.json` has that in Mojang's own game: a door is opened and a snowball thrown through it, with nothing in between. |
| `lent-clicks` | With the packs, 1.13 to 1.20.6. For each of a note block, a dispenser and a dropper that a newer block goes as, the player clicks on that block as their game does: on the block, a swing, and nothing more. Food, a bow, a shield, a pearl on the move, two snowballs, a bucket, a torch in the other hand behind an empty one, a tool and a plain item, a block, and a pearl while sneaking: each works, once, and the other hand stays out where it should. A real note block, dispenser and dropper take the click and nothing else happens. |
| `long-ride` | Only when asked for (`--stages long-ride`), as it takes over a minute. A player rides on with one key held for longer than the server's idle limit, on a mount the server moves: a horse on 1.8, a strider on newer games. They are still there after it. |

A stage fails with the exact difference, and every fault the plugin logged during it is a failure too.
Then the failed stages run once more with the plugin's [packet trace](DEBUG.md#the-trace) on, under
`traced` in the report. The verdict stays the first run's.

A stage in which one packet took Refract longer than Calcite's 20 ms fails too, also when all else was right. The player lost the
connection, and Calcite counts processor time, so a busy machine is no excuse. The run with the trace then has a second for
each packet, and the log names the largest packets of the stage (`overBudget` in the report). `xlate --times`
([README](../../tools/xlate/README.md)) says what each packet takes.

### Reading the report

`--out` gets one entry per client, and each client's folder under `--log-dir` has the same as
`report.json` beside the server log and the bot's packets.

| Status | Meaning |
|---|---|
| `pass` | No difference. |
| `fail` | `problems` lists each difference, with the last packets about it as `evidence` where they help. |
| `known` | Every difference is covered by an entry in [known.js](../../tests/harness/lib/survival/known.js). The run still succeeds, unless `--strict` is given. |
| `fixed` | The stage passed although `known.js` expects a fault. Remove the entry. |
| `unseen` | The stage passed, but it has a known race that only shows sometimes. This is not proof of a fix. |
| `skipped` | The stage has nothing to test for this version. |

The summary's `overview` turns this round: for each problem the protocols that have it, the translation
keys per protocol, how often `fast-clicks` lost, and the stale entries.

`advice` holds what is worth knowing and does not fail. If the server's console took over half a second
to answer, it says so: the machine was busy, and a failure in that stage counts only if it repeats when
the client runs alone.

`rejoined` says why a stage began on a new connection: the client had not come back to an empty start,
or had been kicked, during the stage before. `connections` has the plugin's debug summary of each
connection.

Add an entry to `known.js` only for a fault that is understood and reported. Its `matches` covers that
fault and nothing else, and `remove` says when to take it out. An entry whose fault did not show is
printed as `STALE`, also when the stage still fails for another reason. Never widen a check, or a
`matches`, to turn a failure green.

### Playing with the resource packs

`--packs` turns Refract's resource packs on for every version that has one. The player says yes, and
the stages start once the pack is loaded: the blocks and items with a look of their own are then
other ones to the game, so digging, placing and moving them is worth a second run. `block-looks` goes through the blocks.

**The packs are there after 6 seconds and not 30** for bots, `mobs-beside.js`, `mobs-load.js`, `evening.js` and the visits of Mojang's game. The plugin makes them in some 600 small steps, one a tick, which takes 30 seconds on every machine. So these
have the server tick five times as fast until the packs are made, and at its own pace before anybody joins (`hurried` in `lib/survival/packs.js`). What makes the packs, starts in the middle of that or looks at what goes wrong meanwhile does no such thing: `textures.js`,
`pack-loads.js`, `restart.js`, and a visit in which the player comes early or late, or to a server nobody has set up.

The nightly plays the eleven stages that go another way with the packs, on nine versions from 1.8.9 to 26.2. That is one machine for
six and a half minutes with seven of them (run 52200525765). No other round does it by itself, so `block-displays` was red on `main` from 24 to 28 December 2026
and nobody saw it: the displays had been moved, and the stage still looked in the old place. It now asks what makes the packs (`feet` in
`tools/textures/coats.js`), and it is red for one display that is missing (run 52200406945, with a plugin that left some out on purpose). It was red once more after #767, from 1.19.4 on: it knew neither of flowers that
lean nor that displays are seen from as far as the client has chunks. All that was wrong was the stage (run 52210159318, and the packets of its replay).

### Playing with latency

`--budget <ms>` lowers the time the server lets the plugin take for one packet, which is 20 ms on a normal server. With 5
a packet that is slow here fails the run, before it throws out a player on a slower machine. A server built from a Calcite with
[#1465](https://github.com/ellipog/calcite/pull/1465) says which packet it was, for whom and how large, and the harness adds the name of an older client's.

`--settings` adds lines to Refract's `config.toml`. The nightly plays the suite on 1.8.9, 1.12.2 and 1.16.5 with `--settings whole_height=true`, as long as that isn't the default ([WHOLE_HEIGHT](WHOLE_HEIGHT.md)).

`--latency <ms>` puts a relay with that round trip between the client and the server. It is for
`fast-clicks`, where a late answer can overtake the next click, and `teleport`, where moves are still on
their way:

```sh
npm run survival -- --task <name> --clients 754 --stages fast-clicks --latency 200 --click-gap 200
npm run survival -- --task <name> --clients 47 --stages teleport --latency 100
```

Until the fix of 2026-12-21 the first left a ghost stack on the cursor in six to nine tries out of nine
on 1.8.9 to 1.16.5, and the default (no latency, 30 ms between clicks) in three to seven.
`--click-tries` sets the number of tries. Judge a change to clicks by the first command, and by `steady-clicks` with 100 and 200 ms: no older picture may show at all.

### Commands of other plugins

`--beside` puts other plugins on the server. `tests/harness/plugins/commands` is one with a command for every argument Calcite lets
a plugin use, and for six registries, one of them its own. Every player gets those commands, not only an operator:

```sh
bash tests/harness/plugins/build.sh commands
npm run survival -- --task <name> --beside ../../build/plugin/shop.calcite --clients 754,774 --stages operator
```

### Beside plugins of others

An owner never runs Refract alone. A test can put any plugin of [Calcite's public directory](https://plugins.calcitemc.com) on the server, by its id,
its version and the SHA-256 the directory's `index.json` has for that version:

```sh
gh workflow run real-client.yml -f versions=1.8.9,26.4.1 -f sheets=true -f scene='{"beside": ["<id>@<version>:<SHA-256>"], "steps": [...]}'
```

`survival.js --beside` and the other programs with `--beside` take the same name. Each machine downloads the file when its server starts, and the
server has to say that it loaded that version. Nobody here has read what is in such a program. So it runs on GitHub's machines only, never on
somebody's own computer, and it is never put in this repository or in what a run leaves behind. Look at its license before a document names it, and
take none that wants an account, a key or a payment.

`files` in [a scene](REAL_CLIENTS.md#scenes) lays down its settings.

### Worlds of other plugins

A plugin can bring kinds of worlds and biomes of its own, and make a world of them while people play. `tests/harness/plugins/halls` does:
`/halls` makes `halls:level`, 192 blocks high from y -32, for the stage `plugin-worlds`. It needs a Calcite newer than 1.0.2.

```sh
bash tests/harness/plugins/build.sh halls
npm run survival -- --task <name> --beside ../../build/plugin/halls.calcite --clients 1.8.9,26.4.1 --stages plugin-worlds
```

`tests/harness/scenes/a-plugins-own-world.json` has Mojang's own game do the same, and leave and come back while it is in there.

### Adding a stage

1. Write `lib/survival/stages/<name>.js` with a default export and add it to `stages/index.js`:

   ```js
   export default {
     name: 'place',
     timeoutMs: 60000,
     async run (ctx) {
       const pos = at(2, 0, 0)
       ctx.touch(pos, 'dirt')
       await ctx.give(36, 'dirt', 5)
       await ctx.client.place({ ...pos, y: pos.y - 1 }, 1)
       if (!await ctx.until(() => ctx.server.hasBlock(pos, 'dirt'), 1000)) ctx.problem('the server never placed it')
       return { shown: ctx.client.block(pos)?.name }
     }
   }
   ```

2. It starts with the bot at `HOME` on clear grass, an empty inventory, no entities near and hotbar slot
   0 held. It may leave any mess.
3. `ctx.problem(text)` records a fault and goes on, so one run shows all of them. Throw only when the
   rest of the stage makes no sense. `ctx.advise(text)` records without failing.
   Wait with `ctx.until`. It returns in a later millisecond than what it waited for, so a `Date.now()` after it leaves that out.
   A stage that names `dataPacks` finds those on its server. Put it in `ALONE` in `lib/survival/parts.js` as well, so that no other stage plays there.
   One that wants something there when the first player of a server comes has a `before (server)`, which gives what takes it away again.
4. `ctx.server` ([server.js](../../tests/harness/lib/survival/server.js)) reads and changes the server
   through its console and never looks at the client. `ctx.client` is what the client has, in server
   coordinates. Both drivers have the same methods, so add a new one to both.
5. The comparison runs by itself afterwards, over the inventory and every block given to `ctx.touch`,
   `ctx.put` or `ctx.give`. Call `ctx.compare()` for one in the middle. Outside the suite, use `compareState` from
   [compare.js](../../tests/harness/lib/survival/compare.js).
6. Logic that needs no server gets a test in `test/survival.test.js`, which CI runs.

### Working on the suite from another branch

Several branches can add stages at once if each keeps to its own file:

- **A new stage** is one new file and one line in `stages/index.js`. The order there is the order they run in;
  put yours last unless it needs another place. Helpers only your stage uses stay in its file.
  [player.js](../../tests/harness/lib/survival/player.js) presses keys, rides, reads the server's flags of the player, brings a second client to watch and listens to what the client gets. A change to
  `context.js`, `server.js`, `run.js`, `compare.js` or a driver reaches every stage, so make it a commit
  of its own and run the whole suite on 47, 404, 754, 775 and 779.
- **A fault you find and don't fix** gets an entry in `known.js` with the exact protocol range you saw it in, and a
  few lines in [the suite's requests](requests/harness-survival.md) with the packets.
- **A fault you fix**: run its stage with the plugin you built, on every version in the entry's range. The report
  says `fixed` and prints the entry as `STALE`. Remove the entry and its request in the pull request that
  has the fix, and run the stage once more: it must say `pass`. An entry with `race: true` never
  says `fixed`; its `remove` names the command that decides. If the fix covers a part of the range,
  narrow `from` and `to` and leave the rest.
- **Try your stage on an unfixed plugin too.** `--plugin` takes any bundle. A stage that
  passes both with and without the fix proves nothing.
- **Watch the machine.** `--jobs 2` beside other work. A failure that only shows on a busy machine is
  a lead: run that client alone before you write it down.

### What it can't show

- **The client is a bot.** Digging, dropping and clicking send the packets that version's own client sends, in
  its order, but the timing is Node's. What the real client predicts is written out for the
  drop key, for window clicks (mineflayer shows a click of 1.16.5 and older only after the server has
  answered it) and for blocks dug by 1.19 and newer, which come back when the server acknowledges the
  dig without breaking the block. Everything else it might do on its own is not covered.
- **Dig times** are mineflayer's, from the block *this client shows*. A substitute that is softer than the
  real block is dug too fast, as a player would. From 1.17 on what a tool digs is what the server's tags
  say, as in the game, and not mineflayer's own table. For 776 to 779 the time comes from
  vanilla's formula and the block data in `data/supplement`.
- **Walking** is mineflayer's physics up to 775 and straight steps after that. Whether an item is picked up depends
  on it a little: the bot tries three times.
- **After a respawn** mineflayer answers the teleport late and moves twice in one tick, which the
  server kicks for from 1.21.2. The driver drops the second move, as a real client never sends it.
- **1.21.3's answer to a teleport** is the move and then the confirmation, the other way round from every other
  version. mineflayer does not know that, so the driver turns them.
- **Text** can be checked against a language file only up to 775. For 776 to 779 only a key sent as plain text is found.
- **Races.** A clean `fast-clicks` run without latency does not prove there is no race.
- **Mob spawning, random ticks, time and weather are off,** so the ground stays as each stage left it.
- One player, one flat world. Bows, looks, sounds and windows two players share are not covered.

## Drag and drop, and the resource packs

```sh
node tests/harness/bin/textures.js --task <name>
node tests/harness/bin/textures.js --task <name> --clients none --fetch none
```

The second command runs the first part alone, in about two minutes: a Calcite server nobody has set up starts once
and stops, `refract.calcite` goes into its `plugins/`, and it starts again. Then a bot of each of the 52
protocols joins. `server.properties` holds only what a test can't do without (the port, this machine alone, no
login with Mojang), and `calcite.properties` is Calcite's own and must be the same afterwards. A version that has a
pack must be offered it on the address the bot joined on and get the right file. On 1.16.2 to 1.16.5 and on 1.20.1 that is mostly the one with
the newer sounds: somebody with such a game was there first, so the server has made it by then, and what is in it is compared. The others must be asked
nothing. The server is stopped before it has run for three minutes, because Calcite then counts it as a live
one. It shows that the packs reach the players, not how they look: that takes the [real client](REAL_CLIENTS.md).

Two more players, on 1.16.5 and 1.20.1, never answer the offer. Refract holds the world back for 30 seconds and must then let them in without a
pack. All others answer as a game does, here and in the tests of a restart and an update.

**How the server gets the textures** is a part of its own, without players (`--fetch`, played unless you say `none`): a first start that fetches them from Mojang, a second that has to find them on the disk, one
without the plugin's memory, damaged and swapped files, and a web server in Mojang's place that does one thing wrong at a time. Each time it compares what lies in the folder, what the server hands out and what the
log says. It takes a minute and a half, and the nightly plays it.

```sh
gh workflow run real-client.yml -f versions=none -f bots='textures.js --restarts 1.8.9,1.16.5,1.21.4 --fresh none --clients none --fetch none'
```

`--restarts` joins one server five times with each version: as it starts, after a `restart` with nobody on, after one with
players on, after a `restart transfer` with older players on, and after a stop and a start in the same folder. Each time
each version must be offered its pack and get it, and the textures may be fetched only the first time. On Linux and macOS
all three restarts must be hot: a new process takes over the packs from the old one, which must not take them with it as
it ends. The players on 1.16.5 and 1.20.1 must be told to join again, or stay on with a Calcite that [hands them on](#through-a-restart),
and the one on 26.4.1 must stay on. Calcite doesn't
restart in place on Windows. It tells the players to join again and ends, and the test starts it again, as a host's start
script or service does. Hence the run on Linux, in the [real client workflow](REAL_CLIENTS.md).

`--sounds 1.8.9,1.12.2,1.16.5,1.20.4 --fresh none --clients none --fetch none --no-asked` is about [the newer sounds](LEGACY_TEXTURES.md#the-newer-sounds), in about a minute. A player of each version comes to a new server, which fetches the
recordings from Mojang and makes the pack while they are there, and then they come back: to take it, to say no, to lose it on the way, after the server was stopped and started, and with `newer_sounds` off.
Each time it looks at which packs they are offered, at the SHA-1 of every recording in them, and at the name by which they are told to play a sound their game lacks. The report says how long the pack took and how many
calls Calcite dropped. Those up to 1.20.2 come to a second server too, one with a pack of its own: the first gets that alone and then, while they play, one pack with the textures in it too, the next one pack with the server's own files, the textures and the sounds in it, and one whose game can't
fetch it the one without the sounds, and then the server's own. After the restart neither Mojang nor the server's web server is asked for any of it again. In every other test the newer sounds are off, unless the server is one nobody has set up: each version that joins costs Mojang up to 17 MB.

`--discs 1.20.4,1.21.1,1.21.5 --fresh none --clients none --fetch none --no-asked` is about [the largest music discs](LEGACY_TEXTURES.md#the-largest-discs), in some seven minutes, as a game has its turn after half a minute. Bots that do with several packs what a game does (`lib/pack-game.js`)
must be told to fetch them while they play, and to put them away before they are there. At the next visit they must be offered them with the others, and fetch nothing. Then they say no, lose the files their game had, stay through a `restart`, and come back after the server was stopped and started. Last the owner denies `data_folder`.
With `--offline` that server has no network when it is first started, and one from its second start on. It takes Linux and a user who may use `sudo`, as on GitHub: Mojang's names lead nowhere, for that one process only. With `--velocity` all of them come through one.

`--larger 1.8.9,1.12.2,1.16.5,1.20.1 --fresh none --clients none --fetch none --no-asked` is about [the largest music discs up to 1.20.2](LEGACY_TEXTURES.md#up-to-1202-a-larger-pack-from-the-next-visit-on), on a server without a pack of its own and then on one with it. One player of each version never meets such a disc and
must have the same pack from the first day to the last, and no larger one may be made for them. One hears a disc, and must be offered the larger pack at the next visit, with every recording in it as Mojang has it, and be told the discs by its names. One says no to it, the game of one can't fetch it, and the game of one has had it and can't fetch it again: all three must have the usual pack from the next visit on and
not be asked again. Then the files that say who has met one are broken, and must be begun again. The server restarts under them, is stopped and started, and gets another Refract. In between nothing can be written there any more: one says no, and nobody may be offered a larger pack after that. Last the owner denies `data_folder`. Through `bots.js textures.js --github` it runs on Linux, where a server restarts in place.

`--update-from <refract.calcite>`, or a release such as `v0.5.0`, starts a server with an older Refract, waits until that one has made its packs, stops it, puts the new file in its place and starts it again. The bots must get
their packs, and the report says how many files were kept, made and deleted. The log may warn of nothing that it didn't with the older one, so the owner has nothing to do. A pack that is still right must be kept as it is, none may be missing, and none that nothing uses may be left. It does so a second time with
what the owner allowed the older version written down in `capabilities.toml`, and that time it doesn't wait for the older version's packs.
From 0.2.0 to `main` of 22 December, where #348 had changed every pack, 30 were made and the 30 old ones deleted. From a file to the same one all 30 were kept (both run 51075412340, on Linux).
First of all it loads the new file while the server runs, as `/plugin update` does. Calcite takes it while nobody on an older version is on, but not if the new version asks for a permission more: then it says to use `/restart` (1.0.0 to 31 December 2026, runs 53015126039, 53015129810 and 53015133478).

`--ended-from <refract.calcite>` ends servers by force, the way a host does that has waited long enough, while they make their packs. Each of its three servers begins with the older file. On the first the older one is done, and the new
one is then ended three times: while it fetches, while it changes files, and when a third of the packs is written. On the other two the older one is ended itself, while it fetches and while it writes the packs, and the
new file comes in its place. The start after that must make all that is missing and fetch no more than once. Every pack must have the SHA-1 it is named after, bots on 1.8.9, 1.16.5 and 1.21.4 must get theirs, and one
more start must find everything there. The moments are told by the files the server has written since it started (`lib/textures-ended.js`). An older version with the same packs leaves none to
write on the first server, only the pieces to fetch, and with the same pieces too (0.5.0 to 0.5.1) it is done before it can be ended at all. The report says so. The release workflow plays it with the version before.

`--slow-answer 1.8.9,1.12.2,1.16.5,1.20.1` gives the server a resource pack of its own, and the bots take 35 seconds to say yes to
it. The server waits for that before it lets them in, and a game leaves that hears nothing for 30 seconds, so the longest
silence each bot met is measured.

`--standstill 1.8.9,1.9.4,1.11,1.12.2` is about [games that read nothing while they load a pack](LEGACY_TEXTURES.md#2-other-packs-refusals-and-failures). Four bots of each version neither read nor send from 3 seconds before the server's next question on. Three wake up, two after 25 seconds
and one after 10, answer what they were asked, and must still be there 35 seconds later. The fourth never does, and the server must let it go within 33 seconds. One of the three stands still from its yes on, as a game that has the pack already, and the others
once they have said that it is fetched. Without `standstill.calx` those who stood still for 25 seconds from there on, and those never heard of again, were gone after 18 seconds, and with it only the latter are let go, after 30 (28 December, Calcite 1.0.2, on Windows). The nightly plays it on 1.9.4 and 1.12.2.

`long-load.js` is about what such a player sees once their game goes on, up to 1.11.2, where Refract [keeps back](LEGACY_TEXTURES.md#2-other-packs-refusals-and-failures) what the server sends meanwhile. The pack comes in the world, each bot has a line of its own with 100 ms each way, and reads and sends nothing from its word that it has the pack on.
In the fight that lasts 8 seconds, with a zombie beside them. One walks, one is moved by a `/tp` and one dies in the middle of it. The server says a number and changes a block every 250 ms: all must come in that order and within a round trip and half a second, and in the end the server and the game must have the player in the same place. 1.12.2 shows how it is without anything kept back.
`--crowd 20` has so many players on 1.8.9 stand still for 20 seconds in a natural world. One of them is where 32,768 blocks change ten times a second. That one must reach the 4 MiB that are kept at most, get what comes after that at once and stay. The others must get nothing but the question. `--against <refract.calcite>` plays another build after this one. The nightly plays all of it on 1.8.9 and 1.11.2.

| 1 January 2027, on Windows | `main` before it | With it |
|---|---|---|
| Everything from before is there, 1.8.9 and 1.11.2 | after 182 to 183 ms | after 262 to 367 |
| The player sees that they died | after 71 to 117 ms | after 259 to 365 |
| Kept for one of twenty in 20 seconds | nothing | 0.6 MB |
| Kept for the one with too much | nothing | 4.0 MiB, then they got it at once and stayed |

With `--velocity` they come through a [Velocity](#behind-velocity) that forwards nothing, and the answer also says what the proxy and the server wrote about who was let go, and when. That is no setup anybody is told to have: one that signs what it forwards refuses these versions.
*Verified end to end* with 1.9.4 and 1.12.2 on 28 December 2026, Velocity 4.4.1, on Windows. The other two rows are from a `velocity.toml` changed by hand:

| `read-timeout` in `velocity.toml` | 10 seconds | 25 seconds | Never heard of again |
|---|---|---|---|
| 30000, as it comes | stay | stay | let go by Velocity after 30 seconds ("read timed out") |
| 20000 | stay | let go by Velocity after 20 | let go by Velocity after 20 |
| 60000 | stay | stay | let go by Calcite after 30 ("Timed out") |

```sh
bash tests/harness/plugins/build.sh pack
node tests/harness/bin/textures.js --task <name> --clients 1.16.5,1.21.4 --fresh none --fetch none --no-asked --pack-plugin build/plugin/pack.calcite
```

On GitHub a program of the bots gets each test plugin it names as `build/plugin/<id>.calcite`: `-f versions=none -f bots="textures.js --clients 1.16.5,1.21.4 --fresh none --fetch none --no-asked --pack-plugin build/plugin/pack.calcite"`.

`--pack-plugin` puts a second plugin on one more server, which does nothing but bring files for the game. The test puts the files into it, so that each version finds changed what it needs: the model of an item that
lends its look, and the block states of a block that lends one. Calcite makes a pack of them and offers it to everyone. From 1.20.3 on the bots must get Refract's beneath it, and up to 1.21.8 a copy of it with a `pack_format`, which
Calcite's lacks. The older ones must get it alone the first time, one pack out of the two after that, and the same one at once after a restart. What the plugin changed must stay a stand-in, and the rest must have its look.

```sh
gh workflow run real-client.yml -f versions=none -f bots='own-pack.js --clients 1.20.4,1.21.1 --files 100,40000'
```

`own-pack.js` starts a server with a resource pack of its own, of so many files, and lets a player join. It prints how long Refract looked into that pack, in how many calls, and how long
the longest took. That one ran on a machine of GitHub's, so it says little about a slower one, but shows when a call grows with the owner's pack.
On 1.20.2 and older it waits until the two packs are one. If the look into the pack gives up after five lost steps in a row, a second player joins a minute later, and then it has to come through (`again`). `none` among the numbers of files is a server without a pack of its own, which shows what of it is the join itself.

`--sounds` leaves the newer sounds on, as they are on a server nobody set up, so several packs are made at once. It waits for the sounds too and prints how many calls
were over their time within a minute (`inAMinute`). Up to three are no fault there, because a slow machine may lose that many ([how it works](LEGACY_TEXTURES.md#how-it-works)). A fourth is.

```sh
gh workflow run real-client.yml -f versions=none -f bots='joined-load.js --sizes 1,5,10,15'
```

`joined-load.js` is about what one pack of the two costs a server, for packs of so many megabytes: how long making it takes, and what 48 players who fetch it at once do to the server's ticks,
to its memory and to somebody who joins meanwhile. Run it on GitHub's machines.

`--empty`, `--busy` and `--tight` are the first start as an owner may meet it. With the first, nobody joins until the server
has stood empty for a minute and paused, and then for 15 seconds more. With the second, the machine has eight times as many
programs as cores running from before the start until the packs are ready, which is when Calcite may drop calls of the plugin that
take too long. With the third, the plugin has 1 ms of a tick instead of 10, as if the server were ten times as slow. When that has stood empty for a minute and paused, somebody joins and stays until the packs are there, because a lost step waits for that. The report says how many calls Calcite dropped and how long the slowest took. Then the versions named join one after another, and each must be offered its pack and get it.
`--early` has the players named join all at once while the packs are made, with Mojang's file handed out late on purpose. Once half of the packs is written everyone must wait for
their pack and get it, and nobody may wait where they can't be made. Where it takes a minute or more they must be let in with the usual stand-ins after ten seconds, be offered the pack in the world once it is there, and then
see the block before them and the item in the hand change. The server gives the plugin 10 ms for a packet here, half the usual, so a slow one throws the player out and fails the run.
`--busy` loads every core, so run it in the workflow and never on a machine someone is using.

The other parts let the plugin fetch its textures from servers that get it wrong, join with bots that accept,
decline, lose or ignore the pack, try the message on 1.8 (`lib/textures-asked.js`), where five players click in it as a game
does, the server is started again, and they come back, and join a server that has a pack of its own: there Refract's must come beneath it from
1.20.3 on and not at all up to 1.20.2. The server's changes a stand-in and a block there, and only what
stands on those may lose its look. The same again with a pack that can't be read, which must leave every stand-in. [LEGACY_TEXTURES.md](LEGACY_TEXTURES.md) says what they showed.

## What anti-xray hides

Up to 1.18.2 Refract has Calcite send a chunk once more when a player digs or puts a block down just as the server teleports them out of reach ([#1098](https://github.com/TrygveDev/refract/pull/1098)). `hidden-ores.js` looks whether that gives
away what a server with [anti-xray](https://github.com/ellipog/calcite/blob/main/docs/guide/configuration.md#anti-xray) hides. A player stands on a block of deepslate with ores, a chest and a spawner deep inside and in a cave without an opening, digs, and is teleported at that moment. The chunk that comes
then, and what their game shows a moment later, may have no ore, chest or spawner that wasn't there before, and no data of a hidden chest. Among fake ores none may change, as that one would stand out:

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots="hidden-ores.js"
```

It plays 1.12.2 and 1.18.2 with each way Calcite has: `hide-ores` alone, with `veins` and with `full` fake ores, with `hide-ores-raycast`, and with that and `full`. Without any of them all the ores have to show, or the program couldn't find them. It takes a minute and a half.

On 1.13.2 and 1.16.5 with the pack it also has a piston move near three ores that go as note blocks, and another block come under each: one the player sees, one walled in and one in the wall of a dark cave. Those games change such blocks by themselves, so Refract tells them the blocks around again
([#1136](https://github.com/TrygveDev/refract/pull/1136)). The first has to come back, and of the others the game may be told nothing but what it had there before.

## Players who come right beside mobs

A bot that joins an empty place never meets what Refract learns only once somebody is there. Up to 28 December the first player of a server that had just started was thrown out if they had the pack and a copper golem or a fox beside them held
something ([#825](https://github.com/TrygveDev/refract/pull/825)), and none of the rounds had seen it. Two programs look for that kind of fault. They don't ask what a player sees, which is what the [stages](#what-each-stage-proves) are for: nobody may be thrown out or get
something their game can't read, and Refract may have no fault in the server's log, whoever it hits.

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots="mobs-beside.js --clients 1.9.4,1.16.5,1.21.8;first-player.js --clients 1.9.4;first-player.js --clients 1.21.8"
```

- **`mobs-beside.js`**: all 92 kinds of mob stand around the players, a dozen at a time, grown and young, and with them boats, displays and a minecart. A data pack changes all of them five times a second: they get things into their hands, put them on and drop
  them, sit on each other, grow up, change their looks, get hurt, go and come again. Meanwhile four players of each version join, over and over: one takes the pack at once, one after half a second to four, one says no, and one has been there since before the server had made its packs.
- **`first-player.js`**: the server starts in a world with all of those mobs, a wall of item frames, displays, signs, heads, 36 kinds of blocks with data of their own and a village, and one player joins, the first one, right in the middle. That is on the first start while the packs are made, once they are there,
  and after a restart with the pack and without it, and then after one more restart for each dozen of the mobs.

Both find that fault in the build before #825, every time (run 52230183204). `mobs-beside.js` then found another one: a warden that got angry gave games on 1.9 to 1.18.2 a number they don't expect (run 52234638223, [#844](https://github.com/TrygveDev/refract/pull/844)).
The [nightly](../../.github/workflows/nightly.yml) plays both on a few versions.

## On a processor without AVX2

Calcite's Legacy build is for these, and Refract has to run on it ([why it does](BUILDING.md#build)). On Linux, qemu takes the place of such a processor. This starts the harness's
servers as a Nehalem of 2008, which has neither AVX nor AVX2:

```sh
sudo apt-get install -y qemu-user
cat > as-older.sh <<'END'
#!/usr/bin/env bash
echo 'crash-guard=false' >> calcite.properties
if [ -d plugins ]; then printf '[plugins.refract]\ntick-budget-ms = 2000\nframe-budget-ms = 2000\n' > plugins/capabilities.toml; fi
exec qemu-x86_64 -cpu Nehalem /path/to/legacy/calcite "$@"
END
chmod +x as-older.sh
REFRACT_CALCITE="$PWD/as-older.sh" node tests/harness/bin/refract-e2e.js --task older --plugin build/plugin/refract.calcite --clients 1.8.9,1.12.2,1.16.5,1.21.4 --at-once 4 --timeout 180000
```

The Legacy build is `calcite-linux-x64-v2.tar.gz` of a Calcite release. The crash guard is off because it runs the server as a second process, which would be on the machine's own processor. The
budgets are wide because everything takes longer in qemu. `textures.js --task fresh` works the same way, and then only says that `calcite.properties` changed, which the script does.

*Verified end to end* on `nightly-2026-12-22` (run 51193835073): 1.8.9, 1.12.2, 1.16.5 and 1.21.4 each played a whole session, the packs were made, and 1.16.5 and 1.21.4 wore them. The same source at Calx's
own level ended that server as it started. [A release](BUILDING.md#a-release) counts the AVX instructions in both x64 libraries.

## World gallery

Run from the repo root with `REFRACT_CALCITE` set to a compatible development
server executable. The arguments are the packaged plugin, output directory,
port slot and optional list of protocols or release names.

```sh
node tests/harness/bin/gallery.js build/refract.calcite build/gallery 149
node tests/harness/bin/gallery.js build/refract.calcite build/gallery-focus 150 779 1.20.2 1.10.2 47
```

The runner starts a temporary flat Calcite world on loopback in offline mode.
Only this disposable world gets the placement commands and test game rules.
One client per selected protocol joins the same world in sequence. With no
filter the runner uses all 52 release protocols. Patch releases sharing a
protocol share a probe.

The landing pad is at 256, -41, 256. The upper level has 48 glass pens with
the passive mob registry plus bats, striders, villagers and wandering traders.
Below it, 1,311 block types sit in glass cases at Y -56 in registry order,
37 per row from west to east. The 68 biome swatches extend through the
legacy 2D sampling height. The coordinate lists are in
[gallery.js](../../tests/harness/lib/gallery.js).

`summary.json` records missing samples, distinct names, non-air samples seen as
air and server translation faults. Each `<protocol>.json` records the observed
names by source name in the gallery stage. A missing column, unrecognised ID,
absent resident, changed native name, failed bot stage or translator fault
fails the run. For 1.10, the reader supplies names for block IDs 213–217 and
living entity 102 absent from minecraft-data. The lookup uses the received ID.

A successful run proves delivery and decoding. Several old clients display
one substitute for many newer blocks or creatures. A change between air and
a non-air sample fails the gallery, including cave air and void air. This
samples one placement per block type, without exercising every property,
mob behaviour, item, rendering path or interaction. For inventory and block changes also run the translation
audit above. Online authentication is tested separately.

## Block state and inventory sweeps

From the repository root, build the release translator and send a distinct
block update for every state in the server registry.

```sh
calx build --release tools/xlate/xlate.calx -o build/xlate
node tests/harness/bin/block-states.js build/xlate
node tests/harness/bin/items.js build/xlate
node tests/harness/bin/texts.js build/xlate
```

On Windows use `build/xlate.exe` throughout. Append release names or
protocol IDs to limit the sweep. Each state has its own X coordinate so the
reader can detect dropped, duplicated and reordered updates. The test checks
packet framing, target registry membership and preservation of air versus
non-air. It also compares block names where available, stair and slab geometry,
door halves, beds, gate and trapdoor position, mounted controls, pillar axes,
spike orientation and waterlogging where the destination encodes it. Numeric
door halves are checked separately. The upper half holds hinge and power,
the lower half holds facing and open. The native protocol provides a control. Older clients can receive
extra block entity packets, which are excluded from the one-update count.
Use the world gallery to exercise actual chunk delivery and the translation
audit to check inventory and interactions. A valid state ID alone cannot
prove a matching shape, appearance or behaviour.

The inventory sweep sends a `set_slot` for each non-air server item. It checks
the decoded packet boundary, window, slot, count, target registry and shared
names, including numeric variants. It also checks selected substitutes such
as explorer maps, coloured cushions and spawn eggs. These are plain stacks.
"Every item" below sends them with components and back again. Use actions need
separate gameplay tests.

The text sweep sends every translation key of the newest version as a chat message with two arguments. It
reads what arrives against the client's own language file from minecraft-data, and fails if the client
would show a key or nothing at all. 26.x has no language file there, so for those it says so and checks no keys. It says nothing
about whether a sentence reads well.

Then it sends each text of `lib/text-cases.js`, with every kind of hover, click, picture and content a text can have, in each place of
`lib/text-places.js`, every packet field of 26.4.1 that holds a text. It fails if anything arrives that the client's game would refuse.
From 1.20.3 on a refused text costs the player the connection. No bot notices that by itself, so `lib/strict-text.js` knows
what each version reads. It was held to the games themselves: `tools/texts` asks thirteen of them about the same texts. The bots of every
other suite read all they are sent with it as well, and fail with "a text the game refuses".

Clients up to 1.15.2 make up an attribute their game doesn't have for that mob, fail on it, and lose the rest of the packet, such as
how many hearts a horse has. `lib/strict-attributes.js` knows which mob has which, and every bot fails with "an attribute the game
makes up".

```sh
node tests/harness/bin/texts.js build/xlate                      # every client, half a minute
node tests/harness/bin/texts.js build/xlate 1.20.6 1.21.10
node tests/harness/bin/texts.js build/xlate 767 --dump dumped     # and writes what arrived, for tools/texts/ask.mjs
```

What a player sees of it is in `tests/harness/scenes/newer-texts.json`, and of the answers to commands and of names from the language file in
`tests/harness/scenes/command-answers.json`, for [Mojang's own client](REAL_CLIENTS.md).

What a client is told its game has is unit-tested through the whole chain (`engine/steps/features_test.calx`). What becomes of a client that isn't
told is in `tests/harness/scenes/pale-garden.json`, for [Mojang's own client](REAL_CLIENTS.md) 1.21.3.

The tag sweep sends the tags of the committed 26.4.1 capture to every client from 1.13 on and
looks for what a real client needs of them. From 1.16.2 to 1.18.1 a client disconnects with
"Incomplete server tags" when a tag its own code names is missing. No packet schema knows those
names and no bot asks for them, so this went unseen until Mojang's own 1.16.5 client was run. They are in
`tests/harness/lib/required-tags.json`, read from the client jars. The sweep also checks
that tags hold IDs the client has, and the members of some that a newer version renamed, dropped or cut down.

Every tag of the server was compared with the client's own once, on all 43 versions (1.13 to 26.4). What a player
notices of the differences is in the sweep: `dirt`, which decides whether a flower is planted at once, the blocks that are heard
when walking through them, and the lamp that stands in for copper bulbs and was dug with their tools. The rest are the server's own newer
rules, which it goes by whatever the client believes, or tags only a server reads. What planting looks and sounds like is in
`tests/harness/scenes/planting.json`, for [Mojang's own client](REAL_CLIENTS.md).

```sh
node tests/harness/bin/tags.js build/xlate
node tests/harness/bin/tags.js build/xlate 754 1.17.1
```

The statistics sweep sends a count for everything 26.4.1 counts, 10,145 things and each count another number, to every client. A client
keeps one count for each thing, the last it gets, so the count of a newer block under its stand-in's name would hide the
stand-in's own. Until 22 December 2026 that happened from 1.13 to 1.21.10: a player with 5,000 oak planks and 3 of pale oak could read either.
The sweep fails when a client is told a count twice, under another thing's name, or not at all though it has the thing.
What the client lacks is left out (`engine/types/stats.calx`). Before 1.13 the variants of a block are one count, and the sweep sees
only that none comes twice; the sum is unit-tested in `engine/steps/s340_393/entry_test.calx`.

```sh
node tests/harness/bin/statistics.js build/xlate
node tests/harness/bin/statistics.js build/xlate 1.16.5 1.20.4
```

The command sweep sends every argument a command of 26.4.1 can have to every client from 1.13 on: all 63 parsers with each form
of what follows them, with and without suggestions, at the end of a command and before another word. It reads the result as
strictly as the game does (`lib/survival/command-tree.js`). A client that meets a parser it lacks, or from 1.19.3 to 26.3 a
registry it lacks, gives up on every command and may leave the server. A registry can be a plugin's own, so one that nobody
knows of is among them: it may cost that argument its help while typing, and nothing else. The sweep prints what each version
gets another parser for.

An older game colours a command red when it doesn't know a name in it, though the server does, and then it completes nothing either. So
wherever a name can be newer than the client, the server is asked for it, or a second argument stands beside the first and takes any word
(`second` in `engine/steps/s777_778/commands.calx`). The sweep counts those second arguments. Only one argument at a place may ask the
server, because the game drops its first question when it asks another, and then shows no suggestions at all.

```sh
node tests/harness/bin/commands.js build/xlate
node tests/harness/bin/commands.js build/xlate 754 1.21.11
```

These sweeps run on Linux in CI, and so do the next two.

The gallery additionally checks the expected ghast model, spikes and pillars,
all dynamic biome names and selected substitutions in fixed biome registries.
These tests do not compare pixels or collision boxes.

#### What a game takes for granted

A packet can be read without a fault and still be about something the client doesn't have. Until December 2026 a brewing stand told clients of 26.2 and
older of a third and a fourth number, where their window has two: the game took them out of a list and failed. The bots took any number.
What a failure costs depends on the game. From 1.21.2 on it closes the connection. Up to 1.21.1 the packet is lost and the player stays: 1.20.5 to 1.21.1 would leave only if the
server's login asked for it (`strictErrorHandling`), and Refract says no. Read in the code of each game from 1.14 on, and *seen* on 26.2 and 1.21.1.

`lib/strict-state.js` remembers what a client was told, by the rules of Mojang's own, and every bot fails with "something the
game fails on" when

- a window gets a stack or a number for a place it lacks,
- an entity gets a value of another kind than it keeps there, or one past its last,
- something that isn't alive swings, picks something up, gets something to wear or has attributes,
- a boss bar or a waypoint changes that isn't there,
- an objective is made twice, or a player leaves a team without being on it.

## Every item

`item-table.js` sends every item of 26.4.1 to every older client and back, through the whole chain in both
directions: as it is, and with each component that changes what it is or does (`lib/item-cases.js`), with the
values the game itself gives them. The items as they are and worn go once more to a player who said yes to the
pack, which is what "With the pack" counts. What is used another way even so goes a third time, to one who rides
and holds the button, for "On a mount". It runs two processes at a time, four in CI (`--jobs`), and takes about a
minute there. While you work, name the versions you changed and leave the rest to CI.

```sh
node tests/harness/bin/item-table.js build/xlate                                # every client, counts per version
node tests/harness/bin/item-table.js build/xlate 1.8.9 1.20.4 --variants "plain,in a box" --out build/items.json
node tests/harness/bin/item-table.js build/xlate 1.8.9 1.20.4 --check           # fails when docs/ITEMS.md says something else of these
node tests/harness/bin/item-table.js build/xlate --write                        # and docs/ITEMS.md
```

For each stack it reads the client's packet with that version's schema, and looks for:

- **broken**: `failed`, `unreadable`, `unknown` (air, or an ID the client lacks), `count`, `text`;
- **`unread`**: an attribute modifier that a game up to 1.15.2 passes over, or has no word for (the variant `each modifier` has
  every attribute);
- **a stand-in unlike the real item**: `kind`, `places` (a block for an item or the reverse), `held back` (up to 1.12.2,
  a block that game won't put down everywhere the real one can go: `NEEDS` in `lib/item-kinds.js`), `use`, `stack`,
  `wear`, `made of`, and `language` for a name the client has a word for but gets in English;
- **something else in a box than in the hand**: `inside`. The variant `in a box` sends every item once more, 27 to a closed
  shulker box. From 1.11 on each has to be there under an ID that game's own list has (`data/registries/item.txt`), and be the
  same item with the same name as the client gets for the plain stack. Boxes and bundles of the other variants are read too;
- **something changed on the way back**: the stack goes back in a creative slot, written as the game writes it,
  and has to be the one the server sent: `lost`, `changed`, `added`, `other item`, `other count`.

What the items are comes from `lib/item-facts.json`, read from the item reports and tags of the server jar with
`bin/item-facts.js <generated folder>`, and from the lists of kinds in `lib/item-kinds.js`.

[docs/ITEMS.md](../ITEMS.md) is the result, and CI fails when it no longer fits what the engine does. A change
that is meant to change stand-ins or components runs `--write` and commits the document, so the pull
request shows what players of each version get instead. A stand-in nothing can be done about gets its reason in
`lib/item-reasons.js`; the others say "Open".

`stand-ins.js` is shorter: what each block and item is shown as on each version, without a judgement. Before a
change to the [mapping rules](MAPPINGS.md) take the list, and after it compare. What it prints belongs in the
pull request, and every line of it needs a look: a rule for one material can move another.

```sh
node tests/harness/bin/stand-ins.js build/xlate --out build/before.json
node tests/harness/bin/stand-ins.js build/xlate-new --compare build/before.json
```

This is a schema check. It doesn't show what the game does with a stack, and only sends it back the creative
way: clicks, drops and books are the survival suite's.

## Every entity

`entities.js` sends the spawn of every entity type of 26.4.1, every value of all its data and what it can wear to every
older client, and reads what arrives as that client's own entity. Then it does the same for players who have the pack. It takes about 30 seconds in `ci`.

```sh
node tests/harness/bin/entities.js build/xlate            # writes docs/ENTITIES.md
node tests/harness/bin/entities.js build/xlate --check    # what CI runs
node tests/harness/bin/entities.js build/xlate --json build/entities.json
```

[docs/ENTITIES.md](../ENTITIES.md) is the result: what each entity is shown as, whether the stand-in has its size, whether it gets
the real name, and which looks and behaviour are lost. The check fails when the page no longer fits what the engine does, and
when a client would get data at an index or of a type its own entity doesn't have. The game fails on both, and from 1.21.2 on
that ends the connection ([why](#what-a-game-takes-for-granted)). The few such cases that are right are in `KNOWN` in `lib/entity-looks.js`, each with its reason.

With the pack there is another mob behind some, such as an iron golem behind a warden, and there are parts in front of them. So all of that is read as
what the client was sent there. Each entity comes twice, the second time in the other order, so that a number that was one thing is another one next: that is how a boat's armor
stands got the data of a display on 1.19.4 to 1.20.1. The check fails for these too:

- Another player sits on each entity, and nothing of ours may hang on them, nor on a mob by itself. A game draws no name over whoever carries something, which is why nobody saw who sat in a newer boat for a while.
- A mob refuses to be tamed, is tamed or falls in love, and a dolphin is glad. The server only sends a number for that. Either the game does it by itself for what it was sent (`data/semantics/entity_events.json`, from the jars), or a cloud of
  particles comes with it (`engine/moods.calx`), and never both.

`lib/entity-looks.js` also says what each field shows a player. A new version's field in neither of its lists stops the
script until it gets a place. A change that is meant to change a stand-in runs the script and commits the page.

This is a schema check. It can't see whether a value that arrives means the same to the client: 1.10.2 has a horse's
flags in other bits, and the page says nothing about that. Nor does it know what anything looks like.

## Every sound

`sounds.js` sends each sound of 26.4.1 to every older client, once as to a player who took the pack with [the newer sounds](LEGACY_TEXTURES.md#the-newer-sounds) and once as to one who didn't, and
reads what arrives by that game's own list.

```sh
node tests/harness/bin/sounds.js build/xlate            # writes docs/SOUNDS.md
node tests/harness/bin/sounds.js build/xlate --check    # what CI runs
```

It also fails for a mob that an older game hears nothing of, or only the thump of anybody who is hurt (`voiceless` in `tests/harness/lib/sound-table.js`, with the few that are
left so on purpose). Until 23 December 2026 that was half of the cows, pigs, chickens and cats, six of the seven kinds of wolf, and most of the young. `tests/harness/scenes/voices.json`
has Mojang's own games play one of each.

[docs/SOUNDS.md](../SOUNDS.md) is the result. The check fails when the page is out of date, when a client hears something else, or
nothing, for a sound whose recordings it has, when it is told a sound it doesn't know, and when it hears the click of a button for
anything else. Seven sounds have no recording in today's game either, such as a cod's idle one (`SILENT` in `tools/registries/same.mjs`): for those silence is right, and counts as the same. It fails too when a client with the pack isn't told to play a sound the pack has by its name there. Which recordings are the same comes from the rules ([MAPPINGS.md](MAPPINGS.md#sounds)), not from the engine's tables.

It also fails if a client isn't told to play a sound as loud and as high as `engine/gen/loudness.calx` says. That table has what the games' own lists of sounds differ by (`tools/textures/loudness.js`),
and how loud a stand-in is beside the real sound, measured in Mojang's recordings (`tools/textures/measure.js`). `packs.yml` compares it with Mojang's lists on `main` and every night. How loud a game really is nobody has measured: it says in its log what it plays, not how loud.

For much of what happens in the world the server only names an event, and the game does the rest. `engine/world_events.calx` tells an older game what it
doesn't know. Each such event goes to every client too, and the check fails unless it hears the same as for the sound by itself, and gets the particles or the older event that belong to it.
`tests/harness/lib/world-events.js` has the first version of every event, read in the games' own code, and why some are left out. `tests/harness/scenes/world-events.json` with `pack=sounds`
plays six of them in Mojang's own game, and `sparks-of-events.json` films wax and an axe on copper, lightning in a rod, a trial spawner and a vault.
`riding-areas.json` clicks an `interaction` on a cow, a villager, a chicken, an armor stand and the player, and on a display on a cow, hits what is under each, and moves the cow. `ominous-items.json` films what hangs over an ominous trial spawner as it comes, grows, turns and goes, from near, afar and in the dark, and `ominous-trial-spawner.json` has a real one with its zombies. The dust under a mace
needs the host, which says what block is there: `mace-hits-the-ground.json` films it.

A block that breaks is such an event too. The check breaks the first and the last state of each kind of block in `engine/gen/breaks.calx` for every client. Who has the pack must get the
block's own sound and pieces of the very block the event would have shown, and who doesn't must get the event. `tests/harness/scenes/broken-blocks.json` with `pack=sounds` breaks five of them
in Mojang's own game, the first one by the event, to compare the pieces.

Up to 1.20.2 a game shows one cloud for every explosion and plays one sound, or none up to 1.14.4, and up to 1.21.8 it doesn't know the smoke of the blocks. `engine/explosions.calx` tells it all three. The
check lets TNT, a small explosion, wind charges, a mace and a silent explosion go off for every client, with the pack and without. It fails unless each hears and sees what it does for that sound and that
particle alone, with as much smoke as there were blocks (`tests/harness/lib/explosions.js`). `tests/harness/scenes/explosions-heard.json` with `pack=sounds` has five of them in Mojang's own game.

Today's server leaves three things to the game that older games leave to the server: thunder, up to 1.16.5, the sound of gear that breaks, up to 1.13.2, and on 1.8 the pop of an item that is picked up and the ring of experience. `engine/unheard.calx` tells those games. The check
lets lightning strike, silent and not, and gives a cow every status there is for gear that breaks. It fails unless each client hears just what it hears when the sound comes by itself, and a newer
one nothing (`tests/harness/lib/unheard.js`). The stage `own-sounds` does the same with a server, and `tests/harness/scenes/lightning.json` and `picked-up.json` in Mojang's own game.

It also leaves a player's own hands to their game, which 1.8 leaves to the server: a block put down, a button, a comparator, a hoe, a shovel. `engine/own_hands.calx` sees in the server's answer to a use what the
hand did. That takes a server that answers, so the check only looks whether every state of those blocks is in the engine's table, and the stage `own-sounds` does the rest. `tests/harness/scenes/own-hands.json`
is for Mojang's own 1.8.9; of its steps only the axe on a log is for 1.12.2, whose game plays the others by itself.
`copper.json` with `pack=sounds` is for games up to 1.16.5: an axe and honeycomb on copper, and wax that comes off. The server never says that there was wax. The newest step remembers where it is, as it does
with what breaks at the first hit (`Obstacles.waxed` in `engine/steps/s777_778/obstacles.calx`). `engine/wax_test.calx` has the same for a change by itself and among many.

A block that a game only knows as an item, such as a lantern up to 1.13.2 or a candle up to 1.16.5, was put down without a sound and with the arm still on 1.9 to 26.2, and on 1.8 with the arm still. The same
module makes up for both. The stage `other-hand` clicks as each game does, listens for the sound, and has a second player count the swings: `tests/harness/scenes/placed-as-items.json` is for Mojang's own game up to 1.13.2, and `looks-in-the-hand.json`
for the same with the pack on 1.9 to 1.13.2: a dye, a pattern, a flower, a torch, a boat, a sign and a bucket, each a picture of a sword and each used. The stage swings the arm that did something, as the games do, and
fails when the player is told of another. `arm-of-the-other-hand.json` films both arms in Mojang's own game: a lantern, a candle, a shelf mushroom, an axe
and honeycomb on copper, each with a torch in the other hand and without. The torch's arm moves first and the right one behind it. A game starts no swing in the first 0.15 seconds of another, so the stage also fails when the player is told of one before that is over.

A game can also know a block and think that it can't go where it is clicked. Then it tells the server of the click, plays nothing and leaves the arm still (`BlockItem.place` and `Minecraft.startUseItem`, 1.14.4 to 1.21.4 jars), and up to 1.12.2 it doesn't even
tell. Pale moss is wool to 1.13 to 1.21.1, where no flower grows, so a flower on it came without a sound and without a swing. The game sends its swing right behind a click that did something, so the module waits two ticks for that and
then has the client hear the block and move the arm. On a machine that stands still for a moment the rest of a click comes a tick or two behind its first packet, and an arm that moves then is only the game's word for the block if it is the arm of that hand. The stage has one click in two such halves. It also has a flower on pale moss, and `a-flower-the-game-doubts.json` is for Mojang's own game. The plants that go down at the click with the pack are in the stage too, and Mojang's own game has
`plants-by-hand.json` from 1.19.4 on and `spikes-and-plants-by-hand.json` from 1.16 to 1.19.3, both also for where it puts down what the server doesn't allow, and `plants-a-server-refuses.json` for a place where nobody may build.

Up to 1.19.2 a sound that goes with a mob is put where the mob is, and what a mob is heard doing by a number of the server's needs the recordings (`engine/voices.calx`). The check gives every client each of the 2,049 sounds with a copper golem
and fails unless it hears what it does for that sound at a place, with the pack and without. It has fangs snap, a sniffer dig, an armadillo peek and a totem save somebody (`tests/harness/lib/mob-voices.js`). What goes by the clock is
tested in the engine (`voices`, `voices_test`), since the translator has none, and `tests/harness/scenes/mobs-heard.json` with `pack=sounds` has a copper golem turn its head, a warden's heart beat, a phantom flap, a breeze whirl, fangs snap and a totem save the player in Mojang's own game. `heard-by-itself.json` has a campfire and candles crackle, a bubble of air pop, a bee hum and get angry, an illusioner show its mirror images, and the player ride a happy ghast and a nautilus. A golem that is
shown as itself is heard when its head turns: `a-golem-heard-as-it-turns.json` films that, with a sheet for each time.

A few sounds have changed sides the other way: today's server tells everybody of flint and steel, shears on a hive, armor that is put on and a saddle on a pig, which older games play by themselves, so their player heard each twice. And since
26.4 the player's own game burps after a meal, which up to 26.3 waits for the server. `engine/played.calx` keeps back the one and adds the other. The check here only compares its numbers with the newest game's lists of sounds, items and food;
the stage `own-sounds` and `tests/harness/scenes/own-items.json` do the rest. A goat horn is the player's own game's too, and there are none up to 1.18.2: the stage `own-worlds` blows one of a data pack, and `tests/harness/scenes/own-horn.json` with `pack=sounds` two of the game's. Where `"times": 1` stands in a scene, Mojang's own game must play that sound once and not twice.
1.9.4 fails there at the helmet: its own game plays that twice, and played it three times before.

This is a schema check. Nobody has listened to every stand-in.

What a game makes of it, the game says itself: `tests/harness/scenes/all-sounds.json` in [a real client's run](REAL_CLIENTS.md#scenes)
has the server play every sound and reads in the game's log which recording it played. It fails when the table has a sound as right
and the game says otherwise.

## The slowest call

Calcite ends a player's connection when the plugin takes more than 20 ms of processor time, or 20 million loop turns, for one
packet. `slowest.js` sends each client version what a large server has: a join with 120 biomes of a data pack, 200 players with
skins, 1,000 commands of plugins, a double chest and an inventory of full shulker boxes, a hall of signs, every statistic, and so
on (`lib/large-server.js`). Then the player clicks a full box and a full book, hands them back in creative mode and closes a book
with 100 pages, each in that version's own format (`lib/large-client.js`). First come the calls of the login itself, which
build the player's translator, on a server with compression and on one without. A player whose game takes the pack with the newer textures gets
the whole join after their answer, and every recipe of the newest game in the book, which each item with a look makes dearer. Then they put
tuff in a stonecutter, for which a game that lacks it is told of all of that once more. A player up to 1.16.5 goes down a shaft, past the height at which the [window onto the world](WHOLE_HEIGHT.md)
moves and the land around them is sent once more. Last, a player with the pack from 1.19.4 on sprints
through a town in which one block in eight is a newer one with displays over it (`lib/town.js`). A tick of that has a limit too, 20,000 turns. From 1.13 on they also
walk away from a street of 256 written signs that hang, and back. On 1.14 to 1.16.5 they take a light block into the hand in a hall full of them, and put it away again. It prints the slowest packet of each version and fails when one is over its limit. What takes more than 90 % of its limit
stands in `ci`'s summary with a warning, and fails nothing. Two changes that are each just under it are over it together, as on 31 December 2026.

```sh
calx build --release --fuel tools/xlate/xlate.calx -o build/xlate
node tests/harness/bin/slowest.js build/xlate               # every version, ten seconds
node tests/harness/bin/slowest.js build/xlate --all 1.8.9   # every case of one version
node tests/harness/bin/slowest.js build/xlate --ms 1.8.9    # in milliseconds, on a machine with nothing else to do
```

Milliseconds worth writing down come from GitHub's machines. They are slower than the one the limits were set on, so `TOO SLOW` only fails the tool when it counts turns:

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots='slowest.js --ms --all 1.8.9 1.12.2 1.16.5'
```

It goes by loop turns, which are the same on every machine, so it runs in `ci`. A million of them take 0.5 to 1.7 ms on the
machine the limits were set on, depending on the work. A server gives a call less: with four servers on one of GitHub's machines a million was up to 7 ms (run 51569348810). The longest call of the `hoard` stage was 7 and 9 ms in two such jobs on 1.11.2 to 1.14.4, and 4 in one on 1.8.9, 1.9.4, 1.10.2 and 1.16.5 (run 51631426790). That morning it was 8 to 14 on the first four (run 51575920682), and 12 to 20 before a window of full boxes took less work (run 51568554759). No packet of a large server took more than 0.95 million on 24 December, or 4.6 ms on GitHub's machines (*timed* on 14 versions, run 51629282152), and the limit is 1.2 million, a
sixteenth of Calcite's own. One that comes many times a minute has 0.8 million. A call of the login has 0.65: every player needs it, and nobody gets in without. What follows the answer about the
pack has 0.45, as after a restart many give it at once. What a player sends stays below 0.4 million. Add a case when you find
something else that grows with a server's age, its players or its plugins.

**Turns and calls are what costs on a server.** Calcite counts each of both inside the plugin, so the same work takes a third longer there than in `xlate`: 5.0 ms instead of 3.7 for a window of
full boxes on 1.11.2, *measured* side by side (run 51572683843). So one loop is better than a function for each byte, and a list that is asked for every stack is searched by halving. How the counters
themselves are found on Linux is 7% of it at most, so there is little to win in Calx.

**What no step changes shouldn't be taken apart.** A chest with 27 books of 50 Chinese pages took 12.7 ms on 1.8.9, the longest of all (*timed*, run 51612770307), and nearly all of it went to
reading each page into a text and writing it again, five times on its way down. Now a step first asks whether the text or the tag has any of the keys it does something about (`nbt.tag.skip_without`,
`types.text.copy_down`), and copies it whole if not: 2.82 million turns became 0.51. Where something does change, it can change where it stands: `steps/s340_393/tags.calx` goes through a tool's tag once, writes its name and its enchantments anew and copies all between them. And of a page in colors `copy_down` takes apart only the part with the color: nine books of 20 such pages went from 5.0 to 3.4 ms on 1.8.9 and from 5.4 to 3.5 on 1.16.5 (*timed*, run 52973823165).

**A slice of a constant is a copy**, unlike one of a list. `find_byte(KEYS[..], …)` copied the 390 KB of translation keys each time, 1,500 times for a chest of enchanted gear, and cost
20 ms with hardly a turn counted. Take a small piece (`words.lookup.line_of`), and look at milliseconds too (`--ms`) after a change that is meant to save turns.

On some versions it also watches the memory. A player's heap gives nothing back until the player leaves, so a buffer that grows bit by
bit leaves holes behind that nothing else fits in. The player gets 160 new chunks and a cow with each, and loses what lies 40 chunks behind, inside a heap like the one Calcite gives
(`xlate --memory`), and the heap may not take more than 1 MiB from the 40th chunk to the 160th. `KEEPS GROWING` means that something large is
made without the room it needs: use `Writer.room` for it.
The same walk says what a chunk takes: at most 127,000 turns up to 1.15.2 and 37,000 from 1.16 on, with a limit a little above. With many
players on a server most of the time goes there ([how to write such a loop](STEPS.md#what-comes-many-times)).

## What a small packet costs

Two of three packets of an evening say that a mob or a player moved, turned or was pushed. No feature has much to do with them, but each can make all of them dearer by asking about each. `small-packets.js` sends a
made-up evening (`lib/made-evening.js`: 40 seconds with 57 players and mobs, in the shares of a recorded one) to 1.8.9, 1.16.5 and 1.21.8, and counts the loop turns of these packets. More than 2 % over what
`tests/harness/small-packets.json` says is red in a pull request, and a warning on `main`. It takes a second, and `check.js` runs it too.

```sh
calx build --release --fuel tools/xlate/xlate.calx -o build/xlate
node tests/harness/bin/small-packets.js build/xlate           # what a packet takes now, beside what is written down
node tests/harness/bin/small-packets.js build/xlate --write   # write that down
```

- **When it is red**, see [Something that looks at packets](STEPS.md#something-that-looks-at-packets). When every packet does have to pay for something, `--write` it and say in the pull request why it is worth that.
- **When it says "cheaper"**, `--write` it too, or the next one can use up what you saved.
- **What moves it**: of 17 states of `main` on 24 December the five that asked something new of every packet added 4 to 11 turns each on 1.8.9, to 172 in the morning. The others moved it by 2 at most.
- **What it doesn't see**: memory that is taken and copied counts no turn. The same day cost 23 % more turns for these packets on 1.8.9, and 16 % more time for a whole evening. For that, weigh the two builds
  ([An evening with many players](#an-evening-with-many-players)).

## The same bytes as before

A change that only makes something cheaper must change nothing a player gets. `same-bytes.js` sends the same packets through the engine of where your branch left `main` and through yours, for all 51 older versions, and
compares every byte that comes out and every problem either reports. It builds both itself.

```sh
node tests/harness/bin/same-bytes.js                                   # what is in this folder against where the branch left main
node tests/harness/bin/same-bytes.js --before 91aab2b4b --clients 1.8.9,1.16.5
node tests/harness/bin/same-bytes.js --no-sweeps                       # in a quarter of the time, and it finds less
node tests/harness/bin/same-bytes.js --seed 2 --each 40                # other made-up packets, and more of them
node tests/harness/bin/same-bytes.js --record visit.bin                # and an evening that evening.js --record kept
```

It took 74 seconds on 24 December, on a machine others used too, for 7.3 million packets and 1.4 GiB of answers. When something differs it names the version, the packet before and now, the packet it came of, and the bytes where
they part, and ends with 1. The same when yours stops somewhere, also if the one before stops there too, as a player loses the connection there. A painting that was one number off on purpose was found on all 39 versions it reaches, and on no other.

Each version has several conversations, each in the order the packets would come, so that what a step remembers counts too (`lib/same-bytes.js`):

- what a large server sends, a walk of 12 chunks and the crowd of [the slowest call](#the-slowest-call),
- the large stacks a player clicks and hands back,
- twelve of every packet there is, from both sides in turn, with random contents about a dozen entities. One in ten or so is refused, and has to be refused for the same reason,
- a walk through a town of newer blocks with the pack, on the versions that take one,
- what the sweeps asked for this version when they last passed on this machine, which `check.js` [keeps](#while-you-work). They have the cases somebody thought about: the painting was found by them alone.
  A machine where no `check.js` ran in two days has none, and so has GitHub.

**What it can't show**: whether the bytes were right before, as only the [sweeps](#block-state-and-inventory-sweeps) and the games know that. Nor what the plugin itself does with them (`plugin/refract_plugin.calx`), as this is only the engine.

## An evening with many players

`evening.js` answers what many older players cost a server: its memory, its processor time and Refract's part of every tick. It starts a
server with a world the game made and a village in it. Players of the versions people use build and dig, open chests, fight a zombie, walk
and fly over new land, go to the Nether, leave and come back, all with ordinary packets. They look at little of what they are sent, so this
is no test of what a player sees: that is what the [survival suite](#survival-gameplay) is for.

```sh
node tests/harness/bin/evening.js --task <name> --players 7 --minutes 4 --stay 90 --rest 15             # does the tool itself still work
node tests/harness/bin/evening.js --task <name> --players 20 --minutes 4                                # what older players cost
node tests/harness/bin/evening.js --task <name> --players 20 --minutes 4 --clients 26.4.1 --no-plugin   # the same evening without Refract
```

**Numbers come from GitHub's machines**, never from a computer somebody works on. Several programs go in one run, each on a machine of its
own, and an evening of 4 minutes is done in ten:

```sh
evening="evening.js --players 20 --minutes 4"
gh workflow run real-client.yml --ref <branch> -f versions=none -f bots="$evening;$evening --perf 60;$evening --clients 26.4.1 --no-plugin"
node tests/harness/bin/wait.js <run>
```

**Before a release** an evening of an hour, with 21 versions that also die now and then, shows what grows slowly. It takes 64 minutes. Look for faults, for who was thrown out, and at the memory over the four quarters:

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f calcite=<release> -f file_run=<run of release-file.yml> -f bots="evening.js --players 21 --minutes 60 --stay 300 --rest 60 --steady 8 --packs \
  --among 20 --only build,chest,fight,stroll,fly,land,nether,die --clients 1.8.9,1.9.4,1.10.2,1.12.2,1.13.2,1.14.4,1.15.2,1.16.5,1.17.1,1.18.2,1.19.2,1.19.4,1.20.1,1.20.4,1.21.1,1.21.4,1.21.8,1.21.11,26.2,26.3,26.4.1"
```

**A mixed evening** checks what happens when players of different versions do all these things together.
With `--strict` they compare their plots after each action and their inventories before each departure, including the last.
A difference still there at a second look, a disconnect, a packet the game cannot read, a fault of Refract's or a missing report fails the run.
The report lists failed attempts separately. A player might die in a fight or have no room for a purchase.

`--seed` chooses the world and the players' plans. `1.8.9:no` declines every pack. In a strict run every fifth player who accepts waits three seconds to answer.
With `--latency 100-300` every second player has a round trip of 100 to 300 ms with jitter. On GitHub a strict evening with latency also loses 0.2% of packets
on the runner's local network, so TCP has to send them again. That part affects everybody.

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots="evening-pair.js --before v0.5.0 --rounds 1 --players 22 --minutes 60 --seed 631 --packs both --among 12 --strict --beside build/plugin/shown.calcite \
  --only build,chest,fight,stroll,fly,land,nether,die,mine,farm,breed,trade,village,end,pack,display,town,bed,ride,windows \
  --clients 1.8.9,1.8.9:no,1.9.4,1.12.2:no,1.13.2,1.13.2:no,1.14.4,1.16.5:no,1.18.2,1.17.1:no,1.19.3,1.19.2:no,1.19.4,1.20.4:no,1.21.8,1.21.4:no,1.21.11,1.21.10:no,26.1.2,26.3:no,26.4,26.4.1"
```

The two builds play in turn even if the first fails its checks. For one build use `evening.js --packs`, leaving out `--before` and `--rounds`.
With the test plugin `halls` installed, add `halls` to `--only` and `build/plugin/halls.calcite` to `--beside` for a visit to its own world.
The `display` scene turns a sign after a copper golem appears. The same two minutes failed before #1119 (run 53048455134) and passed with it (53048458150).

Calcite keeps the last 6,000 individual ticks. For longer runs `ticks.all` has the means over the whole session, including the time of all plugins together.
The Refract row gives its own calls during play, the longest one including joins and the peak of its plugin heap at the end of each quarter.
This is a high water mark. It cannot tell how much is still in use in each player's connection.

The players run on the same machine as the server, which has 4 processors, so they slow it down as well. The report says how long each of
the server's threads ran and how long it waited for a processor, for each tick. Don't take the numbers for those of a server of your own.

**GitHub's machines are not alike**: the same code took a third more on one than on another. So whether a change helps is only seen on one
machine. `evening-pair.js` plays with two builds in turn, before, after, after, before. A build is a file, a release such as `v0.5.0`, or the number of a run. It fetches the last two:

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f bots="evening-pair.js --before <run> --after <run>"
gh workflow run real-client.yml --ref <branch> -f versions=none -f bots="evening-pair.js --town --settings-before newer_textures_displays=0"    # what an option costs
gh workflow run real-client.yml --ref <branch> -f versions=none -f bots="evening-pair.js --calcite-after <owner>/calcite@<commit>"            # what a change in Calcite gives
```

It takes `--at-once` and `--only` as `evening.js` does, and then says when the first player, half of them and the last were in.

| Option | What it is for |
|---|---|
| `--perf 60` | Looks for so many seconds at what the server spends its time on, with Linux's `perf`: `perf.txt` in the run's file has the share of every function, and `perf-lines.txt` where in the plugin's six dearest functions the time goes, instruction by instruction. Then for half as long at who called whom on the server's thread: `perf-callers.txt` has how long each function of the plugin ran together with what it called, and for whom libc, the system and what Calx puts in every program copied, cleared, allocated, gave back and read clocks. |
| `--steady 8` | Fails with `KEEPS GROWING`, the limit and by how much it was passed, if the server has over 8 MiB more for each player in the last quarter than in the second. [Every night does it](#the-two-evenings-of-every-night). |
| `--town` | Not the usual evening: everybody takes the pack with the newer textures and runs through a town of newer blocks. From 1.9 on the nearest of them have displays or armor stands over their stand-ins. |
| `--packs` | Everybody takes the pack with the newer textures, which an owner has on from the start. The usual evening has it off. `evening-pair.js --packs after` says what it costs. |
| `--among 30` | So many peaceful newer mobs, of ten kinds, walk about the village, and everybody takes the pack. `evening-pair.js --among 30 --settings-before newer_mobs=0` says what their looks cost. |
| `--at-once` | Everybody joins in the same second, as after a restart. |
| `--apart 320` | The houses are so many blocks from each other that nobody sees another player, and each has a street of its own. |
| `--chunks` | Says how many of the chunks somebody of the same version had got before with the same bytes, how long ago, and how many of them a store of 4, 16 or 64 MiB would still have had. |
| `--record` | Keeps what the server sent the first 26.4.1 player, for `weigh.js` and `xlate`. Such a file has the game's world, registries and recipes in it: never put it in the repository or in an artifact. |
| `--weigh` | Sends that through the translator for each older version, in a heap like the one Calcite gives a player: what the heap holds, how long a packet takes, and which were the largest and the dearest, and which kinds of packet the time goes to. `weigh.js` does the same with a file you kept. Without `--record`, and always on GitHub, the recording lies in a temporary folder outside the one that is uploaded, and goes when the program ends. |
| `--crowd 18` | With `--weigh`: among so many players who get each packet in turn, so that little is still in the processor's cache. It says too which kinds of packet a player costs the most for in a tick. With `--perf` also function by function. |
| `--count 1.8.9` | With `--weigh`: the instructions of each function, counted by valgrind, which are the same every time. A large copy counts as it costs, and not as an instruction for each byte (`LOOPS` in `lib/evening/weigh.js`). |
| `--against main` | With `--weigh`: whether each version gets the same bytes from the engine of that branch or commit for this evening, and with `--count` how many instructions each of the two takes. For a change that only makes something cheaper. |

### The two evenings of every night

The nightly plays two evenings of four minutes with `--steady 8`, each on a machine of its own for five and a half minutes: 20 players of the seven versions as usual, and four on
1.16.5, 1.19.3, 1.19.4 and 1.20.1 with `--town`. A third is [at every height](#players-at-every-height), five players with `whole_height = true` and without `--steady`. The line that begins with `KEEPS GROWING` says what was passed. To see the same on this computer:

```sh
node tests/harness/bin/evening.js --task <name> --players 4 --clients 1.16.5,1.19.3,1.19.4,1.20.1 --town --minutes 4 --rest 10 --steady 8
```

**It is steady on GitHub's machines.** Five evenings of 20 grew by 0.2 to 2.0 MiB a player and four towns by 0.8 to 1.3 (runs 51319223476 and 51321493328, on five kinds of
processor), and 47 evenings of 20 before them by 2.4 at most. A build from before [#535](https://github.com/TrygveDev/refract/pull/535), whose heaps grew without end, fails in the town
with 14.8, and had 10 to 12 with 20 players after three minutes. Up to `nightly-2026-12-23` a list that grew anew again and again left memory behind in a player's heap.
Since then ([Calx #225](https://github.com/ellipog/calx/pull/225)) it doesn't: with nothing kept or reserved for that, 20 players grew by -1.4 MiB each and the town by 0.8 (run 51556737306).
A usual evening with fewer than 20 players is no use for it: the land they load is still 11 to 16 MiB a player in that time.

### What older players cost

*Measured* on 23 December 2026 on GitHub's machines with 4 processors, the players on the same machine. Everybody builds, digs, fights and flies
over new land all the time, which is more than on most evenings. A tick has 50 ms.

| Who plays | The server's memory | A tick | Refract in it | Run |
|---|---|---|---|---|
| 20 of seven versions, 1.8.9 to 26.4.1 | 1.0 GB, level | 62 to 63 ms | 10 to 11 ms | 51321493328, two evenings |
| 20 on 26.4.1 without Refract | 0.9 GB | 45 ms | | 51319223476 |
| 50 of seven versions | 1.1 GB, level | 192 ms | 53 ms | 51321493328 |
| 50 on 26.4.1 without Refract | 1.1 GB, level | 96 ms | | 51252768981, on a faster machine |
| 50 of seven versions, 24 December | 1.2 GB, level | 136 ms | 31 ms | 51579746916, 11 minutes |
| 100 of seven versions | 1.4 GB, level | 263 ms | 73 ms | the same run, on another machine |
| 50 and 100 on 26.4.1 without Refract | 1.0 and 1.1 GB, level | 54 and 139 ms | | the same run, on two others |
| 20 on 1.16.5 to 1.20.1 in a town of displays and armor stands | 0.54 GB, level | 18 ms | 5.7 ms | 51252742885, before #560 |
| 20 and 50 of seven versions, 24 December in the evening | | | 6.4 and 49 ms | 51657425217, with #701 |
| 20 of seven versions without the pack, and with it | | | 5.6 and 6.3 ms | 51665388592 |
| 20 of seven versions, and the same with newer mobs shown as they are | | | 6.9 and 7.4 ms | 51661701890 |
| 21 of 21 versions with the pack for an hour, 0.3.0 and `main` of 28 December | 1.1 GB at most, level, with both | 42 and 44 ms | 6.9 and 9.3 ms | 52219473579 and 52219470829, on two machines of one kind |

- **Memory**: a player's heap takes 6 MiB on 1.8.9, 1.12.2 and 1.16.5, 5 on 1.20.1, 4 on 1.21.1 and 3 on 1.21.8 (`--weigh`, run 51321493328). It was 14 to 6 before
  [#560](https://github.com/TrygveDev/refract/pull/560). All of it is given back when they leave.
- **Time**: about half a millisecond of each tick for a player when 20 play, most of it for chunks, and 0.7 to 1.1 ms with 50. A machine like this one is nearly full with 20 such players
  without Refract too. The builds of runs 51193492609 (22 December, 23:05 UTC) and 51319223476 (23 December, 11:19) in turn on the same machine (`evening-pair.js`, run 51319556361): 23.1 and 11.1 ms of a tick on one,
  17.9 and 10.3 on another.
- **Room made ahead for what is as large as a chunk** (`roomy` in `engine/wire.calx`) was there for memory, and since 24 December 2026 it is for speed. Without it a call took 7.8 µs instead of 7.0, in four evenings
  in turn on one machine (run 51559254461). A player's heap took 6 MiB instead of 5 on 1.16.5 and 4 instead of 3 on 1.21.8, and the same on the other four (runs 51556737306 and 51556741243).
- **What the many small costs came to** on 24 December 2026, each with both builds in turn on one machine. The day's new blocks, mobs and sounds made an evening of 20 dearer, from 6.7 to 7.8 ms of a tick, and one of 50 from 46 to 51
  (run 51652227060). Asking only who looks at a packet ([#701](https://github.com/TrygveDev/refract/pull/701)) took 5 % off again (6.8 to 6.4 ms, and 51.5 to 49.0). Three more ideas gained nothing that could be told from the noise of 1 to 3 %,
  so they are not in: tables nearer in memory (#723), each followed mob in a box (#727), and following no mobs for who doesn't get to see them as they look (#728).
- **What the pack costs since 0.3.0**, on 28 December 2026 (`325b579dd`), each with both builds or settings in turn on one machine. Without the pack an evening of 20 is as it was, 9.3 and 9.1 µs a call. With it a call is 16 % dearer
  (13.7 and 15.9 µs), and 21 to 24 % in a town and among 30 newer mobs (run 52219393596). In 0.3.0 having the pack cost nothing, and now it is a third more (run 52222167342). About half of that is the displays: with `newer_textures_displays = 0`
  a call takes 14 % less. What newer mobs cost can't be told from the noise. No single change did it (run 52222644800, 2 to 4 % of noise in each step): up to #707 it was 2 %, up to #751 4, up to #767 nothing, #767 itself 8 % and what came after it 9. In a profile it is the
  search for the nearest thousand displays at every block a player goes, which reach 256 blocks since #767 and reached 32 before.
  Played again on `c2c22126f` (run 52240736284) a call is 20 % dearer with the pack, 7 without, 11 in the town and 31 among the newer mobs. There are more calls too, so of a tick Refract takes about a third more with the pack: 13.0 and 16.8 ms.
  Since then the search goes through the chunks only at every fourth block or so, and through what it found there in between (`Around` in `laid.calx`). It takes 36 to 46 % less in five pairs with a profile, and Refract's own code 7 to 14 % less
  (run 52262936818, `b1b3e28a9` and `b8a9ba76d`). Of a tick with the pack that is 11.8 and 11.4 ms, the mean of seven pairs with that run and 52258731396, and nothing in the town.
  On `82bfacdbc`, which has that and #882, 24 pairs on 24 machines (runs 52277136083 and 52277187642), the middle and in brackets the lowest and the highest. Against 0.3.0 Refract takes 17 % more of a tick with the pack (14 to 19, five pairs,
  9.5 and 11.1 ms in the middle one), 6 % less without it (11 less to 2 more, five), 15 % more in the town (two) and 19 and 32 % more among 30 newer mobs (two). Against `c2c22126f` it is 6 % less with the pack (4 to 11, five) and 3 % less without (five).
  Don't lay the numbers of two runs beside each other: the same `325b579dd` took 7.4 µs a call on one machine and 12.9 on another.
- **More than 20 ms in one call** costs a player the connection. It happened 13 times in 86 evenings with 268 million calls
  ([what is known](ROADMAP.md#remaining-work)), and in none of the 37 million calls of the evenings with 50 and 100.

### A crowd

How many older players does one server hold? `node tests/harness/bin/crowd.js --slot <n> --players 500` has that many bots join, on five versions in turn, and stand there. It says how many got in, what the server's memory
is, and on Linux the memory of each heap. Everybody has to get in. `--room 256` says that only so many can, and the run fails with more or fewer. With `--beside <plugin>` a worldgen plugin has to make new land while they are
all there, to see that the players leave it memory to work with. Run it on GitHub, with `-f versions=none -f bots="crowd.js --players 500"`.

*Measured* on 31 December 2026 on GitHub's machines with 4 processors, on `7be89bf56`, with a view distance of 4 and without the pack (runs 53011835694 and 53011839315):

| Who came | Calcite | Got in | The server's memory, before and with them | A heap, middle and largest |
|---|---|---|---|---|
| 300 | b4b0c85c | 256 | 48 and 1,072 MiB | 3.4 and 4.2 MiB |
| 256 | with [#2714](https://github.com/ellipog/calcite/pull/2714) | 256 | 48 and 1,071 MiB | 3.4 and 4.2 MiB |
| 500 | with #2714 | 500 | 48 and 2,046 MiB | 3.5 and 4.4 MiB |
| 1,000 | with #2714 | 768 | 48 and 3,176 MiB | 3.6 and 4.5 MiB |

So each costs 4 MiB as long as they stand still. A player who explores with a larger view distance takes up to 6. New land was made with every heap taken, in about a second for 256 chunks.
All of it is given back when they leave, but for some 300 MiB that the server keeps for itself. The bots were on the same machine, so the times say little.

### Many older players, near each other and far apart

*Measured* on 28 December 2026 on `936aaa0b4`, four minutes for each row and each on a machine of its own with 4 processors, the players on the same machine. In a village they build, fight, stroll and open chests around
each other (`--only build,chest,fight,stroll`). Far apart they do the same with 320 blocks between their houses (`--apart 320`). The usual evening also flies over new land and goes to the Nether.
No call was over its time, nobody on a server with Refract was thrown out, and the log had no errors.

| Who plays | A tick | Refract in it | Calls in a tick, and each | The server's memory, first and last quarter | The same on 26.4.1 without Refract |
|---|---|---|---|---|---|
| 20 in a village | 18 ms | 7.8 ms | 827 of 10.1 µs | 267 and 299 MiB | 4.2 ms |
| 50 in a village | 44 ms | 20.9 ms | 3,411 of 6.2 µs | 393 and 436 MiB | 8.2 ms |
| 100 in a village | 131 ms | 58.8 ms | 8,309 of 6.2 µs | 659 and 689 MiB | 61 ms, with the machine 95 % busy |
| 20, the usual evening | 45 ms | 7.3 ms | 948 of 7.9 µs | 890 and 959 MiB | |
| 50, the usual evening | 119 ms | 28.3 ms | 3,253 of 8.6 µs | 1,225 and 1,216 MiB | |
| 100, the usual evening | 298 ms | 85.2 ms | 6,578 of 9.8 µs | 1,397 and 1,550 MiB | |
| 20 far apart | 54 ms | 3.3 ms | 394 of 8.3 µs | 1,057 and 1,091 MiB | 45 ms |
| 50 far apart | 131 ms | 7.7 ms | 1,008 of 7.5 µs | 2,196 and 2,084 MiB | 125 ms |
| 100 far apart | 646 ms | 62.2 ms | 1,884 of 21.7 µs | 2.6 and 3.9 GiB | not played: twice the console was too slow while the houses were built |

Runs 52240275665 (the village), 52240279768 (the usual evening, and the village without Refract) and 52242912728 (far apart).

- **Far apart nearly all of it is the server's own work** for the land and the mobs around each player. In a village most of what is dear is what the others do, since everybody is told about everybody.
- **Where the server's thread spends a tick with 50 in a village** (39 ms, `--perf` in the first run): 15 ms in Refract, of which 3 only to find the next step that wants a packet, up to 11 in Calcite's own game and network,
  5 in what Calcite does around each call of a plugin, 5 in libc, which copies and clears for all of them, and 2 in giving out memory and taking it back.
- **What is dear for one older player there**, among 18 others (`--weigh --crowd 18`, mean of six versions): 171 µs of a tick, of which velocities take 14 %, entity data 13, small moves 11, world events 9 and equipment 9. Chunks take 2 to 5 %
  in a village and 30 to 42 % in a usual evening.
- **With 100 this machine is too small** for the server and its players together, in all three. After two minutes 95 of them were in the village, 42 in the usual evening and 39 far apart. There the longest call took 90 ms by the
  clock on the wall. Calcite counts only the time a call ran, and none was over its 20 ms, so something else had the processor meanwhile.

- **What was mended after that**, with 50 players and both builds in turn on one machine. The places a packet stops at lie in the order it comes to them ([#857](https://github.com/TrygveDev/refract/pull/857)): 34.5 to 31.1 ms of a tick
  in a village and 27.8 to 24.8 on another machine, and 31.5 to 30.2 in a usual evening (runs 52244728385 and 52247979448). Calcite no longer copies what a plugin may see for every packet ([Calcite #2136](https://github.com/ellipog/calcite/pull/2136)):
  76.7 to 71.5 ms for the whole tick in a village (run 52245898856). That needs a Calcite with that change in it. With 20 players neither can be told from the noise.

**An hour with 100**, on 28 December 2026 with #857 and without the change in Calcite (run 52248336083), each on a machine of its own:

| | 21 versions in a village, with the pack | Seven versions, the usual evening |
|---|---|---|
| A tick, and at the 99th of 100 | 152 and 288 ms | 299 and 560 ms |
| Refract in it | 67 ms | 77 ms |
| Calls, and the longest by the clock on the wall | 228 million, 17.9 ms | 105 million, 68.6 ms |
| Calls over their time, faults, errors in the log | none | none |
| The server's memory over the four quarters | 819, 850, 863, 879 MiB | 1,439, 1,547, 1,475, 1,538 MiB |
| After everybody left | 248 MiB | 379 MiB |
| Thrown out | nobody | one player on 26.4.1, three times, for flying |

It holds, but not at full speed: every tick was over 50 ms, as this machine is too small for the server and 100 players together. What each player costs in Refract, 0.7 to 0.8 ms of a tick, is as in the evenings of four minutes.
Refract translates nothing for a player on 26.4.1, so that wasn't its doing. That the slow server took a player who glided for one who floats is *suspected*, not shown.

**An hour with 21 and one with 50**, on 31 December 2026 with `main` of that day and #1054 (run 52985495807), each on a machine of its own, players of 21 versions who build, fight, fly, go to the Nether, die, leave and come back:

| | 21, with the pack, among 20 newer mobs | 50 |
|---|---|---|
| A tick, and at the 99th of 100 | 59 and 148 ms | 152 and 305 ms |
| Refract in it | 14.7 ms | 48.7 ms |
| Calls, and the longest by the clock on the wall | 68 million, 43 ms | 108 million, 34.9 ms |
| Calls over their time, faults, errors in the log | none | none |
| The server's memory over the four quarters | 1,090, 1,113, 1,126, 1,143 MiB | 1,359, 1,373, 1,393, 1,402 MiB |
| After everybody left | 356 MiB | 385 MiB |
| Joined, and thrown out | 253 times, nobody | 606 times, nobody |

### Where the time goes, by version and by part

*Measured* on 31 December 2026 on GitHub's machines with 4 processors, one to four minutes each, players of seven versions with the pack. No call was over its time, nobody was thrown out and the memory didn't grow.
Don't lay the rows beside each other: the machines weren't alike.

| Who plays | A tick, and the slowest of a hundred | Refract in it, and in the slowest of a hundred | The server's memory at most | Run |
|---|---|---|---|---|
| 20, the usual evening | 33 and 89 ms | 7.3 and 30 ms | 1,127 MiB | 52981466186 |
| 50, the usual evening | 217 and 433 ms | 68 and 148 ms | 1,373 MiB | 52967588701 |
| 50 in a village (`--only build,chest,fight,stroll`) | 51 and 103 ms | 25 and 51 ms | 559 MiB | the same |
| 20 in a town of displays and armor stands (`--town`), without the pack | 26 and 87 ms | 11 and 45 ms | 518 MiB | the same |
| 50 who come in the same second | 24 and 55 ms | 11 and 22 ms | 552 MiB | the same |

What one player costs in the usual evening of 20, by version (`--weigh --crowd 18`, run 52981466186, with #1054). The last column is what goes over the line in the four minutes. A player on 26.4.1 is sent 9.3 MiB.

| | A packet, and the slowest of a hundred | The slowest packet | In each tick | Chunks in that | A chunk | The heap holds | Sent |
|---|---|---|---|---|---|---|---|
| 1.8.9 | 5.8 and 141 µs | 2.4 ms | 188 µs | 45 % | 150 µs | 2.9 MiB | 7.1 MiB |
| 1.12.2 | 4.4 and 91 µs | 2.4 ms | 149 µs | 37 % | 97 µs | 2.8 MiB | 7.1 MiB |
| 1.16.5 | 3.3 and 54 µs | 1.6 ms | 114 µs | 30 % | 61 µs | 2.3 MiB | 7.5 MiB |
| 1.20.1 | 2.1 and 22 µs | 1.8 ms | 78 µs | 20 % | 27 µs | 1.9 MiB | 7.7 MiB |
| 1.21.1 | 1.6 and 19 µs | 1.3 ms | 62 µs | 21 % | 23 µs | 1.5 MiB | 7.6 MiB |
| 1.21.8 | 1.3 and 16 µs | 0.8 ms | 49 µs | 25 % | 21 µs | 0.9 MiB | 7.9 MiB |

What Refract's own time goes to, by the profiles of the same runs (`--perf`):

| | 20, the usual evening | 50, the usual evening | 50 in a village | 20 in a town |
|---|---|---|---|---|
| Finding the steps that want a packet, and taking it there (`pipeline`, `step`, `wire`) | 37 % | 51 % | 63 % | 36 % |
| The steps from 26.4 down to 1.21.9, which are where the newer blocks and displays are | 31 % | 17 % | 5 % | 28 % |
| The older steps together | 3 % | 6 % | 4 % | 12 % |
| What reads items, texts and chunks for all steps (`types`, `mappings`) | 4 % | 6 % | 6 % | 4 % |
| What follows mobs and players (`likeness`, `boats` and the like) | 5 % | 3 % | 4 % | 5 % |
| The plugin around it | 9 % | 9 % | 10 % | 6 % |
| Giving out memory, copies and the rest | 11 % | 8 % | 9 % | 8 % |

No single step stands out, so there is no one place left that would make much of a difference. What Calcite does around each call takes another 11 to 12 % of the server's thread with 50 in a village
(runs 52965339807 and 52967588701). [Calcite #2694](https://github.com/ellipog/calcite/pull/2694) makes that cheaper: a tick takes 5 and 8 % less for each packet in two pairs (run 52970326228). [Calcite #2712](https://github.com/ellipog/calcite/pull/2712)
gives a player's packets of a tick to the plugin in one call, and a tick with 50 in a village takes a third less, with 20 in a usual evening with the pack a sixth (run 53047606171).

### Beside 0.5.0

*Measured* on 31 December 2026: evenings with 0.5.0 and with `main` of that day in turn, on one machine for each pair, `main` with a profile made of itself. Refract's milliseconds of a tick, and what a call takes of what it takes in 0.5.0:

| | `main` (run 52993667096) | `main`, built with a Calx that has [Calx #371](https://github.com/ellipog/calx/pull/371) (run 53007608453) |
|---|---|---|
| 20, the usual evening, with the pack | 8.7 to 9.1, 107 % | 10.5 to 10.6, 99 % |
| 50, the usual evening | 27.5 to 30.4, 112 % | 43.3 to 42.6, 104 % |
| 50 in a village | 26.8 to 31.3, 107 % | 18.2 to 17.8, 100 % |
| 20 in a town, without the pack | 7.0 to 7.2, 102 % | 9.3 to 9.2, 99 % |

So `main` of that day cost a little more than 0.5.0, and nearly all of it was the compiler: the Calx of #1027 had each function look the thread variables up by itself, 27,929 lookups in the plugin where the one of 0.5.0 has 8,586. Everything that came in since 0.5.0 costs next to nothing by itself.
Nobody was thrown out and no call was over its time.

Since #1139 the plugin is built with a Calx that has #371, and after a new profile. *Measured* in turn with `main` just before it (`d139339b2`), three evenings with each on one machine for each pair (runs 53053609575 and 53054368164). What a call takes of what it took:

| | In a village | 20, the usual evening, with the pack | 20, the same without the pack | 12 among 20 newer mobs |
|---|---|---|---|---|
| Linux x64 | 50 players, 78 % | 79 % | | 79 % |
| Windows | 30 players, 94 % | 91 % | 89 % | 92 % |

Nobody was thrown out in the 42 evenings, and no call was over its time.

A step's storage stays where it is while its handlers run, where it was moved there and back for every packet before. *Measured* the same way on Linux x64, with the same Calx and a new profile on both sides (run 53057219339), a call took 92 % with 50 in a village, 92 and 97 % with 20 on the usual evening
with the pack, on a machine each, and 94 % with 12 among 20 newer mobs. It counts as more loop turns in `small-packets.js`, because `std.memory.swap` copies in small loops, which are counted, and a move isn't.

### What a profile gives

The plugin is compiled after an evening of play ([BUILDING](BUILDING.md#the-profile)). *Measured* on 28 December 2026 with the files of two release builds of one commit, `main` at `c2c22126f` (run 52241986923). Each cell is a machine of its own that
played four evenings of 20 players, without, with, with, without: Refract's milliseconds of a tick, and what a call takes of what it took.

| | With the pack, among 20 newer mobs | The same on another machine | Without the pack | In a town, with the pack |
|---|---|---|---|---|
| Linux x64 | 8.7 to 7.1, 78 % | 19.8 to 14.7, 76 % | 6.7 to 5.3, 79 % | 10.9 to 8.9, 86 % |
| Linux ARM64 | 7.8 to 6.0, 79 % | 16.9 to 13.0, 73 % | 13.2 to 9.3, 72 % | 12.4 to 9.5, 77 % |
| Windows | 14.1 to 12.6, 92 % | 22.1 to 19.0, 90 % | 11.1 to 9.3, 90 % | 13.3 to 11.0, 85 % |

Two evenings with the same build on one machine differed by up to 9 % a call. On all twelve, both evenings with the profile took less than both without. Without the pack, some hours and 40 pull requests before, it was 73 to 79 % on Linux x64, 74 and 75 % on ARM64, and 82 to 90 % on
Windows (runs 52195807549, 52201305902 and 52202890258).

Once more with the profiles that are kept in the repository, `3f9abbc32`, 14 players and a machine for each pair (run 52396330936), a call took with the pack and without it: 85 and 82 % on Linux x64, 74 and 75 % on ARM64, 87 and 83 % on Windows.

Each version by itself on 29 December, with displays, hats and name tags in the profile (`265c803f`, run 52496287196). 8 players with the pack among 20 newer mobs, a machine for each pair. What a call took of what it takes without a profile:

| | 1.8.9 | 1.12.2 | 1.16.5 | 1.19.3 | 1.21.4 | 26.3 |
|---|---|---|---|---|---|---|
| Linux x64 | 80 % | 80 % | 82 % | 80 % | 79 % | 86 % |
| Windows | 80 % | 83 % | 81 % | 91 % | 93 % | 96 % |

200 blocks that all turn every half second took 16 to 81 µs less of a tick for each of 10 players on Linux, and 6 to 53 less on Windows, on 1.12.2, 1.16.5, 1.19.3 and 1.21.4.
Both builds gave the same bytes on all 51 older versions on both systems, and every sweep passed with the profiled engine.

With the profiles 0.5.0 is built after, of `843b62909`, a call took 80 % on Linux x64 and 86 % on Windows: 12 players on those six versions with the pack among 20 newer mobs, on three machines for each system, which gave 77 to 87 % and 83 to 90 % (run 52516703847).
The bytes were the same again.

**A whole tick on Windows is no longer than without.** Those three machines had it 2.0 ms longer, of 39.9, so eight more played the same evening, half of them the other way round (run 52521833189). It was 0.5 ms shorter of 36.3, give or take 1.2, 0.9 shorter in the middle, give or take 1.3,
and 2 shorter of 117 at the 99th of 100, give or take 11. It was longer on three of the eight. Refract's own part was shorter on all eight, by 0.9 ms of 6.6, give or take 0.4. Two evenings with the same build on one machine differ by 0.1 to 10 ms. Over all 25 pairs of that day it comes out even.

- **The longest call of an evening is as long as before.** In 56 evenings with the profile and 56 without (runs 52241986923, 52381744424, 52385160152 and 52396330936) it took in the middle 9.1 and 9.4 ms on Linux x64, 5.2 and 8.5 on ARM64, and 31.6 and 31.4 on Windows. These have the machine's own pauses in them.
- **The same bytes** come out for all 51 older versions, on all three systems (`same-bytes.js` with `tools/xlate` built both ways, the same run). With what the sweeps ask, 4.5 million packets, it was only done with the programs for Windows.
- **The longest single calls get shorter.** Of the calls of `slowest.js` that take half a millisecond or more, the middle one takes 86 % of before on Linux x64, 89 % on ARM64 and 84 % on Windows, and the longest went from 6.6 to 5.5 ms, from 6.2 to 5.7 and from
  3.9 to 3.3. A few take longer: the join of seven versions on ARM64, by 0.1 to 0.3 ms of 3, and by 0.1 ms five or six others on each system, such as the statistics on Windows.
- **In the plugin itself** (three turns with each on one machine for each system, 1.8.9 and 1.16.5): all calls of a join take 9 to 20 % less together, those of large fills 23 to 35 % less, and those of a chest with 27 full books 14 to 26 % less. Making the packs takes as long as before on
  Linux x64, 11 % less on ARM64 and 7 % less on Windows. The longest call stayed at 1.2 to 2.5 ms on Linux, but for one of 4.3 in a join, and at 3.5 to 4 on Windows, where it is the start of the server. None came near the limit.
- **The long calls have to be in the profile.** After the evening alone the statistics took up to 29 % longer on Linux x64 (run 52195807549), and it saved an evening no more (101 and 102 %, run 52198775018).
- **ARM64 needs a profile of its own.** With the one from Linux x64 a call took 82 and 84 % (run 52195807549), as the compiler can't use it for 512 functions, and some of those run all the time.
- **Windows doesn't.** After a profile made on Windows a call took 99 % of what it does after the one from Linux x64 with the pack, and 98 % without, one machine each. The slowest calls took 82 and 83 % of what they do without a profile, and the longest 6.3 and 6.6 ms (run 52389789533).
  That is within the noise, so Windows gains less than Linux for another reason.
- **The server holds no more memory.** Ten pairs of evenings on machines of their own, six with 20 players and four with 8 (runs 52381744424 and 52385160152): with the profile the whole server had 5 MiB less on average, from 28 less to 28 more, of 660 to 1,030. What is Refract's of it, its heaps,
  stacks and library, was the same within 1 MiB in each pair. With nobody there it is 73.3 and 73.4 MiB. Two evenings with the same build differ by up to 48 MiB, all in Calcite's own blocks, so one pair says nothing.
  On Windows eight pairs with 8 players gave 3 MiB less of 663 while they play, give or take 5, and 14 less of 177 with nobody there (run 52502632712).
- **What does stay is a block of 24 to 32 MiB** in most starts, with either build: Calcite reads the plugin's file, and a list that grows later takes that block over and keeps all of it. That is Calx's, and [a pull request there](https://github.com/ellipog/calx/pull/293) gives it back. With it a server
  with Refract and nobody there held 44.6 MiB and not 72.2, and one with 20 players 37 and 42 less, with calls as fast as before (run 52385160152).
- **The file is a tenth larger**, 37.2 MB and not 33.9 (`e08d14b1b`). With what came since it is 39.3 MB (`265c803f`). Memory for code is the system's to take back.
- **An older profile loses some of it.** `e08d14b1b` after a profile of 82 commits before took 108 % of what a call takes after its own without the pack, and 110 % on two machines with the pack and newer mobs (run 52389789652, Linux x64, 14 players). 225 functions with 20.9 % of all counts no longer
  fitted. The slowest calls took as long as after its own in the middle, on all three systems, and so they did with one of 131 commits before (run 52385344498).
- **Two evenings give nearly the same profile**: 98.8 and 99.1 % alike on Linux x64 and ARM64, and 28 and 7 of 8,745 functions ran in only one of the two (runs 52383068207 and 52383857262).

### Players at every height

`shaft` and `sky` are played only when `--only` names them. In `shaft` a player up to 1.16.5 goes down a shaft of their own from Y 140 to 12 and is teleported back up, in `sky` they glide from Y 300 to the land, so the [window onto the
world](WHOLE_HEIGHT.md) moves for many of them at different moments. That is with `whole_height = true`, and `--settings whole_height=false` plays the same evening without it.

Read the lines about what failed before the times: a trip that wasn't there in time, a player who died, and how long it took until a `/tp` reached a game (`a teleport was there after …`). On a server with
too much to do a player who was put up high has fallen for seconds before they know it, and that isn't the window. In the first such evening, of 24 December 2026, 74 of 143 trips to the sky and 3 of 158 down the shaft failed, all by the bots' own doing
(run 51582479904): they learned their height from the console's answer, they took a `/tp` that was still on its way for a fault of 64 blocks, and their library left standing what a chunk that comes anew
leaves out, so they landed on ground that no game of Mojang's would still have. All three are mended, each with a test that failed before,
and of 227 and 258 trips of the same twenty none failed (run 51605351348). Five players died there on their way home: they folded their elytra before they asked the console, and took the fall along through the teleport.
Now they glide until they are home.

```sh
evening="evening.js --players 20 --minutes 3 --rest 15 --only shaft,sky --clients 1.8.9,1.12.2,1.13.2,1.14.4,1.16.5"
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots="$evening --settings whole_height=true;$evening --settings whole_height=false"
```

### Everybody joins in the same second

As after a restart on Windows, or when an event begins. The players then stroll and open chests at home for a minute.

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots="evening.js --players 50 --at-once --minutes 1 --rest 5 --only chest,stroll"
```

*Measured* on 24 December 2026 on GitHub's machines with 4 processors, the players on the same machine (run 51560272258). The time is from a player's first packet until the land around them is there.

| Who joins | The first is in | Half of them | The last | A tick afterwards | Refract in it |
|---|---|---|---|---|---|
| 20 of seven versions, 1.8.9 to 26.4.1 | 1.7 s | 2.4 s | 4.2 s | 8 ms | 2.4 ms |
| 50 of them | 1.1 s | 8.3 s | 13.3 s | 30 ms | 12 ms |
| 100 of them | 1.6 s | 11.5 s | 21.3 s | 101 ms | 40 ms |
| 20 on 26.4.1 without Refract | 0.5 s | 0.9 s | 1.0 s | 3.7 ms | |
| 50 on 26.4.1 without Refract | 1.5 s | 2.4 s | 3.2 s | 5.2 ms | |
| 100 on 26.4.1 without Refract | 2.0 s | 3.7 s | 5.7 s | 6.5 ms | |

Everybody got in, no call was over its time (the longest took 6.6 ms), and the server ended no connection. The players on older versions are another program, which needs the processors too, so what lies between the rows isn't all
Refract's. With 100 this machine is too small for the server and its players together.

With 100, 19 bots on 1.21.1 and 1.21.8 left by themselves and came back, 22 times in all: mineflayer gives up when a chunk near it takes over ten seconds. From 1.20.2 on a game says how many chunks it can take in a tick, by how
long the last ones took it, and mineflayer does the same. That their own machine was too busy to take them faster is what this suggests, and not measured.

### Chunks on a slow line

Up to 1.20.1 a game doesn't say how fast it can take chunks, so Refract finds out ([how](../steps/notes/s763_764.md)). `chunk-times.js` says what that does: a player joins and is then put 5,000 blocks away, with 10 chunks
of land around them, and the server says a line every tenth of a second. It tells when the 25th chunk, half of them and the last arrive, and how long a line of the server waited at most. The builds take turns on the same
server program, and a line of `100/10` is 100 ms late each way and carries 10 Mbit/s to the game.

```sh
gh workflow run real-client.yml --ref <branch> -f versions=none -f control=false -f bots="chunk-times.js --builds <run>,build/plugin/refract.calcite;chunk-times.js --builds build/plugin/refract.calcite --answers never"
gh workflow run real-client.yml --ref <branch> -f versions=1.8.9,1.20.1 -f control=false -f scenario=tests/harness/scenes/chunks-line.json -f latency=100/10     # the same in Mojang's own game
```

`--answers` is for a game that answers two seconds late, only at first or never: all chunks have to come then too.

*Measured* on 24 December 2026, with builds from before and after [#609](https://github.com/TrygveDev/refract/pull/609). The first two columns are how long a line of the server waited at most, in Mojang's own games (runs 51577018358 and
51577548578). The last is when the last of 473 chunks was there after the player was put far away, for a bot that answers (run 51577894146, two rounds, the mean).

| Game | Waited after a far teleport, there and back, on `100/10` | Waited at the join | All chunks on `100/10` | All chunks without latency |
|---|---|---|---|---|
| 1.8.9 | 1.7 and 2.0 s, now 0.46 and 0.31 | 2.5 s, now 1.6 | 3.3 s, now 3.6 | 0.51 s, now 0.51 |
| 1.12.2 | 1.7 and 1.6 s, now 0.61 and 0.38 | 2.2 s, now 1.9 | 3.0 s, now 3.2 | 0.48 s, now 0.46 |
| 1.16.5 | 2.0 and 1.8 s, now 0.61 and 0.44 | 1.9 s, now 1.9 | 3.1 s, now 3.3 | 0.47 s, now 0.46 |
| 1.20.1 | 1.9 and 1.8 s, now 0.71 and 0.49 | 2.1 s, now 1.8 | 3.1 s, now 3.2 | 0.45 s, now 0.47 |

- **At the join little is gained**: the first 128 chunks go at once, before anything is known of the line, and the game itself is busy with loading.
- **Many at once** are in as soon as before: with 20 the last was in after 4.5 s and now 4.6, with 50 after 11.6 and now 11.1 (`evening-pair.js --at-once`, run 51577544273, each build twice).

### Many blocks that change at once

Up to 1.13.2 a game works out the light by itself for every block it is told has changed, and stands still meanwhile. Since [#636](https://github.com/TrygveDev/refract/pull/636) it gets the chunk anew instead, from 64 blocks in a
tick on ([how](../steps/notes/s754_755.md#many-changed-blocks-at-once-the-chunk-itself-up-to-1132)). Four scenes say in Mojang's own games what that does:

| Scene | What it does |
|---|---|
| `large-changes.json` | Floors of several sizes at several heights, and a house, while the server says a line every tenth of a second |
| `large-changes-more.json` | The same with a pit, a large tree, a village, sand that falls, 256 signs, 256 chests and 100 blocks of TNT |
| `large-changes-things.json` | What stands in the chunk meanwhile: a sign, an open chest, a head, a banner, a stand, a cow, and the log the player is just digging |
| `large-changes-light.json` | The light under a roof and on a floor, of stone and of glowstone, by day and by night |

```sh
gh workflow run real-client.yml --ref <branch> -f versions=1.8.9,1.12.2,1.13.2,1.16.5 -f control=false -f scenario=tests/harness/scenes/large-changes.json -f latency=100/10
```

*Measured* on 24 December 2026, with 100 ms of latency each way: how long a line of the server waited at most, before (run 51607611964) and with it (run 51612414805).

| What was filled | 1.8.9 | 1.12.2 | 1.13.2 | 1.14.4, which gets the list |
|---|---|---|---|---|
| 16 by 16, 64 blocks up | 0.40 s, now 0.16 | 0.48 s, now 0.19 | 0.35 s, now 0.19 | 0.26 and 0.45 s |
| 16 by 16, 200 blocks up | 1.2 s, now 0.20 | 1.4 s, now 0.20 | 1.1 s, now 0.26 | 0.19 and 0.34 s |
| 32 by 32, 200 blocks up | 9.2 s, now 0.19 | 10.9 s, now 0.20 | 7.4 s, now 0.20 | 0.34 and 0.58 s |

With the pit, the tree, the village and the rest no line waited longer than 0.29 s on 1.8.9, 1.12.2 and 1.13.2, and 0.75 s on 1.16.5 (run 51613988671). The things in the chunk look as in 1.16.5 (run 51613988653).

### The light of newer blocks

What a game makes of the light it is sent ([how](../steps/notes/s777_778.md#blocks-whose-light-the-client-doesnt-know)) only its pictures show. Five scenes, all at night:

| Scene | What it does |
|---|---|
| `newer-lights.json` | A candle, a stone beside it, a lightning rod, a torch beside that and gone again, glow berries, the same picked, a campfire, 81 candles, and all of it gone, each where four chunks meet. The later pictures wait six seconds, since up to 1.13.2 a chunk that comes again for its light can be five seconds late |
| `newer-lights-number.json` | The light the game itself shows (F3) one block beside a candle, two candles, the same after the player was away, a campfire and glow lichen: 2, 5, 5, 14 and 6. With `-f pack=yes` for 1.9.4 to 1.13.2 |
| `lit-candles.json` | Candles with the pack: three and four beside the number the game shows for the light, a room by the light of four of them, two rows from 48 and 28 blocks and over the border of their models, and three put down, lit and put out by hand. With `-f pack=yes` for 1.9.4 to 1.16.5 |
| `nether-vines.json` | Weeping and twisting vines with the pack, by day, by night and from 26 and 42 blocks: hanging, standing, climbed, broken in the middle and put down. Beside them resin, a sculk vein and glow lichen on five sides, and the vine of every game, which has to stay as it was. For 1.13.2 to 1.15.2 |
| `leaning-spikes.json` | Dripstone and sulfur spikes with the pack, each off its place by where it is, near by, by night and from 25 and 45 blocks. The player walks against one, hits it with a sword, puts one down and digs it, and the server says each time whether it is there. Beside them bamboo that has grown out, which has to stay as it was. For 1.14.4 to 1.19.3 |
| `lent-by-name.json` | What 1.9 to 1.12.2 have no state left for, with the pack: icicles, dripstone and sulfur spikes, chains, soul fire beside ordinary fire, conduits, buttons and levers on a floor and under a ceiling. Beside them what is lent to those, a wall of mossy cobblestone, panes of brown glass, a plant of chorus and a wire, near by and from 32 blocks and more. The player digs, walks, presses, lights and puts down. For 1.9.4 to 1.12.2 |
| `beds-of-every-color.json` | Beds of all colors with the pack: in the hotbar, in the hand, put down, in a chest, in frames, on the ground and in the hands of an armor stand. For 1.9.4 to 1.12.2 |
| `void-box-and-nugget.json` | Structure voids between strings, on white wool because a string is hard to see on grass, and a line of string between two hooks. The player aims at a void, walks through it, hits it and puts one down. A shulker box without a color beside a purple one, and an iron nugget. For 1.9.4 to 1.12.2, and 1.11 by itself |
| `leaning-flowers.json` | Golden dandelions, torchflowers and open eyeblossoms with the pack, which the game puts off their place by up to a quarter of a block, near by, by night and picked. For 1.9.4 to 1.19.2 |
| `planes-on-a-stand.json` | What has two crossed planes on an armor stand, from the front, from near by and from behind: amethyst, lanterns, chains, a campfire, plants in a pot, hanging roots, cave vines and a calibrated sculk sensor. Both planes have to be as bright. With `-f pack=yes` for 1.12.2 to 1.19.3 |
| `newer-lights-last.json` | A campfire and a candle for three minutes, in which the games up to 1.13.2 go over the light of a chunk that came again |
| `glow-that-goes.json` | Glow lichen, a campfire, an enchanting table, two candles and glow berries, each put down and dug up by the player, berries that came with their chunk, and a new floor of 256 blocks of glowstone from the chunk beside. The names of the pictures say the number the game has to show (F3) |
| `copper-bulbs.json` | Copper bulbs near, afar, at night and in a room. A signal turns them off and on, one becomes another kind, a wall of them goes on at once, and one is put down, scraped, dug and pushed |
| `lamps-that-are-none.json` | A lightning rod, an oxidized bulb and a candle, two chunks apart, five times in four and a half minutes. With 81 chunks in sight the games up to 1.13.2 have gone over all the light once by then. 0, 3 and 2 on F3 |

```sh
gh workflow run real-client.yml --ref <branch> -f versions=1.8.9,1.12.2,1.13.2,1.14.4,1.16.5,1.20.1 -f control=false -f scenario=tests/harness/scenes/newer-lights.json
```

*Measured* on 24 December 2026 with bots and 100 ms of latency each way: the light is there 0.15 to 0.2 s after the block from 1.14 on, and up to 1.13.2 as soon for the first and 2 to 4 s after for the next ones, which wait for each
other (run 51621594609, with the pack 51622426361).

## The meaning of every field

`semantics.js` sends every value of every field of every packet through one step at a time, both ways, and compares what each
side means by it with the tables in `data/semantics` ([tools/semantics](../../tools/semantics/README.md)). It finds enums and IDs that
are passed on by number, fields that don't arrive, and packets a step makes up.

```sh
node tests/harness/bin/semantics.js                        # all 51 steps, about a minute with four jobs
node tests/harness/bin/semantics.js 404 --packet boss_bar  # one step, by its lower protocol
```

It is a tool for the person who works on a step, not a check. Many of its lines are right: the values are made up, so handlers refuse
some, and a changed number is often the point of the step. Read the ones about your packet.

## What the games themselves read

`every-value.js` makes a packet for each value a server of 26.4.1 can send: every number of every registry and enum, in every packet, item
component, entity field, particle, recipe and block entity. With them goes every text of `text-cases.js` as a chat message, and one without a style, an empty one,
a list and all of them in one in every place a text can stand (`text-places.js`). It sends them through Refract, and then the code of each older game, taken from
Mojang's jar, reads what comes out. A client that refuses a packet closes the connection, so each complaint is a player thrown out.

```sh
node tests/harness/bin/every-value.js build/xlate                                    # all 51 games
node tests/harness/bin/every-value.js build/xlate 1.20.4 --packet '^sound' --games ~/games    # one game and some packets
```

It needs Java 25 and, for the packets of a login, Calcite. The games are fetched from Mojang into a folder that is deleted again, or kept in
`--games`; they may not go in the repository, a cache or an artifact. In a folder that is kept, a game that got the same packets before isn't asked again, and what it said then counts: after a change in one step only the
games that get something else are started. The join is kept there too, for the same Calcite, as no two are alike. Two games with all 66,000 packets took 71 seconds and then 16 (23 December). `--packet '^none$'` looks at the join alone. It runs every night and in the round before a release. To run it for a branch, on three machines:

```sh
gh workflow run reads.yml --ref <branch>
```

With `--shown build/plugin/shown.calcite` (`bash tests/harness/plugins/build.sh shown`) the player who joins is then shown everything that test plugin has:
holograms, figures, displays, sidebars, a team, lines in the player list, bars, blocks, a border, a dialog and a camera, as plugins
show them through Calcite. `/see alone` in it leaves everybody out of the player's list, for the stage `hidden`, and `/see below` moves a line, for `lines`. With `--packs mine,newer` the server has two data packs of ours (`lib/data-pack.js`): `mine` with worlds, biomes, enchantments,
paintings, songs and trims of its own, all of which the player sees, and `newer` with something no older game has in every place where an entry can name something. The nightly run does both. That part also fails when a client is given an entity ID it already has for another entity
(`lib/entity-ids.js`), as the new one takes the other's place.

A value counts when 26.4.1's own code reads it. One it takes for another value isn't something a server sends, and is left out, and so is what the rules in
`lib/every-value.js` say no server does, such as a recipe that makes air.

Mojang published no names for the code from before 1.14.4. `tools/texts/java/Unnamed.java` knows the few classes it takes by what is in them: the list of
the states of a connection, the two directions, and what starts the game's registries. It asks for a packet by its number, as the game does.

**What it doesn't show:** whether the value means the same after the way down, only that the game can read it; and
two values that only go wrong together. What Refract drops because it couldn't read it shows as a fault of its own.

### What the server reads of the older games

`--up` goes the other way: every value a player of an older game can send, in play and from 1.20.2 on while the server configures them, first read by that game's own
code, then sent up through Refract and read by 26.4.1's. A server that can't read a packet closes the connection, and one Refract drops is a click that never happened.

```sh
node tests/harness/bin/every-value.js build/xlate --up --games ~/games                             # all 51 games, 4 minutes
node tests/harness/bin/every-value.js build/xlate 1.12.2 --up --packet set_creative_slot --games ~/games
```

Most of it is what a player in creative mode has in hand, as the server takes such a stack as it is sent (`lib/creative-stacks.js`): every stack a server can send
back again, what the game's own list has, a picked block with what is in it, and what players make by command and keep in a saved hotbar, such as a sword with
sharpness 1000. Up to 1.12.2 a book, a name on the anvil or a command block goes through a plugin channel
(`lib/channels.js`), and every game says there who it is and which mods it has. A click in a dialog comes from there too. What a player writes is short, long and in letters of more than a byte. `NEVER` in `lib/every-value.js` has what the game's server reads and
no player sends, each with the reason.

It leaves out the login, which Calcite reads itself, and what only moves the connection on (`ONCE`).

### What the bots' schema has wrong

`--own` turns it round, and has each game read what is made from the schema the bots have of it. That is how the
[mistakes in minecraft-data](#known-faults-in-the-libraries) were found.

## Placing and using every block

The survival suite plays with chosen blocks. This one goes through all of them: players of an old version
place every item that places a block (on the ground, on two walls, under a ceiling, on itself and at their
feet) and click every block with an empty hand and with the items that do something to it. A 26.4.1 client
looks on and says what became of the blocks, and that is compared with the same clicks by a 26.4.1 player.

Each click goes where that version's own client would send it: along the line from the eye to the first outline
it meets, with the outlines of the blocks it is shown. Those come from Mojang's servers
([tools/blocks](../../tools/blocks/README.md)) and are not in the repository.

```sh
cd tests/harness
# What 26.4.1 does. Twice, so what depends on chance is known and left out.
node bin/block-use.js --task <name> --facts <folders> --reference <file> --clients 26.4.1
node bin/block-use.js --task <name> --facts <folders> --reference <file> --clients 26.4.1
node bin/block-use.js --task <name> --facts <folders> --reference <file> --clients 1.8.9,1.12.2,1.16.5
```

Thirty players (`--players 30`) take about twenty minutes for the first reference, and five to ten for each run after, which only
tries what did something. A state is told as if the player looked east, since the same block may stand on another side of the
player from run to run.

`--what place`, `water`, `hand` or `tools` plays one part, and `--only <regex>` some blocks. With `--trace` every
player's packets are in the log folder. The bots don't guess
ahead as a client does. Instead each click is checked for the server's word on the two places a client may have
changed by itself, and a click without it is a block that stays wrong.

A case that differs is played once more at the end, by at most eight players, and told only if it differs again: when the machine stands still
for some seconds, a hundred answers come too late. `<protocol>-once.json` in the log folder has those that differed only the first time. The same
case there in every run is worth a look.

What is left out, as it isn't a fault: a second click that meets another side of the block just placed, because the
stand-in has another form there (the log says how many), where a dragon egg jumps to, how old a fire is and where it goes on to, what lies around from the click before, the light a daylight
detector measures and the age a vine starts with. A block an old client can't point at at all, such as water, is
only told if a click does something to it on 26.4.1. Water plants before 1.13 and fire before 1.16 are not clicked: those clients have nothing there to aim at. TNT
doesn't go off in these runs, or it would take the blocks of the players beside it.

## Real-client checks

[Real clients in CI](REAL_CLIENTS.md) runs Mojang's own client for any version, unattended, and gives
you its log and screenshots. What follows is an older check by hand.

On 2026-12-21 a signed-in Modrinth account reached multiplayer on Vanilla 26.3
and Fabric 26.2, 1.21.10 and 1.21.1 against a local development Calcite 26.4.1
server using the earlier `plugins/+raw_packets/` layout. Online mode and secure profiles
were enabled. These were join checks. The 18 gameplay stages use bots.

To reproduce, launch one profile at a time against the loopback server, check
the game reaches multiplayer, inspect the client log for registry and decoder
errors and confirm continued presence with `list` before quitting. A server
login message alone can precede a client rejection. Keep account details and
client logs out of the repository.

The original bundle failed the audit on all five control protocols (777, 773,
767, 765 and 760) despite passing their eight bot stages. The corrected bundle
passed the scan on all 52 protocols. A concurrent encrypted run lost protocol
774 during configuration and recorded a host fault. The isolated runs passed all
318 checks each with compression enabled and disabled. Retain failed attempts when investigating intermittent timeouts.

## Online login

```sh
node tests/harness/bin/online.js --calcite <exe> --plugin refract.calcite
```

This joins one server in online mode with every version from 1.8 to 26.3, once with a session that isn't valid and once with one that is. A valid one has to reach play under the UUID the
session service gave, load ground, chat and leave. The other has to be turned away before it has a profile. The session service is a stand-in on the same machine, so no account is needed. 26.4 and 26.4.1
speak the server's own login: `upstream/check-online.mjs` alone tests those two as well, but it needs Calcite's sources (`--calcite-src`).

With `--secure-chat` the server asks for signed chat, as it does by default. Each version below 26.2 joins once and says something: from 1.19.3 on it has to come through, and through 1.19.2 the server has to
tell the player why it doesn't. With `--any-chat` the server doesn't ask for it, as the README tells an owner whose Calcite can't tell the versions apart. What each version says has
to come through then, and the server's log has to mark it `[Not Secure]` through 1.19.2 and no later. `--older-unsigned` is the same on a server that asks for it and has `unsigned-chat-for-older-versions=true`, which
Calcite 1.0.2 and older don't know.

`--together` is about who reads whom. A player on 1.12.2, 1.16.5, 1.19.2 and 26.4.1 are on one server that asks for signed chat. Each says something, does `/me` and whispers to the next one,
first on a server as it comes and then with `unsigned-chat-for-older-versions=true`. The one on 26.4.1 (`lib/online-client.js`) signs what they say and takes a player's message without a signature for a fault, as
the game does there. It also prints what the server's log says to the owner.

`--every-way` does all of these, one after the other, in about four minutes on GitHub. It leaves the setting out for a Calcite that doesn't know it. That is what runs every night and in the round before a release. For a branch: `node tests/harness/bin/bots.js online.js --every-way --github --machines 1`. The last line says how long Refract's slowest
call took. All versions join the same server, one after the other. With four servers side by side, each still making its packs, the first login on one took 20.8 ms where Calcite allows 20, and the
player was thrown out (run 51072922504).

## What can't be tested automatically

- **Real accounts.** `upstream/check-online.mjs` uses a local session service. Its
  responses do not establish that a real Mojang account can join. With `--secure-chat` it also has a chat key for each
  bot, made for the run, and the server asks for signed chat as it does by default.
- **What a real client does with a packet.** `validate` checks layout; the bot checks what
  mineflayer understands. Neither renders the world, plays sounds, runs the client's own
  prediction or checks that a translated block looks right. Rendering, particles, sounds,
  animations, the tab list's looks and the like need a person with the real client.
- **Packets the scenario never causes**: combat with mobs, vehicles, villagers, books, signs being
  edited, scoreboards, other players, portals walked through and most of the rest. They're covered by
  `validate` on fixtures only.
- **Semantics of synthesized packets.** They're structurally valid and semantically random.
- **mineflayer's own limits.** Its physics and movement are close to vanilla's, not identical; a
  movement check that depends on exact client physics may pass or fail for mineflayer's reasons.

## Known faults in the libraries

**minecraft-data gives these fields another form than the game does.** `CORRECTIONS` in `lib/versions.js` and the code above it put them right for the
harness and its bots. The supplement of 26.2 to 26.4.1 was made from minecraft-data and has the same ones. Another tool that
reads either has them wrong, and until 22 December 2026 the bots had most of them wrong too: what they said of these fields before that proves nothing.

| Versions | Field | minecraft-data | The game |
|---|---|---|---|
| 1.10 to 1.12.2 | Falling dust in `world_particles` | Nothing behind it | The number of its block |
| 1.17 to 1.18.2 | `sculk_vibration_signal.destination` | For the names `block` and `entityId` | For `minecraft:block` and `minecraft:entity` |
| 1.19 to 1.20.2 | The vibration particle on its way to an entity | Three varints: the entity, its eye height, the destination | A varint and a float: the entity and the height |
| 1.19 | The variants of cats, frogs and paintings in entity metadata | Missing, so nothing after them can be read | A varint |
| 1.19 to 1.21.8 | `optional_global_pos` in entity metadata | A name | The dimension's name and a position |
| 1.20.3, 1.20.4 | A particle in entity metadata | Only its kind | The kind and what belongs to it, such as a block |
| 1.20.3, 1.20.4 | `explosion.sound` | A number | A name, and a range if it has one |
| 1.20.3, 1.20.4 | `positionType` of the vibration particle | A name | A number |
| 1.20.5 to 1.21.1 | `potion_contents.customName` | There | Came with 1.21.2 |
| 1.20.5 to 1.21.1 | `declare_recipes`, the type | Has `crafting_special_banneraddpattern`, so each type after it is one too high | Hasn't |
| 1.20.5, 1.20.6 | `wolf_variant` and `painting_variant` in entity metadata | The number and one, or the variant written out after 0 | The number |
| 1.20.5 to 1.21.1 | `food.effects[].effect` | The effect's number | The number, and then how strong and how long it is and how it shows |
| 1.20.5 to 1.21.1 | `food.usingConvertsTo` | A slot | Came with 1.21, with a flag in front |
| 1.20.5 to 1.21.1 | An instrument written out | `useDuration` is a float, with a description at the end | A varint, and no description |
| 1.20.5 to 1.21.3 | A trim material written out | No `itemModelIndex` | A float after `ingredientId` |
| 1.20.5 to 1.21.1 | The same, `overrideArmorAssets[].key` | A name | A number |
| 1.20.5 to 1.21.4 | `can_place_on` and `can_break`: the least and the most a property may be | Texts | Each has a flag in front |
| 1.21, 1.21.1 | `title` and `author` of a painting variant written out in entity metadata | There | Came with 1.21.2 |
| 1.21 to 26.4.1 | `width` and `height` of a painting variant written out in entity metadata | Four bytes | A varint |
| 1.21.2, 1.21.3 | `custom_model_data` | The lists of 1.21.4 | One number |
| 1.21.2, 1.21.3 | `explosion.playerKnockback` | Floats | Doubles |
| 1.21.2 to 26.4.1 | `move_minecart.steps[]`: the position and the movement | Floats | Doubles |
| 1.21.2 to 26.4.1 | `move_minecart.steps[]`: `yaw` and `pitch` | A float | A byte |
| 1.21.11 | `chat_command_signed.checksum`, from the client | A signed byte, so a bot that signs falls silent at the first one above 127 | An unsigned one, as in the versions around it |
| 1.21.6 to 26.4.1 | `custom_click_action.nbt`, from the client | A flag, and the NBT | Its length in bytes, and the NBT, or a 0 for none |
| 1.21.9 to 26.4.1 | `bees.bees[]` | Begins with the bee's NBT | The number of the entity type comes first |
| 26.1 | `instrument`, `jukebox_playable`, `provides_trim_material`, `damage_type` | A flag in front, and a name without it | No flag |
| 26.1 to 26.4.1 | `damage_resistant`, `provides_banner_patterns`, `blocks_attacks.bypassedBy` | The name of a tag | A set: a tag, or a list of numbers |
| 26.1 to 26.4.1 | `chicken/variant`, `chicken/sound_variant`, `zombie_nautilus/variant` | The number and one, or a name after 0 | The number |
| 26.3 to 26.4.1 | `teleport_randomly` of what eating does | Only the diameter | `directional_particles` after it |


- minecraft-protocol 1.68.0's writer for `registryEntryHolder` skips the 0 byte that marks an
  inline value instead of writing it, into a buffer from `Buffer.allocUnsafe`, so the byte is
  whatever was in memory. The harness serializes into zeroed buffers to stay deterministic. A
  mineflayer client sending such a field would send garbage; no serverbound packet the bot sends
  has one.
- minecraft-protocol gives an unsigned message the salt 1. The game leaves it 0 (1.19), and Velocity ends a 1.19 connection that has a salt and no signature. `correctPackets` in `lib/bot.js` mends it.
- minecraft-protocol opens one chat session for a connection. The game begins a new one on each server a proxy takes it to, and so does `signChat` in `lib/bot.js`.
- flying-squid 1.12.0: see "Proving the harness".
- Calcite's protocol bot says in its comment that its record numbers states as vanilla's
  `ConnectionProtocol` orders them; the records it writes use handshake 0, status 1, login 2,
  configuration 3, play 4. `capture` reads them that way, checked against what each state holds.

## Licences

The harness's direct dependencies are MIT except **minecraft-protocol (BSD-3-Clause)** and
**vec3 (BSD)**. Among indirect ones are Apache-2.0, ISC, BSD-2-Clause, 0BSD, CC0, BlueOak and one
with no licence field (`range`, a flying-squid dependency). All are test-only: none is shipped with
Refract, and none is copied into it. minecraft-packets (MIT) is downloaded into the cache, not
committed. The committed capture is Calcite's output (MIT) on a flat world, and holds no Mojang
assets.

## Recording compatibility

Use a server of the commit in [Building Refract](BUILDING.md), or a newer one.
With the plugin built, the harness dependencies installed, `REF` set and
`REFRACT_CALCITE` pointing to that executable, run the relevant probes.

```sh
node tests/harness/bin/refract-e2e.js --task direct --clients 1.15,1.15.1,1.15.2 --record
node plugin/check.mjs --bot --record
node upstream/check-online.mjs --calcite "$REFRACT_CALCITE" --calcite-src /path/to/calcite-source --record
```

The default direct matrix includes every enabled client through native 26.4.1.
The direct harness records each result, including failures. A join needs login, spawn
and chunks. Play also needs all 18 stages, a clean leave and no server error. The two
specialized suites record their positive results only on a complete successful run.
They cover 26.2 through 26.4.1 joins and 1.8 through 26.4.1 online login respectively.
The latter requires the host-owned legacy login exchange in Calcite #1350.
The online session service runs locally. Runs using `--trusted` or expecting a mismatch
do not certify support. For host debugging with only #1329, use `REFRACT_EXPLICIT_GRANT=1`
without recording results.

Each direct run logs the protocol actually sent in the handshake. A 1.9.1 bot uses
the library's protocol 108 data under `1.9.1-pre2`. A 1.14.2 bot uses the 1.14.1
codec and announces protocol 485. Repeating a client keeps a separate trace for
each attempt. Every attempt has to pass to earn a checkmark in that run.

To import existing direct reports, pass their JSON paths in chronological order to
`node tests/harness/bin/compatibility.js`. Use only runs for this server version.
Reports without a matching `announced` value for each client must be rerun.
New reports record their installation mode. The importer rejects `explicit-grant`
reports. For older reports, verify the install mode before importing.
The column "Mojang's own game" is Mojang's own client. Give the script the `report.json` of a [tour](REAL_CLIENTS.md),
`client-<version>/<version>/refract/report.json` in the run's artifact. Only a tour that passed whole counts, and one that
failed is written down as failed, so wait with a fault that is being mended.
A check mark comes from these records only, never from packet schema checks, a merged step or
the availability of a protocol number.

Commit `docs/compatibility.json` together with the code, and none of the pages made from it.
Those are [renewed in a pull request of their own](CI.md#the-compatibility-pages). `ci` makes them from the sources of
each pull request, fails when a record is wrong or a page can't be made, and shows the table and what
changes on it in the run summary. It does not launch a Minecraft server. To look at them yourself:

```sh
node tests/harness/bin/compatibility.js                  # whether they can be made, and which would change
node tests/harness/bin/compatibility.js --out <folder>   # puts them there
node tests/harness/bin/compatibility.js --write          # renews them, for that pull request
```

### The numbers on that page

Nobody types them. `tests/harness/lib/how-much.js` counts them from what Refract sends by, and reads the rest from the other generated pages. So a
pull request that changes one of these moves them, and needn't do more for that than run its own generator:

| Column | Counted from |
|---|---|
| Blocks | `engine/mappings/mappings.bin`, and `blocks` in `tools/textures/made.json`: those the pack shows, and those that look right already. So does a block that has nothing of its own to see in the newest game, where the older one shows nothing either (`unseen.js`): air of another name, and a column of bubbles, as the server sends those. One that has an outline, or a mark for who holds one, isn't such a block. 1.8 without the pack, as it is off there |
| Items | "Not in that game" in [ITEMS](../ITEMS.md), and `items` in `made.json` |
| Mobs, sounds | "Itself" in [ENTITIES](../ENTITIES.md), "The same recordings" in [SOUNDS](../SOUNDS.md). A marker, which no server tells a player of, counts on every version for as long as the newest game's own class says so (`untold` in `made.json`, by `tools/textures/untold.js`) |
| Use: blocks | [BLOCKS](../BLOCKS.md), which the same script writes: the shape and hardness of every version's blocks (`tools/blocks/shapes.bin`), what each block goes as (`mappings.bin` and `engine/textures/alike.calx`) and what the pack shows (`engine/gen/looks.bin`) |
| Use: items | "With the pack" and "On a mount" in ITEMS, and what [isn't counted](#what-isnt-counted) |
| Use: windows | The three lists at the top of [WINDOWS](../WINDOWS.md), which are written by hand. ▸ comes from its table of what bots have played |

`formless` in `tests/harness/lib/block-acts.js` finds the blocks of 26.4.1 whose form no block of an older version has, and `formsFor` says for one block which states there have it.
[BLOCKS](../BLOCKS.md#no-block-has-its-form) has them by name. `how-much.test.js` holds the names for 26.3 down to 1.21.9: when it goes red because one is gone, that block can be mended.

#### What isn't counted

100 % is everything that version's game can do. What a game can't have, whatever a server sends and whatever pack it takes, leaves the count of that version, above the line and below it.
The numbers are public, so the line is drawn hard, in one place (`tests/harness/lib/not-counted.js`), and [the page](../COMPATIBILITY.md#what-isnt-counted) names all that left, with how many and why:

- "Can't" takes a proof: read in that game's jar, or tried in that game. Where it can be, a program finds it and a test holds it, so that it doesn't go stale. Never write a name into the list by hand.
- What is hard, costs too much, isn't done yet, has not been tried or is a choice of ours is missing. So is what is in doubt.
- Where a game can have a part of something, that part counts, and the page says which.

For blocks `allItCan` in `block-acts.js` is that program. It goes state by state through what a block goes as, and looks in all blocks of that game for one that is nearer: right to bump into or to aim at where this one is wrong, and no further off in the rest. If there is
one, the block is missing, unless that one can't be used:

- A pack can only lend a state the game has twice. A state that is the only one of its block with its form is one players meet as what it is, and lending it would make that wrong. Which of the others really look the same takes the game's own files, so all of them count as such that could be lent.
- A real one could also lie under a display that hides it. `node tools/textures/beside.js` measures in Mojang's models how much of it would still be seen, for the states it is nearer for, and writes `beside.json`, with a number of its own for each version from which that changes. Up to 3 % is hidden, and so is what isn't measured. One that more than half of the clicks on the newer block would go past isn't nearer, unless even more go past what it is now. Run it again when the program names a block it doesn't know.
- One that breaks at one click, is climbed, holds who is in it, burns or changes by itself at a click is no nearer, if the real one doesn't.
- For a block that breaks at one click where the real one takes a moment, one is nearer that doesn't, has a form no further off, and takes a hand a time no further off than none at all. A pale moss carpet takes three ticks: lichen with its six would do, and a rail with its 21 wouldn't.

For items `beyond` in `item-acts.js` is that program. It starts from what [ITEMS](../ITEMS.md#used-another-way-even-with-the-pack) says is still used another way with the pack, and asks of every item in that game whether it does the same at the click,
in a slot and as it wears. If one does, the item is missing. If one does all but the size of a stack or the bar, the item counts by its use. Only if none does its work it leaves the count.

**1.13 to 1.13.2.** `stacksByUse` checks only items whose sole difference is the stack limit. The model has to keep its own look alongside the original item.
In the three client jars, look for the class with both `lefthanded` and `cooldown` (`asw`, `asz`, `ata`, in order). Its constructor registers `damage` and `damaged` only for positive durability.
The nested builder sets the stack limit to one in that case and rejects a later stack limit. The other two properties depend on the player or on all stacks of one item.
Find every caller of the same registration method by its descriptor (`(Lpc;Lasz;)V`, `(Lpc;Latc;)V`, `(Lpc;Latd;)V`).
The only additions are the clock and compass, pulling a bow, a cast rod, broken elytra, a raised shield and a thrown trident. None lets the server choose a picture per stack.
The [stack test](LEGACY_TEXTURES.md#in-the-hand) shows which clicks this affects. For an item that changes in the hand, check the action again. Only beds place both halves of a bed, and only milk and potions are drinks. Each takes a slot.
The spare states in `again.json` start at 1.14. Their absence below that is no evidence against placing a block.

**Windows on 1.13 to 1.13.2.** The window handlers (`csy`, `cti`, `ctj`) have just one furnace screen. The book screens (`ckq`, `cla`, `clb`) turn a written book's pages locally and have only Done beside the arrows.
A pack cannot change where those clicks go. `windowsByUse` checks the bot's layout against [WINDOWS](../WINDOWS.md). In [run 52968949141](https://github.com/TrygveDev/refract/actions/runs/52968949141)
all three games showed the titles, slots, flames and arrows, took iron and steak, changed the lectern to page three and took the book. Its book in the world is a separate question.
The [same run](#the-same-bytes-as-before) compared all 37 later protocols against the branch point. All 135,544 packets matched.

A block that an item puts down has to look right at the click too, so its item only helps if a pack can draw on enough of its states. What goes several times in one place, as petals do, needs the looks of the first and of the second from the same
stack, as the next click can come before the server has answered the last. `node tools/blocks/again.mjs` asks the games which blocks go like that, and writes `again.json`.

For [displays](../ENTITIES.md) `display-acts.js` is that program, down to 1.9. It has every value of those games' entities that text, an item, a block or a turn can go into, and what a player would see of each. A value nobody has looked at stops its test. Of each part of a display it says how much
such a game can show, and what of that isn't done. Take out what you have done there. Once nothing is left, the display counts among the mobs by itself, and the page names what it goes without.

A block that is solid where it shouldn't be, or not solid where it should, or can't be aimed at is missing too, whatever its form. Only fire isn't up to 1.15.2: every block that burns there is out of reach. What hangs on no side at all isn't counted, as the game takes it away. A plugin that sets a vine or glow lichen as it comes leaves one like that, and it stands until something beside it changes (*seen*, scene `plain-chorus.json`). The test `only what a game can't have leaves its count` holds the names for each version. No version older than `SINCE` has been gone
through, and everything counts there.

The same script writes the short table between its two marks in [README.md](../../README.md#compatibility). The [server guide](../../plugin/README.md#what-your-players-see) links to it.
A row there stands for a family of versions and has the number of the lowest of them. "Joins and plays" is a check mark only when the bots did all of it and Mojang's own
game was played on every protocol of the family. "Use" is blocks, items and windows together. The picture above it, `assets/compatibility.svg`, is drawn from
the same rows (`lib/compatibility-chart.js`). Look at it about 850 and 340 pixels wide after changing how it is drawn: that is GitHub on a computer and on a phone.

**What works differently** is `docs/what-differs.json`, one line for each thing a player notices: `up_to` is the newest version it goes for, `from` the oldest
if that isn't 1.8, and `how` one of `measured`, `read in code` and `its own game`. Write `what` as part of a sentence.
A line with `readme` instead of `what` is for the short table, which has room for a few: whole short sentences that somebody understands who has never heard of Refract. Each row says all
that goes for it. `pack` is for 1.8, which has two rows: `off` for who has no pack, `on` for who turned it on.
A sentence about blocks can name one and what it does, such as `"while": "touch candle"` (the words are in
`tests/harness/lib/block-acts.js`). The script then stops when the tables no longer say so for just those versions.
Who mends something changes or takes out its line in the same pull request. While the last release still has the fault, the line says so:
"with Refract 0.5.0 ...". It goes when the next one is out.
