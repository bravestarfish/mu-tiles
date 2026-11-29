import { SIZE, EPOCH, dayNumber, msToNext, generate, evaluate } from './puzzle.js';

const $ = (id) => document.getElementById(id);
const n = SIZE;
const DAY_MS = 86400000;
const PREFIX = 'daily-lights-';
// Where the published tile lives, so a shared result leads somewhere.
const LINK = 'https://appmosphe.re/@bravefish.mu.social/3n3h6psr26s2i';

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
let map = null;        // what each square lights, and what sits beside each wall
let state = null;      // cells: 0 blank, 1 lamp, 2 marked empty (walls stay 0)
let history = [];      // one entry per change or restart
let cur = -1;          // the one square that is a tab stop
let els = [];

const board = $('board');
board.style.setProperty('--n', n);

function el (tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const where = (i) => 'Row ' + (Math.floor(i / n) + 1) + ', column ' + (i % n + 1);

// The board is drawn afresh for each day's walls.
function build () {
  els = [];
  const lines = [];
  for (let r = 0; r < n; r++) {
    const line = el('div', 'line');
    line.setAttribute('role', 'row');
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      let e;
      if (puzzle.walls[i]) {
        e = el('div', 'wall', puzzle.clues[i] >= 0 ? puzzle.clues[i] : '');
      } else {
        e = el('button', 'cell');
        e.type = 'button';
        e.tabIndex = -1;
        e.dataset.i = i;
      }
      e.setAttribute('role', 'gridcell');
      els.push(e);
      line.append(e);
    }
    lines.push(line);
  }
  board.replaceChildren(...lines);
  cur = puzzle.walls.indexOf(false);
  els[cur].tabIndex = 0;
}

function elapsed () {
  return state.elapsed + (state.startedAt ? Date.now() - state.startedAt : 0);
}

function clock (ms) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function persist () {
  store.save(day, { cells: state.cells, elapsed: elapsed(), done: state.done, first: state.first });
}

// The time that counts is the first solve of the day, however often the
// puzzle is played again afterwards.
const solveTime = () => state.first || state.elapsed;
const shareText = () => 'Daily Lights No. ' + day + ' solved in ' + clock(solveTime()) + '. Can you beat it?' + (LINK ? '\n' + LINK : '');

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

// Brings everything on screen in line with the lamps as they stand, and ends
// the game when they solve the puzzle.
function refresh () {
  const now = evaluate(puzzle, state.cells.map(v => (v === 1 ? 1 : 0)), map);
  if (now.solved && !state.done) finish();
  for (let i = 0; i < n * n; i++) {
    const e = els[i];
    if (puzzle.walls[i]) {
      const want = puzzle.clues[i];
      if (want < 0) { e.setAttribute('aria-label', where(i) + ': block'); continue; }
      const s = now.around[i] === want ? 'ok' : now.around[i] > want ? 'over' : 'under';
      e.dataset.s = s;
      e.setAttribute('aria-label', where(i) + ': block needing ' + want + (want === 1 ? ' lamp' : ' lamps') + ' beside it, has ' + now.around[i]);
      continue;
    }
    const v = state.cells[i];
    e.dataset.v = v;
    e.dataset.lit = Math.min(2, now.lit[i]);
    if (now.clash[i]) e.dataset.clash = ''; else delete e.dataset.clash;
    e.setAttribute('aria-label', where(i) + ': ' +
      (v === 1 ? (now.clash[i] ? 'lamp, shining on another lamp' : 'lamp') : (v === 2 ? 'marked empty, ' : '') + (now.lit[i] ? 'lit' : 'dark')));
  }
  board.classList.toggle('solved', state.done);
  $('tools').hidden = state.done;
  $('result').hidden = !state.done;
  $('share-text').hidden = true;
  $('copy').textContent = 'Copy result';
  $('undo').disabled = state.done || !history.length;
  $('hint').textContent = state.done ? ''
    : !now.noClash ? 'Two lamps are shining on each other.'
      : now.allLit && !now.counted ? 'Every square is lit, but a numbered block has the wrong count.' : '';
  if (state.done) {
    $('result-text').textContent = 'Solved in ' + clock(solveTime());
    tickNext();
  } else {
    $('timer').textContent = clock(elapsed());
    $('next').textContent = '';
  }
  persist();
}

