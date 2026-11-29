// Puzzle generation for Daily Bridges. Everything derives from the UTC date,
// so every copy of the tile shows the same puzzle with no network at all.

export const SIZE = 9;
export const EPOCH = Date.UTC(2026, 10, 29); // puzzle #1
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

/**
 * Every place a bridge could go: pairs of islands in the same row or column
 * with nothing but water between them. Also, for each such edge, the edges
 * it would cross, and for each island, the edges that touch it.
 */
export function edgesOf (islands, n = SIZE) {
  const at = new Array(n * n).fill(-1);
  islands.forEach((s, i) => { at[s.r * n + s.c] = i; });
  const edges = [];
  islands.forEach((s, i) => {
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const cells = [];
      for (let r = s.r + dr, c = s.c + dc; r < n && c < n; r += dr, c += dc) {
        const j = at[r * n + c];
        if (j !== -1) { edges.push({ a: i, b: j, horiz: dr === 0, cells }); break; }
        cells.push(r * n + c);
      }
    }
  });
  const over = new Map();
  edges.forEach((e, k) => e.cells.forEach(cell => { over.set(cell, [...(over.get(cell) || []), k]); }));
  const cross = edges.map(() => []);
  for (const ks of over.values()) {
    if (ks.length === 2) { cross[ks[0]].push(ks[1]); cross[ks[1]].push(ks[0]); }
  }
  const touching = islands.map(() => []);
  edges.forEach((e, k) => { touching[e.a].push(k); touching[e.b].push(k); });
  return { edges, cross, touching };
}

/** True when the islands form one group over the edges that pass `open`. */
export function linked (islands, edges, open) {
  if (!islands.length) return true;
  const next = islands.map(() => []);
  edges.forEach((e, k) => { if (open(k)) { next[e.a].push(e.b); next[e.b].push(e.a); } });
  const seen = new Set([0]);
  const todo = [0];
  while (todo.length) for (const j of next[todo.pop()]) if (!seen.has(j)) { seen.add(j); todo.push(j); }
  return seen.size === islands.length;
}

// Narrows how many bridges each edge can still carry (lo to hi) by counting
// alone: what each island still needs, and no bridge across a built one.
// Returns false when the counts cannot work.
function narrow (islands, graph, lo, hi) {
  const { edges, cross, touching } = graph;
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < islands.length; i++) {
      let sumLo = 0, sumHi = 0;
      for (const k of touching[i]) { sumLo += lo[k]; sumHi += hi[k]; }
      const need = islands[i].need;
      if (sumLo > need || sumHi < need) return false;
      for (const k of touching[i]) {
        const most = need - (sumLo - lo[k]);
        const least = need - (sumHi - hi[k]);
        if (most < hi[k]) { sumHi -= hi[k] - most; hi[k] = most; changed = true; }
        if (least > lo[k]) { sumLo += least - lo[k]; lo[k] = least; changed = true; }
        if (lo[k] > hi[k]) return false;
      }
    }
    for (let k = 0; k < edges.length; k++) {
      if (lo[k] < 1) continue;
      for (const x of cross[k]) {
        if (lo[x] > 0) return false;
        if (hi[x] > 0) { hi[x] = 0; changed = true; }
      }
    }
  }
  return true;
}

/**
 * Solves the way a person does: by counting, and by refusing any bridge that
 * would leave a group of islands cut off from the rest. Returns the number of
 * bridges on each edge, or null when that is not enough to finish. Both rules
 * are sound, so a finished grid is the only solution.
 */
export function logicSolve (islands, n = SIZE, graph = edgesOf(islands, n), stats = {}) {
  const { edges } = graph;
  const lo = edges.map(() => 0);
  const hi = edges.map(() => 2);
  if (!narrow(islands, graph, lo, hi)) return null;
  // How much plain counting settles at the start, and how often the cut-off
  // rule is needed after that: together, a measure of how hard the puzzle is.
  stats.opening = lo.filter((v, k) => v === hi[k]).length;
  stats.cuts = 0;
  for (let progress = true; progress;) {
    if (!linked(islands, edges, k => hi[k] > 0)) return null;
    progress = false;
    for (let k = 0; k < edges.length && !progress; k++) {
      if (lo[k] === hi[k]) continue;
      for (const v of [hi[k], lo[k]]) {
        const tLo = lo.slice(), tHi = hi.slice();
        tLo[k] = tHi[k] = v;
        if (!narrow(islands, graph, tLo, tHi)) continue;
        if (linked(islands, edges, j => tHi[j] > 0)) continue;
        if (v === hi[k]) hi[k]--; else lo[k]++;
        stats.cuts++;
        if (!narrow(islands, graph, lo, hi)) return null;
        progress = true;
        break;
      }
    }
  }
  return lo.every((v, k) => v === hi[k]) ? lo : null;
}

