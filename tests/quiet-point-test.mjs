// Finding the pause between two sentences that follow each other closely (src/lib/seek.js quietPoint): the quietest 10 ms step of the span,
// for float and 16-bit samples, and null when the span is too short or outside the audio.
import assert from 'node:assert/strict';
import { quietPoint } from '../src/lib/seek.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const rate = 16000;

const loud = new Float32Array(rate).fill(0.5); // one second of constant "speech"
for (let i = 8000; i < 8800; i++) loud[i] = 0; // a 50 ms dip, 0.50 s to 0.55 s
const dip = quietPoint(loud, rate, 0, 1);
ok(dip >= 0.5 && dip <= 0.55, `the quiet point lies inside the dip (${dip.toFixed(3)} s)`);
ok(quietPoint(loud, rate, 0.3, 0.8) >= 0.5 && quietPoint(loud, rate, 0.3, 0.8) <= 0.55, 'a narrower span around the dip finds it too');

const s16 = new Int16Array(rate).fill(16000);
for (let i = 4000; i < 4800; i++) s16[i] = 0;
const dip16 = quietPoint(s16, rate, 0, 1, 1 / 32768);
ok(dip16 >= 0.25 && dip16 <= 0.3, `16-bit samples work with a scale (${dip16.toFixed(3)} s)`);

ok(quietPoint(loud, rate, 0.3, 0.31) === null, 'a span shorter than three steps gives null');
ok(quietPoint(loud, rate, 0.5, 0.5) === null, 'an empty span gives null');
ok(quietPoint(loud, rate, 2, 3) === null, 'a span past the end of the audio gives null');
ok(quietPoint(new Float32Array(0), rate, 0, 1) === null, 'no samples gives null');
const part = quietPoint(loud, rate, -5, 0.2);
ok(part !== null && part >= 0 && part <= 0.2, 'a span that starts before zero is clipped to the audio');
const flat = quietPoint(new Float32Array(rate), rate, 0.2, 0.4);
ok(flat >= 0.2 && flat <= 0.4, 'silence anywhere still returns a point inside the span');

console.log(`\n${pass} checks passed`);
