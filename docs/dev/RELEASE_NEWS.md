# Release news

Text and picture for announcing a version. Replace everything in `<angle brackets>`, and take each
claim from the release notes or [COMPATIBILITY.md](../COMPATIBILITY.md).

## To say in the next one

What isn't clear from the titles of the pull requests. Take a line away once it has been said.

Up to #849 it is said in [the news of 0.4.0](releases/0.4.0/github.md), which isn't out yet. What came after that goes here, and from here into those files before the release.

- Signs that hang do so on 1.14 to 1.19.2 too with the pack, in every wood, with their chains and with the words on both sides. Before they were signs of oak that stood under the block or lay on the wall.
- Lit candles are candles on 1.9 to 1.16.5 too with the pack, as many as were put down and in their color, with a flame on each wick and with as much light as on 26.4.1. Before they were torches.
- Weeping and twisting vines are themselves on 1.13 to 1.15.2 too with the pack, and cave vines can be climbed there. Dry dripstone and sulfur spikes have their own shape on 1.14 to 1.16.5, where they were walls, and sulfur spikes on 1.17 to 1.18.2 as well.
- Newer plants, crystals and rings of lanterns are as bright from one side as from the other on 1.13 to 1.19.3 with the pack. One of their two planes was a third darker.
- On stable Calcite 1.0 newer lamps give the light they should on 1.14 to 1.20.2 as well, such as a candle, glow berries and an old copper bulb. Before they were as bright as a torch, or dark, until the player came back.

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
