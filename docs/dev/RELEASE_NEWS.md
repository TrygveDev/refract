# Release news

Text and picture for announcing a version. Replace everything in `<angle brackets>`, and take each
claim from the release notes or [COMPATIBILITY.md](../COMPATIBILITY.md).

## To say in the next one

What isn't clear from the titles of the pull requests. Take a line away once it has been said.

Up to #849 it is said in [the news of 0.4.0](releases/0.4.0/github.md), which isn't out yet. What came after that goes here, and from here into those files before the release.

- Signs that hang do so on 1.14 to 1.19.2 too with the pack, in every wood, with their chains and with the words on both sides. Before they were signs of oak that stood under the block or lay on the wall.
- **The recipe book of 1.13 to 1.21.1 shows what a newer recipe takes as itself** for who has the pack, in the book and on the grid when something is missing. And a player who knows every recipe costs a server less on every version.
- **A recipe turns white in the recipe book of 1.13 to 1.20.4 when the player has the newer items it takes**, and the book shows it among what can be made. It stayed red, though a click on it worked.
- Who gets very many recipes at once and stands still has them in the book within a few seconds. Up to 1.18.2 that took 10 to 14 seconds, and up to 1.21.1 7 or 8.
- Who takes the pack in the middle of a visit sees the newer items as themselves in the recipe book and the stonecutter at once, and not only after joining again.
- **The stonecutter offers everything a newer block can be cut into**, on every version. It offered what the block it looks like can be cut into: deepslate had 11 of its 17 on 1.14 to 1.16.5, tuff 6 of 13, and polished calcite 2 of 7 on 26.3.
- **What hangs over an ominous trial spawner before it falls grows, turns and shines on 1.19.4 to 1.20.4**, with its sparks, as on 26.4. It was an item that hung there without moving, and dark at night.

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
