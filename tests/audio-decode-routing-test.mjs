// Which decoder decodeToMono16k (src/audio.js) uses: the browser's own for a short, small file with a readable header; FFmpeg when the file is
// longer than 15 minutes, bigger than 40 MB, unreadable, or when forced; and FFmpeg after a browser decode that failed. Also the fast path's
// result (mono 16 kHz samples and the duration) and that abortDecode is safe to call when nothing is running. The browser pieces are stand-ins,
// and FFmpeg cannot load in plain Node (its Node build is an empty module that throws), so a run that reaches it ends in an error; what is checked is which path was taken.
import assert from 'node:assert/strict';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

let probe = { duration: 60 }; // what the <audio> element reports; { error: true } = unreadable; { silent: true } = never answers
const revoked = [];
globalThis.URL.createObjectURL = () => 'blob:fake';
globalThis.URL.revokeObjectURL = (u) => revoked.push(u);
globalThis.document = { createElement: () => { const a = { preload: '', set src(v) { if (!v) return; queueMicrotask(() => { if (probe.error) a.onerror?.(); else if (!probe.silent) { a.duration = probe.duration; a.onloadedmetadata?.(); } }); } }; return a; } };
let decodeFails = false, decodes = 0, closed = 0, offlineArgs = null;
globalThis.window = { AudioContext: class { async decodeAudioData() { decodes++; if (decodeFails) throw new Error('unsupported codec'); return { duration: 2.5 }; } async close() { closed++; } } };
globalThis.OfflineAudioContext = class {
  constructor(...a) { offlineArgs = a; this.destination = {}; }
  createBufferSource() { return { connect() {}, start() {}, set buffer(b) { this.b = b; } }; }
  async startRendering() { return { getChannelData: (c) => (c === 0 ? new Float32Array(40000).fill(0.25) : null) }; }
};
globalThis.location = { origin: 'http://127.0.0.1:9' };
const warn = console.warn; console.warn = () => {};

const { decodeToMono16k, abortDecode, SAMPLE_RATE } = await import('../src/audio.js');
const file = (size = 1000) => ({ size, name: 'lecture.mp3', arrayBuffer: async () => new ArrayBuffer(8) });
const run = async (f, opts) => {
  const status = []; let result = null, error = null;
  try { result = await decodeToMono16k(f, (s) => status.push(s), opts); } catch (e) { error = e; }
  return { status, result, error };
};

ok(SAMPLE_RATE === 16000, 'the target rate is 16 kHz');
ok(abortDecode() === undefined, 'abortDecode with nothing running does nothing');

let r = await run(file());
ok(r.error === null && r.status[0] === 'Decoding audio…', 'a short small file is decoded by the browser');
ok(r.result.samples instanceof Float32Array && r.result.samples.length === 40000 && r.result.duration === 2.5, 'the result is the samples of the first channel and the duration of the decoded audio');
ok(offlineArgs[0] === 1 && offlineArgs[1] === 40000 && offlineArgs[2] === 16000, 'it renders one channel at 16 kHz, long enough for the whole duration');
ok(closed === 1 && revoked.length === 1, 'the probing context is closed and the file URL released');

decodes = 0;
r = await run(file(), { forceFFmpeg: true });
ok(decodes === 0 && !r.status.includes('Decoding audio…') && r.error, 'forceFFmpeg skips the browser decoder');

probe = { duration: 15 * 60 };
decodes = 0;
r = await run(file());
ok(decodes === 1 && r.error === null, 'exactly 15 minutes still uses the browser');
probe = { duration: 15 * 60 + 1 };
decodes = 0;
r = await run(file());
ok(decodes === 0 && r.status[0] !== 'Decoding audio…', 'a second over 15 minutes goes straight to FFmpeg');
probe = { duration: 60 };
decodes = 0;
r = await run(file(40e6));
ok(decodes === 1 && r.error === null, 'a file of exactly 40 MB still uses the browser');
decodes = 0;
r = await run(file(40e6 + 1));
ok(decodes === 0 && r.error, 'a file over 40 MB goes straight to FFmpeg');
probe = { error: true };
decodes = 0;
r = await run(file());
ok(decodes === 0 && r.error, 'a file whose header the browser cannot read goes to FFmpeg');
probe = { duration: Infinity };
decodes = 0;
r = await run(file());
ok(decodes === 0 && r.error, 'a duration that is not a finite number goes to FFmpeg (a live stream or a broken header)');
probe = { duration: 60 };
decodeFails = true; decodes = 0;
r = await run(file());
ok(decodes === 1 && r.status[0] === 'Decoding audio…' && r.error && closed >= 2, 'when the browser decode fails FFmpeg is tried next, and the context is still closed');
decodeFails = false;
r = await run(file());
ok(r.error === null, 'a failed converter load does not leave the next file stuck: the browser path still works');
decodes = 0;
r = await run(file(), { forceFFmpeg: true });
ok(r.error && decodes === 0, 'and the converter is tried again for the next file (the failed load is not remembered)');

console.warn = warn;
console.log(`\n${pass} checks passed`);
process.exit(0);
