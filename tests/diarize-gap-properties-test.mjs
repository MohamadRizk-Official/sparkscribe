// Gap-finding helpers of src/engine/diarize.js (subtract, energyRuns, frameEnergy) as properties over seeded random inputs.
// Leftover pieces are disjoint, inside the run, clear of the speech and long enough; synthetic bursts of noise come back as runs at the right times.
import assert from 'node:assert/strict';
const D = await import(new URL('../src/engine/diarize.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 4242;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };

// ---- subtract
let inside = 0, disjoint = 0, clear = 0, long = 0, covered = 0, n = 0;
for (let k = 0; k < 200; k++) {
  const run = { start: Math.floor(rnd() * 10), end: 0 };
  run.end = run.start + 1 + rnd() * 30;
  const speech = [];
  for (let t = rnd() * 20, i = 0; i < 6; i++) { const d = rnd() * 6; speech.push({ start: t, end: t + d }); t += d + rnd() * 6; }
  const out = D.subtract(run, speech);
  n++;
  if (out.every((x) => x.start >= run.start - 1e-9 && x.end <= run.end + 1e-9)) inside++;
  if (out.every((x, i) => !i || x.start >= out[i - 1].end - 1e-9)) disjoint++;
  if (out.every((x) => speech.every((s) => s.end <= x.start + 1e-9 || s.start >= x.end - 1e-9))) clear++;
  if (out.every((x) => x.end - x.start >= D.MIN_GAP_SPEECH_S)) long++;
  // total of kept + removed pieces never exceeds the run (what is left plus what speech covers is the run, short bits dropped)
  const kept = out.reduce((a, x) => a + x.end - x.start, 0), cover = speech.reduce((a, s) => a + Math.max(0, Math.min(s.end, run.end) - Math.max(s.start, run.start)), 0);
  if (kept <= run.end - run.start - cover + 1e-6) covered++;
}
ok(inside === n, 'subtract: every leftover piece lies inside the run');
ok(disjoint === n, 'subtract: leftover pieces are in order and do not overlap');
ok(clear === n, 'subtract: no leftover piece overlaps any speech segment');
ok(long === n, 'subtract: leftover pieces are all at least the minimum gap long');
ok(covered === n, 'subtract: what is kept never exceeds the run minus the speech that covers it');
{
  const run = { start: 0, end: 10 };
  ok(D.subtract(run, []).length === 1 && D.subtract(run, [])[0].end === 10, 'subtract: no speech leaves the whole run');
  ok(D.subtract(run, [{ start: -5, end: 15 }]).length === 0, 'subtract: speech covering the run leaves nothing');
  const two = D.subtract(run, [{ start: 3, end: 4 }, { start: 3.5, end: 6 }]);
  ok(two.length === 2 && two[0].end === 3 && two[1].start === 6, 'subtract: overlapping speech segments are treated as one block');
}

// ---- energyRuns on synthetic audio: 100 ms frames, noise bursts at known times
const SR = D.SR;
const audio = new Float32Array(SR * 20);
let s2 = 99;
const noise = () => { s2 = (Math.imul(s2, 1103515245) + 12345) >>> 0; return (s2 / 2 ** 32) * 2 - 1; };
const burst = (a, b, amp) => { for (let i = Math.floor(a * SR); i < Math.floor(b * SR); i++) audio[i] = noise() * amp; };
burst(0, 20, 0.0005); // faint room noise everywhere
burst(3, 6, 0.3);
burst(10, 10.5, 0.3); // half a second: too short to count
burst(14, 18, 0.3);
const rms = D.frameEnergy(audio);
ok(rms.length === 200, 'frameEnergy: 20 s of audio gives 200 frames of 100 ms');
const runs = D.energyRuns(rms);
ok(runs.length === 2, 'energyRuns: two real bursts are found, the half-second one is dropped');
ok(Math.abs(runs[0].start - 3) <= 0.1 && Math.abs(runs[0].end - 6) <= 0.5 && Math.abs(runs[1].start - 14) <= 0.1, 'energyRuns: runs start where the bursts start');
ok(runs.every((r, i) => r.end > r.start && (!i || r.start >= runs[i - 1].end)), 'energyRuns: runs are time-ordered and do not overlap');
ok(D.energyRuns(D.frameEnergy(new Float32Array(SR * 5).fill(0.0005))).length === 0, 'energyRuns: steady faint noise is not speech');
const bridged = new Float32Array(audio); // a 300 ms dip inside speech does not split it
for (let i = Math.floor(4.4 * SR); i < Math.floor(4.7 * SR); i++) bridged[i] = 0;
ok(D.energyRuns(D.frameEnergy(bridged)).length === 2, 'energyRuns: a short dip (under 0.4 s) inside speech does not split the run');
const gapped = new Float32Array(audio);
for (let i = Math.floor(4.2 * SR); i < Math.floor(4.9 * SR); i++) gapped[i] = 0;
const gr = D.energyRuns(D.frameEnergy(gapped));
ok(gr.length === 3 && Math.abs(gr[0].end - 4.2) <= 0.2 && Math.abs(gr[1].start - 4.9) <= 0.2, 'energyRuns: a 0.7 s pause splits the burst into two runs, each about a second');

console.log(`\n${pass} checks passed`);
