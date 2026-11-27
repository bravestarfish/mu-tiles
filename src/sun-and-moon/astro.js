// Sun and moon positions from low-precision series: no data, no network.
// Days are counted from J2000.0 (2000-01-01 12:00 UT); angles are in degrees.

const RAD = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY = 86400000;
const sin = (d) => Math.sin(d * RAD);
const cos = (d) => Math.cos(d * RAD);
const norm = (d) => ((d % 360) + 360) % 360;

export const toDays = (ms) => (ms - J2000_MS) / DAY;
export const fromDays = (d) => J2000_MS + d * DAY;


// The sun's declination and the equation of time (minutes) at an instant,
// from the series the NOAA solar calculator uses.
function sunAt (ms) {
  const T = toDays(ms) / 36525;
  const L0 = norm(280.46646 + T * (36000.76983 + 0.0003032 * T));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + sin(2 * M) * (0.019993 - 0.000101 * T) + sin(3 * M) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * sin(omega);
  const eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - 0.001813 * T))) / 60) / 60 + 0.00256 * cos(omega);
  const y = Math.tan(eps / 2 * RAD) ** 2;
  const eot = 4 / RAD * (y * sin(2 * L0) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L0) - 0.5 * y * y * sin(4 * L0) - 1.25 * e * e * sin(2 * M));
  return { decl: Math.asin(sin(eps) * sin(lambda)) / RAD, eot, lambda: norm(lambda) };
}

/**
 * The sun's day at a place, for the calendar date (y, m, d) there.
 * Times are epoch milliseconds. `kind` is 'normal', 'polar-night' (the sun
 * stays down) or 'midnight-sun' (it stays up); rise and set are then null.
 */
export function sunDay (y, m, d, lat, lon) {
  const MIN = 60000;
  const midnight = Date.UTC(y, m - 1, d); // 00:00 UT of that date
  // Solar noon nearest the place's own midday: mean noon there is 12:00 UT less 4 minutes a degree east.
  let noon = midnight + (720 - 4 * lon) * MIN;
  for (let i = 0; i < 3; i++) noon = midnight + (720 - 4 * lon - sunAt(noon).eot) * MIN;
  const hourAngle = (altitude, decl) => {
    const c = (sin(altitude) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
    return c > 1 ? 'down' : c < -1 ? 'up' : Math.acos(c) / RAD;
  };
  // An event is found where the sun is then, not where it is at noon: two passes settle it.
  const event = (altitude, side) => {
    let t = noon;
    for (let i = 0; i < 3; i++) {
      const s = sunAt(t);
      const w = hourAngle(altitude, s.decl);
      if (typeof w === 'string') return null;
      t = midnight + (720 - 4 * lon - s.eot + side * 4 * w) * MIN;
    }
    return t;
  };
  const decl = sunAt(noon).decl;
  const state = hourAngle(-0.833, decl); // upper limb on the horizon, with standard refraction
  const kind = state === 'down' ? 'polar-night' : state === 'up' ? 'midnight-sun' : 'normal';
  const rise = kind === 'normal' ? event(-0.833, -1) : null;
  const set = kind === 'normal' ? event(-0.833, 1) : null;
  const dawn = event(-6, -1);
  const dusk = event(-6, 1);
  return {
    kind, noon, rise, set,
    dawn: dawn !== null && dusk !== null ? dawn : null,
    dusk: dawn !== null && dusk !== null ? dusk : null,
    length: kind === 'normal' && rise !== null && set !== null ? set - rise : kind === 'midnight-sun' ? DAY : 0,
    noonAltitude: 90 - Math.abs(lat - decl),
  };
}

/** The moon's elongation from the sun, 0 to 360: 0 new, 90 first quarter, 180 full. */
export function moonElongation (ms) {
  const d = toDays(ms);
  const Ms = 357.5291 + 0.98560028 * d;
  const Mm = 134.963 + 13.064993 * d;
  const D = 297.850 + 12.190749 * d;
  const F = 93.272 + 13.229350 * d;
  const lon = 218.316 + 13.176396 * d +
    6.289 * sin(Mm) + 1.274 * sin(2 * D - Mm) + 0.658 * sin(2 * D) + 0.214 * sin(2 * Mm) -
    0.186 * sin(Ms) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * Mm) + 0.057 * sin(2 * D - Ms - Mm) +
    0.053 * sin(2 * D + Mm) + 0.046 * sin(2 * D - Ms) + 0.041 * sin(Mm - Ms) - 0.035 * sin(D) - 0.030 * sin(Mm + Ms);
  return norm(lon - sunAt(ms).lambda);
}

const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];

export function moonAt (ms) {
  const e = moonElongation(ms);
  // The four named moments get about a day each (the moon gains 12.2 degrees a day).
  const near = (a) => Math.abs(((e - a + 540) % 360) - 180) < 6.1;
  let name;
  if (near(0)) name = PHASES[0];
  else if (near(90)) name = PHASES[2];
  else if (near(180)) name = PHASES[4];
  else if (near(270)) name = PHASES[6];
  else name = PHASES[1 + 2 * Math.floor(e / 90)];
  return { elongation: e, illumination: (1 - cos(e)) / 2, waxing: e < 180, name };
}

/** The next time after `ms` that the moon's elongation reaches `target` degrees. */
export function nextElongation (ms, target) {
  const gap = (t) => ((moonElongation(t) - target + 540) % 360) - 180; // negative before, positive after
  let a = ms;
  let b = ms + DAY / 4;
  for (let i = 0; i < 140; i++, a = b, b += DAY / 4) {
    if (gap(a) < 0 && gap(b) >= 0 && gap(b) - gap(a) < 180) break;
  }
  for (let i = 0; i < 40; i++) {
    const mid = (a + b) / 2;
    if (gap(mid) < 0) a = mid; else b = mid;
  }
  return (a + b) / 2;
}
