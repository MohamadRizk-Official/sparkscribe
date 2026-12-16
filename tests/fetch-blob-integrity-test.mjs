// fetchBlobURL and withTimeout (src/lib/fetch-progress.js): downloaded bytes arrive unchanged, progress never goes back, no timer is left running.
// Hand-made fetch responses only; the blob URL is read back with node:buffer.
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
const { fetchBlobURL, withTimeout, StallError } = await import(new URL('../src/lib/fetch-progress.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const bytes = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7) % 256);
const streamed = (parts, headers = {}) => {
  let i = 0;
  return { ok: true, status: 200, headers: { get: (k) => headers[k.toLowerCase()] ?? null }, body: { getReader: () => ({ read: async () => (i < parts.length ? { done: false, value: parts[i++] } : { done: true }), cancel: async () => {} }) } };
};
const read = async (url) => new Uint8Array(await resolveObjectURL(url).arrayBuffer());

// ---- a streamed body in uneven chunks comes out byte for byte, with type kept
const seen = [];
const parts = [bytes.slice(0, 1), bytes.slice(1, 300), bytes.slice(300, 301), bytes.slice(301)];
let usedSignal = null;
const url = await fetchBlobURL('https://example.test/model.onnx', 'application/octet-stream', {
  onProgress: (got, total) => seen.push([got, total]),
  fetchImpl: async (u, init) => { usedSignal = init.signal; return streamed(parts, { 'content-length': '1000' }); },
});
ok(url.startsWith('blob:'), 'the result is a blob: URL');
const out = await read(url);
ok(out.length === 1000 && out.every((b, i) => b === bytes[i]), 'the bytes read back are identical to the bytes served');
ok(resolveObjectURL(url).type === 'application/octet-stream', 'the type given is the blob type');
ok(seen.length === 4 && seen.every(([, t]) => t === 1000), 'one progress call per chunk, each with the content-length total');
ok(seen.every(([g], i) => i === 0 || g > seen[i - 1][0]) && seen.at(-1)[0] === 1000, 'progress only grows and ends at the full size');
ok(usedSignal && usedSignal.aborted === false, 'fetch gets an abort signal, which is not triggered by a successful download');

// ---- unknown length and a body that cannot stream
const seen2 = [];
const url2 = await fetchBlobURL('x', 'audio/wav', { onProgress: (g, t) => seen2.push([g, t]), fetchImpl: async () => streamed([bytes.slice(0, 10)]) });
ok(seen2[0][1] === 0 && seen2[0][0] === 10, 'a missing content-length is reported as total 0');
const plain = { ok: true, status: 200, headers: { get: () => '1000' }, arrayBuffer: async () => bytes.buffer.slice(0) };
const seen3 = [];
const url3 = await fetchBlobURL('x', 'audio/wav', { onProgress: (g, t) => seen3.push([g, t]), fetchImpl: async () => plain });
ok(seen3.length === 1 && seen3[0][0] === 1000 && (await read(url3)).every((b, i) => b === bytes[i]), 'a response with no stream is read whole: one progress call, same bytes');
ok(url !== url2 && url2 !== url3, 'each download gets its own blob URL');

// ---- failures
let err = null;
try { await fetchBlobURL('x', 't', { fetchImpl: async () => ({ ok: false, status: 404, headers: { get: () => null } }) }); } catch (e) { err = e; }
ok(err && /404/.test(err.message) && !(err instanceof StallError), 'a failed status is an ordinary error naming the status, not a stall');
err = null;
try { await fetchBlobURL('x', 't', { fetchImpl: async () => { throw new TypeError('offline'); } }); } catch (e) { err = e; }
ok(err instanceof TypeError && err.message === 'offline', 'a network error from fetch is passed through unchanged');

// ---- withTimeout
const t0 = Date.now();
ok(await withTimeout(Promise.resolve(42), 5000, 'late') === 42 && Date.now() - t0 < 500, 'a promise that settles first wins at once (its timer is cleared, so the process can exit)');
let stopped = 0;
err = null;
try { await withTimeout(new Promise(() => {}), 30, 'too slow', () => { stopped++; }); } catch (e) { err = e; }
ok(err instanceof StallError && err.message === 'too slow' && stopped === 1, 'a promise that never settles rejects with a StallError carrying the message, and onTimeout runs once');
err = null;
try { await withTimeout(Promise.reject(new Error('boom')), 1000, 'late', () => { stopped++; }); } catch (e) { err = e; }
ok(err.message === 'boom' && stopped === 1, 'a rejection before the deadline is passed through and onTimeout does not run');

console.log(`\n${pass} checks passed`);
