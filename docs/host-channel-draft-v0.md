# Host channel for data tiles: draft v0

**Date:** 24 November 2026 · **Status:** draft for discussion, implemented only in the Local Weather tile and the test host

## The transport: tp-data

Web Tiles has a published protocol for a tile and its host to exchange data, tp-data (dasl.ing/tp-data.html), shipped in tile-server 4.0 and tile-loader 4.0:

- The tile imports `/.well-known/web-tiles/data.js` and calls `listen()` when ready, `sendData(payload)` to send, and `addDataHandler(fn)` to receive.
- The host uses `tileData(tile)` from `@dasl/tile-loader/data`: `onReady(fn)`, `onData(fn)` and `send(payload)`.
- A payload is any structured-clonable value. The protocol defines no type field, no schema, no acknowledgement, and no limits. What a payload means is left to the tile and the host.

So the transport is settled. What is open is the convention on top of it. This draft is one proposal, published with a demonstration tile so it can be discussed; it would be better agreed with the Web Tiles spec's authors and other hosts than left as one app's dialect.

## The convention drafted here

A request with an id, and exactly one answer to it.

```
tile -> host   { v: 0, kind: 'request', id, resource, params }
host -> tile   { v: 0, kind: 'response', id, ok: true, data, source, fetchedAt }
host -> tile   { v: 0, kind: 'response', id, ok: false, error }
```

- `resource` names what is wanted. The only one defined is `weather.forecast`.
- `error` is one of `unsupported` (the host does not offer this resource), `denied` (the host or the user said no) or `unavailable` (try again later).
- `source` is a short human-readable credit the tile shows, so the user can see where the numbers came from.
- A tile that hears nothing within 8 seconds treats the host as not supporting the resource.

### `weather.forecast`

Request `params`: `{ place: { name, country, latitude, longitude, timeZone }, days, hours, units: 'metric' }`.

Response `data`:

```
{
  current: { temperature, feelsLike, code, wind, humidity },
  hourly:  [{ time, temperature, code }],                         // ISO 8601 times
  daily:   [{ date, min, max, code, precipitation, precipitationProbability }]   // YYYY-MM-DD
}
```

Temperatures in degrees Celsius, wind in km/h, humidity and precipitation probability in per cent, `code` a WMO weather code (table 4677; the tile reads 0 to 3, 45, 48, 51 to 57, 61 to 69, 71 to 77, 80 to 86 and 95 to 99). `precipitation` is the day's expected amount in mm. `feelsLike`, `precipitation` and `precipitationProbability` may each be null: MET Norway, for one, gives no probability outside the Nordic region, so the tile shows a chance of rain where it has one and the amount otherwise.

## Decisions needed

1. **Naming.** `resource: 'weather.forecast'` is a placeholder. An NSID-style name would fit the rest of the Atmosphere and avoid collisions between hosts.
2. **Whether this belongs in the spec.** A request and response pattern is general enough that it may be better proposed as a tiles protocol of its own than kept as a mu convention.
3. **Consent.** The host learns which city the user picked, and so does the host's weather provider. The draft sends a city-level coordinate from a fixed list, never a device location. The host should decide whether the first request from a tile needs a user prompt.
4. **Provider.** The reference backend in `server/` uses MET Norway's Locationforecast (CC BY 4.0), fetched on a schedule for the fixed city list, so the provider never sees a user. A host is free to use another source: the convention does not name one.
5. **Limits.** The host should rate-limit requests per tile and cap response size; the dock already drops oversized messages.
