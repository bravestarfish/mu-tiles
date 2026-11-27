// A forecast as compact rows, and the reading of those rows at a given moment.
// The weather backend makes the rows (server/metno.mjs); this file is shared by
// the backend and the tile, so a snapshot bundled with the tile is read the
// same way as a live answer from a host.
//
// One row per forecast step:
//   [0] time, in whole hours since the Unix epoch
//   [1] temperature °C      [2] feels like °C     [3] wind m/s     [4] humidity %
//   [5] WMO code for the next hour      [6] precipitation mm in the next hour
//   [7] WMO code for the next 6 hours   [8] max °C  [9] min °C  [10] precipitation mm, all over the next 6 hours
//   [11] WMO code for the next 12 hours
//   [12] chance of precipitation %, next 6 hours   [13] the same, next 12 hours
// Anything a step lacks is null.

const HOUR = 3600000;
const round1 = (v) => v === null ? null : Math.round(v * 10) / 10;

function localParts (ms, timeZone) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(ms);
  const get = (t) => p.find(x => x.type === t).value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/**
 * The forecast as the tile shows it, read from rows at the moment `now`.
 * Returns null when the rows cannot give one (too few, or none near `now`).
 */
export function fromRows (rows, timeZone, now = Date.now()) {
  if (!Array.isArray(rows)) return null;
  const steps = rows
    .filter(r => Array.isArray(r) && Number.isFinite(r[0]) && typeof r[1] === 'number' && Number.isFinite(r[1]))
    .map(r => ({ r, t: r[0] * HOUR, ...localParts(r[0] * HOUR, timeZone) }))
    .sort((a, b) => a.t - b.t);
  if (steps.length < 12) return null;

  // Now: the step nearest the present, never one more than three hours away.
  const current = steps.reduce((best, s) => Math.abs(s.t - now) < Math.abs(best.t - now) ? s : best, steps[0]);
  if (Math.abs(current.t - now) > 3 * HOUR) return null;
  const codeOf = (s) => s.r[5] ?? s.r[7] ?? s.r[11] ?? null;
  const hasHour = (s) => s.r[5] !== null || s.r[6] !== null;

  const hourly = steps.filter(s => s.t > current.t && hasHour(s)).slice(0, 8)
    .map(s => ({ time: new Date(s.t).toISOString(), temperature: round1(s.r[1]), code: codeOf(s) }));

  // Days: highs and lows from every value that falls on the local date; the
  // symbol from the step nearest 07:00 local that still lies ahead.
  const today = localParts(now, timeZone).date;
  const byDate = new Map();
  for (const s of steps) {
    if (s.date < today || s.t < current.t) continue;
    if (!byDate.has(s.date)) byDate.set(s.date, []);
    byDate.get(s.date).push(s);
  }
  const daily = [...byDate.entries()].slice(0, 5).map(([date, list]) => {
    const temps = [];
    let wet = null;
    let rain = null;
    for (const s of list) {
      temps.push(s.r[1]);
      // Precipitation: the one-hour amount where there is one, else the six-hour amount, so nothing is counted twice.
      const amount = hasHour(s) ? s.r[6] : s.r[10];
      if (amount !== null) rain = (rain ?? 0) + amount;
      if (s.r[8] !== null) temps.push(s.r[8]);
      if (s.r[9] !== null) temps.push(s.r[9]);
      if (s.r[12] !== null) wet = Math.max(wet ?? 0, s.r[12]);
    }
    const withSymbol = list.filter(s => s.r[11] !== null || s.r[7] !== null);
    const pick = withSymbol.length ? withSymbol.reduce((best, s) => Math.abs(s.hour - 7) < Math.abs(best.hour - 7) ? s : best) : list[0];
    if (wet === null) wet = pick.r[13];
    return { date, min: round1(Math.min(...temps)), max: round1(Math.max(...temps)), code: pick.r[11] ?? pick.r[7] ?? codeOf(pick), precipitation: round1(rain), precipitationProbability: wet === null ? null : Math.round(wet) };
  });
  if (!daily.length) return null;

  return {
    current: {
      temperature: round1(current.r[1]),
      feelsLike: round1(current.r[2]),
      code: codeOf(current),
      wind: current.r[3] === null ? null : Math.round(current.r[3] * 3.6), // m/s to km/h
      humidity: current.r[4] === null ? null : Math.round(current.r[4]),
    },
    hourly,
    daily,
  };
}
