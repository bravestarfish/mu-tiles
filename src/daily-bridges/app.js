import { SIZE, EPOCH, dayNumber, msToNext, generate, evaluate } from './puzzle.js';

const $ = (id) => document.getElementById(id);
const n = SIZE;
const U = 10;               // one square of the board, in drawing units
const PAD = 2;              // water around the outermost squares
const DAY_MS = 86400000;
const PREFIX = 'daily-bridges-';
// Where the published tile lives, so a shared result leads somewhere.
const LINK = 'https://appmosphe.re/@bravefish.mu.social/3n3h5obybok2n';

// Hosts may wipe a tile's storage when it closes, so saved progress is a
// convenience and never something the tile depends on.
const store = {
  load (day) { try { return JSON.parse(localStorage.getItem(PREFIX + day)); } catch { return null; } },
  save (day, v) { try { localStorage.setItem(PREFIX + day, JSON.stringify(v)); } catch { /* no storage here */ } },
  // Earlier days are never shown again, so their progress is dropped.
  prune (day) {
    try {
      for (let k = localStorage.length - 1; k >= 0; k--) {
        const key = localStorage.key(k);
        if (key && key.startsWith(PREFIX) && key !== PREFIX + day) localStorage.removeItem(key);
      }
    } catch { /* no storage here */ }
  },
};

let day = 0;
let puzzle = null;
let state = null;
let history = [];      // one entry per bridge change or restart
let press = null;      // the touch or click in progress
let cur = 0;           // the one island that is a tab stop
let note = '';         // a passing remark, shown until the next move
let islandEls = [];
let bridgeEls = [];
let islandAt = new Map();   // square -> island
let edgesAt = new Map();    // square -> the edges that pass over it

const board = $('board');
board.setAttribute('viewBox', [-PAD, -PAD, n * U + 2 * PAD, n * U + 2 * PAD].join(' '));

function svg (tag, attrs, cls) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (cls) e.setAttribute('class', cls);
  return e;
}
const mid = (v) => v * U + U / 2;

// The board is drawn afresh for each day's islands.
function build () {
  islandAt = new Map(puzzle.islands.map((s, i) => [s.r * n + s.c, i]));
  edgesAt = new Map();
  puzzle.edges.forEach((e, k) => e.cells.forEach(cell => edgesAt.set(cell, [...(edgesAt.get(cell) || []), k])));

  const water = svg('g', { 'aria-hidden': 'true' });
  for (let cell = 0; cell < n * n; cell++) {
    if (!islandAt.has(cell)) water.append(svg('circle', { cx: mid(cell % n), cy: mid(Math.floor(cell / n)), r: 0.4 }, 'dot'));
  }

  const spans = svg('g', { 'aria-hidden': 'true' });
  bridgeEls = puzzle.edges.map((e) => {
    const a = puzzle.islands[e.a], b = puzzle.islands[e.b];
    const g = svg('g', {}, 'bridge');
    for (const [off, cls] of [[0, 'one'], [-1.3, 'two'], [1.3, 'two']]) {
      const dx = e.horiz ? 0 : off, dy = e.horiz ? off : 0;
      g.append(svg('line', { x1: mid(a.c) + dx, y1: mid(a.r) + dy, x2: mid(b.c) + dx, y2: mid(b.r) + dy }, cls));
    }
    spans.append(g);
    return g;
  });

  const land = svg('g');
  islandEls = puzzle.islands.map((s, i) => {
    const g = svg('g', { role: 'button', tabindex: '-1', 'data-i': i }, 'island');
    g.append(svg('circle', { cx: mid(s.c), cy: mid(s.r), r: 4.7 }, 'ring'));
    g.append(svg('circle', { cx: mid(s.c), cy: mid(s.r), r: 3.7 }, 'disc'));
    const t = svg('text', { x: mid(s.c), y: mid(s.r), 'aria-hidden': 'true' });
    t.textContent = s.need;
    g.append(t);
    land.append(g);
    return g;
  });
  board.replaceChildren(water, spans, land);
  cur = 0;
  islandEls[0].setAttribute('tabindex', '0');
}

