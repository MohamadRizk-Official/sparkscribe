// src/lib/fetch-progress.js: what the main test does not reach. A response with no streaming body is read in one piece and
// reported once; a download that fails before any byte arrives keeps its own error; withTimeout passes a failure of the
// wrapped promise through, and only calls onTimeout when the time really ran out.
import assert from 'node:assert/strict';
import { fetchBlobURL, withTimeout, StallError } from '../src/lib/fetch-progress.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// no body.getReader: the whole file arrives with arrayBuffer()
const whole = new Uint8Array([9, 8, 7, 6]);
const progress = [];
const fetchWhole = async () => ({ ok: true, status: 200, headers: new Headers({ 'content-length': '4' }), body: null, arrayBuffer: async () => whole.buffer });
const url = await fetchBlobURL('https://example.test/a.wav', 'audio/wav', { fetchImpl: fetchWhole, onProgress: (g, t) => progress.push([g, t]) });
ok(url.startsWith('blob:') && JSON.stringify(progress) === '[[4,4]]', 'a response without a streaming body is read whole and reported once');
const blob = await (await fetch(url)).blob();
ok(blob.type === 'audio/wav' && blob.size === 4, 'the blob has the requested type and size');

// a network failure keeps its own message (it is not a stall)
const boom = new TypeError('network down');
const err = await fetchBlobURL('https://example.test/b.wav', 'audio/wav', { fetchImpl: async () => { throw boom; } }).catch((e) => e);
ok(err === boom && !(err instanceof StallError), 'a failed request rejects with its own error, not a stall');

// the request gets an abort signal so a stall can cancel it
let signal = null;
await fetchBlobURL('https://example.test/c.wav', 'audio/wav', { fetchImpl: async (u, o) => { signal = o.signal; return fetchWhole(); } });
ok(signal && signal.aborted === false, 'the request carries an abort signal, left alone after a finished download');

// withTimeout
let called = false;
const failing = await withTimeout(Promise.reject(new Error('inner failure')), 200, 'late', () => { called = true; }).catch((e) => e);
ok(failing.message === 'inner failure' && !(failing instanceof StallError), 'a failure of the wrapped promise passes through unchanged');
await new Promise((r) => setTimeout(r, 250));
ok(called === false, 'onTimeout is not called when the promise settled in time (the timer is cleared)');

console.log(`\n${pass} checks passed`);
