// The tile's side of the host data channel (tp-data, https://dasl.ing/tp-data.html).
//
// tp-data carries any structured value and leaves its meaning to the tile and
// the host. This module adds the small convention the two need to agree on:
// a request with an id, and one answer to it. DRAFT v0, to be settled with the host.
//
//   tile -> host   { v: 0, kind: 'request', id, resource, params }
//   host -> tile   { v: 0, kind: 'response', id, ok: true, data, source, fetchedAt }
//                  { v: 0, kind: 'response', id, ok: false, error }   // 'unsupported' | 'denied' | 'unavailable'

const ANSWER_MS = 8000;
const pending = new Map();
let counter = 0;
let data = null;

/** Connects to the host. Resolves false where the context has no data channel. */
export async function connect () {
  try {
    data = await import('/.well-known/web-tiles/data.js');
  } catch {
    data = null;
    return false;
  }
  data.addDataHandler((msg) => {
    if (!msg || typeof msg !== 'object' || msg.kind !== 'response' || !pending.has(msg.id)) return;
    const { resolve, timer } = pending.get(msg.id);
    pending.delete(msg.id);
    clearTimeout(timer);
    resolve(msg.ok === true ? { ok: true, data: msg.data, source: msg.source, fetchedAt: msg.fetchedAt } : { ok: false, error: String(msg.error || 'unavailable') });
  });
  data.listen();
  return true;
}

/** Asks the host for a resource. Always resolves: { ok, data, source, fetchedAt } or { ok: false, error }. */
export function request (resource, params) {
  if (!data) return Promise.resolve({ ok: false, error: 'no-channel' });
  const id = 'r' + (++counter);
  return new Promise((resolve) => {
    const timer = setTimeout(() => { pending.delete(id); resolve({ ok: false, error: 'no-answer' }); }, ANSWER_MS);
    pending.set(id, { resolve, timer });
    data.sendData({ v: 0, kind: 'request', id, resource, params });
  });
}