function elapsed () {
  return state.elapsed + (state.startedAt ? Date.now() - state.startedAt : 0);
}

function clock (ms) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function persist () {
  store.save(day, { b: state.b, elapsed: elapsed(), done: state.done, first: state.first });
}

// The time that counts is the first solve of the day, however often the
// puzzle is played again afterwards.
const solveTime = () => state.first || state.elapsed;
const shareText = () => 'Daily Bridges No. ' + day + ' solved in ' + clock(solveTime()) + '. Can you beat it?' + (LINK ? '\n' + LINK : '');

function tickNext () {
  const m = Math.ceil(msToNext() / 60000);
  $('next').textContent = 'Next puzzle in ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min.';
}

function finish () {
  state.elapsed = elapsed();
  state.startedAt = null;
  state.done = true;
  if (!state.first) state.first = state.elapsed;
  history = [];
}

// Brings everything on screen in line with the bridges as they stand, and
// ends the game when they solve the puzzle.
function refresh () {
  const now = evaluate(puzzle, state.b);
  if (now.solved && !state.done) finish();
  // Islands joined by bridges share a colour, so it shows at a glance how
  // many separate groups are left. A group is named after its first island.
  const group = puzzle.islands.map((_, i) => i);
  const find = (i) => { while (group[i] !== i) i = group[i]; return i; };
  puzzle.edges.forEach((e, k) => {
    if (!state.b[k]) return;
    const a = find(e.a), b = find(e.b);
    if (a !== b) group[Math.max(a, b)] = Math.min(a, b);
  });
  bridgeEls.forEach((g, k) => {
    g.setAttribute('data-v', state.b[k]);
    g.setAttribute('data-g', find(puzzle.edges[k].a) % 8);
  });
  // The frame takes the colour only once everything is one group: set any
  // earlier, it would be inherited by islands that have no bridges yet.
  if (state.done) board.setAttribute('data-g', find(0) % 8); else board.removeAttribute('data-g');
  puzzle.islands.forEach((s, i) => {
    const has = now.have[i];
    if (has) islandEls[i].setAttribute('data-g', find(i) % 8); else islandEls[i].removeAttribute('data-g');
    islandEls[i].setAttribute('data-s', has === s.need ? 'ok' : has > s.need ? 'over' : 'under');
    islandEls[i].setAttribute('aria-label', 'Island in row ' + (s.r + 1) + ', column ' + (s.c + 1) + ': needs ' + s.need + (s.need === 1 ? ' bridge' : ' bridges') + ', has ' + has);
  });
  board.classList.toggle('solved', state.done);
  $('tools').hidden = state.done;
  $('result').hidden = !state.done;
  $('share-text').hidden = true;
  $('copy').textContent = 'Copy result';
  $('undo').disabled = state.done || !history.length;
  $('hint').textContent = state.done ? '' : note || (now.counted && !now.joined ? 'Every number matches, but the islands are not all joined yet.' : '');
  note = '';
  if (state.done) {
    $('result-text').textContent = 'Solved in ' + clock(solveTime());
    tickNext();
  } else {
    $('timer').textContent = clock(elapsed());
    $('next').textContent = '';
  }
  persist();
}

// One step for an edge: no bridge, one, two, and back to none.
function cycle (k) {
  if (state.done || k === undefined || k < 0) return;
  const v = state.b[k];
  if (v === 0) {
    const inWay = puzzle.cross[k].filter(x => state.b[x] > 0);
    if (inWay.length) {
      for (const x of inWay) {
        bridgeEls[x].classList.add('blocked');
        setTimeout(() => bridgeEls[x] && bridgeEls[x].classList.remove('blocked'), 600);
      }
      note = 'Bridges cannot cross. Take the other one away first.';
      refresh();
      return;
    }
  }
  history.push({ k, prev: v });
  state.b[k] = (v + 1) % 3;
  if (!state.startedAt) state.startedAt = Date.now();
  refresh();
}

