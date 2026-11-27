import { CITIES, ZONE_FIRST } from './cities.js';
import { sunDay, moonAt, nextElongation } from './astro.js';

const $ = (id) => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const DAY = 86400000;
const KEY = 'sun-and-moon-city';

function svg (tag, attrs = {}, text) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

// The calendar date at a place, as that place's clocks have it.
function dateIn (tz, ms = Date.now()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(ms);
  const get = (t) => Number(p.find(x => x.type === t).value);
  return { y: get('year'), m: get('month'), d: get('day') };
}
const shift = ({ y, m, d }, by) => {
  const t = new Date(Date.UTC(y, m - 1, d + by));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
const sameDate = (a, b) => a.y === b.y && a.m === b.m && a.d === b.d;

function firstCity () {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* no storage here */ }
  if (saved && CITIES.some(c => c.name === saved)) return saved;
  // The device's time zone is the only hint used, and it never leaves the tile.
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* keep the default */ }
  if (zone === 'Europe/Kiev') zone = 'Europe/Kyiv';
  if (ZONE_FIRST[zone]) return ZONE_FIRST[zone];
  const match = CITIES.find(c => c.tz === zone);
  return match ? match.name : 'Brussels';
}

const state = { city: null, date: null };

const select = $('city');
for (const c of CITIES) {
  const o = document.createElement('option');
  o.value = c.name;
  o.textContent = c.name + ', ' + c.country;
  select.append(o);
}

function clockIn (tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return (ms) => ms === null ? 'none' : f.format(Math.round(ms / 60000) * 60000);
}

function duration (ms) {
  const m = Math.round(ms / 60000);
  return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
}

function change (ms) {
  const s = Math.round(Math.abs(ms) / 1000);
  if (s < 5) return 'no change';
  const text = s >= 60 ? Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s';
  return text + (ms > 0 ? ' longer' : ' shorter');
}

function rows (dl, pairs) {
  dl.replaceChildren();
  for (const [k, v] of pairs) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = v;
    dl.append(dt, dd);
  }
}

