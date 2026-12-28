# Building Refract

For the plugin's code see [ARCHITECTURE.md](ARCHITECTURE.md), for its tests [TESTING.md](TESTING.md), and for what GitHub runs [CI.md](CI.md). How a server owner installs and
sets it is in [the guide](../../plugin/README.md).

The SDK and the test server come from [Calcite at bd5fdfe1](https://github.com/ellipog/calcite/commit/bd5fdfe1bb2bf31b344ecb5d0e022de4b952d4bc),
pinned in `plugin/get-sdk.sh`. That SDK has plugin API 1.38, newer than what server owners have. So `plugin.toml` asks for the lowest one that Refract works with: 1.26, the one stable Calcite 1.0 has, for `connection_resend_chunk`.
Before you call something newer, look at which version it came with, and go no higher than the newest stable Calcite: the nightly plays on that one too ([CI](CI.md)).
What Refract can do without may be newer, such as `connection_resend_light`: the SDK answers `STATUS_UNSUPPORTED` where the server's table ends before the function, and `plugin.toml` stays as it is. It has to be in Calcite's `main` by then, since
a function is called by its number, and that is only certain once it is merged.
Calcite loads a plugin that asks for a newer minor version than it has, and says nothing as long as it does load. So Refract says it itself in the log (`say_if_old` in `plugin/refract_plugin.calx`).
*Tried* on `nightly-2026-12-23`: the plugin loads, the log says that this Calcite is too old and what to do, 26.4.1 joins, and everybody on an older version is refused, since that Calcite doesn't know the flag. Whoever has `plugin.toml` ask for more changes
`NEEDS_MINOR` and `NEEDS` there and the three texts for owners (`README.md`, `plugin/README.md`, `plugin/description.md`).

## Build

Use Calx `0.1.0-nightly.202612252353`, Bash, Git and a Calcite executable: a public build, or one built from that
commit or a newer one. The Calx that Calcite itself is built with is named in `.github/scripts/get-calcite.sh`. From the Refract repository root:

```sh
CALCITE=/absolute/path/to/calcite bash plugin/build.sh
```

The script fetches the pinned SDK, builds a safe-only plugin with interrupt polling,
and packs `build/plugin/refract.calcite` for the local OS and CPU. No compiler is needed to install it.

**For which processors.** Both x64 libraries are built with `--cpu x86-64-v2`, the level Calcite's own workflow builds plugins with, so one file runs on Calcite's
ordinary builds and on its Legacy build for processors without AVX2. Calx's own default, x86-64-v3, ends the Legacy server with an illegal instruction as it starts.
The lower level costs 0.1% of the translator's processor time on an EPYC 9V45 and 1.0% on an EPYC 7763, over 11 versions from 1.8.9 to 26.3, and the packs are ready as soon
(run 51193835073). Calx's own hashes still use AVX2 where the processor has it. Calx takes no such level on ARM. [How to try it](TESTING.md#on-a-processor-without-avx2).

**After a profile.** The plugin is compiled after an evening of play. The compiler sees which ways the code went, makes those fast and what never happened small. Players get the same bytes
from both builds, and a call of Refract takes 14 to 28 % less time on Linux and 8 to 18 % less on Windows ([numbers](TESTING.md#what-a-profile-gives)).

- **The profiles are files**, `plugin/profiles/x64.profdata` for Linux and Windows and `arm64.profdata` for ARM64. Every build of the plugin goes through `plugin/library.sh`, which takes the one for its processor: `ci`, the nightly, a build by hand and a release. So what the tests
  play is compiled the way the released file is, and the same commit gives the same library ([CI](CI.md#the-round-before-a-release)). `CALX_PGO= bash plugin/build.sh` builds without one.
- **They are made again before each release**, by a workflow that plays on both processors for some twelve minutes. They go in with a pull request, so `ci` compiles and plays with the new ones first:

  ```sh
  gh workflow run profile.yml --ref main
  gh run download <the run> -n profiles -D plugin/profiles
  ```

  What has changed since is compiled as without a profile, and the rest still fits. After 82 commits 225 of 10,548 functions no longer did, and as they had a fifth of the counts, a call took 8 to 10 % longer than with a new one ([numbers](TESTING.md#what-a-profile-gives)). So a release
  gets new ones. Not every change does, as each time adds 1.1 MB to the repository for good. The page of the run says how many functions it is by now.
- **What is played** (`.github/scripts/profile.sh`): an evening of 14 players on seven versions with the pack and newer mobs about, a town of newer blocks, full chests, and a large server's join and longest packets on every version. What is rare but long has to be in it: with the
  evening alone the statistics took up to 29 % longer on Linux x64.
- **An evening that goes wrong changes nothing.** There is no new profile when anything of what is played fails: a player who never comes in, a fault of the plugin, a chest that isn't as it should be. The same goes when LLVM's tools can't be fetched, or when fewer than 95 % as many functions ran
  as in the one there is. Then the old ones stay, and a release is built after those.

A file for Linux x64, Linux ARM64 and Windows x64 is built by the workflow of [a release](#a-release). By hand: build the other libraries with the pinned compiler and
SDK from the same source revision, name them `linux-x64.so`, `linux-arm64.so` or `windows-x64.dll`, and give their paths to `bash plugin/build.sh`.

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

1. Add one `Setting` to `catalog()` in [`engine/settings.calx`](../../engine/settings.calx): its key,
   its default (`Value.Flag`, `Value.Number` with `min` and `max`, `Value.Names` or `Value.Text`) and the comment
   operators see above it. The file, its parsing and its warnings follow from that entry.
2. Read it. In a step's handler, use `ctx.flag("key")`, `ctx.number("key")`, `ctx.names("key")` or
   `ctx.text("key")`; in the plugin, use the same methods on `Settings`. The values are fixed for the whole connection. A read
   searches the catalog by name, so a handler that runs often should read once, at the login packet
   for example, and keep the answer in the step's storage. A key the catalog lacks, or one of
   another type, panics: cover the read with a test.
3. Add a row to the table in [the guide](../../plugin/README.md#settings).

In a test, `translator.configure(Settings.read(String("key = true")))` sets it for one connection.
Without that call a translator has the defaults.


## A release

1. **The version** goes in `plugin/plugin.toml`, `plugin/calx.toml`, `engine/calx.toml` and `engine/refract.calx`, and `cd tools/brand && node build.js --release <version>`
   draws the picture. The texts go in `docs/dev/releases/<version>/`: `github.md`, `directory.txt` (2,000 characters at most) and `discord.md`. [RELEASE_NEWS](RELEASE_NEWS.md) has the form.
2. **The file, and everything that plays it**, is one run of GitHub's workflow, from one commit of `main` on which `ci` is green. The [compatibility pages](CI.md#the-compatibility-pages) have to be
   up to date in it, and the run stops at once when they aren't. So [renew them](CI.md#the-compatibility-pages) first, [the profiles](#build) in the same pull request, and take the commit of `main` that brings:

   ```sh
   gh workflow run release-file.yml -f ref=$(git rev-parse origin/main) -f calcite=stable -f before=v<the last version>
   ```

   It builds all three libraries [after their profiles](#build), packs them with the public Calcite named there (`stable` is the newest that isn't a nightly, which is what owners have), and checks that the Linux ones run wherever Calcite itself does and that neither x64 one needs AVX2. Then **that very file**
   is played on that Calcite: on Linux and Windows dropped into a server nobody has set up, after a restart, after an update from the version before,
   and in a whole session with each of the 52 versions, four at a time on four machines for each system. And Mojang's own client visits it with all 52. Beside that,
   the code of the 51 older games reads every value a server can send, as Refract of that commit passes it on, and every version logs in online.
   **On Linux ARM64 only drag and drop is played**: the server nobody has set up, the restart, and the update once the version before has a library for it, which 0.2.0 hasn't. The 52 sessions and Mojang's own client
   run on x64 only.
   The artifact `refract-release` has `refract.calcite`, `SHA256SUMS` and `BUILD.txt`. The run takes all 40 machines GitHub gives the account, so ask first when others work
   ([CI](CI.md#the-round-before-a-release)).
3. **The pictures** of the 52 visits have to be looked at. [REAL_CLIENTS](REAL_CLIENTS.md#all-52-before-a-release) says what to look for.
   Play what the version fixes with the same file too, as `tests/harness/scenes/fixed-since-0.2.0.json` does for six faults and `plain-words.json` beside it for the texts of 1.9 to 1.11.2: `real-client.yml` with `file_run=<the round's run id>`.
   What no command of the game makes comes from a [test plugin](REAL_CLIENTS.md#scenes) on the server, which the run builds by itself. It never goes into the release.
4. **Read `BUILD.txt`**: it says of which commit the profiles are, and how many of the plugin's sources have changed since.
5. **The release** is a draft until somebody has read it: `gh release create v<version> --draft --target <commit> --title "Refract <version> for Calcite 26.4.1" --notes-file docs/dev/releases/<version>/github.md refract.calcite SHA256SUMS`.
   A draft makes no tag. Publishing it does.
6. **Calcite's plugin directory** takes the same file, see [below](#the-plugin-directory).

**Only a few fixes on top of a release**, while `main` has moved on: `release/<version>` begins at the last commit of `main` that holds nothing else, and takes the rest with `git cherry-pick -x`.
Version, picture and texts go on it, and what `node tests/harness/bin/compatibility.js --write` writes. `ci` runs for pull requests only, so open a draft one to a branch at that first commit (`release/<version>-base`). It is never merged: close it when the version is out.
The round's `ref` is then the branch's commit, and its `--ref` a branch of `main` whose harness still fits the older plugin. What was tested goes to `main` in a pull request of its own.

### The plugin directory

The [store](https://calcitemc.com/plugins/refract) builds a version's page from `plugin.toml` and `plugin/description.md` in the file, and takes the notes beside it. **An upload
from a creator the store has verified is public at once**, so it is the last step, after the release on GitHub.

1. Open [Refract's releases in the Studio](https://calcitemc.com/plugins/studio/project?id=refract&tab=releases) and sign in with the GitHub account that owns the project.
2. **Upload bundle**: choose the release's `refract.calcite`. It is the file whose sum is in `SHA256SUMS`. The Studio takes up to 128 MiB, and the MCP below up to 50 MiB (52,428,800 bytes), as Calcite's source and docs said on 24 December 2026.
3. **Release notes**: paste `docs/dev/releases/<version>/directory.txt`. **Git tag**: `v<version>`.
4. **Upload**. The version, the systems and the plugin API come from the file. Look at the store's page afterwards.
5. Pictures go up on the project's **Media** tab. [The list](../../assets/brand/README.md) says which.
   With 0.3.0, on the owner's word, picture 3 is replaced by [how much each version gets](../../assets/compatibility.svg), as a 1920 x 1080 PNG drawn from that release's commit.

An agent can do the same from a small script, as was done for 0.2.0: it calls `upload_release` of the directory's MCP with the project, its `revision` (`get_project` has it), the file as base64, the
notes and the tag, and afterwards `get_release` with the file's SHA-256 should say `approved`. That needs the owner's word and a creator key they make in the Studio and give for that one upload. The key goes in no file of the repository.
