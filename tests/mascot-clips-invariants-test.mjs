// Every keyframed mascot clip in CLIPS (src/mascot/motion.js) is well formed: sorted key times, full finite poses, sane duration and ends.
import assert from 'node:assert/strict';
const M = await import(new URL('../src/mascot/motion.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };

// side-aware clips are functions of the side (+1 / -1); the rest are plain clip objects
const clips = [];
for (const [name, c] of Object.entries(M.CLIPS)) {
  if (typeof c === 'function') for (const s of [1, -1]) clips.push([`${name}(${s})`, c(s)]);
  else clips.push([name, c]);
}
ok(clips.length >= 22 && Object.keys(M.CLIPS).includes('hop') && Object.keys(M.CLIPS).includes('getUp'), `the clip table is populated (${clips.length} clips to check)`);

const bad = (fn) => clips.filter(([, c]) => !fn(c)).map(([n]) => n);
const list = (a) => a.join(', ') || 'none';

let w = bad((c) => Array.isArray(c.keys) && c.keys.length >= 2);
ok(!w.length, `every clip has at least two keys (bad: ${list(w)})`);
w = bad((c) => c.keys.every((k, i) => i === 0 || k.t > c.keys[i - 1].t));
ok(!w.length, `key times are strictly increasing (bad: ${list(w)})`);
w = bad((c) => c.keys[0].t === 0);
ok(!w.length, `every clip starts at time 0 (bad: ${list(w)})`);
w = bad((c) => c.dur === c.keys.at(-1).t && c.dur > 0.3 && c.dur < 6);
ok(!w.length, `duration is the last key time, between 0.3 and 6 seconds (bad: ${list(w)})`);
w = bad((c) => c.keys.every((k) => k.p instanceof Float32Array && k.p.length === M.CH.length));
ok(!w.length, `every key holds a full pose with one value per channel (bad: ${list(w)})`);
w = bad((c) => c.keys.every((k) => k.p.every(Number.isFinite)));
ok(!w.length, `no key holds NaN or Infinity (bad: ${list(w)})`);

// sampled curves stay finite and never leave the range of their keys by more than a small margin (smooth Hermite curves)
const out = new Float32Array(M.CH.length);
let worst = 0, nonFinite = 0;
for (const [, c] of clips) {
  for (let t = 0; t <= c.dur + 0.1; t += 0.01) {
    M.sampleClip(c, t, out);
    for (let j = 0; j < M.CH.length; j++) {
      if (!Number.isFinite(out[j])) { nonFinite++; continue; }
      const vals = c.keys.map((k) => k.p[j]);
      const over = Math.max(out[j] - Math.max(...vals), Math.min(...vals) - out[j], 0);
      if (over > worst) worst = over;
    }
  }
}
ok(nonFinite === 0, 'sampling every clip every 10 ms gives only finite numbers');
ok(worst < 0.3, `no channel strays far outside the range of its own keys (worst ${worst.toFixed(3)})`);

// the clip that ends with a snap hands over without a fade-out; the others fade out
const snaps = clips.filter(([, c]) => c.snapEnd).map(([n]) => n).sort();
ok(snaps.includes('spin') && snaps.includes('celebrate') && snaps.includes('getUp(1)') && !snaps.includes('hop'), `spin, celebrate and getUp snap at their end, hop does not (${list(snaps)})`);

// side-aware clips give a separate, mirrored clip per side with the same timing
for (const name of ['perchCheer', 'perchAww', 'getUp']) {
  const [a, b] = [M.CLIPS[name](1), M.CLIPS[name](-1)];
  ok(a !== b && a.dur === b.dur && a.keys.every((k, i) => k.t === b.keys[i].t), `${name}: the two sides share their timing`);
  ok(a.keys.some((k, i) => k.p.some((v, j) => v !== b.keys[i].p[j])), `${name}: the poses differ between the sides`);
}
const pk = M.CLIPS.perchCheer(1).keys[2].p, pm = M.CLIPS.perchCheer(-1).keys[2].p;
ok(Math.abs(pm[M.K.aRz] - -pk[M.K.aLz]) < 1e-5 && Math.abs(pm[M.K.roll] + pk[M.K.roll]) < 1e-5, 'perchCheer(-1) is the exact mirror image of perchCheer(1)');

console.log(`\n${pass} checks passed`);
