import { sunDay, moonAt, nextElongation } from '../src/sun-and-moon/astro.js';
const places = JSON.parse(process.argv[2]), dates = JSON.parse(process.argv[3]);
const sun = places.map(([lat, lon]) => dates.map(([y, m, d]) => sunDay(y, m, d, lat, lon)));
const moon = ['2026-11-24T15:00:00Z', '2026-12-05T00:00:00Z', '2027-01-15T12:00:00Z', '2027-06-01T06:00:00Z', '2028-02-29T20:00:00Z'].map(iso => {
  const t = Date.parse(iso); return [iso, moonAt(t).illumination, nextElongation(t, 180), nextElongation(t, 0)];
});
console.log(JSON.stringify({ sun, moon }));
