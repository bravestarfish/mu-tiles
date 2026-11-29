import { POST, greyFromRgba, makeTone, fitPost, brailleArt, classicArt, graphemes } from './art.js';

const $ = (id) => document.getElementById(id);
const WORK = 480;                       // longest side, in pixels, of the copy that gets converted
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const state = {
  bitmap: null, W: 0, H: 0,             // the photo, upright
  src: null,                            // grey grid of the cropped part
  mode: 'post',
  theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  invert: 'auto', ink: 0, background: 0, filler: false,
  size: { large: 40, classic: 64 },
  caption: '',
  zoom: 1, cx: 0.5, cy: 0.5, shape: 'whole',
  art: null, tone: null,
};
const SIZE_RANGE = { large: [24, 60], classic: [32, 96] };
const SHAPES = { tall: 3 / 5, square: 1 };     // width over height; a tall crop is what fills a post

// ---------- reading a photo

async function decode (file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Some browsers only decode certain formats through an <img>.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
}

async function open (file) {
  if (!file) return;
  $('error').hidden = true;
  let picture;
  try {
    picture = await decode(file);
  } catch {
    $('error').textContent = 'That file could not be opened as a picture. Try a JPEG or PNG.';
    $('error').hidden = false;
    return;
  }
  const W = picture.width || picture.naturalWidth, H = picture.height || picture.naturalHeight;
  if (!W || !H) {
    $('error').textContent = 'That picture is empty.';
    $('error').hidden = false;
    return;
  }
  if (state.bitmap && state.bitmap.close) state.bitmap.close();
  Object.assign(state, { bitmap: picture, W, H, invert: 'auto', ink: 0, background: 0, zoom: 1, cx: 0.5, cy: 0.5, shape: 'whole' });
  $('ink').value = 0; $('background').value = 0; $('zoom').value = 100; $('shape').value = 'whole';
  $('saved').hidden = true; $('copy-text').hidden = true;
  $('start').hidden = true; $('work').hidden = false;
  sample();
}

// ---------- crop

// The part of the photo being drawn, in photo pixels.
function cropRect () {
  const { W, H, zoom } = state;
  const shape = SHAPES[state.shape] || W / H;
  const sw = Math.min(W, H * shape) / zoom, sh = sw / shape;
  const x = clamp(state.cx * W, sw / 2, W - sw / 2), y = clamp(state.cy * H, sh / 2, H - sh / 2);
  state.cx = x / W; state.cy = y / H;
  return { sx: x - sw / 2, sy: y - sh / 2, sw, sh };
}

