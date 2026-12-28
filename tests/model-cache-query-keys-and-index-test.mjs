// chunkedCache (src/engine/model-cache.js): part keys for URLs that already have a query, the index entry's headers, and replacing an old entry.
import assert from 'node:assert/strict';

const store = new Map();
globalThis.caches = {
  open: async () => ({
    match: async (k) => store.get(String(k))?.clone(),
    put: async (k, r) => { store.set(String(k), r.clone()); },
    delete: async (k) => store.delete(String(k)),
  }),
};
const { chunkedCache } = await import(new URL('../src/engine/model-cache.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const bytes = (n, v = 7) => new Uint8Array(n).fill(v);
// a part size of four bytes (the option) stands in for the real 128 MiB limit, so small bodies are split into parts
const cache = chunkedCache('t', { partBytes: 4 });

// a URL that already has a query gets its part number appended with "&", one without gets "?"
await cache.put('https://x.test/m.onnx?download=1', new Response(bytes(10)));
const keys = [...store.keys()];
ok(keys.includes('https://x.test/m.onnx?download=1&sparkscribe-part=0'), 'a part key follows an existing query with &');
ok(keys.includes('https://x.test/m.onnx?download=1&sparkscribe-part=2'), 'ten bytes in parts of four make three parts (0, 1, 2)');
ok(!keys.includes('https://x.test/m.onnx?download=1&sparkscribe-part=3'), 'no fourth part is written');
ok(keys.includes('https://x.test/m.onnx?download=1'), 'the index entry sits under the original key');

await cache.put('https://x.test/plain.bin', new Response(bytes(5)));
ok(store.has('https://x.test/plain.bin?sparkscribe-part=1'), 'a key without a query gets ? before the part number');

const index = store.get('https://x.test/m.onnx?download=1');
ok(index.headers.get('x-sparkscribe-parts') === '3' && index.headers.get('x-sparkscribe-size') === '10', 'the index records the part count and the total size');
ok(index.headers.get('content-length') === '0', 'the index entry is empty and says so');

const back = await cache.match('https://x.test/m.onnx?download=1');
ok(back.status === 200 && (await back.arrayBuffer()).byteLength === 10, 'the parts come back as one 10 byte response');
const h = back.headers;
ok(h.get('content-length') === '10' && !h.has('x-sparkscribe-parts') && !h.has('x-sparkscribe-size'), 'the response carries its real length and none of the bookkeeping headers');

// a Request-like key ({ url }) is accepted
ok((await cache.match({ url: 'https://x.test/m.onnx?download=1' }))?.status === 200, 'a request object with a url works as the key');

// storing a smaller version afterwards: nothing from the old parts can be matched
await cache.put('https://x.test/m.onnx?download=1', new Response(bytes(3, 9)));
const small = await cache.match('https://x.test/m.onnx?download=1');
const got = new Uint8Array(await small.arrayBuffer());
ok(got.length === 3 && got[0] === 9, 'a replaced entry returns the new bytes');

ok((await cache.match('https://x.test/never-stored')) === undefined, 'a file that was never stored is a miss');

console.log(`\n${pass} checks passed`);
