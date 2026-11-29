// Bluesky post preset: Braille art sized and cleaned so it survives being pasted
// into the text of an app.bsky.feed.post and renders as drawn.
//
// The numbers below were read from the app.bsky.feed.post lexicon and the Bluesky
// app's source, and measured on bsky.app at a 375 px viewport (29 November 2026):
//   - text: maxGraphemes 300, maxLength 3000 bytes (a Braille character is 3 bytes)
//   - post text is 15 px with a 20 px line height, white-space: pre-wrap
//   - the text column is the viewport minus 85 px (290 px at 375, 275 px at 360)
//   - a Braille cell measured 10.254 px wide for all 256 patterns (Apple Braille)
//   - feeds fold posts of 25 lines or more behind "Show more"
import { resample, percentile, levels, dither } from './convert.mjs';

export const POST = {
  maxGraphemes: 300,
  maxBytes: 3000,
  maxCols: 22,          // 22 x 12 px still fits a 275 px column if a platform's Braille is wider
  maxRows: 24,          // stay under the 25-line fold
  cellAspect: 20 / 10.254, // line height over cell width: rows are this much taller than columns
};

const BLANK = '⠀';
const BIT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];

// Rows of Braille from 1-bit dots. Trailing blanks on a row are dropped (they cost
// characters and show nothing); a fully blank row keeps one blank so that no line
// is empty, because the app collapses runs of empty lines. Blank rows at the top
// and bottom are dropped.
export function brailleRows({ w, h, bits }, { filler = false } = {}) {
  const rows = [];
  for (let r = 0; r < h / 4; r++) {
    const cells = [];
    for (let c = 0; c < w / 2; c++) {
      let n = 0;
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 2; dx++)
        if (bits[(r * 4 + dy) * w + c * 2 + dx]) n |= BIT[dy][dx];
      cells.push(n);
    }
    while (cells.length && cells[cells.length - 1] === 0) cells.pop();
    rows.push(cells);
  }
  while (rows.length && rows[0].length === 0) rows.shift();
  while (rows.length && rows[rows.length - 1].length === 0) rows.pop();
  const blank = filler ? '⡀' : BLANK;
  return rows.map(cells => cells.length ? cells.map(n => n ? String.fromCodePoint(0x2800 + n) : blank).join('') : BLANK);
}

export function graphemes(text) {
  return [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].length;
}

// What the app does to post text before it is written (resolveRT in src/lib/api, and
// cleanNewlines in the SDK). If art comes back changed from this, it would not survive.
export function asPosted(text) {
  return text.replace(/^(\s*\n)+/, '').trimEnd()
    .replace(/[\r\n]([­⁠‍‌​\s]*[\r\n]){2,}/g, '\n\n');
}

// Would the app turn any of this into a link, mention, tag or cashtag?
export function facetRisks(text) {
  const tests = {
    mention: /(^|\s|\()(@)([a-zA-Z0-9.-]+)(\b)/m,
    link: /(^|\s|\()((https?:\/\/[\S]+)|(([a-z][a-z0-9]*(\.[a-z0-9]+)+)[\S]*))/im,
    tag: /(^|\s)[#＃][^\s]*[^\d\s\p{P}]+/mu,
    cashtag: /(^|\s|\()\$([A-Za-z][A-Za-z0-9]{0,4})(?=\s|$|[.,;:!?)"'’])/mu,
    code: /`[^`\n]+?`|```/,
  };
  return Object.entries(tests).filter(([, re]) => re.test(text)).map(([k]) => k);
}

// The largest grid that keeps the picture's proportions and fits the post. `reserve`
// is the number of characters to leave for a caption (plus the line break before it).
// `tone` maps a resampled grid to 0..1; the grid is tried from large to small because
// trimming makes the final length depend on the picture.
export function fitPost(src, tone, { reserve = 0, filler = false, limits = POST } = {}) {
  const budget = limits.maxGraphemes - reserve;
  const ratio = (src.w / src.h) * limits.cellAspect;       // columns per row
  let best = null;
  for (let rows = limits.maxRows; rows >= 1; rows--) {
    for (const cols of new Set([Math.round(rows * ratio), Math.floor(rows * ratio)])) {
      if (cols < 1 || cols > limits.maxCols) continue;
      const lines = brailleRows(dither(tone(resample(src, cols * 2, rows * 4))), { filler });
      const text = lines.join('\n');
      const n = graphemes(text);
      if (n > budget || lines.length > limits.maxRows) continue;
      if (!best || cols * rows > best.cols * best.rows) best = { cols, rows, lines: lines.length, text, graphemes: n };
    }
    if (best && best.rows > rows + 1) break;
  }
  if (!best) return null;
  const bytes = Buffer.byteLength(best.text, 'utf8');
  return { ...best, bytes, widest: Math.max(...best.text.split('\n').map(l => [...l].length)),
    survives: asPosted(best.text) === best.text, facets: facetRisks(best.text) };
}

// Sky-aware black point: the mode of the histogram plus a share of the spread below it.
// The defaults are denser than a dot-for-dot preview needs, because the dots of a real
// Braille font are small next to their spacing and a picture drawn at face value looks thin.
export function autoTone(src, { k = 0.8, gamma = 0.4 } = {}) {
  const bins = new Array(256).fill(0);
  for (const v of src.grey) bins[Math.min(255, Math.floor(v * 256))]++;
  const mode = bins.indexOf(Math.max(...bins)) / 256;
  let s = 0, n = 0;
  for (const v of src.grey) if (v <= mode) { s += (mode - v) ** 2; n++; }
  const lo = mode + k * Math.sqrt(s / Math.max(1, n)), hi = percentile(src.grey, 0.99);
  return img => levels(img, lo, hi, gamma);
}
