// chunkedCache(...).has (src/engine/model-cache.js): "stored already?" answered from the entry (or its small index)
// without reading it, for a URL string or a request-like object, and false, not an error, when Cache Storage is broken.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const store = new Map(); const opened = []; let bodyReads = 0;
globalThis.caches = { open: async (name) => { opened.push(name); return {
  match: async (k) => { const r = store.get(k); return r ? { arrayBuffer: async () => { bodyReads++; return new ArrayBuffer(0); } } : undefined; },
  put: async (k, r) => { store.set(k, r); },
  delete: async (k) => store.delete(k),
}; } };
const { chunkedCache } = await import('../src/engine/model-cache.js');
const cache = chunkedCache('models-x');

const url = 'https://example.test/model.onnx';
ok(await cache.has(url) === false, 'nothing stored: has is false');
store.set(url, new Response('x'));
ok(await cache.has(url) === true, 'an entry stored under the URL: has is true');
ok(await cache.has({ url }) === true, 'a request-like object is looked up by its url');
ok(await cache.has('https://example.test/other.onnx') === false, 'a different file is not reported as stored');
ok(bodyReads === 0, 'looking only checks for the entry: its body is never read');
ok(opened.every((n) => n === 'models-x'), 'it asks the cache the instance was created for');

globalThis.caches = { open: async () => { throw new Error('Unexpected internal error'); } };
ok(await cache.has(url) === false, 'a broken Cache Storage means "not stored", not an error');
console.log(`\n${pass} checks passed`);
