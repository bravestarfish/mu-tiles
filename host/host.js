// A minimal tile host for local testing: loads .tile files through the real
// @dasl/tile-loader and a local @dasl/tile-server, the way mu will as a host.
import { TileMothership } from '@dasl/tile-loader';
import { CARTileLoader } from '@dasl/tile-loader/car';
import { tileSize } from '@dasl/tile-loader/size';
import { tileData } from '@dasl/tile-loader/data';

const params = new URLSearchParams(location.search);
const tl = new TileMothership({ loadDomain: params.get('load') || 'http://load.localhost:4321' });
tl.init();
tl.addLoader(new CARTileLoader());

// A stand-in for the host's weather backend: made-up numbers in the agreed shape.
// A real host calls its own server here; the tile never learns which provider is behind it.
const feed = params.get('feed') || 'mock';
function mockWeather (place) {
  const hour = 3600000, now = Date.now(), start = Math.ceil(now / hour) * hour;
  const base = Math.round(22 - Math.abs(place.latitude - 30) * 0.45);
  const codes = [3, 3, 61, 61, 80, 2, 1, 0];
  return {
    current: { temperature: base, feelsLike: base - 3, code: 3, wind: 21, humidity: 81 },
    hourly: codes.map((code, i) => ({ time: new Date(start + i * hour).toISOString(), temperature: base - Math.round(i / 2), code })),
    daily: [[61, 80], [3, 25], [2, 10], [71, 60], [0, 0]].map(([code, wet], i) => ({ date: new Date(now + i * 24 * hour).toISOString().slice(0, 10), min: base - 4 + i % 2, max: base + 1 + i % 3, code, precipitation: wet / 12, precipitationProbability: i % 2 ? null : wet })),
  };
}
window.hostAnswer = (name, msg, data) => {
  if (!msg || msg.kind !== 'request' || feed === 'off') return;
  if (feed === 'deny') return data.send({ v: 0, kind: 'response', id: msg.id, ok: false, error: 'denied' });
  if (msg.resource !== 'weather.forecast' || !msg.params || !msg.params.place) return data.send({ v: 0, kind: 'response', id: msg.id, ok: false, error: 'unsupported' });
  if (feed === 'live') {
    // Relay from the local weather backend (npm run weather), as a real host would from its own server.
    fetch((params.get('weather') || 'http://127.0.0.1:8300') + '/forecast?name=' + encodeURIComponent(String(msg.params.place.name)))
      .then(r => r.json())
      .then(a => data.send(a && a.ok ? { v: 0, kind: 'response', id: msg.id, ok: true, data: a.data, source: a.source, fetchedAt: a.fetchedAt } : { v: 0, kind: 'response', id: msg.id, ok: false, error: (a && a.error) || 'unavailable' }))
      .catch(() => data.send({ v: 0, kind: 'response', id: msg.id, ok: false, error: 'unavailable' }));
    return;
  }
  data.send({ v: 0, kind: 'response', id: msg.id, ok: true, data: mockWeather(msg.params.place), source: 'the test host (made-up numbers)', fetchedAt: new Date().toISOString() });
};

const log = (...a) => { const p = document.createElement('p'); p.textContent = a.join(' '); document.getElementById('log').append(p); };
window.hostState = { tiles: {}, data: [] };

for (const name of (params.get('tiles') || 'daily-nonogram,sun-and-moon').split(',')) {
  const slot = document.createElement('section');
  slot.className = 'slot';
  document.getElementById('tiles').append(slot);
  try {
    const tile = await tl.loadTile(new URL('/out/' + name + '.tile', location.href).href);
    const frame = tile.renderContent();
    slot.append(frame);
    tileSize(tile, frame, { limits: { maxHeight: 1000 } });
    const data = tileData(tile);
    data.onReady(() => { log(name, 'asked for data'); window.hostState.data.push({ name, ready: true }); if (window.hostFeed) data.send(window.hostFeed(name)); });
    data.onData((payload) => { log(name, 'sent', JSON.stringify(payload)); window.hostState.data.push({ name, payload }); if (window.hostAnswer) window.hostAnswer(name, payload, data); });
    window.hostState.tiles[name] = { manifest: tile.manifest, frame, data };
    log(name, 'loaded:', tile.manifest.name);
  } catch (err) { log(name, 'FAILED', err && err.message); window.hostState.tiles[name] = { error: String(err) }; }
}
window.hostState.done = true;
