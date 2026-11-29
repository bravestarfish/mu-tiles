import { generate, edgesOf, evaluate, linked, dayNumber, EPOCH, SIZE } from '../src/daily-bridges/puzzle.js';

// Every arrangement of bridges that satisfies the numbers, crosses nothing and
// joins all the islands, counted by exhaustive search (stops at `limit`).
function count (p, limit = 2) {
  const { edges, cross, touching } = edgesOf(p.islands.map(s => ({ ...s })), p.n);
  const b = edges.map(() => -1);
  const order = edges.map((_, k) => k);
  let total = 0;
  const fits = (i) => {
    let sum = 0, open = 0;
    for (const k of touching[i]) { if (b[k] === -1) open++; else sum += b[k]; }
    const need = p.islands[i].need;
    return sum <= need && sum + open * 2 >= need;
  };
  const rec = (at) => {
    if (total >= limit) return;
    if (at === order.length) { if (linked(p.islands, edges, k => b[k] > 0)) total++; return; }
    const k = order[at];
    for (let v = 0; v <= 2; v++) {
      if (v && cross[k].some(x => b[x] > 0)) break;
      b[k] = v;
      if (fits(edges[k].a) && fits(edges[k].b)) rec(at + 1);
    }
    b[k] = -1;
  };
  rec(0);
  return total;
}

let worst = 0;
const seen = new Set(), sizes = [], doubles = [], cuts = [];
const t0 = Date.now();
const DAYS = 1500;
for (let day = 1; day <= DAYS; day++) {
  const s = Date.now();
  const p = generate(day);
  worst = Math.max(worst, Date.now() - s);
  const n = p.n;
  if (n !== SIZE) throw new Error('size day ' + day);
  // Shape: islands on the board, none side by side, numbers 1 to 8.
  const at = new Set(p.islands.map(i => i.r * n + i.c));
  if (at.size !== p.islands.length) throw new Error('stacked islands day ' + day);
  for (const i of p.islands) {
    if (i.r < 0 || i.c < 0 || i.r >= n || i.c >= n) throw new Error('off board day ' + day);
    if (i.need < 1 || i.need > 8) throw new Error('bad number day ' + day);
    if ((i.c + 1 < n && at.has(i.r * n + i.c + 1)) || at.has((i.r + 1) * n + i.c)) throw new Error('touching islands day ' + day);
  }
  // The stored solution really is one: numbers met, all joined, nothing crossing.
  const e = evaluate(p, p.solution);
  if (!e.solved) throw new Error('solution does not solve day ' + day);
  p.edges.forEach((_, k) => { if (p.solution[k] && p.cross[k].some(x => p.solution[x])) throw new Error('crossing day ' + day); });
  // The same day always gives the same puzzle.
  if (JSON.stringify(generate(day).islands) !== JSON.stringify(p.islands)) throw new Error('not repeatable day ' + day);
  seen.add(JSON.stringify(p.islands));
  if (p.stats.cuts < 3 || p.stats.opening > p.edges.length * 0.4) throw new Error('too easy day ' + day);
  if (p.islands.length < 15 || p.islands.length > 20) throw new Error('island count day ' + day);
  cuts.push(p.stats.cuts);
  sizes.push(p.islands.length);
  doubles.push(p.solution.filter(v => v === 2).length);
}
const genMs = Date.now() - t0;

// Exhaustive uniqueness on every tenth day.
let checked = 0;
for (let day = 1; day <= DAYS; day += 10) {
  const k = count(generate(day));
  if (k !== 1) throw new Error('not unique day ' + day + ': ' + k);
  checked++;
}
// The counter itself, on cases small enough to check by hand: four 2s in a
// square join only as a ring of single bridges, and two separate pairs never join.
const at = (r, c, need) => ({ r, c, need });
if (count({ n: 7, islands: [at(0, 0, 2), at(0, 2, 2), at(2, 0, 2), at(2, 2, 2)] }, 10) !== 1) throw new Error('square of 2s should have exactly one joined solution');
if (count({ n: 7, islands: [at(0, 0, 1), at(0, 2, 1), at(4, 0, 1), at(4, 2, 1)] }, 10) !== 0) throw new Error('two separate pairs should have no joined solution');

const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log(DAYS, 'days ok; distinct', seen.size, 'worst ms', worst, 'total ms', genMs, 'islands min/avg/max', Math.min(...sizes), avg(sizes), Math.max(...sizes), 'double bridges avg', avg(doubles), 'cut-off steps avg/max', avg(cuts), Math.max(...cuts));
console.log('unique by exhaustive search on', checked, 'days');
console.log('day today', dayNumber(), 'day at epoch', dayNumber(EPOCH), 'before epoch', dayNumber(EPOCH - 1));
const p = generate(1);
for (let r = 0; r < p.n; r++) console.log(Array.from({ length: p.n }, (_, c) => { const i = p.islands.find(s => s.r === r && s.c === c); return i ? i.need : '.'; }).join(' '));
