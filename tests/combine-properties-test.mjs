// Properties of combineSpeakers (src/engine/combine.js) on generated inputs: the result never overlaps, stays inside the recording, names people
// SPEAKER_00, SPEAKER_01… in order of first appearance, never has more people than maxSpeakers, keeps unknown speech unknown, does not change its
// inputs, and gives the same answer twice. A fixed seed makes every run identical.
import assert from 'node:assert/strict';
import { combineSpeakers } from '../src/engine/combine.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 20261215;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const make = (names, dur) => {
  const out = []; let t = rnd() * 3;
  while (t < dur) { const len = 0.5 + rnd() * 25; out.push({ start: +t.toFixed(2), end: +Math.min(dur, t + len).toFixed(2), speaker: pick(names) }); t += len + (rnd() < 0.4 ? rnd() * 4 : 0); }
  return out;
};

ok(combineSpeakers([], [], 10).length === 0, 'two empty results give an empty result');
const one = combineSpeakers([{ start: 1, end: 4, speaker: 'A' }], [], 10);
ok(one.length === 1 && one[0].speaker === 'SPEAKER_00' && one[0].start === 1 && one[0].end === 4, 'a primary result alone is kept and its speaker renamed SPEAKER_00');
const sec = combineSpeakers([], [{ start: 0, end: 3, speaker: 'q' }], 10);
ok(sec.length === 1 && sec[0].speaker === 'SPEAKER_00', 'where the primary names nobody, a secondary speaker is kept as its own person');
ok(combineSpeakers([{ start: 0, end: 5, speaker: 'A' }], [], 0).length === 1, 'a duration of zero is treated as one frame at least without failing');
ok(combineSpeakers([{ start: 50, end: 60, speaker: 'A' }], [], 10).length === 0, 'speech after the end of the recording is dropped');

const unk = combineSpeakers([], [{ start: 0, end: 4, speaker: 'Unknown' }, { start: 4, end: 8, speaker: 'B' }], 10, { unknown: 'Unknown' });
ok(unk[0].speaker === 'Unknown' && unk[1].speaker === 'SPEAKER_00', 'unknown speech stays Unknown and does not take a person number');
const unk2 = combineSpeakers([], [{ start: 0, end: 4, speaker: 'Unknown' }], 10);
ok(unk2.length === 1 && unk2[0].speaker === 'SPEAKER_00', 'without an unknown label the same name is just another person');

const a = combineSpeakers([{ start: 0, end: 5, speaker: 'A' }, { start: 5, end: 10, speaker: 'B' }], [{ start: 0, end: 5, speaker: 'x' }, { start: 5, end: 10, speaker: 'y' }], 10);
ok(a.length === 2 && a[0].speaker === 'SPEAKER_00' && a[1].speaker === 'SPEAKER_01', 'where both agree there are two people in order of appearance');
const gapless = combineSpeakers([{ start: 0, end: 2, speaker: 'A' }, { start: 2, end: 4, speaker: 'A' }], [], 10);
ok(gapless.length === 1 && gapless[0].start === 0 && gapless[0].end === 4, 'touching stretches of one person are joined');
const gap = combineSpeakers([{ start: 0, end: 2, speaker: 'A' }, { start: 3, end: 4, speaker: 'A' }], [], 10);
ok(gap.length === 2, 'a pause between two stretches of one person keeps them apart');

let runs = 0, worst = '';
for (let r = 0; r < 60; r++) {
  const dur = 30 + Math.floor(rnd() * 600);
  const pNames = ['P1', 'P2', 'P3', 'P4', 'P5'].slice(0, 1 + Math.floor(rnd() * 5));
  const sNames = ['s1', 's2', 's3', 's4', 's5', 's6'].slice(0, 1 + Math.floor(rnd() * 6));
  const P = make(pNames, dur), S = make([...sNames, 'Unknown'], dur);
  const Pc = JSON.stringify(P), Sc = JSON.stringify(S);
  const max = rnd() < 0.5 ? 0 : 1 + Math.floor(rnd() * 3);
  const out = combineSpeakers(P, S, dur, { maxSpeakers: max, unknown: 'Unknown' });
  const again = combineSpeakers(P, S, dur, { maxSpeakers: max, unknown: 'Unknown' });
  const fail = (why) => { worst = `run ${r}: ${why}`; };
  if (JSON.stringify(P) !== Pc || JSON.stringify(S) !== Sc) fail('inputs changed');
  if (JSON.stringify(out) !== JSON.stringify(again)) fail('not repeatable');
  for (let i = 0; i < out.length; i++) {
    const s = out[i];
    if (!(s.end > s.start) || s.start < 0 || s.end > dur + 0.2) fail(`bad span ${JSON.stringify(s)}`);
    if (i && s.start < out[i - 1].end - 1e-6) fail('overlap');
    if (i && s.speaker === out[i - 1].speaker && Math.abs(s.start - out[i - 1].end) < 1e-6) fail('two touching stretches of one person');
  }
  const names = [...new Set(out.map((s) => s.speaker))].filter((x) => x !== 'Unknown');
  if (names.some((nm, i) => nm !== `SPEAKER_${String(i).padStart(2, '0')}`)) fail(`names out of order: ${names.join()}`);
  if (max > 0 && names.length > max) fail(`${names.length} people with max ${max}`);
  runs++;
}
ok(worst === '', `60 generated recordings: no overlaps, spans inside the recording, names in order, at most maxSpeakers people, inputs untouched, repeatable${worst ? ' - ' + worst : ''}`);

const three = [{ start: 0, end: 30, speaker: 'A' }, { start: 30, end: 40, speaker: 'B' }, { start: 40, end: 45, speaker: 'C' }];
const folded = combineSpeakers(three, three.map((s) => ({ ...s, speaker: s.speaker.toLowerCase() })), 45, { maxSpeakers: 2 });
ok(new Set(folded.map((s) => s.speaker)).size === 2, 'three people with maxSpeakers 2 end as two');
ok(folded[0].speaker === 'SPEAKER_00' && folded.at(-1).end === 45, 'the biggest person is kept and the whole recording is still covered');
const keep = combineSpeakers(three, three.map((s) => ({ ...s, speaker: s.speaker.toLowerCase() })), 45, { maxSpeakers: 3 });
ok(new Set(keep.map((s) => s.speaker)).size === 3, 'with maxSpeakers 3 all three stay');
const free = combineSpeakers(three, three.map((s) => ({ ...s, speaker: s.speaker.toLowerCase() })), 45, { maxSpeakers: 0 });
ok(new Set(free.map((s) => s.speaker)).size === 3, 'maxSpeakers 0 means no limit');

console.log(`\n${pass} checks passed (${runs} generated recordings)`);