const work = document.createElement('canvas');
function sample () {
  if (!state.bitmap) return;
  const { sx, sy, sw, sh } = cropRect();
  const k = Math.min(1, WORK / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  work.width = w; work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(state.bitmap, sx, sy, sw, sh, 0, 0, w, h);
  state.src = greyFromRgba(ctx.getImageData(0, 0, w, h).data, w, h);

  const thumb = $('thumb'), t = thumb.getContext('2d');
  const s = Math.min(thumb.width / sw, thumb.height / sh);
  t.clearRect(0, 0, thumb.width, thumb.height);
  t.drawImage(state.bitmap, sx, sy, sw, sh, (thumb.width - sw * s) / 2, (thumb.height - sh * s) / 2, sw * s, sh * s);
  thumb.classList.toggle('fixed', sw >= state.W && sh >= state.H);
  render();
}

function pan (dxPhoto, dyPhoto) {
  state.cx -= dxPhoto / state.W; state.cy -= dyPhoto / state.H;
  later(sample);
}

// ---------- drawing the art

const ruler = document.createElement('canvas').getContext('2d');
// Width of one character as a share of the font size, in the font the preview uses.
function advance (el, ch) {
  ruler.font = '100px ' + getComputedStyle(el).fontFamily;
  return ruler.measureText(ch.repeat(10)).width / 1000;
}

function outputText () {
  if (!state.art) return '';
  return state.mode === 'post' && state.caption ? state.art.text + '\n' + state.caption : state.art.text;
}

function render () {
  if (!state.src) return;
  const { src, mode } = state;
  const tone = state.tone = makeTone(src, { invert: state.invert, background: state.background, ink: state.ink });
  const caption = state.caption;
  let art;
  if (mode === 'post') art = fitPost(src, tone, { reserve: caption ? graphemes(caption) + 1 : 0, filler: state.filler });
  else if (mode === 'large') art = brailleArt(src, tone, state.size.large, { filler: state.filler });
  else art = classicArt(src, tone, state.size.classic);
  state.art = art;

  const el = $('art'), stage = $('stage');
  stage.dataset.theme = state.theme;
  el.classList.toggle('mono', mode === 'classic');
  el.textContent = art ? art.text : '';
  const room = stage.clientWidth - 2 * parseFloat(getComputedStyle(stage).paddingLeft);
  if (mode === 'post') {
    el.style.fontSize = '15px'; el.style.lineHeight = '20px';     // as a Bluesky feed shows it
  } else if (mode === 'large') {
    const a = advance(el, '⣿'), fs = Math.min(15, room / (art.cols * a));
    el.style.fontSize = fs + 'px'; el.style.lineHeight = fs * a * POST.cellAspect + 'px';
  } else {
    const a = advance(el, 'M'), fs = Math.min(14, room / (art.cols * a));
    el.style.fontSize = fs + 'px'; el.style.lineHeight = fs * a * 2 + 'px';
  }
  const cap = $('caption-preview');
  cap.hidden = !(mode === 'post' && caption);
  cap.textContent = caption;

  const count = $('count'), note = $('note');
  const empty = !art || art.lines.length === 0;
  const n = graphemes(outputText());
  count.classList.toggle('over', mode === 'post' && (!art || n > POST.maxGraphemes));
  let hint = '';
  if (mode === 'post') {
    if (!art) count.textContent = 'The caption leaves no room for a picture.';
    else if (empty) count.textContent = 'Nothing to draw with these settings.';
    else count.textContent = `${n} of ${POST.maxGraphemes} characters · ${art.cols} across, ${art.lines.length} lines`;
    if (art && !empty && art.cols === POST.maxCols && art.cols * art.rows < 260 && state.shape !== 'tall') hint = 'This shape is held back by width: a phone shows about 22 characters across. A tall crop gets more detail.';
  } else if (empty) {
    count.textContent = 'Nothing to draw with these settings.';
  } else if (mode === 'large') {
    count.textContent = `${n} characters · ${art.cols} across, ${art.lines.length} lines`;
    hint = 'Too long for one post. Save it as an image, or copy the text for somewhere with more room.';
  } else {
    count.textContent = `${n} characters · ${art.cols} across, ${art.lines.length} lines`;
    hint = 'Classic art needs a fixed-width font, so it will not line up in a Bluesky post. Save it as an image.';
  }
  if (empty && art) hint = 'Try moving Ink or Background, or switch Draw the dark parts.';
  note.textContent = hint; note.hidden = !hint;

  $('invert').checked = tone.inverted;
  $('copy').disabled = $('save').disabled = empty;
  $('copy').textContent = 'Copy text';
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  for (const b of document.querySelectorAll('[data-theme]')) if (b !== stage) b.setAttribute('aria-pressed', String(b.dataset.theme === state.theme));
  $('caption-field').hidden = mode !== 'post';
  $('size-field').hidden = mode === 'post';
  $('filler').closest('label').hidden = mode === 'classic';
  if (mode !== 'post') {
    const [lo, hi] = SIZE_RANGE[mode];
    $('size').min = lo; $('size').max = hi; $('size').value = state.size[mode];
  }
}

// One redraw per frame, however fast a slider moves. The timer is there because a
// frame may be a long time coming where the tile is not being painted.
let queued = null, frame = 0, timer = 0;
function flush () {
  cancelAnimationFrame(frame); clearTimeout(timer);
  const fn = queued;
  queued = null;
  if (fn) fn();
}
function later (fn) {
  if (queued === null) { frame = requestAnimationFrame(flush); timer = setTimeout(flush, 80); }
  if (queued !== sample) queued = fn;            // a pending sample redraws everything anyway
}

// ---------- copy and save

$('copy').addEventListener('click', async () => {
  const text = outputText();
  if (!text) return;
  const out = $('copy-text');
  try {
    await navigator.clipboard.writeText(text);
    out.hidden = true;
    $('copy').textContent = 'Copied';
  } catch {
    // No clipboard in this host: show the text selected so it can be copied by hand.
    out.textContent = text;
    out.hidden = false;
    const range = document.createRange();
    range.selectNodeContents(out);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    $('copy').textContent = 'Text selected';
  }
});

function picture () {
  const { art, theme } = state;
  const [paper, ink] = theme === 'dark' ? ['#161e27', '#f1f3f5'] : ['#ffffff', '#0b0f14'];
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  if (art.kind === 'braille') {
    const { w, h, bits } = art.dots;
    const p = clamp(Math.round(1200 / (w + 8)), 6, 28), m = 4 * p;
    c.width = w * p + 2 * m; c.height = h * p + 2 * m;
    ctx.fillStyle = paper; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = ink;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!bits[y * w + x]) continue;
      ctx.beginPath(); ctx.arc(m + (x + 0.5) * p, m + (y + 0.5) * p, p * 0.36, 0, 2 * Math.PI); ctx.fill();
    }
  } else {
    const fs = 24, font = fs + 'px ' + getComputedStyle($('art')).fontFamily;
    ctx.font = font;
    const a = ctx.measureText('M'.repeat(10)).width / 10, lh = a * 2, m = 2 * lh;
    c.width = Math.ceil(art.cols * a + 2 * m); c.height = Math.ceil(art.lines.length * lh + 2 * m);
    ctx.fillStyle = paper; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = ink; ctx.font = font; ctx.textBaseline = 'middle';
    art.lines.forEach((line, r) => { for (let i = 0; i < line.length; i++) if (line[i] !== ' ') ctx.fillText(line[i], m + i * a, m + (r + 0.5) * lh); });
  }
  return c;
}

