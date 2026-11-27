import { generate, cluesOf, dayNumber, EPOCH, SIZE } from '../src/daily-nonogram/puzzle.js';
let worst = 0, fills = [];
const seen = new Set();
const t0 = Date.now();
for (let day = 1; day <= 1500; day++) {
  const s = Date.now();
  const p = generate(day);
  worst = Math.max(worst, Date.now() - s);
  const c = cluesOf(p.solution);
  if (JSON.stringify(c) !== JSON.stringify(p.clues)) throw new Error('clue mismatch day ' + day);
  seen.add(p.solution.join(''));
  fills.push(p.solution.reduce((a, b) => a + b, 0));
}
// brute-force uniqueness on a sample: count grids matching clues via row layouts
function count (p) {
  const n = SIZE; let total = 0;
  const rowsOpts = p.clues.rows.map(cl => { const o = []; for (let m = 0; m < 1 << n; m++) { const line = [...Array(n)].map((_, i) => m >> i & 1); const r = []; let run = 0; for (const v of line) { if (v) run++; else if (run) { r.push(run); run = 0; } } if (run) r.push(run); if (r.join() === cl.join()) o.push(line); } return o; });
  const rec = (r, g) => { if (r === n) { if (JSON.stringify(cluesOf(g.flat()).cols) === JSON.stringify(p.clues.cols)) total++; return; } for (const o of rowsOpts[r]) rec(r + 1, [...g, o]); };
  rec(0, []); return total;
}
for (const d of [1, 2, 3, 50, 400]) { const k = count(generate(d)); if (k !== 1) throw new Error('not unique day ' + d + ': ' + k); }
console.log('1500 days ok; distinct', seen.size, 'worst ms', worst, 'total ms', Date.now() - t0, 'fill min/max', Math.min(...fills), Math.max(...fills));
console.log('day today', dayNumber(), 'day at epoch', dayNumber(EPOCH), 'before epoch', dayNumber(EPOCH - 1));
const p = generate(1); for (let r = 0; r < 7; r++) console.log(p.solution.slice(r * 7, r * 7 + 7).map(v => v ? '#' : '.').join(''), p.clues.rows[r].join(' '));
console.log(p.clues.cols.map(c => c.join(' ')).join(' | '));
