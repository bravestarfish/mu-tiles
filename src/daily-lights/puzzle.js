// Puzzle generation for Daily Lights. Everything derives from the UTC date,
// so every copy of the tile shows the same puzzle with no network at all.

export const SIZE = 8;
export const EPOCH = Date.UTC(2026, 10, 29); // puzzle #1
const DAY = 86400000;

// How much looking ahead a puzzle may ask for: at least MIN_AHEAD times, so it
// is not plain counting, and at most MAX_AHEAD, so it stays a short puzzle.
export const MIN_AHEAD = 2;
export const MAX_AHEAD = 5;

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

/**
 * For each open square, the squares a lamp there lights (itself first, then
 * along its row and column as far as the walls). For each wall, the open
 * squares directly beside it.
 */
export function layout (walls, n = SIZE) {
  const sees = walls.map(() => null);
  const beside = walls.map(() => null);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = 0; i < n * n; i++) {
    const r0 = Math.floor(i / n), c0 = i % n;
    if (walls[i]) {
      beside[i] = [];
      for (const [dr, dc] of DIRS) {
        const r = r0 + dr, c = c0 + dc;
        if (r >= 0 && c >= 0 && r < n && c < n && !walls[r * n + c]) beside[i].push(r * n + c);
      }
      continue;
    }
    sees[i] = [i];
    for (const [dr, dc] of DIRS) {
      for (let r = r0 + dr, c = c0 + dc; r >= 0 && c >= 0 && r < n && c < n && !walls[r * n + c]; r += dr, c += dc) sees[i].push(r * n + c);
    }
  }
  return { sees, beside };
}

// A square is undecided (0), a lamp (1) or known to hold no lamp (2).
// Both moves return false when they contradict what is already there.
function place (st, map, i) {
  if (st.s[i] === 2) return false;
  st.s[i] = 1;
  for (const j of map.sees[i]) {
    st.lit[j] = 1;
    if (j === i) continue;
    if (st.s[j] === 1) return false;
    st.s[j] = 2;
  }
  return true;
}
function blank (st, i) {
  if (st.s[i] === 1) return false;
  st.s[i] = 2;
  return true;
}

// Applies the forced moves until nothing changes. Counting at the numbered
// walls always; with `only`, also "this dark square can be lit from just one
// place". Returns false when the board cannot be finished from here.
function settle (p, map, st, only, stats) {
  const total = p.n * p.n;
  for (let changed = true; changed;) {
    changed = false;
    for (let w = 0; w < total; w++) {
      if (!p.walls[w] || p.clues[w] < 0) continue;
      let lamps = 0;
      const open = [];
      for (const j of map.beside[w]) { if (st.s[j] === 1) lamps++; else if (st.s[j] === 0) open.push(j); }
      if (lamps > p.clues[w] || lamps + open.length < p.clues[w]) return false;
      if (!open.length) continue;
      if (lamps === p.clues[w]) { for (const j of open) blank(st, j); changed = true; }
      else if (lamps + open.length === p.clues[w]) {
        for (const j of open) if (!place(st, map, j)) return false;
        changed = true;
      }
    }
    if (!only) continue;
    for (let i = 0; i < total; i++) {
      if (p.walls[i] || st.lit[i]) continue;
      let spot = -1, spots = 0;
      for (const j of map.sees[i]) if (st.s[j] === 0) { spot = j; spots++; }
      if (!spots) return false;
      if (spots === 1) {
        if (!place(st, map, spot)) return false;
        if (stats) stats.only++;
        changed = true;
      }
    }
  }
  return true;
}

/**
 * Solves the way a person does, in three steps of rising effort: counting at
 * the numbered walls; a dark square that only one place can light; and
 * looking ahead, where a lamp (or a blank) is tried in one square, the forced
 * moves are followed, and a dead end rules it out. Returns the lamps (1 or 0
 * for each square), or null when that is not enough. Every step is sound, so
 * a finished board is the only solution.
 *
 * `stats` reports how much of each step was needed: squares settled by
 * counting alone at the start, single-place lamps, and looks ahead.
 */
