// Turns a MET Norway Locationforecast 2.0 ("complete") response into compact
// rows (src/local-weather/rows.js), and from there into the forecast shape the
// Local Weather tile expects (docs/host-channel-draft-v0.md). No network.
import { fromRows } from '../src/local-weather/rows.js';

// MET symbol codes (minus the _day / _night / _polartwilight suffix) to WMO 4677 weather codes.
const SYMBOLS = {
  clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45,
  lightrain: 61, rain: 63, heavyrain: 65,
  lightsleet: 68, sleet: 69, heavysleet: 69,
  lightsnow: 71, snow: 73, heavysnow: 75,
  lightrainshowers: 80, rainshowers: 81, heavyrainshowers: 82,
  lightsleetshowers: 83, sleetshowers: 84, heavysleetshowers: 84,
  lightsnowshowers: 85, snowshowers: 86, heavysnowshowers: 86,
};

export function wmoCode (symbol) {
  if (typeof symbol !== 'string') return null;
  const base = symbol.replace(/_(day|night|polartwilight)$/, '');
  if (base.includes('thunder')) return 95;
  return base in SYMBOLS ? SYMBOLS[base] : null;
}

const num = (v) => typeof v === 'number' && Number.isFinite(v) ? v : null;

/** The response as rows, or null when it is not a usable forecast. */
export function toRows (json) {
  const series = json && json.properties && Array.isArray(json.properties.timeseries) ? json.properties.timeseries : null;
  if (!series) return null;
  const rows = [];
  for (const s of series) {
    const t = Date.parse(s && s.time);
    const d = s && s.data;
    const inst = d && d.instant && d.instant.details;
    if (!Number.isFinite(t) || !inst || num(inst.air_temperature) === null) continue;
    const part = (p) => ({ code: wmoCode(p && p.summary && p.summary.symbol_code), details: (p && p.details) || {} });
    const h1 = part(d.next_1_hours), h6 = part(d.next_6_hours), h12 = part(d.next_12_hours);
    rows.push([
      Math.round(t / 3600000), inst.air_temperature, num(inst.apparent_air_temperature), num(inst.wind_speed), num(inst.relative_humidity),
      h1.code, d.next_1_hours ? num(h1.details.precipitation_amount) ?? 0 : null,
      h6.code, num(h6.details.air_temperature_max), num(h6.details.air_temperature_min), num(h6.details.precipitation_amount),
      h12.code, num(h6.details.probability_of_precipitation), num(h12.details.probability_of_precipitation),
    ]);
  }
  return rows.length >= 12 ? rows.sort((a, b) => a[0] - b[0]) : null;
}

/**
 * @param {object} json      a Locationforecast 2.0 response
 * @param {string} timeZone  the place's IANA time zone, for grouping hours into days
 * @param {number} now       epoch milliseconds
 * @returns the forecast, or null when the response is not usable
 */
export function normalize (json, timeZone, now = Date.now()) {
  const rows = toRows(json);
  return rows ? fromRows(rows, timeZone, now) : null;
}