let savedUrl = null;
$('save').addEventListener('click', () => {
  if (!state.art || !state.art.lines.length) return;
  picture().toBlob((blob) => {
    if (!blob) return;
    if (savedUrl) URL.revokeObjectURL(savedUrl);
    savedUrl = URL.createObjectURL(blob);
    $('saved-img').src = savedUrl;
    $('saved').hidden = false;
    // Hosts may not allow downloads from a tile; the picture shown is the fallback.
    const a = document.createElement('a');
    a.href = savedUrl; a.download = 'ascii-art.png';
    a.click();
  }, 'image/png');
});

// ---------- controls

const file = $('file');
$('pick').addEventListener('click', () => file.click());
$('change').addEventListener('click', () => file.click());
file.addEventListener('change', () => { open(file.files[0]); file.value = ''; });

const firstImage = (list) => [...(list || [])].find(f => f.type.startsWith('image/'));
document.addEventListener('paste', (e) => {
  const f = firstImage(e.clipboardData && e.clipboardData.files);
  if (f) { e.preventDefault(); open(f); }
});
const main = document.querySelector('main');
for (const type of ['dragenter', 'dragover']) document.addEventListener(type, (e) => { e.preventDefault(); $('start').classList.add('over'); main.classList.add('over'); });
for (const type of ['dragleave', 'drop']) document.addEventListener(type, (e) => { e.preventDefault(); $('start').classList.remove('over'); main.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  const files = e.dataTransfer && e.dataTransfer.files;
  const f = firstImage(files);
  if (f) open(f);
  else if (files && files.length) { $('error').textContent = 'That file is not a picture.'; $('error').hidden = false; }
});

for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => { state.mode = b.dataset.mode; $('saved').hidden = true; $('copy-text').hidden = true; render(); });
for (const b of document.querySelectorAll('button[data-theme]')) b.addEventListener('click', () => { state.theme = b.dataset.theme; $('saved').hidden = true; render(); });
$('ink').addEventListener('input', (e) => { state.ink = e.target.value / 100; later(render); });
$('background').addEventListener('input', (e) => { state.background = e.target.value / 100; later(render); });
$('size').addEventListener('input', (e) => { if (state.mode !== 'post') { state.size[state.mode] = Number(e.target.value); later(render); } });
$('caption').addEventListener('input', (e) => { state.caption = e.target.value.trim(); later(render); });
$('invert').addEventListener('change', (e) => { state.invert = e.target.checked; render(); });
$('filler').addEventListener('change', (e) => { state.filler = e.target.checked; render(); });
$('zoom').addEventListener('input', (e) => { state.zoom = e.target.value / 100; later(sample); });
$('shape').addEventListener('change', (e) => { state.shape = e.target.value; sample(); });

const thumb = $('thumb');
let drag = null;
// Photo pixels per CSS pixel of the thumbnail.
const thumbScale = () => { const { sw, sh } = cropRect(); return Math.max(sw, sh) / thumb.getBoundingClientRect().width; };
thumb.addEventListener('pointerdown', (e) => { if (!state.bitmap) return; drag = { x: e.clientX, y: e.clientY }; thumb.setPointerCapture(e.pointerId); });
thumb.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = thumbScale();
  pan((e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
  drag = { x: e.clientX, y: e.clientY };
});
for (const type of ['pointerup', 'pointercancel']) thumb.addEventListener(type, () => { drag = null; });
thumb.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (!step || !state.bitmap) return;
  e.preventDefault();
  const { sw, sh } = cropRect();
  pan(step[0] * sw * 0.05, step[1] * sh * 0.05);
});

new ResizeObserver(() => { if (state.src && state.mode !== 'post') later(render); }).observe($('stage'));