/** How a set of bridges stands against the puzzle. */
export function evaluate (puzzle, bridges) {
  const have = puzzle.islands.map(() => 0);
  puzzle.edges.forEach((e, k) => { have[e.a] += bridges[k]; have[e.b] += bridges[k]; });
  const counted = have.every((v, i) => v === puzzle.islands[i].need);
  const joined = linked(puzzle.islands, puzzle.edges, k => bridges[k] > 0);
  return { have, counted, joined, solved: counted && joined };
}

// A random set of islands joined by bridges: grow outwards from one island,
// then add a few extra bridges between islands that can already see each other.
function draft (rand, n) {
  const WATER = -1, BRIDGE = -2;
  const map = new Array(n * n).fill(WATER);
  const islands = [];
  const built = [];
  const put = (r, c) => { map[r * n + c] = islands.length; islands.push({ r, c, need: 0 }); };
  const alone = (r, c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dr, dc]) => {
    const rr = r + dr, cc = c + dc;
    return rr < 0 || cc < 0 || rr >= n || cc >= n || map[rr * n + cc] < 0;
  });
  const pick = (k) => Math.floor(rand() * k);
  const count = () => rand() < 0.4 ? 2 : 1;

  put(pick(n), pick(n));
  const target = 15 + pick(6);
  for (let tries = 0; tries < 900 && islands.length < target; tries++) {
    const from = islands[pick(islands.length)];
    const [dr, dc] = [[1, 0], [-1, 0], [0, 1], [0, -1]][pick(4)];
    const spots = [];
    for (let d = 1; ; d++) {
      const r = from.r + dr * d, c = from.c + dc * d;
      if (r < 0 || c < 0 || r >= n || c >= n || map[r * n + c] !== WATER) break;
      if (d >= 2 && alone(r, c)) spots.push(d);
    }
    if (!spots.length) continue;
    const d = spots[pick(spots.length)];
    for (let k = 1; k < d; k++) map[(from.r + dr * k) * n + from.c + dc * k] = BRIDGE;
    const a = map[from.r * n + from.c];
    put(from.r + dr * d, from.c + dc * d);
    built.push([a, islands.length - 1, count()]);
  }

  const graph = edgesOf(islands, n);
  const bridges = graph.edges.map(() => 0);
  const find = (a, b) => graph.edges.findIndex(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  for (const [a, b, v] of built) bridges[find(a, b)] = v;
  graph.edges.forEach((e, k) => {
    if (bridges[k] || rand() >= 0.3 || e.cells.some(cell => map[cell] !== WATER)) return;
    e.cells.forEach(cell => { map[cell] = BRIDGE; });
    bridges[k] = count();
  });
  graph.edges.forEach((e, k) => { islands[e.a].need += bridges[k]; islands[e.b].need += bridges[k]; });
  return { islands, graph, bridges };
}

/** The puzzle for a day number: islands, where bridges can go, and the one solution. */
export function generate (day, n = SIZE) {
  for (let attempt = 0; attempt < 20000; attempt++) {
    const rand = rng(day * 7919 + attempt * 104729 + 31);
    const { islands, graph, bridges } = draft(rand, n);
    if (islands.length < 15) continue;
    const span = (key) => Math.max(...islands.map(s => s[key])) - Math.min(...islands.map(s => s[key]));
    if (span('r') < n - 2 || span('c') < n - 2) continue;
    const stats = {};
    const solved = logicSolve(islands, n, graph, stats);
    if (!solved) continue;
    // Keep only the hard ones: counting settles at most two fifths of the
    // board at the start, and the cut-off rule is needed at least three times.
    // About one solvable draft in eighty passes.
    if (stats.cuts < 3 || stats.opening > graph.edges.length * 0.4) continue;
    if (solved.some((v, k) => v !== bridges[k])) throw new Error('Solver disagrees with the generator on day ' + day);
    return { day, n, islands, edges: graph.edges, cross: graph.cross, touching: graph.touching, solution: solved, stats };
  }
  throw new Error('No puzzle found for day ' + day);
}
