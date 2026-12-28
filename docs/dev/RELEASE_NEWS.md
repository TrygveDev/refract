# Release news

Text and picture for announcing a version. Replace everything in `<angle brackets>`, and take each
claim from the release notes or [COMPATIBILITY.md](../COMPATIBILITY.md).

## To say in the next one

What isn't clear from the titles of the pull requests. Take a line away once it has been said.

What is in main up to `5a0a0fb96` is said in [the news of 0.4.0](releases/0.4.0/github.md), which isn't out yet. What came after that goes here, and from here into those files before the release.
- Who takes the pack in the middle of a visit sees the newer items as themselves in the recipe book and the stonecutter at once, and not only after joining again.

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
