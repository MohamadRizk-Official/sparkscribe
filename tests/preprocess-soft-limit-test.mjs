// preprocess (src/engine/preprocess.js): a rare loud spike is soft-limited after the gain, never hard-clipped past full scale.
import assert from 'node:assert/strict';
import { preprocess } from '../src/engine/preprocess.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };

const N = 16000 * 10;
const make = () => {
  const x = new Float32Array(N);
  for (let i = 0; i < N; i++) x[i] = 0.01 * Math.sin(i / 7);
  x[N / 2] = 0.5; // one spike, far rarer than the 99.95th percentile
  return x;
};

const x = make();
const info = preprocess(x, { measured: { speechLevelDb: -40 } });
ok(info.gainDb > 0, 'a quiet recording is lifted');
ok(info.gainDb <= 24, 'the lift never goes above +24 dB');
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(x[i]));
ok(peak <= 1, 'after the gain no sample goes past full scale');
ok(peak > 0.9, 'the spike is squeezed into the 0.9 to 1.0 band instead of being flattened lower');
ok(Math.abs(x[N / 2 + 2000]) < 0.9, 'ordinary samples are not touched by the limiter');
ok(info.dcRemoved === true && info.highpassHz === 70, 'the report says DC was removed and the high-pass is 70 Hz');

// a signal that is already at the target level needs no gain, and says so
const y = new Float32Array(N);
for (let i = 0; i < N; i++) y[i] = 0.1 * Math.sin(i / 7);
const info2 = preprocess(y, { measured: { speechLevelDb: -20 } });
ok(info2.gainDb === 0, 'speech already near -20 dB gets a gain of exactly 0');

console.log(`\n${pass} checks passed`);
