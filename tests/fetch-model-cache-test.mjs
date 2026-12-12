// Model files kept in the browser's Cache Storage (src/engine/fetch-model.js cachedModel): the second load comes from the cache
// without a download, a cached copy that fails its checksum is downloaded again and replaced, a download that fails its checksum
// is never cached, and a broken cache never stops the load. Cache Storage and fetch are replaced by stand-ins.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const good = new Uint8Array(500).map((_, i) => (i * 7) % 253);
const sha = createHash('sha256').update(good).digest('hex');
const URL1 = 'https://example.test/models/a.onnx';

// a Cache Storage that remembers responses by URL and can be told to misbehave
const store = new Map();
const flaky = { match: false, put: false };
globalThis.caches = { open: async () => ({
  match: async (k) => { if (flaky.match) throw new Error('storage unavailable'); return store.get(k)?.clone(); },
  put: async (k, r) => { if (flaky.put) throw new Error('quota exceeded'); store.set(k, new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers })); },
  delete: async (k) => store.delete(k),
}) };

let served = good;
let downloads = 0;
globalThis.fetch = async () => {
  downloads++;
  let sent = false;
  return { ok: true, status: 200, headers: new Headers({ 'content-length': String(served.length) }),
    body: { getReader: () => ({ read: async () => (sent ? { done: true } : (sent = true, { done: false, value: served }) ) }) } };
};
const { cachedModel } = await import(new URL('../src/engine/fetch-model.js', import.meta.url).href);
const same = (buf, want) => Buffer.from(buf).equals(Buffer.from(want));

const first = await cachedModel(URL1, sha);
ok(downloads === 1 && same(first, good), 'the first load downloads the file');
ok(store.has(URL1), 'a download that matches its checksum is stored in the cache');

const second = await cachedModel(URL1, sha);
ok(downloads === 1 && same(second, good), 'the second load comes from the cache without another download');

// a damaged cached copy: downloaded again and replaced by the good one
store.set(URL1, new Response(new Uint8Array(500).fill(9), { headers: { 'content-length': '500' } }));
const healed = await cachedModel(URL1, sha);
ok(downloads === 2 && same(healed, good), 'a cached copy that fails its checksum is downloaded again');
const after = new Uint8Array(await store.get(URL1).clone().arrayBuffer());
ok(same(after, good), 'and the good copy replaces the damaged one in the cache');

// a download that fails its checksum is refused and not kept
store.clear();
served = new Uint8Array(500).fill(1);
let err = null;
try { await cachedModel(URL1, sha); } catch (e) { err = e; }
ok(err && /a\.onnx did not match its checksum/.test(err.message), 'a download with the wrong checksum is refused, naming the file');
ok(!store.has(URL1), 'a refused download is not written to the cache');
served = good;

// a cache that cannot be read still lets the file load
flaky.match = true;
const unreadable = await cachedModel(URL1, sha);
ok(same(unreadable, good) && downloads === 4, 'a cache that throws on lookup falls back to downloading');
flaky.match = false;

// a cache that cannot be written (storage full) still hands the file over
store.clear();
flaky.put = true;
const unwritable = await cachedModel(URL1, sha);
ok(same(unwritable, good) && !store.has(URL1), 'a full cache is skipped: the file is still returned, just not stored');
console.log(`${pass} checks passed`);
