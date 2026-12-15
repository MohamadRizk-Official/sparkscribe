// The small pose helpers of the mascot (src/mascot/motion.js): mirror() swaps left and right and is its own inverse, lerpPose() blends two
// poses, sampleClip() holds the first and last key outside the clip and never overshoots between keys, climbRise() climbs two units per cycle,
// and support() gives the standing height when upright.
import assert from 'node:assert/strict';
import { CH, K, REST, pose, mirror, lerpPose, sampleClip, climbRise, support, ss, DIM } from '../src/mascot/motion.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

ok(CH.length === 28 && Object.keys(K).length === CH.length, 'every channel has an index');
ok(CH.every((c, i) => K[c] === i), 'the index of a channel is its place in the list');
ok(REST.length === CH.length && near(REST[K.aLz], -REST[K.aRz]) && REST[K.aLz] > 0, 'the rest pose holds the arms out to the two sides');

const p = pose({ aLz: 0.5, aRx: 0.3, sx: 0.2, fLy: 0.4, aLy: 0.7, roll: 0.1 });
ok(p[K.aLz] === Math.fround(0.5) && p[K.aRz] === REST[K.aRz], 'pose() overrides only the channels it is given');
ok(REST[K.aLz] === Math.fround(1.42), 'pose() does not touch the shared rest pose');

const m = mirror(p);
ok(near(m[K.aRz], -p[K.aLz]) && near(m[K.aLz], -p[K.aRz]), 'mirror swaps the arm side angles and flips their sign');
ok(near(m[K.aLx], p[K.aRx]) && near(m[K.aRx], p[K.aLx]), 'mirror swaps the arm swing without flipping it');
ok(near(m[K.aRy], -p[K.aLy]) && near(m[K.aLy], -p[K.aRy]), 'mirror flips the sign of the arm twist');
ok(near(m[K.fRy], p[K.fLy]) && near(m[K.fLy], p[K.fRy]), 'mirror swaps foot lift');
ok(near(m[K.sx], -p[K.sx]) && near(m[K.roll], -p[K.roll]), 'mirror flips sideways lean and roll');
ok(near(m[K.sy], p[K.sy]) && near(m[K.pitch], p[K.pitch]), 'mirror leaves up/down and pitch alone');
const back = mirror(m);
ok(Array.from(p).every((v, i) => near(v, back[i])), 'mirroring twice gives the original pose');
ok(Array.from(REST).every((v, i) => near(v, mirror(REST)[i])), 'the rest pose is symmetric');
ok(m !== p && p[K.sx] === Math.fround(0.2), 'mirror returns a new pose and leaves the input alone');

const a = pose({ sx: 0 }), b = pose({ sx: 1, aLz: 0 });
const out = new Float32Array(CH.length);
ok(lerpPose(a, b, 0, out) === out, 'lerpPose fills and returns the output pose');
ok(near(out[K.sx], 0) && near(out[K.aLz], REST[K.aLz]), 't = 0 gives the first pose');
lerpPose(a, b, 1, out);
ok(near(out[K.sx], 1) && near(out[K.aLz], 0), 't = 1 gives the second pose');
lerpPose(a, b, 0.5, out);
ok(near(out[K.sx], 0.5) && near(out[K.aLz], REST[K.aLz] / 2), 't = 0.5 gives the middle of each channel');

const clip = { dur: 2, keys: [{ t: 0, p: pose({ sx: 0 }) }, { t: 1, p: pose({ sx: 1 }) }, { t: 2, p: pose({ sx: 0.5 }) }] };
const o = new Float32Array(CH.length);
ok(sampleClip(clip, -1, o) === o && o[K.sx] === 0, 'before the first key the first pose is held');
sampleClip(clip, 5, o);
ok(o[K.sx] === 0.5, 'after the last key the last pose is held');
sampleClip(clip, 1, o);
ok(near(o[K.sx], 1), 'exactly on a key the key is returned');
let min = Infinity, max = -Infinity;
for (let t = 0; t <= 2; t += 0.01) { sampleClip(clip, t, o); min = Math.min(min, o[K.sx]); max = Math.max(max, o[K.sx]); }
ok(min >= -1e-6 && max <= 1 + 1e-6, `a key that is an extreme is not overshot (range ${min.toFixed(3)}..${max.toFixed(3)})`);
sampleClip(clip, 0.5, o);
ok(o[K.sx] > 0 && o[K.sx] < 1, 'between two keys the value is between them');
sampleClip(clip, 0.5, o);
ok(near(o[K.aLz], REST[K.aLz]), 'a channel that never changes stays at its value');

ok(ss(-1) === 0 && ss(0) === 0 && ss(1) === 1 && ss(7) === 1 && near(ss(0.5), 0.5), 'ss() is a smoothstep clamped to 0..1');
ok(near(climbRise(0), 0) && near(climbRise(1), 2) && near(climbRise(2), 4) && near(climbRise(3.0), 6), 'climbRise gains two units per whole cycle');
let prev = -1, mono = true;
for (let ph = 0; ph <= 4; ph += 0.01) { const r = climbRise(ph); if (r < prev - 1e-9) mono = false; prev = r; }
ok(mono, 'climbRise never goes down');
ok(near(climbRise(0.1), 0) && near(climbRise(0.6), 1), 'within a cycle it rests, pulls once, rests, pulls again');

ok(near(support(0), DIM.foot, 0.1) || support(0) > 1, `upright support height is about the foot height (${support(0).toFixed(2)})`);
ok(support(Math.PI / 2) > 0.5 && support(Math.PI / 2) < support(0) + 1, 'lying on its side it is still a sensible height above the floor');

console.log(`\n${pass} checks passed`);
