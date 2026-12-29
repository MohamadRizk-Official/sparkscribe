// decodeLowRate (src/lib/sentence-timing.js) is the old name kept for recordings saved before envelopes existed:
// it must stay the very same function as decodeForTiming, and both must give null with no audio to decode.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./vite-env-hook.mjs', import.meta.url);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const S = await import(new URL('../src/lib/sentence-timing.js', import.meta.url).href);

ok(S.decodeLowRate === S.decodeForTiming, 'the old name is the same function as the new one');
ok(S.RATE === 16000, 'the timing rate is 16 kHz');
ok(await S.decodeLowRate(null) === null && await S.decodeForTiming(undefined) === null, 'no blob gives null');
ok(await S.decodeForTiming({ size: 151e6, arrayBuffer: async () => { throw new Error('must not be read'); } }) === null, 'a blob over 150 MB gives null without being read');
ok(typeof OfflineAudioContext === 'undefined' && await S.decodeForTiming({ size: 10, arrayBuffer: async () => new ArrayBuffer(10) }) === null, 'with no audio context in the browser, the answer is null');
console.log(`\n${pass} checks passed`);
