# mu tiles

Three web tiles and a local test host. Built 24 November 2026 against `@dasl/tiles` 5.0, `@dasl/tile-loader` 4.0 and `@dasl/tile-server` 4.0.

| Tile | Folder | Needs from the host | Status |
|---|---|---|---|
| Daily Nonogram | `src/daily-nonogram` | Nothing | Published 24 November 2026 from `sherif.mu.social` |
| Daily Bridges | `src/daily-bridges` | Nothing | Published 29 November 2026 from `bravefish.mu.social` |
| Daily Lights | `src/daily-lights` | Nothing | Published 29 November 2026 from `bravefish.mu.social` |
| Sun and Moon | `src/sun-and-moon` | Nothing | Published 24 November 2026 from `sherif.mu.social` |
| Local Weather | `src/local-weather` | Nothing with a snapshot bundled; a forecast over tp-data for live numbers | Demonstration. The channel convention it speaks is still draft v0 |

Bundled copies are in `out/` as `.tile` files.

## What each tile does

**Daily Nonogram.** One 7 by 7 nonogram a day, derived from the UTC date, so every copy of the tile shows the same puzzle with no network. The generator only accepts puzzles that line-by-line logic solves completely, which also guarantees a single solution. Puzzle No. 1 is 24 November 2026. There are no streaks and no leaderboard.

**Daily Bridges.** One bridges puzzle a day on a 9 by 9 board, 15 to 20 islands, derived from the UTC date like the nonogram. Each island's number says how many bridges touch it; bridges run straight, at most two between a pair, never cross, and must join every island into one group. The generator only accepts puzzles its own solver finishes with two rules a person uses: counting what each island still needs, and refusing a bridge that would cut a group of islands off from the rest. Both rules are sound, so a finished puzzle has a single solution. To keep it hard, a puzzle is only used if counting alone settles at most two fifths of the possible bridges at the start and the cut-off rule is needed at least three times (about one solvable draft in eighty). Islands joined by bridges share a colour, one colour per group, so the board shows how many separate groups are left. Puzzle No. 1 is 29 November 2026. There are no streaks and no leaderboard.

