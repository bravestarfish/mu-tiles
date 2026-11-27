// Reading a forecast: WMO weather codes, checking what a host sent, and sample data.

const GROUPS = [
  [[0], 'Clear', 'sun'], [[1], 'Mainly clear', 'sun'], [[2], 'Partly cloudy', 'part'], [[3], 'Overcast', 'cloud'],
  [[45, 48], 'Fog', 'fog'], [[51, 53, 55, 56, 57], 'Drizzle', 'rain'], [[61, 63, 65, 66, 67], 'Rain', 'rain'],
  [[68, 69], 'Sleet', 'snow'], [[71, 73, 75, 77], 'Snow', 'snow'], [[80, 81, 82], 'Showers', 'rain'], [[83, 84], 'Sleet showers', 'snow'], [[85, 86], 'Snow showers', 'snow'],
  [[95, 96, 99], 'Thunderstorm', 'storm'],
];
export function describe (code) {
  const g = GROUPS.find(([codes]) => codes.includes(code));
  return g ? { text: g[1], glyph: g[2] } : { text: 'Unknown', glyph: 'cloud' };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v) ? v : null;
const str = (v, max = 80) => typeof v === 'string' ? v.slice(0, max) : '';

/** Keeps only what the tile shows, in the shape it expects; null when there is no usable forecast. */
export function clean (d) {
  if (!d || typeof d !== 'object' || !d.current || num(d.current.temperature) === null) return null;
  const c = d.current;
  return {
    current: { temperature: c.temperature, feelsLike: num(c.feelsLike), code: num(c.code), wind: num(c.wind), humidity: num(c.humidity) },
    hourly: (Array.isArray(d.hourly) ? d.hourly : []).slice(0, 8)
      .filter(h => h && num(h.temperature) !== null && typeof h.time === 'string')
      .map(h => ({ time: str(h.time, 40), temperature: h.temperature, code: num(h.code) })),
    daily: (Array.isArray(d.daily) ? d.daily : []).slice(0, 5)
      .filter(x => x && num(x.min) !== null && num(x.max) !== null && typeof x.date === 'string')
      .map(x => ({ date: str(x.date, 10), min: x.min, max: x.max, code: num(x.code), wet: num(x.precipitationProbability), rain: num(x.precipitation) })),
  };
}

/** Made-up numbers in the shape a host sends, for showing the layout where no host answers. */
export function sample (now = Date.now()) {
  const hour = 3600000;
  const start = Math.ceil(now / hour) * hour;
  const codes = [2, 2, 3, 61, 61, 3, 2, 1];
  const day = (i) => new Date(now + i * 24 * hour).toISOString().slice(0, 10);
  return {
    current: { temperature: 9, feelsLike: 6, code: 2, wind: 18, humidity: 78 },
    hourly: codes.map((code, i) => ({ time: new Date(start + i * hour).toISOString(), temperature: 9 - Math.round(i / 2), code })),
    daily: [[5, 10, 61, 70], [3, 8, 3, 20], [2, 7, 2, 10], [4, 9, 80, 55], [6, 11, 1, 5]]
      .map(([min, max, code, wet], i) => ({ date: day(i), min, max, code, precipitationProbability: wet })),
  };
}
