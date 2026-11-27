// A small weather backend for the Local Weather tile.
//
// It fetches MET Norway's Locationforecast for the tile's fixed list of cities
// on a schedule, keeps the responses on disk, and serves converted forecasts to a
// tile host. The weather provider only ever sees this server and the cities'
// public coordinates: never a user's address or choice.
//
// MET Norway's terms (https://docs.api.met.no/doc/TermsOfService) shape this file:
//   - every request identifies the application and gives a contact (MET_CONTACT);
//   - a response is never asked for again before its Expires time, and here never
//     within three hours, the minimum outside the Nordic region;
//   - If-Modified-Since is sent, requests are spread out and never on the hour;
//   - a 429 means slow down at once; a 403 means the identification is not accepted.
//
// Usage:
//   MET_CONTACT=you@example.org node server/weather-feed.mjs             run the service
//   MET_CONTACT=you@example.org node server/weather-feed.mjs --once Oslo fetch one city, print it, exit
//   MET_CONTACT=you@example.org node server/weather-feed.mjs --snapshot  refresh what is due, write the tile's snapshot.json, exit

import { createServer } from 'node:http';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITIES } from '../src/local-weather/cities.js';
import { normalize, toRows } from './metno.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '.cache', 'weather');
// MET_ENDPOINT exists so tests can point the service at a local stand-in.
const ENDPOINT = process.env.MET_ENDPOINT || 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
const SOURCE = 'MET Norway (CC BY 4.0, adapted)';
const MIN_AGE = 3 * 3600000;      // never refetch a city sooner than this
// At least this long between any two requests. Only a test against a local stand-in may shorten it.
const GAP = process.env.MET_ENDPOINT && process.env.TEST_GAP_MS ? Number(process.env.TEST_GAP_MS) : 2500;
const PORT = Number(process.env.PORT || 8300);
const CONTACT = (process.env.MET_CONTACT || '').trim();
const APP = (process.env.MET_APP || 'mu-tiles-weather/0.1').trim();

if (!/^\S+@\S+\.\S+$|^https:\/\/\S+$/.test(CONTACT)) {
  console.error('Set MET_CONTACT to a real contact email address or https URL. MET Norway blocks clients that do not identify themselves.');
  process.exit(1);
}
const USER_AGENT = `${APP} ${CONTACT}`;

const slug = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const state = new Map(); // city name -> { raw, fetchedAt, checkedAt, expires, lastModified, due }
let pausedUntil = 0;
let stopped = false;

const log = (...a) => console.log(new Date().toISOString(), ...a);

async function load (city) {
  try {
    const saved = JSON.parse(await readFile(join(CACHE, slug(city.name) + '.json'), 'utf8'));
    if (saved && saved.raw && saved.fetchedAt) return saved;
  } catch { /* nothing saved yet */ }
  return null;
}

async function save (city, entry) {
  const file = join(CACHE, slug(city.name) + '.json');
  await mkdir(CACHE, { recursive: true });
  await writeFile(file + '.tmp', JSON.stringify(entry));
  await rename(file + '.tmp', file);
}

// When a city may next be fetched: after Expires, never within MIN_AGE, plus a few random minutes.
function nextDue (checkedAt, expires) {
  return Math.max(checkedAt + MIN_AGE, expires || 0) + Math.floor(Math.random() * 20 * 60000);
}

async function fetchCity (city) {
  const prev = state.get(city.name);
  const url = `${ENDPOINT}?lat=${city.lat.toFixed(2)}&lon=${city.lon.toFixed(2)}`;
  const headers = { 'user-agent': USER_AGENT, accept: 'application/json' };
  if (prev && prev.lastModified) headers['if-modified-since'] = prev.lastModified;
  const now = Date.now();
  let res;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  } catch (err) {
    log(city.name, 'request failed:', err.message);
    if (prev) prev.due = now + 15 * 60000;
    return false;
  }
  const expires = Date.parse(res.headers.get('expires') || '') || 0;

  if (res.status === 304 && prev) {
    // Unchanged at MET: what is stored is still the current forecast.
    prev.checkedAt = now;
    prev.expires = expires;
    prev.due = nextDue(now, expires);
    await save(city, prev);
    return true;
  }
  if (res.status === 429) {
    pausedUntil = now + 15 * 60000;
    log('429 from MET Norway: pausing all requests for 15 minutes');
    return false;
  }
  if (res.status === 403) {
    stopped = true;
    log('403 from MET Norway: the User-Agent identification was not accepted. No further requests will be sent. Check MET_CONTACT.');
    return false;
  }
  if (res.status !== 200 && res.status !== 203) {
    log(city.name, 'unexpected status', res.status);
    if (prev) prev.due = now + 30 * 60000;
    return false;
  }
  if (res.status === 203) log(city.name, 'warning: 203, this product version is deprecated and will be withdrawn');

  // A response replaces the stored forecast only if it parses and converts:
  // truncated bodies have been served with a 200 before.
  let raw = null;
  try { raw = JSON.parse(await res.text()); } catch { /* treated as unusable below */ }
  if (!raw || !normalize(raw, city.tz, now)) {
    log(city.name, 'response was not usable; keeping the stored forecast');
    if (prev) prev.due = now + 30 * 60000;
    return false;
  }
  const entry = { raw, fetchedAt: new Date(now).toISOString(), checkedAt: now, expires, lastModified: res.headers.get('last-modified') || null, due: nextDue(now, expires) };
  state.set(city.name, entry);
  await save(city, entry);
  return true;
}