**Daily Lights.** One lamp puzzle a day on an 8 by 8 board, derived from the UTC date. A lamp lights its row and column as far as the walls (the black blocks inside the grid, called blocks in the tile's own text); every open square must be lit, no lamp may shine on another, and a numbered wall has exactly that many lamps beside it. The solver works in three steps of rising effort: counting at the numbered walls, a dark square that only one place can light, and looking ahead (try a lamp or a blank in one square, follow the forced moves, and rule it out at a dead end). All three are sound, so a finished puzzle has a single solution. The generator numbers every wall, then takes numbers away for as long as the solver still finishes with at most five looks ahead, and keeps a puzzle only if it needs at least two and counting settles no more than half the open squares at the start. The board is night in both themes, with lit squares in warm yellow and brighter where beams cross. Puzzle No. 1 is 29 November 2026. There are no streaks and no leaderboard.

**Sun and Moon.** Sunrise, sunset, solar noon, day length, civil twilight and moon phase for 70 European cities, calculated in the tile. The first city shown is guessed from the device's time zone, which never leaves the tile. Polar night and midnight sun are handled.

**Local Weather.** The interface for a forecast, with no data of its own. It asks the host for `weather.forecast` over the tp-data channel and shows a plain explanation when the host cannot answer. See `docs/host-channel-draft-v0.md`.

## Run them locally

```sh
npm install
npm run host      # bundles the tiles, then serves the test host
```

Open http://localhost:8200/ in Chrome. The test host loads the `.tile` files through the real loader and a local tile server, each on its own random `*.localhost` origin. Useful query strings: `?tiles=local-weather`, `?feed=off` (host stays silent), `?feed=deny` (host refuses). The weather numbers the test host returns are made up.

## Weather backend

`server/weather-feed.mjs` is the host's side of the weather tile: it fetches MET Norway's Locationforecast for the tile's 70 cities, keeps the responses in `.cache/weather/`, and serves converted forecasts on port 8300. The provider sees this server and 70 public coordinates, never a user. MET Norway was chosen because its data is free to use under CC BY 4.0, including commercially, and its terms ask for exactly this design: a caching backend between the service and end users.

```sh
MET_CONTACT=you@example.org npm run weather                              # run the service
MET_CONTACT=you@example.org node server/weather-feed.mjs --once London   # one city, printed, then exit
```

`MET_CONTACT` must be a real contact address or https URL: MET Norway requires every client to identify itself and blocks those that do not. The service never refetches a city within three hours, sends one request at a time at least 2.5 seconds apart (so the first fill takes about three minutes), and stops sending altogether if MET answers 403.

With the service running, `npm run host` and open http://localhost:8200/?tiles=local-weather&feed=live to see the tile showing the fetched forecast.

**Run against the real API once**, for Amsterdam on 24 November 2026: the request was accepted and the converter produced a sensible forecast. That response carried no precipitation probability (MET gives none outside the Nordic region), so the converter also reports each day's precipitation amount. The scheduled refetch after three hours and the 304 path have not been exercised.

## Weather snapshot: live data without a host

So the weather tile shows real numbers in hosts that do not speak the draft channel (appmosphe.re, Blastile), it can carry a forecast snapshot: `src/local-weather/snapshot.json`, compact rows for all 70 cities, about 280 KB. The tile shows the snapshot at once, says when it is from, and replaces it if the host answers with something fresher. A snapshot older than 48 hours is ignored.

```sh
MET_CONTACT=you@example.org npm run snapshot    # refresh what is due from MET Norway, write snapshot.json
npx atile publish -s src/local-weather          # publish, or update, the tile with the snapshot inside
```

`npm run snapshot` fetches only cities not fetched in the last three hours, so running it twice in a row sends nothing the second time. It writes nothing if fewer than 90 per cent of cities are usable. To keep the tile fresh, run the two commands on a schedule; for unattended runs `atile` reads the app password from `ATILE_APP_PASSWORD` and `-y` skips the confirmation.

## Scheduled refresh on GitHub Actions

`ci/weather-tile.yml` is a workflow that runs four times a day: it fetches the forecasts (`npm run snapshot`) and updates the published tile (`npm run publish:weather`). Copy it to `.github/workflows/weather-tile.yml` to switch it on. It needs two repository secrets: `ATPROTO_APP_PASSWORD` (an app password for the publishing account) and `MET_CONTACT` (the contact address MET Norway sees).

The publishing account, its DID and PDS, and the tile's record key are pinned in the workflow. `server/publish-weather.mjs` only rewrites that one record, and stops without publishing if the snapshot is missing, thin or more than 12 hours old, if the handle no longer resolves to the pinned account, or if the record is not the weather tile. It uses the `atile` library directly, with no keychain.

The weather tile was first published on 27 November 2026 from `bravefish.mu.social` as `at://did:plc:ngt5aq7vcho754rjsmrsi45c/ing.dasl.masl/3n3cb65psws2x`.

## Publish

Publishing writes public records and blobs to the account you log in with, and published content should be treated as permanent. Use the CLI: the appmosphe.re web publish page failed on 24 November 2026 for tiles containing images (it wrote every blob reference as `application/octet-stream`, which the eurosky.social PDS rejected for PNGs).

```sh
npx atile login <handle>               # asks for an app password; never pass it as an argument
npx atile publish -s src/daily-nonogram
npx atile publish -s src/sun-and-moon
npx atile publish -u bravefish.mu.social -s src/daily-bridges
npx atile publish -u bravefish.mu.social -s src/daily-lights
```

`-s` remembers the record key for the folder, so publishing again updates the same tile. Daily Bridges was published on 29 November 2026 from `bravefish.mu.social` as `at://did:plc:ngt5aq7vcho754rjsmrsi45c/ing.dasl.masl/3n3h5obybok2n`; pass `-u bravefish.mu.social` to update it. Its address is in `LINK` at the top of `src/daily-bridges/app.js`, so a copied result carries a link. Daily Lights was published the same day from the same account as `at://did:plc:ngt5aq7vcho754rjsmrsi45c/ing.dasl.masl/3n3h6psr26s2i`, with its address in `LINK` in `src/daily-lights/app.js`.

To have appmosphe.re index the account straight away, `POST https://appmosphe.re/api/index` with `{"actor": "<did>"}`.

## Constraints these tiles were written to

- No network: a tile loads only what its manifest lists. Nothing here fetches anything.
- External script and style files only, no inline script or style, so the tiles also run under the stricter CSP in the Web Tiles spec.
- Storage is a convenience. Hosts may wipe a tile's storage when it closes and each load can be a new origin, so the tiles keep progress and the chosen city where they can and work without either.
- Sizing: each manifest declares a design size and `fit: height`, so a host using `tileSize` follows the content's height.

## Checks

- `npm test`: 1,500 days of puzzles generated, each with clues matching its solution; a sample brute-forced to confirm one solution. Then 1,500 days of bridges puzzles (about 20 seconds), each checked for shape, for the difficulty rule and for a stored solution that solves it, with every tenth day searched exhaustively to confirm one solution. Then 1,500 days of lights puzzles (about 10 seconds), each checked for shape, for the difficulty rule measured afresh and for a stored solution that solves it, with every tenth day searched exhaustively to confirm one solution. Also the MET Norway converter against a made-up response.
- `test/astro.test.py` (needs Python with `astral` and `ephem`): sunrise and sunset within about two minutes of astral across six cities and five dates (twilight up to about three minutes at high latitudes in summer); full and new moon times within about ten minutes of PyEphem on five sample dates.
- `test/browser.test.py` and `test/host.test.py` (need Python with Playwright, and Chrome): the tiles under the strict CSP, and the bundled `.tile` files through the real loader. No request left the tile origins in either.

The test scripts were written and run on Linux; they have not been run on macOS.
