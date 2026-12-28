# Release news

Text and picture for announcing a version. Replace everything in `<angle brackets>`, and take each
claim from the release notes or [COMPATIBILITY.md](../COMPATIBILITY.md).

## To say in the next one

What isn't clear from the titles of the pull requests. Take a line away once it has been said.

0.4.0 is out, with everything on `main` up to a924ad779. [Its news](releases/0.4.0/github.md) say it. What came after that goes here, and from here into the files of the next version before its release. #911 and #915 came after it, and their news are not written here yet.

- **The pack loads faster on 1.9 to 1.12.2.** The game stands still for 2.7 to 3 seconds on Intel's processors where it was 5 to 5.5, and up to a tenth less on AMD's. In 0.3.0 it was 2. 1.13.2 is nearly a tenth faster too.
- **Happy ghasts and glow squids look real on 1.9 to 1.19.3**, with the pack. A ghast has its harness and goggles, and a glow squid shines in the dark. Who sits on a happy ghast sees a plain ghast there. All squids swim with strokes, and their young have their own shape up to 1.21.11. An allay shines in the dark too.
- **A block inside a sulfur cube faces back on 1.9 to 1.19.3 too**, and stays in the middle when the cube falls over (#901).

## Picture

```sh
cd tools/brand && npm ci && node build.js --release <version>
```

This writes `assets/brand/release.png`, 1280 × 640. The Calcite version on it comes from
`tools/brand/pictures.js`.

## GitHub release

```md
![Refract <version> for Calcite <Calcite version>](https://raw.githubusercontent.com/TrygveDev/refract/v<version>/assets/brand/release.png)

<One sentence: what a server owner gets from this version.>

### New

- <What changed for players or server owners, not how.>

### Fixed

- <Client version and what went wrong>: <what happens now>.

### Update

Stop Calcite, replace `refract.calcite` in `plugins/` and restart. <Anything that must change in the settings.>

### Known limits

<What still differs on older clients, with a link to the limits.>
```

## Discord

Attach `release.png`.

```md
**Refract <version>**
<One sentence: the most useful change.>

- <Change>
- <Change>

Works with Calcite <Calcite version>. Download: <release link>
Found a glitch? <issues link>
```