function undo () {
  const entry = history.pop();
  if (!entry) return;
  if (entry.all) {   // undoing "Start again"
    state.b = entry.all;
    state.elapsed = entry.elapsed;
    state.startedAt = null;
    state.done = false;
  } else {
    state.b[entry.k] = entry.prev;
  }
  refresh();
}

function restart () {
  if (!state.b.some(v => v)) return;
  history.push({ all: state.b.slice(), elapsed: elapsed() });
  state.b = state.b.map(() => 0);
  state.elapsed = 0;
  state.startedAt = null;
  state.done = false;
  refresh();
}

function focusIsland (i, opts) {
  islandEls[cur].setAttribute('tabindex', '-1');
  cur = i;
  islandEls[i].setAttribute('tabindex', '0');
  islandEls[i].focus(opts);
}

// The edge leaving island i in a direction, if an island lies that way.
function edgeFrom (i, dr, dc) {
  const s = puzzle.islands[i];
  return puzzle.touching[i].find((k) => {
    const e = puzzle.edges[k];
    const o = puzzle.islands[e.a === i ? e.b : e.a];
    return Math.sign(o.r - s.r) === dr && Math.sign(o.c - s.c) === dc;
  });
}

// Where an arrow key goes: along a bridge line if there is one, otherwise to
// the nearest island on that side.
function islandToward (i, dr, dc) {
  const k = edgeFrom(i, dr, dc);
  if (k !== undefined) { const e = puzzle.edges[k]; return e.a === i ? e.b : e.a; }
  const s = puzzle.islands[i];
  let best = -1, bestCost = Infinity;
  puzzle.islands.forEach((o, j) => {
    const ahead = dr ? (o.r - s.r) * dr : (o.c - s.c) * dc;
    if (ahead <= 0) return;
    const cost = ahead + 2 * Math.abs(dr ? o.c - s.c : o.r - s.r);
    if (cost < bestCost) { best = j; bestCost = cost; }
  });
  return best;
}

function load (d) {
  day = d;
  puzzle = generate(d);
  store.prune(d);
  const saved = store.load(d) || {};
  const ok = Array.isArray(saved.b) && saved.b.length === puzzle.edges.length &&
    saved.b.every((v, k) => (v === 0 || v === 1 || v === 2) && !(v && puzzle.cross[k].some(x => saved.b[x])));
  state = {
    b: ok ? saved.b : puzzle.edges.map(() => 0),
    elapsed: Number(saved.elapsed) || 0,
    done: !!saved.done,
    first: Number(saved.first) || 0,
    startedAt: null,
    paused: false,
  };
  history = [];
  press = null;

  // The puzzle's day runs on UTC; say so when that is not the viewer's date.
  const date = new Date(EPOCH + (d - 1) * DAY_MS);
  const short = { day: 'numeric', month: 'long' };
  const utc = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...short }).format(date);
  const local = new Intl.DateTimeFormat('en-GB', short).format(new Date());
  $('number').textContent = 'No. ' + d + ' ·';
  $('date').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', ...short }).format(date) + (utc === local ? '' : ' (UTC)');

  build();
  $('new-day').hidden = true;
  refresh();
}