function set (i, v) {
  if (state.done || puzzle.walls[i] || state.cells[i] === v) return;
  history.push({ i, prev: state.cells[i] });
  state.cells[i] = v;
  if (!state.startedAt) state.startedAt = Date.now();
  refresh();
}
// Using a tool on a square that already shows it takes it away again.
const toggle = (i, tool) => set(i, state.cells[i] === tool ? 0 : tool);

function undo () {
  const entry = history.pop();
  if (!entry) return;
  if (entry.all) {   // undoing "Start again"
    state.cells = entry.all;
    state.elapsed = entry.elapsed;
    state.startedAt = null;
    state.done = false;
  } else {
    state.cells[entry.i] = entry.prev;
  }
  refresh();
}

function restart () {
  if (!state.cells.some(v => v)) return;
  history.push({ all: state.cells.slice(), elapsed: elapsed() });
  state.cells = state.cells.map(() => 0);
  state.elapsed = 0;
  state.startedAt = null;
  state.done = false;
  refresh();
}

function focusCell (i) {
  els[cur].tabIndex = -1;
  cur = i;
  els[i].tabIndex = 0;
  els[i].focus();
}

function load (d) {
  day = d;
  puzzle = generate(d);
  map = { sees: puzzle.sees, beside: puzzle.beside };
  store.prune(d);
  const saved = store.load(d) || {};
  const ok = Array.isArray(saved.cells) && saved.cells.length === n * n &&
    saved.cells.every((v, i) => v === 0 || (!puzzle.walls[i] && (v === 1 || v === 2)));
  state = {
    cells: ok ? saved.cells : new Array(n * n).fill(0),
    elapsed: Number(saved.elapsed) || 0,
    done: !!saved.done,
    first: Number(saved.first) || 0,
    mode: state ? state.mode : 1,
    startedAt: null,
    paused: false,
  };
  history = [];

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

const cellOf = (ev) => {
  const t = ev.target instanceof Element ? ev.target.closest('.cell') : null;
  return t ? Number(t.dataset.i) : -1;
};
// A click also covers Space and Enter on a focused square.
board.addEventListener('click', (ev) => {
  const i = cellOf(ev);
  if (i < 0) return;
  els[cur].tabIndex = -1;
  cur = i;
  els[i].tabIndex = 0;
  toggle(i, state.mode);
});
board.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  const i = cellOf(ev);
  if (i >= 0) toggle(i, 2);
});
board.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const i = cellOf(ev);
  if (i < 0) return;
  const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key];
  if (move) {
    ev.preventDefault();
    // Step over walls to the next open square that way, if there is one.
    for (let r = Math.floor(i / n) + move[0], c = i % n + move[1]; r >= 0 && c >= 0 && r < n && c < n; r += move[0], c += move[1]) {
      if (!puzzle.walls[r * n + c]) { focusCell(r * n + c); break; }
    }
  } else if (ev.key === 'x' || ev.key === 'X') {
    ev.preventDefault();
    toggle(i, 2);
  }
});
document.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && (ev.key === 'z' || ev.key === 'Z')) {
    ev.preventDefault();
    undo();
  }
});

function setMode (m) {
  state.mode = m;
  $('mode-lamp').setAttribute('aria-pressed', String(m === 1));
  $('mode-mark').setAttribute('aria-pressed', String(m === 2));
}
$('mode-lamp').addEventListener('click', () => setMode(1));
$('mode-mark').addEventListener('click', () => setMode(2));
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
    if (state.done || !state.cells.some(v => v)) { load(today); return; }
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
