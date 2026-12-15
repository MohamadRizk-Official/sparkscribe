// decodeForTiming (src/lib/sentence-timing.js) against a stand-in OfflineAudioContext: the audio is decoded at 16 kHz, channels are averaged
// to mono, samples become clamped 16-bit numbers, and a blob that is too big, a small-memory device or a decoding failure give null.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const made = [];
let channels = [], failWith = null;
globalThis.OfflineAudioContext = class {
  constructor(ch, len, rate) { made.push({ ch, len, rate }); }
  async decodeAudioData(buf) {
    if (failWith) throw failWith;
    return { length: channels[0].length, numberOfChannels: channels.length, getChannelData: (c) => channels[c] };
  }
};
Object.defineProperty(globalThis, 'navigator', { value: { deviceMemory: 8 }, configurable: true, writable: true });
const { decodeForTiming, RATE } = await import('../src/lib/sentence-timing.js');
const blob = (size = 1000) => ({ size, arrayBuffer: async () => new ArrayBuffer(8) });

channels = [Float32Array.from([0, 0.5, -0.5, 1, -1])];
let r = await decodeForTiming(blob());
ok(r && r.rate === RATE && r.rate === 16000, 'the result carries the 16 kHz rate');
ok(made.length === 1 && made[0].ch === 1 && made[0].rate === 16000, 'decoding asks for a one-channel context at 16 kHz so the browser resamples');
ok(r.pcm instanceof Int16Array && r.pcm.length === 5, 'samples come back as 16-bit numbers, one per input sample');
ok(r.pcm[0] === 0 && r.pcm[1] === 16384 && r.pcm[2] === -16383, 'half scale is half of 32767, rounded (halves round up, so -0.5 gives -16383)');
ok(r.pcm[3] === 32767 && r.pcm[4] === -32767, 'full scale maps to ±32767');

channels = [Float32Array.from([4, -4, 0.1]), Float32Array.from([0, 0, 0.1])];
r = await decodeForTiming(blob());
ok(r.pcm[0] === 32767 && r.pcm[1] === -32768, 'values beyond full scale are clamped to the 16-bit range');
ok(r.pcm[2] === Math.round(0.1 * 32767), 'two channels are averaged into one');
channels = [Float32Array.from([1, 0]), Float32Array.from([-1, 0])];
r = await decodeForTiming(blob());
ok(r.pcm[0] === 0 && r.pcm[1] === 0, 'opposite channels cancel out');
channels = [new Float32Array(0)];
r = await decodeForTiming(blob());
ok(r && r.pcm.length === 0, 'an empty recording decodes to no samples rather than failing');

channels = [new Float32Array(4)];
ok(await decodeForTiming(blob(150e6 + 1)) === null && (await decodeForTiming(blob(150e6))) !== null, 'the size limit is 150 MB');
navigator.deviceMemory = 2;
ok(await decodeForTiming(blob(41e6)) === null, 'a big file on a device with under 4 GB is not decoded');
ok(await decodeForTiming(blob(39e6)) !== null, 'a smaller file is decoded there');
navigator.deviceMemory = 4;
ok(await decodeForTiming(blob(41e6)) !== null, 'at 4 GB a big file is decoded');
navigator.deviceMemory = undefined;
ok(await decodeForTiming(blob(100e6)) !== null, 'a device that does not report memory is treated as having plenty');
navigator.deviceMemory = 8;

failWith = new Error('bad audio');
ok(await decodeForTiming(blob()) === null, 'a file the browser cannot decode gives null instead of throwing');
failWith = null;
const broken = { size: 10, arrayBuffer: async () => { throw new Error('read failed'); } };
ok(await decodeForTiming(broken) === null, 'a file that cannot be read gives null');
ok(await decodeForTiming(undefined) === null && await decodeForTiming(0) === null, 'no blob gives null');

console.log(`\n${pass} checks passed`);