// Pointer: a tap on the water between two islands steps the bridge there; a
// swipe steps the bridge that runs the way the finger moved.
function point (ev) {
  const box = board.getBoundingClientRect();
  const x = (ev.clientX - box.left) / box.width * (n * U + 2 * PAD) - PAD;
  const y = (ev.clientY - box.top) / box.height * (n * U + 2 * PAD) - PAD;
  const clamp = (v) => Math.min(n - 1, Math.max(0, Math.floor(v / U)));
  return { x, y, cell: clamp(y) * n + clamp(x) };
}
board.addEventListener('pointerdown', (ev) => {
  if (state.done || ev.button !== 0) return;
  ev.preventDefault();
  const p = point(ev);
  press = { id: ev.pointerId, ...p, island: islandAt.get(p.cell), used: false };
  // Keep receiving the swipe when it leaves the board or the tile's frame.
  try { board.setPointerCapture(ev.pointerId); } catch { /* not a live pointer */ }
  // Keyboard users carry on from the island last touched, without a focus ring appearing under a finger.
  if (press.island !== undefined) {
    islandEls[cur].setAttribute('tabindex', '-1');
    cur = press.island;
    islandEls[cur].setAttribute('tabindex', '0');
  }
});
window.addEventListener('pointermove', (ev) => {
  if (!press || press.used || ev.pointerId !== press.id) return;
  const p = point(ev);
  const dx = p.x - press.x, dy = p.y - press.y;
  if (Math.hypot(dx, dy) < U * 0.5) return;
  press.used = true;
  const horiz = Math.abs(dx) >= Math.abs(dy);
  if (press.island !== undefined) cycle(edgeFrom(press.island, horiz ? 0 : Math.sign(dy), horiz ? Math.sign(dx) : 0));
  else cycle((edgesAt.get(press.cell) || []).find(k => puzzle.edges[k].horiz === horiz));
});
window.addEventListener('pointerup', (ev) => {
  if (!press || ev.pointerId !== press.id) return;
  const p = press;
  press = null;
  if (p.used || p.island !== undefined) return;
  const here = edgesAt.get(p.cell) || [];
  if (here.length < 2) { cycle(here[0]); return; }
  // Two possible bridges pass over this square. One already built is the one
  // meant; otherwise the tap goes to the line it landed nearer to.
  const built = here.filter(k => state.b[k] > 0);
  if (built.length === 1) { cycle(built[0]); return; }
  const horiz = Math.abs(p.y - mid(Math.floor(p.cell / n))) <= Math.abs(p.x - mid(p.cell % n));
  cycle(here.find(k => puzzle.edges[k].horiz === horiz));
});
window.addEventListener('pointercancel', (ev) => { if (press && ev.pointerId === press.id) press = null; });
board.addEventListener('contextmenu', (ev) => ev.preventDefault());

board.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target instanceof Element ? ev.target.closest('.island') : null;
  const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key];
  if (!t || !move) return;
  ev.preventDefault();
  const i = Number(t.getAttribute('data-i'));
  if (ev.shiftKey) { cycle(edgeFrom(i, move[0], move[1])); return; }
  const to = islandToward(i, move[0], move[1]);
  if (to >= 0) focusIsland(to);
});
document.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && (ev.key === 'z' || ev.key === 'Z')) {
    ev.preventDefault();
    undo();
  }
});

$('undo').addEventListener('click', undo);
$('reset').addEventListener('click', restart);
$('play-new').addEventListener('click', () => load(dayNumber()));

$('copy').addEventListener('click', async () => {
  const text = shareText();
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'Copied';
  } catch {
    // No clipboard in this context: show the text selected so it can be copied by hand.
    const out = $('share-text');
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

function tick () {
  const today = dayNumber();
  if (today !== day) {
    // Past midnight UTC. A board that is finished or untouched moves on by
    // itself; one in progress is left alone, with the new puzzle on offer.
    if (state.done || !state.b.some(v => v)) { load(today); return; }
    $('new-day-text').textContent = 'No. ' + today + ' is ready.';
    $('new-day').hidden = false;
  }
  if (state.done) tickNext();
  else if (state.startedAt) $('timer').textContent = clock(elapsed());
}

// The clock stops while the tile is out of sight.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!state.startedAt) return;
    state.elapsed = elapsed();
    state.startedAt = null;
    state.paused = true;
    persist();
  } else {
    if (state.paused && !state.done) state.startedAt = Date.now();
    state.paused = false;
    tick();
  }
});

load(dayNumber());
setInterval(tick, 1000);
