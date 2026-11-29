// Photo to text art. Pure functions over a grid of grey values (0 = black, 1 = white),
// with no DOM, so the same code runs in the tile and under Node for the tests.
//
// The Bluesky numbers were read from the app.bsky.feed.post lexicon and the Bluesky
// app's source, measured on bsky.app, and confirmed with a real post on 29 November
// 2026 (see docs/ascii-art-prototype/NOTES.md):
//   - text takes 300 graphemes; a Braille character or a line break is one each
//   - post text is proportional, 15 px on a 20 px line; every Braille pattern, the
//     blank one included, measured 10.254 px wide
//   - the text column on a phone is 275 to 290 px
//   - feeds fold a post of 25 lines or more behind "Show more"

export const POST = Object.freeze({
  maxGraphemes: 300,
  maxCols: 22,              // 22 cells still fit a 275 px column if a platform's Braille is 12 px wide
  maxRows: 24,              // stay under the 25-line fold
  cellAspect: 20 / 10.254,  // line height over cell width
});

export const BLANK = '⠀';
const FILLER = '⡀';    // one low dot, for places that draw the blank narrower
const BIT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
export const RAMP = ' .:-=+*#%@';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Grey grid from RGBA bytes, as a canvas gives them. Transparent pixels count as white. */
export function greyFromRgba (rgba, w, h) {
  const grey = new Float32Array(w * h);
  for (let i = 0, p = 0; i < grey.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    const luma = (0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) / 255;
    grey[i] = luma * a + (1 - a);
  }
  return { w, h, grey };
}

/** Area-average the grid down (or up) to cols by rows. */
export function resample ({ w, h, grey }, cols, rows) {
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor(r * h / rows), y1 = Math.max(y0 + 1, Math.floor((r + 1) * h / rows));
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * w / cols), x1 = Math.max(x0 + 1, Math.floor((c + 1) * w / cols));
      let s = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += grey[y * w + x];
      out[r * cols + c] = s / ((x1 - x0) * (y1 - y0));
    }
  }
  return { w: cols, h: rows, grey: out };
}

/**
 * Decide how brightness becomes ink. Ink stands for the bright parts of the picture,
 * after turning a mostly light picture over so that its subject, not its background,
 * is what gets drawn.
 *
 * Where one brightness dominates (a night sky, a studio backdrop) the black point is
 * put just above it, which keeps the background empty. Otherwise the darkest few per
 * cent are cut. `background` (-1 to 1) moves the black point; `ink` (-1 to 1) makes
 * the mid-tones lighter or heavier.
 */
export function makeTone (src, { invert = 'auto', background = 0, ink = 0 } = {}) {
  const n = src.grey.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += src.grey[i];
  const inverted = invert === 'auto' ? sum / n > 0.5 : Boolean(invert);
  const bins = new Uint32Array(256);
  for (let i = 0; i < n; i++) bins[clamp(Math.floor((inverted ? 1 - src.grey[i] : src.grey[i]) * 256), 0, 255)]++;
  const at = (share) => { let acc = 0; for (let b = 0; b < 256; b++) { acc += bins[b]; if (acc >= share * n) return (b + 0.5) / 256; } return 1; };

  let modeBin = 0;
  for (let b = 1; b < 256; b++) if (bins[b] > bins[modeBin]) modeBin = b;
  let near = 0, below = 0, spread = 0;
  for (let b = 0; b < 256; b++) {
    if (Math.abs(b - modeBin) <= 13) near += bins[b];
    if (b <= modeBin) { below += bins[b]; spread += bins[b] * ((modeBin - b) / 256) ** 2; }
  }
  const mode = (modeBin + 0.5) / 256;
  const flat = near / n >= 0.3 && mode < 0.5;
  const hi = Math.max(at(0.99), 0.08);
  const lo0 = flat ? mode + 0.8 * Math.sqrt(spread / Math.max(1, below)) : at(0.03);
  // The slider runs from no black point at all to most of the way up to white.
  const lo = clamp(background > 0 ? lo0 + background * 0.6 * (hi - lo0) : lo0 * (1 + background), 0, hi - 0.04);
  // Dots in a real Braille font are small next to their spacing, so tones are set
  // heavier than a dot-for-dot drawing would need.
  const gamma = (flat ? 0.4 : 0.7) * 2 ** -ink;
  const span = hi - lo;
  const map = (img) => {
    const out = new Float32Array(img.grey.length);
    for (let i = 0; i < out.length; i++) {
      const v = inverted ? 1 - img.grey[i] : img.grey[i];
      out[i] = clamp((v - lo) / span, 0, 1) ** gamma;
    }
    return { w: img.w, h: img.h, grey: out };
  };
  return { map, inverted, flat, lo, hi, gamma };
}

/** Floyd–Steinberg to one bit per point. 1 means ink. */
export function dither (img) {
  const { w, h } = img, g = Float32Array.from(img.grey), bits = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, on = g[i] >= 0.5 ? 1 : 0, err = g[i] - on;
    bits[i] = on;
    if (x + 1 < w) g[i + 1] += err * 7 / 16;
    if (y + 1 < h) {
      if (x > 0) g[i + w - 1] += err * 3 / 16;
      g[i + w] += err * 5 / 16;
      if (x + 1 < w) g[i + w + 1] += err / 16;
    }
  }
  return { w, h, bits };
}

