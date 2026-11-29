import { generate, layout, evaluate, logicSolve, dayNumber, EPOCH, SIZE, MIN_AHEAD, MAX_AHEAD } from '../src/daily-lights/puzzle.js';

// Every way of lighting the whole board with no lamp shining on another and
// every numbered wall satisfied, counted by exhaustive search (stops at `limit`).
// Once every square is lit no further lamp fits, so each branch ends there.
function count (p, limit = 2) {
  const total = p.n * p.n;
  const { sees, beside } = layout(p.walls, p.n);
  const s = new Uint8Array(total);    // 0 undecided, 1 lamp, 2 no lamp
  const lit = new Uint8Array(total);  // how many lamps light the square
  let found = 0;
  const wallsOk = (final) => {
    for (let w = 0; w < total; w++) {
      if (!p.walls[w] || p.clues[w] < 0) continue;
      let lamps = 0, open = 0;
      for (const j of beside[w]) { if (s[j] === 1) lamps++; else if (s[j] === 0 && !lit[j]) open++; }
      if (lamps > p.clues[w] || (final ? lamps !== p.clues[w] : lamps + open < p.clues[w])) return false;
    }
    return true;
  };
  const rec = () => {
    if (found >= limit || !wallsOk(false)) return;
    // The dark square with the fewest places left to light it from.
    let best = -1, bestSpots = null;
    for (let i = 0; i < total; i++) {
      if (p.walls[i] || lit[i]) continue;
      const spots = sees[i].filter(j => s[j] === 0 && !lit[j]);
      if (!spots.length) return;
      if (!bestSpots || spots.length < bestSpots.length) { best = i; bestSpots = spots; }
    }
    if (best < 0) { if (wallsOk(true)) found++; return; }
    const barred = [];
    for (const j of bestSpots) {
      s[j] = 1;
      for (const k of sees[j]) lit[k]++;
      rec();
      for (const k of sees[j]) lit[k]--;
      s[j] = 2;          // later branches must light `best` from somewhere else
      barred.push(j);
    }
    for (const j of barred) s[j] = 0;
  };
  rec();
  return found;
}

let worst = 0;
const seen = new Set(), numbers = [], ahead = [], lampCount = [];
const t0 = Date.now();
const DAYS = 1500;
for (let day = 1; day <= DAYS; day++) {
  const t = Date.now();
  const p = generate(day);
  worst = Math.max(worst, Date.now() - t);
  const total = p.n * p.n;
  if (p.n !== SIZE || p.walls.length !== total || p.clues.length !== total) throw new Error('shape day ' + day);
  const open = p.walls.filter(w => !w).length;
  for (let i = 0; i < total; i++) {
    if (!p.walls[i] && (p.clues[i] !== -1 || ![0, 1].includes(p.solution[i]))) throw new Error('open square day ' + day);
    if (p.walls[i] && (p.solution[i] !== 0 || p.clues[i] < -1 || p.clues[i] > 4)) throw new Error('wall day ' + day);
  }
  // The stored solution really is one.
  if (!evaluate(p, p.solution).solved) throw new Error('solution does not solve day ' + day);
  // The difficulty rule, measured again from scratch.
  const stats = {};
  const again = logicSolve(p, undefined, stats);
  if (!again || again.join('') !== p.solution.join('')) throw new Error('solver day ' + day);
  if (stats.ahead < MIN_AHEAD || stats.ahead > MAX_AHEAD || stats.counted > open / 2) throw new Error('difficulty day ' + day + ' ' + JSON.stringify(stats));
  // The same day always gives the same puzzle.
  const twice = generate(day);
  if (twice.walls.join() !== p.walls.join() || twice.clues.join() !== p.clues.join()) throw new Error('not repeatable day ' + day);
  seen.add(p.walls.join() + p.clues.join());
  numbers.push(p.clues.filter(c => c >= 0).length);
  ahead.push(stats.ahead);
  lampCount.push(p.solution.reduce((a, b) => a + b, 0));
}
const genMs = Date.now() - t0;

// Exhaustive uniqueness on every tenth day.
let checked = 0;
for (let day = 1; day <= DAYS; day += 10) {
  const k = count(generate(day));
  if (k !== 1) throw new Error('not unique day ' + day + ': ' + k);
  checked++;
}
// The counter itself, on boards small enough to check by hand. An open 2 by 2
// board is lit by two lamps on either diagonal: two solutions. A wall marked 2
// in one corner forces the lamps onto the other diagonal: one. A 0 there
// bars both of its neighbours, and nothing else can light the board: none.
const small = (walls, clues) => ({ n: 2, walls, clues });
if (count(small([false, false, false, false], [-1, -1, -1, -1]), 10) !== 2) throw new Error('open 2 by 2 should have two solutions');
if (count(small([true, false, false, false], [2, -1, -1, -1]), 10) !== 1) throw new Error('2 in the corner should have one solution');
if (count(small([true, false, false, false], [0, -1, -1, -1]), 10) !== 1) throw new Error('0 in the corner leaves one lamp, in the far corner');
if (count(small([true, false, false, false], [1, -1, -1, -1]), 10) !== 0) throw new Error('1 in the corner should have no solution');

const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log(DAYS, 'days ok; distinct', seen.size, 'worst ms', worst, 'total ms', genMs, 'numbered walls min/avg/max', Math.min(...numbers), avg(numbers), Math.max(...numbers), 'lamps avg', avg(lampCount), 'looks ahead avg', avg(ahead));
console.log('unique by exhaustive search on', checked, 'days');
console.log('day today', dayNumber(), 'day at epoch', dayNumber(EPOCH), 'before epoch', dayNumber(EPOCH - 1));
const p = generate(1);
for (let r = 0; r < p.n; r++) console.log(Array.from({ length: p.n }, (_, c) => { const i = r * p.n + c; return p.walls[i] ? (p.clues[i] >= 0 ? p.clues[i] : '#') : '.'; }).join(' '));
