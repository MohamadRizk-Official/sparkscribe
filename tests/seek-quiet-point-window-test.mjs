// quietPoint (src/lib/seek.js): the window it searches, and how 16-bit samples are scaled.
import assert from 'node:assert/strict';
import { quietPoint } from '../src/lib/seek.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const rate = 1600;
const dip = new Float32Array(rate).fill(0.5);
for (let i = 800; i < 880; i++) dip[i] = 0;
const at = quietPoint(dip, rate, 0, 1);
ok(at > 0.5 && at < 0.55, 'the quietest 10 ms step is found inside the silent stretch');
ok(quietPoint(dip, rate, 0, 0.01) === null, 'a window under three steps gives null');
ok(quietPoint(dip, rate, -5, 99) === at, 'a window past either end is clipped to the samples');
const int16 = Int16Array.from(dip, (v) => Math.round(v * 32768));
ok(quietPoint(int16, rate, 0, 1, 1 / 32768) === at, 'scaled 16-bit samples give the same answer as float ones');
ok(quietPoint(new Float32Array(0), rate, 0, 1) === null, 'no samples give null');
console.log(`\n${pass} checks passed`);
