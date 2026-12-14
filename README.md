# Tideledger

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/dita-nih/fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/dita-nih/fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A harbour fishing game about patience, line tension and the day's ledger.
Cast from the pier at dawn, read the bobber, strike on the bite, then play
each fish against its surges — reel too hard and the line snaps, slack off
too long and it shakes free. Fill the cooler, sell the catch, upgrade rod,
line, bait, lure, lantern and cooler, and chase rarer water as the light
turns gold. Seventeen species swim the harbour, from the Harbour Sprat to
the Tide Leviathan, across shifting weather and a full dawn-to-dusk day.
The harbour is painted live on canvas: a travelling sun with a glittering
reflection path, dusk stars and homeward gulls, light rays and caustics
under the surface, and hooked fish that grow with their weight — leapers
arc clear of the water in a crown of spray, wearing a rarity aura and a
name tag while the angler leans back against the line.

## How to play

- **Aim & cast** — `A`/`D` or `←`/`→` set the angle; hold `Space` (or the
  mouse) to charge power, release to cast. Longer casts reach deeper,
  rarer water.
- **Strike** — watch the bobber; on the `!` and chime press `Space`,
  `Enter` or click within the window to hook.
- **Fight** — hold to reel: tension climbs and the fish tires. Release to
  cool the line. Full tension held too long snaps the line; a slack line
  lets the fish escape. Ease off during surges, and watch for leapers.
- **Ledger & shop** — every catch lands in the cooler and the day ledger.
  Press `S` to sell and buy upgrades that change the mechanics: cast
  distance, tension tolerance, rarity odds, bite speed, dusk lantern,
  cooler capacity.
- **The day** — fish 05:30–20:00 through clear, windy, rainy and foggy
  spells. Dusk plus a lantern wakes the Moonfish. Close the ledger for a
  grade (S/A/B/C/D), then start a richer tomorrow.
- `R` reels in empty · `Esc`/`P` pause · `H` help · `M` mute. Mouse works
  for casting, reeling and every button.

## Run locally

```sh
node serve.ts            # play at http://localhost:8080
MAKEFUN_OUTPUT_DIR=out node main.ts   # build the make.fun dossier into out/
node tools/test.mjs      # logic tests (fish table, RNG, economy, upgrades)
```

No dependencies, no build step, no network: open `game/index.html` through
the local server and fish. Append `?seed=<n>` to replay a specific day, or
`?stage=cover|cast|catch|shop` for the staged scenes used in screenshots.

MIT licensed — see `LICENSE`.
