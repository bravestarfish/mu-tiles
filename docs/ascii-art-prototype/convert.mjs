// Prototype of the photo-to-text pipeline. Pure functions over a grey grid, so
// the same code can move into the tile (where a canvas supplies the pixels).
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

export function readBmp(path) {
  const b = readFileSync(path);
  const off = b.readUInt32LE(10), w = b.readInt32LE(18), hRaw = b.readInt32LE(22), bpp = b.readUInt16LE(28);
  const h = Math.abs(hRaw), bytes = bpp / 8, stride = Math.ceil(w * bytes / 4) * 4;
  const grey = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = hRaw > 0 ? h - 1 - y : y;
    for (let x = 0; x < w; x++) {
      const p = off + row * stride + x * bytes;
      grey[y * w + x] = (0.0722 * b[p] + 0.7152 * b[p + 1] + 0.2126 * b[p + 2]) / 255;
    }
  }
  return { w, h, grey };
}

// Area-average the image down to cols x rows.
export function resample({ w, h, grey }, cols, rows) {
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = Math.floor(c * w / cols), x1 = Math.max(x0 + 1, Math.floor((c + 1) * w / cols));
    const y0 = Math.floor(r * h / rows), y1 = Math.max(y0 + 1, Math.floor((r + 1) * h / rows));
    let s = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += grey[y * w + x];
    out[r * cols + c] = s / ((x1 - x0) * (y1 - y0));
  }
  return { w: cols, h: rows, grey: out };
}

export function percentile(grey, p) {
  const s = Float32Array.from(grey).sort();
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

// Stretch [lo, hi] to [0, 1], then a gamma for the mid-tones.
export function levels(img, lo, hi, gamma = 1) {
  const g = img.grey.map(v => Math.pow(Math.min(1, Math.max(0, (v - lo) / (hi - lo))), gamma));
  return { ...img, grey: g };
}

export function ramp(img, chars) {
  const lines = [];
  for (let r = 0; r < img.h; r++) {
    let line = '';
    for (let c = 0; c < img.w; c++) {
      const v = img.grey[r * img.w + c];
      line += chars[Math.min(chars.length - 1, Math.floor(v * chars.length))];
    }
    lines.push(line.replace(/\s+$/, ''));
  }
  return lines.join('\n');
}

// Floyd–Steinberg to 1 bit. Returns Uint8Array of 0/1 (1 = dot on).
export function dither(img) {
  const { w, h } = img, g = Float32Array.from(img.grey), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, on = g[i] >= 0.5 ? 1 : 0, err = g[i] - on;
    out[i] = on;
    if (x + 1 < w) g[i + 1] += err * 7 / 16;
    if (y + 1 < h) {
      if (x > 0) g[i + w - 1] += err * 3 / 16;
      g[i + w] += err * 5 / 16;
      if (x + 1 < w) g[i + w + 1] += err * 1 / 16;
    }
  }
  return { w, h, bits: out };
}

// Braille: dots numbered 1-8, bit values by (dx, dy) within the 2 x 4 cell.
const BIT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
export function braille({ w, h, bits }, { neverBlank = true } = {}) {
  const lines = [];
  for (let r = 0; r < h / 4; r++) {
    let line = '';
    for (let c = 0; c < w / 2; c++) {
      let n = 0;
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 2; dx++)
        if (bits[(r * 4 + dy) * w + c * 2 + dx]) n |= BIT[dy][dx];
      if (n === 0 && neverBlank) n = 0x40;     // keep width: one low dot instead of U+2800
      line += String.fromCodePoint(0x2800 + n);
    }
    lines.push(line);
  }
  return lines.join('\n');
}

// Minimal greyscale PNG writer, for previews.
export function writePng(path, w, h, px) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = buf => { let c = -1; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = px[y * w + x]; }
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// Dots drawn as they would sit in text: scale px per dot, light page, dark dots.
export function dotsPng(path, { w, h, bits }, scale = 8, dark = false) {
  const W = w * scale, H = h * scale, px = new Uint8Array(W * H).fill(dark ? 22 : 250);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bits[y * w + x]) {
    const cx = x * scale + scale / 2, cy = y * scale + scale / 2, rad = scale * 0.36;
    for (let yy = y * scale; yy < (y + 1) * scale; yy++) for (let xx = x * scale; xx < (x + 1) * scale; xx++)
      if ((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2 <= rad * rad) px[yy * W + xx] = dark ? 235 : 30;
  }
  writePng(path, W, H, px);
}
