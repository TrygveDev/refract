# Guide for contributors and agents

Before you change anything, read this guide and [how Refract works](ARCHITECTURE.md).
Check [which sources you may use](#sources-and-licence) and [which folders you own](#ownership) first.

| If you need to | Start here |
|---|---|
| Build the plugin | [Building Refract](BUILDING.md) |
| Write Calx | [Language guide and examples](CALX.md) |
| Translate packets between two versions | [Protocol steps](STEPS.md) and [mappings](MAPPINGS.md) |
| Reproduce a problem | [Debugging](DEBUG.md) and [known limits in Calcite](CALCITE_LIMITS.md) |
| Choose a test | [Testing](TESTING.md) and [Mojang's own game](REAL_CLIENTS.md) |
| Open a pull request | [Git and pull requests](#git-and-pull-requests) and [CI](CI.md) |

## Reference material

Your task gives you the path to a shared folder on the build machine. We call it `$REF`.
The repository does not include these files.

| Path | What it is |
|---|---|
| `$REF/calx-docs/calx-full.md` | The whole Calx documentation in one file (27,000 lines). `$REF/calx-docs/index.md` lists the pages. Find a page with `grep -n "^# " calx-full.md`. |
| `$REF/calcite/` | A checkout of Calcite (MIT): 800,000 lines of real Calx. `src/protocol/` is its wire codec, `plugins/sdk/` the plugin SDK, `plugins/samples/` sample plugins, `docs/plugins/` the plugin docs. |
| `$REF/minecraft-data/` | PrismarineJS minecraft-data (MIT). `data/pc/<version>/protocol.json` and the registry files, `data/dataPaths.json`, `data/pc/common/protocolVersions.json`. |
| `$REF/calcite-server/` | A Calcite 26.4.1 server build for Windows x64, for end-to-end tests. |
| `~/.calx/std/` | The Calx standard library's source. |

`$REF` is shared and read-only. Never write there, except under `$REF/cache/<your-task>/` for
downloads you want to keep between runs.

## Calx

Read [CALX.md](CALX.md) first. It covers compiler errors, tests and common mistakes.
Run `sh docs/dev/calx-examples/check.sh` to compile and run the examples. Add what you learn if it could save someone else time.

Use `calx 0.1.0-nightly.202612310930`. **Do not run `calx update`.** If you have another version, `check.js` fetches the right one for itself.

- Check syntax in `calx-full.md` before you write. Pay particular attention to ownership, errors, optionals, modules, packages and strictness.
- For examples of a protocol codec, see Calcite's `src/protocol/wire.calx`, `frame.calx` and `play.calx`.

**Run `node tests/harness/bin/check.js` after every change and before every push.** It starts with the checks closest to your edit.
It reuses passing results for identical inputs across worktrees. If a run would take too long, `--seconds 40` starts the nearest checks and leaves the rest to `ci`.
See [how it selects checks](TESTING.md#while-you-work).

| Task | Command |
|---|---|
| Check a file or format a folder | `calx check <file>` or `calx fmt <folder>` |
| [Run a file's `@test` functions](TESTING.md#one-test-again-and-again) within seconds of an edit | `node tests/harness/bin/engine-tests.js <file> [a piece of a test's name]` |
| [Run bots](TESTING.md#a-round-of-bots) locally or on GitHub | `node tests/harness/bin/bots.js --clients eras` runs versions in parallel and gives a short report. Choose any versions and stages. Do not write a loop over versions. |
| [Wait for GitHub](TESTING.md#waiting-for-github) | Run `node tests/harness/bin/wait.js` in the background. It stops at the first failed job and tells you why. |

## Rules

### Sources and licence

Refract is MIT. Follow "Licensing rules for sources" in ARCHITECTURE.md exactly. In short: use
minecraft-data, Calcite, the Minecraft Wiki's facts and data you generate yourself. Never open
ViaVersion, ViaBackwards, ViaRewind, ViaLegacy, ViaProxy or ProtocolSupport source or mapping
files, not even to check an answer. Never commit Mojang jars, lists of names, decompiled code or assets:
`ci` [looks for them](CI.md#nothing-of-mojangs) in every commit. Use `git add` with the files by name.

When you adapt code from Calcite, say so in the file's header comment.

### Ownership

Your task names the folders you own. Change only those. If you need something from a folder you
do not own:

1. Work around it inside your own folder if you can.
2. Write what you need in `docs/dev/requests/<your-task>.md` (you may always create that file),
   and mention it in your final report.

Never edit `engine/gen/` or generated data by hand. Change the generator.

### Language

Everything in the repository is in English: code, comments, docs, commit messages, pull requests.

### Quality

- Correct beats complete. A step that handles ten packets correctly and reports the other five
  as not done is worth more than one that claims fifteen and breaks three.
- Every module has `@test` functions. Test with real bytes where you can get them.
- Do not invent protocol facts. If you cannot find how a packet is laid out in a version, say so
  in your report and leave a clearly marked gap. A wrong guess costs far more than a gap.
- No placeholder implementations that pretend to work. A function that is not done fails loudly
  and is listed in your report.
- Comments say why, not what. No commented-out code.
- A step's input is the output of the step above it, not a vanilla server's bytes. Check a step
  two ways: against a capture of its own newer version, and against a newest-version capture
  translated down the whole chain to its client version. Walk chunk data, block entity NBT and
  item stacks; the packet schema treats much of them as raw bytes. Do not rely on anything a
  vanilla server merely happens to write (padding, field order inside NBT).
- The step notes in `docs/steps/notes/` were written from data, not from running code. Where
  they say "unchanged", check the server jars before you believe it, and correct the note.
- When a real client can reach your step through the chain, run it
  (`node bin/refract-e2e.js --task <name> --clients <version>` in `tests/harness`). Real clients
  have found bugs that every schema check passed.

### Reporting

State plainly what you verified and how, and what you did not. "Compiles" is not "works".
Use these words exactly:

| Word | Means |
|---|---|
| verified end to end | A real client of that version ran the scenario directly against Calcite with Refract installed. |
| schema-checked | `xlate` output parsed as the destination version's packet. |
| unit-tested | `calx test` passes for it. |
| written, untested | It compiles and nothing more. |

## Git and pull requests

Every task ends in one pull request against `main` on GitHub.

1. Work on a branch named `<area>/<short-name>`, such as `engine/core` or `steps/s047-107`.
2. Commit in small steps with short imperative messages: `Add VarLong to the wire reader`.
3. **Authorship.** Commits carry only the configured git user. Do not add `Co-Authored-By`
   lines, "Generated with" lines, session links or any other tool attribution to commits, pull
   request titles or bodies. Do not change `user.name` or `user.email`.
4. Run `node tests/harness/bin/merge-main.js --github` to [merge main and regenerate files](TESTING.md#merging-main).
   Then run `node tests/harness/bin/check.js`. If your change affects many versions, it checks one of each kind and tells you where the rest run.
5. Open the pull request. Describe what changed, what you verified using the [terms above](#reporting) and what remains.
   Run `node tests/harness/bin/wait.js` to find out when `ci` finishes or why it failed.
6. Once your own checks pass, run `gh pr merge <number> --auto --squash`. You can keep working.
   GitHub [merges the pull request](CI.md#the-rule-for-main) and deletes the branch once `ci` passes on Linux and Windows.
7. Fix any failed checks or conflicts. A conflict prevents `ci` from starting. Run `node tests/harness/bin/merge-main.js --github` to resolve most conflicts.
   If you cannot unblock the merge, leave the pull request open and explain why.
8. Check `ci` on `main` after the merge. If it fails, fix that first. Never force-push `main` or merge someone else's pull request.

Your final message ends with one line:

```
PR <full URL>, head <SHA>, <merged | open: reason>
```

## Updating the compatibility chart

- When you enable or retest a direct client route, [record the result](TESTING.md#recording-compatibility) and include `docs/compatibility.json` in your pull request.
  A protocol step alone cannot prove that a client can join Calcite.
- When you find or fix a difference players notice, update `docs/what-differs.json` in the same pull request.
  Run `node tests/harness/bin/compatibility.js` to [check the notes against the tables](TESTING.md#the-numbers-on-that-page).

**Leave these generated pages out of your pull request** to avoid conflicts. The `ci` summary shows how your changes affect them.

- `docs/COMPATIBILITY.md`
- `docs/BLOCKS.md`
- `assets/compatibility.svg`
- The version table in `README.md`

A [separate pull request](CI.md#the-compatibility-pages) updates them with `node tests/harness/bin/compatibility.js --write`.

## A new Minecraft version

Update the protocol step, its tables and [newer textures](LEGACY_TEXTURES.md).

1. Change the version in `tools/textures/jar.js` and the folder in `data.js`.
2. Run `node tools/textures/build.js` or [run it on GitHub](TESTING.md#on-github). It fetches the new client, records where its textures are and stops if a name changed.
3. Commit the files it wrote. Until then, servers keep fetching from the previous version, which Mojang keeps available.

Run the build after mapping changes too. It only rebuilds affected versions. Skipping it can fail `ci`.
See the [texture build guide](../../tools/textures/README.md).

## Running things

- Build the binaries only when you need them. `check.js` builds what it uses, once for all worktrees.
- Pick free ports. The harness gives each task a port range. Never use 25565.
- Stop every process you start. Do not leave servers running when you finish.
- Do not install global tools or change machine-wide settings.
