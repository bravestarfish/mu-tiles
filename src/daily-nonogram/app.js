import { SIZE, EPOCH, dayNumber, msToNext, generate, cluesOf } from './puzzle.js';

const $ = (id) => document.getElementById(id);
const n = SIZE;
const DAY_MS = 86400000;
const PREFIX = 'daily-nonogram-';
// Where the published tile lives, so a shared result leads somewhere.
const LINK = 'https://appmosphe.re/@sherif.mu.social/3n335aqyv222r';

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
let history = [];   // one entry per stroke, key press or restart
let stroke = null;  // the drag in progress
let cur = 0;        // the one square that is a tab stop

function el (tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// The board is built once; each day only changes the numbers.
const board = $('board');
board.style.setProperty('--n', n);
const cellEls = [];
const rowClueEls = [];
const colClueEls = [];
{
  const head = el('div', 'line');
  head.setAttribute('role', 'row');
  const corner = el('div');
  corner.setAttribute('role', 'presentation');
  head.append(corner);
  for (let c = 0; c < n; c++) {
    const clue = el('div', 'clue col');
    clue.setAttribute('role', 'columnheader');
    colClueEls.push(clue);
    head.append(clue);
  }
  board.append(head);
  for (let r = 0; r < n; r++) {
    const line = el('div', 'line');
    line.setAttribute('role', 'row');
    const clue = el('div', 'clue row');
    clue.setAttribute('role', 'rowheader');
    rowClueEls.push(clue);
    line.append(clue);
    for (let c = 0; c < n; c++) {
      const b = el('button', 'cell');
      b.type = 'button';
      b.setAttribute('role', 'gridcell');
      b.dataset.i = r * n + c;
      b.tabIndex = -1;
      cellEls.push(b);
      line.append(b);
    }
    board.append(line);
  }
}

const NAMES = ['blank', 'filled', 'marked empty'];
function paint (i) {
  const b = cellEls[i];
  b.dataset.v = state.cells[i];
  b.setAttribute('aria-label', 'Row ' + (Math.floor(i / n) + 1) + ', column ' + (i % n + 1) + ', ' + NAMES[state.cells[i]]);
}

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function check () {
  const now = cluesOf(state.cells.map(v => v === 1 ? 1 : 0), n);
  let all = true;
  for (let i = 0; i < n; i++) {
    const rowOk = same(now.rows[i], puzzle.clues.rows[i]);
    const colOk = same(now.cols[i], puzzle.clues.cols[i]);
    rowClueEls[i].classList.toggle('ok', rowOk);
    colClueEls[i].classList.toggle('ok', colOk);
    rowClueEls[i].setAttribute('aria-label', 'Row ' + (i + 1) + ': ' + puzzle.clues.rows[i].join(', ') + (rowOk ? ', matched' : ''));
    colClueEls[i].setAttribute('aria-label', 'Column ' + (i + 1) + ': ' + puzzle.clues.cols[i].join(', ') + (colOk ? ', matched' : ''));
    if (!rowOk || !colOk) all = false;
  }
  return all;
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
const shareText = () => 'Daily Nonogram No. ' + day + ' solved in ' + clock(solveTime()) + '. Can you beat it?\n' + LINK;

function tickNext () {
  const m = Math.ceil(msToNext() / 60000);
  $('next').textContent = 'Next puzzle in ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min.';
}

function render () {
  board.classList.toggle('solved', state.done);
  $('tools').hidden = state.done;
  $('result').hidden = !state.done;
  $('share-text').hidden = true;
  $('copy').textContent = 'Copy result';
  $('undo').disabled = state.done || !history.length;
  if (state.done) {
    $('result-text').textContent = 'Solved in ' + clock(solveTime());
    tickNext();
  } else {
    $('timer').textContent = clock(elapsed());
    $('next').textContent = '';
  }
}

function finish () {
  state.elapsed = elapsed();
  state.startedAt = null;
  state.done = true;
  if (!state.first) state.first = state.elapsed;
  history = [];
}

// Writes v to the given squares as part of one undoable entry. An entry with
// `from` set only touches squares still in that state, so a stroke never
// paints over what was put there on purpose.
function apply (indices, v, entry) {
  if (state.done) return;
  let changed = false;
  for (const i of indices) {
    if (state.cells[i] === v) continue;
    if (entry.from !== undefined && state.cells[i] !== entry.from) continue;
    entry.cells.push([i, state.cells[i]]);
    state.cells[i] = v;
    paint(i);
    changed = true;
  }
  if (!changed) return;
  if (!entry.kept) { entry.kept = true; history.push(entry); }
  if (!state.startedAt) state.startedAt = Date.now();
  if (check()) finish();
  persist();
  render();
}

function undo () {
  const entry = history.pop();
  if (!entry) return;
  for (let k = entry.cells.length - 1; k >= 0; k--) {
    const [i, prev] = entry.cells[k];
    state.cells[i] = prev;
    paint(i);
  }
  if (entry.elapsed !== undefined) {   // undoing "Start again"
    state.elapsed = entry.elapsed;
    state.startedAt = null;
    state.done = false;
  }
  if (check()) finish();
  persist();
  render();
}

function restart () {
  const entry = { cells: [], elapsed: elapsed(), kept: true };
  state.cells.forEach((v, i) => { if (v) entry.cells.push([i, v]); });
  if (!entry.cells.length) return;
  state.cells.fill(0);
  state.elapsed = 0;
  state.startedAt = null;
  state.done = false;
  history.push(entry);
  cellEls.forEach((_, i) => paint(i));
  check();
  persist();
  render();
}

function focusCell (i, opts) {
  cellEls[cur].tabIndex = -1;
  cur = i;
  cellEls[i].tabIndex = 0;
  cellEls[i].focus(opts);
}

function load (d) {
  day = d;
  puzzle = generate(d);
  store.prune(d);
  const saved = store.load(d) || {};
  const cells = Array.isArray(saved.cells) && saved.cells.length === n * n && saved.cells.every(v => v === 0 || v === 1 || v === 2)
    ? saved.cells : new Array(n * n).fill(0);
  state = {
    cells,
    elapsed: Number(saved.elapsed) || 0,
    done: !!saved.done,
    first: Number(saved.first) || 0,
    mode: state ? state.mode : 1,
    startedAt: null,
    paused: false,
  };
  history = [];
  stroke = null;

  // The puzzle's day runs on UTC; say so when that is not the viewer's date.
  const date = new Date(EPOCH + (d - 1) * DAY_MS);
  const short = { day: 'numeric', month: 'long' };
  const utc = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...short }).format(date);
  const local = new Intl.DateTimeFormat('en-GB', short).format(new Date());
  $('number').textContent = 'No. ' + d + ' ·';
  $('date').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', ...short }).format(date) + (utc === local ? '' : ' (UTC)');

  for (let i = 0; i < n; i++) {
    rowClueEls[i].replaceChildren(...puzzle.clues.rows[i].map(k => el('span', '', k)));
    colClueEls[i].replaceChildren(...puzzle.clues.cols[i].map(k => el('span', '', k)));
  }
  cellEls.forEach((_, i) => paint(i));
  cellEls[cur].tabIndex = 0;
  $('new-day').hidden = true;
  if (check() && !state.done) finish();
  render();
}