export function logicSolve (p, map = layout(p.walls, p.n), stats = {}, maxAhead = Infinity) {
  const total = p.n * p.n;
  const st = { s: new Uint8Array(total), lit: new Uint8Array(total) };
  stats.counted = 0; stats.only = 0; stats.ahead = 0;
  if (!settle(p, map, st, false)) return null;
  for (let i = 0; i < total; i++) if (!p.walls[i] && st.s[i]) stats.counted++;
  for (;;) {
    if (!settle(p, map, st, true, stats)) return null;
    let dark = false;
    for (let i = 0; i < total && !dark; i++) dark = !p.walls[i] && !st.lit[i];
    if (!dark) return Array.from(st.s, v => (v === 1 ? 1 : 0));
    if (stats.ahead >= maxAhead) return null;
    let found = false;
    for (let i = 0; i < total && !found; i++) {
      if (p.walls[i] || st.s[i]) continue;
      for (const lamp of [true, false]) {
        const t = { s: st.s.slice(), lit: st.lit.slice() };
        if ((lamp ? place(t, map, i) : blank(t, i)) && settle(p, map, t, true)) continue;
        if (!(lamp ? blank(st, i) : place(st, map, i))) return null;
        stats.ahead++;
        found = true;
        break;
      }
    }
    if (!found) return null;
  }
}

/** How a set of lamps stands against the puzzle. */
export function evaluate (p, lamps, map = layout(p.walls, p.n)) {
  const total = p.n * p.n;
  const lit = new Array(total).fill(0);      // how many lamps light each square
  const clash = new Array(total).fill(false); // lamps that shine on another lamp
  const around = new Array(total).fill(0);   // lamps beside each wall
  for (let i = 0; i < total; i++) {
    if (!lamps[i] || p.walls[i]) continue;
    for (const j of map.sees[i]) {
      lit[j]++;
      if (j !== i && lamps[j]) clash[i] = true;
    }
  }
  let allLit = true, noClash = true, counted = true;
  for (let i = 0; i < total; i++) {
    if (p.walls[i]) {
      for (const j of map.beside[i]) if (lamps[j]) around[i]++;
      if (p.clues[i] >= 0 && around[i] !== p.clues[i]) counted = false;
    } else {
      if (!lit[i]) allLit = false;
      if (clash[i]) noClash = false;
    }
  }
  return { lit, clash, around, allLit, noClash, counted, solved: allLit && noClash && counted };
}

function shuffled (list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The puzzle for a day number. Walls are scattered (usually so the board looks
 * the same turned upside down), lamps are placed to light everything, every
 * wall is numbered, and then numbers are taken away for as long as the solver
 * can still finish with no more than MAX_AHEAD looks ahead.
 */
export function generate (day, n = SIZE) {
  const total = n * n;
  for (let attempt = 0; attempt < 20000; attempt++) {
    const rand = rng(day * 7919 + attempt * 104729 + 53);
    const mirror = rand() < 0.7;
    const density = 0.17 + rand() * 0.08;
    const walls = new Array(total).fill(false);
    for (let i = 0; i < total; i++) {
      if (mirror && i > total - 1 - i) walls[i] = walls[total - 1 - i];
      else walls[i] = rand() < density;
    }
    const wallCount = walls.filter(Boolean).length;
    if (wallCount < total * 0.15 || wallCount > total * 0.28) continue;
    const map = layout(walls, n);

    const lamps = new Array(total).fill(0);
    const lit = new Array(total).fill(false);
    const open = [];
    for (let i = 0; i < total; i++) if (!walls[i]) open.push(i);
    for (const i of shuffled(open, rand)) {
      if (lit[i]) continue;
      lamps[i] = 1;
      for (const j of map.sees[i]) lit[j] = true;
    }

    const clues = walls.map((w, i) => (w ? map.beside[i].filter(j => lamps[j]).length : -1));
    const p = { day, n, walls, clues };
    if (!logicSolve(p, map, {}, MAX_AHEAD)) continue;
    const wallList = [];
    for (let i = 0; i < total; i++) if (walls[i]) wallList.push(i);
    for (const w of shuffled(wallList, rand)) {
      const keep = clues[w];
      clues[w] = -1;
      if (!logicSolve(p, map, {}, MAX_AHEAD)) clues[w] = keep;
    }
    const stats = {};
    const solved = logicSolve(p, map, stats, MAX_AHEAD);
    if (!solved) continue;
    if (solved.some((v, i) => v !== lamps[i])) throw new Error('Solver disagrees with the generator on day ' + day);
    // Not plain counting either: that may settle at most half the open squares at the start.
    if (stats.ahead < MIN_AHEAD || stats.counted > open.length / 2) continue;
    return { ...p, sees: map.sees, beside: map.beside, solution: solved, stats };
  }
  throw new Error('No puzzle found for day ' + day);
}
