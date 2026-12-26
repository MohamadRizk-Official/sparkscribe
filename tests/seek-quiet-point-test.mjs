// quietPoint (src/lib/seek.js): the quietest 10 ms step in a window, used to split two sentences that run together.
import assert from 'node:assert/strict';
import { quietPoint, LEAD_S, sentenceAnchor, seekToSentence } from '../src/lib/seek.js';

let pass = 0;
const ok = (c, msg) => { assert.ok(c, msg); pass++; console.log('ok -', msg); };

const RATE = 16000;
const loud = new Float32Array(RATE).fill(0.5);
for (let i = 8000; i < 8800; i++) loud[i] = 0; // a 50 ms dip starting at 0.5 s
const q = quietPoint(loud, RATE, 0, 1);
ok(q > 0.5 && q < 0.55, `finds the dip inside the silent stretch (${q})`);
ok(quietPoint(loud, RATE, 0.6, 1) !== null, 'works on a window after the dip');
ok(quietPoint(loud, RATE, 0, 0.01) === null, 'a window under three steps gives null');
ok(quietPoint(new Float32Array(0), RATE, 0, 1) === null, 'no samples gives null');

// int16 samples: the scale argument brings them to the same loudness as floats
const i16 = Int16Array.from(loud, (v) => Math.round(v * 32767));
const q16 = quietPoint(i16, RATE, 0, 1, 1 / 32768);
ok(Math.abs(q16 - q) < 1e-9, 'int16 samples with a scale give the same point');

ok(quietPoint(loud, RATE, -5, 99) !== null, 'a window wider than the audio is clamped');
ok(LEAD_S > 0 && LEAD_S < 0.5, 'the seek lead is a small positive number of seconds');
ok(sentenceAnchor({ text: 'Hello there.', k: 0, words: [] }) === null, 'no word times gives no anchor');
ok(seekToSentence({ text: 'Hello there.', k: 0, words: null }) === null, 'no word times gives no seek point');

console.log(`\n${pass} checks passed`);
