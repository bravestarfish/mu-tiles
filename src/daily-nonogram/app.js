import { SIZE, dayNumber, msToNext, generate, cluesOf } from './puzzle.js';

const $ = (id) => document.getElementById(id);
const n = SIZE;
const day = dayNumber();
const puzzle = generate(day);
const KEY = 'daily-nonogram-' + day;

// Hosts may wipe a tile's storage when it closes, so saved progress is a
// convenience and never something the tile depends on.
const store = {
  load () { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  save (v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* no storage here */ } },
};

const saved = store.load();
const state = {
  cells: saved && Array.isArray(saved.cells) && saved.cells.length === n * n ? saved.cells : new Array(n * n).fill(0),
  elapsed: (saved && saved.elapsed) || 0,
  done: !!(saved && saved.done),
  mode: 1,
  startedAt: null,
};

$('number').textContent = 'No. ' + day + ' ·';
$('date').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

const board = $('board');
board.style.setProperty('--n', n);
const cellEls = [];
const rowClueEls = [];
const colClueEls = [];

function el (tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

board.append(el('div'));
for (let c = 0; c < n; c++) {
  const clue = el('div', 'clue col');
  puzzle.clues.cols[c].forEach(k => clue.append(el('span', '', k)));
  clue.setAttribute('aria-label', 'Column ' + (c + 1) + ': ' + puzzle.clues.cols[c].join(', '));
  colClueEls.push(clue);
  board.append(clue);
}
for (let r = 0; r < n; r++) {
  const clue = el('div', 'clue row');
  puzzle.clues.rows[r].forEach(k => clue.append(el('span', '', k)));
  clue.setAttribute('aria-label', 'Row ' + (r + 1) + ': ' + puzzle.clues.rows[r].join(', '));
  rowClueEls.push(clue);
  board.append(clue);
  for (let c = 0; c < n; c++) {
    const b = el('button', 'cell');
    b.type = 'button';
    b.dataset.i = r * n + c;
    b.tabIndex = r === 0 && c === 0 ? 0 : -1;
    cellEls.push(b);
    board.append(b);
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
  store.save({ cells: state.cells, elapsed: elapsed(), done: state.done });
}

function set (i, v) {
  if (state.done || state.cells[i] === v) return;
  if (!state.startedAt) state.startedAt = Date.now();
  state.cells[i] = v;
  paint(i);
  if (check()) finish();
  persist();
}

function finish () {
  state.elapsed = elapsed();
  state.startedAt = null;
  state.done = true;
  showResult();
}

function showResult () {
  board.classList.add('solved');
  $('timer').textContent = clock(state.elapsed);
  $('result-text').textContent = 'Daily Nonogram No. ' + day + ' solved in ' + clock(state.elapsed) + '.';
  $('result').hidden = false;
  tickNext();
}

function tickNext () {
  const m = Math.ceil(msToNext() / 60000);
  $('next').textContent = 'Next puzzle in ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min.';
}

// Painting: the first square pressed decides what the whole stroke writes.
let stroke = null;
const indexAt = (x, y) => {
  const t = document.elementFromPoint(x, y);
  return t && t.classList.contains('cell') ? Number(t.dataset.i) : -1;
};
board.addEventListener('pointerdown', (ev) => {
  const i = indexAt(ev.clientX, ev.clientY);
  if (i < 0 || state.done) return;
  ev.preventDefault();
  const tool = ev.button === 2 ? 2 : state.mode;
  stroke = state.cells[i] === tool ? 0 : tool;
  set(i, stroke);
  cellEls[i].focus({ preventScroll: true });
});
board.addEventListener('pointermove', (ev) => {
  if (stroke === null) return;
  const i = indexAt(ev.clientX, ev.clientY);
  if (i >= 0) set(i, stroke);
});
const endStroke = () => { stroke = null; };
window.addEventListener('pointerup', endStroke);
window.addEventListener('pointercancel', endStroke);
board.addEventListener('contextmenu', (ev) => ev.preventDefault());

board.addEventListener('keydown', (ev) => {
  const i = Number(ev.target.dataset && ev.target.dataset.i);
  if (!Number.isInteger(i)) return;
  const r = Math.floor(i / n), c = i % n;
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (moves[ev.key]) {
    ev.preventDefault();
    const nr = Math.min(n - 1, Math.max(0, r + moves[ev.key][0]));
    const nc = Math.min(n - 1, Math.max(0, c + moves[ev.key][1]));
    cellEls[i].tabIndex = -1;
    const next = cellEls[nr * n + nc];
    next.tabIndex = 0;
    next.focus();
  } else if (ev.key === ' ' || ev.key === 'Enter') {
    ev.preventDefault();
    set(i, state.cells[i] === 1 ? 0 : 1);
  } else if (ev.key === 'x' || ev.key === 'X') {
    ev.preventDefault();
    set(i, state.cells[i] === 2 ? 0 : 2);
  }
});

function setMode (m) {
  state.mode = m;
  $('mode-fill').setAttribute('aria-pressed', String(m === 1));
  $('mode-cross').setAttribute('aria-pressed', String(m === 2));
}
$('mode-fill').addEventListener('click', () => setMode(1));
$('mode-cross').addEventListener('click', () => setMode(2));

$('reset').addEventListener('click', () => {
  state.cells.fill(0);
  state.elapsed = 0;
  state.startedAt = null;
  state.done = false;
  board.classList.remove('solved');
  $('result').hidden = true;
  $('timer').textContent = '0:00';
  cellEls.forEach((_, i) => paint(i));
  check();
  persist();
});

$('copy').addEventListener('click', async () => {
  const text = $('result-text').textContent;
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'Copied';
  } catch {
    // No clipboard in this context: select the text so it can be copied by hand.
    const range = document.createRange();
    range.selectNodeContents($('result-text'));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    $('copy').textContent = 'Text selected';
  }
});

cellEls.forEach((_, i) => paint(i));
check();
if (state.done) showResult();
else $('timer').textContent = clock(state.elapsed);

setInterval(() => {
  if (state.done) tickNext();
  else if (state.startedAt) $('timer').textContent = clock(elapsed());
}, 1000);
