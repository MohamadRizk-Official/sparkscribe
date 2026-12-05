// Voice fingerprint sampling in src/engine/voice-guard.js: voiceSamples (which stretches), centroidsOf (average voice), constants.
import assert from 'node:assert/strict';
const V = await import(new URL('../src/engine/voice-guard.js', import.meta.url).href);

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; console.log('ok -', msg); };
const eq = (got, want, msg) => { assert.deepEqual(got, want, msg); pass++; console.log('ok -', msg); };

eq([V.SAMPLE_MIN_S, V.SAMPLE_MAX_S, V.SAMPLES_PER_SPEAKER, V.SAME_VOICE, V.MAX_PEOPLE, V.MIN_TALK_S], [1, 4, 8, 0.6, 4, 5], 'the tuned constants');

const seg = (start, end, speaker) => ({ start, end, speaker });
const segs = [seg(0, 0.5, 'A'), seg(1, 3, 'A'), seg(4, 12, 'A'), seg(12, 14, 'Unknown'), seg(14, 16, 'B'), seg(16, 20, 'B'), seg(20, 21, 'B')];
const samples = V.voiceSamples(segs);
eq([...samples.keys()], ['A', 'B'], 'only named speakers are sampled ("Unknown" is skipped)');
eq(samples.get('A'), [[{ start: 6, end: 10 }], [{ start: 1, end: 3 }]], 'stretches under 1 s are skipped; the rest are longest first; a long one is cut to its middle 4 s');
eq(samples.get('B'), [[{ start: 16, end: 20 }], [{ start: 14, end: 16 }], [{ start: 20, end: 21 }]], 'a 1 s stretch is long enough and is kept whole');
eq([...V.voiceSamples(segs, { perSpeaker: 1 }).get('A')], [[{ start: 6, end: 10 }]], 'perSpeaker keeps only the longest stretches');
eq([...V.voiceSamples(segs, { minS: 3 }).keys()], ['A', 'B'], 'minS raises the shortest stretch that counts');
eq(V.voiceSamples(segs, { minS: 3 }).get('B'), [[{ start: 16, end: 20 }]], 'with minS 3 only the 4 s stretch of B remains');
eq([...V.voiceSamples([])], [], 'no segments give no samples');

const emb = [Float32Array.from([1, 0]), Float32Array.from([0, 1]), Float32Array.from([3, 4]), Float32Array.from([3, 4]), Float32Array.from([3, 4])];
const c = V.centroidsOf(samples, emb);
const round = (v) => Array.from(v).map((x) => +x.toFixed(4));
eq(round(c.get('A')), [0.7071, 0.7071], 'a speaker\'s centroid is the normalised sum of their stretch fingerprints');
eq(round(c.get('B')), [0.6, 0.8], 'a centroid always has length 1');
const partial = V.centroidsOf(samples, [Float32Array.from([2, 0])]);
eq([...partial.keys()], ['A'], 'a speaker with no fingerprints gets no centroid');
eq(round(partial.get('A')), [1, 0], 'missing fingerprints are skipped when averaging');
ok(V.centroidsOf(new Map(), []).size === 0, 'no samples give no centroids');
console.log(`\n${pass} checks passed`);
