// ASCII Art: the conversion, and above all that Post output always survives Bluesky.
import { POST, BLANK, RAMP, resample, makeTone, dither, brailleLines, brailleArt, fitPost, classicArt, graphemes, asPosted, facetRisks, greyFromRgba } from '../src/ascii-art/art.js';

const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
let seed = 20261129;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

// Made-up pictures: each returns brightness for a point in the unit square.
const scenes = {
  nightTower: (x, y) => { const half = 0.04 + 0.3 * y; return Math.abs(x - 0.5) < half ? 0.35 + 0.4 * rnd() : 0.17 + 0.04 * rnd(); },
  discOnPaper: (x, y) => Math.hypot(x - 0.5, y - 0.5) < 0.3 ? 0.1 + 0.1 * rnd() : 0.93 + 0.04 * rnd(),
  gradient: (x, y) => (x + y) / 2,
  noise: () => rnd(),
  black: () => 0,
  white: () => 1,
  halves: (x) => x < 0.5 ? 0.2 : 0.8,
};
const picture = (scene, w, h) => { const grey = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) grey[y * w + x] = scene((x + 0.5) / w, (y + 0.5) / h); return { w, h, grey }; };

const brailleOnly = (text) => [...text].every(ch => ch === '\n' || (ch >= '⠀' && ch <= '⣿'));

// --- every Post output, across shapes, settings and captions, is safe to paste
let runs = 0, empty = 0, smallest = Infinity, largest = 0;
const shapes = [[40, 400], [90, 300], [180, 320], [240, 240], [320, 240], [320, 180], [400, 120], [400, 50], [7, 5], [1, 1]];
for (const [name, scene] of Object.entries(scenes)) for (const [w, h] of shapes) for (let k = 0; k < 6; k++) {
  const src = picture(scene, w, h);
  const opt = k === 0 ? {} : { invert: [true, false, 'auto'][k % 3], background: rnd() * 2 - 1, ink: rnd() * 2 - 1 };
  const reserve = k < 2 ? 0 : Math.floor(rnd() * 120);
  const filler = k === 5;
  const art = fitPost(src, makeTone(src, opt), { reserve, filler });
  const tag = `${name} ${w}x${h} run ${k}`;
  assert(art, tag + ': nothing fitted');
  runs++;
  assert(art.length === graphemes(art.text) && art.length <= POST.maxGraphemes - reserve, tag + ': over the limit, ' + art.length);
  assert(new TextEncoder().encode(art.text).length <= 3000, tag + ': over the byte limit');
  assert(art.lines.length <= POST.maxRows, tag + ': ' + art.lines.length + ' lines');
  if (art.lines.length === 0) { assert(art.text === '', tag + ': empty picture with text'); empty++; continue; }   // nothing to draw, e.g. a blank photo
  assert(art.lines.every(l => [...l].length >= 1 && [...l].length <= POST.maxCols), tag + ': a line is empty or too wide');
  assert(brailleOnly(art.text), tag + ': a character outside Braille');
  assert(asPosted(art.text) === art.text, tag + ': Bluesky would alter it');
  assert(facetRisks(art.text).length === 0, tag + ': would be read as ' + facetRisks(art.text));
  assert(art.lines.every(l => !l.endsWith(BLANK) || l === BLANK), tag + ': blanks left at the end of a line');
  if (art.lines.length > 1) assert(art.lines[0] !== BLANK && art.lines[art.lines.length - 1] !== BLANK, tag + ': blank line at an edge');
  // with a caption under it, still within the limit and still unchanged
  const withCaption = art.text + '\n' + 'x'.repeat(Math.max(0, reserve - 1));
  if (reserve > 1) assert(graphemes(withCaption) <= POST.maxGraphemes && asPosted(withCaption) === withCaption, tag + ': caption breaks it');
  smallest = Math.min(smallest, art.length); largest = Math.max(largest, art.length);
}

// --- the size chosen follows the picture's proportions and uses the post
for (const [w, h] of [[180, 320], [240, 240], [320, 180]]) {
  const src = picture(scenes.noise, w, h);
  const art = fitPost(src, makeTone(src, { invert: false }));
  const drawn = art.cols * 10.254 / (art.rows * 20), want = w / h;
  assert(Math.abs(drawn / want - 1) < 0.08, `${w}x${h}: drawn ${drawn.toFixed(2)} against ${want.toFixed(2)}`);
  // A wide picture is held by the width of a phone's text column, not by the 300 characters.
  if (w > h) assert(art.cols === POST.maxCols, `${w}x${h}: should be as wide as allowed, got ${art.cols}`);
  else assert(art.length > 240, `${w}x${h}: only ${art.length} of 300 used`);
}

