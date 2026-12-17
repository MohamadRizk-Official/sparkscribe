// The browser test helpers (qa/e2e/lib.js) that do not need a page: makeWav builds a valid 16-bit mono WAV, runTests collects results without throwing, assert/eq report clearly, waitFor polls, knobs returns {} without the harness hook.
import assert from 'node:assert/strict';
const L = await import(new URL('../qa/e2e/lib.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// ---- makeWav
const file = L.makeWav(2, 8000);
const buf = await file.arrayBuffer();
const v = new DataView(buf);
const tag = (o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
ok(file.type === 'audio/wav' && file.name === 'qa-tone-2s.wav', 'the file is audio/wav and named after its length');
ok(tag(0) === 'RIFF' && tag(8) === 'WAVE' && tag(12) === 'fmt ' && tag(36) === 'data', 'the header has the RIFF, WAVE, fmt and data tags');
ok(v.getUint16(20, true) === 1 && v.getUint16(22, true) === 1 && v.getUint16(34, true) === 16, 'it is PCM, mono, 16 bits');
ok(v.getUint32(24, true) === 8000 && v.getUint32(28, true) === 16000 && v.getUint16(32, true) === 2, 'sample rate, byte rate and block align agree');
ok(v.getUint32(40, true) === 2 * 8000 * 2 && buf.byteLength === 44 + 2 * 8000 * 2 && v.getUint32(4, true) === buf.byteLength - 8, 'data and RIFF sizes match the real length');
const pcm = new Int16Array(buf, 44);
ok(pcm.length === 16000 && pcm.some((x) => x !== 0), 'two seconds at 8 kHz is 16,000 samples with sound in them');
ok(Math.max(...pcm) <= 8000 && Math.min(...pcm) >= -8000, 'the tone never exceeds 8000 (about a quarter of full scale)');
const long = await L.makeWav(4, 8000).arrayBuffer();
const lp = new Int16Array(long, 44);
ok(lp.slice(2 * 8000, 3 * 8000).every((x) => x === 0) && lp.slice(0, 8000).some((x) => x !== 0), 'every third second is silent, so decoders see pauses');
ok(L.makeWav().name === 'qa-tone-20s.wav' && (await L.makeWav().arrayBuffer()).byteLength === 44 + 20 * 16000 * 2, 'the default is 20 s at 16 kHz');

// ---- assert and eq
let err = null;
try { L.assert(false, 'nope'); } catch (e) { err = e; }
ok(err?.message === 'nope', 'assert throws its message when the condition is false');
ok(L.assert(1, 'fine') === undefined, 'assert does nothing when it holds');
err = null;
try { L.eq(1, 2, 'count'); } catch (e) { err = e; }
ok(err?.message === 'count: expected 2, got 1', 'eq reports expected and actual values');
err = null;
try { L.eq('a', 'a', 'same'); } catch (e) { err = e; }
ok(err === null, 'eq accepts equal values');
err = null;
try { L.eq({}, {}, 'objects'); } catch (e) { err = e; }
ok(err !== null, 'eq compares with ===, so two distinct objects differ');

// ---- runTests
const summary = await L.runTests([
  ['passes', async () => {}],
  ['passes with a note', async () => 'took the long road'],
  ['fails by assert', async () => L.assert(false, 'boom')],
  ['fails with a long error', async () => { throw new Error('x'.repeat(500)); }],
  ['fails with a non-error', async () => { throw 'plain text'; }],
]);
ok(summary.passed === 2 && summary.failed === 3 && summary.results.length === 5, 'runTests counts passes and failures and never throws');
ok(summary.results[0].ok === true && !('note' in summary.results[0]) && typeof summary.results[0].ms === 'number', 'a passing test has ok, a duration, and no note unless it returned one');
ok(summary.results[1].note === 'took the long road', 'what a test returns is kept as its note');
ok(summary.results[2].ok === false && summary.results[2].error === 'boom', 'a failing test keeps its error message');
ok(summary.results[3].error.length === 300, 'error text is cut to 300 characters');
ok(summary.results[4].error === 'plain text', 'a thrown string is kept as text');
ok((await L.runTests([])).passed === 0 && (await L.runTests([])).failed === 0, 'no tests give zero passed and zero failed');
const order = [];
await L.runTests([['a', async () => { await L.sleep(15); order.push('a'); }], ['b', async () => { order.push('b'); }]]);
ok(order.join() === 'a,b', 'tests run one after another, in order');

// ---- waitFor
let n = 0;
ok(await L.waitFor(() => ++n >= 3 && 'ready', { every: 1 }) === 'ready' && n === 3, 'waitFor polls until the predicate returns something truthy and returns it');
ok(await L.waitFor(async () => 7, { every: 1 }) === 7, 'an async predicate works too');
let calls = 0;
ok(await L.waitFor(() => { if (++calls < 3) throw new Error('not yet'); return true; }, { every: 1 }) === true, 'a predicate that throws counts as not ready yet');
err = null;
try { await L.waitFor(() => false, { timeout: 30, every: 5, what: 'the moon' }); } catch (e) { err = e; }
ok(err?.message === 'timeout waiting for the moon', 'it gives up with a message naming what it waited for');
err = null;
try { await L.waitFor(() => null, { timeout: 10, every: 2 }); } catch (e) { err = e; }
ok(err?.message === 'timeout waiting for condition', 'the default description is "condition"');

// ---- knobs
globalThis.window = {};
ok(JSON.stringify(L.knobs({ worker: 'fake' })) === '{}', 'knobs returns an empty object when the page has no QA harness hook (e.g. a production build)');
globalThis.window = { __qaKnobs: (k) => ({ got: k }) };
ok(L.knobs(1).got === 1, 'inside the harness it passes the settings on');
delete globalThis.window;
const t0 = performance.now();
await L.sleep(20);
ok(performance.now() - t0 >= 15, 'sleep waits');

console.log(`\n${pass} checks passed`);