async function once (name) {
  const city = CITIES.find(c => c.name.toLowerCase() === name.toLowerCase());
  if (!city) { console.error('Unknown city:', name); process.exit(1); }
  log('User-Agent:', USER_AGENT);
  const ok = await fetchCity(city);
  console.log(JSON.stringify(ok ? normalize(state.get(city.name).raw, city.tz) : null, null, 2));
  process.exit(ok ? 0 : 1);
}

async function run () {
  await mkdir(CACHE, { recursive: true });
  for (const city of CITIES) {
    const saved = await load(city);
    if (saved) state.set(city.name, { ...saved, due: nextDue(saved.checkedAt || Date.parse(saved.fetchedAt), saved.expires) });
  }
  log(`weather feed: ${state.size} of ${CITIES.length} cities loaded from disk; User-Agent "${USER_AGENT}"`);

  createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
    if (url.pathname === '/forecast') {
      const city = CITIES.find(c => c.name === url.searchParams.get('name'));
      const entry = city && state.get(city.name);
      // The stored response is converted afresh each time, so "now" and the coming
      // hours stay right between fetches. A forecast older than a day is worse than none.
      const data = entry && entry.raw && Date.now() - Date.parse(entry.fetchedAt) < 24 * 3600000 ? normalize(entry.raw, city.tz) : null;
      if (!data) return send(200, { ok: false, error: 'unavailable' });
      return send(200, { ok: true, data, source: SOURCE, fetchedAt: entry.fetchedAt });
    }
    if (url.pathname === '/status') return send(200, { cities: CITIES.length, held: state.size, paused: pausedUntil > Date.now(), stopped });
    send(404, { ok: false, error: 'not-found' });
  }).listen(PORT, '127.0.0.1', () => log(`serving http://127.0.0.1:${PORT}/forecast?name=London`));

  // One request at a time, GAP apart, cities with nothing stored first.
  for (;;) {
    await new Promise(r => setTimeout(r, GAP));
    if (stopped) continue;
    const now = Date.now();
    if (now < pausedUntil) continue;
    const next = CITIES.find(c => !state.has(c.name)) || CITIES.filter(c => state.get(c.name).due <= now).sort((a, b) => state.get(a.name).due - state.get(b.name).due)[0];
    if (!next) continue;
    const had = state.has(next.name);
    const ok = await fetchCity(next);
    if (!had && !ok && !state.has(next.name)) {
      // Nothing stored and the fetch failed: hold a placeholder so one bad city cannot be retried in a loop.
      state.set(next.name, { raw: null, fetchedAt: new Date(0).toISOString(), due: Date.now() + 30 * 60000 });
    }
  }
}

// Writes every city's forecast, as compact rows, to one file the tile can carry
// with it. Cities fetched within the last three hours are not fetched again.
async function snapshot (file) {
  await mkdir(CACHE, { recursive: true });
  log('User-Agent:', USER_AGENT);
  let fetched = 0;
  for (const city of CITIES) {
    const saved = await load(city);
    if (saved) state.set(city.name, saved);
    const last = saved ? (saved.checkedAt || Date.parse(saved.fetchedAt)) : 0;
    if (saved && Date.now() < Math.max(last + MIN_AGE, saved.expires || 0)) continue;
    if (stopped || Date.now() < pausedUntil) break;
    if (fetched++) await new Promise(r => setTimeout(r, GAP));
    await fetchCity(city);
  }
  const now = Date.now();
  const cities = {};
  let oldest = now;
  for (const city of CITIES) {
    const entry = state.get(city.name);
    const at = entry ? Date.parse(entry.fetchedAt) : 0;
    // Current means confirmed with MET within a day, whether by a new response or a "not modified".
    if (!entry || !entry.raw || now - (entry.checkedAt || at) > 24 * 3600000) continue;
    const rows = toRows(entry.raw);
    if (!rows) continue;
    // Six days ahead is all the tile shows.
    cities[city.name] = rows.filter(r => r[0] * 3600000 > now - 3 * 3600000 && r[0] * 3600000 < now + 6 * 24 * 3600000);
    oldest = Math.min(oldest, entry.checkedAt || at);
  }
  const held = Object.keys(cities).length;
  log(`snapshot: ${fetched} fetched, ${held} of ${CITIES.length} cities usable`);
  if (held < CITIES.length * 0.9) {
    console.error('Too few cities to publish a snapshot; nothing written.');
    process.exit(1);
  }
  const body = JSON.stringify({ v: 1, source: SOURCE, generatedAt: new Date(oldest).toISOString(), cities });
  await writeFile(file, body);
  log(`wrote ${file} (${Math.round(body.length / 1024)} KB)`);
  process.exit(0);
}

const i = process.argv.indexOf('--once');
const j = process.argv.indexOf('--snapshot');
if (j > -1) await snapshot(process.argv[j + 1] || join(ROOT, 'src', 'local-weather', 'snapshot.json'));
else if (i > -1) await once(process.argv[i + 1] || 'London');
else await run();
