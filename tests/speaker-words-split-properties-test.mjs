// Seeded random checks of splitLine, runsIn and planLines (src/engine/speaker-words.js): no word is lost, moved or rewritten.
// Pieces stay in order, tile the line's time span, and every run list handed in or out is time-ordered with one person at a time.
import assert from 'node:assert/strict';
const { splitLine, runsIn, planLines, wordsOf } = await import(new URL('../src/engine/speaker-words.js', import.meta.url).href);

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; console.log('ok -', m); };
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const people = ['A', 'B', 'C'];
const vocab = ['we', 'think', 'that.', 'so', 'yes?', 'okay', 'right', 'well!', 'the', 'plan'];

let splits = 0, cases = 0, lostWords = 0, badOrder = 0, badSpan = 0, unsortedRuns = 0, adjacentSame = 0, tooShort = 0;
for (let t = 0; t < 300; t++) {
  const n = 3 + Math.floor(rnd() * 14);
  const words = Array.from({ length: n }, () => vocab[Math.floor(rnd() * vocab.length)]);
  const start = Math.floor(rnd() * 20), per = 0.2 + rnd() * 0.4, end = start + n * per;
  const line = { start, end, speaker: 'A', text: words.join(' ') };
  // a random alternation of people over the line's time span
  const final = [];
  for (let c = start; c < end;) { const d = 0.2 + rnd() * 3; final.push({ start: c, end: Math.min(end, c + d), speaker: people[Math.floor(rnd() * 3)] }); c += d; }
  const runs = runsIn(final, start, end);
  if (runs.some((r, i) => i && (r.start < runs[i - 1].start))) unsortedRuns++;
  if (runs.some((r, i) => i && r.speaker === runs[i - 1].speaker)) adjacentSame++;
  if (runs.length > 1 && runs.some((r) => r.end - r.start < 0.5 - 1e-9)) tooShort++;
  const times = words.map((_, i) => (rnd() < 0.1 ? null : { s: start + i * per, e: start + (i + 0.8) * per }));
  const out = splitLine(line, times, runs);
  cases++;
  if (!out) continue;
  if (out.length > 1) splits++;
  if (out.map((p) => p.text).join(' ').split(' ').join('|') !== words.join('|')) lostWords++;
  if (out.some((p) => wordsOf(p.text).length < 1)) lostWords++;
  if (out.some((p, i) => i && p.start < out[i - 1].start)) badOrder++;
  if (out[0].start !== line.start || out.at(-1).end !== line.end || out.some((p, i) => i && Math.abs(p.start - out[i - 1].end) > 0.0005)) badSpan++;
}
ok(cases === 300, 'ran 300 random lines');
ok(splits > 30, `the random lines really are split (${splits} of 300)`);
ok(lostWords === 0, 'splitting never drops, adds or reorders a word');
ok(badOrder === 0, 'pieces never start before the piece before them');
ok(badSpan === 0, 'pieces tile the line: the first starts where the line starts, the last ends where it ends, each starts (to the millisecond) where the previous ends');
ok(unsortedRuns === 0 && adjacentSame === 0, 'runsIn returns time-ordered runs with no two neighbouring runs of one person');
ok(tooShort === 0, 'once there are two or more runs none is shorter than the minimum run');

// planLines: one entry per line, in order; the main speaker is the one with the most time inside the line
{
  const lines = [{ start: 0, end: 10, speaker: 'x', text: 'a' }, { start: 10, end: 20, speaker: 'y', text: 'b' }, { start: 30, end: 40, speaker: 'z', text: 'c' }];
  const final = [{ start: 0, end: 3, speaker: 'P' }, { start: 3, end: 10, speaker: 'Q' }, { start: 10, end: 20, speaker: 'P' }];
  const plan = planLines(lines, final, { map: new Map([['z', 'Z!']]) });
  ok(plan.length === 3, 'planLines gives one entry per line');
  ok(plan[0].speaker === 'Q' && plan[0].runs.length === 2, 'a line split between two people is labelled with the one who talks longer');
  ok(plan[1].speaker === 'P' && plan[1].runs.length === 1, 'a line wholly one person has a single run');
  ok(plan[2].speaker === 'Z!' && plan[2].runs.length === 0, 'a line the new result says nothing about takes the mapped label');
  const shuffled = planLines(lines, [...final].reverse());
  ok(JSON.stringify(shuffled) === JSON.stringify(planLines(lines, final)), 'the order the result segments arrive in does not matter');
}

console.log(`\n${pass} checks passed`);
