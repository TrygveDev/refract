# Building Refract

To install a release, follow the [server guide](../../plugin/README.md). To build from source, start with [Build](#build), then [Verify](#verify).
See [how Refract works](ARCHITECTURE.md), [how to test it](TESTING.md) and [what runs on GitHub](CI.md).

**Which Calcite API can I use?**

`plugin/get-sdk.sh` pins the SDK and test server to [Calcite 24da078b](https://github.com/ellipog/calcite/commit/24da078b6df97ca4ef41e7a87d3fe28565ccb30c).
That SDK has plugin API 1.181. In `plugin.toml` we request the lowest version Refract needs, API 1.26.
Stable Calcite 1.0 has it and provides `connection_resend_chunk`.

- For a required call, check which version added it. Stay within the latest stable Calcite API. The [nightly tests](CI.md) also use that server.
- An optional call such as `connection_resend_light` can be newer. If the server's table ends before the function, the SDK returns `STATUS_UNSUPPORTED`.
  Leave `plugin.toml` as it is. Wait until the function lands in Calcite's `main` before using it. Calls use numbers, which can change before merge.
- If you raise the minimum in `plugin.toml`, update `NEEDS_MINOR` and `NEEDS` in `plugin/refract_plugin.calx`.
  Also update `README.md`, `plugin/README.md` and `plugin/description.md`.

Calcite can load a plugin that asks for a newer minor API without warning. Refract logs its own warning in `say_if_old`.
On `nightly-2026-12-23` we saw the plugin load and the log explain how to update. Players on 26.4.1 could join.
That server did not recognize the flag for older versions, so it refused everyone else.

## Build

Use Calx `0.1.0-nightly.202612312203`, Bash, Git and a Calcite executable: a public build, or one built from that
commit or a newer one. The Calx that Calcite itself is built with is named in `.github/scripts/get-calcite.sh`. From the Refract repository root:

```sh
CALCITE=/absolute/path/to/calcite bash plugin/build.sh
```

If your own Calx is another release, run `node tests/harness/bin/engine-tests.js` once. It fetches the right one into [a folder of its own](TESTING.md#while-you-work), where the script finds it.

The script fetches the pinned SDK, builds a safe-only plugin with interrupt polling,
and packs `build/plugin/refract.calcite` for the local OS and CPU. No compiler is needed to install it.

**Processor support**

Both x64 libraries use `--cpu x86-64-v2`, as Calcite's plugin workflow does.
This lets the same file run on ordinary Calcite builds and the Legacy build for processors without AVX2.
The Calx default, x86-64-v3, crashes the Legacy server at startup with an illegal instruction.

We measured the cost across 11 versions from 1.8.9 to 26.3 in run 51193835073.
Translation took 0.1% more processor time on an EPYC 9V45 and 1.0% more on an EPYC 7763. Packs were ready just as quickly.
Calx still uses AVX2 for hashing where available. ARM has no such Calx level.
See [how to test without AVX2](TESTING.md#on-a-processor-without-avx2).

The [release workflow](#a-release) builds one file for Linux x64, Linux ARM64 and Windows x64.
To do that by hand, build the other libraries from the same revision with the pinned compiler and SDK.
Name them `linux-x64.so`, `linux-arm64.so` or `windows-x64.dll` and pass their paths to `bash plugin/build.sh`.

### The profile

**The plugin is compiled after an evening of play.** The compiler reads which paths the code took, makes those fast and keeps the rest small.
Players get the same bytes. A call of Refract takes 14 to 28% less time on Linux and 4 to 20% less on Windows ([measurements](TESTING.md#what-a-profile-gives)).

The counts are two files in the repository: `plugin/profiles/x64.profdata` for Linux and Windows, and `arm64.profdata` for ARM64.
`plugin/profiles/commit` names the commit they were played with. Every build goes through `plugin/library.sh` and uses them: `ci`, the nightly, a release and your own.
The same commit therefore gives [the same library](CI.md#the-round-before-a-release). `CALX_PGO= bash plugin/build.sh` builds without them.

[Make them again before each release](#a-release), after the last change to the plugin. Each time adds 1.1 MB to the repository for good, so don't do it for every change.
A function that has changed since is compiled as without a profile. The rest still fits. After 82 commits, 225 of 10,548 functions no longer did.
They had a fifth of the counts, and a call took 8 to 10% longer than with a new profile. The page of the run says how many functions it is by now.

- **What it plays** is in `.github/scripts/profile.sh`. Add what is new and busy there. Code the profile never saw is made small, and can get slower than before.
  After the evening alone, the statistics took up to 29% longer on Linux x64.
- **If the evening fails, nothing changes.** There is no new profile when a player never comes in, the plugin faults, a check fails or LLVM's tools can't be fetched.
  The same goes when fewer than 95% as many functions ran as in the old profile. The old files stay and still work.

## Verify

```sh
npm ci --prefix tests/harness
export REFRACT_CALCITE=/absolute/path/to/calcite
node plugin/check.mjs
node plugin/debug-check.mjs --task debug-mode    # debug mode off, on and with the trace
node tests/harness/bin/refract-e2e.js --task direct --clients 1.15,1.19,1.21.4,26.1
node upstream/check-online.mjs --calcite "$REFRACT_CALCITE" --calcite-src /path/to/calcite-source
```

The last command uses a local session service. The [testing guide](TESTING.md)
covers the full matrix and optional `--bot` scenarios. The test servers bind to loopback.

## Adding a setting

1. Add a `Setting` to `catalog()` in [`engine/settings.calx`](../../engine/settings.calx). Give it a key, a default and the comment server owners will see above it.
   Use `Value.Flag`, `Value.Number` with `min` and `max`, `Value.Names` or `Value.Text`. This entry defines the file, parser and warnings.
2. In a step handler, read the value with `ctx.flag("key")`, `ctx.number("key")`, `ctx.names("key")` or `ctx.text("key")`. In the plugin, call the same methods on `Settings`.
   Each read searches the catalog by name. Values stay fixed for a connection. For frequent handlers, read once at login and save the result in the step's storage.
3. Test the read. A missing key or a type mismatch causes a panic.
4. Add a row to [the settings table](../../plugin/README.md#settings).

In a test, `translator.configure(Settings.read(String("key = true")))` sets it for one connection.
Without that call a translator has the defaults.


## A release

1. **Prepare the version and notes.** Update `plugin/plugin.toml`, `plugin/calx.toml`, `engine/calx.toml` and `engine/refract.calx`.
   Run `cd tools/brand && node build.js --release <version>` to draw the image.
   In `docs/dev/releases/<version>/`, write `github.md`, `directory.txt` (at most 2,000 characters) and `discord.md`. Follow [RELEASE_NEWS](RELEASE_NEWS.md).
2. **Make the profiles again**, once nothing more goes into the plugin. This takes about 15 minutes on two machines.

   ```sh
   gh workflow run profile.yml --ref main
   gh run download <the run> -n profiles -D plugin/profiles
   ```

   Open a pull request with the three files in `plugin/profiles` and nothing else, so `ci` compiles and plays with them. Build the release from the commit it becomes.
   If the run fails, start its red job again. If it fails twice, release with the old profiles. They still work, and a call takes up to a tenth longer than with new ones.
3. **Build and test one file from one commit.** This uses all 40 GitHub machines on the account. [Ask first if others are working](CI.md#the-round-before-a-release).
   [Refresh the compatibility pages](CI.md#the-compatibility-pages) first. The workflow stops if they are stale.
   Use the resulting commit on `main` once `ci` passes.

   ```sh
   gh workflow run release-file.yml -f ref=$(git rev-parse origin/main) -f calcite=stable -f before=v<the last version>
   ```

   The workflow builds all three libraries and packages them with the public Calcite you select. `stable` is the latest non-nightly release.
   It checks that both Linux libraries run wherever Calcite runs and that neither x64 library needs AVX2.

   All tests use that exact file and Calcite build.

   - On Linux and Windows x64, install on a fresh server, restart and update from the previous release.
     Run a full session for each of the 52 versions, four at a time on four machines per system. Mojang's own game also visits on all 52 versions.
   - The code from all 51 older games reads every server value after Refract translates it. Every version logs in online.
   - **Linux ARM64 only tests installation, restart and update.** The update test needs an ARM64 library in the previous release. Version 0.2.0 has none.
     The 52 sessions and visits in Mojang's own game run only on x64.

   The `refract-release` artifact contains `refract.calcite`, `SHA256SUMS` and `BUILD.txt`.
   **Check that the profile was used and is fresh.** The run's page and `BUILD.txt` name the commit of the profiles, and say how many commits have changed the plugin since. That should be 0.
   The log of each library says `compiled after the profile profiles/x64.profdata`, or `arm64`, and the first twelve digits of that file's SHA-256.
   All three libraries are compiled from nothing, without the builds `ci` keeps.

   **If the file is wrong because of the profile**, add `-f profile=false` to the same command. Nothing else has to change. It builds without one, a call takes as long as before, and `BUILD.txt` says so.
4. **Review the screenshots from all 52 visits.** Follow [the screenshot checklist](REAL_CLIENTS.md#all-52-before-a-release).
   Reproduce the fixes with the same file using `real-client.yml` and `file_run=<the round's run id>`.
   See `tests/harness/scenes/fixed-since-0.2.0.json` for six examples and `plain-words.json` beside it for text on 1.9 to 1.11.2.
   The workflow builds a [test plugin](REAL_CLIENTS.md#scenes) for cases game commands cannot create. Never include it in the release.
   Then put the file in the place of the last release with a player on the server, with [the scene for an update](REAL_CLIENTS.md#through-an-update), on 1.20.4, 1.21.4 and 1.12.2. Owners do that by typing `restart`, and it hands the new file what the old one had in memory.
5. **Play two things in every round, whatever has changed.** Before 0.5.0 they found the two gravest faults, and nothing else in the round did.

   - **The update by `restart` with players on**, as above. It turned Refract off on the way to 0.5.0. A fresh server and a stop and a start were fine.
   - **[`mobs-beside.js`](TESTING.md#players-who-come-right-beside-mobs), seven times or more.** Boats made games lose their connection, but only beside a mob that looked a certain way. With that fault in the file two of eight rounds were clean, and 0.4.0 has it too and was clean in every whole round.

   ```sh
   M="mobs-beside.js --clients 1.19.4,1.20.1,1.20.4,1.21.1,1.21.4"
   gh workflow run real-client.yml -f versions=none -f control=false -f at_once=7 -f calcite=stable -f file_run=<the round's run id> \
     -f bots="$M;$M;$M;$M;$M;mobs-beside.js --clients 1.8.9,1.9.4,1.13.2,1.16.5,1.20.1;mobs-beside.js --clients 1.12.2,1.18.2,1.19.4,1.21.8,1.21.11"
   ```

   Each has a machine of its own and takes about six minutes. One red round means that the file isn't ready.
6. **Create a draft and have someone read it before publishing.** Creating a draft leaves the tag untouched. Publishing creates the tag.

   ```sh
   gh release create v<version> --draft --target <commit> --title "Refract <version> for Calcite 26.4.1" --notes-file docs/dev/releases/<version>/github.md refract.calcite SHA256SUMS
   ```
7. **Upload the same file to [Calcite's plugin directory](#the-plugin-directory).**

**To release a few fixes after `main` has moved on**

1. Start `release/<version>` at the last commit on `main` without unrelated changes. Use `git cherry-pick -x` for the remaining fixes.
2. Add the version, image, notes and the output of `node tests/harness/bin/compatibility.js --write`.
3. Open a draft pull request against `release/<version>-base` at the starting commit. This runs `ci` on the release branch.
   Never merge that draft. Close it after publication.
4. Set `ref` to the release branch commit. For `--ref` use a branch from `main` whose harness still works with the older plugin.
5. Send the tested changes to `main` in a separate pull request.

### The plugin directory

**Upload to the [plugin directory](https://calcitemc.com/plugins/refract) last, after the GitHub release.** A verified creator's upload goes public immediately.
The directory reads `plugin.toml` and `plugin/description.md` from the bundle. Supply the release notes separately.

1. Open [Refract's releases in the Studio](https://calcitemc.com/plugins/studio/project?id=refract&tab=releases) and sign in with the GitHub account that owns the project.
2. **Upload bundle**: choose the release's `refract.calcite`. It is the file whose sum is in `SHA256SUMS`. The Studio takes up to 128 MiB, and the MCP below up to 50 MiB (52,428,800 bytes), as Calcite's source and docs said on 24 December 2026.
3. **Release notes**: paste `docs/dev/releases/<version>/directory.txt`. **Git tag**: `v<version>`.
4. **Upload**. The version, the systems and the plugin API come from the file. Look at the store's page afterwards.
5. Pictures go up on the project's **Media** tab. [The list](../../assets/brand/README.md) says which.
   With 0.3.0, on the owner's word, picture 3 is replaced by [how much each version gets](../../assets/compatibility.svg), as a 1920 x 1080 PNG drawn from that release's commit.

A script can also upload through the directory's MCP, as for 0.2.0. Get the owner's approval first.
The owner must create a key in the Studio for that one upload. Never put it in a repository file.

1. Read the project's `revision` with `get_project`.
2. Call `upload_release` with the project, revision, base64 file, notes and tag.
3. Call `get_release` with the file's SHA-256. Check that it returns `approved`.
