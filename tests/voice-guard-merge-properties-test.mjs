// Same-voice merging (mergeSameVoices, voiceSamples, centroidsOf in src/engine/voice-guard.js) as properties over seeded random transcripts.
// Speech time is conserved, output is time-ordered with no touching same-speaker pieces, input is not mutated, and a higher threshold never merges more.
import assert from 'node:assert/strict';
const V = await import(new URL('../src/engine/voice-guard.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 777;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const total = (segs) => segs.reduce((a, s) => a + s.end - s.start, 0);
const unit2 = (deg) => Float32Array.from([Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)]);
const names = ['A', 'B', 'C', 'D'];

const mk = () => {
  const segs = [];
  let t = 0;
  for (let i = 0; i < 12; i++) { const d = 0.5 + rnd() * 6; segs.push({ start: t, end: t + d, speaker: names[Math.floor(rnd() * 4)], text: 't' + i }); t += d + (rnd() < 0.5 ? 0 : 0.3); }
  return segs;
};
const cent = new Map([['A', unit2(0)], ['B', unit2(10)], ['C', unit2(80)], ['D', unit2(95)]]);

let conserved = 0, sortedOk = 0, noTouch = 0, mutated = 0, monotone = 0, runs = 0;
for (let k = 0; k < 100; k++) {
  const segs = mk(), copy = JSON.stringify(segs);
  const r = V.mergeSameVoices([...segs].reverse(), cent, 0.9); // input in the wrong order on purpose
  runs++;
  if (Math.abs(total(r.segments) - total(segs)) < 1e-9) conserved++;
  if (r.segments.every((s, i) => !i || s.start >= r.segments[i - 1].start)) sortedOk++;
  if (r.segments.every((s, i) => !i || !(s.speaker === r.segments[i - 1].speaker && s.start - r.segments[i - 1].end < 1e-6))) noTouch++;
  if (JSON.stringify(segs) !== copy) mutated++;
  const lo = V.mergeSameVoices(segs, cent, 0.5).merged.length, hi = V.mergeSameVoices(segs, cent, 0.99).merged.length;
  if (hi <= lo) monotone++;
}
ok(conserved === runs, 'merging two voices never adds or removes speech time');
ok(sortedOk === runs, 'the result is in time order even when the input was in reverse');
ok(noTouch === runs, 'no two touching pieces of one speaker are left in the result');
ok(mutated === 0, 'the input segments are not changed');
ok(monotone === runs, 'a stricter threshold never merges more voices than a looser one');

// the voices at 0/10 degrees and 80/95 degrees pair up; the two pairs stay apart at 0.9
{
  const segs = [{ start: 0, end: 5, speaker: 'A' }, { start: 5, end: 8, speaker: 'B' }, { start: 8, end: 20, speaker: 'C' }, { start: 20, end: 22, speaker: 'D' }];
  const r = V.mergeSameVoices(segs, cent, 0.9);
  ok(r.merged.length === 2 && r.merged.every((m) => m.similarity >= 0.9), 'two close pairs merge into two people (similarity reported)');
  ok(r.segments.map((s) => s.speaker).join() === 'A,C' && r.segments[0].end === 8 && r.segments[1].end === 22, 'the person with more speech keeps the name and the pieces join up');
  ok(r.merged.every((m) => (m.from === 'B' && m.into === 'A') || (m.from === 'D' && m.into === 'C')), 'merged entries name the dropped and kept speaker');
  ok(V.mergeSameVoices(segs, cent, 1.01).merged.length === 0, 'a threshold above any possible similarity merges nothing');
  ok(V.mergeSameVoices(segs, new Map(), 0.5).segments.length === 4, 'speakers without a fingerprint are left alone');
}

// voiceSamples: at most perSpeaker stretches, longest first, always inside the source segment, at most maxS long
{
  const segs = [];
  for (let i = 0; i < 12; i++) segs.push({ start: i * 20, end: i * 20 + 1 + i * 0.7, speaker: 'A' });
  segs.push({ start: 300, end: 350, speaker: 'A' }, { start: 400, end: 400.5, speaker: 'B' }, { start: 410, end: 430, speaker: 'Unknown' });
  const s = V.voiceSamples(segs);
  const a = s.get('A');
  ok(a.length === V.SAMPLES_PER_SPEAKER && a.every((x) => x.length === 1), 'each speaker gets at most the per-speaker number of stretches');
  ok(a.every(([x]) => x.end - x.start <= V.SAMPLE_MAX_S + 1e-9) && a[0][0].start === 323 && a[0][0].end === 327, 'a very long turn is cut to its middle four seconds');
  ok(!s.has('B') && !s.has('Unknown'), 'a too-short speaker and Unknown get no samples');
  const dur = a.map(([x]) => x.end - x.start);
  ok(dur.every((d, i) => !i || d <= dur[i - 1] + 1e-9), 'stretches are listed longest first');
}

// centroidsOf: embeddings are consumed in order; a speaker with no embeddings gets no centroid; the result is unit length
{
  const samples = new Map([['A', [[{}], [{}]]], ['B', [[{}]]], ['C', [[{}]]]]);
  const c = V.centroidsOf(samples, [Float32Array.from([3, 0]), Float32Array.from([1, 0]), Float32Array.from([0, 2])]);
  ok(c.size === 2 && !c.has('C'), 'a speaker with no embedding left gets no centroid');
  ok(Math.abs(Math.hypot(...c.get('A')) - 1) < 1e-6 && c.get('A')[0] > 0.999, 'the centroid of A is the unit mean direction of its two embeddings');
  ok(Math.abs(c.get('B')[1] - 1) < 1e-6, 'B takes the third embedding (they are consumed in speaker order)');
}

console.log(`\n${pass} checks passed`);
