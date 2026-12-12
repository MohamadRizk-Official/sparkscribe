// The quality rating of a recording (src/engine/preprocess.js analyzeAudio) tier by tier: which measurement gives "fair" and
// which gives "difficult", and the gain limits of preprocess (never louder than +24 dB or quieter than -6 dB, nothing past
// full scale). Signals are built from a tone in bursts so the speech level, background level and clipping are known.
import assert from 'node:assert/strict';
const { analyzeAudio, preprocess } = await import(new URL('../src/engine/preprocess.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

const SR = 16000;
// 220 Hz tone, 0.4 s on / 0.4 s off, at `amp`, over low-level pseudo-random noise (`noise`), with a pair of full-scale
// samples every `clipEvery` samples when asked
const make = (seconds, amp, { noise = 0, clipEvery = 0 } = {}) => {
  const x = new Float32Array(seconds * SR);
  let seed = 1;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };
  for (let i = 0; i < x.length; i++) {
    const on = Math.floor(i / (0.4 * SR)) % 2 === 0;
    x[i] = (on ? amp * Math.sin((2 * Math.PI * 220 * i) / SR) : 0) + noise * rand();
  }
  if (clipEvery) for (let i = 0; i + 1 < x.length; i += clipEvery) { x[i] = 1; x[i + 1] = 1; }
  return x;
};
const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// ---- loudness tiers
let a = analyzeAudio(make(4, 0.3));
ok(a.rating === 'good' && a.issues.length === 0, 'a clear, well-recorded tone is rated good with no issues');
a = analyzeAudio(make(4, 0.02));
ok(a.rating === 'fair' && a.issues.join() === 'Quiet recording', 'speech a little below -35 dB is "fair" and called quiet');
a = analyzeAudio(make(4, 0.004));
ok(a.rating === 'difficult' && a.issues.join() === 'Very quiet recording', 'speech below -45 dB is "difficult" and called very quiet');

// ---- background noise tiers
a = analyzeAudio(make(4, 0.1, { noise: 0.02 }));
ok(a.rating === 'fair' && a.issues.join() === 'Some background noise', 'speech about 20 dB above the background is "fair": some background noise');
ok(a.measured.snrDb >= 10 && a.measured.snrDb < 22, 'the measured signal-to-noise ratio sits in the 10 to 22 dB band');
a = analyzeAudio(make(4, 0.05, { noise: 0.2 }));
ok(a.rating === 'difficult' && a.issues.includes('Strong background noise'), 'speech barely above the background is "difficult": strong background noise');
ok(a.measured.snrDb < 10, 'the measured signal-to-noise ratio is under 10 dB');

// ---- clipping tiers
a = analyzeAudio(make(4, 0.3, { clipEvery: 500 }));
ok(a.rating === 'fair' && a.issues.includes('Some distortion (clipping)') && !a.issues.includes('Heavy distortion (clipping)'), 'a few flat-topped samples (0.1% to 1%) are "fair": some distortion');
ok(a.measured.clippedPercent > 0.1 && a.measured.clippedPercent <= 1, 'the clipped share is measured in that band');
a = analyzeAudio(make(4, 0.3, { clipEvery: 50 }));
ok(a.rating === 'difficult' && a.issues.includes('Heavy distortion (clipping)'), 'more than 1% flat-topped samples is "difficult": heavy distortion');
const singles = make(4, 0.3);
for (let i = 0; i < singles.length; i += 20) singles[i] = 1;
ok(analyzeAudio(singles).issues.every((t) => !/clipping/.test(t)), 'isolated full-scale samples are peaks, not clipping (a flat top needs two in a row)');

// ---- the worst problem decides the rating
a = analyzeAudio(make(4, 0.05, { noise: 0.2, clipEvery: 500 }));
ok(a.rating === 'difficult' && a.issues.includes('Some distortion (clipping)') && a.issues.includes('Strong background noise'), 'a "fair" problem next to a "difficult" one: both are listed and the rating is the worse one');

// ---- preprocess gain limits
const quiet = make(4, 0.004);
const lifted = preprocess(quiet, analyzeAudio(make(4, 0.004)));
ok(lifted.gainDb > 0 && lifted.gainDb <= 24, `very quiet speech is lifted, by at most 24 dB (got ${lifted.gainDb} dB)`);
const loud = make(4, 0.9);
const lowered = preprocess(loud, analyzeAudio(make(4, 0.9)));
ok(lowered.gainDb < 0 && lowered.gainDb >= -6, `loud speech is lowered, by at most 6 dB (got ${lowered.gainDb} dB)`);
const spiky = make(4, 0.5);
for (let i = 0; i < spiky.length; i += 40) spiky[i] = 1;
preprocess(spiky, analyzeAudio(make(4, 0.5)));
ok(peak(spiky) <= 1 && spiky.every((v) => Number.isFinite(v)), 'after preprocessing no sample is past full scale and none is NaN');
const right = make(4, 0.1);
ok(preprocess(right, analyzeAudio(make(4, 0.1))).highpassHz === 70, 'preprocessing reports the 70 Hz high-pass it applied');
console.log(`${pass} checks passed`);
