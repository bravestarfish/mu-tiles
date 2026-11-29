# ASCII art tile: prototype notes

Prototype of the photo-to-text pipeline, run on one test photo (the Eiffel Tower at night, 360 by 640) on 29 November 2026. The tile built from it is in `src/ascii-art`; its conversion code is `src/ascii-art/art.js`, which supersedes `convert.mjs` and `bluesky.mjs` here. They are kept as the record of how the numbers were found.

## Files

| File | What it is |
|---|---|
| `convert.mjs` | The pipeline as plain functions: resample, tone, character ramp, dithering, Braille packing |
| `bluesky.mjs` | The Bluesky post preset: sizing, trimming, and checks against what the app does to post text |
| `eiffel-bluesky-post.txt` | The test photo as post text: 22 by 20 cells, 298 characters |
| `eiffel-bluesky-render-test.png` | That text drawn with the post text styles of bsky.app at phone width |
| `eiffel-braille-large.txt`, `.png` | A larger 36 by 32 version, too long for a post |
| `eiffel-classic.txt` | Classic ASCII, 56 columns, for monospace settings only |

## What a Bluesky post allows

Read from the `app.bsky.feed.post` lexicon and the Bluesky app's source, and measured on bsky.app in Chrome on macOS at a 375 px viewport.

- **Length.** `text` takes 300 graphemes and 3,000 bytes. A Braille character is one grapheme and three bytes, and a line break is one grapheme, so the grapheme limit is the one that binds.
- **Font.** Post text is proportional (Inter, then the system font), 15 px on a 20 px line, with `white-space: pre-wrap`. Spaces and line breaks are kept, but an ASCII space measured 4.2 px against 14.5 px for `@`, so classic ASCII art cannot line up.
- **Braille lines up.** All 256 Braille patterns, the blank one included, measured 10.254 px wide. A cell is therefore 10.25 by 20 px and its dots sit about 5 px apart both ways, which makes the dot grid close to square.
- **Width.** The text column is the viewport minus 85 px: 290 px at 375, 275 px at 360. That is 28 cells at the measured width. The preset stops at 22 so that a platform whose Braille is up to 12 px wide still fits.
- **Height.** Feeds fold a post of 25 lines or more behind "Show more". The preset stops at 24 rows.
- **Clean-up.** Before writing a post the app drops whitespace-only lines at the top, trims the end, and collapses runs of empty lines. The blank Braille character is not whitespace to any of these, so the preset keeps one on every otherwise empty row and the art comes through unchanged.
- **Links and tags.** The app scans post text for mentions, links, hashtags and cashtags. Classic ASCII ramps contain `#`, `@` and `.`, and the classic version of the test photo trips the hashtag pattern. Braille trips none.
- **Code blocks.** The Eurosky fork of the app renders fenced code in monospace, which would carry classic ASCII art. Bluesky's own app shows the backticks as text, so this is not a route for art meant to be read everywhere.

## What the preset does

1. Works out the columns-to-rows ratio from the photo's proportions and the cell's 10.25 by 20 shape.
2. Tries grids from large to small, and for each one drops blank cells at the end of every row and blank rows at the top and bottom, since they cost characters and show nothing.
3. Keeps the largest grid whose text is within the limit. For the test photo that is 22 by 20 cells in 298 characters; without trimming, the same photo only fitted 17 by 15.
4. Leaves room for a caption when asked (`reserve`).

## Verified with a real post

Posted on 29 November 2026 from the web composer on a Mac, by pasting `eiffel-bluesky-post.txt`: https://bsky.app/profile/sherif.mu.social/post/3n3h3nd5pys2r

- **Stored text.** The record on the PDS is identical to the tile's output: 298 characters, 856 bytes, 20 lines, no facets.
- **Feed view at 375 px.** 15 px text on a 20 px line in a 290 px column. The widest line is 215 px, nothing wraps, and there is no "Show more".
- **Post view.** The opened post uses larger text, 16.9 px on a 22 px line, with an 11.55 px cell. The widest line is 243 px in a 343 px column at 375 px, so nothing wraps there either. The cell keeps nearly the same shape (1.90 against 1.95), so the picture is not distorted.

## Not yet verified

- **Android and Windows.** Braille falls back to a different font on each platform. Equal width for all patterns, the blank included, is measured on Apple's font only. A filler option (one low dot in place of each blank) is in the preset in case a platform draws the blank narrower.
- **The native apps.** iOS should match the measurement (same Braille font); Android may differ. Pasting in the phone apps goes through different code from the web composer and is untested.

## Limits found while building the tile

- **Width decides detail.** With 22 characters across, a square picture is 22 by 11 cells and a 16:9 one 22 by 6, well short of 300 characters. Only tall pictures (about 3:5 or taller) use the whole post. The tile offers a tall crop for this reason. Apple's font would allow 26 to 28 across; the cap stays at 22 until Android's Braille width is measured.
- **Tone defaults rest on one photo.** The black point and ink level were tuned on the test photo and checked on made-up pictures (a dark disc on paper, gradients, noise). They have not been tried on a range of real photos such as portraits.
- **Hosts differ.** In the local test host the clipboard is unavailable and downloads are refused, so copying and saving fall back to selecting the text and showing the image.
