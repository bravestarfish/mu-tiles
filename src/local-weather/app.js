import { CITIES, ZONE_FIRST } from './cities.js';
import { connect, request } from './channel.js';
import { describe, clean, sample } from './weather.js';
import { fromRows } from './rows.js';

const $ = (id) => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const KEY = 'local-weather-city';

function svg (tag, attrs = {}) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function glyph (kind) {
  const s = svg('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true' });
  const cloud = (y = 0) => s.append(svg('path', { class: 'g-cloud', d: `M9 ${22 + y}a5 5 0 0 1 .6-10 7 7 0 0 1 13.3 1.6A4.3 4.3 0 0 1 22.5 ${22 + y}Z` }));
  const sun = (cx, cy, r) => {
    s.append(svg('circle', { class: 'g-sun', cx, cy, r, 'stroke-width': 0 }));
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      s.append(svg('line', { class: 'g-sun', 'stroke-width': 2, 'stroke-linecap': 'round', x1: cx + Math.cos(a) * (r + 2.5), y1: cy + Math.sin(a) * (r + 2.5), x2: cx + Math.cos(a) * (r + 5), y2: cy + Math.sin(a) * (r + 5) }));
    }
  };
  if (kind === 'sun') sun(16, 16, 6);
  else if (kind === 'part') { sun(11, 11, 4.5); cloud(2); }
  else if (kind === 'cloud') cloud(0);
  else if (kind === 'fog') { for (const y of [11, 16, 21]) s.append(svg('line', { class: 'g-fog', 'stroke-width': 2.4, 'stroke-linecap': 'round', x1: 6, y1: y, x2: 26, y2: y })); }
  else if (kind === 'rain') { cloud(-4); for (const x of [11, 16, 21]) s.append(svg('line', { class: 'g-rain', 'stroke-width': 2, 'stroke-linecap': 'round', x1: x, y1: 22, x2: x - 2, y2: 28 })); }
  else if (kind === 'snow') { cloud(-4); for (const [x, y] of [[10, 23], [16, 27], [22, 23]]) s.append(svg('circle', { class: 'g-snow', cx: x, cy: y, r: 1.8 })); }
  else if (kind === 'storm') { cloud(-4); s.append(svg('path', { class: 'g-bolt', d: 'M17 19l-5 7h4l-2 5 6-8h-4l2-4z' })); }
  return s;
}

function firstCity () {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* no storage here */ }
  if (saved && CITIES.some(c => c.name === saved)) return saved;
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* keep the default */ }
  if (zone === 'Europe/Kiev') zone = 'Europe/Kyiv';
  if (ZONE_FIRST[zone]) return ZONE_FIRST[zone];
  const match = CITIES.find(c => c.tz === zone);
  return match ? match.name : 'Brussels';
}

const select = $('city');
for (const c of CITIES) {
  const o = document.createElement('option');
  o.value = c.name;
  o.textContent = c.name + ', ' + c.country;
  select.append(o);
}

const deg = (v) => Math.round(v) + '°';
// A chance of rain where the host has one, else the expected amount; nothing for a dry day.
function wetText (d) {
  if (d.wet !== null) return d.wet >= 10 ? Math.round(d.wet) + '% rain' : '';
  if (d.rain !== null && d.rain >= 0.1) return (d.rain < 10 ? d.rain.toFixed(1) : Math.round(d.rain)) + ' mm';
  return '';
}
const text = (tag, cls, value) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = value; return e; };

function show (city, forecast, credit, isSample) {
  $('missing').hidden = true;
  $('forecast').hidden = false;
  $('sample-flag').hidden = !isSample;
  $('status').textContent = '';
  const now = describe(forecast.current.code);
  $('now-glyph').replaceChildren(glyph(now.glyph));
  $('now-temp').textContent = deg(forecast.current.temperature) + 'C';
  $('now-text').textContent = now.text + ' in ' + city.name;

  const facts = [];
  if (forecast.current.feelsLike !== null) facts.push(['Feels like', deg(forecast.current.feelsLike)]);
  if (forecast.current.wind !== null) facts.push(['Wind', Math.round(forecast.current.wind) + ' km/h']);
  if (forecast.current.humidity !== null) facts.push(['Humidity', Math.round(forecast.current.humidity) + '%']);
  $('now-list').replaceChildren(...facts.map(([k, v]) => { const d = document.createElement('div'); d.append(text('dt', '', k), text('dd', '', v)); return d; }));

  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: city.tz, hour: '2-digit', hourCycle: 'h23' });
  $('hours').replaceChildren(...forecast.hourly.map(h => {
    const li = document.createElement('li');
    const t = Date.parse(h.time);
    const g = text('span', 'glyph', '');
    g.append(glyph(describe(h.code).glyph));
    li.append(text('span', 't', Number.isFinite(t) ? hour.format(t) : ''), g, text('span', 'v', deg(h.temperature)));
    li.setAttribute('aria-label', (Number.isFinite(t) ? hour.format(t) + ' h, ' : '') + describe(h.code).text + ', ' + deg(h.temperature));
    return li;
  }));
  $('hours-h').parentElement.hidden = !forecast.hourly.length;

  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' });
  $('days').replaceChildren(...forecast.daily.map((d, i) => {
    const li = document.createElement('li');
    const t = Date.parse(d.date + 'T00:00:00Z');
    const g = text('span', 'glyph', '');
    g.append(glyph(describe(d.code).glyph));
    const range = text('span', 'range', deg(d.max) + ' ');
    range.append(text('span', '', deg(d.min)));
    li.append(text('span', '', i === 0 ? 'Today' : Number.isFinite(t) ? weekday.format(t) : ''), g,
      text('span', 'wet', wetText(d)), range);
    li.setAttribute('aria-label', describe(d.code).text + ', high ' + deg(d.max) + ', low ' + deg(d.min));
    return li;
  }));
  $('days-h').parentElement.hidden = !forecast.daily.length;
  $('credit').textContent = credit;
  $('refresh').hidden = isSample;
}

