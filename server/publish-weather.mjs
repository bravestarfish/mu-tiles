// Updates the published Local Weather tile with the snapshot in its folder.
// Meant for an unattended, scheduled run: no prompts, no keychain.
//
// It only ever rewrites one existing record. It refuses to run if the snapshot
// is missing, thin or old, or if the record it is about to replace is not the
// weather tile, so a bad run leaves the published tile as it was.
//
// Environment:
//   ATPROTO_HANDLE        the publishing account's handle
//   ATPROTO_DID           the DID that handle must resolve to
//   ATPROTO_PDS           the PDS that account must be on (https origin)
//   ATPROTO_APP_PASSWORD  an app password for it (a secret)
//   WEATHER_TILE_RKEY     the record key of the tile to update
//
//   node server/publish-weather.mjs            publish
//   node server/publish-weather.mjs --dry-run  check everything, list the files, send nothing

import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TilePublisher } from '@dasl/atile/dist/tile-at.js';
import { openSession } from '@dasl/atile/dist/login.js';
import { CITIES } from '../src/local-weather/cities.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'src', 'local-weather');
const COLLECTION = 'ing.dasl.masl';
const MAX_AGE = 12 * 3600000;
const dryRun = process.argv.includes('--dry-run');

function stop (message) {
  console.error('Not published: ' + message);
  process.exit(1);
}

const env = (name) => (process.env[name] || '').trim();
const handle = env('ATPROTO_HANDLE'), did = env('ATPROTO_DID'), pds = env('ATPROTO_PDS'), rkey = env('WEATHER_TILE_RKEY');
if (!handle || !did.startsWith('did:') || !pds.startsWith('https://') || !/^[a-z2-7]{13}$/.test(rkey)) {
  stop('set ATPROTO_HANDLE, ATPROTO_DID, ATPROTO_PDS and WEATHER_TILE_RKEY.');
}

// 1. The snapshot has to be whole and recent.
let snapshot;
try { snapshot = JSON.parse(await readFile(join(DIR, 'snapshot.json'), 'utf8')); } catch { stop('src/local-weather/snapshot.json is missing or unreadable. Run the snapshot step first.'); }
const made = Date.parse(snapshot.generatedAt);
const held = CITIES.filter(c => Array.isArray(snapshot.cities && snapshot.cities[c.name]) && snapshot.cities[c.name].length >= 12).length;
if (!Number.isFinite(made) || Date.now() - made > MAX_AGE) stop(`the snapshot is from ${snapshot.generatedAt}, more than 12 hours ago.`);
if (held < CITIES.length * 0.9) stop(`the snapshot has only ${held} of ${CITIES.length} cities.`);
console.log(`Snapshot from ${snapshot.generatedAt}, ${held} of ${CITIES.length} cities.`);

// 2. The tile folder has to load as a tile.
const password = env('ATPROTO_APP_PASSWORD');
let session = null;
if (!dryRun) {
  if (!password) stop('ATPROTO_APP_PASSWORD is not set.');
  // The password goes to the named PDS for the named account, and only if the handle still resolves to both.
  session = await openSession(handle, password, { did, pds });
}
const publisher = new TilePublisher({ tid: rkey, agent: session ? session.agent : undefined });
await publisher.loadFromDirectory(DIR);
console.log('Files in the tile: ' + publisher.files.map(f => typeof f === 'string' ? f : (f.path || f.resource || f.name || JSON.stringify(f))).join(', '));
if (dryRun) {
  console.log(`Dry run: would update at://${did}/${COLLECTION}/${rkey}. Nothing was sent.`);
  process.exit(0);
}

// 3. The record being replaced has to be the weather tile already.
let existing;
try {
  existing = await session.agent.com.atproto.repo.getRecord({ repo: did, collection: COLLECTION, rkey });
} catch (err) {
  stop(`there is no record at at://${did}/${COLLECTION}/${rkey} to update (${err.message}). This job updates a tile, it does not create one.`);
}
const name = existing.data && existing.data.value && existing.data.value.tile && existing.data.value.tile.name;
if (name !== 'Local Weather') stop(`the record at ${rkey} is "${name}", not the weather tile.`);

publisher.addEventListener('warn', (ev) => console.warn('Warning: ' + ev.message));
publisher.addEventListener('fail-upload', (ev) => console.error('Upload failed for ' + ev.resource));
const { uri, success } = await publisher.publish();
if (!success) stop('the PDS did not accept the record.');
console.log('Tile updated: ' + uri);