// Painting: the first square pressed decides what the whole stroke writes,
// and the stroke stays in the row or column it first moves along.
function squareAt (x, y) {
  const a = cellEls[0].getBoundingClientRect();
  const z = cellEls[n * n - 1].getBoundingClientRect();
  const clamp = (v) => Math.min(n - 1, Math.max(0, v));
  return {
    r: clamp(Math.floor((y - a.top) / ((z.bottom - a.top) / n))),
    c: clamp(Math.floor((x - a.left) / ((z.right - a.left) / n))),
  };
}
board.addEventListener('pointerdown', (ev) => {
  const t = ev.target instanceof Element ? ev.target.closest('.cell') : null;
  if (!t || state.done || (ev.button !== 0 && ev.button !== 2)) return;
  ev.preventDefault();
  const i = Number(t.dataset.i);
  const tool = ev.button === 2 ? 2 : state.mode;
  const from = state.cells[i];
  stroke = {
    id: ev.pointerId, r: Math.floor(i / n), c: i % n, x: ev.clientX, y: ev.clientY, axis: null,
    to: from === tool ? 0 : tool,
    entry: { cells: [], from },
  };
  // Keep receiving the drag when it leaves the board or the tile's frame.
  try { t.setPointerCapture(ev.pointerId); } catch { /* not a live pointer */ }
  apply([i], stroke.to, stroke.entry);
  focusCell(i, { preventScroll: true });
});
window.addEventListener('pointermove', (ev) => {
  if (!stroke || ev.pointerId !== stroke.id) return;
  const { r, c } = squareAt(ev.clientX, ev.clientY);
  if (!stroke.axis) {
    if (r === stroke.r && c === stroke.c) return;
    if (r === stroke.r) stroke.axis = 'row';
    else if (c === stroke.c) stroke.axis = 'col';
    else stroke.axis = Math.abs(ev.clientX - stroke.x) >= Math.abs(ev.clientY - stroke.y) ? 'row' : 'col';
  }
  const along = stroke.axis === 'row';
  const a = along ? stroke.c : stroke.r;
  const b = along ? c : r;
  const run = [];
  for (let k = Math.min(a, b); k <= Math.max(a, b); k++) run.push(along ? stroke.r * n + k : k * n + stroke.c);
  apply(run, stroke.to, stroke.entry);
});
const endStroke = (ev) => { if (stroke && ev.pointerId === stroke.id) stroke = null; };
window.addEventListener('pointerup', endStroke);
window.addEventListener('pointercancel', endStroke);
board.addEventListener('contextmenu', (ev) => ev.preventDefault());

board.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target instanceof Element ? ev.target.closest('.cell') : null;
  if (!t) return;
  const i = Number(t.dataset.i);
  const r = Math.floor(i / n), c = i % n;
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (moves[ev.key]) {
    ev.preventDefault();
    const nr = Math.min(n - 1, Math.max(0, r + moves[ev.key][0]));
    const nc = Math.min(n - 1, Math.max(0, c + moves[ev.key][1]));
    focusCell(nr * n + nc);
  } else if (ev.key === ' ' || ev.key === 'Enter') {
    ev.preventDefault();
    apply([i], state.cells[i] === 1 ? 0 : 1, { cells: [] });
  } else if (ev.key === 'x' || ev.key === 'X') {
    ev.preventDefault();
    apply([i], state.cells[i] === 2 ? 0 : 2, { cells: [] });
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
  $('mode-fill').setAttribute('aria-pressed', String(m === 1));
  $('mode-cross').setAttribute('aria-pressed', String(m === 2));
}
$('mode-fill').addEventListener('click', () => setMode(1));
$('mode-cross').addEventListener('click', () => setMode(2));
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
