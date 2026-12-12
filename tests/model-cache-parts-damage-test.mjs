// A model file stored in parts (src/engine/model-cache.js chunkedCache): a missing part, a part of the wrong length or an old
// index pointing at nothing is a miss (the file is downloaded again, never half-served); files at the part boundary,
// plain single-piece entries and the metadata of a joined file behave as the header comment describes.
// Cache Storage is replaced by a small stand-in kept in a Map.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const store = new Map();
const puts = [];
globalThis.caches = { open: async () => ({
  match: async (k) => store.get(k)?.clone(),
  put: async (k, r) => { puts.push(k); store.set(k, new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers })); },
  delete: async (k) => store.delete(k),
}) };
const { chunkedCache } = await import(new URL('../src/engine/model-cache.js', import.meta.url).href);

const URL1 = 'https://example.test/big.bin';
const bytes = (n) => new Uint8Array(n).map((_, i) => (i * 3) % 251);
const readAll = async (r) => new Uint8Array(await r.arrayBuffer());
const cache = chunkedCache('t', { partBytes: 4 });

// ---- a file stored in parts comes back whole, with the metadata of the joined file
await cache.put(URL1, new Response(bytes(10), { headers: { 'content-type': 'application/octet-stream' } }));
ok(store.size === 4, 'ten bytes with a part size of four are stored as three parts plus one index entry');
const joined = await cache.match(URL1);
ok((await readAll(joined)).join() === bytes(10).join(), 'the parts are joined back in order');
ok(joined.headers.get('content-length') === '10', 'the joined file reports its real length');
ok(!joined.headers.has('x-sparkscribe-parts') && !joined.headers.has('x-sparkscribe-size'), 'the bookkeeping headers are not passed on');
ok(joined.headers.get('content-type') === 'application/octet-stream', 'other headers of the stored file are kept');
ok(joined.status === 200, 'a joined file is a normal 200 response');

// ---- the index entry is written last, and an old set is cleared before a new one is written
puts.length = 0;
await cache.put(URL1, new Response(bytes(9)));
ok(puts.at(-1) === URL1 && puts.slice(0, -1).every((k) => /sparkscribe-part=\d$/.test(k)), 'the index entry is written after all the parts, so a half-written set is never matched');
ok((await readAll(await cache.match(URL1))).length === 9, 'storing the file again replaces the old one');

// ---- damage: every case is a miss, not an error and not wrong bytes
await cache.put(URL1, new Response(bytes(10)));
store.delete(`${URL1}?sparkscribe-part=1`);
ok(await cache.match(URL1) === undefined, 'a missing part makes the whole file a miss');

await cache.put(URL1, new Response(bytes(10)));
store.set(`${URL1}?sparkscribe-part=2`, new Response(bytes(1)));   // 2 bytes were expected in the last part
ok(await cache.match(URL1) === undefined, 'a part of the wrong length makes the joined size differ from the recorded size: a miss');

await cache.put(URL1, new Response(bytes(10)));
store.delete(`${URL1}?sparkscribe-part=0`);
store.delete(`${URL1}?sparkscribe-part=1`);
store.delete(`${URL1}?sparkscribe-part=2`);
ok(await cache.match(URL1) === undefined, 'an index entry with all its parts gone is a miss');
ok(await cache.match('https://example.test/never-stored.bin') === undefined, 'a file that was never stored is a miss');

// ---- small files and the part boundary
store.clear();
await cache.put(URL1, new Response(bytes(4), { headers: { 'content-length': '4' } }));
ok(store.size === 1, 'a file that declares a length within one part is stored as a single entry');
ok((await readAll(await cache.match(URL1))).join() === bytes(4).join(), 'and read back unchanged');
store.clear();
await cache.put(URL1, new Response(bytes(4)));
ok(store.size === 1, 'a file of exactly one part with no declared length is also stored in one piece');
store.clear();
await cache.put(URL1, new Response(bytes(5)));
ok(store.size === 3, 'one byte over a part needs two parts and an index');
ok(await cache.has(URL1) === true && await cache.has('https://example.test/other.bin') === false, 'has() sees the index entry without reading the parts');

// ---- a URL that already has a query keeps it and adds the part number with &
store.clear();
await cache.put('https://example.test/m.bin?v=2', new Response(bytes(6)));
ok([...store.keys()].some((k) => k === 'https://example.test/m.bin?v=2&sparkscribe-part=0'), 'parts of a URL that already has a query are told apart with "&"');
ok((await readAll(await cache.match('https://example.test/m.bin?v=2'))).length === 6, 'and still join back');
ok((await readAll(await cache.match({ url: 'https://example.test/m.bin?v=2' }))).length === 6, 'a request object is accepted in place of a URL string');
console.log(`${pass} checks passed`);