/**
 * Lines of Braille from a dot grid (2 dots across and 4 down per character).
 * Blank cells at the end of a line are dropped: they cost characters and show
 * nothing. So are blank lines at the top and bottom. A blank line in the middle
 * keeps one blank character, because Bluesky collapses runs of empty lines.
 */
export function brailleLines ({ w, h, bits }, { filler = false } = {}) {
  const rows = [];
  for (let r = 0; r < h / 4; r++) {
    const cells = [];
    for (let c = 0; c < w / 2; c++) {
      let n = 0;
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 2; dx++) {
        if (bits[(r * 4 + dy) * w + c * 2 + dx]) n |= BIT[dy][dx];
      }
      cells.push(n);
    }
    while (cells.length && cells[cells.length - 1] === 0) cells.pop();
    rows.push(cells);
  }
  while (rows.length && rows[0].length === 0) rows.shift();
  while (rows.length && rows[rows.length - 1].length === 0) rows.pop();
  const blank = filler ? FILLER : BLANK;
  return rows.map(cells => cells.length ? cells.map(n => n ? String.fromCodePoint(0x2800 + n) : blank).join('') : BLANK);
}

let segmenter;
/** Length as Bluesky counts it. */
export function graphemes (text) {
  if (segmenter === undefined) segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  if (!segmenter) return [...text].length;
  let n = 0;
  for (const _ of segmenter.segment(text)) n++;
  return n;
}

/** What the Bluesky app does to post text before writing it. Art must come back unchanged. */
export function asPosted (text) {
  return text.replace(/^(\s*\n)+/, '').trimEnd()
    .replace(/[\r\n]([­⁠‍‌​\s]*[\r\n]){2,}/g, '\n\n');
}

/** Which kinds of link the Bluesky app would make out of this text. Art should give none. */
export function facetRisks (text) {
  const tests = {
    mention: /(^|\s|\()(@)([a-zA-Z0-9.-]+)(\b)/m,
    link: /(^|\s|\()((https?:\/\/[\S]+)|(([a-z][a-z0-9]*(\.[a-z0-9]+)+)[\S]*))/im,
    tag: /(^|\s)[#＃][^\s]*[^\d\s\p{P}]+/mu,
    cashtag: /(^|\s|\()\$([A-Za-z][A-Za-z0-9]{0,4})(?=\s|$|[.,;:!?)"'’])/mu,
    code: /`[^`\n]+?`|```/,
  };
  return Object.keys(tests).filter(k => tests[k].test(text));
}

/** Braille at a chosen width, with rows following the picture's proportions. */
export function brailleArt (src, tone, cols, { filler = false, cellAspect = POST.cellAspect } = {}) {
  const rows = Math.max(1, Math.round(cols / (src.w / src.h * cellAspect)));
  const dots = dither(tone.map(resample(src, cols * 2, rows * 4)));
  const lines = brailleLines(dots, { filler });
  return { kind: 'braille', cols, rows, dots, lines, text: lines.join('\n') };
}

/**
 * The largest Braille picture that keeps the photo's proportions and fits one post.
 * `reserve` is the number of characters to keep free (a caption and its line break).
 * Sizes are tried from large to small, because trimming makes the length depend on
 * the picture. Returns null when nothing fits, which only happens when almost the
 * whole post is reserved.
 */
export function fitPost (src, tone, { reserve = 0, filler = false, limits = POST } = {}) {
  const budget = limits.maxGraphemes - reserve;
  const ratio = src.w / src.h * limits.cellAspect;   // columns per row
  const sizes = new Map();
  const add = (cols, rows) => {
    if (cols < 1 || rows < 1 || cols > limits.maxCols || rows > limits.maxRows) return;
    sizes.set(cols + 'x' + rows, { cols, rows, off: Math.abs(Math.log(cols / rows / ratio)) });
  };
  for (let rows = 1; rows <= limits.maxRows; rows++) add(Math.round(rows * ratio), rows);
  for (let cols = 1; cols <= limits.maxCols; cols++) add(cols, Math.round(cols / ratio));
  const order = [...sizes.values()].sort((a, b) => b.cols * b.rows - a.cols * a.rows || a.off - b.off);
  for (const { cols, rows } of order) {
    if (cols + rows - 1 > budget) continue;          // cannot fit even if every row were one cell
    const dots = dither(tone.map(resample(src, cols * 2, rows * 4)));
    const lines = brailleLines(dots, { filler });
    const text = lines.join('\n');
    const length = graphemes(text);
    if (length <= budget) return { kind: 'braille', cols, rows, dots, lines, text, length };
  }
  return null;
}

/** Classic ASCII at a chosen width. Characters are taken to be twice as tall as wide. */
export function classicArt (src, tone, cols, ramp = RAMP) {
  const rows = Math.max(1, Math.round(cols * src.h / src.w / 2));
  const img = tone.map(resample(src, cols, rows));
  const lines = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) line += ramp[Math.min(ramp.length - 1, Math.floor(img.grey[r * cols + c] * ramp.length))];
    lines.push(line.replace(/ +$/, ''));
  }
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return { kind: 'classic', cols, rows, lines, text: lines.join('\n') };
}
