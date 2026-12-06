// fetchBlobURL and withTimeout (src/lib/fetch-progress.js) with hand-made responses: progress numbers for a streamed and a non-streamed body, a failed status, a stalled download, and the timeout wrapper.
import assert from 'node:assert/strict';
const F = await import(new URL('../src/lib/fetch-progress.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const created = [];
URL.createObjectURL = (blob) => { created.push(blob); return `blob:test/${created.length}`; };
const response = (chunks, { len = null, status = 200, stream = true } = {}) => ({
  ok: status < 400, status,
  headers: { get: (h) => (h === 'content-length' ? len : null) },
  body: stream ? { getReader() { let i = 0; return { read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true }), cancel: async () => {} }; } } : undefined,
  arrayBuffer: async () => new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)).buffer,
});

const seen = [];
const url = await F.fetchBlobURL('u', 'application/x', { fetchImpl: async () => response([new Uint8Array(3), new Uint8Array(4)], { len: '7' }), onProgress: (g, t) => seen.push([g, t]) });
ok(url === 'blob:test/1', 'a finished download is returned as a blob: address');
ok(JSON.stringify(seen) === '[[3,7],[7,7]]', 'progress is reported after each chunk with the size from content-length');
ok(created[0].size === 7 && created[0].type === 'application/x', 'the blob holds every byte and has the type that was asked for');

const seen2 = [];
await F.fetchBlobURL('u', 't', { fetchImpl: async () => response([new Uint8Array(5)], { stream: false }), onProgress: (g, t) => seen2.push([g, t]) });
ok(JSON.stringify(seen2) === '[[5,0]]', 'without a streaming body, progress is reported once, with total 0 when the size is unknown');

await assert.rejects(F.fetchBlobURL('u', 't', { fetchImpl: async () => response([], { status: 404 }) }), (e) => e.message === 'Download failed (404).' && !(e instanceof F.StallError));
ok(true, 'a failed status is reported with its number, and is not a stall');

const hang = { ok: true, headers: { get: () => null }, body: { getReader: () => ({ read: () => new Promise(() => {}), cancel: async () => {} }) } };
await assert.rejects(F.fetchBlobURL('u', 't', { stallMs: 20, fetchImpl: async () => hang }), (e) => e instanceof F.StallError && /stopped/.test(e.message));
ok(true, 'a download that stops sending bytes ends with a clear StallError');

let timedOut = false;
await assert.rejects(F.withTimeout(new Promise(() => {}), 20, 'too slow', () => { timedOut = true; }), (e) => e instanceof F.StallError && e.message === 'too slow');
ok(timedOut, 'withTimeout rejects with the given message and runs the onTimeout callback');
ok(await F.withTimeout(Promise.resolve(5), 50, 'x') === 5, 'a promise that settles in time keeps its value');
await assert.rejects(F.withTimeout(Promise.reject(new Error('boom')), 50, 'x'), /boom/);
ok(true, 'a promise that fails in time keeps its own error');

console.log(`\n${pass} checks passed`);