// --- a subject on an empty background grows, because trimming frees characters
{
  const src = picture(scenes.nightTower, 180, 320);
  const art = fitPost(src, makeTone(src));
  const untrimmed = art.cols * art.rows + art.rows - 1;
  assert(untrimmed > POST.maxGraphemes, 'trimming did not buy a larger picture: ' + art.cols + 'x' + art.rows);
  assert(art.lines[0].startsWith(BLANK), 'the tower top should be indented with blanks');
}

// --- tone: a light picture is turned over, a dominant background stays empty
{
  const disc = picture(scenes.discOnPaper, 200, 200), tone = makeTone(disc);
  assert(tone.inverted && tone.flat, 'disc on paper should invert and count as flat');
  const dots = dither(tone.map(resample(disc, 40, 40)));
  const on = (x, y) => dots.bits[y * 40 + x];
  assert(on(20, 20) && !on(1, 1) && !on(38, 38), 'disc should be ink, paper empty');
  const night = picture(scenes.nightTower, 180, 320), t2 = makeTone(night);
  assert(!t2.inverted && t2.flat, 'night scene should not invert');
  const d2 = dither(t2.map(resample(night, 36, 64)));
  let sky = 0; for (let y = 0; y < 20; y++) for (let x = 0; x < 8; x++) sky += d2.bits[y * 36 + x];
  assert(sky === 0, 'night sky should be empty, got ' + sky + ' dots');
  assert(makeTone(night, { invert: true }).inverted && !makeTone(disc, { invert: false }).inverted, 'invert setting ignored');
  assert(makeTone(night, { ink: 1 }).gamma < t2.gamma && makeTone(night, { background: 1 }).lo > t2.lo, 'sliders have no effect');
}

// --- Braille packing: dot positions, trimming, filler
{
  const one = (x, y) => { const bits = new Uint8Array(8); bits[y * 2 + x] = 1; return brailleLines({ w: 2, h: 4, bits })[0]; };
  assert(one(0, 0) === '⠁' && one(1, 0) === '⠈' && one(0, 3) === '⡀' && one(1, 3) === '⢀', 'dot numbering');
  const bits = new Uint8Array(6 * 12);            // 3 cells by 3 rows: ink only in the middle cell of the top and bottom rows
  bits[0 * 6 + 2] = 1; bits[8 * 6 + 2] = 1;
  assert(JSON.stringify(brailleLines({ w: 6, h: 12, bits })) === JSON.stringify([BLANK + '⠁', BLANK, BLANK + '⠁']), 'trimming');
  assert(brailleLines({ w: 6, h: 12, bits }, { filler: true })[0] === '⡀⠁', 'filler');
  assert(brailleLines({ w: 6, h: 12, bits: new Uint8Array(72) }).length === 0, 'an empty picture gives no lines');
}

// --- the checks themselves catch what they are for
assert(asPosted('a\n\n\n\nb') === 'a\n\nb' && asPosted('\n \na  ') === 'a', 'asPosted');
assert(asPosted(`a\n${BLANK}\n${BLANK}\nb`) === `a\n${BLANK}\n${BLANK}\nb`, 'the blank Braille character must not count as whitespace');
assert(facetRisks('#=+').includes('tag') && !facetRisks('#%**').length && facetRisks(' @mu.social').includes('mention') && facetRisks('see mu.social').includes('link') && facetRisks('$EUR ').includes('cashtag'), 'facetRisks');
assert(graphemes('👨‍👩‍👧') === 1 && graphemes(BLANK + '\n') === 2, 'graphemes');

// --- classic and large modes
{
  const src = picture(scenes.gradient, 200, 100), tone = makeTone(src, { invert: false });
  const c = classicArt(src, tone, 40);
  assert(c.rows === 10 && c.lines.every(l => l.length <= 40 && [...l].every(ch => RAMP.includes(ch))), 'classic shape');
  assert(RAMP.indexOf(c.lines[c.lines.length - 1].slice(-1)) > RAMP.indexOf((c.lines[0][0] || ' ')), 'classic: brighter should be denser');
  const b = brailleArt(src, tone, 40);
  assert(b.cols === 40 && b.rows === Math.round(40 / (2 * POST.cellAspect)) && brailleOnly(b.text), 'large Braille shape');
}

// --- pixels from a canvas: opaque black, opaque white, and transparent (counts as white)
{
  const g = greyFromRgba(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0]), 3, 1).grey;
  assert(g[0] === 0 && g[1] === 1 && g[2] === 1, 'greyFromRgba');
}

assert(empty > 0 && empty < runs / 4, 'expected a few blank pictures, got ' + empty);
console.log(`ascii art: ${runs} post conversions safe to paste (${smallest} to ${largest} characters, ${empty} blank); tone, packing, checks and other modes pass`);
