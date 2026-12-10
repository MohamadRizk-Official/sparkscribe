// Audio kept on this device (src/lib/audio-store.js) when the browser's database fails: it can not be opened, opening is
// blocked, a transaction errors or aborts, or the database is upgraded by another tab. The module promises "best
// effort": nothing throws, and every call answers as if there were no stored audio. The module caches its open database,
// so each case loads a fresh copy of it (a query string on the import) with its own IndexedDB stand-in.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const prefs = new Map();
globalThis.localStorage = { getItem: (k) => (prefs.has(k) ? prefs.get(k) : null), setItem: (k, v) => prefs.set(k, String(v)), removeItem: (k) => prefs.delete(k) };
Object.defineProperty(globalThis, 'navigator', { value: { storage: { persist: async () => true, estimate: async () => ({ usage: 1, quota: 2 }) } }, configurable: true, writable: true });
let n = 0;
const fresh = () => import(new URL(`../src/lib/audio-store.js?case=${++n}`, import.meta.url).href);
const file = (size = 10) => ({ size, name: 'a.mp3', type: 'audio/mpeg' });

// ---- the database cannot be opened
globalThis.indexedDB = { open() { const req = {}; setTimeout(() => req.onerror?.(), 0); return req; } };
let A = await fresh();
ok(await A.putAudio('k', file()) === false, 'open error: putAudio says false');
ok(await A.getAudio('k') === null && await A.hasAudio('k') === false, '…getAudio is null and hasAudio is false');
ok(await A.putEnvelope('k', new Uint8Array(3)) === false && await A.putAlign('k', [1]) === false, '…adding an envelope or word times says false');
ok(await A.rekeyAudio('a', 'b') === false, '…moving audio says false');
await A.deleteAudio(['k']); await A.clearAllAudio();
ok(true, '…deleting and clearing do nothing and do not throw');
const info = await A.audioStorageInfo();
ok(info.available === false && info.count === 0 && info.bytes === 0, '…the storage summary says it is unavailable and empty');
ok(info.quota.usage === 1 && info.quota.quota === 2, '…but still reports the browser\'s storage quota');

// ---- opening is blocked by another tab
globalThis.indexedDB = { open() { const req = {}; setTimeout(() => req.onblocked?.(), 0); return req; } };
A = await fresh();
ok(await A.getAudio('k') === null && (await A.audioStorageInfo()).available === false, 'blocked: treated like no database');

// ---- open throws
globalThis.indexedDB = { open() { throw new Error('SecurityError'); } };
A = await fresh();
ok(await A.putAudio('k', file()) === false, 'a browser that throws on open (strict privacy settings): false, no exception');

// ---- no IndexedDB at all
globalThis.indexedDB = undefined;
A = await fresh();
ok(await A.hasAudio('k') === false && (await A.audioStorageInfo()).available === false, 'no IndexedDB: the same');

// ---- a transaction that errors or aborts (storage full, quota)
const dbWith = (finish) => ({ open() {
  const req = { result: { createObjectStore() {}, transaction: () => { const tx = { objectStore: () => ({ put: (v, k) => ({ result: k }), get: () => ({ result: undefined }) }) }; setTimeout(() => finish(tx), 0); return tx; } } };
  setTimeout(() => { req.onupgradeneeded?.(); req.onsuccess?.(); }, 0);
  return req;
} });
globalThis.indexedDB = dbWith((tx) => tx.onerror?.());
A = await fresh();
ok(await A.putAudio('k', file()) === false, 'a transaction error: putAudio says false');
globalThis.indexedDB = dbWith((tx) => tx.onabort?.());
A = await fresh();
ok(await A.putAudio('k', file()) === false, 'a transaction abort (quota exceeded): false');
globalThis.indexedDB = dbWith((tx) => tx.oncomplete?.());
A = await fresh();
ok(await A.putAudio('k', file()) === true, 'the same stand-in with a completed transaction: true');

// ---- another tab upgrades the database: ours closes and the next call opens it again
let opens = 0, closed = 0;
const dbs = [];
globalThis.indexedDB = { open() {
  opens++;
  const result = { createObjectStore() {}, close: () => { closed++; }, transaction: () => { const tx = { objectStore: () => ({ get: () => ({ result: undefined }) }) }; setTimeout(() => tx.oncomplete?.(), 0); return tx; } };
  dbs.push(result);
  const req = { result };
  setTimeout(() => { req.onupgradeneeded?.(); req.onsuccess?.(); }, 0);
  return req;
} };
A = await fresh();
await A.getAudio('k'); await A.getAudio('k');
ok(opens === 1, 'the open database is reused between calls');
dbs[0].onversionchange();
ok(closed === 1, 'a version change from another tab closes our connection');
await A.getAudio('k');
ok(opens === 2, '…and the next call opens a new one');
console.log(`\n${pass} checks passed`);
