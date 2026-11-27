// Puzzle generation for Daily Nonogram. Everything derives from the UTC date,
// so every copy of the tile shows the same puzzle with no network at all.

export const SIZE = 7;
export const EPOCH = Date.UTC(2026, 10, 24); // puzzle #1
const DAY = 86400000;

export function dayNumber (now = Date.now()) {
  return Math.floor((now - EPOCH) / DAY) + 1;
}

export function msToNext (now = Date.now()) {
  return DAY - (((now - EPOCH) % DAY) + DAY) % DAY;
}

function rng (seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The runs of filled cells in a line; an empty line has no runs. */
export function clueOf (line) {
  const runs = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run) { runs.push(run); run = 0; }
  }
  if (run) runs.push(run);
  return runs;
}

export function cluesOf (grid, n = SIZE) {
  const rows = [], cols = [];
  for (let r = 0; r < n; r++) rows.push(clueOf(grid.slice(r * n, r * n + n)));
  for (let c = 0; c < n; c++) cols.push(clueOf(Array.from({ length: n }, (_, r) => grid[r * n + c])));
  return { rows, cols };
}

// Every way of laying a clue out on a line of length n.
function layouts (clue, n) {
  const out = [];
  const place = (i, start, line) => {
    if (i === clue.length) { out.push(line.slice()); return; }
    const rest = clue.slice(i + 1).reduce((s, k) => s + k + 1, 0);
    for (let p = start; p + clue[i] + rest <= n; p++) {
      for (let k = 0; k < clue[i]; k++) line[p + k] = 1;
      place(i + 1, p + clue[i] + 1, line);
      for (let k = 0; k < clue[i]; k++) line[p + k] = 0;
    }
  };
  place(0, 0, new Array(n).fill(0));
  return out;
}

// What one line's clue forces, given what is known (-1 unknown, 0 empty, 1 filled).
function deduce (known, clue) {
  const fits = layouts(clue, known.length).filter(l => l.every((v, i) => known[i] === -1 || known[i] === v));
  if (!fits.length) return null;
  return known.map((v, i) => {
    if (v !== -1) return v;
    const first = fits[0][i];
    return fits.every(l => l[i] === first) ? first : -1;
  });
}

/** Solves by line logic alone. Returns the grid, or null when that needs a guess. */
export function logicSolve ({ rows, cols }, n = SIZE) {
  const g = new Array(n * n).fill(-1);
  for (let changed = true; changed;) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const idx = Array.from({ length: n }, (_, k) => pass ? k * n + i : i * n + k);
        const next = deduce(idx.map(j => g[j]), pass ? cols[i] : rows[i]);
        if (!next) return null;
        next.forEach((v, k) => { if (g[idx[k]] !== v) { g[idx[k]] = v; changed = true; } });
      }
    }
  }
  return g.includes(-1) ? null : g;
}

/** The puzzle for a day number: clues, and the one grid that satisfies them. */
export function generate (day, n = SIZE) {
  for (let attempt = 0; attempt < 5000; attempt++) {
    const rand = rng(day * 7919 + attempt * 104729 + 17);
    const mirror = rand() < 0.35;
    const density = 0.48 + rand() * 0.18;
    const grid = new Array(n * n).fill(0);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mirror && c > (n - 1) / 2) grid[r * n + c] = grid[r * n + (n - 1 - c)];
        else grid[r * n + c] = rand() < density ? 1 : 0;
      }
    }
    const clues = cluesOf(grid, n);
    if (clues.rows.some(c => !c.length) || clues.cols.some(c => !c.length)) continue;
    const filled = grid.reduce((s, v) => s + v, 0);
    if (filled < n * n * 0.4 || filled > n * n * 0.72) continue;
    const solved = logicSolve(clues, n);
    if (solved) return { day, n, clues, solution: solved };
  }
  throw new Error('No puzzle found for day ' + day);
}
