// Checks the MET Norway converter against a response built to the documented
// Locationforecast 2.0 shape: hourly steps for 60 hours, then six-hourly to ten days.
// This is a made-up response, not a recording of the live API.
import assert from 'node:assert/strict';
import { normalize, wmoCode } from '../server/metno.mjs';

const H = 3600000;
function fake (start, { feelsLike = true } = {}) {
  const timeseries = [];
  const temp = (t) => 6 + 4 * Math.sin((new Date(t).getUTCHours() - 9) / 24 * 2 * Math.PI);
  const step = (t, hourly) => {
    const data = { instant: { details: { air_temperature: +temp(t).toFixed(1), relative_humidity: 80.4, wind_speed: 5, wind_from_direction: 200, cloud_area_fraction: 90 } } };
    if (feelsLike) data.instant.details.apparent_air_temperature = +(temp(t) - 3).toFixed(1);
    if (hourly) data.next_1_hours = { summary: { symbol_code: 'lightrain' }, details: { precipitation_amount: 0.3, probability_of_precipitation: 60 } };
    data.next_6_hours = { summary: { symbol_code: 'partlycloudy_day' }, details: { air_temperature_max: +(temp(t) + 2).toFixed(1), air_temperature_min: +(temp(t) - 2).toFixed(1), precipitation_amount: 1, probability_of_precipitation: 35.2 } };
    data.next_12_hours = { summary: { symbol_code: 'rainshowersandthunder_day' }, details: { probability_of_precipitation: 70 } };
    timeseries.push({ time: new Date(t).toISOString().replace('.000', ''), data });
  };
  for (let i = 0; i < 60; i++) step(start + i * H, true);
  for (let t = Math.ceil((start + 60 * H) / (6 * H)) * 6 * H; t < start + 10 * 24 * H; t += 6 * H) step(t, false);
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [-0.13, 51.51, 14] }, properties: { meta: { updated_at: new Date(start).toISOString() }, timeseries } };
}

const now = Date.UTC(2026, 10, 24, 17, 20);
const f = normalize(fake(Date.UTC(2026, 10, 24, 17)), 'Europe/London', now);
assert.ok(f, 'usable');
assert.equal(f.current.wind, 18, 'm/s to km/h');
assert.equal(f.current.humidity, 80);
assert.equal(f.current.code, 61);
assert.equal(typeof f.current.feelsLike, 'number');
assert.equal(f.hourly.length, 8);
assert.equal(f.hourly[0].time, '2026-11-24T18:00:00.000Z', 'hours start after the current step');
assert.equal(f.daily.length, 5);
assert.deepEqual(f.daily.map(d => d.date), ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
for (const d of f.daily) { assert.ok(d.min <= d.max); assert.equal(d.code, 95, 'day symbol comes from the 12-hour summary'); assert.equal(d.precipitationProbability, 35); assert.ok(d.precipitation > 0); }
assert.equal(f.daily[1].precipitation, 7.2, 'a full hourly day: 24 one-hour amounts of 0.3 mm, six-hour amounts not added on top');

// Days follow the place's own calendar: 23:30 UTC is already tomorrow in Helsinki.
const late = Date.UTC(2026, 10, 24, 23, 30);
assert.equal(normalize(fake(Date.UTC(2026, 10, 24, 23)), 'Europe/Helsinki', late).daily[0].date, '2026-11-25');
// An older stored response still converts, moving "now" along it.
const later = normalize(fake(Date.UTC(2026, 10, 24, 17)), 'Europe/London', now + 5 * H);
assert.equal(later.hourly[0].time, '2026-11-24T23:00:00.000Z');
// No feels-like value in the response: reported as absent, not invented.
assert.equal(normalize(fake(Date.UTC(2026, 10, 24, 17), { feelsLike: false }), 'Europe/London', now).current.feelsLike, null);
// Unusable input.
assert.equal(normalize({}, 'Europe/London', now), null);
assert.equal(normalize({ properties: { timeseries: fake(now).properties.timeseries.slice(0, 5) } }, 'Europe/London', now), null, 'truncated');
assert.equal(normalize(fake(Date.UTC(2026, 10, 10)), 'Europe/London', now + 30 * 24 * H), null, 'far too old');

assert.equal(wmoCode('clearsky_night'), 0);
assert.equal(wmoCode('heavysleetshowers_polartwilight'), 84);
assert.equal(wmoCode('lightssnowshowersandthunder_day'), 95);
assert.equal(wmoCode('somethingnew'), null);
console.log('metno converter: all checks passed');
console.log(JSON.stringify(f.current), JSON.stringify(f.daily[1]));