function drawArc (sun, isToday, clock) {
  const arc = $('arc');
  arc.replaceChildren();
  const x0 = 30, x1 = 290, base = 78, top = 10;
  const up = sun.kind !== 'polar-night';
  // Height of the curve follows the sun's height at noon, so winter days sit low.
  const peak = up ? base - (base - top) * Math.min(1, 0.3 + 0.7 * Math.max(0, sun.noonAltitude) / 75) : base;
  const curve = `M ${x0} ${base} Q ${(x0 + x1) / 2} ${2 * peak - base} ${x1} ${base}`;
  if (up) arc.append(svg('path', { d: curve + ' Z', class: 'sky' }));
  arc.append(svg('line', { x1: 8, y1: base, x2: 312, y2: base, class: 'ground', 'stroke-width': 1.5 }));
  if (up) arc.append(svg('path', { d: curve, class: 'path', 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
  if (sun.kind === 'normal') {
    arc.append(svg('text', { x: x0, y: base + 18, 'text-anchor': 'middle', class: 'tick' }, clock(sun.rise)));
    arc.append(svg('text', { x: x1, y: base + 18, 'text-anchor': 'middle', class: 'tick' }, clock(sun.set)));
  }
  let label = 'The sun’s path for this day.';
  if (isToday) {
    const now = Date.now();
    const start = sun.kind === 'normal' ? sun.rise : sun.noon - DAY / 2;
    const end = sun.kind === 'normal' ? sun.set : sun.noon + DAY / 2;
    const isUp = sun.kind === 'midnight-sun' || (sun.kind === 'normal' && now >= start && now <= end);
    if (isUp) {
      const t = Math.min(1, Math.max(0, (now - start) / (end - start)));
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) / 2 + t * t * x1;
      const y = (1 - t) * (1 - t) * base + 2 * (1 - t) * t * (2 * peak - base) + t * t * base;
      arc.append(svg('circle', { cx: x, cy: y, r: 9, class: 'sun' }));
      label = 'The sun is up.';
    } else {
      const before = now < start;
      arc.append(svg('circle', { cx: before ? x0 - 12 : x1 + 12, cy: base + 16, r: 7, class: 'sun down', 'stroke-width': 1.5 }));
      label = before ? 'The sun has not risen yet.' : 'The sun has set.';
    }
  }
  arc.setAttribute('aria-label', label);
}

function drawMoon (moon) {
  const disc = $('disc');
  disc.replaceChildren();
  const r = 46;
  const rx = Math.abs(r * Math.cos(moon.elongation * Math.PI / 180));
  const gibbous = moon.illumination > 0.5;
  // Lit half on the right while waxing (as seen from Europe), mirrored while waning.
  const lit = `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx} ${r} 0 0 ${gibbous ? 1 : 0} 0 ${-r} Z`;
  disc.append(svg('circle', { r, class: 'dark' }));
  disc.append(svg('path', { d: lit, class: 'lit', transform: moon.waxing ? '' : 'scale(-1 1)' }));
  disc.append(svg('circle', { r, class: 'rim', 'stroke-width': 1 }));
  disc.setAttribute('aria-label', moon.name + ', ' + Math.round(moon.illumination * 100) + ' per cent lit');
}

function render () {
  const city = CITIES.find(c => c.name === state.city);
  const today = dateIn(city.tz);
  const isToday = sameDate(state.date, today);
  const clock = clockIn(city.tz);
  const { y, m, d } = state.date;

  $('date').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    .format(Date.UTC(y, m - 1, d));
  $('today').hidden = isToday;

  const sun = sunDay(y, m, d, city.lat, city.lon);
  const before = shift(state.date, -1);
  const prior = sunDay(before.y, before.m, before.d, city.lat, city.lon);
  drawArc(sun, isToday, clock);

  const note = $('sun-note');
  note.hidden = sun.kind === 'normal';
  if (sun.kind === 'polar-night') note.textContent = 'Polar night: the sun stays below the horizon all day.';
  if (sun.kind === 'midnight-sun') note.textContent = 'Midnight sun: the sun stays above the horizon all day.';

  const list = [];
  if (sun.kind === 'normal') {
    list.push(['Sunrise', clock(sun.rise)], ['Solar noon', clock(sun.noon)], ['Sunset', clock(sun.set)]);
    list.push(['Daylight', duration(sun.length)]);
    if (prior.kind === 'normal') list.push(['Change', change(sun.length - prior.length)]);
  } else {
    list.push(['Solar noon', clock(sun.noon)]);
  }
  if (sun.dawn !== null) list.push(['First light', clock(sun.dawn)], ['Last light', clock(sun.dusk)]);
  rows($('sun-list'), list);

  // Today shows the moon as it is now; any other day, as it is at that day's solar noon.
  const at = isToday ? Date.now() : sun.noon;
  const moon = moonAt(at);
  drawMoon(moon);
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: city.tz, weekday: 'short', day: 'numeric', month: 'short' });
  rows($('moon-list'), [
    ['Phase', moon.name],
    ['Lit', Math.round(moon.illumination * 100) + '%'],
    ['Next full', day.format(nextElongation(at, 180))],
    ['Next new', day.format(nextElongation(at, 0))],
  ]);
}

function setCity (name) {
  const wasToday = state.city && sameDate(state.date, dateIn(CITIES.find(c => c.name === state.city).tz));
  state.city = name;
  select.value = name;
  const tz = CITIES.find(c => c.name === name).tz;
  if (!state.date || wasToday) state.date = dateIn(tz);
  try { localStorage.setItem(KEY, name); } catch { /* no storage here */ }
  render();
}

select.addEventListener('change', () => setCity(select.value));
$('prev').addEventListener('click', () => { state.date = shift(state.date, -1); render(); });
$('next').addEventListener('click', () => { state.date = shift(state.date, 1); render(); });
$('today').addEventListener('click', () => { state.date = dateIn(CITIES.find(c => c.name === state.city).tz); render(); });

setCity(firstCity());
setInterval(() => { if (!document.hidden) render(); }, 60000);