const REASONS = {
  'no-channel': 'This tile has no network access of its own. It needs the app showing it to supply the forecast, and this app has no data channel for tiles.',
  'no-answer': 'This tile has no network access of its own. It asked the app showing it for a forecast and got no answer, so the app probably does not supply weather.',
  unsupported: 'The app showing this tile does not supply weather forecasts.',
  denied: 'The app showing this tile declined to supply a forecast.',
  unavailable: 'The forecast is not available right now. Try again in a little while.',
  malformed: 'The app showing this tile sent a forecast this tile could not read.',
};

function missing (reason) {
  $('forecast').hidden = true;
  $('missing').hidden = false;
  $('status').textContent = '';
  $('missing-text').textContent = REASONS[reason] || REASONS.unavailable;
}

let hasChannel = false;
let asked = 0;
let snap = null; // the forecast snapshot published with the tile, if there is one

const clockAt = (city, ms, withDay) => new Intl.DateTimeFormat('en-GB', { timeZone: city.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(withDay ? { weekday: 'short', day: 'numeric', month: 'short' } : {}) }).format(ms);

// The snapshot carried in the tile: a forecast for every city as of when the tile was last published.
function fromSnapshot (city) {
  const rows = snap && snap.cities && snap.cities[city.name];
  const made = snap ? Date.parse(snap.generatedAt) : NaN;
  if (!rows || !Number.isFinite(made) || Date.now() - made > 48 * 3600000) return null;
  const forecast = clean(fromRows(rows, city.tz));
  if (!forecast) return null;
  const source = typeof snap.source === 'string' && snap.source ? snap.source.slice(0, 60) : 'the tile\u2019s publisher';
  return { forecast, credit: 'Forecast from ' + source + ', as of ' + clockAt(city, made, true) + '. Published with this tile, not live.' };
}

function showCarried (city) {
  const carried = fromSnapshot(city);
  if (!carried) return false;
  show(city, carried.forecast, carried.credit, false);
  $('refresh').hidden = true; // a snapshot cannot be refreshed from inside the tile
  return true;
}

async function load () {
  const city = CITIES.find(c => c.name === select.value);
  const mine = ++asked;
  // The snapshot shows at once; a host that can supply a fresher forecast replaces it.
  const carried = showCarried(city);
  if (!carried) $('status').textContent = 'Asking for the forecast for ' + city.name + '\u2026';
  // Only the chosen city leaves the tile, and only to the app showing it.
  const answer = hasChannel
    ? await request('weather.forecast', { place: { name: city.name, country: city.country, latitude: city.lat, longitude: city.lon, timeZone: city.tz }, days: 5, hours: 8, units: 'metric' })
    : { ok: false, error: 'no-channel' };
  if (mine !== asked) return; // the city changed while we waited
  const forecast = answer.ok ? clean(answer.data) : null;
  if (!forecast) {
    if (!carried) missing(answer.ok ? 'malformed' : answer.error);
    return;
  }
  const at = Date.parse(answer.fetchedAt);
  const source = typeof answer.source === 'string' && answer.source ? answer.source.slice(0, 60) : 'the app showing this tile';
  show(city, forecast, 'Forecast from ' + source + (Number.isFinite(at) ? ', fetched at ' + clockAt(city, at, false) : '') + '.', false);
}

select.addEventListener('change', () => {
  try { localStorage.setItem(KEY, select.value); } catch { /* no storage here */ }
  load();
});
$('refresh').addEventListener('click', load);
$('sample').addEventListener('click', () => {
  show(CITIES.find(c => c.name === select.value), clean(sample()), 'Made-up numbers to show the layout.', true);
});

select.value = firstCity();
try {
  const res = await fetch('./snapshot.json');
  if (res.ok) snap = await res.json();
} catch { /* this copy of the tile carries no snapshot */ }
showCarried(CITIES.find(c => c.name === select.value)); // straight away, where there is a snapshot
hasChannel = await connect();
load();
