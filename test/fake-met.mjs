// A local stand-in for api.met.no, for testing the weather backend without touching the real service.
import { createServer } from 'node:http';
const H = 3600000;
const seen = [];
createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/seen') { res.end(JSON.stringify(seen)); return; }
  seen.push({ ua: req.headers['user-agent'], ims: req.headers['if-modified-since'] || null, q: url.search, at: Date.now() });
  if (req.headers['if-modified-since'] === new Date(Math.floor(Date.now() / H) * H).toUTCString()) { res.writeHead(304, { expires: new Date(Date.now() + 1800000).toUTCString() }); res.end(); return; }
  const lat = Number(url.searchParams.get('lat'));
  const start = Math.floor(Date.now() / H) * H;
  const timeseries = [];
  const temp = (t) => 20 - Math.abs(lat - 30) * 0.4 + 3 * Math.sin((new Date(t).getUTCHours() - 9) / 24 * 2 * Math.PI);
  const step = (t, hourly) => {
    const data = { instant: { details: { air_temperature: +temp(t).toFixed(1), apparent_air_temperature: +(temp(t) - 2).toFixed(1), relative_humidity: 77, wind_speed: 4.2 } },
      next_6_hours: { summary: { symbol_code: 'cloudy' }, details: { air_temperature_max: +(temp(t) + 1).toFixed(1), air_temperature_min: +(temp(t) - 1).toFixed(1), probability_of_precipitation: 40 } },
      next_12_hours: { summary: { symbol_code: 'lightrainshowers_day' }, details: { probability_of_precipitation: 55 } } };
    if (hourly) data.next_1_hours = { summary: { symbol_code: 'partlycloudy_night' }, details: { precipitation_amount: 0 } };
    timeseries.push({ time: new Date(t).toISOString().replace('.000', ''), data });
  };
  for (let i = 0; i < 60; i++) step(start + i * H, true);
  for (let t = Math.ceil((start + 60 * H) / (6 * H)) * 6 * H; t < start + 9 * 24 * H; t += 6 * H) step(t, false);
  res.writeHead(200, { 'content-type': 'application/json', expires: new Date(Date.now() + 1800000).toUTCString(), 'last-modified': new Date(start).toUTCString() });
  res.end(JSON.stringify({ type: 'Feature', properties: { meta: {}, timeseries } }));
}).listen(8399, '127.0.0.1');
