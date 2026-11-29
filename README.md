# mu tiles

Three web tiles and a local test host. Built 24 November 2026 against `@dasl/tiles` 5.0, `@dasl/tile-loader` 4.0 and `@dasl/tile-server` 4.0.

| Tile | Folder | Needs from the host | Status |
|---|---|---|---|
| Daily Nonogram | `src/daily-nonogram` | Nothing | Published 24 November 2026 from `sherif.mu.social` |
| Sun and Moon | `src/sun-and-moon` | Nothing | Published 24 November 2026 from `sherif.mu.social` |
| ASCII Art | `src/ascii-art` | Nothing. Uses the clipboard and downloads where the host allows them | Published 29 November 2026 from `bravefish.mu.social` |
| Local Weather | `src/local-weather` | Nothing with a snapshot bundled; a forecast over tp-data for live numbers | Demonstration. The channel convention it speaks is still draft v0 |

Bundled copies are in `out/` as `.tile` files.

## What each tile does

**Daily Nonogram.** One 7 by 7 nonogram a day, derived from the UTC date, so every copy of the tile shows the same puzzle with no network. The generator only accepts puzzles that line-by-line logic solves completely, which also guarantees a single solution. Puzzle No. 1 is 24 November 2026. There are no streaks and no leaderboard.

**Sun and Moon.** Sunrise, sunset, solar noon, day length, civil twilight and moon phase for 70 European cities, calculated in the tile. The first city shown is guessed from the device's time zone, which never leaves the tile. Polar night and midnight sun are handled.

**ASCII Art.** Turns a photo into text art sized for a Bluesky post. The picture is drawn in Braille characters (eight dots each), because they are the same width in a proportional font, where ordinary ASCII art falls apart; they also contain nothing the Bluesky app would turn into a hashtag, mention or link. The tile picks the largest picture that keeps the photo's proportions and fits `app.bsky.feed.post`'s 300 graphemes, at most 22 characters across (a phone's text column) and 24 lines (feeds fold at 25), and drops blank cells at the ends of lines, which is what lets a subject on an empty background grow. A caption shares the 300. Two other modes, larger Braille and classic ASCII, are for saving as an image. The photo is decoded and converted in the tile and goes nowhere. The numbers, how they were measured, and the real post that confirmed them are in `docs/ascii-art-prototype/NOTES.md`.

**Local Weather.** The interface for a forecast, with no data of its own. It asks the host for `weather.forecast` over the tp-data channel and shows a plain explanation when the host cannot answer. See `docs/host-channel-draft-v0.md`.

## Run them locally

```sh
npm install
npm run host      # bundles the tiles, then serves the test host
```

Open http://localhost:8200/ in Chrome. The test host loads the `.tile` files through the real loader and a local tile server, each on its own random `*.localhost` origin. Useful query strings: `?tiles=local-weather`, `?tiles=ascii-art`, `?feed=off` (host stays silent), `?feed=deny` (host refuses). The weather numbers the test host returns are made up.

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
npx atile publish -u bravefish.mu.social -s src/ascii-art
```

`-s` remembers the record key for the folder, so publishing again updates the same tile. To have appmosphe.re index the account straight away, `POST https://appmosphe.re/api/index` with `{"actor": "<did>"}`.

ASCII Art was first published on 29 November 2026 from `bravefish.mu.social` as `at://did:plc:ngt5aq7vcho754rjsmrsi45c/ing.dasl.masl/3n3h55ij4n226`.

## Constraints these tiles were written to

- No network: a tile loads only what its manifest lists. Nothing here fetches anything.
- External script and style files only, no inline script or style, so the tiles also run under the stricter CSP in the Web Tiles spec.
- Storage is a convenience. Hosts may wipe a tile's storage when it closes and each load can be a new origin, so the tiles keep progress and the chosen city where they can and work without either.
- Sizing: each manifest declares a design size and `fit: height`, so a host using `tileSize` follows the content's height.

## Checks

- `npm test`: 1,500 days of puzzles generated, each with clues matching its solution; a sample brute-forced to confirm one solution. Also the MET Norway converter against a made-up response. Then ASCII Art: 420 made-up pictures across ten shapes, with random settings and captions, each converted for a post and checked to be within 300 graphemes, 22 across and 24 lines, to contain only Braille, to come back unchanged from the clean-up the Bluesky app applies to post text, and to trip none of its link, mention or tag patterns.
- `test/astro.test.py` (needs Python with `astral` and `ephem`): sunrise and sunset within about two minutes of astral across six cities and five dates (twilight up to about three minutes at high latitudes in summer); full and new moon times within about ten minutes of PyEphem on five sample dates.
- `test/browser.test.py` and `test/host.test.py` (need Python with Playwright, and Chrome): the tiles under the strict CSP, and the bundled `.tile` files through the real loader. No request left the tile origins in either.
- ASCII Art was checked by hand on macOS on 29 November 2026, in Chrome: under the strict CSP (`node test/serve.mjs src/ascii-art 8104`) for every control, and as the bundled `.tile` through the real loader in the test host. In the test host the clipboard is not available and downloads are refused by the frame's sandbox, so the tile's fallbacks are what ran: the text is shown selected for copying, and the image is shown for saving by hand. It is not yet covered by the Playwright scripts.

The test scripts were written and run on Linux; they have not been run on macOS.
